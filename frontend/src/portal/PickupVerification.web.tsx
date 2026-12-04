import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { Dataset, Row } from "./model";
import { Badge, Button, Icon, Person } from "./ui.web";
import { apiError, portalApi } from "./api";
import { biometricSerial } from "../services/biometricSerial";
import {
  fingerprintFailureMessage,
  isFingerprintNotRecognized,
  pickupRequestError,
  unresolvedPickupSlot,
} from "./fingerprintPresentation";

type FingerprintState =
  | "idle"
  | "scanning"
  | "not-matched"
  | "needs-review"
  | "matched"
  | "denied"
  | "session-error"
  | "error";

export function PickupVerification({
  row,
  data,
  onSave,
  onClose,
  preview = false,
  onBusyChange,
}: {
  row: Row;
  data: Dataset;
  onSave: (values: any) => Promise<void> | void;
  onClose: () => void;
  preview?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const childGuardians = data.guardians.filter(
    (g) =>
      g.child_id === row.id &&
      g.pickup_authorized &&
      data.users.some((u) => u.id === g.user_id && u.status === "active"),
  );
  const hasKnownEnrollmentState = childGuardians.some((g) => typeof g.enrolled === "boolean");
  const hasEnrolledGuardian = !hasKnownEnrollmentState || childGuardians.some((g) => Boolean(g.enrolled));
  const initialStatus = biometricSerial.getStatus();
  const [mode, setMode] = useState<"fingerprint" | "manual">(
    !hasEnrolledGuardian || initialStatus === "unsupported" ? "manual" : "fingerprint",
  );
  const [status, setStatus] = useState(initialStatus);
  const [scannerDetail, setScannerDetail] = useState(biometricSerial.getDetail?.() || "");
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState(
    isAm
      ? "የተፈቀደለት አሳዳጊ ጣቱን በስካነሩ ላይ እንዲያኖር ይጠይቁ።"
      : "Ask the approved adult to place their finger on the scanner.",
  );
  const [error, setError] = useState("");
  const [fingerprintState, setFingerprintState] =
    useState<FingerprintState>("idle");
  const [guardianKey, setGuardianKey] = useState("");
  const [matchedGuardian, setMatchedGuardian] = useState<{ id: number; name: string; slotId: number; photo_url?: string; photo_revision?: string; relationship?: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [saved, setSaved] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    if (!preview) void biometricSerial.autoConnect().catch(() => {});
    const unsubscribe = biometricSerial.subscribeStatus((next, det) => {
      setStatus(next);
      setScannerDetail(det || biometricSerial.getDetail?.() || "");
    });
    return () => {
      mounted.current = false;
      unsubscribe();
    };
  }, [preview]);
  const adults = [
    ...childGuardians.map((g) => ({
      key: `user:${g.user_id}`,
      name: data.users.find((u) => u.id === g.user_id)?.name,
      photo_url: data.users.find((u) => u.id === g.user_id)?.photo_url,
      relationship: g.relationship || (isAm ? "አሳዳጊ" : "Guardian"),
      enrolled: typeof g.enrolled === "boolean" ? g.enrolled : undefined,
    })),
    ...(data.guardianRequests || [])
      .filter((g) => g.child_id === row.id && g.status === "approved")
      .map((g) => ({
        key: `pickup:${g.id}`,
        name: g.name,
        photo_url: g.photo_url,
        relationship: g.relationship,
        enrolled: false,
      })),
  ];
  const manualApproved = adults.some((a) => a.key === guardianKey);
  const run = async (
    work: () => Promise<void>,
    onFailure?: (message: string, sessionError: boolean) => void,
  ) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    onBusyChange?.(true);
    try {
      await work();
    } catch (e) {
      if (mounted.current) {
        const { message, sessionError } = pickupRequestError(e, apiError(e), locale);
        setError(message);
        onFailure?.(message, sessionError);
      }
    } finally {
      pending.current = false;
      if (mounted.current) {
        setBusy(false);
        onBusyChange?.(false);
      }
    }
  };
  const scan = () =>
    run(async () => {
      setMatchedGuardian(null);
      setPhotoLoaded(false);
      setConfirmed(false);
      setReason("");
      setFingerprintState("scanning");
      setPrompt(isAm ? "ጣትን በስካነሩ ላይ ያኖሩ።" : "Place a finger on the scanner.");
      let result;
      try {
        result = await biometricSerial.scan((prompt) => {
          if (mounted.current)
            setPrompt(
              prompt === "REMOVE_FINGER"
                ? (isAm ? "ጣቱን ከስካነሩ ላይ ያንሱ።" : "Lift the finger from the scanner.")
                : prompt === "PLACE_SAME_FINGER"
                  ? (isAm ? "ያንኑ ጣት በስካነሩ ላይ እንደገና ያኖሩ።" : "Place the same finger on the scanner again.")
                  : (isAm ? "ጣቱን በስካነሩ ላይ ሳያንቀሳቅሱ ይያዙ።" : "Keep the finger still on the scanner."),
            );
        });
      } catch (e) {
        throw Error(fingerprintFailureMessage(apiError(e), locale));
      }
      if (!mounted.current) return;
      if (!result.match || result.slotId == null) {
        if (isFingerprintNotRecognized(result.error)) {
          setFingerprintState("not-matched");
          setPrompt(fingerprintFailureMessage(result.error, locale));
          return;
        }
        throw Error(fingerprintFailureMessage(result.error, locale));
      }
      setPrompt(isAm ? "የመውሰድ ፍቃድን በመፈተሽ ላይ…" : "Checking pickup authorization…");
      const check = await portalApi.identifyBiometricBySlot(
        row.id,
        result.slotId,
      );
      if (!mounted.current) return;
      if (!check.candidate) {
        const unresolved = unresolvedPickupSlot(result.slotId, check, locale);
        setFingerprintState(unresolved.state);
        setPrompt(unresolved.message);
        return;
      }
      if (!adults.some(a => a.key === `user:${check.candidate.id}`)) {
        setFingerprintState("denied");
        setPrompt(isAm ? "ይህ ሰው ይህን ልጅ ለመውሰድ አልተፈቀደለትም።" : "This adult is not approved to collect this child.");
        return;
      }
      setMatchedGuardian({ ...check.candidate, slotId: result.slotId });
      setGuardianKey(`user:${check.candidate.id}`);
      setFingerprintState("matched");
      setPrompt(
        isAm
          ? `${check.candidate.name} ተገኝቷል። ልጁን ከማስረከብዎ በፊት ማንነቱን በመታወቂያ ወይም በሌላ የተፈቀደ ዘዴ ያረጋግጡ።`
          : `Scanner found ${check.candidate.name}. Check the adult's identity using photo ID or another approved method before release.`,
      );
    }, (message, sessionError) => {
      setFingerprintState(sessionError ? "session-error" : "error");
      setPrompt(message);
    });
  const photoMode = mode === "fingerprint";
  const adult = photoMode ? matchedGuardian : adults.find(a => a.key === guardianKey);
  const canConfirm = confirmed && (photoMode
    ? !!matchedGuardian && !!matchedGuardian.photo_revision && photoLoaded
    : manualApproved && reason.trim().length >= 12);
  const complete = () => run(async () => {
    if (saved || !canConfirm) throw Error(isAm ? "የማንነት ማረጋገጫውን ያጠናቅቁ።" : "Complete the identity check before pickup.");
    await onSave(photoMode ? {
      method: "biometric", guardian_key: `user:${matchedGuardian!.id}`, slot_id: matchedGuardian!.slotId,
      identity_confirmed: true, photo_confirmed: true, photo_revision: matchedGuardian!.photo_revision,
    } : {method: "manual", guardian_key: guardianKey, identity_confirmed: true, id_confirmed: true, reason: reason.trim()});
    if (mounted.current) setSaved(true);
  });
  const switchMode = (next: "manual" | "fingerprint") => {
    setMode(next); setConfirmed(false); setReason(""); setError("");
    if (next === "fingerprint") { setMatchedGuardian(null); setPhotoLoaded(false); setFingerprintState("idle"); }
  };
  if (saved) return <section className="p-pickup-success" role="status" aria-live="polite">
    <svg className="p-pickup-check" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="M17 33l10 10 21-23"/></svg>
    <h2>{preview ? (isAm ? "የቅድመ እይታ ማረጋገጫ" : "Preview checkout") : (isAm ? "መውሰድ ተረጋግጧል" : "Pickup confirmed")}</h2>
    <p>{row.full_name} · {adult?.name}</p>
    <p>{isAm ? "የመውሰድ መዝገቡ ተቀምጧል።" : "The checkout record has been saved."}</p>
    <Button onClick={onClose}>{isAm ? "ተጠናቋል" : "Done"}</Button>
  </section>;
  return <section className="p-pickup-verify" aria-label={isAm ? "መውሰድ ያረጋግጡ" : "Confirm child pickup"}>
    <div className="p-desk-tabs" aria-label="Verification method">
      <Button variant={photoMode ? "primary" : "secondary"} disabled={busy} onClick={() => switchMode("fingerprint")}>{isAm ? "አሻራ እና ፎቶ" : "Fingerprint + photo"}</Button>
      <Button variant={!photoMode ? "primary" : "secondary"} disabled={busy} onClick={() => switchMode("manual")}>{isAm ? "በእጅ የመታወቂያ ፍተሻ" : "Manual ID check"}</Button>
    </div>
    {error && <div className="p-error" role="alert">{error}</div>}
    {!hasEnrolledGuardian && adults.length > 0 && (
      <div className="p-notice" role="status">
        {isAm
          ? "ለዚህ ልጅ የተመዘገበ የአሳዳጊ የጣት አሻራ ገና የለም። በእጅ የመታወቂያ ፍተሻ መውሰዱን ማጠናቀቅ ወይም በአሻራ ክፍል ውስጥ አሻራ መመዝገብ ይችላሉ።"
          : "No enrolled fingerprint is on file for this child’s guardians yet. Complete pickup with Manual ID check below, or enroll a fingerprint under Biometric & Pickup."}
      </div>
    )}
    {!adults.length && <p role="alert">{isAm ? "የተፈቀደ አሳዳጊ የለም።" : "No approved adult. Ask the administrator to review this child's guardians."}</p>}
    {photoMode && !matchedGuardian && <div className="p-verification-state" role="status" aria-live="polite">
      <Icon name="fingerprint" size={40}/><p>{prompt}</p>
      {status === "error" && scannerDetail && <p className="p-error" role="alert">{scannerDetail}</p>}
      <p>{isAm ? "ስካነር ከሌለ ወይም አሻራ ካልተመዘገበ በእጅ የመታወቂያ ፍተሻን ይምረጡ።" : "No scanner or no fingerprint enrolled? Choose Manual ID check."}</p>
      {status !== "ready" && (
        <div className="p-row-actions" style={{ justifyContent: "center" }}>
          <Button variant="secondary" disabled={busy || preview} onClick={() => void run(async () => { if (!await biometricSerial.requestPort()) throw Error(biometricSerial.getDetail?.() || (isAm ? "ስካነሩን ያገናኙ።" : "Connect the scanner or use Manual ID check.")); })}>{isAm ? "ስካነር አገናኝ" : "Connect scanner"}</Button>
          <Button variant="quiet" disabled={busy} onClick={() => switchMode("manual")}>{isAm ? "ወደ መታወቂያ ፍተሻ ቀይር" : "Use Manual ID check"}</Button>
        </div>
      )}
      <Button disabled={busy || preview || status !== "ready" || !adults.length} onClick={scan}>{busy ? (isAm ? "በመቃኘት ላይ…" : "Scanning…") : (isAm ? "አሻራ ቃኝ" : "Scan fingerprint")}</Button>
    </div>}
    {!photoMode && <div className="p-manual-check"><label>{isAm ? "የሚወስደው አሳዳጊ" : "Authorized collecting adult"}
      <select value={guardianKey} disabled={busy} onChange={e => {setGuardianKey(e.target.value); setConfirmed(false); setReason(""); setError("");}}>
        <option value="">{isAm ? "አሳዳጊ ይምረጡ" : "Select an approved adult"}</option>
        {adults.map(a => <option key={a.key} value={a.key}>{a.name} · {a.relationship}{a.enrolled === false ? (isAm ? " (አሻራ የለም)" : " (No fingerprint)") : ""}</option>)}
      </select></label></div>}
    {adult && <div className="p-pickup-review" aria-label={isAm ? "ማንነትን ይፈትሹ" : "Review guardian and child identity"}>
      <h3>{isAm ? "አሳዳጊውን እና ልጁን ያረጋግጡ" : "Check the guardian and child"}</h3>
      <div className="p-pickup-portraits">
        <PickupPortrait key={`adult-${guardianKey}-${adult.photo_url}`} name={adult.name || ""} photo={adult.photo_url} label={isAm ? "የተፈቀደ አሳዳጊ" : "Authorized guardian"} detail={adult.relationship} isAm={isAm} onReady={setPhotoLoaded}/>
        <PickupPortrait key={`child-${row.id}-${row.photo_url}`} name={row.full_name} photo={row.photo_url} label={isAm ? "ልጅ" : "Child"} detail={data.groups.find(g => g.id === row.group_id)?.name} isAm={isAm}/>
      </div>
      {photoMode && !photoLoaded && <p role="status">{isAm ? "የአሳዳጊው ፎቶ ካልታየ በእጅ የመታወቂያ ፍተሻ ይጠቀሙ።" : "The guardian photo must be visible before confirmation. If missing or unavailable, use Manual ID check."}</p>}
      <label className="p-identity-confirm"><input type="checkbox" checked={confirmed} disabled={busy || (photoMode && !photoLoaded)} onChange={e => setConfirmed(e.target.checked)}/>
        <span>{photoMode
          ? (isAm ? "የመጣው ሰው ከተመዘገበው የአሳዳጊ ፎቶ ጋር መመሳሰሉን አረጋግጫለሁ።" : "I compared the adult at the desk with this registered guardian photo and confirm their identity matches.")
          : (isAm ? "መታወቂያውን፣ ሰውየውን እና የተፈቀደውን መዝገብ አመሳክሬያለሁ።" : "I checked the adult's ID against the approved record and compared their appearance with the ID photo and registered photo, when available.")}</span>
      </label>
      {!photoMode && <div className="p-manual-check"><label>{isAm ? "የማረጋገጫ ማስታወሻ" : "Verification note (required)"}
        <textarea value={reason} disabled={busy} rows={3} maxLength={1000} onChange={e => setReason(e.target.value)} placeholder={isAm ? "የተፈተሸውን መታወቂያ እና ፍተሻ ይግለጹ።" : "Describe the ID and checks performed. Do not enter the full ID number."}/>
        <small>{isAm ? "ቢያንስ 12 ፊደላት።" : "At least 12 characters. If no registered photo is available, record how the ID established identity."}</small>
      </label></div>}
    </div>}
    <footer className="p-desk-action-footer"><Button variant="quiet" disabled={busy} onClick={onClose}>{isAm ? "ተው" : "Cancel"}</Button>
      {photoMode && matchedGuardian && <Button variant="secondary" disabled={busy} onClick={scan}>{isAm ? "እንደገና ቃኝ" : "Scan again"}</Button>}
      <Button disabled={busy || !canConfirm} onClick={complete}>{busy ? (isAm ? "በማስቀመጥ ላይ…" : "Saving checkout…") : (isAm ? "መውሰድ አረጋግጥ" : "Confirm pickup")}</Button>
    </footer>
  </section>;
}

function PickupPortrait({name, photo, label, detail, isAm, onReady}: {name: string; photo?: string; label: string; detail?: string; isAm: boolean; onReady?: (ready: boolean) => void}) {
  const [failed, setFailed] = useState(false);
  return <figure className="p-pickup-portrait">
    <div className="p-pickup-photo">{photo && !failed
      ? <img src={photo} alt={`${label}: ${name}`} onLoad={() => onReady?.(true)} onError={() => {setFailed(true); onReady?.(false);}}/>
      : <div><Icon name="user" size={42}/><span>{isAm ? "ፎቶ አልተሰጠም" : failed ? "Photo unavailable" : "Photo not provided"}</span></div>}</div>
    <figcaption><small>{label}</small><strong>{name}</strong>{detail && <span>{detail}</span>}</figcaption>
  </figure>;
}

/**
 * frontend/src/portal/BiometricModals.web.tsx
 * Interactive Biometric Modals for R307S Optical Fingerprint Sensor.
 * Handles 1-tap Front-Desk Pickup Verification and Adult Guardian Enrollment.
 * SRS Refs: FR-BIO-01..10, FR-DESK-04, FR-AUD-03
 */

import { PickupVerification } from "./PickupVerification.web";
import { useLanguage } from "../context/LanguageContext";
import { isPortalPreviewPath } from "./previewPolicy";
import React, { useEffect, useRef, useState } from "react";
import { biometricSerial, SerialScannerStatus, ScanPrompt, nextAvailableSlot } from "../services/biometricSerial";
import { portalApi, apiError } from "./api";
import { Dataset } from "./model";
import { Badge, Button, Modal, PasswordInput } from "./ui.web";

const BIOMETRIC_ANIMATION_STYLES = `
@keyframes biometricPulse {
  0% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.5); }
  70% { transform: scale(1.04); box-shadow: 0 0 0 16px rgba(59, 130, 246, 0); }
  100% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
}

@keyframes biometricRadarBeam {
  0% { transform: translateY(-100%); opacity: 0; }
  50% { opacity: 0.8; }
  100% { transform: translateY(100%); opacity: 0; }
}

@keyframes biometricSuccessPop {
  0% { transform: scale(0.4); opacity: 0; }
  60% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

@keyframes biometricSuccessRipple {
  0% { transform: scale(0.85); opacity: 0.8; }
  100% { transform: scale(1.5); opacity: 0; }
}

@keyframes biometricCheckmarkDraw {
  0% { stroke-dashoffset: 40; }
  100% { stroke-dashoffset: 0; }
}

@keyframes biometricFadeUp {
  0% { opacity: 0; transform: translateY(8px); }
  100% { opacity: 1; transform: translateY(0); }
}
`;

const resolveUserName = (data: Dataset, id: number) =>
  data.users.find((u) => u.id === id)?.name || "Guardian";

function BiometricScanVisualizer({
  state,
  prompt,
  guardian,
  childName,
}: {
  state: "idle" | "scanning" | "verified" | "error";
  prompt: string;
  guardian?: { name: string; relationship?: string; slotId?: number } | null;
  childName?: string;
}) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  return (
    <div
      style={{
        background:
          state === "verified"
            ? "#ECFDF5"
            : state === "scanning"
            ? "#EFF6FF"
            : state === "error"
            ? "#FEF2F2"
            : "#F8FAFC",
        border: `1.5px solid ${
          state === "verified"
            ? "#6EE7B7"
            : state === "scanning"
            ? "#93C5FD"
            : state === "error"
            ? "#FECACA"
            : "#E2E8F0"
        }`,
        padding: "20px 16px",
        borderRadius: 12,
        textAlign: "center",
        transition: "all 0.3s ease",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style>{BIOMETRIC_ANIMATION_STYLES}</style>

      {/* Central Visual Graphic */}
      <div
        style={{
          position: "relative",
          width: 72,
          height: 72,
          margin: "0 auto 12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {state === "scanning" && (
          <>
            <div
              style={{
                position: "absolute",
                inset: -6,
                borderRadius: "50%",
                background: "#3B82F6",
                animation: "biometricPulse 1.8s infinite ease-in-out",
                opacity: 0.25,
              }}
            />
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "#EFF6FF",
                border: "2px solid #3B82F6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  height: "50%",
                  background: "linear-gradient(180deg, rgba(59,130,246,0) 0%, rgba(59,130,246,0.35) 100%)",
                  borderBottom: "2px solid #2563EB",
                  animation: "biometricRadarBeam 1.5s infinite linear",
                }}
              />
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a10 10 0 0 0-10 10c0 3.5 1.8 6.6 4.6 8.4" />
                <path d="M12 6a6 6 0 0 0-6 6c0 2.1 1.1 3.9 2.7 5" />
                <path d="M12 10a2 2 0 0 0-2 2c0 .7.4 1.3.9 1.7" />
                <path d="M12 14v4" />
                <path d="M16 10a4 4 0 0 1 4 4c0 1.5-.7 2.8-1.7 3.6" />
                <path d="M19.5 7.5A8 8 0 0 1 20 12c0 1.7-.5 3.3-1.4 4.7" />
              </svg>
            </div>
          </>
        )}

        {state === "verified" && (
          <div style={{ position: "relative" }}>
            {/* Expanding Success Ripple Ring */}
            <div
              style={{
                position: "absolute",
                inset: -8,
                borderRadius: "50%",
                border: "3px solid #10B981",
                animation: "biometricSuccessRipple 1.6s cubic-bezier(0, 0.2, 0.8, 1) infinite",
              }}
            />
            {/* Pop-in checkmark circle */}
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 10px 25px -4px rgba(16, 185, 129, 0.45)",
                animation: "biometricSuccessPop 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards",
              }}
            >
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline
                  points="20 6 9 17 4 12"
                  style={{
                    strokeDasharray: 40,
                    strokeDashoffset: 0,
                    animation: "biometricCheckmarkDraw 0.45s ease-out 0.15s both",
                  }}
                />
              </svg>
            </div>
          </div>
        )}

        {state === "idle" && (
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              background: "#F1F5F9",
              border: "1.5px solid #CBD5E1",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a10 10 0 0 0-10 10c0 3.5 1.8 6.6 4.6 8.4" />
              <path d="M12 6a6 6 0 0 0-6 6c0 2.1 1.1 3.9 2.7 5" />
              <path d="M12 10a2 2 0 0 0-2 2c0 .7.4 1.3.9 1.7" />
              <path d="M12 14v4" />
              <path d="M16 10a4 4 0 0 1 4 4c0 1.5-.7 2.8-1.7 3.6" />
              <path d="M19.5 7.5A8 8 0 0 1 20 12c0 1.7-.5 3.3-1.4 4.7" />
            </svg>
          </div>
        )}

        {state === "error" && (
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              background: "#FEE2E2",
              border: "1.5px solid #F87171",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </div>
        )}
      </div>

      {/* Primary Prompt Text */}
      <div
        style={{
          fontSize: 15,
          fontWeight: 700,
          color:
            state === "verified"
              ? "#065F46"
              : state === "scanning"
              ? "#1E40AF"
              : state === "error"
              ? "#991B1B"
              : "#334155",
          lineHeight: 1.4,
        }}
      >
        {prompt}
      </div>

      {/* Verified Detail Card with Animation */}
      {state === "verified" && guardian && (
        <div
          style={{
            marginTop: 12,
            padding: "10px 14px",
            background: "#ffffff",
            borderRadius: 8,
            border: "1.5px solid #A7F3D0",
            boxShadow: "0 4px 12px rgba(16, 185, 129, 0.12)",
            display: "inline-block",
            maxWidth: 360,
            width: "100%",
            animation: "biometricFadeUp 0.35s ease-out forwards",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#10B981",
                display: "inline-block",
              }}
            />
            <span style={{ fontSize: 15, fontWeight: 700, color: "#065F46" }}>
              {guardian.name}
            </span>
            {guardian.relationship && (
              <span
                style={{
                  color: "var(--navy)",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                ({guardian.relationship})
              </span>
            )}
          </div>

          <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
            {childName ? (isAm ? `ለ${childName} የተፈቀደ መውሰድ · ` : `Authorized Pickup for ${childName} · `) : ""}
            {guardian.slotId ? (isAm ? `የስካነር ቦታ #${guardian.slotId}` : `Sensor Slot #${guardian.slotId}`) : (isAm ? "በጣት አሻራ ተረጋግጧል" : "Biometric Verified")}
          </div>
        </div>
      )}
    </div>
  );
}

export function BiometricStatusBadge() {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const [status, setStatus] = useState<SerialScannerStatus>(biometricSerial.getStatus());
  const [detail, setDetail] = useState<string>(biometricSerial.getDetail?.() || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Attempt auto-reconnect to previously granted USB port
    biometricSerial.autoConnect().catch(() => {});
    return biometricSerial.subscribeStatus((next, det) => {
      setStatus(next);
      setDetail(det || "");
    });
  }, []);

  if (!biometricSerial.isSupported()) {
    return (
      <span
        title={isAm ? "USB የጣት አሻራ ስካነር ለመጠቀም Chrome ወይም Edge በ HTTPS ወይም localhost ላይ ይጠቀሙ።" : "Use Chrome or Edge over HTTPS or localhost for USB fingerprint scanning."}
        style={{ fontSize: 13, color: "#6b7280", padding: "4px 8px", background: "#f3f4f6", borderRadius: 6 }}
      >
        {isAm ? "ስካነሩ አይገኝም · HTTPS / localhost ይጠቀሙ" : "Scanner unavailable · Use HTTPS / localhost"}
      </span>
    );
  }

  const handleConnect = async () => {
    setBusy(true);
    try {
      if (status === "ready" || status === "busy") {
        await biometricSerial.disconnect();
      } else {
        if (!(await biometricSerial.requestPort()) && biometricSerial.getStatus() === 'error') {
          alert(biometricSerial.getDetail?.() || (isAm ? 'ስካነሩ ምላሽ አልሰጠም። የUSB ግንኙነቱን እና Arduino sketch ያረጋግጡ።' : 'The scanner did not respond. Check the USB connection and Arduino sketch.'));
        }
      }
    } catch (e: any) {
      alert(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const isReady = status === "ready";
  const isBusy = status === "busy";

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <button
        onClick={handleConnect}
        disabled={busy || status === "connecting" || status === "busy"}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          background: "#FFFFFF",
          border: `1px solid ${isReady ? "var(--green)" : isBusy ? "#94A3B8" : "#D1D5DB"}`,
          color: isReady ? "var(--navy)" : isBusy ? "#1E40AF" : "#475569",
          padding: "5px 10px",
          borderRadius: 8,
          cursor: "pointer",
          fontSize: 13,
          fontWeight: 600,
        }}
        title={isReady ? (isAm ? "R307S የጣት አሻራ ስካነር ተገናኝቷል (ለማላቀቅ ጠቅ ያድርጉ)" : "R307S Fingerprint Scanner Connected (Click to disconnect)") : detail || (isAm ? "USB የጣት አሻራ ስካነር ለማገናኘት ጠቅ ያድርጉ" : "Click to connect USB Fingerprint Scanner")}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: isReady ? "var(--green)" : isBusy ? "#2563EB" : "#9CA3AF",
            display: "inline-block",
          }}
        />
        <span>
          {isReady
            ? (isAm ? "R307S ዝግጁ ነው" : "R307S Ready")
            : isBusy
            ? (isAm ? "በመቃኘት ላይ..." : "Scanning...")
            : status === "connecting"
            ? (isAm ? "በመገናኘት ላይ..." : "Connecting...")
            : status === "error"
            ? (isAm ? "የስካነር ግንኙነት አልተሳካም" : "Scanner connection failed")
            : (isAm ? "ስካነር አገናኝ" : "Connect Scanner")}
        </span>
      </button>
    </div>
  );
}

export function BiometricPickupModal({ row, data, onSave, onClose, inline = false }: {
  row: any; data: Dataset; onSave: (values: any) => Promise<void> | void; onClose: () => void; inline?: boolean;
}) {
  const { locale } = useLanguage();
  const [busy, setBusy] = useState(false);
  const content = (
    <PickupVerification row={row} data={data} onSave={onSave} onClose={onClose}
      onBusyChange={setBusy} preview={isPortalPreviewPath(window.location.pathname)} />
  );
  if (inline) {
    return (
      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{locale === "am" ? "መውሰድን ያረጋግጡ" : "Verify pickup"}</h3>
        </div>
        {content}
      </section>
    );
  }
  return <Modal title={locale === "am" ? "መውሰድን ያረጋግጡ" : "Verify pickup"} onClose={onClose} closeDisabled={busy}>
    {content}
  </Modal>;
}

export function BiometricEnrollModal({
  row,
  onSuccess,
  onClose,
  inline = false,
}: {
  row: {
    guardian_link_id: number;
    child_id: number;
    user_id: number;
    guardian_name: string;
    child_name?: string;
    registration?: boolean;
    enrolled?: boolean;
  };
  onSuccess: () => void;
  onClose: () => void;
  inline?: boolean;
}) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const [scannerStatus, setScannerStatus] = useState<SerialScannerStatus>(biometricSerial.getStatus());
  const [scannerDetail, setScannerDetail] = useState<string>(biometricSerial.getDetail?.() || "");
  const [slotId, setSlotId] = useState<number | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [slotLoadAttempt, setSlotLoadAttempt] = useState(0);
  const databaseSlots = useRef<number[]>([]);
  const sensorSlots = useRef(new Set<number>());
  const slotCapacity = useRef(300);
  const enrollmentPending = useRef(false);
  const [guardianEnrolled, setGuardianEnrolled] = useState(Boolean(row.enrolled));
  const [linkedSlot, setLinkedSlot] = useState<number | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [reenrollCleared, setReenrollCleared] = useState(false);
  const [needsReconciliation, setNeedsReconciliation] = useState(false);
  const [occupiedSlot, setOccupiedSlot] = useState<number | null>(null);
  const [recoverySlot, setRecoverySlot] = useState<number | null>(null);
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [promptText, setPromptText] = useState<string>(isAm ? "ስካነሩን እና ክፍት ቦታን በመፈተሽ ላይ..." : "Checking scanner and available sensor slot...");
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    biometricSerial.autoConnect().catch(() => {});
    return biometricSerial.subscribeStatus((st, det) => {
      setScannerStatus(st);
      setScannerDetail(det || "");
    });
  }, []);

  useEffect(() => {
    if (scannerStatus === "ready" && !enrollmentPending.current && !guardianEnrolled) {
      const limit = Math.min(slotCapacity.current, biometricSerial.getSlotLimit() ?? 300);
      setSlotId(nextAvailableSlot([...databaseSlots.current, ...sensorSlots.current, ...biometricSerial.getOccupiedHardwareSlots()], limit));
    }
  }, [scannerStatus, guardianEnrolled]);

  useEffect(() => {
    let active = true;
    setSlotsLoading(true);
    setSlotError(null);
    setSlotId(null);

    portalApi
      .getBiometricSlots(row.guardian_link_id)
      .then((res) => {
        if (!active) return;
        databaseSlots.current = res.occupied_slots;
        slotCapacity.current = Math.min(res.capacity, 300);
        setGuardianEnrolled(Boolean(res.guardian_enrolled));
        setLinkedSlot(res.linked_slot ?? null);
        setSlotId(nextAvailableSlot([...databaseSlots.current, ...sensorSlots.current, ...biometricSerial.getOccupiedHardwareSlots()], Math.min(slotCapacity.current, biometricSerial.getSlotLimit() ?? 300)));
      })
      .catch(() => {
        if (!active) return;
        setSlotError(isAm ? "ክፍት የጣት አሻራ ቦታዎችን መጫን አልተቻለም። ፍተሻውን እንደገና ይሞክሩ።" : "Could not load available fingerprint slots. Retry the slot check.");
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slotLoadAttempt, row.guardian_link_id]);

  const visibleError = slotError || error;
  const slotLabel = slotsLoading
    ? (isAm ? "በመፈለግ ላይ..." : "Searching...")
    : slotError
      ? (isAm ? "አይገኝም" : "Unavailable")
      : slotId
        ? `#${slotId}`
        : (isAm ? "ክፍት የDB ቦታ የለም" : "No database slots");
  const idlePrompt = slotsLoading
    ? (isAm ? "ስካነሩን እና ክፍት ቦታን በመፈተሽ ላይ..." : "Checking scanner and available sensor slot...")
    : slotError
      ? (isAm ? "የጣት አሻራ ቦታዎች አልተገኙም። እንደገና ይሞክሩ።" : "Fingerprint slots are unavailable. Retry the slot check.")
      : guardianEnrolled
        ? (isAm
            ? `ንቁ የጣት አሻራ ቀድሞ ተመዝግቧል${linkedSlot ? ` (ቦታ #${linkedSlot})` : ""}። የድሮውን አሻራ ሰርዘው አዲስ ለመመዝገብ የአስተዳዳሪ የይለፍ ቃልዎን ያስገቡ።`
            : `An active fingerprint is already enrolled${linkedSlot ? ` (Slot #${linkedSlot})` : ""}. Enter your administrator password to delete the old fingerprint and enroll a new one.`)
        : reenrollCleared
          ? (isAm ? "የድሮው አሻራ ተሰርዟል። አዲሱን ጣት በስካነሩ ላይ ያኖሩ እና 'ምዝገባ ጀምር'ን ይጫኑ።" : "Old fingerprint deleted. Place the new finger on the scanner and click Start 2-Phase Enrollment.")
          : !slotId
            ? (isAm ? "በዳታቤዝ ውስጥ ክፍት የጣት አሻራ ቦታ የለም።" : "No fingerprint slots are available in the database.")
            : scannerStatus === "ready"
              ? (isAm ? "ዝግጁ፦ ባለ 2-ደረጃ ቅኝት ለመጀመር 'ምዝገባ ጀምር'ን ይጫኑ።" : "Ready: click Start Enrollment to begin 2-phase scanning.")
              : scannerStatus === "unsupported"
                ? (isAm ? "ይህ ብራውዘር USB የጣት አሻራ ስካነርን አይደግፍም። Chrome ወይም Edge ይጠቀሙ፣ ወይም ያለ አሻራ በእጅ መታወቂያ ብቻ ይጨርሱ።" : "This browser does not support USB Web Serial scanning. Use Chrome or Edge over HTTPS/localhost, or continue with Manual ID only.")
                : scannerDetail || (isAm ? "ምዝገባ ለመጀመር USB ስካነሩን ያገናኙ።" : "Connect the USB scanner to begin enrollment.");

  const handleConfirmReenrollDelete = async () => {
    if (enrollmentPending.current) return;
    if (!adminPassword) {
      setError(isAm ? "የድሮውን አሻራ ሰርዘው አዲስ ለመመዝገብ የአስተዳዳሪ የይለፍ ቃልዎን ያስገቡ።" : "Enter your administrator password to delete the old fingerprint and re-enroll.");
      return;
    }
    if (scannerStatus !== "ready") {
      setError(isAm ? "አዲስ ከመመዝገብዎ በፊት የድሮው አሻራ ከስካነሩ እንዲጸዳ መጀመሪያ USB ስካነሩን ያገናኙ።" : "Connect the USB scanner first so the old fingerprint can be cleared from the sensor before enrolling a new one.");
      return;
    }
    enrollmentPending.current = true;
    setBusy(true);
    setError(null);
    setPromptText(isAm ? "የአስተዳዳሪ የይለፍ ቃልን በማረጋገጥ እና የድሮውን አሻራ በማጥፋት ላይ..." : "Verifying administrator password and removing old fingerprint...");
    try {
      const revoked = await portalApi.revokeGuardianBiometric(row.guardian_link_id, adminPassword);
      const freedSlot = revoked.slot_id ?? linkedSlot;
      if (freedSlot && scannerStatus === "ready") {
        await biometricSerial.deleteSlot(freedSlot);
        sensorSlots.current.delete(freedSlot);
        biometricSerial.markSlotCleared(freedSlot);
      }
      databaseSlots.current = databaseSlots.current.filter((s) => s !== freedSlot);
      setGuardianEnrolled(false);
      setLinkedSlot(null);
      setAdminPassword("");
      setReenrollCleared(true);
      const next = freedSlot ?? nextAvailableSlot(
        [...databaseSlots.current, ...sensorSlots.current, ...biometricSerial.getOccupiedHardwareSlots()],
        Math.min(slotCapacity.current, biometricSerial.getSlotLimit() ?? 300),
      );
      setSlotId(next);
      setPromptText(
        isAm
          ? `የድሮው አሻራ ተሰርዟል${freedSlot ? ` (ቦታ #${freedSlot} ጸድቷል)` : ""}። አዲሱን ጣት ለመመዝገብ 'ባለ 2-ደረጃ ምዝገባ ጀምር'ን ይጫኑ።`
          : `Old fingerprint deleted${freedSlot ? ` (Slot #${freedSlot} cleared)` : ""}. Click Start 2-Phase Enrollment to register the new finger.`,
      );
    } catch (e: any) {
      setError(apiError(e));
      setPromptText(isAm ? "ነባሩን የጣት አሻራ ማጥፋት አልተቻለም።" : "Could not remove the existing fingerprint.");
    } finally {
      enrollmentPending.current = false;
      setBusy(false);
    }
  };

  const handleStartEnroll = async () => {
    if (enrollmentPending.current || needsReconciliation) return;
    if (!slotId) {
      setError(isAm ? "በስካነሩ ላይ ክፍት ቦታ የለም።" : "No available slot on the sensor.");
      return;
    }
    enrollmentPending.current = true;
    setEnrolling(true);
    setError(null);
    setPromptText(isAm ? "ከምዝገባው በፊት የሰራተኛ ክፍለ-ጊዜዎን በመፈተሽ ላይ..." : "Checking your staff session before enrollment...");
    let sensorStored = false;
    let scannerStarted = false;
    try {
      const user = await portalApi.session();
      if (!user || user.role !== "admin") {
        setError(isAm ? "የአስተዳዳሪ ክፍለ-ጊዜዎ አልቋል። አሻራ ከመመዝገብዎ በፊት እንደገና ይግቡ።" : "Your administrator session is no longer valid. Sign in again before enrolling a fingerprint.");
        setPromptText(isAm ? "ለመቀጠል እንደገና ይግቡ።" : "Sign in again to continue.");
        return;
      }
      const slots = await portalApi.getBiometricSlots(row.guardian_link_id);
      if (typeof slots.guardian_enrolled !== "boolean") throw Error(isAm ? "ከመመዝገብዎ በፊት የዘመነውን ባክኤንድ እንደገና ያስጀምሩ።" : "Restart the updated backend before enrolling.");
      if (slots.guardian_enrolled) {
        setError(
          isAm
            ? `ይህ አሳዳጊ ቀድሞ ምዝገባ አለው${slots.linked_slot ? ` (ቦታ #${slots.linked_slot})` : ""}። ሌላ ከመፍጠርዎ በፊት 'ነባር አሻራ ቃኝ'ን ይጠቀሙ።`
            : `This guardian already has an enrollment${slots.linked_slot ? ` in slot #${slots.linked_slot}` : ""}. Use Scan existing fingerprint to check it before creating another template.`,
        );
        return;
      }
      databaseSlots.current = slots.occupied_slots;
      if (slots.occupied_slots.includes(slotId)) {
        setSlotLoadAttempt(attempt => attempt + 1);
        throw Error(isAm ? "መስኮቱ ክፍት እያለ ይህ ቦታ ተይዟል። በታደሰው ቦታ እንደገና ይሞክሩ።" : "This slot was assigned while the dialog was open. Retry with the refreshed slot.");
      }
      setOccupiedSlot(null);
      scannerStarted = true;
      setPromptText(isAm ? "👉 ደረጃ 1፦ የወላጁን ጣት በስካነሩ ላይ በጥብቅ ያኖሩ..." : "👉 Step 1: Place parent's finger firmly on the optical sensor...");
      const result = await biometricSerial.enroll(slotId, (prompt: ScanPrompt) => {
        if (prompt === "PLACE_FINGER") {
          setPromptText(isAm ? "👉 ደረጃ 1፦ ጣቱን በስካነሩ ላይ ያኖሩ..." : "👉 Step 1: Place finger on the optical sensor...");
        } else if (prompt === "REMOVE_FINGER") {
          setPromptText(isAm ? "👆 ደረጃ 2፦ ጣቱን ከስካነሩ ላይ ያንሱ..." : "👆 Step 2: Lift finger from the sensor...");
        } else if (prompt === "PLACE_SAME_FINGER") {
          setPromptText(isAm ? "👉 ደረጃ 3፦ ያንኑ ጣት በስካነሩ ላይ እንደገና ያኖሩ..." : "👉 Step 3: Place the SAME finger on the sensor again...");
        }
      });

      if (!result.success) {
        if (result.error?.includes("SLOT_OCCUPIED")) {
          setOccupiedSlot(slotId);
          sensorSlots.current.add(slotId);
          biometricSerial.markSlotOccupied(slotId);
          const next = nextAvailableSlot([...databaseSlots.current, ...sensorSlots.current, ...biometricSerial.getOccupiedHardwareSlots()], Math.min(slotCapacity.current, biometricSerial.getSlotLimit() ?? 300));
          setSlotId(next);
          setError(
            isAm
              ? `የስካነር ቦታ #${slotId} ተይዟል። ይህ ጣት ቀድሞ በስካነሩ ላይ ካለ 'ነባር አሻራ ቃኝ'ን ይጠቀሙ፣ ወይም ለሌላ ጣት ${next ? `ቦታ #${next}` : "ሌላ ቦታ"}ን ይጠቀሙ።`
              : `Sensor slot #${slotId} is occupied. Use "Scan existing fingerprint" if this finger is already stored on the sensor, or use ${next ? `slot #${next}` : "another slot"} for a different finger.`,
          );
          setPromptText(isAm ? `ቦታ #${slotId} በ R307S ስካነር ላይ ተይዟል።` : `Slot #${slotId} is occupied on the R307S sensor.`);
          return;
        }
        setError(result.error || (isAm ? "ምዝገባው ሊጠናቀቅ አልቻለም። እባክዎ እንደገና ይሞክሩ።" : "Enrollment could not be completed. Please try again."));
        setPromptText(isAm ? "❌ ምዝገባው ቆሟል። እባክዎ እንደገና ይሞክሩ።" : "❌ Enrollment stopped. Please try again.");
        return;
      }

      setPromptText(isAm ? "የጣት አሻራ ማጣቀሻውን በዳታቤዝ ውስጥ በማስቀመጥ ላይ..." : "Saving biometric reference in database...");
      sensorStored = true;
      setBusy(true);

      await portalApi.enrollBiometricDevice(row.guardian_link_id, slotId);

      setCompleted(true);
      setPromptText(
        isAm
          ? `🎉 ተሳክቷል! የ ${row.guardian_name} የጣት አሻራ በቦታ #${slotId} ላይ ተመዝግቧል።`
          : `🎉 Success! Fingerprint enrolled into Slot #${slotId} for ${row.guardian_name}.`,
      );
    } catch (e: any) {
      if (!scannerStarted) {
        setError(isAm ? `ክፍለ-ጊዜዎን መፈተሽ አልተቻለም። ምንም አሻራ አልተመዘገበም። ${apiError(e)}` : `Could not check your session. No fingerprint was enrolled. ${apiError(e)}`);
        setPromptText(isAm ? "ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ።" : "Check your connection and try again.");
        return;
      }
      setNeedsReconciliation(true);
      const sessionHelp = e.response?.status === 401 ? (isAm ? " ቦታውን ከማስተካከልዎ በፊት እንደገና ይግቡ።" : " Sign in again before reconciling the slot.") : "";
      setError(
        sensorStored
          ? (isAm ? `ስካነሩ ቦታ #${slotId}ን አስቀምጧል፣ ነገር ግን የመለያ መዝገቡ አልተቀመጠም።${sessionHelp} ${apiError(e)}` : `The scanner stored slot #${slotId}, but the account record was not saved. Reconcile the sensor slot before retrying.${sessionHelp} ${apiError(e)}`)
          : (isAm ? `ስካነሩ የቦታ #${slotId}ን ውጤት አላረጋገጠም። ከመሞከርዎ በፊት ስካነሩን ያረጋግጡ።${sessionHelp} ${apiError(e)}` : `The scanner did not confirm the outcome for slot #${slotId}. Check the sensor before retrying.${sessionHelp} ${apiError(e)}`),
      );
      setPromptText(isAm ? "በምዝገባ ወቅት ስህተት ተከስቷል።" : "Error during enrollment.");
    } finally {
      enrollmentPending.current = false;
      setEnrolling(false);
      setBusy(false);
    }
  };

  const handleConnect = async () => {
    setError(null);
    try {
      if (!(await biometricSerial.requestPort()) && biometricSerial.getStatus() === "error") {
        setError(biometricSerial.getDetail?.() || (isAm ? "የተመረጠው መሳሪያ ምላሽ አልሰጠም። R307Sን፣ ገመዱን እና Arduino sketch ያረጋግጡ።" : "The selected device did not respond. Check the R307S, wiring, and Arduino sketch."));
      }
    } catch (e: any) {
      setError(apiError(e));
    }
  };

  const clearOccupiedSlot = async () => {
    if (occupiedSlot === null || enrollmentPending.current) return;
    const targetSlot = occupiedSlot;
    enrollmentPending.current = true;
    setBusy(true);
    try {
      const user = await portalApi.session();
      if (!user || user.role !== "admin") throw Error(isAm ? "የሙከራ አሻራ ከማጥፋትዎ በፊት እንደ አስተዳዳሪ ይግቡ።" : "Sign in as an administrator before clearing a test fingerprint.");
      const slots = await portalApi.getBiometricSlots(row.guardian_link_id);
      if (typeof slots.guardian_enrolled !== "boolean") throw Error(isAm ? "ቦታ ከማጥፋትዎ በፊት የዘመነውን ባክኤንድ ያስጀምሩ።" : "Restart the updated backend before clearing a slot.");
      if (slots.occupied_slots.includes(targetSlot)) throw Error(isAm ? `ቦታ #${targetSlot} በዚህ ዴይኬር ከአሳዳጊ ጋር ተያይዟል። ከማጥፋትዎ በፊት ያንን ይመልከቱ።` : `Slot #${targetSlot} is linked to a guardian in this daycare. Review that enrollment before clearing it.`);
      const approved = window.confirm(
        isAm
          ? `የጣት አሻራ ቦታ #${targetSlot}ን ከተገናኘው ስካነር ላይ እስከመጨረሻው ያጥፉ? የሙከራ አሻራ መሆኑን እርግጠኛ ሲሆኑ ብቻ ይቀጥሉ።`
          : `Permanently erase fingerprint slot #${targetSlot} from the connected sensor? This shared sensor may contain fingerprints used by other daycares. Erasing this slot affects all of them, and their saved account links may become stale. Only continue if you know this is a disposable test fingerprint. The adult must enroll again afterward.`,
      );
      if (!approved) return;
      await biometricSerial.deleteSlot(targetSlot);
      sensorSlots.current.delete(targetSlot);
      biometricSerial.markSlotCleared(targetSlot);
      setOccupiedSlot(null);
      setSlotId(targetSlot);
      setError(null);
      setPromptText(isAm ? `የሙከራ ቦታ #${targetSlot} ጸድቷል። እንደገና ለመጠቀም ምዝገባውን ይጀምሩ።` : `Test slot #${targetSlot} was cleared. Start enrollment to reuse it.`);
    } catch (e) {
      setError(apiError(e));
    } finally {
      enrollmentPending.current = false;
      setBusy(false);
    }
  };

  const scanExisting = async () => {
    if (enrollmentPending.current) return;
    enrollmentPending.current = true;
    setEnrolling(true);
    setError(null);
    setOccupiedSlot(null);
    setRecoverySlot(null);
    setRecoveryConfirmed(false);
    try {
      const user = await portalApi.session();
      if (!user || user.role !== "admin") throw Error(isAm ? "ምዝገባን ከመመለስዎ በፊት እንደ አስተዳዳሪ ይግቡ።" : "Sign in as an administrator before recovering an enrollment.");
      const slots = await portalApi.getBiometricSlots(row.guardian_link_id);
      databaseSlots.current = slots.occupied_slots;
      setPromptText(isAm ? "አሳዳጊው ቀድሞ የተመዘገበውን ጣቱን በስካነሩ ላይ እንዲያኖር ይጠይቁ።" : "Ask this guardian to place their already enrolled finger on the scanner.");
      const result = await biometricSerial.scan();
      if (!result.match || result.slotId == null) throw Error(result.error || (isAm ? "ስካነሩ ነባር አሻራን አላዛመደም።" : "The sensor did not match an existing fingerprint."));
      if (slots.occupied_slots.includes(result.slotId)) {
        throw Error(isAm ? `ይህ ጣት ከቦታ #${result.slotId} ጋር ይዛመዳል፤ እሱም ቀድሞ ለሌላ አሳዳጊ ተሰጥቷል።` : `This finger matches slot #${result.slotId}, which is already assigned to another guardian in this daycare.`);
      }
      setRecoverySlot(result.slotId);
      setPromptText(isAm ? `ስካነሩ ቦታ #${result.slotId}ን አግኝቷል። ከማያያዝዎ በፊት የአሳዳጊውን ማንነት ያረጋግጡ።` : `The scanner matched slot #${result.slotId}. Confirm the adult's identity before linking it.`);
    } catch (e) {
      setError(apiError(e));
      setPromptText(isAm ? "ነባሩ የጣት አሻራ አልተያያዘም።" : "The existing fingerprint was not linked.");
    } finally {
      enrollmentPending.current = false;
      setEnrolling(false);
    }
  };

  const linkExisting = async () => {
    if (enrollmentPending.current || recoverySlot == null || !recoveryConfirmed) return;
    enrollmentPending.current = true;
    setBusy(true);
    setError(null);
    try {
      await portalApi.enrollBiometricDevice(row.guardian_link_id, recoverySlot, "R307S", true);
      setSlotId(recoverySlot);
      setCompleted(true);
      setPromptText(isAm ? `ነባሩ ቦታ #${recoverySlot} ከ ${row.guardian_name} ጋር ተያይዟል።` : `Existing slot #${recoverySlot} was linked to ${row.guardian_name}.`);
    } catch (e) {
      setError(`${isAm ? "ነባሩን አሻራ ማያያዝ አልተቻለም።" : "Could not link the existing fingerprint."} ${apiError(e)}`);
    } finally {
      enrollmentPending.current = false;
      setBusy(false);
    }
  };

  const bodyContent = (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {row.registration && <p role="status" style={{ margin: 0, color: 'var(--green)' }}>{isAm ? "ደረጃ 2 ከ 2 · ቤተሰቡ ተመዝግቧል። የወላጁን አሻራ ይመዝግቡ።" : "Step 2 of 2 · Family saved. Enroll the parent’s fingerprint."}</p>}
        <div className="p-notice">
          <strong>{isAm ? "የአዋቂ አሳዳጊ አሻራ ምዝገባ (SRS FR-BIO-01 & FR-BIO-02)" : "Adult Guardian Biometric Enrollment (SRS FR-BIO-01 & FR-BIO-02)"}</strong>
          <p style={{ margin: "4px 0 0", fontSize: 13 }}>
            {guardianEnrolled
              ? (isAm
                  ? <>ለ<strong>{row.guardian_name}</strong>{row.child_name ? ` (${row.child_name})` : ""} የተመዘገበውን አሻራ በመተካት ላይ። የቀድሞውን አሻራ ለማጥፋት የአስተዳዳሪ ማረጋገጫ ያስፈልጋል።</>
                  : <>Replacing enrolled fingerprint for <strong>{row.guardian_name}</strong>{row.child_name ? ` (${row.child_name})` : ""}. Administrator confirmation is required to delete the previous fingerprint first.</>)
              : (isAm
                  ? <>የተፈቀደ ወላጅ <strong>{row.guardian_name}</strong>ን ለልጅ መውሰድ በመመዝገብ ላይ{row.child_name ? ` (${row.child_name})` : ""}። ሕፃናት በአሻራ አይመዘገቡም።</>
                  : <>Enrolling authorized parent <strong>{row.guardian_name}</strong> for child pickup{row.child_name ? ` of ${row.child_name}` : ""}. Children are never biometrically enrolled.</>)}
          </p>
        </div>

        {visibleError && (
          <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", padding: "10px 12px", borderRadius: 6, fontSize: 13 }}>
            <strong>{isAm ? "ስህተት፦ " : "Error: "}</strong>{visibleError}
            {occupiedSlot !== null && (
              <div style={{ marginTop: 10 }}>
                <Button variant="danger small" disabled={busy || enrolling || scannerStatus !== "ready"} onClick={clearOccupiedSlot}>
                  {isAm ? `የተያዘ ቦታ #${occupiedSlot}ን አጽዳ` : `Clear occupied slot #${occupiedSlot}`}
                </Button>
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, color: "#64748B" }}>
            {guardianEnrolled
              ? <>{isAm ? "የአሁኑ ቦታ፦" : "Current slot:"} <strong>{linkedSlot ? `#${linkedSlot}` : (isAm ? "ተመዝግቧል" : "Enrolled")}</strong> · {isAm ? "መሳሪያ፦" : "Hardware:"} <strong>R307S (USB)</strong></>
              : <>{isAm ? "የቀረበ የዳታቤዝ ቦታ፦" : "Suggested database slot:"} <strong>{slotLabel}</strong> · {isAm ? "መሳሪያ፦" : "Hardware:"} <strong>R307S (USB)</strong></>}
          </span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {slotError && (
              <Button
                variant="secondary small"
                onClick={() => setSlotLoadAttempt((attempt) => attempt + 1)}
                disabled={slotsLoading}
              >
                {isAm ? "የቦታ ፍተሻን እንደገና ሞክር" : "Retry Slot Check"}
              </Button>
            )}
            {scannerStatus !== "ready" && scannerStatus !== "busy" && scannerStatus !== "unsupported" && (
              <Button variant="secondary small" onClick={handleConnect}>
                {isAm ? "USB ስካነር አገናኝ" : "Connect USB Scanner"}
              </Button>
            )}
          </div>
        </div>

        {guardianEnrolled && !completed ? (
          <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 10, padding: "14px", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 13.5, color: "#92400E", lineHeight: 1.45 }}>
              {isAm
                ? <><strong>የአስተዳዳሪ ፍቃድ ያስፈልጋል፦</strong> ነባሩን አሻራ{linkedSlot ? ` (ቦታ #${linkedSlot})` : ""} ማጥፋት ለ<strong>{row.guardian_name}</strong> አዲስ አሻራ ለመመዝገብ ያስችላል።</>
                : <><strong>Admin authorization required:</strong> Deleting the existing fingerprint{linkedSlot ? ` in slot #${linkedSlot}` : ""} allows registering a replacement fingerprint for <strong>{row.guardian_name}</strong>.</>}
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 600, color: "#0f2438" }}>
              {isAm ? "የአስተዳዳሪ የይለፍ ቃል" : "Administrator password"}
              <PasswordInput
                value={adminPassword}
                disabled={busy}
                placeholder={isAm ? "የአስተዳዳሪ የይለፍ ቃልዎን ያስገቡ" : "Enter your admin password"}
                onChange={(e) => {
                  setAdminPassword(e.target.value);
                  if (error) setError(null);
                }}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  fontSize: 14,
                  background: "#ffffff",
                  color: "#0f2438",
                }}
              />
            </label>
          </div>
        ) : (
          <BiometricScanVisualizer
            state={completed ? "verified" : enrolling ? "scanning" : visibleError ? "error" : "idle"}
            prompt={completed || enrolling || error || reenrollCleared || recoverySlot !== null ? promptText : idlePrompt}
            guardian={completed ? { name: row.guardian_name, slotId: slotId ?? undefined } : null}
            childName={row.child_name}
          />
        )}

        {!completed && !guardianEnrolled && recoverySlot !== null && (
          <label className="p-manual-check">
            <input type="checkbox" checked={recoveryConfirmed} disabled={busy || enrolling}
              onChange={(event) => setRecoveryConfirmed(event.target.checked)} />
            {isAm
              ? ` ቦታ #${recoverySlot}ን የቃኘው ሰው ${row.guardian_name} መሆኑን እና ከዚህ አሳዳጊ መለያ ጋር መያያዝ እንዳለበት አረጋግጫለሁ።`
              : ` I checked that the adult who scanned slot #${recoverySlot} is ${row.guardian_name} and should be linked to this guardian account.`}
          </label>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6, flexWrap: "wrap" }}>
          {!completed ? (
            guardianEnrolled ? (
              <>
                <Button variant="quiet" onClick={onClose} disabled={busy}>
                  {isAm ? "ተው" : "Cancel"}
                </Button>
                <Button
                  variant="danger"
                  onClick={handleConfirmReenrollDelete}
                  disabled={busy || slotsLoading || !adminPassword || scannerStatus !== "ready"}
                >
                  {busy ? (isAm ? "የድሮው አሻራ በመሰረዝ ላይ..." : "Deleting old fingerprint...") : (isAm ? "የድሮውን አሻራ ሰርዘህ እንደገና መዝግብ" : "Delete Old Fingerprint & Re-enroll")}
                </Button>
              </>
            ) : (
              <>
                <Button variant="quiet" onClick={onClose} disabled={busy || enrolling}>
                  {row.registration ? (isAm ? 'ያለ አሻራ ጨርስ (በእጅ መታወቂያ ብቻ)' : 'Finish without fingerprint (Manual ID only)') : (isAm ? 'ተው' : 'Cancel')}
                </Button>
                {recoverySlot !== null ? (
                  <Button variant="secondary" onClick={linkExisting} disabled={busy || enrolling || !recoveryConfirmed}>
                    {isAm ? "የተቃኘውን አሻራ አያይዝ" : "Link scanned fingerprint"}
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={scanExisting} disabled={busy || enrolling || scannerStatus !== "ready"}>
                    {isAm ? "ነባር አሻራ ቃኝ" : "Scan existing fingerprint"}
                  </Button>
                )}
                <Button
                  onClick={handleStartEnroll}
                  disabled={busy || enrolling || recoverySlot !== null || slotsLoading || !!slotError || needsReconciliation || !slotId || scannerStatus !== "ready"}
                >
                  {enrolling ? (isAm ? "በመመዝገብ ላይ..." : "Enrolling in progress...") : (isAm ? "ባለ 2-ደረጃ ምዝገባ ጀምር" : "Start 2-Phase Enrollment")}
                </Button>
              </>
            )
          ) : (
            <Button
              onClick={() => {
                onSuccess();
                onClose();
              }}
            >
              {isAm ? "ጨርስ" : "Done"}
            </Button>
          )}
        </div>
      </div>
  );

  const modalTitle = `${guardianEnrolled && !completed ? (isAm ? "አሻራ እንደገና ይመዝግቡ" : "Re-enroll Fingerprint") : (isAm ? "አሻራ ይመዝግቡ" : "Enroll Fingerprint")} · ${row.guardian_name}`;
  if (inline) {
    return (
      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{modalTitle}</h3>
        </div>
        {bodyContent}
      </section>
    );
  }
  return (
    <Modal title={modalTitle} onClose={onClose} closeDisabled={busy || enrolling}>
      {bodyContent}
    </Modal>
  );
}

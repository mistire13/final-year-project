import React, { useMemo, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { getActiveLocale, Locale } from "../i18n";
import { DailyReportComposer, DailyReportPhotoGallery } from "./DailyReportComposer.web";
import { BiometricEnrollModal, BiometricPickupModal } from "./BiometricModals.web";
import { Dataset, Row, dayOf, label, localDay, today } from "./model";
import { PageContext, childName, userName } from "./pages.web";
import { Button, FieldSpec, Icon, ImageDropzone, PasswordInput, RecordForm } from "./ui.web";
import "./profile-detail.css";

export function calcAgeDetailed(dobString: string, locale: Locale = getActiveLocale()): { text: string; badge: string; isAppropriate: boolean } {
  const isAm = locale === "am";
  if (!dobString) return { text: isAm ? "የተወለደበት ቀን ያስፈልጋል" : "Date of birth required", badge: "", isAppropriate: false };
  const birth = new Date(dobString);
  if (isNaN(birth.getTime())) return { text: isAm ? "ልክ ያልሆነ ቀን" : "Invalid date", badge: "", isAppropriate: false };
  const now = new Date();
  if (birth > now) return { text: isAm ? "ቀኑ ወደፊት ሊሆን አይችልም" : "Date cannot be in the future", badge: "", isAppropriate: false };

  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let text = "";
  if (years === 0 && months === 0) text = isAm ? "አራስ (< 1 ወር)" : "Newborn (< 1 month)";
  else if (years === 0) text = isAm ? `${months} ወር` : `${months} ${months === 1 ? "month" : "months"} old`;
  else if (months === 0) text = isAm ? `${years} ዓመት` : `${years} ${years === 1 ? "year" : "years"} old`;
  else text = isAm ? `${years} ዓመት ከ${months} ወር` : `${years} ${years === 1 ? "year" : "years"}, ${months} ${months === 1 ? "month" : "months"} old`;

  let groupCategory = isAm ? "ታዳጊ (1–2 ዓመት)" : "Toddler";
  if (years === 0) groupCategory = isAm ? "ጨቅላ (0–12 ወር)" : "Infant (0–12 mo)";
  else if (years === 1) groupCategory = isAm ? "ታዳጊ (1–2 ዓመት)" : "Toddler (1–2 yr)";
  else if (years === 2) groupCategory = isAm ? "ቅድመ መዋዕለ ሕጻናት (2–3 ዓመት)" : "Early Preschool (2–3 yr)";
  else if (years >= 3 && years <= 5) groupCategory = isAm ? "መዋዕለ ሕጻናት (3–5 ዓመት)" : "Preschool / Pre-K (3–5 yr)";
  else groupCategory = isAm ? "የትምህርት ዕድሜ (> 5 ዓመት)" : "School-age (> 5 yr)";

  return { text, badge: `${text} · ${groupCategory}`, isAppropriate: years >= 0 && years <= 7 };
}

function DaycareTermsPanel({ onClose, onAccept }: { onClose: () => void; onAccept: () => void }) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const sections = [
    {
      title: isAm ? "1. የተፈቀደላቸው ተቀባዮች እና የማንነት ማረጋገጫ" : "1. Authorized Guardian Pickup & Safety Verification",
      body: isAm
        ? "ልጆች የሚሰጡት ለተመዘገቡ ወላጆች፣ ህጋዊ አሳዳጊዎች እና አስቀድሞ ፈቃድ ለተሰጣቸው ሰዎች ብቻ ነው። በሚወሰዱበት ጊዜ ሰራተኞች ማንነትን በመታወቂያ ወይም በአሻራ ያረጋግጣሉ። ማንኛውም የተቀባይ ለውጥ በጽሑፍ ወይም በወላጅ መተግበሪያ መመዝገብ አለበት።"
        : "Children are released strictly to registered parents, legal guardians, and pre-authorized adult pickup contacts. All pickups require verified staff check-out, and adults may be verified using authorized biometric or photo credentials. Changes to pickup authorization must be registered in writing or via the verified parent app.",
    },
    {
      title: isAm ? "2. የድንገተኛ ህክምና ፍቃድ" : "2. Emergency Medical Treatment Authorization",
      body: isAm
        ? "ድንገተኛ ህመም ወይም አደጋ ቢከሰት ሰራተኞች ወዲያውኑ ወላጆችንና የአደጋ ጊዜ ተጠሪዎችን ያሳውቃሉ። ወላጅ ዴይኬሩ የመጀመሪያ ህክምና እርዳታ እንዲሰጥ እና አስፈላጊ ከሆነ ልጁን ወደ ቅርብ ህክምና ተቋም እንዲወስድ ፈቃድ ሰጥቷል።"
        : "In the event of an acute illness or medical emergency, daycare staff will immediately attempt to contact registered parents/guardians and emergency contacts. The parent authorizes the daycare to administer first aid and, if urgent hospital care is needed, transport the child to an accredited medical facility.",
    },
    {
      title: isAm ? "3. የመገኘት፣ የመግቢያ/መውጫ እና የጤና ደንብ" : "3. Attendance, Check-in / Check-out & Illness Policy",
      body: isAm
        ? "ወላጆች በተወሰነው የዴይኬር የስራ ሰዓት ልጆቻቸውን ያመጣሉ እንዲሁም ይወስዳሉ። የሌሎች ልጆችን ጤና ለመጠበቅ ተላላፊ ምልክቶች (ትኩሳት >38°C፣ ማስመለስ፣ ተላላፊ ሽፍታ) ያለባቸው ልጆች ሙሉ በሙሉ እስኪድኑ ቤት መቆየት አለባቸው።"
        : "Parents agree to log child check-in and pickup during designated center operational hours. Children exhibiting communicable symptoms (fever exceeding 38°C, vomiting, contagious rash) must remain home until cleared by a physician or 24 hours symptom-free to protect classroom health.",
    },
    {
      title: isAm ? "4. ወርሃዊ ክፍያ እና የክፍያ ደንቦች" : "4. Monthly Care Fees & Payment Terms",
      body: isAm
        ? "ወርሃዊ የዴይኬር ክፍያ በተስማሙበት እቅድ መሰረት በየወሩ ይከፈላል። ደረሰኞችና የክፍያ ማስረጃዎች በአንቀልባ የወላጅ መተግበሪያ ውስጥ ይገኛሉ።"
        : "Daycare stay and care fees are payable on a monthly recurring basis according to the agreed plan. Invoices and payment receipts are available in the Ankelba parent mobile app.",
    },
    {
      title: isAm ? "5. የግላዊነት እና የመረጃ ጥበቃ" : "5. Privacy, Records & Data Protection",
      body: isAm
        ? "የልጁ የእለት ሪፖርቶች፣ ፎቶዎች እና የጤና መረጃዎች በዴይኬሩ ውስጥ በሚስጥር ይጠበቃሉ። መረጃውን የሚያዩት የተመደቡ አስተማሪዎችና የተመዘገቡ ወላጆች ብቻ ናቸው (አዋጅ ቁ. 1321/2024)።"
        : "Child developmental notes, daily activity reports, photos, and health records are held strictly private within the daycare tenant. Access is restricted exclusively to assigned educators and registered parents/guardians in accordance with the Ethiopian Data Protection Proclamation No. 1321/2024.",
    },
  ];

  return (
    <div className="pf-terms-drawer" role="region" aria-label={isAm ? "የአንቀልባ ዴይኬር ደንቦች" : "Ankelba Daycare Terms & Guidelines"}>
      <div className="p-notice">
        <strong>{isAm ? "የወላጅ ስምምነት እና የመረጃ ጥበቃ መመሪያ (አዋጅ 1321/2024)" : "Parent Agreement & Regulatory Compliance Baseline (FDRE Proclamation 1321/2024)"}</strong>
        <p style={{ margin: "4px 0 0", fontSize: 13.5 }}>
          {isAm
            ? "ይህ ስምምነት የልጆችን ደህንነት፣ የጠዋትና የማታ መረከቢያ ማረጋገጫን፣ የድንገተኛ ህክምና ፍቃድን እና የሁለቱን ወገን ኃላፊነቶች ይገልጻል።"
            : "This agreement outlines child safety, daily drop-off/pickup authentication, emergency medical care consent, and operational responsibilities for all enrolled families."}
        </p>
      </div>
      {sections.map((sec) => (
        <section key={sec.title} style={{ borderBottom: "1px solid #E5E7EB", paddingBottom: 10 }}>
          <h4 style={{ fontSize: 14, color: "var(--navy)", margin: "0 0 6px" }}>{sec.title}</h4>
          <p style={{ fontSize: 13.5, color: "#4B5563", margin: 0, lineHeight: 1.55 }}>{sec.body}</p>
        </section>
      ))}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <Button type="button" variant="secondary" onClick={onClose}>{isAm ? "ዝጋ" : "Close"}</Button>
        <Button type="button" onClick={() => { onAccept(); onClose(); }}>
          <Icon name="check" size={16} /> {isAm ? "ተስማምቻለሁ እና አረጋግጣለሁ" : "I Accept & Confirm Terms"}
        </Button>
      </div>
    </div>
  );
}

function FamilyEnrollmentPage({
  ctx,
  busy,
  error,
  save,
  close,
}: {
  ctx: PageContext;
  busy: boolean;
  error: string;
  save: (values: Record<string, any>) => void;
  close: () => void;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { data, preview } = ctx;
  const [showTerms, setShowTerms] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [skipBiometricAfterSave, setSkipBiometricAfterSave] = useState(false);
  const pendingUploads = useRef(new Set<string>());
  const [uploadsPending, setUploadsPending] = useState(false);
  const trackUpload = (key: string, pending: boolean) => {
    if (pending) pendingUploads.current.add(key);
    else pendingUploads.current.delete(key);
    setUploadsPending(pendingUploads.current.size > 0);
  };

  const activeCaregiverIds = new Set(data.users.filter((u) => u.role === "caregiver" && u.status === "active").map((u) => Number(u.id)));
  const activeParents = useMemo(() => data.users.filter((u) => u.role === "parent" && u.status === "active"), [data.users]);
  const [parentMode, setParentMode] = useState<"new" | "existing">("new");
  const configuredGroups = data.groups.filter((g) => activeCaregiverIds.has(Number(g.lead_caregiver_id)));
  const initialGroupId = configuredGroups[0]?.id ? String(configuredGroups[0].id) : "";
  const initialGroup = configuredGroups.find((g) => String(g.id) === initialGroupId);
  const initialCaregiverId = initialGroup?.lead_caregiver_id ? String(initialGroup.lead_caregiver_id) : "";

  const [formData, setFormData] = useState({
    parent_user_id: "",
    parent_name: "",
    parent_email: "",
    parent_phone: "",
    parent_photo_url: "",
    parent_relationship: "Mother",
    parent_password: "",
    preferred_name: "",
    address: "",
    marital_status: "",
    second_parent_name: "",
    second_parent_relationship: "",
    second_parent_phone: "",
    second_parent_email: "",
    second_parent_photo_url: "",
    pickup_1_name: "",
    pickup_1_phone: "",
    pickup_2_name: "",
    pickup_2_phone: "",
    registration_date: today(),
    start_date: "",
    office_note: "",
    child_full_name: "",
    child_dob: "",
    child_gender: "female",
    child_photo_url: "",
    child_birth_certificate_url: "",
    child_group_id: initialGroupId,
    child_caregiver_id: initialCaregiverId,
    monthly_care_fee: "3500.00",
    allergy_note: "",
    care_note: "",
    sec_contact_name: "",
    sec_contact_relationship: "Father",
    sec_contact_phone: "",
    agreement_signed: false,
    terms_accepted: false,
  });

  const ageInfo = useMemo(() => calcAgeDetailed(formData.child_dob, locale), [formData.child_dob, locale]);
  const handleChange = (key: string, val: any) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
    if (key === "terms_accepted" && val) setValidationError("");
  };
  const handleGroupSelect = (grpId: string) => {
    const selectedGroup = data.groups.find((g) => String(g.id) === grpId);
    setFormData((prev) => ({
      ...prev,
      child_group_id: grpId,
      child_caregiver_id: selectedGroup?.lead_caregiver_id ? String(selectedGroup.lead_caregiver_id) : prev.child_caregiver_id,
    }));
  };
  const selectedGroupObj = data.groups.find((g) => String(g.id) === formData.child_group_id);
  const groupLeadName = selectedGroupObj?.lead_caregiver_name || userName(data, selectedGroupObj?.lead_caregiver_id);

  const selectedExistingParent = activeParents.find((p) => String(p.id) === formData.parent_user_id);
  const matchingExistingParentByEmail = useMemo(() => {
    const cleanEmail = formData.parent_email.trim().toLowerCase();
    if (!cleanEmail) return null;
    return activeParents.find((p) => String(p.email || "").trim().toLowerCase() === cleanEmail) || null;
  }, [activeParents, formData.parent_email]);
  const selectedParentFingerprintEnrolled = Boolean(
    selectedExistingParent && data.guardians.some((g) => Number(g.user_id) === Number(selectedExistingParent.id) && g.enrolled),
  );

  const submitFamily = (e: React.FormEvent, skipFingerprint = false) => {
    e.preventDefault();
    if (busy || pendingUploads.current.size) return;
    const formEl = e.currentTarget as HTMLFormElement;
    const submitted = new FormData(formEl);
    const values = {
      ...formData,
      ...Object.fromEntries(submitted.entries()),
      parent_user_id: parentMode === "existing" ? (submitted.get("parent_user_id") || formData.parent_user_id) : "",
      terms_accepted: submitted.has("terms_accepted"),
      agreement_signed: submitted.has("agreement_signed"),
      skip_fingerprint: skipFingerprint,
    };
    if (parentMode === "existing" && !values.parent_user_id) {
      setValidationError(isAm ? "እባክዎ ነባር የወላጅ / አሳዳጊ አካውንት ይምረጡ።" : "Please select an existing parent / guardian account.");
      return;
    }
    if ([1, 2].some((i) => Boolean(values[`pickup_${i}_name` as keyof typeof values]) !== Boolean(values[`pickup_${i}_phone` as keyof typeof values]))) {
      setValidationError(isAm ? "ለእያንዳንዱ ልጅ የሚወስድ ሰው ስምም ሆነ ስልክ ቁጥር ያስገቡ።" : "Enter both the name and phone for each pickup contact.");
      return;
    }
    if (!values.terms_accepted) {
      setValidationError(isAm ? "ከመቀጠልዎ በፊት ወላጅ/አሳዳጊ የዴይኬር ደንቦችንና መመሪያዎችን መቀበሉን ያረጋግጡ።" : "Please review and confirm that the parent/guardian accepts the Daycare Terms & Policies before proceeding.");
      return;
    }
    if (!values.child_group_id || !values.child_caregiver_id) {
      setValidationError(isAm ? "ይህን ልጅ ከመመዝገብዎ በፊት የተዘጋጀ ክፍል እና አስተማሪ ይምረጡ።" : "Choose a configured classroom and caregiver before enrolling this child.");
      return;
    }
    setValidationError("");
    void Promise.resolve(save(values)).catch(() => {});
  };

  const handleSubmit = (e: React.FormEvent) => submitFamily(e, skipBiometricAfterSave);

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 20 }}>
      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "1. የዋና ወላጅ / አሳዳጊ አካውንት እና መገለጫ" : "1. Primary Parent / Guardian Account"}</h3>
        </div>
        {activeParents.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
            <Button type="button" variant={parentMode === "new" ? "primary small" : "secondary small"} onClick={() => { setParentMode("new"); setValidationError(""); }}>
              {isAm ? "አዲስ የወላጅ አካውንት ፍጠር" : "New Parent Account"}
            </Button>
            <Button type="button" variant={parentMode === "existing" ? "primary small" : "secondary small"} onClick={() => { setParentMode("existing"); setValidationError(""); }}>
              {isAm ? "ነባር ወላጅ ይምረጡ (ወንድም/እህት ጨምር)" : "Existing Parent (Add Sibling)"}
            </Button>
          </div>
        )}
        {parentMode === "existing" ? (
          <div style={{ display: "grid", gap: 12 }}>
            <div className="p-form-grid">
              <label className="wide">
                {isAm ? "ነባር የወላጅ / አሳዳጊ አካውንት *" : "Existing parent / guardian account *"}
                <select required value={formData.parent_user_id} name="parent_user_id" onChange={(e) => handleChange("parent_user_id", e.target.value)}>
                  <option value="">{isAm ? "ወላጅ ይምረጡ…" : "Select parent account…"}</option>
                  {activeParents.map((p) => (
                    <option key={p.id} value={p.id}>{p.email ? `${p.name} (${p.email})` : p.name}</option>
                  ))}
                </select>
              </label>
              <label>
                {isAm ? "ከልጁ ጋር ያለው ዝምድና" : "Relationship to child"}
                <select value={formData.parent_relationship} name="parent_relationship" onChange={(e) => handleChange("parent_relationship", e.target.value)}>
                  {[["Mother", dict.common.relationships.mother], ["Father", dict.common.relationships.father], ["Legal Guardian", dict.common.relationships.guardian], ["Grandmother", dict.common.relationships.grandmother], ["Grandfather", dict.common.relationships.grandfather], ["Aunt", dict.common.relationships.aunt], ["Uncle", dict.common.relationships.uncle], ["Other", dict.common.relationships.other]].map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
                </select>
              </label>
            </div>
            {selectedExistingParent && (
              <div className="p-notice">
                {selectedParentFingerprintEnrolled
                  ? (isAm ? `${selectedExistingParent.name} ቀድሞ የጣት አሻራ ስላስመዘገቡ ለዚህ ልጅ በራስ-ሰር ይጋራል።` : `${selectedExistingParent.name} already has an enrolled fingerprint on file — it will apply automatically to this child.`)
                  : (isAm ? `${selectedExistingParent.name} ገና የጣት አሻራ አላስመዘገቡም፤ ከምዝገባ በኋላ አንዴ ይመዘገባል።` : `${selectedExistingParent.name} does not have an enrolled fingerprint yet; you can enroll it once after saving.`)}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="p-form-grid">
              <label>{isAm ? "ሙሉ ስም *" : "Full name *"}<input required placeholder={isAm ? "ለምሳሌ፦ ሳራ መንግስቱ" : "e.g., Sara Mengistu"} value={formData.parent_name} name="parent_name" onChange={(e) => handleChange("parent_name", e.target.value)} /></label>
              <label>{isAm ? "ኢሜይል አድራሻ (መግቢያ) *" : "Email address (login username) *"}<input type="email" required placeholder="sara@example.com" value={formData.parent_email} name="parent_email" onChange={(e) => handleChange("parent_email", e.target.value)} /></label>
              <label>{isAm ? "ስልክ ቁጥር *" : "Phone number *"}<input type="tel" required placeholder="+251 911 223 344" value={formData.parent_phone} name="parent_phone" onChange={(e) => handleChange("parent_phone", e.target.value)} /></label>
              <label>{isAm ? "ከልጁ ጋር ያለው ዝምድና" : "Relationship to child"}<select value={formData.parent_relationship} name="parent_relationship" onChange={(e) => handleChange("parent_relationship", e.target.value)}>{[["Mother", dict.common.relationships.mother], ["Father", dict.common.relationships.father], ["Legal Guardian", dict.common.relationships.guardian], ["Grandmother", dict.common.relationships.grandmother], ["Grandfather", dict.common.relationships.grandfather], ["Aunt", dict.common.relationships.aunt], ["Uncle", dict.common.relationships.uncle], ["Other", dict.common.relationships.other]].map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}</select></label>
              <label className="wide">{isAm ? "የወላጅ መተግበሪያ ጊዜያዊ የይለፍ ቃል *" : "Parent app temporary password *"}<PasswordInput type="password" required={!preview} minLength={8} placeholder={isAm ? "ቢያንስ 8 ፊደል ወይም ቁጥር (ለምሳሌ Welcome2026!)" : "At least 8 characters (e.g., Welcome2026!)"} value={formData.parent_password} name="parent_password" onChange={(e) => handleChange("parent_password", e.target.value)} /><small>{isAm ? "ወላጁ ወደ አንቀልባ የወላጅ መተግበሪያ የሚገባው በዚህ የይለፍ ቃል ነው።" : "The parent will sign in to the Ankelba Parent mobile app with this password."}</small></label>
            </div>
            <ImageDropzone label={isAm ? "የወላጅ / አሳዳጊ ፎቶ" : "Parent / guardian photo"} value={formData.parent_photo_url} onChange={(url) => handleChange("parent_photo_url", url)} disabled={busy} onProcessingChange={(p) => trackUpload("parent", p)} promptTitle={isAm ? "የወላጅ ፎቶ ይምረጡ" : "Choose parent photo"} promptSubtitle={isAm ? "ግልጽ የፊት ፎቶ · JPG, PNG ወይም WebP" : "Clear face photo · JPG, PNG or WebP"} icon="user" circlePreview />
            <div className="p-form-grid">
              {([
                ["address", isAm ? "የቤት አድራሻ" : "Home address", "text"], ["marital_status", isAm ? "የጋብቻ ሁኔታ" : "Marital status", "text"],
                ["second_parent_name", isAm ? "የሁለተኛ ወላጅ / አሳዳጊ ስም" : "Second parent / guardian name", "text"], ["second_parent_relationship", isAm ? "ከልጁ ጋር ያለው ዝምድና" : "Relationship to child", "text"],
                ["second_parent_phone", isAm ? "የሁለተኛ ወላጅ ስልክ" : "Second parent phone", "tel"], ["second_parent_email", isAm ? "የሁለተኛ ወላጅ ኢሜይል" : "Second parent email", "email"],
              ] as const).map(([key, lbl, type]) => <label key={key}>{lbl}<input type={type} value={formData[key]} onChange={(e) => handleChange(key, e.target.value)} /></label>)}
            </div>
            <ImageDropzone label={isAm ? "የሁለተኛ ወላጅ / አሳዳጊ ፎቶ (አማራጭ)" : "Second parent / guardian photo (optional)"} value={formData.second_parent_photo_url} onChange={(url) => handleChange("second_parent_photo_url", url)} disabled={busy} onProcessingChange={(p) => trackUpload("second_parent", p)} circlePreview />
            <small style={{ color: "var(--muted)" }}>{isAm ? "የሁለተኛ ወላጅ መረጃ ለምዝገባ ነው፤ የመተግበሪያ መግቢያ እና ልጅ የመውሰድ ፈቃድ ለብቻ ይስተካከላሉ።" : "Second parent details are for registration; an account and pickup authorization are managed separately."}</small>
          </>
        )}
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "2. የልጁ መረጃ እና ሰነዶች" : "2. Child Information & Official Documents"}</h3>
        </div>
        <div className="p-form-grid">
          <label>{isAm ? "የልጁ ሙሉ ስም *" : "Child’s full name *"}<input required placeholder={isAm ? "ለምሳሌ፦ ናትናኤል ዳዊት" : "e.g., Nathaniel Dawit"} value={formData.child_full_name} name="child_full_name" onChange={(e) => handleChange("child_full_name", e.target.value)} /></label>
          <label>{isAm ? "ተመራጭ ስም / ቅጽል ስም" : "Preferred name"}<input value={formData.preferred_name} onChange={(e) => handleChange("preferred_name", e.target.value)} /></label>
          <label>{isAm ? "የተወለደበት ቀን *" : "Date of birth *"}<input type="date" required max={today()} value={formData.child_dob} name="child_dob" onChange={(e) => handleChange("child_dob", e.target.value)} />{formData.child_dob && <small style={{ color: "#1E40AF", fontWeight: 600 }}>{isAm ? "የተሰላ ዕድሜ፦" : "Calculated Age:"} {ageInfo.text}</small>}</label>
          <label className="wide">{isAm ? "ጾታ" : "Gender"}<select value={formData.child_gender} name="child_gender" onChange={(e) => handleChange("child_gender", e.target.value)}><option value="female">{isAm ? "ሴት" : "Female"}</option><option value="male">{isAm ? "ወንድ" : "Male"}</option></select></label>
        </div>
        <ImageDropzone label={isAm ? "የልጁ ፎቶ (ለመገኘት መዝገብ እና መለያ)" : "Child Portrait Photo (Attendance & Identification)"} value={formData.child_photo_url} onChange={(url) => handleChange("child_photo_url", url)} disabled={busy} onProcessingChange={(p) => trackUpload("child", p)} promptTitle={isAm ? "የልጁን ፎቶ እዚህ ያድርጉ ወይም ፋይል ይምረጡ" : "Drop child photo here, or browse files"} promptSubtitle={isAm ? "ግልጽ የፊት ፎቶ · PNG, JPG" : "Clear front face portrait · PNG, JPG"} icon="child" circlePreview />
        <ImageDropzone label={isAm ? "የልደት የምስክር ወረቀት (ፎቶ ወይም PDF)" : "Official Birth Certificate (Upload Photo or PDF File)"} value={formData.child_birth_certificate_url} onChange={(url) => handleChange("child_birth_certificate_url", url)} disabled={busy} onProcessingChange={(p) => trackUpload("certificate", p)} promptTitle={isAm ? "የልደት ሰርተፊኬት ፋይል እዚህ ይምረጡ (ፎቶ ወይም PDF)" : "Choose or drag birth certificate file here (Photo or PDF)"} promptSubtitle={isAm ? "ከስልክዎ ወይም ኮምፒውተርዎ PDF, PNG, JPG ይደግፋል" : "Supports PDF, PNG, JPG from your device"} icon="file" allowPdf allowUrl={false} />
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "3. የክፍል፣ የአስተማሪ እና የክፍያ ምደባ" : "3. Classroom, Primary Caregiver & Fee Assignment"}</h3>
        </div>
        <div className="p-form-grid">
          <label>{isAm ? "ክፍል / ቡድን *" : "Classroom group *"}<select required aria-label={isAm ? "ክፍል / ቡድን" : "Classroom group"} value={formData.child_group_id} name="child_group_id" onChange={(e) => handleGroupSelect(e.target.value)}><option value="">{isAm ? "ክፍል ይምረጡ" : "Select classroom group"}</option>{configuredGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>{selectedGroupObj && groupLeadName && <small style={{ color: "#008794", fontWeight: 600 }}>{dict.portal.pages.leadCaregiverLabel}: {groupLeadName}</small>}</label>
          <label>{isAm ? "የተመደበ ዋና አስተማሪ *" : "Assigned primary caregiver (Lead Teacher) *"}<select required value={formData.child_caregiver_id} name="child_caregiver_id" onChange={(e) => handleChange("child_caregiver_id", e.target.value)}><option value="">{isAm ? "አልተመደበም (አስተማሪ ይምረጡ)" : "Unassigned (Select educator)"}</option>{data.users.filter((u) => u.role === "caregiver" && u.status === "active").map((u) => <option key={u.id} value={u.id}>{u.name} {u.title ? `(${u.title})` : ""}</option>)}</select></label>
          <label className="wide">{isAm ? "ወርሃዊ ክፍያ (ብር) *" : "Monthly care fee (ETB) *"}<input type="number" step="0.01" min="0" required placeholder="3500.00" value={formData.monthly_care_fee} name="monthly_care_fee" onChange={(e) => handleChange("monthly_care_fee", e.target.value)} /><small>{isAm ? "ለዚህ ልጅ የተስማሙበት መደበኛ ወርሃዊ ክፍያ" : "Agreed baseline monthly care fee for this child"}</small></label>
        </div>
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "4. እንክብካቤ፣ አለርጂ እና የአደጋ ጊዜ / የመውሰድ ተጠሪዎች" : "4. Care Notes, Allergies & Emergency / Pickup Contacts"}</h3>
        </div>
        <div className="p-form-grid">
          <label className="wide">{isAm ? "አለርጂ ወይም የምግብ ገደብ" : "Allergies or dietary restrictions"}<input placeholder={isAm ? "ለምሳሌ፦ ለኦቾሎኒ አለርጂ አለበት (ከሌለ ባዶ ይተዉት)" : "e.g., Peanut allergy — carries EpiPen (or leave empty if none)"} value={formData.allergy_note} name="allergy_note" onChange={(e) => handleChange("allergy_note", e.target.value)} /></label>
          <label className="wide">{isAm ? "ልዩ የእንክብካቤ / እንቅልፍ / ህክምና መመሪያ" : "Special care / sleep / medical instructions"}<textarea rows={2} value={formData.care_note} name="care_note" onChange={(e) => handleChange("care_note", e.target.value)} /></label>
          <label>{isAm ? "ሁለተኛ ተጠሪ ስም (አማራጭ)" : "Secondary contact name (optional)"}<input value={formData.sec_contact_name} name="sec_contact_name" onChange={(e) => handleChange("sec_contact_name", e.target.value)} /></label>
          <label>{isAm ? "የሁለተኛ ተጠሪ ስልክ" : "Secondary contact phone"}<input type="tel" value={formData.sec_contact_phone} name="sec_contact_phone" onChange={(e) => handleChange("sec_contact_phone", e.target.value)} /></label>
          {([
            ["pickup_1_name", isAm ? "ተቀባይ 1 ስም" : "Pickup contact 1 name", "text"], ["pickup_1_phone", isAm ? "ተቀባይ 1 ስልክ" : "Pickup contact 1 phone", "tel"],
            ["pickup_2_name", isAm ? "ተቀባይ 2 ስም" : "Pickup contact 2 name", "text"], ["pickup_2_phone", isAm ? "ተቀባይ 2 ስልክ" : "Pickup contact 2 phone", "tel"],
            ["registration_date", isAm ? "የምዝገባ ቀን" : "Date of registration", "date"], ["start_date", isAm ? "የሚጀምርበት ቀን" : "Start date", "date"],
            ["office_note", isAm ? "የቢሮ ማስታወሻ" : "Office note", "text"],
          ] as const).map(([key, lbl, type]) => <label key={key}>{lbl}<input type={type} value={formData[key]} onChange={(e) => handleChange(key, e.target.value)} /></label>)}
        </div>
      </section>

      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "5. የምዝገባ ስምምነት እና ደንቦች" : "5. Enrollment Agreement & Policy Acceptance"}</h3>
        </div>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
          <input type="checkbox" checked={formData.agreement_signed} name="agreement_signed" onChange={(e) => handleChange("agreement_signed", e.target.checked)} style={{ marginTop: 3 }} />
          <div>
            <strong>{isAm ? "የተፈረመ የወላጅ እና የዴይኬር ስምምነት ቅጽ ተረጋግጦ ተቀምጧል" : "Signed Parent-Daycare Agreement Form Verified & on File"}</strong>
            <p className="p-desk-muted" style={{ margin: "2px 0 0" }}>{isAm ? "ቤተሰቡ የምዝገባ ውሉን እና የድንገተኛ ህክምና ፍቃድ ቅጹን መፈረሙን ያረጋግጡ።" : "Confirm that the family has signed the physical or electronic daycare enrollment contract and medical emergency consent form."}</p>
          </div>
        </label>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
          <input type="checkbox" checked={formData.terms_accepted} name="terms_accepted" onChange={(e) => handleChange("terms_accepted", e.target.checked)} style={{ marginTop: 3 }} />
          <div>
            <strong>{isAm ? "ወላጅ/አሳዳጊ የዴይኬሩን ደንቦችና የደህንነት መመሪያዎች አንብበው መስማማታቸውን አረጋግጣለሁ *" : "I confirm the parent/guardian has read, understood, and agreed to the Daycare Terms of Service & Safety Policies *"}</strong>
            <div>
              <button type="button" onClick={() => setShowTerms((s) => !s)} style={{ background: "none", border: "none", color: "#008794", fontSize: 13, fontWeight: 700, cursor: "pointer", padding: 0, textDecoration: "underline", marginTop: 4 }}>
                {showTerms ? (isAm ? "ደንቦችን ደብቅ" : "Hide Terms & Policies") : (isAm ? "ደንቦችንና መመሪያዎችን እይ" : "Review Terms & Policies")}
              </button>
            </div>
          </div>
        </label>
        {showTerms && <DaycareTermsPanel onClose={() => setShowTerms(false)} onAccept={() => handleChange("terms_accepted", true)} />}

        {(validationError || error) && <div role="alert" className="p-error">{validationError || error}</div>}
        {parentMode === "new" && matchingExistingParentByEmail && (
          <div className="p-notice" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <span>
              {isAm
                ? `ይህ ኢሜይል ቀድሞ ከ${matchingExistingParentByEmail.name} ጋር ተመዝግቧል። ወንድም/እህት ለመጨመር ነባሩን ወላጅ ይምረጡ።`
                : `This email already belongs to ${matchingExistingParentByEmail.name}. Switch to Existing Parent to link another child / sibling cleanly.`}
            </span>
            <Button
              type="button"
              variant="secondary small"
              onClick={() => {
                setParentMode("existing");
                handleChange("parent_user_id", String(matchingExistingParentByEmail.id));
                setValidationError("");
              }}
            >
              {isAm ? "ነባሩን ወላጅ ምረጥ" : "Use existing parent"}
            </Button>
          </div>
        )}
        <div className="pf-form-actions">
          <Button variant="secondary" type="button" onClick={close} disabled={busy}>{dict.common.cancel}</Button>
          {!preview && !(parentMode === "existing" && selectedParentFingerprintEnrolled) && (
            <Button
              variant="secondary"
              type="submit"
              disabled={busy || uploadsPending}
              onClick={() => setSkipBiometricAfterSave(true)}
            >
              {isAm ? "ያለ አሻራ አስቀምጥ (በኋላ ይመዝገብ)" : "Save without fingerprint (Manual ID)"}
            </Button>
          )}
          <Button type="submit" disabled={busy || uploadsPending} onClick={() => setSkipBiometricAfterSave(false)}>
            {busy ? (isAm ? "ቤተሰቡን በማስቀመጥ ላይ…" : "Saving family…") : uploadsPending ? dict.portal.ui.preparingFileShort : preview ? (isAm ? "በሙከራ መዝግብ" : "Register family in preview") : (parentMode === "existing" && selectedParentFingerprintEnrolled) ? (isAm ? "ወንድም/እህትን አስቀምጥና አገናኝ" : "Save & link sibling") : (isAm ? "አስቀምጥና አሻራ መዝግብ" : "Save & enroll fingerprint")}
          </Button>
        </div>
      </section>
    </form>
  );
}

function AssignCaregiverPage({ caregiver, data, busy, error, close, onSave }: { caregiver: Row; data: Dataset; busy: boolean; error: string; close: () => void; onSave: (childIds: number[], groupId?: number) => void }) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [selectedGroup, setSelectedGroup] = useState("");
  const initialAssigned = useMemo(() => new Set(data.children.filter((c) => c.caregiver_id === caregiver.id && c.enrollment_status === "active").map((c) => c.id)), [data.children, caregiver.id]);
  const [selectedChildren, setSelectedChildren] = useState<Set<number>>(initialAssigned);
  const [searchFilter, setSearchFilter] = useState("");

  const handleGroupSelect = (grpId: string) => {
    setSelectedGroup(grpId);
    if (!grpId) return;
    const gId = Number(grpId);
    const inGroup = data.children.filter((c) => c.group_id === gId && c.enrollment_status === "active").map((c) => c.id);
    setSelectedChildren((prev) => {
      const next = new Set(prev);
      inGroup.forEach((id) => next.add(id));
      return next;
    });
  };
  const toggleChild = (id: number) => setSelectedChildren((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const filteredChildren = data.children.filter((c) => c.enrollment_status === "active" && (!searchFilter || c.full_name.toLowerCase().includes(searchFilter.toLowerCase())));

  return (
    <section className="pf-section">
      <div className="pf-section-head"><h3>{isAm ? `ልጆችን ለ${caregiver.name} መድብ` : `Assign Students to ${caregiver.name}`}</h3></div>
      <p className="p-desk-muted" style={{ margin: 0 }}>{isAm ? <>ለ<strong>{caregiver.name}</strong> ({caregiver.title || dict.portal.topbar.caregiverRole}) ልጆችን ወይም ሙሉ ክፍል ይምረጡ።</> : <>Select children or an entire classroom to assign to <strong>{caregiver.name}</strong> ({caregiver.title || "Caregiver"}).</>}</p>
      <label className="pf-field"><span className="pf-field-label">{isAm ? "ሙሉ ክፍል በአንድ ጊዜ ምረጥ" : "Quick Assign Entire Classroom Group"}</span>
        <select value={selectedGroup} onChange={(e) => handleGroupSelect(e.target.value)}><option value="">{isAm ? "ሁሉንም ተማሪዎቹን ለመምረጥ ክፍል ይምረጡ…" : "Choose a classroom to select all its students…"}</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </label>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <strong>{isAm ? `የተመደቡ ልጆች (${selectedChildren.size} ተመርጠዋል)` : `Assigned Students (${selectedChildren.size} selected)`}</strong>
        <div style={{ display: "flex", gap: 8 }}>
          <Button variant="quiet small" type="button" onClick={() => setSelectedChildren(new Set(data.children.filter((c) => c.enrollment_status === "active").map((c) => c.id)))}>{isAm ? "ሁሉንም ምረጥ" : "Select All"}</Button>
          <Button variant="quiet small" type="button" onClick={() => setSelectedChildren(new Set())}>{isAm ? "ሁሉንም አንሳ" : "Deselect All"}</Button>
        </div>
      </div>
      <input type="search" placeholder={isAm ? "ልጆችን በስም ይፈልጉ…" : "Search students by name…"} value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} />
      <div className="pf-list-stack">
        {filteredChildren.map((c) => (
          <label key={c.id} className="pf-subrecord" style={{ cursor: "pointer", background: selectedChildren.has(c.id) ? "#eff6ff" : undefined }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <input type="checkbox" checked={selectedChildren.has(c.id)} onChange={() => toggleChild(c.id)} />
              <strong>{c.full_name}</strong>
            </span>
            <span className="p-desk-muted">{data.groups.find((g) => g.id === c.group_id)?.name || (isAm ? "ክፍል የለም" : "No classroom")}</span>
          </label>
        ))}
      </div>
      {error && <div role="alert" className="p-error">{error}</div>}
      <div className="pf-form-actions">
        <Button variant="secondary" type="button" onClick={close} disabled={busy}>{dict.common.cancel}</Button>
        <Button type="button" disabled={busy} onClick={() => onSave(Array.from(selectedChildren), selectedGroup ? Number(selectedGroup) : undefined)}>{busy ? dict.portal.ui.saving : (isAm ? `ምደባውን አስቀምጥ (${selectedChildren.size} ልጆች)` : `Save Assignments (${selectedChildren.size} children)`)}</Button>
      </div>
    </section>
  );
}

function AssignChildPage({ child, data, busy, error, close, onSave }: { child: Row; data: Dataset; busy: boolean; error: string; close: () => void; onSave: (caregiverId: number | null, groupId: number | null) => void }) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [caregiverId, setCaregiverId] = useState(child.caregiver_id ? String(child.caregiver_id) : "");
  const [groupId, setGroupId] = useState(child.group_id ? String(child.group_id) : "");
  return (
    <section className="pf-section">
      <div className="pf-section-head"><h3>{isAm ? `አስተማሪ እና ክፍል መድብ፦ ${child.full_name}` : `Assign Caregiver & Group: ${child.full_name}`}</h3></div>
      <div className="p-form-grid">
        <label>{isAm ? "ዋና አስተማሪ" : "Primary Caregiver / Educator"}<select value={caregiverId} onChange={(e) => setCaregiverId(e.target.value)}><option value="">{isAm ? "አልተመደበም (አስተማሪ የለም)" : "Unassigned (No caregiver)"}</option>{data.users.filter((u) => u.role === "caregiver" && u.status === "active").map((u) => <option key={u.id} value={u.id}>{u.name} {u.title ? `(${u.title})` : ""}</option>)}</select></label>
        <label>{dict.portal.pages.classroomGroupsLabel}<select value={groupId} onChange={(e) => setGroupId(e.target.value)}><option value="">{isAm ? "አልተመደበም (ክፍል የለም)" : "Unassigned (No classroom group)"}</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      </div>
      {error && <div role="alert" className="p-error">{error}</div>}
      <div className="pf-form-actions">
        <Button variant="secondary" type="button" onClick={close} disabled={busy}>{dict.common.cancel}</Button>
        <Button type="button" disabled={busy} onClick={() => onSave(caregiverId ? Number(caregiverId) : null, groupId ? Number(groupId) : null)}>{busy ? dict.portal.ui.saving : (isAm ? "ምደባውን አስቀምጥ" : "Save Assignment")}</Button>
      </div>
    </section>
  );
}

function AssignGroupCaregiverPage({ group, data, busy, error, close, onSave }: { group: Row; data: Dataset; busy: boolean; error: string; close: () => void; onSave: (caregiverId: number | null, assignChildren: boolean) => void }) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [caregiverId, setCaregiverId] = useState(group.lead_caregiver_id ? String(group.lead_caregiver_id) : "");
  const [assignChildren, setAssignChildren] = useState(true);
  const activeChildrenCount = data.children.filter((c) => c.group_id === group.id && c.enrollment_status === "active").length;
  return (
    <section className="pf-section">
      <div className="pf-section-head"><h3>{isAm ? `ለ${group.name} ዋና አስተማሪ መድብ` : `Assign Lead Caregiver to ${group.name}`}</h3></div>
      <div className="p-form-grid">
        <label className="wide">{dict.portal.pages.leadCaregiverLabel}<select value={caregiverId} onChange={(e) => setCaregiverId(e.target.value)}><option value="">{isAm ? "አልተመደበም (ዋና አስተማሪ የለም)" : "Unassigned (No lead caregiver)"}</option>{data.users.filter((u) => u.role === "caregiver" && u.status === "active").map((u) => <option key={u.id} value={u.id}>{u.name} {u.title ? `(${u.title})` : ""}</option>)}</select></label>
        <label className="wide p-check-field"><span><input type="checkbox" checked={assignChildren} onChange={(e) => setAssignChildren(e.target.checked)} /> {isAm ? `በዚህ ክፍል ውስጥ ያሉትን ${activeChildrenCount} ንቁ ልጆች ለዚህ አስተማሪ መድብ` : `Also assign all ${activeChildrenCount} active children in this group`}</span></label>
      </div>
      {error && <div role="alert" className="p-error">{error}</div>}
      <div className="pf-form-actions">
        <Button variant="secondary" type="button" onClick={close} disabled={busy}>{dict.common.cancel}</Button>
        <Button type="button" disabled={busy} onClick={() => onSave(caregiverId ? Number(caregiverId) : null, assignChildren)}>{busy ? dict.portal.ui.saving : (isAm ? "የክፍል ምደባውን አስቀምጥ" : "Save Group Assignment")}</Button>
      </div>
    </section>
  );
}

export default function PortalFormPage({
  modal,
  ctx,
  busy,
  error,
  save,
  close,
}: {
  modal: { kind: string; row: Row };
  ctx: PageContext;
  busy: boolean;
  error: string;
  save: (v: Record<string, any>) => any;
  close: () => void;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { kind, row } = modal;
  const { data, date, preview } = ctx;
  const options = (rows: Row[], key = "name") => rows.map((r) => ({ value: String(r.id), label: r[key] }));
  const field = (key: string, fldLabel: string, type = "text", required = true, extra: Partial<FieldSpec> = {}): FieldSpec => ({ key, label: fldLabel, type, required, ...extra });

  let title = isAm ? "መረጃን ይመልከቱ" : "Review record";
  let eyebrow = isAm ? "መደበኛ ቅጽ" : "Formal Entry Form";
  let submit = preview ? (isAm ? "በሙከራ አስቀምጥ" : "Save in preview") : dict.portal.ui.saveChanges;
  let detail: React.ReactNode = null;
  let fields: FieldSpec[] = [];
  let initial: Record<string, any> = { ...row };
  let bodyNode: React.ReactNode = null;

  if (kind === "create-daily-report") {
    title = isAm ? "የዕለት ሪፖርት ጻፍ" : "Write Daily Report";
    eyebrow = isAm ? "ዕለታዊ የክብካቤ ሪፖርት" : "Daily Care & Activity Report";
    bodyNode = (
      <section className="pf-section">
        <DailyReportComposer
          childrenList={data.children.filter((c) => c.enrollment_status === "active")}
          groups={data.groups}
          defaultDate={ctx.date}
          busy={busy}
          errorMessage={error}
          onCancel={close}
          onSubmitReport={async (payload) => { try { await save(payload); return true; } catch { return false; } }}
        />
      </section>
    );
  } else if (kind === "family") {
    title = isAm ? "አዲስ ቤተሰብ፣ ወላጅ እና ልጅ መዝግብ" : "Register Family, Parent & Child";
    eyebrow = preview ? (isAm ? "የምዝገባ ቅጽ" : "Enrollment Form") : (isAm ? "ደረጃ 1 ከ 2 · መደበኛ የቤተሰብ ምዝገባ" : "Step 1 of 2 · Formal Family Enrollment");
    bodyNode = <FamilyEnrollmentPage ctx={ctx} busy={busy} error={error} save={save} close={close} />;
  } else if (kind === "pickup") {
    title = `${dict.portal.pages.verifyPickupBtn} · ${row.full_name || ""}`;
    eyebrow = isAm ? "የተቀባይ ማንነት ማረጋገጫ" : "Authorized Pickup Verification";
    bodyNode = <BiometricPickupModal inline row={row} data={data} onSave={save} onClose={close} />;
  } else if (kind === "enroll-biometric") {
    title = `${row.enrolled ? (isAm ? "አሻራ እንደገና ይመዝግቡ" : "Re-enroll Fingerprint") : (isAm ? "አሻራ ይመዝግቡ" : "Enroll Fingerprint")} · ${row.guardian_name || ""}`;
    eyebrow = isAm ? "የአሳዳጊ አሻራ ምዝገባ" : "Guardian Biometric Enrollment";
    bodyNode = <BiometricEnrollModal inline row={row as any} onSuccess={() => {}} onClose={close} />;
  } else if (kind === "assign-caregiver") {
    title = isAm ? `ልጆችን ለ${row.name} መድብ` : `Assign Students to ${row.name}`;
    bodyNode = <AssignCaregiverPage caregiver={row} data={data} busy={busy} error={error} close={close} onSave={(child_ids, group_id) => void Promise.resolve(save({ child_ids, group_id })).catch(() => {})} />;
  } else if (kind === "assign-child-caregiver") {
    title = isAm ? `አስተማሪ እና ክፍል መድብ፦ ${row.full_name}` : `Assign Caregiver & Group: ${row.full_name}`;
    bodyNode = <AssignChildPage child={row} data={data} busy={busy} error={error} close={close} onSave={(caregiver_id, group_id) => void Promise.resolve(save({ caregiver_id, group_id })).catch(() => {})} />;
  } else if (kind === "assign-group-caregiver") {
    title = isAm ? `ለ${row.name} ዋና አስተማሪ መድብ` : `Assign Lead Caregiver to ${row.name}`;
    bodyNode = <AssignGroupCaregiverPage group={row} data={data} busy={busy} error={error} close={close} onSave={(lead_caregiver_id, assign_children) => void Promise.resolve(save({ lead_caregiver_id, assign_children })).catch(() => {})} />;
  } else if (kind === "caregiver" || (kind === "user" && row.role === "caregiver")) {
    title = row.id ? (isAm ? "የአስተማሪ መገለጫ አስተካክል" : "Edit Caregiver Profile") : (isAm ? "አዲስ አስተማሪ መዝግብ" : "Register Caregiver");
    eyebrow = isAm ? "የሰራተኛ ምዝገባ" : "Staff & Caregiver Registration";
    initial = { role: "caregiver", ...row };
    fields = [
      field("name", isAm ? "ሙሉ ስም" : "Full name"),
      field("email", isAm ? "ኢሜይል አድራሻ" : "Email address", "email"),
      field("phone", isAm ? "ስልክ ቁጥር" : "Phone number", "tel", false),
      field("photo_url", isAm ? "የአስተማሪ ፎቶ" : "Caregiver profile photo", "image", false, { wide: true }),
      field("title", isAm ? "የስራ መደብ / ማዕረግ" : "Job title / Designation", "text", false),
      field("shift", isAm ? "የስራ ሰዓት / ፈረቃ" : "Working hours / Shift", "text", false, { wide: true }),
      field("qualifications", isAm ? "CV፣ ሬዙሜ እና የምስክር ወረቀት (PDF ወይም ፎቶ)" : "CV, Resume & Certification Documents (PDF or Image)", "document", false, { wide: true }),
      field("emergency_contact", isAm ? "የሰራተኛው የአደጋ ጊዜ ተጠሪ" : "Staff emergency contact", "text", false, { wide: true }),
    ];
    if (!row.id && !preview) fields.push(field("password", isAm ? "ጊዜያዊ የይለፍ ቃል" : "Temporary account password", "password", true, { wide: true }));
  } else if (kind === "user") {
    title = row.id ? (isAm ? "የወላጅ/ተቀባይ መረጃ አስተካክል" : "Edit parent / guardian") : (isAm ? "ወላጅ/ተቀባይ መዝግብ" : "Register parent / guardian");
    fields = [field("name", isAm ? "ሙሉ ስም" : "Full name"), field("email", isAm ? "ኢሜይል አድራሻ" : "Email address", "email"), field("phone", isAm ? "ስልክ ቁጥር" : "Phone number", "tel", false), field("photo_url", isAm ? "የወላጅ / ተቀባይ ፎቶ" : "Parent / guardian photo", "image", false, { wide: true })];
    if (!row.id && !preview) fields.push(field("password", isAm ? "ጊዜያዊ የይለፍ ቃል" : "Temporary password", "password", true, { wide: true }));
  } else if (kind === "child") {
    title = row.id ? (isAm ? "የልጁን መረጃ አስተካክል" : "Edit child profile") : (isAm ? "ልጅ / ወንድም እህት መዝግብ" : "Register child / sibling");
    eyebrow = isAm ? "የልጅ መዝገብ ቅጽ" : "Child Enrollment Record";
    const activeParents = data.users.filter((u) => u.role === "parent" && u.status === "active");
    initial = {
      gender: "female",
      enrollment_status: "active",
      ...row,
      dob: dayOf(row.dob),
      ...(!row.id ? { parent_user_id: "", parent_relationship: "Mother", parent_pickup_authorized: true } : {}),
    };
    fields = [
      field("full_name", isAm ? "የልጁ ሙሉ ስም" : "Child’s full name"),
      field("dob", isAm ? "የተወለደበት ቀን" : "Date of birth", "date", true, { max: today() }),
      field("gender", isAm ? "ጾታ" : "Gender", "select", true, { options: ["female", "male"].map((v) => ({ value: v, label: isAm ? (v === "female" ? "ሴት" : "ወንድ") : label(v) })) }),
      field("enrollment_status", isAm ? "የምዝገባ ሁኔታ" : "Enrollment", "select", true, { options: ["active", "waitlist", "inactive"].map((v) => ({ value: v, label: label(v) })) }),
      field("group_id", isAm ? "ክፍል / ቡድን" : "Group", "select", false, { options: options(data.groups) }),
      field("caregiver_id", isAm ? "የተመደበ አስተማሪ" : "Assigned caregiver", "select", false, { options: options(data.users.filter((u) => u.role === "caregiver" && u.status === "active")) }),
      ...(!row.id ? [
        field("parent_user_id", isAm ? "ወላጅ / አሳዳጊ አካውንት ያያይዙ (ለወንድም/እህት)" : "Bind parent / guardian account (for sibling)", "select", false, {
          options: activeParents.map((u) => ({ value: String(u.id), label: u.email ? `${u.name} (${u.email})` : u.name })),
          wide: true,
        }),
        field("parent_relationship", isAm ? "ከልጁ ጋር ያለው ዝምድና" : "Parent relationship", "select", false, {
          options: [["Mother", dict.common.relationships.mother], ["Father", dict.common.relationships.father], ["Legal Guardian", dict.common.relationships.guardian], ["Grandmother", dict.common.relationships.grandmother], ["Grandfather", dict.common.relationships.grandfather], ["Aunt", dict.common.relationships.aunt], ["Uncle", dict.common.relationships.uncle], ["Other", dict.common.relationships.other]].map(([val, lbl]) => ({ value: val, label: lbl })),
        }),
        field("parent_pickup_authorized", isAm ? "ወላጁ ልጁን እንዲወስድ ፍቀድ" : "Authorize bound parent for pickup", "checkbox", false),
      ] : []),
      field("agreement_signed", isAm ? "የተፈረመ የዴይኬር ስምምነት ቅጽ አለ" : "Signed Daycare Agreement Form on File", "checkbox", false),
      field("terms_accepted", isAm ? "የዴይኬሩን ደንቦችና መመሪያዎች ተቀብሏል" : "Daycare Terms of Service & Policies Accepted", "checkbox", false),
      field("birth_certificate_url", isAm ? "የልደት የምስክር ወረቀት (PDF ወይም ፎቶ)" : "Official Birth Certificate (PDF or Image File)", "document", false, { wide: true }),
    ];
    detail = !row.id ? (
      <div className="p-notice">{isAm ? "ወንድም ወይም እህት ሲጨምሩ ነባሩን የወላጅ አካውንት ከታች መምረጥ ይችላሉ። ወላጁ ቀድሞ አሻራ ካስመዘገበ በሁሉም ልጆቹ ላይ በራስ-ሰር ይጋራል።" : "When adding a sibling, bind an existing parent account below. If that parent already enrolled their fingerprint, it applies automatically across their children."}</div>
    ) : undefined;
  } else if (kind === "checkin" || kind === "absent") {
    title = `${kind === "checkin" ? dict.overview.checkIn : (isAm ? "መቅረት መዝግብ" : "Record absence")} · ${row.full_name}`;
    submit = kind === "checkin" ? (isAm ? "መግባቱን አረጋግጥ" : "Confirm check-in") : (isAm ? "መቅረቱን አረጋግጥ" : "Confirm absence");
    fields = [field("notes", isAm ? "የመገኘት ማስታወሻ" : "Attendance notes", "textarea", false, { wide: true })];
    detail = <p>{isAm ? `ለ${row.full_name} መገኘትን ያረጋግጡ። ሰርቨሩ ምደባዎንና የልጁን ሁኔታ ያጣራል።` : `Confirm attendance for ${row.full_name}. The server checks your current assignment and the child's attendance state.`}</p>;
  } else if (kind === "group") {
    title = row.id ? dict.portal.pages.editClassroomBtn : dict.portal.pages.createClassroomBtn;
    fields = [field("name", isAm ? "የክፍል ስም" : "Classroom name"), field("description", isAm ? "መግለጫ" : "Description", "textarea", false), field("lead_caregiver_id", dict.portal.pages.leadCaregiverLabel, "select", true, { options: options(data.users.filter((u) => u.role === "caregiver" && u.status === "active")) }), field("assign_children", isAm ? "ይህን አስተማሪ በክፍሉ ውስጥ ላሉ ልጆች መድብ" : "Assign this caregiver to children in the classroom", "checkbox", false)];
  } else if (kind === "duty") {
    title = dict.portal.pages.assignDutyBtn;
    initial = { date, start: "07:00", end: "18:00", can_attendance: true, can_pickup: false, ...row };
    fields = [field("staff_id", dict.portal.pages.staffMemberCol, "select", true, { options: options(data.users.filter((u) => ["admin", "caregiver"].includes(u.role) && u.status === "active")) }), field("group_id", isAm ? "ክፍል (ለመላው ዴይኬር ባዶ ይተዉት)" : "Classroom (leave blank for the whole daycare)", "select", false, { options: options(data.groups) }), field("date", isAm ? "የፈረቃ ቀን" : "Duty date", "date"), field("start", isAm ? "መጀመሪያ ሰዓት (አዲስ አበባ)" : "Start time (Addis Ababa)", "time"), field("end", isAm ? "ማለቂያ ሰዓት (አዲስ አበባ)" : "End time (Addis Ababa)", "time"), field("can_attendance", isAm ? "መገኘት መመዝገብ" : "Manage attendance", "checkbox", false), field("can_pickup", isAm ? "መውሰጃ ማረጋገጥ" : "Verify pickups", "checkbox", false)];
  } else if (["revoke-duty", "cancel-event", "user-status"].includes(kind)) {
    title = kind === "revoke-duty" ? (isAm ? "ፈረቃ አንሳ" : "Revoke duty") : kind === "cancel-event" ? dict.portal.pages.cancelEventBtn : `${row.status === "active" ? dict.portal.pages.deactivate : dict.portal.pages.activate}`;
    submit = dict.common.confirm;
    detail = <p>{isAm ? `ለ${row.name || row.title || "የተመረጠው ፈረቃ"} ይህን ለውጥ ያረጋግጡ። የቀድሞ መዝገቦች ተጠብቀው ይቆያሉ።` : `Confirm this change for ${row.name || row.title || "the selected duty"}. Historical records will remain available.`}</p>;
  } else if (kind === "contact") {
    title = row.id ? (isAm ? "የአደጋ ጊዜ ተጠሪ አስተካክል" : "Edit emergency contact") : (isAm ? "የአደጋ ጊዜ ተጠሪ ጨምር" : "Add emergency contact");
    fields = [field("name", isAm ? "የተጠሪ ስም" : "Contact name"), field("relationship", isAm ? "ዝምድና" : "Relationship"), field("phone", isAm ? "ስልክ ቁጥር" : "Phone number", "tel")];
  } else if (kind === "instruction") {
    title = row.id ? (isAm ? "የእንክብካቤ መመሪያ አስተካክል" : "Edit care instruction") : (isAm ? "የእንክብካቤ መመሪያ ጨምር" : "Add care instruction");
    initial = { category: "general", ...row };
    fields = [field("category", isAm ? "ምድብ" : "Category", "select", true, { options: ["allergy", "dietary", "medical_note", "general"].map((v) => ({ value: v, label: label(v) })) }), field("instruction_text", isAm ? "የእንክብካቤ መመሪያ" : "Care instruction", "textarea", true, { wide: true })];
  } else if (kind === "guardian") {
    title = `${dict.portal.pages.linkGuardianBtn} · ${row.full_name}`;
    initial = { relationship: "parent", pickup_authorized: false };
    fields = [field("user_id", isAm ? "የወላጅ አካውንት" : "Parent account", "select", true, { options: options(data.users.filter((u) => u.role === "parent" && u.status === "active" && !data.guardians.some((g) => g.child_id === row.id && g.user_id === u.id))) }), field("relationship", isAm ? "ዝምድና" : "Relationship"), field("pickup_authorized", isAm ? "ልጅ እንዲወስድ ፍቀድ" : "Authorize pickup", "checkbox", false)];
  } else if (kind === "guardian-request-create") {
    title = isAm ? "ልጅ የሚወስድ ሰው ማጽደቂያ ጠይቅ" : "Request pickup guardian approval";
    fields = [field("child_id", dict.overview.childColTitle, "select", true, { options: options(data.children, "full_name") }), field("name", isAm ? "የተቀባይ ስም" : "Guardian name"), field("relationship", isAm ? "ዝምድና" : "Relationship"), field("phone", isAm ? "ስልክ ቁጥር" : "Phone number", "tel"), field("email", isAm ? "ኢሜይል አድራሻ" : "Email address", "email", false)];
    detail = <p>{isAm ? "ተቀባዩ ልጁን ከመውሰዱ በፊት ይህ ጥያቄ መጽደቅ አለበት።" : "This request must be reviewed before the guardian can collect a child."}</p>;
  } else if (kind === "guardian-request-review") {
    title = `${dict.portal.pages.reviewRequestBtn} · ${row.name}`;
    initial = { ...row, decision: row.status === "approved" ? "revoked" : "approved", review_note: "" };
    fields = [field("decision", dict.portal.pages.decisionCol, "select", true, { options: (row.status === "approved" ? ["revoked"] : ["approved", "rejected"]).map((v) => ({ value: v, label: label(v) })) }), field("review_note", isAm ? "የማረጋገጫ ማስታወሻ (ቢያንስ 12 ፊደል)" : "Verification notes (at least 12 characters)", "textarea", true, { wide: true })];
    detail = <p>{row.relationship} · {row.phone}. {isAm ? "ከማጽደቅዎ በፊት የተቀባዩን ማንነትና ፈቃድ ያረጋግጡ።" : "Verify the guardian's identity and authorization before approving."}</p>;
  } else if (kind === "event") {
    title = row.id ? (isAm ? "ዝግጅት አስተካክል" : "Edit event") : dict.portal.pages.createEventBtn;
    initial = { event_type: "activity_day", event_date: date, ...row, ...(row.event_date ? { event_date: dayOf(row.event_date) } : {}) };
    fields = [field("title", isAm ? "የዝግጅት ርዕስ" : "Event title"), field("event_date", dict.portal.pages.eventDateCol, "date"), field("event_time", dict.overview.timeCol, "time", false), field("event_type", dict.portal.pages.typeCol, "select", true, { options: ["holiday", "meeting", "activity_day", "special_program", "closing_date"].map((v) => ({ value: v, label: label(v) })) }), field("description", isAm ? "መግለጫ" : "Description", "textarea", false, { wide: true })];
  } else if (kind === "announcement") {
    title = isAm ? "ማስታወቂያ አውጣ" : "Publish announcement";
    initial = { announcement_type: "general", ...row };
    fields = [field("title", isAm ? "የማስታወቂያ ርዕስ" : "Announcement title"), field("announcement_type", dict.portal.pages.typeCol, "select", true, { options: ["general", "alert", "meal_plan"].map((v) => ({ value: v, label: label(v) })) }), field("target_group_id", isAm ? "ክፍል (ለሁሉም ባዶ ይተዉት)" : "Classroom (blank for everyone)", "select", false, { options: options(data.groups) }), field("body", isAm ? "ማስታወቂያ" : "Announcement", "textarea", true, { wide: true })];
  } else if (kind === "message") {
    title = isAm ? "መልዕክት ላክ" : "Send message";
    fields = [field("recipient_id", isAm ? "ተቀባይ" : "Recipient", "select", true, { options: options(data.users.filter((u) => u.id !== ctx.actor?.id && u.status === "active")) }), field("subject", isAm ? "ርዕስ" : "Subject", "text", false), field("body", isAm ? "መልዕክት" : "Message", "textarea", true, { wide: true })];
  } else if (kind === "product") {
    title = row.id ? (isAm ? "ዕቃ አስተካክል" : "Edit product") : dict.portal.pages.addProductBtn;
    initial = { price: 0, stock_qty: 0, available: true, ...row };
    fields = [field("name", isAm ? "የዕቃው ስም" : "Product name"), field("price", isAm ? "ዋጋ (ብር)" : "Price (ETB)", "number", true, { min: "0" }), field("stock_qty", isAm ? "የክምችት ብዛት" : "Stock quantity", "number", true, { min: "0" }), field("available", isAm ? "ለሽያጭ ዝግጁ ነው" : "Available for purchase", "checkbox", false), field("description", isAm ? "መግለጫ" : "Description", "textarea", false), field("image_url", isAm ? "የዕቃው ፎቶ" : "Product picture", "image", false, { wide: true, allowUrl: false })];
  } else if (kind === "refund-order") {
    title = `${dict.portal.pages.recordCashReturnedBtn} · #${row.id}`;
    submit = isAm ? "የተመለሰውን ጥሬ ገንዘብ መዝግብ" : "Record completed cash return";
    initial = { amount: row.total, original_payment_reference: row.payment_reference, refund_reference: "", refunded_at: new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 19), stock_disposition: "", reason: "", refund_confirmed: false };
    detail = <p>{isAm ? "ሙሉውን ጥሬ ገንዘብ ለወላጁ ከመለሱ በኋላ ይህን ይጠቀሙ። አንቀልባ ማስረጃውን መዝግቦ ትዕዛዙን ይዘጋል እንጂ ገንዘብ አያስተላልፍም።" : "Use this after independently returning the full cash payment to the parent. Ankelba records the evidence and closes the order; it does not transfer money."}</p>;
    fields = [field("amount", isAm ? "የተመለሰው ሙሉ ገንዘብ (ብር)" : "Full cash amount returned (ETB)", "number", true, { step: "0.01", min: "0.01" }), field("original_payment_reference", isAm ? "የመጀመሪያው የጥሬ ገንዘብ ደረሰኝ መለያ" : "Original cash receipt reference"), field("refund_reference", isAm ? "የመመለሻ ደረሰኝ ወይም ማስረጃ መለያ" : "Return receipt or external refund evidence reference"), field("refunded_at", isAm ? "ገንዘብ የተመለሰበት ሰዓት · አዲስ አበባ" : "Cash returned at · Addis Ababa", "datetime-local", true, { step: "1" }), field("stock_disposition", isAm ? "ዕቃው ምን ሆነ?" : "What happened to the goods?", "select", true, { options: [{ value: "", label: isAm ? "የክምችት ሁኔታ ይምረጡ" : "Choose inventory outcome" }, ...(row.order_status === "collected" ? [{ value: "returned_to_stock", label: isAm ? "በጥሩ ሁኔታ ተመልሷል — ወደ ክምችት መልስ" : "Returned in saleable condition — restore stock" }] : [{ value: "not_handed_over", label: isAm ? "ገና አልተሰጠም — የተያዘውን ክምችት ልቀቅ" : "Never handed over — release reserved stock" }]), { value: "not_restocked", label: isAm ? "ወደ ክምችት አይመለስም — ምክንያቱን ይግለጹ" : "Cannot be restocked — explain in the reason" }] }), field("reason", isAm ? "ምክንያት እና የተመላሽ ማስረጃ" : "Reason and independent refund evidence", "textarea"), field("refund_confirmed", isAm ? "ሙሉው ጥሬ ገንዘብ መመለሱን በግል አረጋግጫለሁ" : "I have independently confirmed that the full cash amount was returned", "checkbox")];
  } else if (kind === "order") {
    title = isAm ? `ትዕዛዝ #${row.id}ን አስተካክል` : `Update order #${row.id}`;
    fields = [field("order_status", isAm ? "የትዕዛዝ ሁኔታ" : "Order status", "select", true, { options: ["placed", "confirmed", "ready_for_pickup", "collected", "cancelled"].map((v) => ({ value: v, label: label(v) })) })];
    if (row.payment_status === "paid") {
      detail = <p>{isAm ? "የዚህ ትዕዛዝ ክፍያ ተረጋግጧል፤ ከታች የአቅርቦት ወይም የመውሰጃ ሁኔታውን ማዘመን ይችላሉ።" : "Payment is already verified for this order. Update the fulfillment / pickup status below."}</p>;
    } else {
      fields.push(
        field("payment_status", isAm ? "የክፍያ ሁኔታ" : "Payment status", "select", false, { options: ["unpaid", "pending", "paid", "failed"].map((v) => ({ value: v, label: label(v) })) }),
        field("amount_received", isAm ? "የተቀበሉት ጥሬ ገንዘብ መጠን" : "Cash amount received (must equal the order total)", "number", false),
        field("payment_reason", isAm ? "የጥሬ ገንዘብ ክፍያ መዝገብ / ምክንያት" : "Cash payment record / reason", "textarea", false),
        field("payment_confirmed", isAm ? "ይህን ጥሬ ገንዘብ ተቀብዬ አረጋግጫለሁ" : "I have received and checked this cash payment", "checkbox", false),
      );
    }
  } else if (kind === "edit-settings") {
    title = dict.portal.pages.editCenterProfileBtn;
    fields = [field("name", isAm ? "የዴይኬር ስም" : "Daycare name"), field("license_number", dict.portal.pages.licenseLabel, "text", false), field("contact_email", dict.portal.pages.contactEmailLabel, "email", false), field("contact_phone", dict.portal.pages.contactPhoneLabel, "tel", false), field("address", dict.portal.pages.physicalAddressLabel, "textarea", false, { wide: true }), field("logo_url", isAm ? "የዴይኬር አርማ (ሎጎ)" : "Daycare logo", "image", false, { wide: true, allowUrl: false })];
  } else {
    eyebrow = isAm ? "ዝርዝር መዝገብ" : "Formal Record View";
    title = kind === "report-detail" ? (isAm ? "የዕለት ሪፖርት" : "Daily report") : kind === "health-detail" ? (isAm ? "የጤና / አደጋ መዝገብ" : "Health / incident record") : kind === "message-detail" ? (isAm ? "መልዕክት" : "Message") : (isAm ? "የመገኘት ታሪክ" : "Attendance history");
    const lines = kind === "report-detail"
      ? {
          [dict.overview.childColTitle]: childName(data, row.child_id),
          [dict.portal.pages.caregiverCol]: userName(data, row.caregiver_id),
          [dict.portal.pages.eventDateCol]: dayOf(row.report_date),
          [isAm ? "ስሜት" : "Mood"]: label(row.mood),
          [isAm ? "እንቅልፍ (ደቂቃ)" : "Sleep (minutes)"]: row.sleep_duration_min ?? "—",
          [isAm ? "የእንቅልፍ ማስታወሻ" : "Sleep notes"]: row.sleep_notes || "—",
          [isAm ? "የባህሪ ማስታወሻ" : "Behavior notes"]: row.behavior_notes || "—",
          [isAm ? "አጠቃላይ ምልከታ" : "Observations"]: row.general_observations || "—",
          [isAm ? "ምግቦች" : "Meals"]: (row.meals?.length ? row.meals.map((m: any) => `${label(m.meal_type)}: ${m.description || ""}${m.portion ? ` (${label(m.portion)})` : ""}`).join("\n") : "—"),
          [isAm ? "ተግባራት" : "Activities"]: (row.activities?.length ? row.activities.map((a: any) => `${label(a.activity_type)}: ${a.description || ""}${a.location ? ` (${a.location})` : ""}`).join("\n") : "—"),
        }
      : kind === "health-detail"
        ? { [dict.overview.childColTitle]: childName(data, row.child_id), [dict.portal.pages.typeCol]: label(row.record_type), [dict.portal.pages.severityCol]: label(row.severity), [isAm ? "መግለጫ" : "Description"]: row.description, [dict.portal.pages.parentInformedCol]: row.parent_notified ? dict.common.yes : dict.common.status.pending }
        : kind === "message-detail"
          ? { [isAm ? "ከ" : "From"]: userName(data, row.sender_id), [isAm ? "ለ" : "To"]: userName(data, row.recipient_id), [isAm ? "ርዕስ" : "Subject"]: row.subject || "—", [isAm ? "መልዕክት" : "Message"]: row.body }
          : { [dict.overview.childColTitle]: row.full_name, [dict.portal.pages.historyBtn]: data.attendance.filter((a) => a.child_id === row.id).map((a) => `${localDay(a.event_time)} · ${label(a.event_type)}`).slice(0, 30).join("\n") || "—" };

    bodyNode = (
      <section className="pf-section">
        <div className="pf-form-grid cols-2">
          {Object.entries(lines).map(([k, val]) => (
            <div key={k} className="pf-field">
              <span className="pf-field-label">{k}</span>
              <div className="pf-field-value" style={{ whiteSpace: "pre-line" }}>{String(val ?? "—")}</div>
            </div>
          ))}
        </div>
        {kind === "report-detail" && <DailyReportPhotoGallery report={row} />}
        <div className="pf-form-actions"><Button type="button" onClick={close}>{dict.common.done}</Button></div>
      </section>
    );
  }

  return (
    <div className="pf-page pf-form-shell">
      <div className="pf-topbar">
        <Button type="button" variant="secondary" onClick={close} disabled={busy}>
          ← {isAm ? "ተመለስ" : "Back"}
        </Button>
      </div>
      <section className="pf-header-card">
        <div className="pf-header-main">
          <span className="pf-role-eyebrow">{eyebrow}</span>
          <div className="pf-header-title-row"><h2>{title}</h2></div>
        </div>
      </section>
      {bodyNode || (
        <section className="pf-form-card">
          {detail}
          <RecordForm fields={fields} initial={initial} onSave={save} onCancel={close} busy={busy} error={error} submit={submit} />
        </section>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { apiError, portalApi } from "../portal/api";
import { Button, Icon } from "../portal/ui.web";
import { useLanguage } from "../context/LanguageContext";

export type SupportCategory =
  | "failed_payment"
  | "manual_verification"
  | "refund_request"
  | "registration_help"
  | "subscription_billing"
  | "general";

export type ContactAdminContext = {
  category?: SupportCategory;
  senderName?: string;
  senderEmail?: string;
  senderPhone?: string;
  daycareName?: string;
  daycareId?: number | null;
  applicationId?: number | null;
  paymentIntentId?: string | null;
  paymentReference?: string | null;
  subject?: string;
  sourcePage?: string;
  metadata?: Record<string, any>;
};

export function supportCategoryOptions(isAm: boolean): { value: SupportCategory; label: string }[] {
  return [
    { value: "failed_payment", label: isAm ? "ያልተሳካ / ያልተረጋገጠ ክፍያ" : "Failed or Unverified Transaction" },
    { value: "manual_verification", label: isAm ? "ወደ እጅ ማረጋገጫ የተላከ ምዝገባ" : "Manual Registration Verification" },
    { value: "refund_request", label: isAm ? "የክፍያ ተመላሽ / ድርብ ክፍያ ጥያቄ" : "Refund or Duplicate Payment Inquiry" },
    { value: "registration_help", label: isAm ? "የዴይኬር ምዝገባ እና አካውንት እርዳታ" : "Daycare Registration & Account Help" },
    { value: "subscription_billing", label: isAm ? "የአባልነት እድሳት እና የእቅድ ለውጥ" : "Subscription, Renewal & Plan Upgrade" },
    { value: "general", label: isAm ? "ሌላ አጠቃላይ ጥያቄ" : "Other Platform Inquiry" },
  ];
}

function defaultSubjectFor(category: SupportCategory, isAm: boolean): string {
  switch (category) {
    case "failed_payment":
      return isAm ? "ያልተሳካ የክፍያ ማረጋገጫ እርዳታ" : "Help verifying a failed payment transaction";
    case "manual_verification":
      return isAm ? "ወደ እጅ ግምገማ ስለተላከው ምዝገባ" : "Manual verification follow-up for daycare registration";
    case "refund_request":
      return isAm ? "የክፍያ ተመላሽ ወይም ድርብ ክፍያ ጥያቄ" : "Refund or payment reconciliation request";
    case "registration_help":
      return isAm ? "የዴይኬር ምዝገባ እገዛ" : "Daycare registration assistance";
    case "subscription_billing":
      return isAm ? "የአባልነት እድሳት እና የክፍያ ጥያቄ" : "Subscription renewal or billing inquiry";
    default:
      return isAm ? "ለአንቀልባ ዋና አስተዳዳሪ የተላከ መልእክት" : "Support inquiry for Ankelba Platform Admin";
  }
}

export function ContactAdminForm({
  context,
  onSuccess,
  onClose,
}: {
  context?: ContactAdminContext;
  onSuccess?: (result: any) => void;
  onClose?: () => void;
}) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const initialCat = context?.category || "general";
  const [category, setCategory] = useState<SupportCategory>(initialCat);
  const [senderName, setSenderName] = useState(context?.senderName || "");
  const [senderEmail, setSenderEmail] = useState(context?.senderEmail || "");
  const [senderPhone, setSenderPhone] = useState(context?.senderPhone || "");
  const [daycareName, setDaycareName] = useState(context?.daycareName || "");
  const [paymentReference, setPaymentReference] = useState(context?.paymentReference || "");
  const [subject, setSubject] = useState(context?.subject || defaultSubjectFor(initialCat, isAm));
  const [subjectTouched, setSubjectTouched] = useState(Boolean(context?.subject));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<any>(null);

  useEffect(() => {
    if (!subjectTouched) {
      setSubject(defaultSubjectFor(category, isAm));
    }
  }, [category, isAm, subjectTouched]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await portalApi.contactPlatformAdmin({
        category,
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        senderPhone: senderPhone.trim() || undefined,
        daycareName: daycareName.trim() || undefined,
        daycareId: context?.daycareId ?? undefined,
        applicationId: context?.applicationId ?? undefined,
        paymentIntentId: context?.paymentIntentId ?? undefined,
        paymentReference: paymentReference.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
        sourcePage: context?.sourcePage || (typeof window !== "undefined" ? window.location.pathname : undefined),
        metadata: context?.metadata,
      });
      setSubmitted(result);
      onSuccess?.(result);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div style={{ textAlign: "center", padding: "12px 4px" }} role="status" aria-live="polite">
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "50%",
            background: "#ecfdf5",
            color: "#166534",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 14,
          }}
        >
          <Icon name="checkCircle" size={28} />
        </div>
        <h3 style={{ margin: "0 0 8px", fontSize: 20, color: "#10263b" }}>
          {isAm ? "መልእክትዎ ለዋና አስተዳዳሪ ተልኳል!" : "Message Sent to Platform Admin!"}
        </h3>
        <p style={{ margin: "0 0 12px", color: "#58675e", fontSize: 14.5, lineHeight: 1.55 }}>
          {isAm
            ? `የጥያቄ መለያዎ ${submitted.reference_code || `#${submitted.id}`} ነው። የዋና አስተዳዳሪ ቡድናችን በ${submitted.sender_email} ያገኝዎታል።`
            : `Your support reference is ${submitted.reference_code || `#${submitted.id}`}. Our platform administrator will review your request and follow up via ${submitted.sender_email}.`}
        </p>
        {onClose && (
          <Button variant="primary" onClick={onClose}>
            {isAm ? "ዝጋ" : "Done"}
          </Button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }} aria-busy={busy}>
      {error && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {(context?.paymentIntentId || context?.applicationId || context?.daycareId) && (
        <div
          style={{
            background: "#fbf9f4",
            border: "1px solid #eae6dc",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 13,
            color: "#475569",
          }}
        >
          <strong>{isAm ? "የተያያዘ መረጃ፦" : "Attached context:"}</strong>{" "}
          {context.daycareName ? `${context.daycareName} · ` : ""}
          {context.paymentReference ? `Ref ${context.paymentReference} · ` : ""}
          {context.paymentIntentId ? `Session ${context.paymentIntentId.slice(0, 8)}…` : ""}
          {context.applicationId ? `Application #${context.applicationId}` : ""}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
        <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
          {isAm ? "የጉዳዩ አይነት *" : "Inquiry Topic *"}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SupportCategory)}
            disabled={busy}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              fontFamily: "inherit",
              background: "#fff",
            }}
          >
            {supportCategoryOptions(isAm).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
          {isAm ? "ሙሉ ስምዎ *" : "Your Full Name *"}
          <input
            type="text"
            required
            minLength={2}
            maxLength={200}
            value={senderName}
            disabled={busy}
            placeholder={isAm ? "ምሳሌ፦ አበበ ከበደ" : "e.g., Abebe Kebede"}
            onChange={(e) => setSenderName(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
          {isAm ? "ኢሜይል አድራሻ *" : "Email Address *"}
          <input
            type="email"
            required
            maxLength={255}
            value={senderEmail}
            disabled={busy}
            placeholder="director@yourdaycare.com"
            onChange={(e) => setSenderEmail(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
          {isAm ? "ስልክ ቁጥር" : "Phone Number"}
          <input
            type="tel"
            maxLength={50}
            value={senderPhone}
            disabled={busy}
            placeholder="+251 91 123 4567"
            onChange={(e) => setSenderPhone(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
          {isAm ? "የዴይኬር ስም" : "Daycare Center Name"}
          <input
            type="text"
            maxLength={200}
            value={daycareName}
            disabled={busy}
            placeholder={isAm ? "የዴይኬሩ ስም (ካለ)" : "Center name (if applicable)"}
            onChange={(e) => setDaycareName(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
          {isAm ? "የክፍያ / ደረሰኝ መለያ (ካለ)" : "Transaction / Receipt Reference (if any)"}
          <input
            type="text"
            maxLength={255}
            value={paymentReference}
            disabled={busy}
            placeholder={isAm ? "FT ቁጥር ወይም ደረሰኝ ሊንክ" : "FT ref, Telebirr ID, or CBE receipt link"}
            onChange={(e) => setPaymentReference(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              fontFamily: "inherit",
            }}
          />
        </label>
      </div>

      <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
        {isAm ? "ርዕስ *" : "Subject *"}
        <input
          type="text"
          required
          minLength={3}
          maxLength={250}
          value={subject}
          disabled={busy}
          onChange={(e) => {
            setSubjectTouched(true);
            setSubject(e.target.value);
          }}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1.5px solid #dcd8cc",
            fontSize: 14,
            fontFamily: "inherit",
          }}
        />
      </label>

      <label style={{ display: "grid", gap: 5, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
        {isAm ? "ዝርዝር መልእክት *" : "Message Details *"}
        <textarea
          required
          minLength={10}
          maxLength={4000}
          rows={4}
          value={message}
          disabled={busy}
          placeholder={
            isAm
              ? "እባክዎ ያጋጠመዎትን ችግር፣ የክፍያ ዝርዝር ወይም የመልስ ጥያቄዎን በግልጽ ይጻፉ…"
              : "Describe your payment issue, registration verification question, or refund request in detail..."
          }
          onChange={(e) => setMessage(e.target.value)}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1.5px solid #dcd8cc",
            fontSize: 14,
            fontFamily: "inherit",
            resize: "vertical",
          }}
        />
      </label>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap", paddingTop: 6 }}>
        {onClose && (
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {isAm ? "ተወው" : "Cancel"}
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? (isAm ? "በመላክ ላይ…" : "Sending…") : (isAm ? "ለዋና አስተዳዳሪ ላክ" : "Send to Platform Admin")}
        </Button>
      </div>
    </form>
  );
}

export default function ContactAdminModal({
  open,
  context,
  onClose,
}: {
  open: boolean;
  context?: ContactAdminContext;
  onClose: () => void;
}) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAm ? "ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Administrator"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10050,
        background: "rgba(15, 36, 56, 0.55)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
      }}
    >
      <div
        ref={dialogRef}
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1px solid #eae6dc",
          boxShadow: "0 24px 60px rgba(15, 36, 56, 0.25)",
          width: "100%",
          maxWidth: 640,
          maxHeight: "90vh",
          overflowY: "auto",
          padding: "24px 26px",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
          <div>
            <span
              style={{
                display: "block",
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "1.2px",
                textTransform: "uppercase",
                color: "#2d7a58",
                marginBottom: 4,
              }}
            >
              {isAm ? "የአንቀልባ የድጋፍ ማዕከል" : "Ankelba Platform Support"}
            </span>
            <h2 style={{ margin: 0, fontSize: 21, color: "#10263b" }}>
              {isAm ? "ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Admin"}
            </h2>
          </div>
          <button
            type="button"
            aria-label={isAm ? "ዝጋ" : "Close"}
            onClick={onClose}
            style={{
              background: "#fbf9f4",
              border: "1px solid #eae6dc",
              borderRadius: 10,
              width: 36,
              height: 36,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#10263b",
            }}
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <ContactAdminForm context={context} onClose={onClose} />
      </div>
    </div>
  );
}


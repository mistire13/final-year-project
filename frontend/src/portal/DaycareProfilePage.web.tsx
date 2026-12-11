import React, { useEffect, useState } from "react";
import { apiError, operatorApi } from "./api";
import { Badge, Button, Icon, openDataUrlSafe } from "./ui.web";
import VeritasReceiptDetails from "./VeritasReceiptDetails.web";
import { dateLabel, priceLabel } from "./subscriptions";
import { useLanguage } from "../context/LanguageContext";
import { formatCurrencyETB, translateStatus } from "../i18n";
import "./profile-detail.css";

export interface DaycareProfileRecord {
  id: number;
  name: string;
  business_name?: string | null;
  tin_number?: string | null;
  slug: string;
  logo_url?: string | null;
  contact_email: string;
  contact_phone: string;
  address: string;
  city_subcity?: string | null;
  license_number: string;
  license_document_url?: string | null;
  planned_capacity?: number | null;
  operating_hours?: string | null;
  center_description?: string | null;
  failed_payment_attempts?: number;
  status: "pending" | "approved" | "active" | "suspended" | "rejected";
  subscription_plan: "trial" | "standard" | "premium";
  subscription_terms?: any;
  subscription_started_at?: string | null;
  subscription_ends_at?: string | null;
  subscription_status?: string;
  billing_cycle?: string;
  requested_plan?: "trial" | "standard" | "premium" | null;
  trial_ends_at: string | null;
  max_children: number;
  created_at: string;
  updated_at?: string;
  version: number;
  admin_name: string;
  admin_email: string;
  admin_phone?: string | null;
  admin_status?: string | null;
  admin_created_at?: string | null;
  children_count: number;
  active_children_count: number;
  staff_count: number;
  caregiver_count?: number;
  parent_count?: number;
  is_application?: boolean;
  application_id?: number | null;
  created_daycare_id?: number | null;
  payment_intent_id?: string | null;
  payment_status?: string | null;
  payment_reference?: string | null;
  payment_provider?: string | null;
  payment_verification?: any;
  payment_amount?: number | null;
  payment_currency?: string | null;
  payment_recipient?: string | null;
  rejection_reason?: string | null;
  deletion_reason?: string | null;
  application?: any;
  payment_intents?: any[];
  subscription_events?: any[];
  open_support_messages_count?: number;
  total_support_messages_count?: number;
}

function getInitials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function FormField({
  label: fieldLabel,
  value,
  wide = false,
}: {
  label: string;
  value?: React.ReactNode;
  wide?: boolean;
}) {
  const missing = value === undefined || value === null || value === "";
  return (
    <div className={`pf-field${wide ? " wide" : ""}`}>
      <span className="pf-field-label">{fieldLabel}</span>
      <div className={`pf-field-value${missing ? " is-muted" : ""}`}>
        {missing ? "—" : value}
      </div>
    </div>
  );
}

export default function DaycareProfilePage({
  daycare: initialDaycare,
  busy = false,
  onBack,
  onApprove,
  onReject,
  onToggleSuspend,
  onDelete,
  onManageSubscription,
  onOpenSupportMessages,
}: {
  daycare: DaycareProfileRecord;
  busy?: boolean;
  onBack: () => void;
  onApprove?: (d: DaycareProfileRecord) => void;
  onReject?: (d: DaycareProfileRecord) => void;
  onToggleSuspend?: (d: DaycareProfileRecord) => void;
  onDelete?: (d: DaycareProfileRecord) => void;
  onManageSubscription?: (id: number) => void;
  onOpenSupportMessages?: (d: DaycareProfileRecord) => void;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [detail, setDetail] = useState<DaycareProfileRecord>(initialDaycare);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setDetail(initialDaycare);
    setLogoFailed(false);
    setDetailError("");
    let active = true;
    setLoadingDetail(true);
    const isApp = Boolean(initialDaycare.is_application) || initialDaycare.status === "pending";
    const req = isApp
      ? operatorApi.getSuperAdminApplication(initialDaycare.application_id || initialDaycare.id).then((app) => ({
          ...initialDaycare,
          ...app,
          name: app.daycare_name || initialDaycare.name,
          address: app.address || app.city_subcity || initialDaycare.address,
          is_application: true,
          application_id: app.id,
        }))
      : operatorApi.getSuperAdminDaycare(initialDaycare.id);

    req
      .then((fresh) => {
        if (active && fresh) {
          setDetail((prev) => ({ ...prev, ...fresh }));
        }
      })
      .catch((err) => {
        if (active) setDetailError(apiError(err));
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [initialDaycare.id, initialDaycare.is_application, initialDaycare.status]);

  const d = detail;
  const appMeta = d.application || null;
  const isPending = d.status === "pending" || Boolean(d.is_application);
  const isSuspended = d.status === "suspended";
  const planCode = d.subscription_terms?.code || d.subscription_plan || d.requested_plan || "standard";
  const planName = d.subscription_terms?.name || (planCode === "premium" ? "Plus" : "Standard");
  const billingCycle = d.subscription_terms?.billing_cycle || d.billing_cycle || "monthly";
  const cycleText =
    billingCycle === "annual"
      ? dict.pricing.annual
      : billingCycle === "six_month"
        ? dict.pricing.sixMonth
        : dict.pricing.monthly;

  const endMs = d.subscription_ends_at ? Date.parse(d.subscription_ends_at) : NaN;
  const subExpired = Number.isFinite(endMs) ? endMs <= Date.now() : false;
  const daysLeft = Number.isFinite(endMs) ? Math.max(0, Math.ceil((endMs - Date.now()) / 86400000)) : null;

  const addressValue = d.address || d.city_subcity || appMeta?.address || appMeta?.city_subcity || "";
  const businessName = d.business_name || appMeta?.business_name || "";
  const tinValue = d.tin_number || appMeta?.tin_number || d.license_number || "";
  const plannedCapacity = d.planned_capacity ?? appMeta?.planned_capacity ?? null;
  const operatingHours = d.operating_hours || appMeta?.operating_hours || "";
  const centerDescription = d.center_description || appMeta?.center_description || "";
  const adminPhone = d.admin_phone || appMeta?.admin_phone || "";
  const validLogo = Boolean(d.logo_url) && !logoFailed;
  const paymentIntents = Array.isArray(d.payment_intents) ? d.payment_intents : [];
  const subEvents = Array.isArray(d.subscription_events) ? d.subscription_events : [];

  return (
    <div className="pf-page">
      <div className="pf-topbar">
        <Button variant="secondary" onClick={onBack}>
          ← {isAm ? "ተመለስ" : "Back"}
        </Button>
        {loadingDetail && (
          <span className="p-desk-muted" role="status">
            {isAm ? "ሙሉ የምዝገባ መረጃን በመጫን ላይ…" : "Loading full center profile…"}
          </span>
        )}
      </div>

      {/* Header Profile Card */}
      <section className="pf-header-card">
        <div className="pf-portrait-col">
          <div className="pf-portrait-frame">
            {validLogo ? (
              <img src={d.logo_url!} alt={d.name} onError={() => setLogoFailed(true)} />
            ) : (
              <span className="pf-portrait-initials">{getInitials(d.name)}</span>
            )}
          </div>
        </div>

        <div className="pf-header-main">
          <span className="pf-role-eyebrow">
            {isPending
              ? (isAm ? "የዴይኬር ማመልከቻ መዝገብ" : "Daycare Onboarding Application Record")
              : (isAm ? "የዴይኬር ሙሉ መደበኛ መዝገብ" : "Formal Daycare Tenant Profile")}
          </span>
          <div className="pf-header-title-row">
            <h2>{d.name}</h2>
            <Badge value={d.status} />
            <Badge
              value={planName}
              tone={planCode === "premium" ? "blue" : "neutral"}
            />
          </div>
          <p className="pf-header-subtitle">
            {businessName ? <>{businessName} · </> : null}
            Slug: <code>{d.slug}</code> ·{" "}
            {isPending
              ? (isAm ? `ማመልከቻ #${d.application_id || d.id}` : `Application #${d.application_id || d.id}`)
              : (isAm ? `መለያ #${d.id}` : `Tenant ID #${d.id}`)}{" "}
            · {isAm ? "የተመዘገበበት ቀን፦" : "Registered:"} {dateLabel(d.created_at, locale)}
          </p>

          <div className="pf-header-actions">
            {isPending ? (
              <>
                {onApprove && (
                  <Button variant="success" disabled={busy} onClick={() => onApprove(d)}>
                    {d.payment_status === "verification_pending"
                      ? (isAm ? "ክፍያውን ገምግምና አጽድቅ" : "Verify Payment & Activate")
                      : (isAm ? "ዴይኬሩን አጽድቅ" : "Approve Daycare")}
                  </Button>
                )}
                {onReject && (
                  <Button variant="danger" disabled={busy} onClick={() => onReject(d)}>
                    {isAm ? "ማመልከቻውን ውድቅ አድርግ" : "Reject Application"}
                  </Button>
                )}
              </>
            ) : (
              <>
                {onManageSubscription && (
                  <Button variant="secondary" disabled={busy} onClick={() => onManageSubscription(d.id)}>
                    {isAm ? "አባልነት እና ክፍያ አስተዳድር" : "Manage Subscription"}
                  </Button>
                )}
                {onToggleSuspend && (
                  <Button
                    variant={isSuspended ? "success" : "danger"}
                    disabled={busy}
                    onClick={() => onToggleSuspend(d)}
                  >
                    {isSuspended ? (isAm ? "መልሰህ አንቃ" : "Reactivate Center") : (isAm ? "አግድ" : "Suspend Center")}
                  </Button>
                )}
                {onDelete && (
                  <Button variant="quiet" disabled={busy} onClick={() => onDelete(d)}>
                    {isAm ? "ዴይኬር ሰርዝ" : "Delete Daycare"}
                  </Button>
                )}
              </>
            )}
            {onOpenSupportMessages && (
              <Button variant="quiet" onClick={() => onOpenSupportMessages(d)}>
                {isAm ? "የድጋፍ መልዕክቶች" : "Support Inquiries"}
                {(d.open_support_messages_count ?? 0) > 0 ? ` (${d.open_support_messages_count})` : ""}
              </Button>
            )}
          </div>
        </div>
      </section>

      {detailError && (
        <div role="alert" className="p-error">
          {detailError}
        </div>
      )}

      {/* 1. Center & Business Registration Details */}
      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "1. የዴይኬር ማዕከል እና የንግድ ምዝገባ መረጃ" : "1. Daycare Center & Business Registration Details"}</h3>
        </div>
        <div className="pf-form-grid">
          <FormField label={isAm ? "የዴይኬር ስም" : "Daycare Center Name"} value={d.name} />
          <FormField label={isAm ? "የተመዘገበ የንግድ ስም" : "Registered Business Name"} value={businessName} />
          <FormField label={isAm ? "የግብር ከፋይ መለያ (TIN) / ፈቃድ" : "TIN / Registration Number"} value={tinValue} />
          <FormField label={isAm ? "የማዕከል መለያ (Slug)" : "Portal Slug"} value={d.slug} />
          <FormField label={isAm ? "የማዕከል ኢሜይል" : "Center Contact Email"} value={d.contact_email} />
          <FormField label={isAm ? "የማዕከል ስልክ ቁጥር" : "Center Contact Phone"} value={d.contact_phone} />
          <FormField label={isAm ? "ከተማ / ክፍለ ከተማ / አድራሻ" : "City, Subcity & Address"} value={addressValue} wide />
          <FormField
            label={isAm ? "የታቀደ የልጆች አቅም" : "Planned Student Capacity"}
            value={plannedCapacity ? `${plannedCapacity} ${isAm ? "ልጆች" : "children"}` : ""}
          />
          <FormField
            label={isAm ? "የስራ ሰዓት" : "Operating Hours"}
            value={operatingHours}
          />
          <FormField
            label={isAm ? "የሁኔታ መዝገብ" : "Account Status"}
            value={translateStatus(d.status, dict)}
          />
          <FormField
            label={isAm ? "የተመዘገበበት ቀን" : "Registration Date"}
            value={dateLabel(d.created_at, locale)}
          />
          <FormField
            label={isAm ? "የጸደቀበት ቀን" : "Approved / Updated Date"}
            value={appMeta?.reviewed_at ? dateLabel(appMeta.reviewed_at, locale) : d.updated_at ? dateLabel(d.updated_at, locale) : ""}
          />
          <FormField
            label={isAm ? "ስለ ማዕከሉ አጭር መግለጫ" : "Center Overview & Description"}
            value={centerDescription}
            wide
          />
        </div>

        {(d.license_document_url || d.rejection_reason || d.deletion_reason) && (
          <div className="pf-doc-grid">
            {d.license_document_url && (
              <div className="pf-doc-box is-ok">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Icon name="file" size={18} />
                  <strong>{isAm ? "የቀድሞ የንግድ ፈቃድ ሰነድ" : "Legacy Business License Document"}</strong>
                </div>
                <Button
                  variant="secondary small"
                  icon="download"
                  onClick={() => openDataUrlSafe(d.license_document_url!, `${String(d.name || "daycare").replace(/\s+/g, "_")}_license`)}
                >
                  {isAm ? "ክፈት" : "View"}
                </Button>
              </div>
            )}
            {d.rejection_reason && (
              <div className="pf-doc-box is-missing" style={{ gridColumn: "1 / -1" }}>
                <div>
                  <strong>{isAm ? "ውድቅ የተደረገበት ምክንያት፦" : "Rejection Reason:"}</strong> {d.rejection_reason}
                </div>
              </div>
            )}
            {d.deletion_reason && (
              <div className="pf-doc-box is-missing" style={{ gridColumn: "1 / -1" }}>
                <div>
                  <strong>{isAm ? "የተሰረዘበት ምክንያት፦" : "Deletion Reason:"}</strong> {d.deletion_reason}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Primary Administrator & Center Census */}
      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "2. ዋና አስተዳዳሪ እና የሰው ኃይል መረጃ" : "2. Primary Administrator & Center Capacity"}</h3>
        </div>
        <div className="pf-form-grid">
          <FormField label={isAm ? "የዋና አስተዳዳሪ ሙሉ ስም" : "Primary Admin Name"} value={d.admin_name} />
          <FormField label={isAm ? "የዋና አስተዳዳሪ ኢሜይል" : "Primary Admin Email"} value={d.admin_email} />
          <FormField label={isAm ? "የዋና አስተዳዳሪ ስልክ" : "Primary Admin Phone"} value={adminPhone} />
          <FormField
            label={isAm ? "የአስተዳዳሪ አካውንት ሁኔታ" : "Admin Account Status"}
            value={d.admin_status ? translateStatus(d.admin_status, dict) : ""}
          />
          <FormField
            label={isAm ? "የልጆች ምዝገባ" : "Enrolled Children"}
            value={`${d.active_children_count || 0}${d.max_children ? ` / ${d.max_children}` : ""} ${isAm ? "ንቁ" : "active"} (${d.children_count || 0} ${isAm ? "ጠቅላላ" : "total"})`}
          />
          <FormField
            label={isAm ? "ሰራተኞች እና ወላጆች" : "Staff & Parent Accounts"}
            value={
              isPending
                ? (isAm ? "ከጸደቀ በኋላ ይከፈታል" : "Activated upon approval")
                : `${d.staff_count || 0} ${isAm ? "ሰራተኞች" : "staff"}${typeof d.parent_count === "number" ? ` · ${d.parent_count} ${isAm ? "ወላጆች" : "parents"}` : ""}`
            }
          />
        </div>
      </section>

      {/* 3. Subscription Plan & Payment Verification */}
      <section className="pf-section">
        <div className="pf-section-head">
          <h3>{isAm ? "3. የአባልነት እቅድ እና የክፍያ ማረጋገጫ" : "3. Subscription Terms & Payment Verification"}</h3>
        </div>
        <div className="pf-form-grid">
          <FormField label={isAm ? "የተመረጠ እቅድ" : "Subscription Package"} value={`${planName} (${planCode})`} />
          <FormField label={isAm ? "የክፍያ ዑደት" : "Billing Cycle"} value={cycleText} />
          <FormField
            label={isAm ? "የአባልነት ሁኔታ" : "Subscription Status"}
            value={translateStatus(d.subscription_status || (isPending ? "pending" : "active"), dict)}
          />
          <FormField
            label={isAm ? "የእቅድ ዋጋ" : "Package Price"}
            value={
              d.subscription_terms?.price != null
                ? priceLabel(d.subscription_terms.price, billingCycle, locale)
                : d.payment_amount != null
                  ? formatCurrencyETB(Number(d.payment_amount), locale)
                  : ""
            }
          />
          <FormField
            label={isAm ? "የጀመረበት ቀን" : "Period Started"}
            value={d.subscription_started_at ? dateLabel(d.subscription_started_at, locale) : ""}
          />
          <FormField
            label={isAm ? "የሚያበቃበት ቀን" : "Paid Through / Renewal Date"}
            value={
              d.subscription_ends_at
                ? `${dateLabel(d.subscription_ends_at, locale)}${daysLeft !== null ? (subExpired ? (isAm ? " (ጊዜው አብቅቷል)" : " (Expired)") : (isAm ? ` (${daysLeft} ቀን ቀርቷል)` : ` (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`)) : ""}`
                : ""
            }
          />
          <FormField
            label={isAm ? "የክፍያ ሁኔታ" : "Payment Status"}
            value={d.payment_status ? translateStatus(d.payment_status, dict) : ""}
          />
          <FormField
            label={isAm ? "የክፍያ መንገድ" : "Payment Provider"}
            value={d.payment_provider ? d.payment_provider.toUpperCase() : ""}
          />
          <FormField
            label={isAm ? "የግብይት መለያ ቁጥር" : "Payment Reference"}
            value={d.payment_reference}
          />
          <FormField
            label={isAm ? "ተቀባይ ሂሳብ" : "Receiving Account"}
            value={d.payment_recipient}
          />
          <FormField
            label={isAm ? "የተከፈለ መጠን" : "Paid Amount"}
            value={d.payment_amount != null ? `${d.payment_amount} ${d.payment_currency || "ETB"}` : ""}
          />
          <FormField
            label={isAm ? "ያልተሳኩ የማረጋገጫ ሙከራዎች" : "Failed Auto-Verify Attempts"}
            value={typeof d.failed_payment_attempts === "number" ? `${d.failed_payment_attempts} / 3` : "0 / 3"}
          />
        </div>

        {d.payment_verification && (
          <VeritasReceiptDetails verification={d.payment_verification} status={d.payment_status || undefined} />
        )}
      </section>

      {/* 4. Payment & Subscription History (when fetched) */}
      {(paymentIntents.length > 0 || subEvents.length > 0) && (
        <section className="pf-section">
          <div className="pf-section-head">
            <h3>{isAm ? "4. የክፍያ እና የአባልነት እንቅስቃሴ ታሪክ" : "4. Payment Sessions & Subscription History"}</h3>
          </div>
          {paymentIntents.length > 0 && (
            <div className="pf-list-stack">
              {paymentIntents.map((pi: any) => (
                <div key={pi.id} className="pf-subrecord">
                  <div>
                    <strong>
                      {pi.provider ? String(pi.provider).toUpperCase() : "Payment"} ·{" "}
                      {formatCurrencyETB(Number(pi.amount || 0), locale)}
                    </strong>
                    <div className="p-desk-muted">
                      {isAm ? "መለያ፦" : "Ref:"} {pi.payment_reference || "—"} · {dateLabel(pi.created_at, locale)}
                      {pi.failed_attempts > 0 ? ` · ${pi.failed_attempts} failed attempts` : ""}
                    </div>
                  </div>
                  <Badge value={pi.status} />
                </div>
              ))}
            </div>
          )}
          {subEvents.length > 0 && (
            <div className="pf-list-stack">
              {subEvents.map((ev: any) => (
                <div key={ev.id} className="pf-subrecord">
                  <div>
                    <strong>{translateStatus(String(ev.action), dict)}</strong>
                    <div className="p-desk-muted">
                      {ev.reason} · {dateLabel(ev.created_at, locale)} · {ev.actor_name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}


import React, { useEffect, useRef, useState } from "react";
import { apiError, operatorApi } from "./api";
import { Badge, Button, Card, Icon } from "./ui.web";
import { useLanguage } from "../context/LanguageContext";
import { dateLabel } from "./subscriptions";
import { formatCurrencyETB, translateStatus } from "../i18n";
import "./profile-detail.css";

export interface SupportMessageItem {
  id: number;
  category: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  sender_name: string;
  sender_email: string;
  sender_phone?: string | null;
  daycare_name?: string | null;
  daycare_id?: number | null;
  application_id?: number | null;
  payment_intent_id?: string | null;
  payment_reference?: string | null;
  subject: string;
  message: string;
  source_page?: string | null;
  metadata?: Record<string, any> | null;
  admin_notes?: string | null;
  reviewed_by?: number | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  resolved_at?: string | null;
  version: number;
  created_at: string;
  updated_at?: string | null;
  linked_daycare_name?: string | null;
  linked_daycare_status?: string | null;
  linked_application_name?: string | null;
  linked_application_status?: string | null;
  payment_intent_status?: string | null;
  payment_intent_provider?: string | null;
  payment_intent_amount?: number | null;
  payment_intent_currency?: string | null;
}

const CATEGORY_LABELS: Record<string, { en: string; am: string; tone: string }> = {
  failed_payment: { en: "Failed Transaction", am: "ያልተሳካ ክፍያ", tone: "red" },
  manual_verification: { en: "Manual Verification", am: "ወደ እጅ ግምገማ", tone: "gold" },
  refund_request: { en: "Refund Inquiry", am: "የተመላሽ ጥያቄ", tone: "gold" },
  registration_help: { en: "Registration Help", am: "የምዝገባ እርዳታ", tone: "blue" },
  subscription_billing: { en: "Subscription & Billing", am: "አባልነት እና ክፍያ", tone: "blue" },
  general: { en: "General Inquiry", am: "አጠቃላይ ጥያቄ", tone: "neutral" },
};

const STATUS_TONES: Record<string, string> = {
  open: "red",
  in_progress: "gold",
  resolved: "green",
  closed: "neutral",
};

export default function SuperAdminMessages({
  initialDaycareFilter,
  refreshTrigger = 0,
  onClearDaycareFilter,
  onInspectDaycareById,
  onInspectApplicationById,
  onOpenSubscriptions,
  onChanged,
}: {
  initialDaycareFilter?: { id: number; name: string } | null;
  refreshTrigger?: number;
  onClearDaycareFilter?: () => void;
  onInspectDaycareById?: (daycareId: number) => void;
  onInspectApplicationById?: (applicationId: number) => void;
  onOpenSubscriptions?: () => void;
  onChanged?: () => void;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";

  const [items, setItems] = useState<SupportMessageItem[]>([]);
  const [counts, setCounts] = useState({ all: 0, open: 0, in_progress: 0, resolved: 0, closed: 0 });
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "in_progress" | "resolved" | "closed">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftStatus, setDraftStatus] = useState<"open" | "in_progress" | "resolved" | "closed">("in_progress");
  const [draftNotes, setDraftNotes] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);
  const requestSeq = useRef(0);

  const loadMessages = async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError("");
    try {
      const res = await operatorApi.getSuperAdminSupportMessages({
        status: statusFilter,
        category: categoryFilter,
        search: search.trim(),
        daycareId: initialDaycareFilter?.id,
        limit: 50,
        offset: 0,
      });
      if (seq !== requestSeq.current) return;
      setItems(Array.isArray(res?.items) ? res.items : []);
      setTotal(Number(res?.total || 0));
      if (res?.counts) setCounts(res.counts);
    } catch (err) {
      if (seq === requestSeq.current) setError(apiError(err));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMessages();
    }, 150);
    return () => {
      clearTimeout(timer);
      requestSeq.current++;
    };
  }, [statusFilter, categoryFilter, search, initialDaycareFilter?.id, refreshTrigger]);

  const startEdit = (item: SupportMessageItem) => {
    setEditingId(item.id);
    setDraftStatus(item.status === "open" ? "in_progress" : item.status);
    setDraftNotes(item.admin_notes || "");
    setNotice("");
  };

  const handleSave = async (item: SupportMessageItem) => {
    setSavingId(item.id);
    setError("");
    setNotice("");
    try {
      const updated = await operatorApi.updateSuperAdminSupportMessage(item.id, {
        status: draftStatus,
        admin_notes: draftNotes,
        version: item.version,
      });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, ...updated } : x)));
      setEditingId(null);
      setNotice(
        isAm
          ? `የጥያቄ #${item.id} ሁኔታ ተዘምኗል።`
          : `Inquiry #${item.id} updated to ${draftStatus.replaceAll("_", " ")}.`
      );
      void loadMessages();
      onChanged?.();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: "#10263B", margin: "0 0 6px" }}>
          {isAm ? "የድጋፍ እና የመገናኛ መልዕክቶች ሳጥን" : "Platform Support & Contact Inbox"}
        </h2>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
          {isAm
            ? "ስለ ያልተሳኩ ክፍያዎች፣ ወደ እጅ ግምገማ የተላኩ ምዝገባዎች፣ የክፍያ ተመላሽ እና የዴይኬር አስተዳዳሪ ጥያቄዎች ከድረ-ገጹ እና ከፖርታሉ የሚላኩ መልዕክቶች።"
            : "Inquiries sent from failed payment screens, manual verification notices, application status pages, and daycare portals regarding registrations, refunds, and billing."}
        </p>
      </div>

      {initialDaycareFilter && (
        <div
          role="status"
          style={{
            background: "#fbf9f4",
            border: "1px solid #eae6dc",
            borderRadius: 12,
            padding: "10px 14px",
            marginBottom: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span>
            {isAm ? "በዴይኬር ተጣርቷል፦" : "Filtered to daycare:"}{" "}
            <strong>{initialDaycareFilter.name}</strong>
          </span>
          {onClearDaycareFilter && (
            <Button variant="secondary small" onClick={onClearDaycareFilter}>
              {isAm ? "ሁሉንም አሳይ" : "Show All Inquiries"}
            </Button>
          )}
        </div>
      )}

      {/* Filter Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div className="p-tabs" style={{ marginBottom: 0 }}>
          <button className={statusFilter === "all" ? "active" : ""} onClick={() => setStatusFilter("all")}>
            {isAm ? "ሁሉም" : "All"} ({counts.all})
          </button>
          <button className={statusFilter === "open" ? "active" : ""} onClick={() => setStatusFilter("open")}>
            {isAm ? "ክፍት" : "Open"} ({counts.open})
          </button>
          <button className={statusFilter === "in_progress" ? "active" : ""} onClick={() => setStatusFilter("in_progress")}>
            {isAm ? "በሂደት ላይ" : "In Progress"} ({counts.in_progress})
          </button>
          <button className={statusFilter === "resolved" ? "active" : ""} onClick={() => setStatusFilter("resolved")}>
            {isAm ? "ተፈቷል" : "Resolved"} ({counts.resolved})
          </button>
          <button className={statusFilter === "closed" ? "active" : ""} onClick={() => setStatusFilter("closed")}>
            {isAm ? "ተዘግቷል" : "Closed"} ({counts.closed})
          </button>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <select
            aria-label={isAm ? "በጉዳይ አጣራ" : "Filter by category"}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{
              padding: "9px 12px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              background: "#fff",
              fontFamily: "inherit",
            }}
          >
            <option value="all">{isAm ? "ሁሉም ጉዳዮች" : "All Topics"}</option>
            {Object.entries(CATEGORY_LABELS).map(([key, meta]) => (
              <option key={key} value={key}>
                {isAm ? meta.am : meta.en}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAm ? "በስም፣ ኢሜይል፣ መለያ ቁጥር ይፈልጉ…" : "Search name, email, ref, message..."}
            style={{
              padding: "9px 14px",
              borderRadius: 10,
              border: "1.5px solid #dcd8cc",
              fontSize: 14,
              minWidth: 230,
              outline: "none",
              background: "#fff",
            }}
          />

          <Button variant="secondary small" icon="refresh" disabled={loading} onClick={() => void loadMessages()}>
            {dict.superAdmin.refresh}
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="p-notice" style={{ marginBottom: 16 }}>
          {notice}
        </div>
      )}

      {loading ? (
        <Card title={isAm ? "የድጋፍ መልዕክቶች" : "Support Inquiries"}>
          <p role="status" className="p-desk-muted">
            {isAm ? "መልዕክቶችን በመጫን ላይ…" : "Loading support inquiries…"}
          </p>
        </Card>
      ) : items.length === 0 ? (
        <Card title={isAm ? "የድጋፍ መልዕክቶች (0)" : "Support Inquiries (0)"}>
          <div style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{ display: "inline-flex", padding: 14, borderRadius: "50%", background: "#eef6f2", color: "#417B61", marginBottom: 12 }}>
              <Icon name="message" size={32} />
            </div>
            <h3 style={{ margin: "0 0 6px", fontSize: 18 }}>
              {isAm ? "በዚህ ማጣሪያ ምንም መልእክት የለም" : "No support messages match this filter"}
            </h3>
            <p className="p-desk-muted" style={{ margin: 0 }}>
              {isAm
                ? "ወላጆች ወይም ዴይኬሮች በድረ-ገጹ 'ዋና አስተዳዳሪን ያነጋግሩ' ሲልኩ እዚህ ይታያሉ።"
                : "New inquiries from failed payment screens, manual verification pages, and center portals will appear here."}
            </p>
          </div>
        </Card>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {items.map((item) => {
            const catMeta = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.general;
            const statusTone = STATUS_TONES[item.status] || "neutral";
            const isEditing = editingId === item.id;
            return (
              <Card
                key={item.id}
                title={`#SUP-${item.id} · ${item.subject}`}
                action={
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Badge value={isAm ? catMeta.am : catMeta.en} tone={catMeta.tone} />
                    <Badge value={translateStatus(item.status, dict)} tone={statusTone} />
                  </div>
                }
              >
                <div className="pf-form-grid" style={{ marginBottom: 14 }}>
                  <div className="pf-field">
                    <span className="pf-field-label">{isAm ? "ላኪ" : "Sender"}</span>
                    <div className="pf-field-value">
                      {item.sender_name} · {item.sender_email}
                    </div>
                  </div>
                  <div className="pf-field">
                    <span className="pf-field-label">{isAm ? "ስልክ እና ዴይኬር" : "Phone & Center"}</span>
                    <div className="pf-field-value">
                      {item.sender_phone || "—"} · {item.linked_daycare_name || item.daycare_name || item.linked_application_name || "—"}
                    </div>
                  </div>
                  <div className="pf-field">
                    <span className="pf-field-label">{isAm ? "የክፍያ / መለያ መረጃ" : "Transaction / Source"}</span>
                    <div className="pf-field-value">
                      {item.payment_reference ? `Ref: ${item.payment_reference}` : (item.source_page || "Website")}
                      {item.payment_intent_amount != null
                        ? ` · ${formatCurrencyETB(item.payment_intent_amount, locale)} (${item.payment_intent_status || ""})`
                        : ""}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    background: "#fbf9f4",
                    border: "1px solid #eae6dc",
                    borderRadius: 12,
                    padding: "12px 16px",
                    marginBottom: 14,
                    fontSize: 14,
                    lineHeight: 1.6,
                    color: "#10263b",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {item.message}
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                    fontSize: 13,
                    color: "var(--muted)",
                    marginBottom: item.admin_notes || isEditing ? 12 : 0,
                  }}
                >
                  <span>
                    {isAm ? "የተላከበት ቀን፦" : "Submitted:"} {dateLabel(item.created_at, locale)}
                    {item.source_page ? ` · Page: ${item.source_page}` : ""}
                    {item.reviewed_by_name ? ` · ${isAm ? "ገምጋሚ፦" : "Handled by:"} ${item.reviewed_by_name}` : ""}
                  </span>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {item.daycare_id && onInspectDaycareById && (
                      <Button variant="quiet small" onClick={() => onInspectDaycareById(item.daycare_id!)}>
                        {isAm ? "የዴይኬር መገለጫ እይ" : "Inspect Daycare Profile"}
                      </Button>
                    )}
                    {!item.daycare_id && item.application_id && onInspectApplicationById && (
                      <Button variant="quiet small" onClick={() => onInspectApplicationById(item.application_id!)}>
                        {isAm ? "ማመልከቻ እይ" : "Inspect Application"}
                      </Button>
                    )}
                    {item.payment_intent_id && onOpenSubscriptions && (
                      <Button variant="quiet small" onClick={onOpenSubscriptions}>
                        {isAm ? "የክፍያ ታሪክ ክፈት" : "Open Payment History"}
                      </Button>
                    )}
                    {!isEditing && (
                      <Button variant="secondary small" onClick={() => startEdit(item)}>
                        {isAm ? "ሁኔታ እና ማስታወሻ አዘምን" : "Update Status & Notes"}
                      </Button>
                    )}
                  </div>
                </div>

                {!isEditing && item.admin_notes && (
                  <div
                    style={{
                      background: "#eef6f2",
                      border: "1px solid #cce3d6",
                      borderRadius: 10,
                      padding: "10px 14px",
                      fontSize: 13.5,
                      color: "#164e34",
                    }}
                  >
                    <strong>{isAm ? "የአስተዳዳሪ ማስታወሻ፦" : "Admin Note:"}</strong> {item.admin_notes}
                  </div>
                )}

                {isEditing && (
                  <div
                    style={{
                      background: "#ffffff",
                      border: "1.5px solid #cbd5e1",
                      borderRadius: 12,
                      padding: 16,
                      display: "grid",
                      gap: 12,
                    }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(180px, 240px) 1fr", gap: 12 }}>
                      <label style={{ display: "grid", gap: 6, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
                        {isAm ? "ሁኔታ" : "Resolution Status"}
                        <select
                          value={draftStatus}
                          disabled={savingId === item.id}
                          onChange={(e) => setDraftStatus(e.target.value as any)}
                          style={{
                            padding: "9px 12px",
                            borderRadius: 8,
                            border: "1px solid #dcd8cc",
                            fontSize: 14,
                            fontFamily: "inherit",
                            background: "#fff",
                          }}
                        >
                          <option value="open">{isAm ? "ክፍት (Open)" : "Open"}</option>
                          <option value="in_progress">{isAm ? "በሂደት ላይ (In Progress)" : "In Progress"}</option>
                          <option value="resolved">{isAm ? "ተፈቷል (Resolved)" : "Resolved"}</option>
                          <option value="closed">{isAm ? "ተዘግቷል (Closed)" : "Closed"}</option>
                        </select>
                      </label>

                      <label style={{ display: "grid", gap: 6, fontSize: 13.5, fontWeight: 700, color: "#10263b" }}>
                        {isAm ? "የውስጥ የግምገማ እና የመፍትሄ ማስታወሻ" : "Internal Resolution / Follow-up Notes"}
                        <textarea
                          rows={3}
                          maxLength={2000}
                          disabled={savingId === item.id}
                          value={draftNotes}
                          placeholder={
                            isAm
                              ? "የክፍያውን ሁኔታ፣ ተመላሽ መመዝገቡን ወይም የመፍትሄውን ዝርዝር ይጻፉ…"
                              : "Record verification findings, refund confirmation, or follow-up notes..."
                          }
                          onChange={(e) => setDraftNotes(e.target.value)}
                          style={{
                            padding: "9px 12px",
                            borderRadius: 8,
                            border: "1px solid #dcd8cc",
                            fontSize: 14,
                            fontFamily: "inherit",
                          }}
                        />
                      </label>
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                      <Button variant="secondary small" disabled={savingId === item.id} onClick={() => setEditingId(null)}>
                        {dict.common.cancel}
                      </Button>
                      <Button variant="primary small" disabled={savingId === item.id} onClick={() => void handleSave(item)}>
                        {savingId === item.id ? (isAm ? "በማስቀመጥ ላይ…" : "Saving…") : (isAm ? "አስቀምጥ" : "Save Resolution")}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
          {total > items.length && (
            <p className="p-desk-muted" style={{ textAlign: "center" }}>
              {isAm ? `ከ ${total} ውስጥ ${items.length} እየታየ ነው` : `Showing ${items.length} of ${total} inquiries`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

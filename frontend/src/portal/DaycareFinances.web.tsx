import React, { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { formatLocalizedDate, translateStatus } from "../i18n";
import { portalApi, apiError } from "./api";
import { Badge, Button, Card, Icon, Person } from "./ui.web";
import { money } from "./model";
import {paymentProvenanceLabel} from '../types/daycarePayments';
import {invoiceIsOverdue} from '../utils/billingDates';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatPaymentMethodLabel(method: string | null | undefined, isAm: boolean, dict: any): string {
  const code = String(method || '').toLowerCase();
  if (code === 'cash_at_daycare') {
    return isAm ? 'በዴይኬር መግቢያ ክፍል በጥሬ ገንዘብ' : 'Cash at daycare front desk';
  }
  if (code === 'telebirr_transfer' || code === 'telebirr') {
    return isAm ? 'ቴሌብር (Telebirr)' : 'Telebirr transfer';
  }
  if (code === 'cbe_transfer' || code === 'cbe') {
    return isAm ? 'የኢትዮጵያ ንግድ ባንክ (CBE)' : 'Commercial Bank of Ethiopia (CBE)';
  }
  if (code === 'abyssinia_transfer' || code === 'abyssinia') {
    return isAm ? 'አቢሲኒያ ባንክ' : 'Bank of Abyssinia';
  }
  if (code === 'digital_gateway') {
    return isAm ? 'ዲጂታል ክፍያ' : 'Digital payment';
  }
  if (!code) return isAm ? 'አልተጠቀሰም' : 'Unspecified';
  return translateStatus(code, dict).replaceAll('_', ' ');
}

function buildCareReceiptHtml(receipt: any, daycareLogo: string | null | undefined, locale: 'en' | 'am', dict: any): string {
  const isAm = locale === 'am';
  const daycareTitle = receipt.daycare_name || (isAm ? 'አንቀልባ የሕፃናት ማቆያ' : 'Ankelba Daycare Center');
  const subtitle = `${isAm ? 'የልጅ እንክብካቤ ክፍያ ደረሰኝ' : 'Child Care Fee Receipt'} · ${paymentProvenanceLabel(receipt.verification_source, locale)}`;
  const receiptLabel = `${isAm ? 'ደረሰኝ #' : 'RECEIPT #'}${receipt.receipt_number}`;
  const methodLabel = formatPaymentMethodLabel(receipt.payment_method, isAm, dict);
  const formattedDate = formatLocalizedDate(receipt.verified_at, locale, { includeYear: true });

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(daycareTitle)} · ${escapeHtml(receiptLabel)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Quicksand', 'Menbere', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f2438;
      background: #ffffff;
      font-size: 14px;
      line-height: 1.5;
    }
    .sheet {
      max-width: 680px;
      margin: 0 auto;
      border: 1px solid #d9d4c7;
      border-radius: 12px;
      padding: 28px 30px;
      background: #ffffff;
    }
    .head {
      text-align: center;
      border-bottom: 1.5px dashed #cbd5e1;
      padding-bottom: 18px;
      margin-bottom: 20px;
    }
    .brand-logo {
      width: 48px;
      height: 48px;
      border-radius: 10px;
      object-fit: cover;
      border: 1px solid #e2e8f0;
      margin-bottom: 8px;
    }
    .head h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      color: #0f2438;
    }
    .head .sub {
      margin-top: 4px;
      font-size: 13px;
      color: #475569;
    }
    .head .rec-id {
      margin-top: 10px;
      display: inline-block;
      padding: 4px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 800;
      color: #0f2438;
      background: #fbf9f4;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px 18px;
      margin-bottom: 22px;
    }
    .field small {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      margin-bottom: 2px;
    }
    .field strong, .field span {
      font-size: 14px;
      color: #0f2438;
      word-break: break-word;
    }
    .totals {
      border: 1px solid #dcd7cc;
      border-radius: 10px;
      background: #fbf9f4;
      padding: 14px 18px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 5px 0;
      font-size: 14px;
    }
    .total-row.paid {
      border-top: 1px solid #dcd7cc;
      border-bottom: 1px solid #dcd7cc;
      margin: 6px 0;
      padding: 9px 0;
      font-size: 16px;
      font-weight: 800;
      color: #2d7a58;
    }
    .foot {
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px solid #eae6dc;
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: #64748b;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: 1px solid #d9d4c7; box-shadow: none; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header class="head">
      ${daycareLogo ? `<img class="brand-logo" src="${escapeHtml(daycareLogo)}" alt="${escapeHtml(daycareTitle)}" />` : ''}
      <h1>${escapeHtml(daycareTitle)}</h1>
      <div class="sub">${escapeHtml(subtitle)}</div>
      <div class="rec-id">${escapeHtml(receiptLabel)}</div>
    </header>
    <section class="grid">
      <div class="field"><small>${escapeHtml(isAm ? 'የልጅ ስም' : 'CHILD NAME')}</small><strong>${escapeHtml(receipt.child_name)}</strong></div>
      <div class="field"><small>${escapeHtml(isAm ? 'ወላጅ / አሳዳጊ' : 'PARENT / GUARDIAN')}</small><strong>${escapeHtml(receipt.parent_name || 'N/A')}</strong></div>
      <div class="field"><small>${escapeHtml(isAm ? 'ለሚከተለው' : 'FOR ITEM')}</small><span>${escapeHtml(receipt.title)}</span></div>
      <div class="field"><small>${escapeHtml(isAm ? 'ቀን እና ሰዓት' : 'DATE & TIME')}</small><span>${escapeHtml(formattedDate)}</span></div>
      <div class="field"><small>${escapeHtml(dict.checkout.paymentMethodLabel)}</small><span><strong>${escapeHtml(methodLabel)}</strong></span></div>
      <div class="field"><small>${escapeHtml(isAm ? 'የማጣቀሻ ኮድ' : 'REFERENCE CODE')}</small><span><code>${escapeHtml(receipt.reference_code || 'CASH-FRONT-DESK')}</code></span></div>
    </section>
    <section class="totals">
      <div class="total-row"><span>${escapeHtml(isAm ? 'ጠቅላላ የደረሰኝ መጠን፦' : 'Total Invoice Amount:')}</span><span>${escapeHtml(money(receipt.total_invoice_amount))}</span></div>
      <div class="total-row paid"><span>${escapeHtml(isAm ? 'በዚህ ደረሰኝ የተከፈለው፦' : 'Amount Paid This Receipt:')}</span><span>${escapeHtml(money(receipt.amount_paid))}</span></div>
      <div class="total-row"><span>${escapeHtml(isAm ? 'ቀሪ ሂሳብ፦' : 'Remaining Balance:')}</span><span>${escapeHtml(money(receipt.balance_remaining))}</span></div>
    </section>
    <footer class="foot">
      <span>${escapeHtml(isAm ? 'ሕጋዊ ዲጂታል ደረሰኝ' : 'Official Digital Receipt')}</span>
      <span>${escapeHtml(isAm ? 'ሰዓታት በአዲስ አበባ (Africa/Addis_Ababa)' : 'Times in Africa/Addis_Ababa')}</span>
    </footer>
  </main>
</body>
</html>`;
}

function printCareReceiptDocument(html: string) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = html;
  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 2500);
      }
    }, 150);
  };
  document.body.appendChild(iframe);
}

interface Invoice {
  id: number;
  daycare_id: number;
  child_id: number;
  parent_id?: number | null;
  invoice_type: string;
  billing_period: string;
  title: string;
  amount: number | string;
  amount_paid: number | string;
  balance_remaining: number | string;
  due_date: string;
  status: "pending" | "partially_paid" | "paid" | "overdue" | "cancelled";
  notes?: string | null;
  child_name: string;
  child_photo?: string | null;
  group_name?: string | null;
  parent_name?: string | null;
  parent_phone?: string | null;
  parent_email?: string | null;
  created_at: string;
}

interface PaymentRecord {
  verification_source?:string;
  daycare_payment_request_id?:string|null;
  id: number;
  invoice_id: number;
  amount_paid: number | string;
  payment_method: string;
  reference_code?: string | null;
  receipt_number: string;
  verified_at: string;
  notes?: string | null;
  recorded_by_name?: string | null;
}

interface OverviewData {
  total_billed: number;
  total_collected: number;
  total_outstanding: number;
  total_overdue: number;
  collection_rate_percent: number;
  invoices_count: {
    pending: number;
    partially_paid: number;
    paid: number;
    overdue: number;
    cancelled: number;
    total: number;
  };
  recent_payments: any[];
}

export function DaycareFinances({ ctx }: { ctx?: any }) {
  const { locale, dict } = useLanguage();
  const isAm = locale === "am";
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Modals state
  const [showGenerateModal, setShowGenerateModal] = useState<boolean>(false);
  const [genPeriod, setGenPeriod] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [genDueDate, setGenDueDate] = useState<string>(
    `${new Date().toISOString().slice(0, 7)}-10`
  );
  const [genFee, setGenFee] = useState<string>("3500.00");
  const [genBusy, setGenBusy] = useState<boolean>(false);
  const [genNotice, setGenNotice] = useState<string | null>(null);

  // Payment modal state
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState<string>("");
  const [payMethod, setPayMethod] = useState<string>("cash_at_daycare");
  const [payReference, setPayReference] = useState<string>("");
  const [payNotes, setPayNotes] = useState<string>("");
  const [payBusy, setPayBusy] = useState<boolean>(false);
  const [payError, setPayError] = useState<string | null>(null);

  // Digital Receipt modal state
  const [viewReceipt, setViewReceipt] = useState<any | null>(null);
  const [invoiceDetails, setInvoiceDetails] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovData, invData] = await Promise.all([
        portalApi.getFinancesOverview(),
        portalApi.getInvoices({
          status: statusFilter,
          billingPeriod: periodFilter,
          search: searchTerm,
        }),
      ]);
      setOverview(ovData);
      setInvoices(invData);
    } catch (err: any) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, periodFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (genBusy) return;
    const submitted = new FormData(e.currentTarget as HTMLFormElement);
    setGenBusy(true);
    setGenNotice(null);
    try {
      const res = await portalApi.generateMonthlyInvoices({
        billingPeriod: String(submitted.get("billingPeriod")),
        dueDate: String(submitted.get("dueDate")),
        defaultFee: Number(submitted.get("defaultFee")),
      });
      setGenNotice(res.message);
      await loadData();
      setTimeout(() => {
        setShowGenerateModal(false);
        setGenNotice(null);
      }, 1500);
    } catch (err: any) {
      setGenNotice(apiError(err));
    } finally {
      setGenBusy(false);
    }
  };

  const openPayModal = (inv: Invoice) => {
    setPayingInvoice(inv);
    const remaining = parseFloat(String(inv.balance_remaining)) || 0;
    setPayAmount(remaining.toFixed(2));
    setPayMethod("cash_at_daycare");
    setPayReference("");
    setPayNotes("");
    setPayError(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || payBusy) return;
    const submitted = new FormData(e.currentTarget as HTMLFormElement);
    setPayBusy(true);
    setPayError(null);
    try {
      const res = await portalApi.recordInvoicePayment(payingInvoice.id, {
        amount_paid: Number(submitted.get("amount_paid")),
        payment_method: 'cash_at_daycare',
        reference_code: String(submitted.get("reference_code") || "") || undefined,
        notes: String(submitted.get("notes") || "") || undefined,
      });
      setPayingInvoice(null);
      // Immediately display the newly generated digital receipt!
      setViewReceipt(res.receipt);
      await loadData();
    } catch (err: any) {
      setPayError(apiError(err));
    } finally {
      setPayBusy(false);
    }
  };

  const openInvoiceBreakdown = async (invoiceId: number) => {
    setLoadingDetails(true);
    try {
      const details = await portalApi.getInvoice(invoiceId);
      setInvoiceDetails(details);
    } catch (err: any) {
      alert(apiError(err));
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <div className={`daycare-finances-container${viewReceipt ? " has-active-receipt" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 24, padding: "8px 0" }}>
      {/* Top Header & Actions */}
      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
        <div>
          <h2>{isAm ? "የደረሰኝ አስተዳደር" : "Invoice management"}</h2>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {ctx && !ctx.preview && <Button variant="secondary" onClick={() => ctx.go("bank-receipts", "tuition")}>{isAm ? "የባንክ ደረሰኞች" : "Bank receipts"}</Button>}
          <Button
            variant="ghost"
            icon="refresh"
            onClick={loadData}
            disabled={loading}
          >
            {dict.common.refresh}
          </Button>
          <Button
            variant="primary"
            icon="file"
            onClick={() => setShowGenerateModal(true)}
            style={{ background: "var(--green)", color: "#fff" }}
          >
            {isAm ? "ወርሃዊ ክፍያዎችን አውጣ" : "Generate Monthly Fees"}
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-error" style={{ background: "#ffebee", border: "1px solid #ef5350", color: "#c62828", padding: "12px 16px", borderRadius: 10 }}>
          {error}
        </div>
      )}

      {/* Overview KPI Cards */}
      {overview && (
        <div className="no-print" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 16 }}>
          <Card className="finance-kpi-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#666", textTransform: "uppercase" }}>{isAm ? "ጠቅላላ የተሰበሰበ" : "Total Collected"}</span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--green)" }}>
                {overview.collection_rate_percent}% {isAm ? "ተሰብስቧል" : "Collected"}
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--green)" }}>
              {money(overview.total_collected)}
            </div>
            <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
              {isAm ? "በጥሬ ገንዘብ እና በባንክ ዝውውር የተገኘ" : "Received via cash & bank transfers"}
            </div>
          </Card>

          <Card className="finance-kpi-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#666", textTransform: "uppercase" }}>{isAm ? "ጠቅላላ የተጠየቀ" : "Total Billed"}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: "var(--navy)", background: "#e8eaf6", padding: "2px 8px", borderRadius: 12 }}>
                {overview.invoices_count.total} {isAm ? "ደረሰኞች" : "Invoices"}
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--navy)" }}>
              {money(overview.total_billed)}
            </div>
            <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
              {isAm ? "በሁሉም የክፍያ ጊዜያት ያሉ ንቁ የእንክብካቤ ክፍያዎች" : "Active care fees across all billing periods"}
            </div>
          </Card>

          <Card className="finance-kpi-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#666", textTransform: "uppercase" }}>{isAm ? "ያልተከፈለ ቀሪ" : "Outstanding Balance"}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#f57c00", background: "#fff3e0", padding: "2px 8px", borderRadius: 12 }}>
                {overview.invoices_count.pending + overview.invoices_count.partially_paid} {dict.common.status.unpaid}
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#e65100" }}>
              {money(overview.total_outstanding)}
            </div>
            <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
              {isAm ? "የወላጆችን ክፍያ በመጠባበቅ ላይ" : "Awaiting parent payments"}
            </div>
          </Card>

          <Card className="finance-kpi-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#666", textTransform: "uppercase" }}>{isAm ? "ጊዜው ያለፈበት ክፍያ" : "Overdue Fees"}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: overview.total_overdue > 0 ? "#c62828" : "#888", background: overview.total_overdue > 0 ? "#ffebee" : "#f5f5f5", padding: "2px 8px", borderRadius: 12 }}>
                {isAm ? "ቀኑ አልፏል" : "Past Due"}
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: overview.total_overdue > 0 ? "#c62828" : "#666" }}>
              {money(overview.total_overdue)}
            </div>
            <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
              {isAm ? "የመክፈያ ጊዜያቸው ያለፈባቸው" : "Exceeded payment due date"}
            </div>
          </Card>
        </div>
      )}

      {/* Invoices List Card & Table */}
      <Card className="no-print" title={isAm ? "የክፍያ መዝገብ እና ደረሰኞች" : "Fee Billing Ledger & Receipts"}>
        {/* Filters bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16, borderBottom: "1px solid #f0eee6", paddingBottom: 16 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: isAm ? "ሁሉም ሁኔታዎች" : "All Statuses" },
              { id: "pending", label: dict.common.status.pending },
              { id: "partially_paid", label: dict.common.status.partial },
              { id: "paid", label: dict.common.status.paid },
              { id: "overdue", label: dict.common.status.overdue },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                style={{
                  background: statusFilter === tab.id ? "var(--navy)" : "#fff",
                  color: statusFilter === tab.id ? "#fff" : "var(--navy)",
                  border: "1px solid #dcd7cc",
                  padding: "6px 12px",
                  borderRadius: 20,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form className="p-invoice-filters" onSubmit={handleSearch}>
            <input
              type="month"
              aria-label={isAm ? "የደረሰኝ ወር" : "Invoice month"}
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
            />
            <input
              type="text"
              aria-label={isAm ? "ልጅ ወይም ወላጅ ይፈልጉ" : "Search child or parent"}
              placeholder={isAm ? "ልጅ ወይም ወላጅ ይፈልጉ…" : "Search child or parent…"}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Button type="submit" variant="ghost" icon="search">
              {dict.common.search}
            </Button>
          </form>
        </div>

        {/* Invoices Table */}
        {loading ? (
          <div style={{ padding: "40px 0", textAlign: "center", color: "var(--muted)" }}>
            {isAm ? "የዴይኬር ክፍያ መዝገቦችን በመጫን ላይ…" : "Loading daycare billing records…"}
          </div>
        ) : invoices.length === 0 ? (
          <div style={{ padding: "48px 0", textAlign: "center", color: "#666" }}>
            <Icon name="file" size={32} />
            <h3 style={{ margin: "12px 0 4px", fontSize: 16 }}>{isAm ? "ምንም ደረሰኝ አልተገኘም" : "No invoices found"}</h3>
            <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
              {isAm
                ? `ለ ${periodFilter} ለተመዘገቡ ሁሉም ልጆች ክፍያ ለማውጣት 'ወርሃዊ ክፍያዎችን አውጣ'ን ይጫኑ።`
                : `Click "Generate Monthly Fees" to bill all enrolled children for ${periodFilter}.`}
            </p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 }}>
              <thead>
                <tr style={{ background: "#fcfbf7", borderBottom: "1px solid #e8e5dc", color: "#777", textTransform: "uppercase", fontSize: 14 }}>
                  <th style={{ padding: "10px 14px" }}>{isAm ? "ልጅ እና ክፍል" : "Child & Group"}</th>
                  <th style={{ padding: "10px 14px" }}>{isAm ? "የወላጅ መገኛ" : "Parent Contact"}</th>
                  <th style={{ padding: "10px 14px" }}>{isAm ? "የደረሰኝ ርዕስ" : "Invoice Title"}</th>
                  <th style={{ padding: "10px 14px" }}>{isAm ? "መጠን" : "Amount"}</th>
                  <th style={{ padding: "10px 14px" }}>{isAm ? "ቀሪ" : "Balance"}</th>
                  <th style={{ padding: "10px 14px" }}>{dict.finances.dueDate}</th>
                  <th style={{ padding: "10px 14px" }}>{isAm ? "ሁኔታ" : "Status"}</th>
                  <th style={{ padding: "10px 14px", textAlign: "right" }}>{isAm ? "እርምጃዎች" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const remaining = parseFloat(String(inv.balance_remaining)) || 0;
                  const isPaid = inv.status === "paid";
                  const isOverdue = invoiceIsOverdue(inv.due_date, inv.status);

                  return (
                    <tr key={inv.id} style={{ borderBottom: "1px solid #f0eee6" }}>
                      <td style={{ padding: "12px 14px" }}>
                        <Person name={inv.child_name} sub={inv.group_name || (isAm ? "አጠቃላይ ክፍል" : "General Group")} />
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ fontWeight: 600, color: "var(--navy)" }}>{inv.parent_name || (isAm ? "ያልተያያዘ ወላጅ" : "Unlinked Parent")}</div>
                        <div style={{ fontSize: 14, color: "var(--muted)" }}>{inv.parent_phone || inv.parent_email || (isAm ? "ስልክ አልተመዘገበም" : "No phone registered")}</div>
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ fontWeight: 600 }}>{inv.title}</div>
                        <div style={{ fontSize: 14, color: "var(--muted)" }}>{isAm ? "ወቅት፦" : "Period:"} {inv.billing_period}</div>
                      </td>
                      <td style={{ padding: "12px 14px", fontWeight: 700, color: "var(--navy)" }}>
                        {money(inv.amount)}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ fontWeight: 700, color: remaining > 0 ? "#e65100" : "var(--green)" }}>
                          {money(remaining)}
                        </span>
                      </td>
                      <td style={{ padding: "12px 14px", color: isOverdue ? "#c62828" : "#555", fontWeight: isOverdue ? 700 : 400 }}>
                        {inv.due_date?.slice(0, 10)}
                        {isOverdue && <span style={{ marginLeft: 4, fontSize: 14, color: "#c62828" }}>({dict.common.status.overdue})</span>}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <Badge
                          value={translateStatus(inv.status, dict)}
                          tone={
                            isPaid
                              ? "green"
                              : inv.status === "partially_paid"
                              ? "gold"
                              : isOverdue
                              ? "red"
                              : "neutral"
                          }
                        />
                      </td>
                      <td style={{ padding: "12px 14px", textAlign: "right" }}>
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() => openPayModal(inv)}
                              style={{
                                background: "var(--green)",
                                color: "#fff",
                                border: "none",
                                padding: "5px 10px",
                                borderRadius: 6,
                                fontSize: 14,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {isAm ? "ክፍያ መዝግብ" : "Record Payment"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openInvoiceBreakdown(inv.id)}
                            style={{
                              background: "#f0f2f5",
                              color: "var(--navy)",
                              border: "1px solid #dcd7cc",
                              padding: "5px 10px",
                              borderRadius: 6,
                              fontSize: 14,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {isAm ? "ደረሰኞች" : "Receipts"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* FULL-PAGE VIEW 1: Batch Generate Monthly Care Fees */}
      {showGenerateModal && (
        <Card title={isAm ? "ወርሃዊ የሕፃናት እንክብካቤ ክፍያ አውጣ" : "Generate Monthly Child Care Fees"} action={<Button variant="secondary" onClick={() => setShowGenerateModal(false)} disabled={genBusy}>← {isAm ? "ተመለስ" : "Back"}</Button>}>
          <form onSubmit={handleGenerate} style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 640 }}>
            <p style={{ fontSize: 14, color: "#555", margin: 0 }}>
              {isAm
                ? "ለተመዘገቡ ሁሉም ንቁ ልጆች ወርሃዊ የእንክብካቤ ክፍያ ደረሰኞችን በራስ-ሰር ያዘጋጁ። ለዚህ ወቅት ቀድሞ ደረሰኝ የወጣላቸው ልጆች በጥንቃቄ ይዘለላሉ።"
                : "Auto-generate monthly care fee invoices for all active enrolled children. Children already invoiced for this period will be safely skipped."}
            </p>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {isAm ? "የክፍያ ወቅት (ወር)" : "Billing Period (Month)"}
              <input
                type="month"
                onInput={(e) => {setGenPeriod(e.currentTarget.value);setGenDueDate(`${e.currentTarget.value}-10`);}}
                value={genPeriod}
                name="billingPeriod"
                onChange={(e) => {
                  setGenPeriod(e.target.value);
                  setGenDueDate(`${e.target.value}-10`);
                }}
                required
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14 }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {dict.finances.dueDate}
              <input
                type="date"
                value={genDueDate}
                name="dueDate"
                onInput={(e) => setGenDueDate(e.currentTarget.value)}
                onChange={(e) => setGenDueDate(e.target.value)}
                required
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14 }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {isAm ? "መደበኛ የእንክብካቤ ክፍያ (ብር)" : "Default Care Fee (ETB)"}
              <input
                type="number"
                step="0.01"
                value={genFee}
                name="defaultFee"
                min="0.01"
                onInput={(e) => setGenFee(e.currentTarget.value)}
                onChange={(e) => setGenFee(e.target.value)}
                required
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14 }}
              />
              <small style={{ color: "var(--muted)", fontWeight: 400 }}>
                {isAm ? "በልጁ መገለጫ ላይ ልዩ ክፍያ ካልተመዘገበ ይህ ጥቅም ላይ ይውላል።" : "Used if a child has not been assigned a custom care fee on their profile."}
              </small>
            </label>

            {genNotice && (
              <div style={{ padding: "10px 14px", borderRadius: 8, background: "#e8f5e9", color: "var(--green)", fontSize: 14, fontWeight: 600 }}>
                {genNotice}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
              <Button variant="ghost" onClick={() => setShowGenerateModal(false)} disabled={genBusy}>
                {dict.common.cancel}
              </Button>
              <Button type="submit" variant="primary" disabled={genBusy} style={{ background: "var(--green)", color: "#fff" }}>
                {genBusy ? (isAm ? "ደረሰኞችን በማዘጋጀት ላይ…" : "Generating Invoices…") : (isAm ? "ደረሰኞችን አሁን አውጣ" : "Generate Invoices Now")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* FULL-PAGE VIEW 2: Record Payment */}
      {payingInvoice && (
        <Card title={`${isAm ? "ክፍያ መዝግብ" : "Record Payment"} · ${payingInvoice.child_name}`} action={<Button variant="secondary" onClick={() => setPayingInvoice(null)} disabled={payBusy}>← {isAm ? "ተመለስ" : "Back"}</Button>}>
          <form onSubmit={handleRecordPayment} style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 640 }}>
            <div style={{ background: "#fcfbf7", padding: "12px 14px", borderRadius: 8, border: "1px solid #e8e5dc" }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0 8px", fontSize: 14, marginBottom: 4 }}>
                <span style={{ color: "#666" }}>{isAm ? "ደረሰኝ፦" : "Invoice:"}</span>
                <span style={{ fontWeight: 700 }}>{payingInvoice.title}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 4 }}>
                <span style={{ color: "#666" }}>{isAm ? "ጠቅላላ የደረሰኝ መጠን፦" : "Total Invoice Amount:"}</span>
                <span style={{ fontWeight: 700 }}>{money(payingInvoice.amount)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                <span style={{ color: "#666" }}>{isAm ? "ቀሪ ሂሳብ፦" : "Remaining Balance:"}</span>
                <span style={{ fontWeight: 800, color: "#e65100" }}>{money(payingInvoice.balance_remaining)}</span>
              </div>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {isAm ? "የሚከፈል መጠን (ብር)" : "Amount to Pay (ETB)"}
              <input
                type="number"
                step="0.01"
                max={parseFloat(String(payingInvoice.balance_remaining))}
                min="0.01"
                value={payAmount}
                name="amount_paid"
                onInput={(e) => setPayAmount(e.currentTarget.value)}
                onChange={(e) => setPayAmount(e.target.value)}
                required
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14, fontWeight: 700 }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {dict.checkout.paymentMethodLabel}
              <select
                value={payMethod}
                name="payment_method"
                onChange={(e) => setPayMethod(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14 }}
              >
                <option value="cash_at_daycare">{isAm ? "በዴይኬር መግቢያ ክፍል በጥሬ ገንዘብ" : "Cash at Daycare Front Desk (ጥሬ ገንዘብ)"}</option>
              </select>
            </label>

            {payMethod !== "cash_at_daycare" && (
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
                {isAm ? "የግብይት ማጣቀሻ ኮድ" : "Transaction Reference Code"}
                <input
                  type="text"
                  placeholder={isAm ? "ምሳሌ፦ TB-89234812 / CBE-77234" : "e.g. TB-89234812 / CBE-77234"}
                  value={payReference}
                  name="reference_code"
                  onInput={(e) => setPayReference(e.currentTarget.value)}
                onChange={(e) => setPayReference(e.target.value)}
                  required
                  style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14 }}
                />
              </label>
            )}

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {isAm ? "ማስታወሻዎች / የደረሰኝ መግለጫ" : "Notes / Receipt Remarks"}
              <input
                type="text"
                placeholder={isAm ? "ለወላጅ ደረሰኝ አማራጭ ማስታወሻ" : "Optional notes for the parent receipt"}
                value={payNotes}
                name="notes"
                onInput={(e) => setPayNotes(e.currentTarget.value)}
                onChange={(e) => setPayNotes(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #dcd7cc", fontSize: 14 }}
              />
            </label>

            {payError && (
              <div role="alert" className="p-error" style={{ background: "#ffebee", padding: "10px 14px", borderRadius: 8, color: "#c62828", fontSize: 14 }}>
                {payError}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
              <Button variant="ghost" onClick={() => setPayingInvoice(null)} disabled={payBusy}>
                {dict.common.cancel}
              </Button>
              <Button type="submit" variant="primary" disabled={payBusy} style={{ background: "var(--green)", color: "#fff" }}>
                {payBusy ? (isAm ? "በመመዝገብ እና ደረሰኝ በማውጣት ላይ…" : "Recording & Issuing Receipt…") : (isAm ? "አረጋግጥ እና ደረሰኝ ስጥ" : "Confirm & Issue Receipt")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* FULL-PAGE VIEW 3: Digital Receipt Presentation */}
      {viewReceipt && (
        <Card className="printable-receipt-card" title={isAm ? "ሕጋዊ ዲጂታል ደረሰኝ" : "Official Digital Receipt · ሕጋዊ ደረሰኝ"} action={<Button className="no-print" variant="secondary" onClick={() => setViewReceipt(null)}>← {dict.common.close}</Button>}>
          <div className="printable-receipt" style={{ padding: "8px 4px", display: "flex", flexDirection: "column", gap: 16, maxWidth: 680 }}>
            {/* Receipt Header */}
            <div style={{ borderBottom: "2px dashed #ccc", paddingBottom: 16, textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "var(--navy)" }}>
                {viewReceipt.daycare_name || (isAm ? "አንቀልባ የሕፃናት ማቆያ" : "Ankelba Daycare Center")}
              </div>
              <div style={{ fontSize: 14, color: "#666", marginTop: 2 }}>
                {isAm ? "የልጅ እንክብካቤ ክፍያ ደረሰኝ" : "Child Care Fee Receipt"} · {paymentProvenanceLabel(viewReceipt.verification_source, locale)}
              </div>
              <div style={{ display: "inline-block", marginTop: 8, background: "var(--cream-soft)", color: "var(--navy)", border: "1px solid var(--line)", padding: "4px 12px", borderRadius: 6, fontSize: 14, fontWeight: 800 }}>
                {isAm ? "ደረሰኝ #" : "RECEIPT #"}{viewReceipt.receipt_number}
              </div>
            </div>

            {/* Receipt Details */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 14 }}>
              <div>
                <span style={{ color: "#777", fontSize: 14, display: "block" }}>{isAm ? "የልጅ ስም" : "CHILD NAME"}</span>
                <strong>{viewReceipt.child_name}</strong>
              </div>
              <div>
                <span style={{ color: "#777", fontSize: 14, display: "block" }}>{isAm ? "ወላጅ / አሳዳጊ" : "PARENT / GUARDIAN"}</span>
                <strong>{viewReceipt.parent_name || "N/A"}</strong>
              </div>
              <div>
                <span style={{ color: "#777", fontSize: 14, display: "block" }}>{isAm ? "ለሚከተለው" : "FOR ITEM"}</span>
                <span>{viewReceipt.title}</span>
              </div>
              <div>
                <span style={{ color: "#777", fontSize: 14, display: "block" }}>{isAm ? "ቀን እና ሰዓት" : "DATE & TIME"}</span>
                <span>{formatLocalizedDate(viewReceipt.verified_at, locale, { includeYear: true })}</span>
              </div>
              <div>
                <span style={{ color: "#777", fontSize: 14, display: "block" }}>{dict.checkout.paymentMethodLabel}</span>
                <span style={{ fontWeight: 600 }}>
                  {formatPaymentMethodLabel(viewReceipt.payment_method, isAm, dict)}
                </span>
              </div>
              <div>
                <span style={{ color: "#777", fontSize: 14, display: "block" }}>{isAm ? "የማጣቀሻ ኮድ" : "REFERENCE CODE"}</span>
                <code>{viewReceipt.reference_code || "CASH-FRONT-DESK"}</code>
              </div>
            </div>

            {/* Financial Totals */}
            <div style={{ background: "#fcfbf7", padding: "14px 16px", borderRadius: 10, border: "1px solid #e8e5dc", marginTop: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}>
                <span>{isAm ? "ጠቅላላ የደረሰኝ መጠን፦" : "Total Invoice Amount:"}</span>
                <span>{money(viewReceipt.total_invoice_amount)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 800, color: "var(--green)", borderTop: "1px solid #e8e5dc", paddingTop: 8, marginBottom: 6 }}>
                <span>{isAm ? "በዚህ ደረሰኝ የተከፈለው፦" : "Amount Paid This Receipt:"}</span>
                <span>{money(viewReceipt.amount_paid)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#666" }}>
                <span>{isAm ? "ቀሪ ሂሳብ፦" : "Remaining Balance:"}</span>
                <span>{money(viewReceipt.balance_remaining)}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
              <Button variant="ghost" onClick={() => setViewReceipt(null)}>
                {dict.common.close}
              </Button>
              <Button
                variant="primary"
                icon="check"
                onClick={() => printCareReceiptDocument(buildCareReceiptHtml(viewReceipt, ctx?.data?.daycare?.logo_url, locale, dict))}
                style={{ background: "var(--navy)", color: "#fff" }}
              >
                {isAm ? "አትም / ደረሰኙን አስቀምጥ" : "Print / Save Receipt"}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* FULL-PAGE VIEW 4: Single Invoice Breakdown & Prior Receipts History */}
      {invoiceDetails && (
        <Card className="no-print" title={`${isAm ? "የደረሰኝ ዝርዝር" : "Invoice Breakdown"} · ${invoiceDetails.child_name}`} action={<Button variant="secondary" onClick={() => setInvoiceDetails(null)}>← {dict.common.close}</Button>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
            <div style={{ background: "#fcfbf7", padding: "12px 14px", borderRadius: 8, border: "1px solid #e8e5dc" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ color: "#666", fontSize: 14 }}>{isAm ? "ደረሰኝ፦" : "Invoice:"}</span>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{invoiceDetails.title}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ color: "#666", fontSize: 14 }}>{isAm ? "ወቅት እና የመጨረሻ ቀን፦" : "Period & Due Date:"}</span>
                <span style={{ fontSize: 14 }}>{invoiceDetails.billing_period} ({dict.finances.dueDate}: {invoiceDetails.due_date?.slice(0, 10)})</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ color: "#666", fontSize: 14 }}>{isAm ? "ጠቅላላ የተጠየቀ፦" : "Total Billed:"}</span>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{money(invoiceDetails.amount)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#666", fontSize: 14 }}>{isAm ? "ቀሪ ሂሳብ፦" : "Remaining Balance:"}</span>
                <span style={{ fontWeight: 800, fontSize: 14, color: parseFloat(String(invoiceDetails.balance_remaining)) > 0 ? "#e65100" : "var(--green)" }}>
                  {money(invoiceDetails.balance_remaining)}
                </span>
              </div>
            </div>

            <h4 style={{ margin: "4px 0 0", fontSize: 14, color: "var(--navy)" }}>
              {isAm ? `የክፍያ ደረሰኞች (${invoiceDetails.payments?.length || 0})` : `Payment Receipts (${invoiceDetails.payments?.length || 0})`}
            </h4>

            {(!invoiceDetails.payments || invoiceDetails.payments.length === 0) ? (
              <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>
                {isAm ? "ለዚህ ደረሰኝ እስካሁን ምንም ክፍያ አልተመዘገበም።" : "No payments have been recorded for this invoice yet."}
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {invoiceDetails.payments.map((p: PaymentRecord) => (
                  <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 8, border: "1px solid #e8e5dc", background: "#fff" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{p.receipt_number}</div>
                      <div style={{ fontSize: 14, color: "#777" }}>
                        {formatLocalizedDate(p.verified_at, locale, { includeYear: true })} · {translateStatus(p.payment_method || "", dict)}
                        {p.reference_code && ` · ${isAm ? "ማጣቀሻ፦" : "Ref:"} ${p.reference_code}`}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, color: "var(--green)", fontSize: 14 }}>
                        {money(p.amount_paid)}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setViewReceipt({
                            receipt_number: p.receipt_number,
                            invoice_id: invoiceDetails.id,
                            title: invoiceDetails.title,
                            daycare_name: invoiceDetails.daycare_name,
                            child_name: invoiceDetails.child_name,
                            parent_name: invoiceDetails.parent_name,
                            amount_paid: p.amount_paid,
                            total_invoice_amount: invoiceDetails.amount,
                            balance_remaining: invoiceDetails.balance_remaining,
                            payment_method: p.payment_method,
                            reference_code: p.reference_code,
                            verified_at: p.verified_at,
                            verification_source: p.verification_source,
                            daycare_payment_request_id: p.daycare_payment_request_id,
                          });
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--navy)",
                          textDecoration: "underline",
                          fontSize: 14,
                          cursor: "pointer",
                          padding: 0,
                          marginTop: 2,
                        }}
                      >
                        {isAm ? "ሙሉ ደረሰኙን ይመልከቱ" : "View Full Receipt"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
              <Button variant="ghost" onClick={() => setInvoiceDetails(null)}>
                {dict.common.close}
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

export default DaycareFinances;

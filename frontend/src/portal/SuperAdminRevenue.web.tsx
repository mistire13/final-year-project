import React, { useMemo, useState } from "react";
import { Badge, Button, Card, Icon } from "./ui.web";
import { useLanguage } from "../context/LanguageContext";
import { formatCurrencyETB, translateStatus } from "../i18n";

export interface PlatformRevenueData {
  currency: string;
  summary: {
    total_confirmed_etb: number;
    confirmed_count: number;
    this_month_etb: number;
    this_month_count: number;
    last_month_etb: number;
    pending_verification_etb: number;
    pending_verification_count: number;
    refunded_etb: number;
    refunded_count: number;
    active_mrr_etb: number;
    active_arr_etb: number;
    active_paying_centers: number;
    overdue_count: number;
    overdue_renewal_etb: number;
    expiring_soon_count: number;
    expiring_soon_renewal_etb: number;
  };
  by_package: Array<{
    code: string;
    payments_count: number;
    total_etb: number;
    active_centers: number;
    mrr_etb: number;
  }>;
  by_cycle: Array<{
    billing_cycle: string;
    payments_count: number;
    total_etb: number;
  }>;
  by_provider: Array<{
    provider: string;
    payments_count: number;
    total_etb: number;
  }>;
  monthly_trend: Array<{
    month: string;
    label: string;
    payments_count: number;
    total_etb: number;
  }>;
  user_monthly_trend?: Array<{
    month: string;
    label: string;
    cumulative_users: number;
    new_users: number;
    cumulative_daycares: number;
  }>;
  transactions: Array<{
    id: string;
    email: string;
    daycare_id: number | null;
    daycare_name: string;
    package_code: string;
    package_name: string;
    billing_cycle: string;
    provider: string;
    payment_reference: string | null;
    amount: number;
    currency: string;
    status: string;
    payment_kind: string;
    confirmed_at: string;
    created_at: string;
  }>;
  transactions_total: number;
  at_risk_daycares: Array<{
    id: number;
    name: string;
    contact_email: string;
    subscription_plan: string;
    billing_cycle: string;
    subscription_status: string;
    subscription_ends_at: string;
    renewal_price_etb: number;
    mrr_etb: number;
    risk_status: "overdue" | "expiring_soon";
    days_remaining: number;
  }>;
}

const providerLabel = (provider: string, isAm: boolean) => {
  const clean = (provider || "").toLowerCase();
  if (clean === "telebirr") return isAm ? "ቴሌብር (Telebirr)" : "Telebirr";
  if (clean === "cbe") return isAm ? "የኢትዮጵያ ንግድ ባንክ (CBE)" : "CBE";
  if (clean === "abyssinia") return isAm ? "አቢሲኒያ ባንክ" : "Bank of Abyssinia";
  if (clean === "legacy" || clean === "manual") return isAm ? "በእጅ የተረጋገጠ" : "Manual Review";
  return provider;
};

const cycleLabel = (cycle: string, isAm: boolean) => {
  if (cycle === "six_month") return isAm ? "6 ወር" : "6 Months";
  if (cycle === "annual") return isAm ? "ዓመታዊ" : "Annual";
  return isAm ? "ወርሃዊ" : "Monthly";
};

const kindLabel = (kind: string, isAm: boolean) => {
  if (kind === "onboarding_pending_approval") return isAm ? "መጀመሪያ ክፍያ (በማጽደቅ ላይ)" : "New Application (Pending Approval)";
  if (kind === "onboarding") return isAm ? "አዲስ ምዝገባ" : "New Center Onboarding";
  if (kind === "plan_change") return isAm ? "የእቅድ ለውጥ" : "Package Change";
  return isAm ? "እድሳት" : "Subscription Renewal";
};

const csvCell = (val: unknown): string => {
  const s = String(val ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

export function SuperAdminRevenue({
  revenue,
  loading,
  onOpenReview,
  onManageDaycareSubscription,
}: {
  revenue: PlatformRevenueData | null;
  loading: boolean;
  onOpenReview: () => void;
  onManageDaycareSubscription: (daycareId: number) => void;
}) {
  const { locale, dict } = useLanguage();
  const isAm = locale === "am";
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("all");
  const [packageFilter, setPackageFilter] = useState("all");

  const summary = revenue?.summary;
  const maxTrend = useMemo(
    () => Math.max(1, ...(revenue?.monthly_trend || []).map((m) => Number(m.total_etb) || 0)),
    [revenue],
  );

  const filteredTransactions = useMemo(() => {
    const items = revenue?.transactions || [];
    const q = search.trim().toLowerCase();
    return items.filter((tx) => {
      if (providerFilter !== "all" && tx.provider !== providerFilter) return false;
      if (packageFilter !== "all" && tx.package_code !== packageFilter) return false;
      if (!q) return true;
      return (
        tx.daycare_name?.toLowerCase().includes(q) ||
        tx.email?.toLowerCase().includes(q) ||
        (tx.payment_reference || "").toLowerCase().includes(q)
      );
    });
  }, [revenue, search, providerFilter, packageFilter]);

  const exportCsv = () => {
    const headers = [
      "Confirmed Date",
      "Center / Applicant",
      "Email",
      "Package",
      "Billing Cycle",
      "Payment Type",
      "Provider",
      "Reference",
      "Amount",
      "Currency",
      "Status",
    ];
    const rows = filteredTransactions.map((tx) => [
      new Date(tx.confirmed_at || tx.created_at).toISOString(),
      tx.daycare_name,
      tx.email,
      tx.package_name,
      tx.billing_cycle,
      tx.payment_kind,
      tx.provider,
      tx.payment_reference || "",
      tx.amount,
      tx.currency,
      tx.status,
    ]);
    const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ankelba-platform-revenue-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading && !revenue) {
    return (
      <Card>
        <p role="status">{isAm ? "የመድረኩን የገቢ መረጃ በመጫን ላይ…" : "Loading platform subscription revenue…"}</p>
      </Card>
    );
  }

  if (!revenue || !summary) {
    return (
      <Card title={isAm ? "የመድረክ ገቢ" : "Platform Revenue"}>
        <p style={{ color: "var(--muted)" }}>
          {isAm ? "የገቢ መረጃ አሁን አይገኝም።" : "Revenue analytics are currently unavailable."}
        </p>
      </Card>
    );
  }

  const monthDelta = summary.this_month_etb - summary.last_month_etb;
  const totalPackageEtb = Math.max(1, revenue.by_package.reduce((sum, p) => sum + p.total_etb, 0));

  return (
    <div style={{ display: "grid", gap: 22 }}>
      {/* Top 4 Revenue KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 18,
        }}
      >
        <div
          style={{
            background: "var(--cream-card)",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid var(--line)",
            borderLeft: "4px solid var(--green)",
            boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700, marginBottom: 8 }}>
            {isAm ? "ጠቅላላ የተረጋገጠ ገቢ" : "Total Confirmed Revenue"}
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#10263B", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>
            {formatCurrencyETB(summary.total_confirmed_etb, locale)}
          </div>
          <div style={{ fontSize: 13, color: "var(--green)", marginTop: 6, fontWeight: 600 }}>
            {summary.confirmed_count} {isAm ? "የተረጋገጡ ክፍያዎች" : "confirmed payments"}
            {summary.refunded_count > 0
              ? ` · ${formatCurrencyETB(summary.refunded_etb, locale)} ${isAm ? "ተመላሽ" : "refunded"}`
              : ""}
          </div>
        </div>

        <div
          style={{
            background: "var(--cream-card)",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid var(--line)",
            borderLeft: "4px solid #2A9D8F",
            boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700, marginBottom: 8 }}>
            {isAm ? "የዚህ ወር የተሰበሰበ ገቢ" : "Collected This Month"}
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#10263B", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>
            {formatCurrencyETB(summary.this_month_etb, locale)}
          </div>
          <div style={{ fontSize: 13, color: monthDelta >= 0 ? "var(--green)" : "var(--coral)", marginTop: 6, fontWeight: 600 }}>
            {summary.this_month_count} {isAm ? "ክፍያዎች" : "payments"} ·{" "}
            {monthDelta >= 0 ? "+" : ""}
            {formatCurrencyETB(monthDelta, locale)} {isAm ? "ከባለፈው ወር" : "vs last month"}
          </div>
        </div>

        <div
          style={{
            background: "var(--cream-card)",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid var(--line)",
            borderLeft: "4px solid #10263B",
            boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700, marginBottom: 8 }}>
            {isAm ? "ወርሃዊ ተደጋጋሚ ገቢ (MRR)" : "Active Monthly Run-Rate (MRR)"}
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#10263B", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>
            {formatCurrencyETB(summary.active_mrr_etb, locale)}
          </div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6, fontWeight: 600 }}>
            {summary.active_paying_centers} {isAm ? "ንቁ ዴይኬሮች" : "active centers"} ·{" "}
            {isAm ? "ዓመታዊ ግምት፦" : "ARR:"} {formatCurrencyETB(summary.active_arr_etb, locale)}
          </div>
        </div>

        <div
          style={{
            background: summary.pending_verification_count > 0 ? "#FFF8F6" : "var(--cream-card)",
            borderRadius: 16,
            padding: "20px 22px",
            border: "1px solid var(--line)",
            borderLeft: "4px solid var(--amber)",
            boxShadow: "0 2px 8px rgba(16, 38, 59, 0.04)",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700, marginBottom: 8 }}>
            {isAm ? "ማረጋገጫ የሚጠብቅ ክፍያ" : "Pending Payment Review"}
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#B45309", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>
            {formatCurrencyETB(summary.pending_verification_etb, locale)}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 6 }}>
            <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>
              {summary.pending_verification_count} {isAm ? "በመጠባበቅ ላይ" : "awaiting check"}
            </span>
            {summary.pending_verification_count > 0 && (
              <button
                type="button"
                onClick={onOpenReview}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#10263B",
                  fontWeight: 700,
                  fontSize: 13,
                  textDecoration: "underline",
                  cursor: "pointer",
                }}
              >
                {isAm ? "አረጋግጥ →" : "Review →"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Trend + Breakdown Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
        <Card title={isAm ? "የባለፉት 6 ወራት የገቢ ሂደት (ETB)" : "6-Month Collected Revenue Trend (ETB)"}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 12, alignItems: "end", height: 180, paddingTop: 18 }}>
            {revenue.monthly_trend.map((m) => {
              const pct = Math.max(m.total_etb > 0 ? 8 : 2, Math.round((m.total_etb / maxTrend) * 100));
              return (
                <div key={m.month} style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end", gap: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#10263B", fontVariantNumeric: "tabular-nums", textAlign: "center" }}>
                    {m.total_etb > 0 ? Math.round(m.total_etb).toLocaleString() : "0"}
                  </span>
                  <div
                    title={`${m.label}: ${formatCurrencyETB(m.total_etb, locale)} (${m.payments_count})`}
                    style={{
                      width: "100%",
                      maxWidth: 42,
                      height: `${pct}%`,
                      minHeight: 4,
                      background: m.total_etb > 0 ? "var(--green)" : "var(--line)",
                      borderRadius: "6px 6px 2px 2px",
                      transition: "height 0.25s ease",
                    }}
                  />
                  <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                    {m.label.split(" ")[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title={isAm ? "በእቅድ እና በክፍያ ዘዴ ክፍፍል" : "Revenue by Package & Channel"}>
          <div style={{ display: "grid", gap: 14 }}>
            {revenue.by_package.map((pkg) => {
              const share = Math.round((pkg.total_etb / totalPackageEtb) * 100);
              const name = pkg.code === "premium" ? "Plus" : "Standard";
              return (
                <div key={pkg.code}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                    <span style={{ color: "#10263B" }}>
                      {name} ({pkg.active_centers} {isAm ? "ንቁ" : "active"})
                    </span>
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatCurrencyETB(pkg.total_etb, locale)}</span>
                  </div>
                  <div style={{ height: 8, background: "var(--cream-soft)", borderRadius: 999, overflow: "hidden", border: "1px solid var(--line)" }}>
                    <div
                      style={{
                        height: "100%",
                        width: `${pkg.total_etb > 0 ? Math.max(4, share) : 0}%`,
                        background: pkg.code === "premium" ? "#10263B" : "var(--green)",
                      }}
                    />
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
                    {pkg.payments_count} {isAm ? "ክፍያዎች" : "payments"} · MRR {formatCurrencyETB(pkg.mrr_etb, locale)}
                  </div>
                </div>
              );
            })}

            <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12, display: "grid", gap: 8 }}>
              <strong style={{ fontSize: 13, color: "#10263B" }}>{isAm ? "በባንክ / የክፍያ መንገድ" : "By Payment Provider"}</strong>
              {revenue.by_provider.length === 0 ? (
                <span style={{ fontSize: 13, color: "var(--muted)" }}>{isAm ? "ገና ክፍያ አልተመዘገበም።" : "No confirmed provider payments yet."}</span>
              ) : (
                revenue.by_provider.map((p) => (
                  <div key={p.provider} style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                    <span style={{ color: "var(--muted)", fontWeight: 600 }}>
                      {providerLabel(p.provider, isAm)} ({p.payments_count})
                    </span>
                    <strong style={{ color: "#10263B", fontVariantNumeric: "tabular-nums" }}>
                      {formatCurrencyETB(p.total_etb, locale)}
                    </strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Expiring Soon & Overdue Renewals Queue */}
      <Card
        title={
          isAm
            ? `እድሳት የሚጠብቁ እና ጊዜያቸው ያለፈባቸው ዴይኬሮች (${revenue.at_risk_daycares.length})`
            : `Expiring & Overdue Subscription Queue (${revenue.at_risk_daycares.length})`
        }
      >
        {revenue.at_risk_daycares.length === 0 ? (
          <p style={{ color: "var(--muted)", margin: 0 }}>
            {isAm
              ? "በሚቀጥሉት 5 ቀናት ውስጥ ጊዜው የሚያበቃ ወይም ያለፈበት ንቁ ዴይኬር የለም።"
              : "No active centers are overdue or expiring within the next 5 days."}
          </p>
        ) : (
          <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 12 }}>
            <table className="p-table" style={{ width: "100%", minWidth: 720 }}>
              <thead>
                <tr>
                  <th>{isAm ? "ዴይኬር" : "Center"}</th>
                  <th>{isAm ? "እቅድ" : "Plan"}</th>
                  <th>{isAm ? "የማብቂያ ቀን" : "Period Ends"}</th>
                  <th>{isAm ? "የእድሳት ዋጋ" : "Renewal Value"}</th>
                  <th>{dict.overview.statusCol}</th>
                  <th>{isAm ? "እርምጃዎች" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {revenue.at_risk_daycares.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.name}</strong>
                      <div style={{ fontSize: 13, color: "var(--muted)" }}>{d.contact_email}</div>
                    </td>
                    <td>
                      {d.subscription_plan === "premium" ? "Plus" : "Standard"} · {cycleLabel(d.billing_cycle, isAm)}
                    </td>
                    <td>
                      {new Date(d.subscription_ends_at).toLocaleDateString(isAm ? "am-ET" : "en")}
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {d.days_remaining <= 0
                          ? (isAm ? `${Math.abs(d.days_remaining)} ቀን አልፏል` : `${Math.abs(d.days_remaining)}d overdue`)
                          : (isAm ? `${d.days_remaining} ቀን ቀርቷል` : `${d.days_remaining}d remaining`)}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                      {d.renewal_price_etb > 0 ? formatCurrencyETB(d.renewal_price_etb, locale) : "—"}
                    </td>
                    <td>
                      <Badge
                        value={d.risk_status === "overdue" ? (isAm ? "ጊዜው አልፏል" : "Overdue") : (isAm ? "በ5 ቀን ውስጥ ያበቃል" : "Expiring soon")}
                        tone={d.risk_status === "overdue" ? "danger" : "warning"}
                      />
                    </td>
                    <td>
                      <Button variant="secondary small" onClick={() => onManageDaycareSubscription(d.id)}>
                        {isAm ? "አባልነት አስተዳድር" : "Manage subscription"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Confirmed Revenue Ledger */}
      <Card
        title={isAm ? `የተረጋገጡ የአባልነት ክፍያዎች መዝገብ (${filteredTransactions.length})` : `Confirmed Subscription Revenue Ledger (${filteredTransactions.length})`}
        action={
          <Button variant="secondary small" icon="download" disabled={filteredTransactions.length === 0} onClick={exportCsv}>
            {isAm ? "CSV አውርድ" : "Export CSV"}
          </Button>
        }
      >
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAm ? "በዴይኬር፣ በኢሜይል ወይም በደረሰኝ ቁጥር ይፈልጉ…" : "Search center, email, or reference…"}
            style={{
              flex: "1 1 220px",
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: "var(--cream-card)",
              fontFamily: "inherit",
              fontSize: 14,
            }}
          />
          <select
            value={packageFilter}
            onChange={(e) => setPackageFilter(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--cream-card)", fontFamily: "inherit", fontSize: 14 }}
          >
            <option value="all">{isAm ? "ሁሉም እቅዶች" : "All packages"}</option>
            <option value="standard">Standard</option>
            <option value="premium">Plus</option>
          </select>
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--cream-card)", fontFamily: "inherit", fontSize: 14 }}
          >
            <option value="all">{isAm ? "ሁሉም የክፍያ ዘዴዎች" : "All providers"}</option>
            <option value="telebirr">Telebirr</option>
            <option value="cbe">CBE</option>
            <option value="abyssinia">Bank of Abyssinia</option>
          </select>
        </div>

        <div className="p-table-wrap" style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 12 }}>
          <table className="p-table" style={{ width: "100%", minWidth: 820 }}>
            <thead>
              <tr>
                <th>{isAm ? "ቀን" : "Date"}</th>
                <th>{isAm ? "ዴይኬር / አመልካች" : "Center / Applicant"}</th>
                <th>{isAm ? "እቅድ እና ጊዜ" : "Plan & Cycle"}</th>
                <th>{isAm ? "አይነት" : "Type"}</th>
                <th>{isAm ? "ዘዴ እና መለያ" : "Provider & Ref"}</th>
                <th>{isAm ? "መጠን" : "Amount"}</th>
                <th>{dict.overview.statusCol}</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                    <Icon name="file" size={18} />{" "}
                    {isAm ? "ምንም የተረጋገጠ የአባልነት ክፍያ አልተገኘም።" : "No confirmed subscription payments found."}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td style={{ fontSize: 13.5, color: "var(--muted)", whiteSpace: "nowrap" }}>
                      {new Date(tx.confirmed_at || tx.created_at).toLocaleDateString(isAm ? "am-ET" : "en")}
                    </td>
                    <td>
                      <strong>{tx.daycare_name}</strong>
                      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{tx.email}</div>
                    </td>
                    <td>
                      {tx.package_name} · {cycleLabel(tx.billing_cycle, isAm)}
                    </td>
                    <td style={{ fontSize: 13 }}>{kindLabel(tx.payment_kind, isAm)}</td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{providerLabel(tx.provider, isAm)}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>{tx.payment_reference || "—"}</div>
                    </td>
                    <td style={{ fontWeight: 800, color: "#10263B", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                      {formatCurrencyETB(tx.amount, locale)}
                    </td>
                    <td>
                      <Badge
                        value={translateStatus(tx.status, dict)}
                        tone={tx.status === "consumed" ? "success" : "info"}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}


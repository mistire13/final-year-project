import React, { useEffect, useState } from "react";
import { portalClient } from "./api";
import { metrics, type Dataset } from "./model";
import { Button, Card, Icon } from "./ui.web";
import { useLanguage } from "../context/LanguageContext";

type AttentionItem = {
  title: string;
  count: number;
  icon: string;
  action: string;
  page: string;
  fragment?: string;
};

export default function DashboardAttention({ data, date, preview, go }: {
  data: Dataset;
  date: string;
  preview: boolean;
  go: (page: string, fragment?: string) => void;
}) {
  const { dict, locale } = useLanguage();
  const receiptQueues = [
    { status: "review_pending", title: locale === "am" ? "መታየት ያለባቸው የባንክ ደረሰኞች" : "Bank receipts to review", action: dict.common.viewAll },
    { status: "verified_unapplied", title: locale === "am" ? "ያልተያያዙ የተረጋገጡ ክፍያዎች" : "Confirmed payments to reconcile", action: dict.common.viewAll },
  ] as const;
  const [receipts, setReceipts] = useState<number[] | null>(null);
  const [receiptError, setReceiptError] = useState(false);

  useEffect(() => {
    if (preview) return;
    let active = true;
    Promise.all(receiptQueues.map(async ({ status }) => {
      const { data } = await portalClient.get<{ total: number }>("/daycare-payments/requests", {
        params: { status, limit: 1 },
      });
      if (!Number.isSafeInteger(data.total) || data.total < 0) throw new Error("Receipt count unavailable");
      return data.total;
    })).then(counts => {
      if (active) setReceipts(counts);
    }).catch(() => {
      if (active) setReceiptError(true);
    });
    return () => { active = false; };
  }, [preview]);

  const decisions = (data.guardianRequests || []).filter(r =>
    r.reviewed_at && Date.parse(r.reviewed_at) >= Date.now() - 7 * 86400000);
  const items: AttentionItem[] = [
    ...(["approved", "rejected", "revoked"] as const).map(status => ({
      title: (locale === "am" ? "የመውሰድ ፈቃድ · " : "Pickup requests · ") +
        (locale === "am" ? { approved: "ተፈቅዷል", rejected: "ውድቅ ሆኗል", revoked: "ተሰርዟል" }[status] : status),
      count: decisions.filter(r => r.status === status).length,
      icon: "shield", action: dict.common.viewDetails, page: "biometric",
    })),
    { title: dict.portal.pendingPickupApprovals, count: (data.guardianRequests || []).filter(request => request.status === "pending").length, icon: "shield", action: dict.common.viewDetails, page: "children" },
    { title: dict.portal.healthUpdatesToSend, count: data.health.filter(record => !record.parent_notified).length, icon: "heart", action: dict.portal.nav.health, page: "health" },
    ...receiptQueues.map(({ status, title, action }, index) => ({
      title, action, count: receipts?.[index] ?? 0, icon: "file", page: "bank-receipts", fragment: status,
    })),
    { title: dict.portal.nav.reports, count: metrics(data, date).missing, icon: "file", action: dict.portal.nav.reports, page: "reports" },
  ];
  if (data.daycare?.features?.shop) {
    const activeOrdersCount = (data.orders || []).filter(o => ["placed", "confirmed", "ready_for_pickup"].includes(String(o.order_status || ""))).length;
    if (activeOrdersCount > 0) {
      items.push({ title: locale === "am" ? "ለማዘጋጀት ወይም ለመሰጠት ዝግጁ የሆኑ ትዕዛዞች" : "Paid & active shop orders", count: activeOrdersCount, icon: "store", action: dict.portal.navItems.orders, page: "orders" });
    }
    items.push({ title: dict.portal.nav.store, count: data.products.filter(product => product.stock_qty <= 5).length, icon: "store", action: dict.portal.nav.store, page: "store" });
  }
  const pending = items.filter(item => item.count > 0);
  const checkingReceipts = !preview && !receiptError && receipts === null;

  return (
    <Card className="p-dashboard-attention">
      <div className="p-card-head">
        <div>
          <h2>{dict.portal.needsAttentionTitle}</h2>
        </div>
        <span className="p-icon-tile"><Icon name="bell" /></span>
      </div>
      {pending.length > 0 && (
        <ul className="p-attention-grid">
          {pending.map(item => (
            <li key={item.title}>
              <div className="p-attention-title">
                <Icon name={item.icon} size={18} />
                <h3>{item.title}</h3>
                <strong>{item.count}</strong>
              </div>
              <Button variant="secondary" onClick={() => go(item.page, item.fragment)}>
                {item.action} <Icon name="arrow" size={16} />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {checkingReceipts && <p role="status">{locale === "am" ? "ግምገማ የሚያስፈልጋቸውን የባንክ ደረሰኞች በመፈተሽ ላይ…" : "Checking for bank receipts that need review…"}</p>}
      {receiptError && <div className="p-attention-fallback">
        <p role="status">{locale === "am" ? "የባንክ ደረሰኝ ቆጠራዎች አይገኙም።" : "Bank receipt counts are unavailable."}</p>
        <Button variant="secondary" onClick={() => go("bank-receipts")}>{locale === "am" ? "የባንክ ደረሰኞችን ክፈት" : "Open bank receipts"}</Button>
      </div>}
      {!pending.length && !checkingReceipts && !receiptError && <p>{locale === "am" ? "በዚህ እይታ ትኩረት የሚፈልግ ነገር የለም።" : "No items need attention for this view."}</p>}
    </Card>
  );
}

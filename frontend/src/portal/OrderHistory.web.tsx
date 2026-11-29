import React, { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { translateStatus } from "../i18n";
import { apiError, portalClient } from "./api";
import { Row, localDay, money } from "./model";
import { Badge, Button, Card, Table } from "./ui.web";

/** Existing receipts remain readable after Plus ends, including older orders. */
export default function OrderHistory({ daycareId, refreshKey, query }: {
  daycareId?: number; refreshKey: unknown; query: string;
}) {
  const { locale, dict } = useLanguage();
  const isAm = locale === "am";
  const [orders, setOrders] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setOrders([]);
    portalClient.get('/store/orders').then(({ data }) => {
      if (active) setOrders(data.data);
    }).catch(e => {
      if (active) setError(apiError(e));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [daycareId, refreshKey, attempt]);

  return <Card title={isAm ? "የትዕዛዝ ታሪክ" : "Order history"}>
    {error ? <div role="alert" className="p-error">
      <p>{error}</p>
      <Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>{dict.common.retry}</Button>
    </div> : loading ? <p role="status">{isAm ? "የትዕዛዝ ታሪክን በመጫን ላይ…" : "Loading order history…"}</p> : <Table
      rows={orders.filter(order => JSON.stringify(order).toLowerCase().includes(query.trim().toLowerCase()))}
      columns={[
        { key: 'id', title: isAm ? 'ትዕዛዝ' : 'Order', render: row => `#ANK-${row.id}` },
        { key: 'created_at', title: isAm ? 'ቀን' : 'Date', render: row => localDay(row.created_at) },
        { key: 'parent_name', title: isAm ? 'ወላጅ' : 'Parent' },
        { key: 'total', title: dict.store.total, render: row => money(row.total) },
        { key: 'order_status', title: isAm ? 'ሁኔታ' : 'Fulfillment', render: row => <Badge value={translateStatus(row.order_status, dict)} /> },
        { key: 'payment_status', title: isAm ? 'ክፍያ' : 'Payment', render: row => <Badge value={translateStatus(row.payment_status, dict)} /> },
        { key: 'payment_reference', title: isAm ? 'ደረሰኝ' : 'Receipt', render: row => row.payment_reference || '—' },
        { key: 'refund', title: isAm ? 'የጥሬ ገንዘብ ተመላሽ' : 'Cash return', render: row => row.refund ? `${money(row.refund.amount)} · ${row.refund.refund_reference}` : '—' },
      ]}
    />}
  </Card>;
}

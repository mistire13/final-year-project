import { useChild } from "../../context/ChildContext";
import { usePackageFeatures } from '../../context/PackageFeaturesContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatLocalizedDate, translateApiError, translateStatus } from '../../i18n';
import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, ActivityIndicator, TextInput } from "react-native";
import { LockKey } from "phosphor-react-native/src/icons/LockKey";
import { Eye } from "phosphor-react-native/src/icons/Eye";
import { EyeSlash } from "phosphor-react-native/src/icons/EyeSlash";
import { Package } from "phosphor-react-native/src/icons/Package";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import {
  Page,
  Text,
  Card,
  Badge,
  Field,
  Button,
  Notice,
  MenuRow,
  IconButton,
  s,
} from "../../components/design/System";
import { validatePasswordChange } from "../../utils/password";
import { useAuth } from "../../context/AuthContext";
import { useRealtime } from "../../hooks/useRealtime";
import { apiClient } from "../../api/client";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { getMyOrders, OrderRecord } from "../../api/parentApi";
import { formatMoney } from "../store/catalog";
import { ProductThumbnail } from "../store/ProductThumbnail";
import { paymentProvenanceLabel } from '../../types/daycarePayments';

export function OrdersScreen({ navigation }: any) {
  const { features } = usePackageFeatures();
  const { dict, locale } = useLanguage();
  const {
    data: orders,
    loading,
    refreshing,
    loaded,
    error,
    refresh: loadOrders,
  } = useRemoteResource<OrderRecord[]>("orders", getMyOrders, []);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const skipInitialFocus = useRef(true);
  useEffect(() => {
    const remove = navigation.addListener?.("focus", () => {
      if (skipInitialFocus.current) {
        skipInitialFocus.current = false;
        return;
      }
      void loadOrders();
    });
    return () => remove?.();
  }, [navigation, loadOrders]);
  useRealtime((event) => {
    if (event.type === "ready" || (event.type === "resource.changed" && event.resource === "orders")) {
      void loadOrders();
    }
  });
  const paymentDisplayLabel = (order: OrderRecord) => {
    if (order.payment_status === "paid") return translateStatus("paid", dict);
    if (order.receipt_request_status === "review_pending") {
      return locale === "am" ? "ደረሰኝ በግምገማ ላይ" : "Verification pending";
    }
    if (order.receipt_request_status === "verified_unapplied") {
      return locale === "am" ? "ክፍያ ተረጋግጧል · ማስታረቅ" : "Transfer confirmed · reconciling";
    }
    if (order.receipt_request_status === "rejected") {
      return locale === "am" ? "ደረሰኝ ውድቅ ተደርጓል" : "Receipt rejected";
    }
    if (order.receipt_request_status === "expired") {
      return locale === "am" ? "የክፍያ ጊዜው አብቅቷል" : "Payment session expired";
    }
    if (order.receipt_request_status === "awaiting_proof") {
      return locale === "am" ? "ደረሰኝ በመጠባበቅ ላይ" : "Awaiting receipt";
    }
    return translateStatus(order.payment_status, dict);
  };

  const getStatusTone = (
    status: string,
  ): "green" | "gold" | "neutral" | "red" => {
    switch (status) {
      case "collected":
        return "green";
      case "ready_for_pickup":
      case "confirmed":
        return "green";
      case "cancelled":
        return "red";
      case "placed":
      default:
        return "gold";
    }
  };

  const formatStatus = (status: string) => {
    return translateStatus(status, dict);
  };

  return (
    <Page title={dict.store.myOrdersTitle} back tabs activeTab="Profile" refreshing={refreshing} onRefresh={loadOrders}>
      {error ? (
        <>
          <Notice tone="error">{error}</Notice>
          <Button title={dict.common.retry} onPress={loadOrders} />
        </>
      ) : null}
      {error && !loaded ? null : loading ? (
        <View style={{ paddingVertical: 40, alignItems: "center" }}>
          <ActivityIndicator size="small" color="#061224" />
          <Text size={13} color="#8A919B" style={{ marginTop: 12 }}>
            {dict.common.loading}
          </Text>
        </View>
      ) : orders.length > 0 ? (
        orders.map((o) => (
          <Card
            key={o.id}
            onPress={() => setSelectedOrder(o)}
            style={{ marginBottom: 14, padding: 18, cursor: "pointer" }}
          >
            <View style={[s.row, { alignItems: "flex-start" }]}>
              <ProductThumbnail
                uri={o.items?.[0]?.product_image_url}
                iconSize={22}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  marginRight: 12,
                }}
              />
              <View style={{ flex: 1 }}>
                <View style={[s.between, { flexWrap: "wrap", gap: 4 }]}>
                  <Text size={16} weight="semibold">
                    {locale === "am" ? `ትዕዛዝ #${o.id}` : `Order #${o.id}`}
                  </Text>
                  <Badge
                    title={formatStatus(o.order_status)}
                    tone={getStatusTone(o.order_status)}
                  />
                </View>
                <Text size={12} color="#818A96" style={{ marginTop: 4 }}>
                  {formatLocalizedDate(o.created_at, locale, { includeYear: true })}
                </Text>
                {o.items && o.items.length > 0 ? (
                  <Text size={13} color="#4D5663" style={{ marginTop: 6 }}>
                    {o.items
                      .map((i) => `${i.product_name} (×${i.quantity})`)
                      .join(", ")}
                  </Text>
                ) : null}
                <View
                  style={[
                    s.between,
                    {
                      marginTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: "#EDEAE4",
                      paddingTop: 8,
                    },
                  ]}
                >
                  <Text size={12} color={o.payment_status === "paid" ? "#1E7E34" : "#8A919B"} weight={o.payment_status === "paid" ? "semibold" : "regular"}>
                    {locale === "am"
                      ? `ክፍያ፦ ${paymentDisplayLabel(o)}${o.payment_method === 'demo' ? ' · የሙከራ' : o.payment_method === 'no_charge' ? ' · ነጻ' : ''}`
                      : `Payment: ${paymentDisplayLabel(o).toUpperCase()}${o.payment_method === 'demo' ? ' · DEMO' : o.payment_method === 'no_charge' ? ' · NO CHARGE' : ''}`}
                  </Text>
                  <Text size={15} weight="bold" color="#10263D">
                    {formatMoney(Number(o.total))}
                  </Text>
                </View>
                <Text
                  size={11}
                  color="#008794"
                  weight="semibold"
                  style={{ marginTop: 6 }}
                >
                  {locale === "am" ? "ደረሰኝ እና የመውሰጃ ዝርዝር ለማየት ይንኩ →" : "Tap to view receipt & collection details →"}
                </Text>
              </View>
            </View>
          </Card>
        ))
      ) : (
        <Card style={{ padding: 24, alignItems: "center" }}>
          <Package size={48} color="#A2A7B0" />
          <Text size={19} weight="semibold" style={{ marginTop: 14 }}>
            {locale === "am" ? "እስካሁን ምንም ትዕዛዝ አልተሰጠም" : "No orders placed yet"}
          </Text>
          <Text
            color="#7E8793"
            style={{ textAlign: "center", marginTop: 8, marginBottom: 20 }}
          >
            {features.shop
              ? (locale === "am" ? "በዴይኬሩ ሱቅ ውስጥ ያሉ ዩኒፎርሞችን፣ መጽሐፍትን፣ ዳይፐሮችን እና ቁሳቁሶችን ይመልከቱ።" : "Browse uniforms, books, diapers, and supplies available in the daycare store.")
              : (locale === "am" ? "የቀድሞ የአንቀልባ ትዕዛዞችዎ እና ደረሰኞችዎ እዚህ ይታያሉ።" : "Your existing daycare orders and receipts will appear here.")}
          </Text>
          {features.shop && <Button
            title={locale === "am" ? "ሱቁን ይጎብኙ" : "Visit Store"}
            onPress={() => navigation.navigate("DaycareStore")}
          />}
        </Card>
      )}

      {/* Selected Order Detailed Receipt Modal */}
      {selectedOrder && (
        <Card
          tint="#FFFFFF"
          style={{
            marginTop: 16,
            marginBottom: 24,
            padding: 20,
            borderRadius: 20,
            borderWidth: 1.5,
            borderColor: "#061224",
          }}
        >
          <View style={s.between}>
            <View>
              <Text size={11} color="#7E8793" style={{ letterSpacing: 0.5 }}>
                {locale === "am" ? "የዴይኬር ትዕዛዝ ደረሰኝ" : "DAYCARE ORDER RECEIPT"}
              </Text>
              <Text size={20} weight="bold" color="#061224">
                #ANK-{selectedOrder.id}
              </Text>
            </View>
            <Badge
              title={formatStatus(selectedOrder.order_status)}
              tone={getStatusTone(selectedOrder.order_status)}
            />
          </View>

          <View
            style={{
              marginVertical: 12,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: "#EFECE6",
              paddingVertical: 10,
            }}
          >
            <Text
              size={13}
              weight="semibold"
              color="#10263D"
              style={{ marginBottom: 6 }}
            >
              {locale === "am" ? "የታዘዙ እቃዎች፦" : "Itemized Items:"}
            </Text>
            {(selectedOrder.items || []).map((item, idx) => (
              <View key={idx} style={[s.between, { paddingVertical: 6, gap: 10 }]}>
                <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
                  <ProductThumbnail
                    uri={item.product_image_url}
                    iconSize={16}
                    style={{ width: 32, height: 32, borderRadius: 8, marginRight: 10 }}
                  />
                  <Text size={13} color="#454D57" style={{ flex: 1 }}>
                    {item.product_name} × {item.quantity}
                  </Text>
                </View>
                <Text size={13} weight="medium" color="#10263D">
                  {formatMoney(Number(item.unit_price) * item.quantity)}
                </Text>
              </View>
            ))}
            <View
              style={[
                s.between,
                {
                  marginTop: 8,
                  paddingTop: 6,
                  borderTopWidth: 1,
                  borderColor: "#EFECE6",
                },
              ]}
            >
              <Text size={14} weight="bold">
                {dict.store.total}
              </Text>
              <Text size={16} weight="bold" color="#10263D">
                {formatMoney(Number(selectedOrder.total))}
              </Text>
            </View>
          </View>

          {selectedOrder.note ? (
            <Notice>{locale === "am" ? `የትዕዛዝ ማስታወሻ፦ ${selectedOrder.note}` : `Order note: ${selectedOrder.note}`}</Notice>
          ) : null}
          {selectedOrder.payment_method === 'demo' && <Notice>{locale === "am" ? `የሙከራ ክፍያ · ምንም ገንዘብ አልተላለፈም። መለያ፦ ${selectedOrder.payment_reference}` : `SIMULATED PAYMENT · No money transferred. Reference: ${selectedOrder.payment_reference}`}</Notice>}
          {selectedOrder.payment_method === 'no_charge' && <Notice>{locale === "am" ? "ለዚህ ባዶ ድምር ትዕዛዝ ምንም ክፍያ አያስፈልግም።" : "No payment required for this zero-total order."}</Notice>}
          {selectedOrder.payment_status === 'paid' && selectedOrder.payment_method !== 'demo' && selectedOrder.payment_method !== 'no_charge' && <Notice>{paymentProvenanceLabel(selectedOrder.verification_source, locale)}. {locale === "am" ? "ዋናው ደረሰኝ፦" : "Original receipt:"} {selectedOrder.payment_reference || (locale === "am" ? "ከዴይኬሩ ይገኛል" : "Available from daycare")}</Notice>}
          {selectedOrder.refund && <Card><Text weight="bold">{locale === "am" ? "በዴይኬርዎ የተመዘገበ የገንዘብ ተመላሽ" : "Cash return recorded by your daycare"}</Text><Text>{formatMoney(Number(selectedOrder.refund.amount))} · {new Date(selectedOrder.refund.refunded_at).toLocaleString(locale === "am" ? "am-ET" : "en-GB", { timeZone: 'Africa/Addis_Ababa' })} ({locale === "am" ? "አዲስ አበባ" : "Addis Ababa"})</Text><Text>{locale === "am" ? `የተመላሽ ደረሰኝ፦ ${selectedOrder.refund.refund_reference}` : `Return receipt: ${selectedOrder.refund.refund_reference}`}</Text><Text>{locale === "am" ? `ዋናው ደረሰኝ፦ ${selectedOrder.refund.original_payment_reference}` : `Original receipt: ${selectedOrder.refund.original_payment_reference}`}</Text><Text>{selectedOrder.refund.reason}</Text><Text>{locale === "am" ? "ይህ ከአንቀልባ ውጭ የተመለሰ ጥሬ ገንዘብን ይመዘግባል። መተግበሪያው ገንዘብ አላስተላለፈም።" : "This records cash returned outside Ankelba. The app did not transfer money."}</Text></Card>}
          <View style={{ marginBottom: 14 }}>
            <Text size={12} color="#6B7280" style={{ lineHeight: 17 }}>
              {locale === "am"
                ? (selectedOrder.order_status === 'cancelled'
                  ? 'ይህ ትዕዛዝ ተሰርዟል።'
                  : selectedOrder.order_status === 'collected'
                    ? 'በዴይኬሩ መውሰድዎ ተመዝግቧል።'
                    : selectedOrder.order_status === 'ready_for_pickup'
                      ? `ትዕዛዝ #ANK-${selectedOrder.id}ን ከዴይኬሩ ቢሮ መውሰድ ይችላሉ።`
                      : 'ዴይኬርዎ እስኪያዘጋጀው በመጠባበቅ ላይ ነው።')
                : (selectedOrder.order_status === 'cancelled' ? 'This order was cancelled. No collection is due.' : selectedOrder.order_status === 'collected' ? 'Collection recorded by your daycare.' : selectedOrder.order_status === 'ready_for_pickup' ? `Present Order #ANK-${selectedOrder.id} at the daycare office during collection hours.` : 'Awaiting daycare preparation. Check the order status before visiting to collect.')}
            </Text>
            <Text
              size={12}
              color={
                selectedOrder.payment_status === "paid" ? "#1E7E34" : "#B26B00"
              }
              weight="medium"
              style={{ marginTop: 4 }}
            >
              {dict.checkout.paymentStatusLabel} {paymentDisplayLabel(selectedOrder)}
            </Text>
          </View>

          {selectedOrder.payment_status !== "paid" && selectedOrder.order_status !== 'cancelled' && (
            <Button
              title={selectedOrder.receipt_request_status === "review_pending" || selectedOrder.receipt_request_status === "verified_unapplied"
                ? (locale === "am" ? "የክፍያ ሁኔታን ይመልከቱ" : "Check Payment Verification")
                : (locale === "am" ? "በመስመር ላይ ክፈል / ደረሰኝ አረጋግጥ" : "Pay / Verify Receipt Online")}
              variant="outline"
              onPress={() => {
                const target = selectedOrder;
                setSelectedOrder(null);
                navigation.navigate("PaymentVerification", {
                  orderId: target.id,
                  orderRef: `#ANK-${target.id}`,
                  totalAmount: Number(target.total),
                });
              }}
              style={{ marginBottom: 8 }}
            />
          )}

          <Button
            title={dict.common.close}
            variant="secondary"
            onPress={() => setSelectedOrder(null)}
          />
        </Card>
      )}
    </Page>
  );
}

export function NotificationsScreen({ navigation }: any) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { childrenList, setSelectedChild } = useChild();
  const [inbox, setInbox] = useState<any>(null);
  const [read, setRead] = useState<number[]>([]);
  const [readAnnouncements, setReadAnnouncements] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const lastFetchAt = useRef(0);
  const hasLoaded = useRef(false);
  const load = useCallback(async (forceOrEvent: boolean | unknown = true) => {
    const force = forceOrEvent !== false;
    const now = Date.now();
    if (!force && hasLoaded.current && now - lastFetchAt.current < 1500) return;
    lastFetchAt.current = now;
    setError("");
    try {
      const [data, prefs] = await Promise.all([
        apiClient.get("/notifications"),
        apiClient.get("/notifications/preferences"),
      ]);
      hasLoaded.current = true;
      setInbox(data.data);
      setRead(prefs.data.read_alert_ids || []);
      setReadAnnouncements(prefs.data.read_announcement_ids || []);
    } catch (err) {
      setError(translateApiError(err, dict));
    }
  }, [dict]);
  useEffect(() => {
    void load(true);
    const unsubscribe = navigation.addListener("focus", () => { void load(false); });
    return unsubscribe;
  }, [load, navigation]);
  useRealtime(event => {
    if ((event.type === 'ready' && event.reconnected) || event.type === 'message.changed' || event.type === 'message.read' || event.type === 'pickup.recorded' ||
      (event.type === 'resource.changed' && ['children', 'guardians', 'announcements', 'health', 'alerts', 'attendance', 'billing', 'finances'].includes(event.resource))) void load(true);
  });
  return (
    <Page title={dict.profile.notifications} back refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load().finally(() => setRefreshing(false)); }}>
      {error ? (
        <>
          <Notice>{error}</Notice>
          <Button title={dict.common.retry} onPress={load} />
        </>
      ) : !inbox ? (
        <ActivityIndicator />
      ) : (
        <>
          {inbox.pickup_requests?.map((request: any) => {
            const child = childrenList.find(c => c.id === request.child_id);
            return (
              <Card key={`request-${request.id}`}>
                <Text weight="semibold">{request.child_name} · {request.name}</Text>
                <Text>{request.status === "pending"
                  ? (isAm ? "የመውሰድ ፈቃድዎን ይጠብቃል" : "Your pickup approval is needed")
                  : (isAm ? "የመውሰድ ፈቃድ ተሰርዟል" : "Pickup permission revoked")}</Text>
                <Button title={dict.biometric.verifyPickupTitle} disabled={!child} onPress={() => {
                  if (!child) return;
                  setSelectedChild(child);
                  navigation.push("PickupVerification", { guardianKey: `pickup:${request.id}` });
                }} />
              </Card>
            );
          })}
          {inbox.billing?.recent && inbox.billing.recent.length > 0 && (
            <>
              <Text size={18} weight="bold" style={{ marginBottom: 4 }}>
                {isAm ? "የወርሃዊ ክፍያ እና የደረሰኝ ማሳሰቢያዎች" : "Care Fees & Due Payments"}
              </Text>
              {inbox.billing.recent.map((bill: any) => (
                <Card
                  key={`bill-${bill.id}`}
                  style={{ marginTop: 12, borderColor: bill.is_due_today || bill.is_overdue ? "#F59E0B" : "#CBD5E1", borderWidth: 1 }}
                  onPress={() => navigation.navigate("ChildCareFees")}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <Text weight="bold" size={15} style={{ flex: 1, color: "#10263D" }}>
                      {bill.title}
                    </Text>
                    <View style={{ backgroundColor: bill.is_overdue ? "#B91C1C" : bill.is_due_today ? "#D97706" : "#0F766E", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                      <Text size={10} color="#fff" weight="bold">
                        {bill.is_overdue ? (isAm ? "ጊዜው ያለፈ" : "OVERDUE") : bill.is_due_today ? (isAm ? "ዛሬ የሚከፈል" : "DUE TODAY") : (isAm ? "አዲስ ደረሰኝ" : "INVOICE")}
                      </Text>
                    </View>
                  </View>
                  <Text size={13} color="#4B5563" style={{ marginVertical: 4 }}>
                    {bill.child_name} · {Number(bill.balance_remaining).toLocaleString()} ETB · {dict.finances.dueDate}: {String(bill.due_date || "").slice(0, 10)}
                  </Text>
                  <Button
                    title={isAm ? "አሁን ይክፈሉ / ደረሰኝ ያስገቡ" : "View & Pay Bill"}
                    variant="outline"
                    style={{ marginTop: 8 }}
                    onPress={() => navigation.navigate("ChildCareFees")}
                  />
                </Card>
              ))}
              <View style={{ height: 20 }} />
            </>
          )}

          {inbox.pickups?.recent && inbox.pickups.recent.length > 0 && (
            <>
              <Text size={18} weight="bold" style={{ marginBottom: 4 }}>
                {isAm ? "የልጅ መወሰድ ማሳወቂያዎች" : "Pickup Notifications"}
              </Text>
              {inbox.pickups.recent.map((item: any) => (
                <Card
                  key={`pickup-${item.id}`}
                  style={{ marginTop: 12, borderColor: "#C5E8D5", borderWidth: 1 }}
                  onPress={() => navigation.navigate("AttendanceHistory", { childId: item.child_id })}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text weight="bold" size={15} style={{ flex: 1, color: "#10263D" }}>
                      {isAm ? `${item.child_name} በሰላም ተወስዷል` : `${item.child_name} checked out`}
                    </Text>
                    <View style={{ backgroundColor: "#15803D", paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 8, marginLeft: 6 }}>
                      <Text size={9} color="#fff" weight="bold">{isAm ? "መወሰድ" : "PICKUP"}</Text>
                    </View>
                  </View>
                  <Text size={13} color="#4B5563" style={{ marginVertical: 6 }}>
                    {item.picked_up_by_name
                      ? (isAm ? `የወሰደው፦ ${item.picked_up_by_name} (${item.pickup_relationship || ""})` : `Picked up by ${item.picked_up_by_name} (${item.pickup_relationship || "Authorized Guardian"})`)
                      : (isAm ? "የልጁ መወሰድ በዴይኬር ተረጋግጧል።" : "Pickup verified at the daycare front desk.")}
                  </Text>
                  <Text size={11} color="#6B7280">
                    {formatLocalizedDate(item.event_time, locale, { includeYear: true })} · {new Date(item.event_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </Text>
                  <Button
                    title={dict.messages.read}
                    variant="outline"
                    style={{ marginTop: 10 }}
                    onPress={async () => {
                      try {
                        await apiClient.patch("/notifications/preferences", { read_pickup_id: item.id });
                        void load();
                      } catch {
                        setError(dict.errors.serverError);
                      }
                    }}
                  />
                </Card>
              ))}
              <View style={{ height: 20 }} />
            </>
          )}

          <Text size={18} weight="bold">
            {dict.messages.announcementsTab}
          </Text>
          {inbox.announcements?.recent && inbox.announcements.recent.length ? (
            inbox.announcements.recent
              .filter((item: any) => !readAnnouncements.includes(item.id))
              .map((item: any) => (
                <Card
                  key={item.id}
                  style={{ marginTop: 12, borderColor: "#F6E4AC", borderWidth: 1 }}
                  onPress={() => navigation.navigate("AnnouncementDetail", { announcementId: item.id })}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text weight="bold" size={15} style={{ flex: 1, color: "#10263D" }}>{item.title}</Text>
                    <View style={{ backgroundColor: "#BD4264", paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 8, marginLeft: 6 }}>
                      <Text size={9} color="#fff" weight="bold">{isAm ? "አዲስ" : "NEW"}</Text>
                    </View>
                  </View>
                  <Text size={13} color="#4B5563" numberOfLines={2} style={{ marginVertical: 6 }}>
                    {item.body}
                  </Text>
                  <Text size={11} color="#6B7280">
                    {item.author_name || dict.portal.brandSubtitle} · {formatLocalizedDate(item.created_at, locale, { includeYear: true })}
                  </Text>
                  <Button
                    title={dict.messages.read}
                    variant="outline"
                    style={{ marginTop: 10 }}
                    onPress={async () => {
                      try {
                        const response = await apiClient.patch(
                          "/notifications/preferences",
                          { read_announcement_id: item.id },
                        );
                        setReadAnnouncements(response.data.read_announcement_ids || []);
                        void load();
                      } catch {
                        setError(dict.errors.serverError);
                      }
                    }}
                  />
                </Card>
              ))
          ) : (
            <Notice>{dict.messages.noAnnouncements}</Notice>
          )}

          <Text size={18} weight="bold" style={{ marginTop: 24 }}>
            {dict.portal.unreadParentChats}
          </Text>
          {inbox.unread_messages.recent.length ? (
            inbox.unread_messages.recent.map((item: any) => (
              <Card
                key={item.id}
                onPress={() =>
                  navigation.navigate("CaregiverChat", {
                    recipientId: item.sender_id,
                    recipientName: item.sender_name,
                  })
                }
                style={{ marginTop: 12 }}
              >
                <Text weight="bold">{item.sender_name}</Text>
                <Text>{item.body}</Text>
              </Card>
            ))
          ) : (
            <Notice>{dict.messages.noChats}</Notice>
          )}
          <Text size={18} weight="bold" style={{ marginTop: 24 }}>
            {isAm ? "የዴይኬር ማሳሰቢያዎች" : "Daycare alerts"}
          </Text>
          {inbox.alerts.recent
            .filter((item: any) => !read.includes(item.id))
            .map((item: any) => (
              <Card key={item.id} style={{ marginTop: 12 }}>
                <Text weight="bold">{item.title}</Text>
                <Text size={12}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
                <Button
                  title={dict.messages.read}
                  variant="outline"
                  onPress={async () => {
                    try {
                      const response = await apiClient.patch(
                        "/notifications/preferences",
                        { read_alert_id: item.id },
                      );
                      setRead(response.data.read_alert_ids);
                    } catch {
                      setError(dict.errors.serverError);
                    }
                  }}
                />
              </Card>
            ))}
          {!inbox.alerts.recent.some(
            (item: any) => !read.includes(item.id),
          ) && <Notice>{dict.common.noData}</Notice>}
          <Card style={{ marginTop: 20 }}>
            <MenuRow
              title={dict.tabs.Reports}
              icon={CalendarBlank}
              onPress={() =>
                navigation.navigate("MainTabs", { screen: "Reports" })
              }
            />
            <MenuRow
              title={dict.messages.announcementsTab}
              icon={ChatCircle}
              onPress={() =>
                navigation.navigate("MainTabs", {
                  screen: "Messages",
                  params: { tab: "Announcements" },
                })
              }
            />
            {inbox.unpaid_orders.count > 0 && (
              <MenuRow
                title={`${inbox.unpaid_orders.count} · ${dict.common.status.unpaid}`}
                icon={Package}
                onPress={() => navigation.navigate("Orders")}
              />
            )}
          </Card>
        </>
      )}
    </Page>
  );
}

import { EmailVerificationCard } from '../../components/EmailVerificationCard';

export function SecurityScreen() {
  const { token, logout } = useAuth();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const nextPassword = useRef<React.ElementRef<typeof TextInput>>(null);
  const confirmPassword = useRef<React.ElementRef<typeof TextInput>>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!token) {
      setError(dict.errors.unauthorized);
      return;
    }
    const validationError = validatePasswordChange(current, password, confirm, locale);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiClient.patch("/auth/change-password", {
        current_password: current,
        new_password: password,
      });
      setCurrent("");
      setPassword("");
      setConfirm("");
      await logout(
        isAm
          ? "የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል። ለደህንነት ሲባል በአዲሱ የይለፍ ቃልዎ እንደገና ይግቡ።"
          : "Password changed successfully. Please sign in with your new password.",
      );
    } catch (err) {
      setError(translateApiError(err, dict));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title={dict.profile.security} keyboardAware back>
      <EmailVerificationCard />
      <Card style={{ marginTop: 16 }}>
        <Text size={13} color="#767F8C" style={{ marginBottom: 14 }}>
          {isAm
            ? "አዲሱ የይለፍ ቃል ቢያንስ 8 ፊደላት ሊኖሩት ይገባል። ከተቀየረ በኋላ በአዲሱ የይለፍ ቃልዎ እንደገና ይግቡ።"
            : "Choose at least 8 characters. After changing your password, you will sign in again with the new password."}
        </Text>

        <Text weight="semibold" size={14} style={{ marginBottom: 8 }}>
          {dict.profile.currentPassword}
        </Text>
        <View style={[s.inputWrap, { marginBottom: 14 }]}>
          <LockKey size={20} color="#737984" />
          <TextInput
            accessibilityLabel={dict.profile.currentPassword}
            placeholder={dict.profile.currentPassword}
            placeholderTextColor="#9295A1"
            style={s.input}
            value={current}
            onChangeText={(v) => {
              setCurrent(v);
              setError("");
            }}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => nextPassword.current?.focus()}
            secureTextEntry={!showCurrent}
            autoComplete="current-password"
          />
          <IconButton
            icon={showCurrent ? Eye : EyeSlash}
            label={showCurrent ? (isAm ? "ደብቅ" : "Hide password") : (isAm ? "አሳይ" : "Show password")}
            onPress={() => setShowCurrent((v) => !v)}
          />
        </View>

        <Text weight="semibold" size={14} style={{ marginBottom: 8 }}>
          {dict.auth.newPasswordLabel}
        </Text>
        <View style={[s.inputWrap, { marginBottom: 14 }]}>
          <LockKey size={20} color="#737984" />
          <TextInput
            accessibilityLabel={dict.auth.newPasswordLabel}
            placeholder={dict.auth.newPasswordLabel}
            placeholderTextColor="#9295A1"
            style={s.input}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              setError("");
            }}
            ref={nextPassword}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => confirmPassword.current?.focus()}
            secureTextEntry={!showNew}
            autoComplete="new-password"
          />
          <IconButton
            icon={showNew ? Eye : EyeSlash}
            label={showNew ? (isAm ? "ደብቅ" : "Hide password") : (isAm ? "አሳይ" : "Show password")}
            onPress={() => setShowNew((v) => !v)}
          />
        </View>

        <Text weight="semibold" size={14} style={{ marginBottom: 8 }}>
          {dict.auth.confirmPasswordLabel}
        </Text>
        <View style={[s.inputWrap, { marginBottom: 4 }]}>
          <LockKey size={20} color="#737984" />
          <TextInput
            accessibilityLabel={dict.auth.confirmPasswordLabel}
            placeholder={dict.auth.confirmPasswordLabel}
            placeholderTextColor="#9295A1"
            style={s.input}
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              setError("");
            }}
            ref={confirmPassword}
            returnKeyType="done"
            secureTextEntry={!showConfirm}
            autoComplete="new-password"
            onSubmitEditing={save}
          />
          <IconButton
            icon={showConfirm ? Eye : EyeSlash}
            label={showConfirm ? (isAm ? "ደብቅ" : "Hide password") : (isAm ? "አሳይ" : "Show password")}
            onPress={() => setShowConfirm((v) => !v)}
          />
        </View>
      </Card>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button
        title={busy ? dict.common.saving : dict.profile.changePassword}
        loading={busy}
        onPress={save}
        style={{ marginTop: 24 }}
      />
    </Page>
  );
}

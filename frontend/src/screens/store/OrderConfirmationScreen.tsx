import React from "react";
import { View } from "react-native";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { ShoppingBag } from "phosphor-react-native/src/icons/ShoppingBag";
import {
  Page,
  Text,
  Card,
  Avatar,
  Badge,
  Button,
  Notice,
  s,
} from "../../components/design/System";
import { useDesign } from "../../context/DesignContext";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { translateStatus } from "../../i18n";
import { formatMoney } from "./catalog";

export function OrderConfirmationScreen({ navigation, route }: any) {
  const { order } = useDesign();
  const { selectedChild } = useChild();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";

  const normalizedContextRef = order?.reference
    ? (order.reference.startsWith("#") ? order.reference : `#${order.reference}`)
    : "";
  const orderRef = route.params?.orderRef || normalizedContextRef || "#ANK-LATEST";
  const orderIdFromRef = (value: string) => value.replace(/^#(?:ORD|ANK)-/i, "");
  const matchesContextOrder = Boolean(
    order?.items?.length &&
    normalizedContextRef &&
    orderIdFromRef(normalizedContextRef) === orderIdFromRef(orderRef)
  );
  const totalAmount = route.params?.totalAmount || (matchesContextOrder ? order?.total : 0) || 0;
  const childName = selectedChild?.full_name || (isAm ? "ልጅ" : "Child");
  const groupName = selectedChild?.group_name || (isAm ? "ቀዳማይ ትምህርት" : "Early Learning");

  return (
    <Page tabs activeTab="Shop">
      <View style={{ alignItems: "center", paddingVertical: 24 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: "#E6F4EA",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CheckCircle size={36} color="#1E7E34" weight="fill" />
        </View>
        <Text
          size={26}
          weight="bold"
          style={{ textAlign: "center", marginTop: 18 }}
        >
          {route.params?.reviewPending
            ? (isAm ? "ትዕዛዙ ተመዝግቧል · የክፍያ ግምገማ" : "Order Placed · Review Pending")
            : dict.store.orderConfirmedTitle}
        </Text>
        <Text
          size={14}
          color="#7C8490"
          style={{ textAlign: "center", marginTop: 8 }}
        >
          {route.params?.reviewPending
            ? (isAm ? "የክፍያ ደረሰኝዎ በዴይኬር አስተዳደር ግምገማ ላይ ነው።" : "Your submitted payment proof is queued for daycare verification.")
            : route.params?.paymentVerified
              ? (isAm ? "ክፍያዎ በራሱ ተረጋግጦ ትዕዛዝዎ ለዴይኬሩ ተልኳል።" : "Your online payment was verified and your order is confirmed.")
              : dict.store.orderConfirmedBody}
        </Text>
      </View>

      <Card tint="#F4F6F8" style={{ padding: 18 }}>
        <Text size={11} color="#848B96" style={{ letterSpacing: 0.5 }}>
          {dict.store.myOrdersTitle}
        </Text>
        <Text size={22} weight="bold" style={{ marginTop: 6, color: "#10263D" }}>
          {orderRef}
        </Text>
        <Text
          size={12}
          color={route.params?.paymentVerified || totalAmount === 0 ? "#2B8A3E" : "#B45309"}
          weight="medium"
          style={{ marginTop: 6 }}
        >
          ● {route.params?.paymentVerified
            ? `${dict.common.status.paid} · ${translateStatus("confirmed", dict)}`
            : route.params?.reviewPending
              ? (isAm ? "ማረጋገጫ በመጠባበቅ ላይ" : "Pending review")
              : dict.common.status.pending}
        </Text>
        {!!route.params?.paymentReference && (
          <Text size={11} color="#6C7380" style={{ marginTop: 4 }}>
            {isAm ? `ደረሰኝ፦ ${route.params.paymentReference}` : `Receipt: ${route.params.paymentReference}`}
          </Text>
        )}
      </Card>

      <Card style={{ marginTop: 16, padding: 16 }}>
        <View style={s.row}>
          <Avatar source={selectedChild?.photo_url?{uri:selectedChild.photo_url}:undefined} initials={childName.slice(0, 2).toUpperCase()} size={46} />
          <View style={{ marginLeft: 12 }}>
            <Text size={11} color="#8B919B">
              {dict.home.selectedChild}
            </Text>
            <Text size={18} weight="semibold">
              {childName}
            </Text>
            <Text size={12} color="#8B919B">
              {groupName}
            </Text>
          </View>
        </View>
      </Card>

      {matchesContextOrder && order && order.items && order.items.length > 0 ? (
        <Card style={{ marginTop: 16, padding: 18 }}>
          <Text size={18} weight="semibold" style={{ marginBottom: 14 }}>
            {isAm ? "የታዘዙ እቃዎች" : "Order Items"}
          </Text>
          {order.items.map((i, index) => (
            <View key={index} style={[s.between, { paddingVertical: 8 }]}>
              <Text size={13} style={{ flex: 1 }}>
                {i.name} ({isAm ? `ብዛት ${i.quantity}` : `Qty ${i.quantity}`})
              </Text>
              <Text size={13} weight="medium">
                {formatMoney(i.price * i.quantity)}
              </Text>
            </View>
          ))}
          <View style={[s.divider, { marginVertical: 12 }]} />
          <View style={s.between}>
            <Text size={18} weight="semibold">
              {dict.store.total}
            </Text>
            <Text size={20} weight="bold" color="#10263D">
              {formatMoney(totalAmount)}
            </Text>
          </View>
        </Card>
      ) : null}

      <Card style={{ marginTop: 16, padding: 16 }}>
        <View style={s.between}>
          <Text size={17} weight="semibold">
            {dict.checkout.paymentMethodLabel}
          </Text>
          <Badge
            title={
              totalAmount === 0
                ? (isAm ? "ነጻ" : "No charge")
                : route.params?.paymentVerified
                ? (isAm ? "ተከፍሏል (ተረጋግጧል)" : "Paid (Verified)")
                : route.params?.reviewPending
                ? (isAm ? "ደረሰኝ ተልኳል · ማረጋገጫ በመጠባበቅ ላይ" : "Receipt Submitted · Pending Review")
                : route.params?.paymentMethod && route.params?.paymentMethod !== 'pay_at_daycare'
                ? (isAm ? "የመስመር ላይ ክፍያ" : "Online Payment")
                : (isAm ? "ሲወስዱ ይክፈሉ" : "Pay at Pickup")
            }
            tone={
              totalAmount === 0 || route.params?.paymentVerified
                ? 'green'
                : 'gold'
            }
          />
        </View>
        <Text size={14} weight="medium" color="#10263D" style={{ marginTop: 6 }}>
          {route.params?.paymentMethod === 'cbe'
            ? (isAm ? "የኢትዮጵያ ንግድ ባንክ (CBE)" : "Commercial Bank of Ethiopia (CBE)")
            : route.params?.paymentMethod === 'telebirr'
            ? (isAm ? "ቴሌብር (Telebirr)" : "Telebirr")
            : route.params?.paymentMethod === 'abyssinia'
            ? (isAm ? "አቢሲኒያ ባንክ" : "Bank of Abyssinia")
            : route.params?.paymentMethod === 'bank_transfer'
            ? (isAm ? "የባንክ ዝውውር (ተረጋግጧል)" : "Verified Bank Transfer")
            : route.params?.paymentMethod === 'demo'
            ? (isAm ? "የሙከራ ክፍያ (ምንም ገንዘብ አልተላለፈም)" : "Demo Payment (no money transferred)")
            : totalAmount === 0
            ? (isAm ? "ነጻ" : "No charge")
            : (isAm ? "በዴይኬሩ መቀበያ ክፍል ይክፈሉ" : "Pay at Daycare Front Desk")}
        </Text>
        <Text size={13} color="#6C7380" style={{ marginTop: 4 }}>
          {totalAmount === 0
            ? (isAm ? "ለዚህ ባዶ ድምር ትዕዛዝ ምንም ክፍያ አያስፈልግም።" : "No payment is required for this zero-total order.")
            : route.params?.paymentVerified
            ? (isAm ? "ክፍያዎ ተረጋግጧል። የተረጋገጠው ደረሰኝ በትዕዛዝ ታሪክዎ ውስጥ ተመዝግቧል።" : "Your payment was confirmed. The verified receipt is recorded in your daycare order history.")
            : route.params?.reviewPending
            ? (isAm ? "የክፍያ ማረጋገጫዎ ተልኳል። የዴይኬሩ አስተዳደር ትዕዛዝዎን አይቶ ያረጋግጣል።" : "Your payment proof has been submitted. The daycare administration will review and confirm your order.")
            : route.params?.statusMessage
            ? route.params.statusMessage
            : (isAm ? "እቃውን ሲወስዱ በዴይኬሩ መቀበያ ክፍል በአካል ይክፈሉ።" : "Pay in person at daycare front desk upon collection.")}
        </Text>
      </Card>

      <Button
        title={isAm ? "የትዕዛዝ ታሪክ ይመልከቱ" : "View Order History"}
        icon={ArrowRight}
        onPress={() => navigation.navigate("Orders")}
        style={{ marginTop: 24 }}
      />
      <Button
        title={isAm ? "ወደ መነሻ ገጽ ተመለስ" : "Back to Daycare Home"}
        variant="outline"
        onPress={() => navigation.navigate("MainTabs", { screen: "Home" })}
        style={{ marginTop: 10, marginBottom: 20 }}
      />
    </Page>
  );
}

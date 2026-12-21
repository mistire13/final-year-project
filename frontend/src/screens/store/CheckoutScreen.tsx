import ShopAccess from './ShopAccess';
import React, { useState, useRef, useEffect } from "react";
import { View, Pressable, ActivityIndicator } from "react-native";
import { Storefront } from "phosphor-react-native/src/icons/Storefront";
import { DeviceMobile } from "phosphor-react-native/src/icons/DeviceMobile";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import { WarningCircle } from "phosphor-react-native/src/icons/WarningCircle";
import { UploadSimple } from "phosphor-react-native/src/icons/UploadSimple";
import {
  Page,
  Text,
  Card,
  Avatar,
  Field,
  Button,
  Notice,
  Badge,
  s,
} from "../../components/design/System";
import { useChild } from "../../context/ChildContext";
import { useDesign } from "../../context/DesignContext";
import { useLanguage } from "../../context/LanguageContext";
import { translateApiError } from "../../i18n";
import { formatMoney } from "./catalog";
import { ProductThumbnail } from "./ProductThumbnail";
import { placeStoreOrder, getPaymentCapabilities } from "../../api/parentApi";
import {
  receivingAccounts,
  createReceiptRequest,
  verifyDaycareReceipt,
} from '../../api/daycarePayments';
import type { DaycareReceivingAccount, ReceiptProvider } from '../../types/daycarePayments';
import { launchImageLibraryAsync } from 'expo-image-picker';

const maxScreenshotLength = Math.ceil((4 * 1024 * 1024) / 3) * 4;

function CheckoutScreenContent({ navigation }: any) {
  const { selectedChild, cart, cartTotal, clearCart } = useChild();
  const { setOrder } = useDesign();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [method, setMethod] = useState<string>("pay_at_daycare");
  const [accounts, setAccounts] = useState<DaycareReceivingAccount[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState("");
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [cbeLink, setCbeLink] = useState("");
  const [telebirrRef, setTelebirrRef] = useState("");
  const [otherRef, setOtherRef] = useState("");
  const [suffix, setSuffix] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadAccounts = React.useCallback(async (isMounted: () => boolean = () => true) => {
    setAccountsLoading(true);
    setAccountsError("");
    try {
      const accs = await receivingAccounts();
      if (!isMounted()) return;
      setAccounts(accs);
    } catch (err: any) {
      if (!isMounted()) return;
      setAccountsError(translateApiError(err, dict));
    } finally {
      if (isMounted()) setAccountsLoading(false);
    }
  }, [dict]);

  useEffect(() => {
    let active = true;
    void loadAccounts(() => active);
    return () => { active = false; };
  }, [loadAccounts]);

  useEffect(() => {
    let active = true;
    getPaymentCapabilities().then(c => {
      if (active) setDemoEnabled(c.demo_enabled);
    }).catch(() => { });
    return () => { active = false; };
  }, []);

  const orderKey = useRef(`order-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [note, setNote] = useState("");

  const childName = selectedChild?.full_name?.split(" ")[0] || dict.home.selectedChild;
  const groupName = selectedChild?.group_name || dict.child.classroom;

  const cbeAccount = accounts.find(a => a.provider === 'cbe');
  const telebirrAccount = accounts.find(a => a.provider === 'telebirr');
  const otherAccounts = accounts.filter(a => a.provider !== 'cbe' && a.provider !== 'telebirr');

  const chooseScreenshot = async () => {
    if (picking || submitting) return;
    setPicking(true);
    setErrorMessage("");
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.75 });
      if (result.canceled) return;
      const rawPhoto = result.assets[0]?.base64;
      const photo = rawPhoto ? rawPhoto.replace(/^data:image\/(?:png|jpe?g);base64,/i, '').replace(/\s+/g, '') : '';
      if (!photo || photo.length > maxScreenshotLength) {
        setErrorMessage(isAm ? "እስከ 4 MB የሚሆን JPEG ወይም PNG ስክሪንሾት ይምረጡ።" : "Choose a JPEG or PNG screenshot up to 4 MB.");
        return;
      }
      setImage(photo);
    } catch {
      setErrorMessage(isAm ? "ስክሪንሾቶቹን መክፈት አልተቻለም። እንደገና ይሞክሩ ወይም የደረሰኝ መረጃውን ያስገቡ።" : "Could not open your screenshots. Try again or enter the receipt details.");
    } finally {
      setPicking(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!cart.length || submitting) return;
    if (method === 'abyssinia' && !image && otherRef.trim() && !/^\d{5}$/.test(suffix.trim())) {
      setErrorMessage(isAm ? "ለአቢሲኒያ ባንክ የደረሰኝ መለያ ሲያስገቡ ባለ 5 አሃዝ የሂሳብ መጨረሻ ያስገቡ።" : "Bank of Abyssinia requires the five-digit account suffix when submitting a reference.");
      return;
    }
    setSubmitting(true);
    setErrorMessage("");

    try {
      const orderItems = cart.map((i) => ({
        product_id: i.product.id,
        quantity: i.quantity,
      }));

      const created = await placeStoreOrder(orderItems, note.trim(), orderKey.current);
      const reference = `#ANK-${created.id}`;

      setOrder({
        reference,
        total: Number(created.total),
        method: ['cbe', 'telebirr', 'abyssinia'].includes(method) ? 'bank_transfer' : method === 'demo' ? 'demo' : 'pay_at_daycare',
        note,
        items: (created.items || []).map((i) => ({
          name: i.product_name,
          quantity: i.quantity,
          price: Number(i.unit_price),
        })),
      });

      clearCart();

      const isProvider = ['cbe', 'telebirr', 'abyssinia'].includes(method);
      const proofRef = method === 'cbe' ? cbeLink.trim() : method === 'telebirr' ? telebirrRef.trim() : otherRef.trim();

      if (isProvider && Number(created.total) > 0) {
        // If parent provided screenshot or reference link right at checkout, verify it now
        if (image || proofRef) {
          try {
            const reqKey = `receipt_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const req = await createReceiptRequest('order', created.id, method as ReceiptProvider, reqKey);
            const verified = await verifyDaycareReceipt(req, proofRef, suffix.trim(), image ?? undefined);

            if (verified.status === 'applied') {
              navigation.replace("OrderConfirmation", {
                orderRef: reference,
                totalAmount: Number(created.total),
                paymentMethod: method,
                paymentVerified: true,
                reviewPending: false,
                paymentReference: verified.submitted_reference || proofRef || undefined,
                statusMessage: verified.message || (isAm ? 'ክፍያ ተረጋግጧል' : 'Payment verified'),
              });
            } else {
              navigation.replace("PaymentVerification", {
                orderId: created.id,
                orderRef: reference,
                totalAmount: Number(created.total),
                initialProvider: method as ReceiptProvider,
                initialError: verified.message || undefined,
              });
            }
            return;
          } catch (verifyErr: any) {
            // If verification failed or needs follow-up, take user to PaymentVerification
            navigation.replace("PaymentVerification", {
              orderId: created.id,
              orderRef: reference,
              totalAmount: Number(created.total),
              initialProvider: method as ReceiptProvider,
              initialError: translateApiError(verifyErr, dict),
            });
            return;
          }
        } else {
          // Prepare the receipt request immediately for the chosen receiving account.
          try {
            const reqKey = `receipt_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            await createReceiptRequest('order', created.id, method as ReceiptProvider, reqKey);
          } catch {
            // PaymentVerification's ReceiptPaymentCard recovers or lets the user retry.
          }
          navigation.replace("PaymentVerification", {
            orderId: created.id,
            orderRef: reference,
            totalAmount: Number(created.total),
            initialProvider: method as ReceiptProvider,
          });
          return;
        }
      } else if (method === 'demo' && Number(created.total) > 0) {
        navigation.replace("PaymentVerification", {
          orderId: created.id,
          orderRef: reference,
          totalAmount: Number(created.total),
        });
      } else {
        navigation.replace("OrderConfirmation", {
          orderRef: reference,
          totalAmount: Number(created.total),
          paymentMethod: 'pay_at_daycare',
        });
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        (isAm ? "ትዕዛዙን ማስገባት አልተቻለም። የእቃው መኖርን ያረጋግጡ።" : "Could not place order. Please verify item availability.");
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const paymentOptions: Array<{
    key: string;
    title: string;
    text: string;
    account?: DaycareReceivingAccount;
    provider?: ReceiptProvider;
  }> = [
      {
        key: "pay_at_daycare",
        title: isAm ? "በማቆያ ቦታ ይክፈሉ" : "Pay at Daycare",
        text: isAm ? "ልጅዎን ሲወስዱ በማቆያ ቦታው መቀበያ ክፍል በጥሬ ገንዘብ ይክፈሉ።" : "Pay in cash at the daycare front desk upon collection.",
      },
      ...(cbeAccount ? [{
        key: "cbe",
        title: isAm ? "የኢትዮጵያ ንግድ ባንክ (CBE)" : "Commercial Bank of Ethiopia (CBE)",
        text: isAm ? `ሂሳብ ቁጥር፦ ${cbeAccount.account_number} · ${cbeAccount.account_holder}` : `Account: ${cbeAccount.account_number} · ${cbeAccount.account_holder}`,
        account: cbeAccount,
        provider: 'cbe' as ReceiptProvider,
      }] : []),
      ...(telebirrAccount ? [{
        key: "telebirr",
        title: isAm ? "ቴሌብር (Telebirr)" : "Telebirr",
        text: isAm ? `ስልክ፦ ${telebirrAccount.account_number} · ${telebirrAccount.account_holder}` : `Phone: ${telebirrAccount.account_number} · ${telebirrAccount.account_holder}`,
        account: telebirrAccount,
        provider: 'telebirr' as ReceiptProvider,
      }] : []),
      ...otherAccounts.map(oa => ({
        key: oa.provider,
        title: oa.institution,
        text: isAm ? `ሂሳብ ቁጥር፦ ${oa.account_number} · ${oa.account_holder}` : `Account: ${oa.account_number} · ${oa.account_holder}`,
        account: oa,
        provider: oa.provider as ReceiptProvider,
      })),
      ...(demoEnabled ? [{
        key: "demo",
        title: isAm ? "የሙከራ ክፍያ" : "Demo payment",
        text: isAm ? "ለዚህ ማሳያ የተሳካ ክፍያ ያስመስሉ። ምንም ገንዘብ አይተላለፍም።" : "Simulate success for this demo. No money is transferred.",
      }] : []),
    ];

  return (
    <Page
      title={dict.store.checkoutTitle}
      back
      tabs
      activeTab="Shop"
    >
      <Card style={{ marginBottom: 20 }}>
        <View style={s.row}>
          <Avatar
            source={selectedChild?.photo_url ? { uri: selectedChild.photo_url } : undefined}
            initials={childName.slice(0, 2).toUpperCase()}
            size={56}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size={11} color="#8C9199" style={{ letterSpacing: 0.5 }}>
              {dict.home.selectedChild}
            </Text>
            <Text size={18} weight="semibold" numberOfLines={2}>
              {selectedChild?.full_name || childName}
            </Text>
            <Text size={13} color="#AC8C42" numberOfLines={2}>
              {groupName}
            </Text>
          </View>
        </View>
      </Card>

      <Card>
        <View style={[s.between, { flexWrap: "wrap" }]}>
          <Text size={18} weight="semibold">
            {dict.store.cartTitle}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
          >
            <Text size={13} style={{ textDecorationLine: "underline" }} color="#10263D">
              {dict.common.edit}
            </Text>
          </Pressable>
        </View>

        {cart.map((i) => (
          <View
            key={i.product.id}
            style={{
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: "#EDE9E3",
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <ProductThumbnail
              uri={i.product.image_url}
              style={{ width: 48, height: 48, borderRadius: 10 }}
              iconSize={20}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={s.between}>
                <Text weight="medium" style={{ flex: 1, minWidth: 0 }}>{i.product.name}</Text>
                <Text weight="semibold">
                  {formatMoney(Number(i.product.price) * i.quantity)}
                </Text>
              </View>
              <Text size={12} color="#7A828F" style={{ marginTop: 4 }}>
                {isAm ? `ብዛት፦ ${i.quantity} × ${formatMoney(Number(i.product.price))}` : `Qty: ${i.quantity} × ${formatMoney(Number(i.product.price))}`}
              </Text>
            </View>
          </View>
        ))}

        <View style={[s.between, { marginTop: 18 }]}>
          <Text size={18} weight="semibold">
            {dict.store.total}
          </Text>
          <Text size={20} weight="bold" color="#10263D">
            {formatMoney(cartTotal)}
          </Text>
        </View>
      </Card>

      <Text
        size={16}
        weight="semibold"
        style={{ marginTop: 24, marginBottom: 12 }}
      >
        {dict.finances.payNow}
      </Text>

      {accountsLoading ? (
        <View style={[s.row, { gap: 10, paddingVertical: 10, marginBottom: 10 }]}>
          <ActivityIndicator size="small" color="#061224" />
          <Text size={13} color="#5A6679">
            {isAm ? "የኦንላይን የክፍያ ዘዴዎችን በመጫን ላይ..." : "Loading online payment methods..."}
          </Text>
        </View>
      ) : accountsError ? (
        <View style={{ marginBottom: 12 }}>
          <Notice tone="error">{accountsError}</Notice>
          <Button
            title={dict.common.retry}
            variant="secondary"
            onPress={() => void loadAccounts()}
            style={{ minHeight: 42, paddingVertical: 8 }}
          />
        </View>
      ) : null}

      {paymentOptions.map((p) => (
        <View key={p.key} style={{ marginBottom: 12 }}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: method === p.key }}
            aria-checked={method === p.key}
            onPress={() => {
              setMethod(p.key);
              setImage(null);
              setErrorMessage("");
            }}
            style={{
              borderWidth: method === p.key ? 2 : 1,
              borderColor: method === p.key ? "#092036" : "#E8E5DD",
              backgroundColor: method === p.key ? "#F6F5ED" : "white",
              borderRadius: 18,
              padding: 16,
            }}
          >
            <View style={[s.row, { alignItems: "flex-start" }]}>
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  borderWidth: 1.5,
                  borderColor: method === p.key ? "#10263B" : "#9A9EA7",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 3,
                  marginRight: 12,
                }}
              >
                {method === p.key && (
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: "#10263B",
                    }}
                  />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <View style={s.row}>
                  {p.key === "pay_at_daycare" ? (
                    <Storefront size={18} style={{ marginRight: 6 }} />
                  ) : (
                    <DeviceMobile size={18} style={{ marginRight: 6 }} />
                  )}
                  <Text weight="semibold" style={{ flexShrink: 1 }}>{p.title}</Text>
                </View>
                <Text size={12} color="#7E8591" style={{ marginTop: 4 }}>
                  {p.text}
                </Text>
              </View>
            </View>
          </Pressable>

          {/* CBE Payment Details & Proof Input */}
          {method === "cbe" && p.key === "cbe" && (
            <Card tint="#FAFAF8" style={{ marginTop: 8, padding: 16, gap: 10, borderColor: "#092036", borderWidth: 1 }}>
              <Notice>
                {isAm
                  ? `${formatMoney(cartTotal)} ወደ ንግድ ባንክ (CBE) ሂሳብ ቁጥር ${p.account?.account_number} (${p.account?.account_holder}) ያስተላልፉ። ከዚያ የክፍያ ስክሪንሾት ይጫኑ ወይም ሙሉ የደረሰኝ ሊንኩን ያስገቡ።`
                  : `Transfer ${formatMoney(cartTotal)} to CBE Account: ${p.account?.account_number} (${p.account?.account_holder}). Then upload your payment screenshot or paste the complete receipt link.`}
              </Notice>

              {image ? (
                <View style={{ gap: 8 }}>
                  <Notice tone="success">{isAm ? "የክፍያ ስክሪንሾት ተመርጧል። ለማረጋገጫ ዝግጁ ነው።" : "Payment screenshot selected. Ready for verification."}</Notice>
                  <Button
                    title={isAm ? "ስክሪንሾት አስወግድ" : "Remove screenshot"}
                    variant="outline"
                    disabled={submitting || picking}
                    onPress={() => setImage(null)}
                  />
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <Field
                    label={isAm ? "ሙሉ የንግድ ባንክ (CBE) ደረሰኝ ሊንክ" : "Complete CBE receipt link"}
                    value={cbeLink}
                    onChangeText={setCbeLink}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!submitting && !picking}
                  />
                  <Text size={11} color="#7A828F">{isAm ? "ምሳሌ፦ https://mbreciept.cbe.com.et/..." : "Example: https://mbreciept.cbe.com.et/..."}</Text>
                </View>
              )}

              <Button
                title={image ? (isAm ? "ሌላ ስክሪንሾት ይምረጡ" : "Choose another screenshot") : (isAm ? "የንግድ ባንክ ደረሰኝ ስክሪንሾት ይጫኑ" : "Upload CBE receipt screenshot")}
                icon={UploadSimple}
                variant="outline"
                disabled={submitting || picking}
                onPress={() => void chooseScreenshot()}
              />
            </Card>
          )}

          {/* Telebirr Payment Details & Proof Input */}
          {method === "telebirr" && p.key === "telebirr" && (
            <Card tint="#FAFAF8" style={{ marginTop: 8, padding: 16, gap: 10, borderColor: "#092036", borderWidth: 1 }}>
              <Notice>
                {isAm
                  ? `${formatMoney(cartTotal)} ወደ ቴሌብር ቁጥር ${p.account?.account_number} (${p.account?.account_holder}) ያስተላልፉ። ከዚያ የክፍያ ስክሪንሾት ይጫኑ ወይም የቴሌብር ማጣቀሻ ቁጥሩን ያስገቡ።`
                  : `Transfer ${formatMoney(cartTotal)} to Telebirr phone: ${p.account?.account_number} (${p.account?.account_holder}). Then upload your payment screenshot or enter your Telebirr reference number.`}
              </Notice>

              {image ? (
                <View style={{ gap: 8 }}>
                  <Notice tone="success">{isAm ? "የክፍያ ስክሪንሾት ተመርጧል። ለማረጋገጫ ዝግጁ ነው።" : "Payment screenshot selected. Ready for verification."}</Notice>
                  <Button
                    title={isAm ? "ስክሪንሾት አስወግድ" : "Remove screenshot"}
                    variant="outline"
                    disabled={submitting || picking}
                    onPress={() => setImage(null)}
                  />
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <Field
                    label={isAm ? "የቴሌብር ማጣቀሻ ቁጥር" : "Telebirr reference number"}
                    value={telebirrRef}
                    onChangeText={setTelebirrRef}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!submitting && !picking}
                  />
                  <Text size={11} color="#7A828F">{isAm ? "ምሳሌ፦ EB4589ABCD (ከቴሌብር SMS ወይም የግብይት ደረሰኝዎ)" : "Example: EB4589ABCD (from your Telebirr SMS or transaction receipt)"}</Text>
                </View>
              )}

              <Button
                title={image ? (isAm ? "ሌላ ስክሪንሾት ይምረጡ" : "Choose another screenshot") : (isAm ? "የቴሌብር ደረሰኝ ስክሪንሾት ይጫኑ" : "Upload Telebirr receipt screenshot")}
                icon={UploadSimple}
                variant="outline"
                disabled={submitting || picking}
                onPress={() => void chooseScreenshot()}
              />
            </Card>
          )}

          {/* Abyssinia / Other Bank Payment Details */}
          {['abyssinia'].includes(p.key) && method === p.key && (
            <Card tint="#FAFAF8" style={{ marginTop: 8, padding: 16, gap: 10, borderColor: "#092036", borderWidth: 1 }}>
              <Notice>
                {isAm
                  ? `${formatMoney(cartTotal)} ወደ ${p.account?.institution} ሂሳብ ቁጥር ${p.account?.account_number} (${p.account?.account_holder}) ያስተላልፉ።`
                  : `Transfer ${formatMoney(cartTotal)} to ${p.account?.institution} Account: ${p.account?.account_number} (${p.account?.account_holder}).`}
              </Notice>
              {image ? (
                <View style={{ gap: 8 }}>
                  <Notice tone="success">{isAm ? "የክፍያ ስክሪንሾት ተመርጧል። ለማረጋገጫ ዝግጁ ነው።" : "Payment screenshot selected. Ready for verification."}</Notice>
                  <Button
                    title={isAm ? "ስክሪንሾት አስወግድ" : "Remove screenshot"}
                    variant="outline"
                    disabled={submitting || picking}
                    onPress={() => setImage(null)}
                  />
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <Field
                    label={isAm ? "የግብይት መለያ" : "Transaction reference"}
                    value={otherRef}
                    onChangeText={setOtherRef}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!submitting && !picking}
                  />
                  <Field
                    label={isAm ? "ባለ 5 አሃዝ የሂሳብ መጨረሻ (ከታየ)" : "Five-digit account suffix (if shown)"}
                    value={suffix}
                    onChangeText={setSuffix}
                    keyboardType="number-pad"
                    maxLength={5}
                    editable={!submitting && !picking}
                  />
                </View>
              )}
              <Button
                title={image ? (isAm ? "ሌላ ስክሪንሾት ይምረጡ" : "Choose another screenshot") : (isAm ? "የደረሰኝ ስክሪንሾት ይጫኑ" : "Upload receipt screenshot")}
                icon={UploadSimple}
                variant="outline"
                disabled={submitting || picking}
                onPress={() => void chooseScreenshot()}
              />
            </Card>
          )}
        </View>
      ))}

      <View style={{ height: 12 }} />

      <Field
        label={isAm ? "የትዕዛዝ ማስታወሻ (አማራጭ)" : "Order Note (Optional)"}
        multiline
        value={note}
        onChangeText={setNote}
      />

      {errorMessage ? (
        <View style={{ marginTop: 8 }}>
          <Notice tone="error">{errorMessage}</Notice>
        </View>
      ) : null}

      {cart.length > 0 && cartTotal === 0 && <Notice>{isAm ? "ለባዶ ድምር ትዕዛዝ ምንም ክፍያ አያስፈልግም።" : "No payment required for zero-total order."}</Notice>}

      <Button
        title={submitting ? dict.common.sending : dict.store.placeOrder}
        icon={submitting ? undefined : CheckCircle}
        disabled={!cart.length || submitting}
        onPress={handlePlaceOrder}
        style={{ marginTop: 16, marginBottom: 24 }}
      />
    </Page>
  );
}

export function CheckoutScreen(props: any) {
  return <ShopAccess><CheckoutScreenContent {...props} /></ShopAccess>;
}

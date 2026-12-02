import ShopAccess from './ShopAccess';
import React, { useState } from "react";
import { View, ScrollView, Pressable, Image, ActivityIndicator, Platform, Linking, useWindowDimensions } from "react-native";
import { ShoppingCart } from "phosphor-react-native/src/icons/ShoppingCart";
import { ArrowsClockwise } from "phosphor-react-native/src/icons/ArrowsClockwise";
import { MagnifyingGlass } from "phosphor-react-native/src/icons/MagnifyingGlass";
import { Plus } from "phosphor-react-native/src/icons/Plus";
import { ArrowLeft } from "phosphor-react-native/src/icons/ArrowLeft";
import { Receipt } from "phosphor-react-native/src/icons/Receipt";
import { Package } from "phosphor-react-native/src/icons/Package";
import {
  Page,
  Text,
  Card,
  Button,
  Field,
  Badge,
  IconButton,
  Notice,
  s,
} from "../../components/design/System";
import { useChild } from "../../context/ChildContext";
import { useAuth } from "../../context/AuthContext";
import { getStoreProducts, StoreProduct } from "../../api/parentApi";
import { getWebPortalUrl } from "../../utils/host";
import { useRemoteResource } from "../../hooks/useRemoteResource";
import { useLanguage } from "../../context/LanguageContext";
import { formatCurrencyETB, getActiveLocale } from "../../i18n";

export const formatMoney = (value: number) =>
  formatCurrencyETB(value, getActiveLocale());

function DaycareStoreScreenContent({ navigation, route }: any) {
  const { user } = useAuth();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 360 || fontScale > 1.25;
  const isAdmin = user?.role === "admin";
  const { cart, cartItemCount, cartTotal, addToCart } = useChild();
  const {data:products,loading,loaded,refreshing,error,refresh} = useRemoteResource<StoreProduct[]>('store',getStoreProducts,[]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const inCart = (id: number) =>
    cart.find((item) => item.product.id === id)?.quantity || 0;

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <Page
      header={false}
      refreshing={refreshing}
      onRefresh={refresh}
      contentStyle={{ paddingHorizontal: 20 }}
      footer={
        cartItemCount > 0 ? (
          <View
            style={[
              s.between,
              {
                backgroundColor: "#0B2035",
                borderRadius: 30,
                padding: 10,
                paddingLeft: 18,
                flexWrap: "wrap",
              },
            ]}
          >
            <View style={[s.row, { flexShrink: 1, minWidth: 0 }]}>
              <ShoppingCart size={23} color="white" />
              <View>
                <Text size={11} color="#B9C5D1">
                  {isAm ? `${cartItemCount} እቃዎች` : `${cartItemCount} items`}
                </Text>
                <Text size={15} weight="semibold" color="white">
                  {formatMoney(cartTotal)}
                </Text>
              </View>
            </View>
            <Button
              title={dict.store.cartTitle}
              variant="secondary"
              onPress={() => navigation.navigate("ShoppingCart")}
              style={{
                backgroundColor: "white",
                minHeight: 38,
                paddingVertical: 9,
              }}
            />
          </View>
        ) : undefined
      }
    >
      <View style={[s.between, { marginBottom: 16 }]}>
        <IconButton
          icon={ArrowLeft}
          label={dict.common.back}
          onPress={() => route?.name === "Shop" ? navigation.navigate("Home") : navigation.goBack()}
        />
        <Text size={26} weight="bold" style={{ flex: 1, marginLeft: 12 }}>
          {dict.store.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <IconButton
            icon={ArrowsClockwise}
            label={isAm ? "እቃዎችን አድስ" : "Refresh products"}
            onPress={() => void refresh()}
          />
          <IconButton
            icon={Receipt}
            label={dict.store.myOrdersTitle}
            onPress={() => navigation.navigate("Orders")}
          />
          <View>
            <IconButton
              icon={ShoppingCart}
              label={dict.store.cartTitle}
              onPress={() => navigation.navigate("ShoppingCart")}
            />
            {cartItemCount > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  backgroundColor: "#D7443E",
                  borderRadius: 9,
                  width: 18,
                  height: 18,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text size={10} color="white" weight="bold">
                  {cartItemCount}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {isAdmin && (
        <Card tint="#EBF5FA" style={{ marginBottom: 16, padding: 14 }}>
          <View style={s.between}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text size={11} weight="bold" color="#006579" style={{ letterSpacing: 0.6 }}>
                {isAm ? "👑 የዴይኬር አስተዳዳሪ" : "👑 DAYCARE ADMINISTRATOR"}
              </Text>
              <Text size={13} color="#2B4657" style={{ marginTop: 3, lineHeight: 18 }}>
                {isAm
                  ? "የሱቁን እቃዎች፣ የክምችት ብዛት እና የደንበኛ ትዕዛዞችን በአስተዳዳሪ መግቢያው ያስተዳድሩ።"
                  : "Manage catalog items, stock quantities, and customer order fulfillment in your workspace portal."}
              </Text>
            </View>
            <Button
              title={dict.desk.adminPortal}
              variant="outline"
              onPress={() => {
                if (Platform.OS === "web") {
                  window.location.assign("/admin/store");
                } else {
                  Linking.openURL(getWebPortalUrl("/admin/store"));
                }
              }}
              style={{ minHeight: 34, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: "#FFFFFF" }}
            />
          </View>
        </Card>
      )}

      <Field
        icon={MagnifyingGlass}
        placeholder={dict.common.search}
        value={search}
        onChangeText={setSearch}
      />

      <Pressable
        onPress={() => navigation.navigate("Orders")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#F3F7FC",
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 10,
          marginTop: 12,
          borderWidth: 1,
          borderColor: "#DCE9FF",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1, minWidth: 0 }}>
          <Receipt size={18} color="#24476D" />
          <Text size={13} weight="medium" color="#24476D" style={{ flexShrink: 1 }}>
            {dict.store.myOrdersTitle}
          </Text>
        </View>
        <Text size={13} weight="bold" color="#2064D8" style={{ flexShrink: 1, textAlign: "right", marginLeft: 8 }}>
          {dict.store.myOrdersTitle} →
        </Text>
      </Pressable>

      <Text size={22} weight="semibold" style={{ marginVertical: 18 }}>
        {dict.store.title}
      </Text>

      {!!error && <><Notice tone="error">{error}</Notice><Button title={dict.common.retry} onPress={refresh} /></>}

      {loading ? (
        <View style={{ alignItems: "center", paddingVertical: 40 }}>
          <ActivityIndicator color="#061224" />
          <Text size={13} color="#7E828A" style={{ marginTop: 10 }}>{dict.common.loading}</Text>
        </View>
      ) : error && !loaded ? null : filtered.length > 0 ? (
        <View style={s.grid}>
          {filtered.map((p) => {
            const stock = p.stock_quantity ?? 0;
            const priceNum = Number(p.price);
            const qtyInCart = inCart(p.id);
            const isOutOfStock = stock <= 0;
            const isMaxedOut = qtyInCart >= stock;

            return (
              <Card
                key={p.id}
                style={{ width: singleColumn ? "100%" : "48%", padding: 0, overflow: "hidden", marginBottom: 14 }}
              >
                <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#F5F2E8" }}>
                  {p.image_url ? (
                    <Image
                      source={{ uri: p.image_url }}
                      style={{ width: "100%", height: "100%" }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={{
                        width: "100%",
                        height: "100%",
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: "#F5F2E8",
                      }}
                    >
                      <Package size={40} color="#8D95A2" />
                    </View>
                  )}
                  <View style={{ position: "absolute", top: 10, left: 8 }}>
                    <Badge
                      title={
                        isOutOfStock
                          ? (isAm ? "አልቋል" : "OUT OF STOCK")
                          : isMaxedOut
                            ? (isAm ? "ሁሉም በጋሪው ውስጥ ነው" : "ALL IN CART")
                            : stock <= 3
                              ? (isAm ? "ጥቂት ቀርቷል" : "LOW STOCK")
                              : (isAm ? "በመጋዘን አለ" : "IN STOCK")
                      }
                      tone={isOutOfStock ? "red" : stock <= 3 ? "gold" : "green"}
                    />
                  </View>
                </View>
                <View style={{ padding: 13 }}>
                  <Text
                    size={14}
                    weight="semibold"
                    numberOfLines={2}
                    style={{ minHeight: 40 }}
                  >
                    {p.name}
                  </Text>
                  <View style={[s.between, { marginTop: 8, flexWrap: "wrap" }]}>
                    <Text size={14} weight="semibold" color="#516A8B" style={{ flexShrink: 1 }}>
                      {formatMoney(priceNum)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isAm ? `${p.name} ወደ ጋሪ ጨምር` : "Add " + p.name + " to cart"}
                      disabled={isOutOfStock || isMaxedOut}
                      onPress={() =>
                        addToCart({
                          id: p.id,
                          name: p.name,
                          price: priceNum,
                          stock_quantity: stock,
                          in_stock: !isOutOfStock,
                          image_url: p.image_url || undefined,
                        })
                      }
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        opacity: isOutOfStock || isMaxedOut ? 0.35 : 1,
                        backgroundColor: "#DCE9FF",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Plus size={20} color="#24476D" />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      ) : (
        <Card style={{ padding: 24, alignItems: "center" }}>
          <Text size={15} weight="medium">{isAm ? "ምንም እቃ አልተገኘም" : "No products found"}</Text>
        </Card>
      )}
    </Page>
  );
}

export function DaycareStoreScreen(props:any){return <ShopAccess><DaycareStoreScreenContent {...props}/></ShopAccess>;}

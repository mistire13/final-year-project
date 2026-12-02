import ShopAccess from './ShopAccess';
import React from "react";
import { View, Image, Pressable } from "react-native";
import { Plus } from "phosphor-react-native/src/icons/Plus";
import { Minus } from "phosphor-react-native/src/icons/Minus";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { Trash } from "phosphor-react-native/src/icons/Trash";
import { Package } from "phosphor-react-native/src/icons/Package";
import {
  Page,
  Text,
  Card,
  Button,
  IconButton,
  s,
} from "../../components/design/System";
import { useChild } from "../../context/ChildContext";
import { useLanguage } from "../../context/LanguageContext";
import { formatMoney } from "./catalog";

function ShoppingCartScreenContent({ navigation }: any) {
  const { cart, cartTotal, removeFromCart, updateQuantity } = useChild();
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  return (
    <Page
      title={dict.store.cartTitle}
      back
      tabs
      activeTab="Shop"
    >
      {cart.length === 0 ? (
        <Card>
          <Text size={21} weight="semibold">
            {dict.store.emptyCart}
          </Text>
          <Button
            title={dict.store.title}
            onPress={() => navigation.navigate("DaycareStore")}
            style={{ marginTop: 12 }}
          />
        </Card>
      ) : (
        <>
          {cart.map((item) => (
            <Card
              key={item.product.id}
              style={{ marginBottom: 16, padding: 16 }}
            >
              <View style={[s.row, { alignItems: "flex-start" }]}>
                {item.product.image_url ? (
                  <Image
                    source={{ uri: item.product.image_url }}
                    style={{ width: 74, height: 80, borderRadius: 15, backgroundColor: "#F5F2E8" }}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={{
                      width: 74,
                      height: 80,
                      borderRadius: 15,
                      backgroundColor: "#F5F2E8",
                      borderWidth: 1,
                      borderColor: "#E8E2D2",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Package size={28} color="#8D95A2" />
                  </View>
                )}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text size={16} weight="medium">
                    {item.product.name}
                  </Text>
                  <Text size={13} color="#7E8691" style={{ marginTop: 5 }}>
                    {formatMoney(Number(item.product.price))} {isAm ? "ለእያንዳንዱ" : "each"}
                  </Text>
                  <View style={[s.between, { flexWrap: "wrap", marginTop: 9 }]}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: "#F4F3F5",
                        borderRadius: 20,
                      }}
                    >
                      <IconButton
                        icon={Minus}
                        size={16}
                        label={isAm ? `${item.product.name} ቀንስ` : "Decrease " + item.product.name}
                        onPress={() =>
                          updateQuantity(item.product.id, item.quantity - 1)
                        }
                      />
                      <Text
                        size={14}
                        style={{ minWidth: 17, textAlign: "center" }}
                      >
                        {item.quantity}
                      </Text>
                      <IconButton
                        icon={Plus}
                        size={16}
                        label={isAm ? `${item.product.name} ጨምር` : "Increase " + item.product.name}
                        disabled={
                          item.product.stock_quantity !== undefined &&
                          item.quantity >= item.product.stock_quantity
                        }
                        onPress={() =>
                          updateQuantity(item.product.id, item.quantity + 1)
                        }
                      />
                    </View>
                    <IconButton
                      icon={Trash}
                      size={18}
                      color="#C27065"
                      label={isAm ? `${item.product.name} አስወግድ` : "Remove " + item.product.name}
                      onPress={() => removeFromCart(item.product.id)}
                    />
                  </View>
                </View>
              </View>
            </Card>
          ))}
          <Card style={{ marginTop: 10 }}>
            <View style={s.between}>
              <Text size={20} weight="medium">
                {dict.store.total}
              </Text>
              <Text size={20} weight="semibold">
                {formatMoney(cartTotal)}
              </Text>
            </View>
          </Card>
          <Button
            title={dict.store.checkoutTitle}
            icon={ArrowRight}
            onPress={() => navigation.navigate("Checkout")}
            style={{ marginTop: 28 }}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("DaycareStore")}
            style={{ alignItems: "center", padding: 20 }}
          >
            <Text size={12} color="#7E8793">
              {dict.store.title}
            </Text>
          </Pressable>
        </>
      )}
    </Page>
  );
}

export function ShoppingCartScreen(props: any) { return <ShopAccess><ShoppingCartScreenContent {...props} /></ShopAccess>; }

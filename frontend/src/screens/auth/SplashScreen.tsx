import React, { useEffect } from "react";
import { View, useWindowDimensions, Pressable, Platform, Linking, Image } from "react-native";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { Page, Text, Button, BrandMark, Notice } from "../../components/design/System";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { getWebPortalUrl } from "../../utils/host";

export function SplashScreen({ navigation, route }: any) {
  const { user, isLoading, logout, authNotice } = useAuth();
  const { dict, locale } = useLanguage();
  const { width } = useWindowDimensions();
  const size = Math.min(width, 480);

  useEffect(() => {
    if (route?.params?.stay) {
      return;
    }
    if (!isLoading && user) {
      if (Platform.OS === "web" && user.role !== "parent") {
        window.location.assign(user.role === "admin" ? "/admin" : user.role === "caregiver" ? "/staff" : "/super-admin");
        return;
      }
      if ((user.role as string) === "super_admin") return;
      if (user.role === "parent" && user.profile_complete === false) {
        navigation.replace("ChildProfileWizard");
      } else {
        navigation.replace("MainTabs");
      }
    }
  }, [isLoading, user, navigation, route?.params?.stay]);

  return (
    <Page
      header={false}
      decorative
      contentStyle={{ paddingHorizontal: 32, paddingTop: 0 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 20 }}>
        <BrandMark size={72} />
        <LanguageSwitcher variant="compact" />
      </View>
      <View
        style={{
          alignItems: "center",
          marginHorizontal: -32,
          marginTop: 24,
          justifyContent: "center",
        }}
      >
        <Image
          source={require("../../../assets/ankelba-artwork.jpg")}
          style={{
            width: size * 0.88,
            height: ((size * 0.88) * 360) / 480,
            borderRadius: 24,
          }}
          resizeMode="contain"
        />
      </View>
      <View style={{ flex: 1, minHeight: 32 }} />
      {user ? (
        <View style={{ gap: 10 }}>
          <Button
            title={(user.role as string) === "super_admin" ? dict.superAdmin.title : dict.tabs.Home}
            icon={ArrowRight}
            onPress={() => (user.role as string) === "super_admin" ? Linking.openURL(getWebPortalUrl("/super-admin")) : navigation.navigate("MainTabs")}
          />
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              await logout();
            }}
            style={{ marginTop: 8, alignItems: "center", paddingVertical: 8 }}
          >
            <Text size={13} color="#C53030" weight="semibold">
              {dict.auth.signOut}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {authNotice ? <Notice>{authNotice}</Notice> : null}
          <Button
            title={dict.auth.signIn}
            icon={ArrowRight}
            onPress={() => navigation.navigate("Login")}
          />
          <Button
            title={locale === "am" ? "አዲስ ነዎት? መግቢያ እና መመሪያ ይመልከቱ" : "New to Ankelba? Explore intro & get access"}
            variant="secondary"
            onPress={() => navigation.navigate("Onboarding")}
          />
        </View>
      )}
    </Page>
  );
}

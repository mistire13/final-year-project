import React, { useState } from "react";
import { MotionView } from "../../components/design/Motion";
import { View, Image, Pressable, useWindowDimensions } from "react-native";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { Page, Text, Button } from "../../components/design/System";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { useLanguage } from "../../context/LanguageContext";
import { artwork } from "../../theme/assets";

export function OnboardingScreen({ navigation }: any) {
  const [index, setIndex] = useState(0);
  const { width } = useWindowDimensions();
  const { dict, locale } = useLanguage();

  const slides =
    locale === "am"
      ? [
          {
            title: "የልጅዎን የቀን ውሎ ይወቁ",
            text: "የምግብ፣ የእንቅልፍ እና የጨዋታ ጊዜያቸውን በቅርበት ይከታተሉ።",
            image: artwork.onboardingDay,
          },
          {
            title: "ሁልጊዜ ይገናኙ",
            text: "አጭር መረጃ፣ አስተማማኝ መልዕክት — ከዴይኬርዎ ጋር በቀላሉ ይገናኙ።",
            image: artwork.onboardingConnection,
          },
          {
            title: "አስተማማኝ እና ምቹ",
            text: "የተፈቀደላቸው አቀባዮች እና እንክብካቤ በአንድ ቦታ።",
            image: artwork.onboardingSafety,
          },
        ]
      : [
            {
              title: "Know Their Day",
              text: "Little moments, meals, naps, and discoveries. Stay close to their day.",
              image: artwork.onboardingDay,
            },
            {
              title: "Stay Connected",
              text: "A little update. A reassuring message. Your daycare, always within reach.",
              image: artwork.onboardingConnection,
            },
            {
              title: "Safe & Supportive",
              text: "Trusted guardians and thoughtful care, all in one place.",
              image: artwork.onboardingSafety,
            },
          ];

  const slide = slides[index];
  return (
    <Page
      header={false}
      decorative
      contentStyle={{ paddingHorizontal: 32, paddingTop: 28 }}
    >
      <View style={{ alignItems: "flex-end", marginBottom: 16 }}>
        <LanguageSwitcher variant="compact" />
      </View>
      <MotionView key={index} style={{ flex: 1, justifyContent: "center" }}>
        <View
          style={{
            alignSelf: "center",
            width: Math.min(260, Math.max(0, width - 64)),
            aspectRatio: 1,
            borderRadius: 32,
            backgroundColor: "#fff",
            overflow: "hidden",
            marginBottom: 36,
            boxShadow: "0px 8px 20px rgba(35,39,52,0.06)",
          }}
        >
          <Image
            source={slide.image}
            style={{ width: "100%", height: "100%" }}
            resizeMode="contain"
          />
        </View>
        <Text size={29} weight="bold" style={{ textAlign: "center" }}>
          {slide.title}
        </Text>
        <Text
          color="#68707B"
          style={{
            textAlign: "center",
            marginTop: 16,
            lineHeight: 25,
            paddingHorizontal: 12,
          }}
        >
          {slide.text}
        </Text>
      </MotionView>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 8,
          marginVertical: 30,
        }}
      >
        {slides.map((_, i) => (
          <View
            key={i}
            style={{
              width: i === index ? 24 : 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: i === index ? "#061224" : "#CECED4",
            }}
          />
        ))}
      </View>
      {index === 2 ? (
        <View style={{ gap: 12 }}>
          <Button
            title={dict.auth.signIn}
            icon={ArrowRight}
            onPress={() => navigation.navigate("Login")}
          />
          <Button
            title={dict.auth.createAccount}
            variant="secondary"
            onPress={() => navigation.navigate("Register")}
          />
        </View>
      ) : (
        <Button
          title={dict.common.next}
          icon={ArrowRight}
          onPress={() => setIndex(index + 1)}
        />
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate("Login")}
        style={{ padding: 18, alignItems: "center" }}
      >
        <Text size={14} color="#727782">
          {locale === "am" ? "አካውንት አለዎት? " : "Already have an account? "}
          <Text size={14} weight="bold" color="#061224">
            {dict.auth.signIn}
          </Text>
        </Text>
      </Pressable>
    </Page>
  );
}

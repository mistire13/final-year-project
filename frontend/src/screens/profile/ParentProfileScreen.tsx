import { apiClient } from "../../api/client";
import React, { useState, useEffect } from "react";
import { View, Switch, ActivityIndicator, Platform, Share } from "react-native";
import { User } from "phosphor-react-native/src/icons/User";
import { Phone } from "phosphor-react-native/src/icons/Phone";
import { EnvelopeSimple } from "phosphor-react-native/src/icons/EnvelopeSimple";
import { ForkKnife } from "phosphor-react-native/src/icons/ForkKnife";
import { Sparkle } from "phosphor-react-native/src/icons/Sparkle";
import { DownloadSimple } from "phosphor-react-native/src/icons/DownloadSimple";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import {
  Page,
  Text,
  Card,
  Avatar,
  Field,
  Button,
  Notice,
  s,
} from "../../components/design/System";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { contactError } from "../../utils/contact";
import { updateMyProfile } from "../../api/parentApi";
import { translateApiError } from "../../i18n";

export function ParentProfileScreen({ navigation }: any) {
  const { user, refreshUser } = useAuth();
  const { dict, locale } = useLanguage();
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");

  // Meal Suggestions & Food Preferences (feature_design_plan_v2 §5.9)
  const [cuisine, setCuisine] = useState("");
  const [householdDiet, setHouseholdDiet] = useState("");
  const [aiConsent, setAiConsent] = useState(false);

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(()=>{apiClient.get('/notifications/preferences').then(({data})=>{setCuisine(data.food?.cuisine||'');setHouseholdDiet(data.food?.diet||'');setAiConsent(data.food?.ai_consent??false);}).catch(()=>setMessage(locale === "am" ? "የምግብ ምርጫዎችን መጫን አልተቻለም። ከማስተካከልዎ በፊት ግንኙነትዎን ያረጋግጡ።" : "Food preferences could not be loaded. Please reconnect before editing."));},[locale]);
  const handleSave = async () => {
    const valErr = contactError(name, phone, email, true);
    if (valErr) {
      setMessage(valErr);
      setSuccess(false);
      return;
    }

    setSaving(true);
    setMessage("");
    setSuccess(false);

    try {
      await apiClient.patch("/notifications/preferences",{food:{cuisine:cuisine.trim(),diet:householdDiet.trim(),ai_consent:aiConsent}});
      await updateMyProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
      });
      await refreshUser();
      setSuccess(true);
      setMessage(locale === "am" ? "መገለጫዎ እና የምግብ ምርጫዎችዎ በተሳካ ሁኔታ ተቀምጠዋል።" : "Your profile and food preferences have been saved successfully.");
    } catch (err: any) {
      setSuccess(false);
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message;
      setMessage(msg ? translateApiError(err, dict) : (locale === "am" ? "መገለጫዎን ማዘመን አልተቻለም። እባክዎ እንደገና ይሞክሩ።" : "Could not update profile. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    try {
      const exportPayload = {
        exported_at: new Date().toISOString(),
        user: { name, email, phone, role: user?.role },
        preferences: { cuisine, householdDiet, aiConsent },
        linked_children: user?.linked_children || [],
      };
      const jsonStr = JSON.stringify(exportPayload, null, 2);
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ankelba-data-${new Date().toISOString().split("T")[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setMessage(locale === "am" ? "የእርስዎ እና የልጅዎ መረጃ በተሳካ ሁኔታ ወርዷል።" : "Your account and child data has been exported successfully.");
        setSuccess(true);
      } else {
        await Share.share({
          title: locale === "am" ? "የአንቀልባ መረጃ" : "Ankelba Data Export",
          message: jsonStr,
        });
      }
    } catch {
      setSuccess(false);
      setMessage(locale === "am" ? "መረጃውን ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።" : "Could not export data. Please try again.");
    }
  };

  return (
    <Page title={dict.profile.parentInfo} back tabs activeTab="Profile">
      {/* Profile Header Card */}
      <Card style={{ alignItems: "center", marginBottom: 20, paddingVertical: 22 }}>
        <Avatar source={user?.photo_url ? {uri: user.photo_url} : undefined} initials={user?.name?.slice(0, 2)} size={88} />
        <Text size={22} weight="semibold" style={{ marginTop: 14 }}>
          {name}
        </Text>
        <Text size={13} color="#7E8793" style={{ marginTop: 2 }}>
          {user?.email || email} · {dict.common.relationships.parent}
        </Text>
      </Card>

      <Text size={13} color="#747B87" style={{ letterSpacing: locale === "am" ? 0 : 0.8, marginBottom: 10 }}>
        {dict.profile.appLanguage}
      </Text>
      <Card style={{ marginBottom: 20 }}>
        <LanguageSwitcher variant="full" />
      </Card>

      {/* Account Details */}
      <Text size={13} color="#747B87" style={{ letterSpacing: locale === "am" ? 0 : 0.8, marginBottom: 10 }}>
        {dict.profile.parentInfo}
      </Text>
      <Card style={{ marginBottom: 20 }}>
        <Field
          label={dict.biometric.fullName}
          icon={User}
          value={name}
          onChangeText={setName}
        />
        <Field
          label={dict.biometric.phone}
          icon={Phone}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <Field
          label={dict.auth.emailLabel}
          icon={EnvelopeSimple}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
      </Card>

      {/* Food Preferences & AI Guide Personalization (feature_design_plan_v2 §5.9) */}
      <Text size={13} color="#747B87" style={{ letterSpacing: 0.8, marginBottom: 10 }}>
        {locale === "am" ? "የቤተሰብ የምግብ እና የአመጋገብ ምርጫዎች" : "HOUSEHOLD FOOD & MEAL PREFERENCES"}
      </Text>
      <Card style={{ marginBottom: 20 }}>
        <Field
          label={locale === "am" ? "የምግብ አይነት እና የማብሰያ ዘይቤ" : "Cuisine & Cooking Style"}
          icon={ForkKnife}
          value={cuisine}
          onChangeText={setCuisine}
          placeholder={locale === "am" ? "ምሳሌ፦ የኢትዮጵያ ባህላዊ ምግብ፣ የጾም" : "e.g. Ethiopian traditional, Vegetarian, Mediterranean"}
        />
        <Field
          label={locale === "am" ? "የቤተሰብ የአመጋገብ ማስታወሻዎች" : "Household Dietary Notes"}
          icon={ForkKnife}
          value={householdDiet}
          onChangeText={setHouseholdDiet}
          placeholder={locale === "am" ? "ምሳሌ፦ ከለውዝ ነጻ፣ ትንሽ ጨው" : "e.g. Nut-free home, low sodium"}
        />

        <View style={[s.between, { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#EDEAE4" }]}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <View style={s.row}>
              <Sparkle size={16} color="#8A5A12" weight="fill" />
              <Text size={13} weight="semibold" style={{ marginLeft: 6 }}>
                {locale === "am" ? "የAI መመሪያ የምግብ ማስተካከያ" : "AI Guide Meal Personalization"}
              </Text>
            </View>
            <Text size={11} color="#78818D" style={{ marginTop: 3 }}>
              {locale === "am"
                ? "AIው የተቀመጠውን የልጅዎን ዕድሜ እና የአለርጂ/የምግብ ማስታወሻ እንዲጠቀም ይፍቀዱ። የልጅ እና የክፍል ስሞች አይካተቱም። ጥያቄዎ ግን መመሪያውን ሲጠቀሙ ይላካል።"
                : "Allow the AI provider to use your child's saved age and allergy/dietary notes. Names and classroom names are excluded. Your question itself is sent when you use the guide."}
            </Text>
          </View>
          <Switch
            accessibilityLabel={locale === "am" ? "የAI መመሪያ የምግብ ማስተካከያ" : "AI Guide meal personalization"}
            value={aiConsent}
            onValueChange={setAiConsent}
            trackColor={{ false: "#E3E2E5", true: "#061224" }}
            thumbColor="white"
          />
        </View>
      </Card>

      {message ? (
        <View style={{ marginBottom: 16 }}>
          <Notice tone={success ? "neutral" : "error"}>
            {message}
          </Notice>
        </View>
      ) : null}

      <Button
        title={saving ? dict.common.saving : dict.common.save}
        loading={saving}
        onPress={handleSave}
        style={{ marginTop: 8, marginBottom: 16 }}
      />

      {/* Data Sovereignty & Export */}
      <Card style={{ marginBottom: 28, paddingVertical: 14 }}>
        <Text size={13} weight="semibold" color="#10263D">
          {dict.portal.dataSovereigntyTitle}
        </Text>
        <Text size={12} color="#78818D" style={{ marginTop: 4, marginBottom: 12 }}>
          {dict.portal.dataSovereigntyBody}
        </Text>
        <Button
          title={dict.portal.downloadJsonArchive}
          icon={DownloadSimple}
          variant="secondary"
          onPress={handleExportData}
        />
      </Card>
    </Page>
  );
}

import React, { useState } from "react";
import { View } from "react-native";
import { EnvelopeSimple } from "phosphor-react-native/src/icons/EnvelopeSimple";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { LockKey } from "phosphor-react-native/src/icons/LockKey";
import {
  Page,
  Text,
  Field,
  Button,
  Notice,
} from "../../components/design/System";
import { apiClient } from "../../api/client";
import { useLanguage } from "../../context/LanguageContext";
import { translateApiError } from "../../i18n";

export function ForgotPasswordScreen({ navigation }: any) {
  const { dict, locale } = useLanguage();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [resendAt, setResendAt] = useState(0);

  async function submit() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFailed(true);
      setMessage(locale === "am" ? "እባክዎ ትክክለኛ ኢሜይል ያስገቡ።" : "Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await apiClient.post('/email/request-code', { email: email.trim(), purpose: 'reset' });
      setRequestId(data.request_id);
      setResendAt(Date.now() + data.resend_after * 1000);
      setFailed(false);
      setSubmitted(true);
      setMessage(
        locale === "am"
          ? "ኢሜይሉ ተመዝግቦ ከሆነ የ6 አሃዝ ኮድ ወደ ኢሜይልዎ ተልኳል።"
          : data.message,
      );
    } catch (err) {
      setFailed(true);
      setMessage(translateApiError(err, dict));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page header={false} title={dict.auth.resetPasswordTitle} back decorative>
      <View style={{ height: 50 }} />
      <View
        style={{
          alignSelf: "center",
          padding: 22,
          borderRadius: 50,
          backgroundColor: "#FFF0C9",
          marginBottom: 20,
        }}
      >
        <LockKey size={36} color="#7D621E" />
      </View>
      <Text size={28} weight="bold" style={{ textAlign: "center" }}>
        {dict.auth.resetPasswordTitle}
      </Text>
      <Text color="#737781" style={{ textAlign: "center", marginVertical: 14 }}>
        {dict.auth.resetPasswordSubtitle}
      </Text>
      <Field
        label={dict.auth.emailLabel}
        icon={EnvelopeSimple}
        value={email}
        editable={!submitted}
        onChangeText={(v) => {
          setEmail(v);
          setMessage("");
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        placeholder={dict.auth.emailPlaceholder}
      />
      {message ? (
        <Notice tone={failed ? "error" : "success"}>{message}</Notice>
      ) : null}

      {!submitted ? (
        <>
          <Button
            title={dict.auth.sendResetCode}
            icon={ArrowRight}
            onPress={submit}
            loading={busy}
          />
          <Button
            title={dict.auth.backToLogin}
            variant="secondary"
            onPress={() => navigation.navigate("Login")}
            style={{ marginTop: 12 }}
          />
        </>
      ) : (
        <>
          <Button
            title={dict.auth.otpTitle}
            icon={ArrowRight}
            onPress={() => navigation.navigate("OTP", { email, requestId, resendAt })}
            style={{ marginTop: 12 }}
          />
          <Button
            title={dict.auth.backToLogin}
            variant="secondary"
            onPress={() => navigation.navigate("Login")}
            style={{ marginTop: 10 }}
          />
        </>
      )}
    </Page>
  );
}

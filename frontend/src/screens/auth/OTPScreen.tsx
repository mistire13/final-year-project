import React, { useEffect, useState } from "react";
import { View, TextInput, Pressable } from "react-native";
import { LockKey } from "phosphor-react-native/src/icons/LockKey";
import { ArrowRight } from "phosphor-react-native/src/icons/ArrowRight";
import { CheckCircle } from "phosphor-react-native/src/icons/CheckCircle";
import { Eye } from "phosphor-react-native/src/icons/Eye";
import { EyeSlash } from "phosphor-react-native/src/icons/EyeSlash";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { Page, Text, Button, Notice, Field, Card, s, IconButton } from "../../components/design/System";
import { apiClient } from "../../api/client";
import { useLanguage } from "../../context/LanguageContext";
import { translateApiError } from "../../i18n";

export function OTPScreen({ navigation, route }: any) {
  const { dict, locale, t } = useLanguage();
  const initialEmail = route?.params?.email || "";
  const [requestId, setRequestId] = useState(route?.params?.requestId || '');
  const [resendAt, setResendAt] = useState(route?.params?.resendAt || 0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const cooldown = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleResetPassword = async () => {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError(locale === "am" ? "በኢሜይል የደረሰዎትን ኮድ ያስገቡ።" : "Enter the code from your email.");
      return;
    }
    if (!newPassword || newPassword.length < 12) {
      setError(locale === "am" ? "አዲሱ የይለፍ ቃል ቢያንስ 12 ፊደል መሆን አለበት።" : "New password must be at least 12 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(locale === "am" ? "የይለፍ ቃሎቹ አይመሳሰሉም፤ እባክዎ ደግመው ያስገቡ።" : "Passwords do not match. Please re-enter.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiClient.post('/email/confirm-code', {
        ...(requestId ? { request_id: requestId } : {}),
        ...(initialEmail ? { email: initialEmail.trim().toLowerCase() } : {}),
        code: trimmedToken,
        new_password: newPassword,
      });

      setSuccess(true);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Invalid or expired verification code. Request a new code.";
      setError(translateApiError(msg, dict));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title={dict.auth.resetPasswordTitle} back decorative>
      <View style={{ alignItems: "center", paddingTop: 20, marginBottom: 20 }}>
        <View
          style={{
            padding: 18,
            borderRadius: 40,
            backgroundColor: "#FFF0C9",
            marginBottom: 16,
          }}
        >
          <LockKey size={34} color="#7D621E" />
        </View>
        <Text size={26} weight="bold" style={{ textAlign: "center", color: "#10263D" }}>
          {dict.auth.resetPasswordTitle}
        </Text>
        <Text color="#747984" style={{ textAlign: "center", marginTop: 8, maxWidth: 320, fontSize: 13, lineHeight: 18 }}>
          {initialEmail
            ? t("auth.otpSubtitle", { email: initialEmail })
            : dict.auth.otpCodeLabel}
        </Text>
      </View>

      {success ? (
        <Card style={{ padding: 24, alignItems: "center", backgroundColor: "#F2F9F5", borderColor: "#BCE3CB" }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: "#E6F4EA",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <CheckCircle size={36} color="#1E7E34" weight="fill" />
          </View>
          <Text size={20} weight="bold" color="#10263D" style={{ textAlign: "center" }}>
            {locale === "am" ? "የይለፍ ቃሉ ተቀይሯል!" : "Password Reset Complete!"}
          </Text>
          <Text size={13} color="#55606E" style={{ textAlign: "center", marginTop: 8, lineHeight: 19 }}>
            {locale === "am" ? "አሁን በአዲሱ የይለፍ ቃልዎ መግባት ይችላሉ።" : "Your account credentials have been securely updated. You can now sign in to your daycare parent account."}
          </Text>
          <Button
            title={dict.auth.signIn}
            icon={ArrowRight}
            onPress={() => navigation.navigate("Login")}
            style={{ marginTop: 20, width: "100%" }}
          />
        </Card>
      ) : (
        <Card style={{ padding: 20 }}>
          {/* Recovery Token Field */}
          <Text weight="semibold" size={13} style={{ marginBottom: 6, color: "#10263D" }}>
            {dict.auth.otpCodeLabel} *
          </Text>
          <View style={[s.inputWrap, { marginBottom: 16 }]}>
            <ShieldCheck size={20} color="#737984" />
            <TextInput
              accessibilityLabel="Reset Token or Verification Code"
              placeholder={requestId ? '123456' : 'Recovery token'}
              keyboardType={requestId ? 'number-pad' : 'default'}
              maxLength={requestId ? 6 : undefined}
              autoComplete="one-time-code"
              placeholderTextColor="#9295A1"
              style={s.input}
              value={token}
              onChangeText={(v) => {
                setToken(v);
                setError("");
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* New Password */}
          <Text weight="semibold" size={13} style={{ marginBottom: 6, color: "#10263D" }}>
            {dict.auth.newPasswordLabel} *
          </Text>
          <View style={[s.inputWrap, { marginBottom: 16 }]}>
            <TextInput
              accessibilityLabel={dict.auth.newPasswordLabel}
              placeholder={dict.auth.newPasswordLabel}
              placeholderTextColor="#9295A1"
              style={s.input}
              value={newPassword}
              onChangeText={(v) => {
                setNewPassword(v);
                setError("");
              }}
              secureTextEntry={!showPassword}
              autoComplete="new-password"
            />
            <IconButton
              icon={showPassword ? Eye : EyeSlash}
              label={showPassword ? (locale === "am" ? "የይለፍ ቃል ደብቅ" : "Hide password") : (locale === "am" ? "የይለፍ ቃል አሳይ" : "Show password")}
              onPress={() => setShowPassword(!showPassword)}
            />
          </View>

          {/* Confirm New Password */}
          <Text weight="semibold" size={13} style={{ marginBottom: 6, color: "#10263D" }}>
            {dict.auth.confirmPasswordLabel} *
          </Text>
          <View style={[s.inputWrap, { marginBottom: 18 }]}>
            <TextInput
              accessibilityLabel={dict.auth.confirmPasswordLabel}
              placeholder={dict.auth.confirmPasswordLabel}
              placeholderTextColor="#9295A1"
              style={s.input}
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                setError("");
              }}
              secureTextEntry={!showPassword}
              autoComplete="new-password"
            />
          </View>

          {error ? (
            <View style={{ marginBottom: 16 }}>
              <Notice tone="error">{error}</Notice>
            </View>
          ) : null}

          <Button
            title={busy ? dict.common.saving : dict.auth.verifyAndContinue}
            icon={busy ? undefined : ArrowRight}
            loading={busy}
            disabled={!token.trim() || !newPassword || !confirmPassword}
            onPress={handleResetPassword}
          />

          <Button
            title={dict.auth.backToLogin}
            variant="secondary"
            onPress={() => navigation.navigate("Login")}
            style={{ marginTop: 12 }}
          />
          {!!initialEmail && <Button title={cooldown ? `${dict.auth.resendCode} (${cooldown}s)` : dict.auth.resendCode} variant="secondary"
            disabled={busy || cooldown > 0} style={{ marginTop: 12 }} onPress={async () => {
              setBusy(true); setError('');
              try {
                const { data } = await apiClient.post('/email/request-code', { email: initialEmail, purpose: 'reset' });
                setRequestId(data.request_id); setToken(''); setResendAt(Date.now() + data.resend_after * 1000);
              } catch (e: any) { setError(translateApiError(e?.response?.data?.message || dict.errors.serverError, dict)); }
              finally { setBusy(false); }
            }} />}

          <Text
            size={12}
            color="#808691"
            style={{ textAlign: "center", marginTop: 16, lineHeight: 17 }}
          >
            {locale === "am"
              ? "መለያዎን በቀጥታ ማደስ ይፈልጋሉ? የዴይኬር አስተዳዳሪዎ ከማዕከሉ ቢሮ የይለፍ ቃልዎን ሊያዘምንልዎ ይችላል።"
              : "Need a direct account reset? Your daycare administrator can also update your credentials from the center office."}
          </Text>
        </Card>
      )}
    </Page>
  );
}

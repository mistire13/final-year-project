import React, { useState } from "react";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useLanguage } from "../context/LanguageContext";
import { validatePasswordChange } from "../utils/password";
import { EmailSettings } from "./EmailAccess.web";
import { apiError } from "./api";
import { Button, Card, PasswordInput } from "./ui.web";

interface AccountSecurityProps {
  actor?: { name?: string; email?: string; role?: string; [key: string]: any } | null;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<unknown>;
  onPasswordChanged: (message: string) => void;
  includeEmailSettings?: boolean;
}

export function AccountSecurity({
  actor,
  onChangePassword,
  onPasswordChanged,
  includeEmailSettings = false,
}: AccountSecurityProps) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const roleLabel =
    actor?.role === "super_admin"
      ? (isAm ? "ዋና የመድረክ አስተዳዳሪ" : "Platform Super Admin")
      : actor?.role === "admin"
        ? dict.portal.topbar.adminRole
        : dict.portal.topbar.caregiverRole;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validatePasswordChange(
      currentPassword,
      newPassword,
      confirmPassword,
      locale,
    );
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onPasswordChanged(
        isAm
          ? "የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል። ለደህንነት ሲባል በአዲሱ የይለፍ ቃልዎ እንደገና ይግቡ።"
          : "Password changed successfully. Please sign in with your new password.",
      );
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, width: "100%" }}>
      <Card title={isAm ? "የአካውንት ቋንቋ እና መረጃ" : "Account & Display Language"}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div>
            {actor?.name && <div style={{ fontWeight: 700, fontSize: 16, color: "#10263B" }}>{actor.name}</div>}
            {actor?.email && <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 2 }}>{actor.email}</div>}
            {actor?.role && <div style={{ fontSize: 13, color: "#417B61", fontWeight: 700, marginTop: 4 }}>{roleLabel}</div>}
            <p style={{ margin: "8px 0 0", fontSize: 14, color: "var(--muted)" }}>
              {dict.common.languageHint}
            </p>
          </div>
          <LanguageSwitcher variant="web-pill" />
        </div>
      </Card>

      <Card title={dict.profile.changePassword}>
        <p style={{ marginTop: 0, fontSize: 14, color: "var(--muted)" }}>
          {isAm
            ? "አዲሱ የይለፍ ቃል ቢያንስ 8 ፊደላት ሊኖሩት ይገባል። ከተቀየረ በኋላ በአዲሱ የይለፍ ቃልዎ እንደገና ይግቡ።"
            : "Choose a strong password of at least 8 characters. Active sessions will be refreshed by signing in again."}
        </p>
        <form onSubmit={handleSubmit} className="email-verification-form">
          <label>
            {dict.profile.currentPassword}
            <PasswordInput
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setError("");
              }}
              placeholder={dict.profile.currentPassword}
              required
            />
          </label>
          <label>
            {dict.auth.newPasswordLabel}
            <PasswordInput
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setError("");
              }}
              placeholder={dict.auth.newPasswordLabel}
              minLength={8}
              required
            />
          </label>
          <label>
            {dict.auth.confirmPasswordLabel}
            <PasswordInput
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError("");
              }}
              placeholder={dict.auth.confirmPasswordLabel}
              minLength={8}
              required
            />
          </label>
          {error && <div className="p-error" role="alert">{error}</div>}
          <div className="email-actions">
            <Button type="submit" disabled={busy}>
              {busy ? dict.common.saving : dict.profile.changePassword}
            </Button>
          </div>
        </form>
      </Card>

      {includeEmailSettings && <EmailSettings />}
    </div>
  );
}


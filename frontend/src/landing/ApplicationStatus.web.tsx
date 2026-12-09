import React, { useState } from "react";
import { portalApi, apiError } from "../portal/api";
import { dateLabel } from "../portal/subscriptions";
import { Button, Icon, Badge, PasswordInput } from "../portal/ui.web";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import ContactAdminModal, { ContactAdminContext } from "./ContactAdminModal.web";
import "./landing.css";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

export default function ApplicationStatus() {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [contactContext, setContactContext] = useState<ContactAdminContext | null>(null);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setBusy(true);
    try {
      const data = await portalApi.applicationStatus(email, password);
      setResult(data);
      setPassword("");
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const isApproved = result && (result.status === "active" || result.status === "approved");
  const isPending = result && result.status === "pending";
  const isRejected = result && result.status === "rejected";
  const isDeleted = result && result.status === "deleted";
  const isSuspended = result && (result.status === "suspended" || isDeleted);

  return (
    <div className="landing-container" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Navigation Header */}
      <header className="landing-nav">
        <a className="landing-brand" href="/" aria-label="Ankelba Home">
          <img src={logo} alt="Ankelba Logo" className="landing-brand-logo" />
          <div className="landing-brand-text">
            <strong>Ankelba</strong>
            <span>{dict.landing.brandTagline}</span>
          </div>
        </a>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <LanguageSwitcher variant="web-pill" />
          <Button variant="secondary" onClick={() => { window.location.href = "/"; }}>
            {dict.landing.returnHome}
          </Button>
          <Button variant="primary" onClick={() => { window.location.href = "/admin/login"; }}>
            {dict.landing.navPortal}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: "620px", margin: "3.5rem auto", padding: "0 1.5rem", width: "100%", flex: 1 }}>
        <div className="status-card-box">
          <div style={{ marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="landing-badge">
              <Icon name="file" size={14} /> {dict.landing.applicationBadge}
            </span>
          </div>

          <h1 style={{ fontSize: "1.85rem", fontWeight: 700, margin: "0 0 0.5rem 0", color: "var(--ankelba-navy)" }}>
            {dict.landing.applicationStatusTitle}
          </h1>
          <p style={{ color: "var(--ankelba-muted)", fontSize: "0.95rem", marginBottom: "2rem" }}>
            {dict.landing.applicationStatusSubtitle}
          </p>

          {error && (
            <div className="error-banner" role="alert" style={{ marginBottom: "1.5rem" }}>
              <Icon name="alert" size={18} />
              <span>{error}</span>
            </div>
          )}

          {!result ? (
            <form onSubmit={check}>
              <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                <label htmlFor="application-email" style={{ display: "block", fontSize: "15px", fontWeight: 700, marginBottom: "6px", color: "var(--ankelba-navy)" }}>
                  {dict.landing.directorEmail}
                </label>
                <input
                  id="application-email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="director@yourdaycare.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="landing-input"
                />
              </div>

              <div className="form-group" style={{ marginBottom: "1.75rem" }}>
                <label htmlFor="application-password" style={{ display: "block", fontSize: "15px", fontWeight: 700, marginBottom: "6px", color: "var(--ankelba-navy)" }}>
                  {dict.auth.passwordLabel}
                </label>
                <PasswordInput
                  id="application-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="landing-input"
                />
              </div>

              <Button
                type="submit"
                disabled={busy}
                variant="primary"
                style={{ width: "100%", justifyContent: "center" }}
              >
                {busy ? dict.common.loading : dict.landing.navStatus}
              </Button>
              <div style={{ textAlign: "center", marginTop: "1rem" }}>
                <button
                  type="button"
                  onClick={() =>
                    setContactContext({
                      category: "registration_help",
                      senderEmail: email.trim() || undefined,
                      sourcePage: "/application-status",
                    })
                  }
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2d7a58",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  {isAm ? "ጥያቄ አለዎት? ዋና አስተዳዳሪን ያነጋግሩ" : "Need help with your registration or payment? Contact Platform Admin"}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ textAlign: "center", paddingTop: "0.5rem" }}>
              {/* Status Icon */}
              <div style={{ marginBottom: "1.25rem" }}>
                {isApproved && (
                  <div style={{ display: "inline-flex", padding: "16px", borderRadius: "50%", background: "#EDF7ED", color: "#2E7D32" }}>
                    <Icon name="checkCircle" size={44} />
                  </div>
                )}
                {isPending && (
                  <div style={{ display: "inline-flex", padding: "16px", borderRadius: "50%", background: "#FEF7E6", color: "#B7791F" }}>
                    <Icon name="clock" size={44} />
                  </div>
                )}
                {isRejected && (
                  <div style={{ display: "inline-flex", padding: "16px", borderRadius: "50%", background: "#FDECEE", color: "#C2185B" }}>
                    <Icon name="alert" size={44} />
                  </div>
                )}
                {isSuspended && (
                  <div style={{ display: "inline-flex", padding: "16px", borderRadius: "50%", background: "#FDECEE", color: "#C2185B" }}>
                    <Icon name="lock" size={44} />
                  </div>
                )}
              </div>

              <h2 style={{ fontSize: "1.5rem", fontWeight: 800, margin: "0 0 0.5rem 0", color: "var(--ankelba-navy)" }}>
                {result.daycare_name || result.name}
              </h2>

              <div style={{ marginBottom: "1.25rem" }}>
                {isApproved && <Badge value={dict.landing.statusPage.approvedBadge} tone="green" />}
                {isPending && <Badge value={dict.landing.statusPage.underReviewBadge} tone="amber" />}
                {isRejected && <Badge value={dict.landing.statusPage.rejectedBadge} tone="red" />}
                {isSuspended && <Badge value={isDeleted ? dict.landing.statusPage.deletedBadge : dict.landing.statusPage.suspendedBadge} tone="red" />}
              </div>

              {/* Status Message */}
              <div style={{ background: "#FAF8EF", borderRadius: "12px", border: "1px solid #EAE7DD", padding: "1.25rem", margin: "1rem 0 1.75rem", textAlign: "left" }}>
                <p style={{ margin: 0, fontSize: "0.95rem", color: "#374151", lineHeight: 1.6 }}>
                  {isApproved && dict.landing.statusPage.approvedMessage}
                  {isPending && dict.landing.statusPage.pendingMessage}
                  {isRejected && (
                    <>
                      <strong>{dict.landing.statusPage.rejectedPrefix}</strong>{" "}
                      {result.review_reason || dict.landing.statusPage.rejectedFallback}
                    </>
                  )}
                  {isSuspended && (
                    isDeleted ? dict.landing.statusPage.deletedText : dict.landing.statusPage.suspendedText
                  )}
                </p>

                
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
                {isApproved && (
                  <Button
                    variant="primary"
                    onClick={() => { window.location.href = "/admin/login"; }}
                  >
                    {dict.landing.statusPage.signInWorkspace}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() =>
                    setContactContext({
                      category: isPending ? "manual_verification" : isRejected ? "refund_request" : "registration_help",
                      senderEmail: email.trim() || undefined,
                      daycareName: result.daycare_name || result.name || undefined,
                      sourcePage: "/application-status",
                      metadata: { application_status: result.status },
                    })
                  }
                >
                  <Icon name="message" size={16} />{" "}
                  {isAm ? "ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Admin"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setResult(null)}
                >
                  {dict.landing.statusPage.checkAnother}
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
      <ContactAdminModal open={!!contactContext} context={contactContext || undefined} onClose={() => setContactContext(null)} />

      {/* Footer */}
      <footer style={{ padding: "2rem", borderTop: "1px solid var(--ankelba-border)", textAlign: "center", color: "var(--ankelba-muted)", fontSize: "0.85rem" }}>
        © {new Date().getFullYear()} {dict.common.appName} · {dict.landing.downloadPage.footerRight}
      </footer>
    </div>
  );
}

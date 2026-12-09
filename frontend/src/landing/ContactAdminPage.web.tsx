import React from "react";
import { Button, Icon } from "../portal/ui.web";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { ContactAdminContext, ContactAdminForm, SupportCategory } from "./ContactAdminModal.web";
import "./landing.css";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

export default function ContactAdminPage() {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";

  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const rawCategory = params?.get("category") || "general";
  const validCategories: SupportCategory[] = [
    "failed_payment",
    "manual_verification",
    "refund_request",
    "registration_help",
    "subscription_billing",
    "general",
  ];
  const category = validCategories.includes(rawCategory as SupportCategory)
    ? (rawCategory as SupportCategory)
    : "general";

  const context: ContactAdminContext = {
    category,
    senderEmail: params?.get("email") || undefined,
    daycareName: params?.get("daycare") || undefined,
    paymentReference: params?.get("ref") || undefined,
    sourcePage: "/contact",
  };

  return (
    <div className="landing-container" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header className="landing-nav">
        <a className="landing-brand" href="/" aria-label="Ankelba Home">
          <img src={logo} alt="Ankelba Logo" className="landing-brand-logo" />
          <div className="landing-brand-text">
            <strong>{dict.common.appName}</strong>
            <span>{dict.landing.brandTagline}</span>
          </div>
        </a>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <LanguageSwitcher variant="web-pill" />
          <Button variant="secondary" onClick={() => { window.location.href = "/"; }}>
            {dict.landing.returnHome}
          </Button>
          <Button variant="primary" onClick={() => { window.location.href = "/application-status"; }}>
            {dict.landing.navStatus}
          </Button>
        </div>
      </header>

      <main style={{ maxWidth: 740, margin: "3rem auto", padding: "0 1.5rem", width: "100%", flex: 1 }}>
        <div className="status-card-box">
          <div style={{ marginBottom: "1rem", display: "flex", alignItems: "center", gap: 8 }}>
            <span className="landing-badge">
              <Icon name="message" size={14} /> {isAm ? "የድጋፍ መስመር" : "Platform Support"}
            </span>
          </div>
          <h1 style={{ fontSize: "1.85rem", fontWeight: 700, margin: "0 0 0.5rem 0", color: "var(--ankelba-navy)" }}>
            {isAm ? "የአንቀልባ ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Administrator"}
          </h1>
          <p style={{ color: "var(--ankelba-muted)", fontSize: "0.95rem", marginBottom: "1.75rem", lineHeight: 1.55 }}>
            {isAm
              ? "ያልተረጋገጡ ክፍያዎች፣ ወደ እጅ ግምገማ የተላኩ ምዝገባዎች፣ የክፍያ ተመላሽ ወይም የዴይኬር አካውንት ጥያቄዎች ካሉዎት ከታች ይጻፉልን።"
              : "Need help with a failed transaction, manual verification review, refund inquiry, or daycare registration? Send a message directly to the Platform Admin team."}
          </p>
          <ContactAdminForm context={context} />
        </div>
      </main>

      <footer style={{ padding: "2rem", borderTop: "1px solid var(--ankelba-border)", textAlign: "center", color: "var(--ankelba-muted)", fontSize: "0.85rem" }}>
        © {new Date().getFullYear()} {dict.common.appName} · {dict.landing.downloadPage.footerRight}
      </footer>
    </div>
  );
}


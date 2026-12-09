import React, { useState } from "react";
import { Icon } from "../portal/ui.web";
import { useLanguage } from "../context/LanguageContext";
import "./landing-footer.css";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

export default function LandingFooter({ onRegister, onBackToTop }: { onRegister: (daycareName: string) => void; onBackToTop: () => void }) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [daycareName, setDaycareName] = useState("");
  return (
    <footer className="ankelba-site-footer" aria-label="Ankelba footer">
      <div className="footer-wordmark" aria-hidden="true"><img src={logo} alt="" /><span>Ankelba</span></div>
      <div className="footer-surface">
        <div className="footer-main">
          <div className="footer-intro"><span className="footer-brand-line" aria-hidden="true" /><h2>{dict.landing.heroTitleLine1}<br />{dict.landing.heroTitleLine2}</h2><p>{dict.landing.heroSubtitle}</p></div>
          <nav className="footer-links" aria-label={dict.landing.footer.exploreHeading}><h3>{dict.landing.footer.exploreHeading}</h3><a href="#why-ankelba">{dict.landing.navWhyAnkelba}</a><a href="#features">{dict.landing.navFeatures}</a><a href="#a-day-together">{dict.landing.navHowItWorks}</a><a href="#for-everyone">{dict.landing.footer.familiesStaffLink}</a><a href="#questions">{dict.landing.commonQuestionsTitle}</a></nav>
          <nav className="footer-links" aria-label={dict.landing.footer.accessHeading}><h3>{dict.landing.footer.accessHeading}</h3><a href="/pricing">{dict.landing.navPricing}</a><a href="/download">{dict.landing.downloadAppBtn}</a><a href="/admin/login">{dict.landing.navPortal}</a><a href="/application-status">{dict.landing.navStatus}</a><a href="/contact">{isAm ? "ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Admin"}</a></nav>
          <div className="footer-registration"><div className="footer-color-dots" aria-hidden="true"><span /><span /><span /></div><h3>{dict.landing.footer.registerTitle}</h3><p>{dict.landing.footer.registerSubtitle}</p><form onSubmit={event => { event.preventDefault(); onRegister(daycareName.trim()); }}><label htmlFor="footer-daycare-name">{dict.landing.footer.daycareNameLabel}</label><div className="footer-form-field"><input id="footer-daycare-name" name="organization" autoComplete="organization" placeholder={dict.landing.footer.daycareNamePlaceholder} required maxLength={200} value={daycareName} onChange={event => setDaycareName(event.target.value)} /><button type="submit">{dict.landing.footer.continueBtn} <Icon name="arrow" size={19} /></button></div></form></div>
        </div>
        <div className="footer-bottom"><p>© {new Date().getFullYear()} {dict.common.appName}. {dict.landing.footer.copyright}</p><div><a href="/super-admin">{dict.emailAccess.superAdminLink}</a><button type="button" onClick={onBackToTop}>{dict.landing.footer.backToTop} <span><Icon name="arrow" size={16} /></span></button></div></div>
      </div>
    </footer>
  );
}

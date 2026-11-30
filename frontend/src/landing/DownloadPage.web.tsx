import React, { useEffect, useState } from "react";
import "./download.css";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

function formatApkSize(bytes: number | null, fallback = "65.9 MB"): string {
  if (!bytes || bytes <= 0) return fallback;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DownloadPage() {
  const { dict, locale } = useLanguage();
  const [downloadHref, setDownloadHref] = useState("/Ankelba-Parent-v1.0.0.apk");
  const [sizeText, setSizeText] = useState("65.9 MB");
  const [apkAvailable, setApkAvailable] = useState(true);
  const [isExternal, setIsExternal] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/app-release.json", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((info) => {
        if (!active || !info) return;
        if (typeof info.available === "boolean") setApkAvailable(info.available);
        if (typeof info.downloadUrl === "string" && info.downloadUrl) setDownloadHref(info.downloadUrl);
        if (typeof info.external === "boolean") setIsExternal(info.external);
        if (typeof info.sizeBytes === "number" && info.sizeBytes > 0) {
          setSizeText(formatApkSize(info.sizeBytes));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <div className="download-page">
      <header className="download-header">
        <a href="/" className="download-brand">
          <img src={logo} alt="Ankelba Emblem" className="download-brand-logo" />
          <div className="download-brand-text">
            <strong>{dict.common.appName}</strong>
            <span>{dict.landing.brandTagline}</span>
          </div>
        </a>
        <div className="download-nav-actions">
          <LanguageSwitcher variant="web-pill" />
          <a href="/" className="download-nav-link">{dict.tabs.Home}</a>
          <a href="/admin/login" className="download-nav-btn">{dict.landing.navPortal}</a>
        </div>
      </header>

      <main className="download-main">
        {/* Hero Section */}
        <section className="download-hero">
          <div className="download-hero-content">
            <span className="download-tag">{dict.landing.downloadAppTitle} · Android</span>
            <h1 className="download-hero-title">
              {dict.landing.heroTitle}
            </h1>
            <p className="download-hero-desc">
              {dict.landing.heroSubtitle}
            </p>
            <div className="download-action-group">
              {apkAvailable ? (
                <a
                  href={downloadHref}
                  download={isExternal ? undefined : "Ankelba-Parent-v1.0.0.apk"}
                  rel={isExternal ? "noopener noreferrer" : undefined}
                  className="btn-download-primary"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  {locale === "am" ? "የአንድሮይድ መተግበሪያ አውርድ (APK)" : "Download Android APK"}
                </a>
              ) : (
                <span className="btn-download-primary" style={{ opacity: 0.65, cursor: "not-allowed" }}>
                  {locale === "am" ? "የአንድሮይድ ፋይል በመዘጋጀት ላይ ነው" : "APK package is being published"}
                </span>
              )}
              <a href="/" className="btn-download-secondary">
                {dict.common.back}
              </a>
            </div>
          </div>

          <aside className="download-specs-card">
            <h3 className="download-specs-heading">{dict.landing.downloadPage.specsTitle}</h3>
            <div className="download-spec-row">
              <span className="download-spec-label">{dict.landing.downloadPage.packageNameLabel}</span>
              <span className="download-spec-value">com.ankelba.app</span>
            </div>
            <div className="download-spec-row">
              <span className="download-spec-label">{dict.landing.downloadPage.versionLabel}</span>
              <span className="download-spec-value">{dict.landing.downloadPage.versionValue}</span>
            </div>
            <div className="download-spec-row">
              <span className="download-spec-label">{dict.landing.downloadPage.sizeLabel}</span>
              <span className="download-spec-value">{sizeText}</span>
            </div>
            <div className="download-spec-row">
              <span className="download-spec-label">{dict.landing.downloadPage.archLabel}</span>
              <span className="download-spec-value">ARM64, ARMv7 & x86_64</span>
            </div>
            <div className="download-spec-row">
              <span className="download-spec-label">{dict.landing.downloadPage.compatLabel}</span>
              <span className="download-spec-value">{dict.landing.downloadPage.compatValue}</span>
            </div>
            <div className="download-spec-row">
              <span className="download-spec-label">{dict.landing.downloadPage.securityLabel}</span>
              <span className="download-spec-value">{dict.landing.downloadPage.securityValue}</span>
            </div>
          </aside>
        </section>

        {/* Feature Grid */}
        <section className="download-features-grid">
          <div className="feature-box">
            <div className="feature-box-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
            </div>
            <h3 className="feature-box-title">{dict.landing.downloadPage.feat1Title}</h3>
            <p className="feature-box-desc">
              {dict.landing.downloadPage.feat1Desc}
            </p>
          </div>

          <div className="feature-box">
            <div className="feature-box-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <h3 className="feature-box-title">{dict.landing.downloadPage.feat2Title}</h3>
            <p className="feature-box-desc">
              {dict.landing.downloadPage.feat2Desc}
            </p>
          </div>

          <div className="feature-box">
            <div className="feature-box-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <h3 className="feature-box-title">{dict.landing.downloadPage.feat3Title}</h3>
            <p className="feature-box-desc">
              {dict.landing.downloadPage.feat3Desc}
            </p>
          </div>
        </section>

        {/* Installation Instructions */}
        <section className="download-instructions">
          <h2 className="instructions-title">{dict.landing.downloadPage.installTitle}</h2>
          <p className="instructions-subtitle">{dict.landing.downloadPage.installSubtitle}</p>
          <div className="instructions-steps">
            <div className="instruction-step">
              <span className="step-num">1</span>
              <div className="step-content">
                <h4>{dict.landing.downloadPage.step1Title}</h4>
                <p>{dict.landing.downloadPage.step1Desc}</p>
              </div>
            </div>

            <div className="instruction-step">
              <span className="step-num">2</span>
              <div className="step-content">
                <h4>{dict.landing.downloadPage.step2Title}</h4>
                <p>{dict.landing.downloadPage.step2Desc}</p>
              </div>
            </div>

            <div className="instruction-step">
              <span className="step-num">3</span>
              <div className="step-content">
                <h4>{dict.landing.downloadPage.step3Title}</h4>
                <p>{dict.landing.downloadPage.step3Desc}</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="download-footer">
        <span>© {new Date().getFullYear()} {dict.common.appName}. {dict.landing.footer.copyright}</span>
        <span>{dict.landing.downloadPage.footerRight}</span>
      </footer>
    </div>
  );
}


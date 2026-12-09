import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { apiError, portalApi } from "../portal/api";
import { Icon } from "../portal/ui.web";
import { Cycle, PackageOffer, packageBenefits, offerPrice, packageComparisonRows, packageComparisonValue } from "../portal/subscriptions";
import HeroAtmosphere from "./HeroAtmosphere.web";
import PublicNavMenu from "./PublicNavMenu.web";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import "./landing.css";
import "./pricing.css";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

export type PricingPageProps = {
  onChoose: (offer: PackageOffer, cycle: Cycle) => void;
  checkout?: React.ReactNode;
  selectedTerms?: { offer: PackageOffer; cycle: Cycle };
  onBackToPlans?: () => void;
  checkoutStage?: "payment" | "application" | "submitted";
};

const periods: { code: Cycle; name: string; months: number; description: string; icon: string }[] = [
  { code: "monthly", name: "Monthly", months: 1, description: "Pay for one month of access.", icon: "leaf" },
  { code: "six_month", name: "6 months", months: 6, description: "Pay once for six months of access.", icon: "calendar" },
  { code: "annual", name: "Annual", months: 12, description: "Pay once for twelve months of access.", icon: "sparkles" },
];

function amount(value: string | null | undefined) {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function birr(value: number) {
  return value.toLocaleString("en-ET", { maximumFractionDigits: 2 });
}

function PlanArtwork({ premium }: { premium: boolean }) {
  return <div className={`pricing-plan-art ${premium ? "pricing-plan-art-premium" : ""}`} aria-hidden="true">
    <div className="pricing-art-orbit" />
    <span className="pricing-art-leaf"><Icon name="leaf" size={27} /></span>
    <span className="pricing-art-heart"><Icon name="heart" size={22} /></span>
    <span className="pricing-art-spark"><Icon name="sparkles" size={25} /></span>
    <div className="pricing-art-house"><Icon name="building" size={43} /><span /><span /></div>
  </div>;
}

export default function PricingPage({ onChoose, checkout, selectedTerms, onBackToPlans, checkoutStage = "payment" }: PricingPageProps) {
  const { dict, locale } = useLanguage();
  const pe = dict.landing.pricingExtra;
  const reduce = useReducedMotion();
  const [offers, setOffers] = useState<PackageOffer[]>([]);
  const [selectedCode, setSelectedCode] = useState<PackageOffer["code"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const contentHeading = useRef<HTMLHeadingElement>(null);
  const contentSection = useRef<HTMLElement>(null);
  const inCheckout = checkout != null;
  const selected = offers.find(offer => offer.code === selectedCode);
  const stage = inCheckout ? (checkoutStage === "application" ? 2 : 3) : selected ? 1 : 0;
  const focusStage = inCheckout ? `${stage}:${checkoutStage}` : String(stage);
  const previousStage = useRef(focusStage);

  useEffect(() => {
    if (inCheckout) return;
    let active = true;
    setLoading(true);
    setError("");
    portalApi.packages().then((catalog: PackageOffer[]) => {
      if (active) setOffers(catalog.filter(offer => offer.code === "standard" || offer.code === "premium").sort((a, b) => a.code === b.code ? 0 : a.code === "standard" ? -1 : 1));
    }).catch(reason => { if (active) setError(apiError(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt, inCheckout]);

  useEffect(() => {
    if (previousStage.current === focusStage) return;
    previousStage.current = focusStage;
    const heading = contentHeading.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    contentSection.current?.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "start" });
  }, [focusStage, reduce]);

  const summary = selectedTerms?.offer ?? selected;
  const activePeriod = periods.find(period => period.code === selectedTerms?.cycle);
  const summaryAmount = selectedTerms ? amount(offerPrice(selectedTerms.offer, selectedTerms.cycle)) : null;

  return <div className="ankelba-home-container ankelba-pricing-page">
    <a className="pricing-skip-link" href="#pricing-content">{pe.skipToPlans}</a>
    <header className="ankelba-home-nav pricing-nav">
      <a className="ankelba-home-brand" href="/" aria-label="Ankelba Home">
        <img src={logo} alt="" className="ankelba-home-brand-logo" />
        <div className="ankelba-home-brand-text"><strong>{dict.common.appName}</strong><span>{dict.landing.brandTagline}</span></div>
      </a>
      <PublicNavMenu activePage="pricing" />
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <LanguageSwitcher variant="web-pill" />
        <a className="btn-pill btn-pill-secondary pricing-signin" href="/admin/login">{dict.landing.navPortal} <Icon name="arrow" size={16} /></a>
      </div>
    </header>

    <main>
      <section className={`pricing-hero ${inCheckout ? "pricing-hero-compact" : ""}`} aria-labelledby="pricing-title">
        <HeroAtmosphere />
        <motion.div className="pricing-hero-content" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
          <h1 id="pricing-title">{dict.pricing.title}</h1>

        </motion.div>
        <div className="pricing-hero-wave" aria-hidden="true"><svg viewBox="0 0 1440 60" preserveAspectRatio="none"><path d="M0 22C240 76 480-8 720 26s480 30 720-10v44H0Z" fill="var(--ankelba-cream-soft)" /></svg></div>
      </section>

      <div className="pricing-journey">
        <ol className="pricing-progress" aria-label="Registration progress">
          {[dict.pricing.stepChoose, dict.pricing.stepPeriod, dict.pricing.stepApplication, dict.pricing.stepPayment].map((step, index) => <li key={step} className={index === stage ? "current" : index < stage ? "complete" : ""} aria-current={index === stage ? "step" : undefined}>
            <span className="pricing-progress-number">{index < stage ? <Icon name="check" size={15} /> : `0${index + 1}`}</span><span>{step}</span>
          </li>)}
        </ol>

        <section ref={contentSection} id="pricing-content" className="pricing-content" aria-labelledby="pricing-content-title">
          {inCheckout ? <>
            <div className="pricing-section-heading pricing-checkout-heading">
              <h2 id="pricing-content-title" ref={contentHeading} tabIndex={-1}>{checkoutStage === "submitted" ? pe.checkoutSubmittedTitle : checkoutStage === "application" ? pe.checkoutAppTitle : pe.checkoutPayTitle}</h2>
              <p>{checkoutStage === "submitted" ? pe.checkoutSubmittedDesc : checkoutStage === "application" ? pe.checkoutAppDesc : pe.checkoutPayDesc}</p>
            </div>
            {summary && <div className="pricing-selection-summary">
              <span className={`pricing-summary-icon ${summary.code}`}><Icon name={summary.code === "premium" ? "sparkles" : "leaf"} size={23} /></span>
              <div><strong>{summary.name}</strong><span>{activePeriod ? (activePeriod.code === "monthly" ? dict.pricing.monthly : activePeriod.code === "six_month" ? dict.pricing.sixMonth : dict.pricing.annual) : pe.allCoreIncluded}{summary.max_children > 0 ? ` · ${summary.max_children} ${dict.desk.childrenWord}` : ""}</span></div>
              {summaryAmount != null && <strong className="pricing-summary-price">{birr(summaryAmount)} <small>{dict.common.currencyUnit}</small></strong>}
              {onBackToPlans && <button className="pricing-text-link" type="button" onClick={onBackToPlans}>{pe.changePlan} <Icon name="arrow" size={15} /></button>}
            </div>}
            <div className="pricing-checkout">{checkout}</div>
          </> : selected ? <>
            <div className="pricing-selection-summary">
              <span className={`pricing-summary-icon ${selected.code}`}><Icon name={selected.code === "premium" ? "sparkles" : "leaf"} size={23} /></span>
              <div><strong>{selected.name}</strong><span>{selected.max_children} {dict.desk.childrenWord} · {pe.allCoreIncluded}</span></div>
              <button type="button" className="pricing-text-link" onClick={() => setSelectedCode(null)}>{pe.changePackage} <Icon name="arrow" size={15} /></button>
            </div>
            <div className="pricing-section-heading">
              <h2 id="pricing-content-title" ref={contentHeading} tabIndex={-1}>{dict.pricing.chooseBilling}</h2>

            </div>
            <div className="pricing-period-grid">
              {periods.map((period, index) => {
                const periodName = period.code === "monthly" ? dict.pricing.monthly : period.code === "six_month" ? dict.pricing.sixMonth : dict.pricing.annual;
                const periodDesc = period.code === "monthly" ? pe.monthlyDesc : period.code === "six_month" ? pe.sixMonthDesc : pe.annualDesc;
                const total = amount(offerPrice(selected, period.code));
                const monthly = amount(selected.monthly_price);
                const baseline = monthly != null ? Math.round(monthly * period.months * 100) / 100 : null;
                const saving = total != null && baseline != null && period.months > 1 && baseline > total ? Math.round((baseline - total) * 100) / 100 : 0;
                const percent = saving > 0 && baseline ? Math.floor(saving / baseline * 100) : 0;
                return <motion.article key={`${selected.code}-${period.code}`} className={`pricing-period-card pricing-period-${period.code}`} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35, delay: index * .07 }} aria-labelledby={`period-${period.code}`}>
                  <div className="pricing-period-top"><span className="pricing-period-icon"><Icon name={period.icon} size={28} /></span></div>
                  <h3 id={`period-${period.code}`}>{periodName}</h3><p className="pricing-card-description">{periodDesc}</p>
                  <div className="pricing-period-price">
                    {total != null ? <><div className="pricing-previous-price">{saving > 0 ? <><s>{birr(baseline!)} {dict.common.currencyUnit}</s><span className="pricing-saving">{percent > 0 ? `${pe.saveLabel} ${percent}%` : `${pe.saveLabel} ${birr(saving)} ${dict.common.currencyUnit}`}</span></> : <span>{pe.oneTimePayment}</span>}</div><strong>{birr(total)} <small>{dict.common.currencyUnit}</small></strong><span className="pricing-price-caption">{periodName}</span>{saving > 0 && <span className="pricing-savings-context">{pe.comparedWithMonthly}</span>}</> : <><strong className="pricing-rate-unavailable">{pe.priceUnavailable}</strong><span className="pricing-price-caption">{pe.periodUnavailable}</span></>}
                  </div>
                  <ul className="pricing-period-details"><li><Icon name="checkCircle" size={18} /> {selected.name}</li><li><Icon name="people" size={18} /> {selected.max_children} {dict.desk.childrenWord}</li><li><Icon name="calendar" size={18} /> {periodName}</li>{total != null && period.months > 1 && <li><Icon name="leaf" size={18} /> {birr(total / period.months)} {dict.common.currencyUnit} / {dict.pricing.monthly}</li>}</ul>
                  <div className="pricing-period-bottom"><button type="button" className={`btn-pill ${period.code === "annual" ? "btn-pill-primary" : "btn-pill-secondary"}`} disabled={total == null || !selected.available} onClick={() => onChoose(selected, period.code)}>{total == null || !selected.available ? pe.periodUnavailable : `${dict.common.next}: ${periodName}`}<Icon name="arrow" size={18} /></button></div>
                </motion.article>;
              })}
            </div>
            <div className="pricing-reassurance"><Icon name="shield" size={21} /><p>{pe.reassuranceNote}</p></div>
          </> : <>
            <div className="pricing-section-heading">
              <h2 id="pricing-content-title" ref={contentHeading} tabIndex={-1}>{pe.choosePackageTitle}</h2>

            </div>
            {loading ? <div className="pricing-state" role="status"><h3>{dict.pricing.loadingPackages}</h3></div> : error ? <div className="pricing-state" role="alert"><span className="pricing-state-icon"><Icon name="refresh" size={28} /></span><h3>{dict.errors.serverError}</h3><p>{error}</p><button className="btn-pill btn-pill-primary" type="button" onClick={() => setAttempt(value => value + 1)}>{dict.common.retry} <Icon name="refresh" size={17} /></button></div> : offers.length === 0 ? <div className="pricing-state"><h3>{pe.subscriptionsUnavailableTitle}</h3><p>{pe.subscriptionsUnavailableDesc}</p></div> : <div className="pricing-package-grid">
              {offers.map((offer, index) => {
                const monthly = amount(offer.monthly_price);
                return <motion.article key={offer.code} className={`pricing-package-card pricing-package-${offer.code}`} initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4, delay: index * .08 }} aria-labelledby={`package-${offer.code}`}>
                <div className="pricing-package-intro"><div><h3 id={`package-${offer.code}`}>{offer.name}</h3><p>{offer.description}</p></div><PlanArtwork premium={offer.code === "premium"} /></div>
                <div className="pricing-package-price">{monthly != null ? <p><strong>{birr(monthly)}</strong><span>{dict.common.currencyUnit} / {dict.pricing.monthly}</span></p> : <strong className="pricing-monthly-unavailable">{pe.priceUnavailable}</strong>}<span>{offer.max_children} {dict.desk.childrenWord}</span></div>
                <p className="pricing-features-heading">{offer.name}</p>
                <ul className="pricing-feature-list">{packageBenefits(offer, locale).map(feature => <li key={feature}><span><Icon name="check" size={14} /></span>{feature}</li>)}</ul>
                <button type="button" className={`btn-pill ${offer.code === "premium" ? "pricing-premium-cta" : "btn-pill-primary"}`} onClick={() => setSelectedCode(offer.code)}>{offer.name} <Icon name="arrow" size={18} /></button>
                <p className="pricing-package-note">{pe.choosePlanNote}</p>
              </motion.article>;
              })}
            </div>}
            {!loading&&!error&&offers.length>0&&<section className="pricing-comparison" aria-labelledby="pricing-comparison-title">
              <div className="pricing-section-heading"><h2 id="pricing-comparison-title">{dict.pricing.compareFeatures}</h2></div>
              <div className="pricing-comparison-scroll" role="region" aria-label={dict.pricing.compareFeatures} tabIndex={0}>
                <table><caption>{pe.comparisonCaption}</caption><thead><tr><th scope="col">{pe.featureCol}</th>{offers.map(offer=><th scope="col" key={offer.code}>{offer.name}</th>)}</tr></thead>
                  <tbody>{packageComparisonRows.map(row=><tr key={row.key}><th scope="row">{locale==="am"?row.labelAm:row.label}</th>{offers.map(offer=>{const value=packageComparisonValue(offer,row,locale);const isInc=!row.capacity&&(!row.feature||offer.features?.[row.feature]===true);const isUnavail=!row.capacity&&!isInc;return <td key={offer.code} className={isInc?'is-included':isUnavail?'is-unavailable':''}>{isInc&&<Icon name="check" size={16}/>}<span>{value}</span></td>;})}</tr>)}</tbody>
                </table>
              </div>
              <p className="pricing-comparison-notes">{pe.comparisonNotes}</p>
            </section>}
          </>}
        </section>

        {!inCheckout && <section className="pricing-faq" aria-labelledby="pricing-faq-title"><div><h2 id="pricing-faq-title">{dict.pricing.faqTitle}</h2></div><div className="pricing-faq-items"><details><summary>{pe.faq1Q}<Icon name="plus" size={18} /></summary><p>{pe.faq1A}</p></details><details><summary>{pe.faq2Q}<Icon name="plus" size={18} /></summary><p>{pe.faq2A}</p></details><details><summary>{pe.faq3Q}<Icon name="plus" size={18} /></summary><p>{pe.faq3A}</p></details></div></section>}
      </div>
    </main>

    <footer className="pricing-footer"><a className="ankelba-home-brand" href="/"><img src={logo} alt="" className="ankelba-home-brand-logo" /><div className="ankelba-home-brand-text"><strong>{dict.common.appName}</strong><span>{pe.footerSubtitle}</span></div></a><div><a href="/">{dict.tabs.Home}</a><a href="/application-status">{dict.landing.navStatus}</a><a href="/contact">{locale === "am" ? "ዋና አስተዳዳሪን ያነጋግሩ" : "Contact Platform Admin"}</a><a href="/admin/login">{dict.landing.navPortal}</a></div></footer>
  </div>;
}

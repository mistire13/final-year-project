import React, { useState, useEffect, useRef } from "react";
import "./landing.css";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "../portal/ui.web";
import HeroAtmosphere from "./HeroAtmosphere.web";
import AppShowcase from "./AppShowcase.web";
import LandingExperience from "./LandingExperience.web";
import LandingFooter from "./LandingFooter.web";
import PublicNavMenu from "./PublicNavMenu.web";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

const logo = require("../../design/figma-exports/ankelba-symbol.png");

function NurseryBackdrop() {
  return (
    <div className="nursery-backdrop" aria-hidden="true">
      <svg className="nursery-shape nursery-sun" viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="23" fill="currentColor" opacity=".3" /><circle cx="50" cy="50" r="15" fill="currentColor" opacity=".55" /><path d="M50 8v10m0 64v10M8 50h10m64 0h10M20 20l7 7m46 46 7 7M20 80l7-7m46-46 7-7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
      <svg className="nursery-shape nursery-cloud" viewBox="0 0 140 80" fill="none"><path d="M30 64C4 64 4 30 28 28 30 3 70 0 79 25c23-10 43 7 39 24 23 10 7 25-10 21H31" fill="var(--ankelba-card)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
      <svg className="nursery-shape nursery-rainbow" viewBox="0 0 120 85" fill="none"><path d="M12 73a48 48 0 0 1 96 0" stroke="var(--pastel-peach)" strokeWidth="10" strokeLinecap="round" /><path d="M27 73a33 33 0 0 1 66 0" stroke="var(--pastel-yellow-text)" strokeOpacity=".22" strokeWidth="9" strokeLinecap="round" /><path d="M42 73a18 18 0 0 1 36 0" stroke="var(--pastel-green-text)" strokeOpacity=".2" strokeWidth="8" strokeLinecap="round" /></svg>
      <svg className="nursery-shape nursery-blocks" viewBox="0 0 100 110" fill="none"><rect x="12" y="52" width="42" height="42" rx="10" fill="var(--pastel-cyan)" stroke="currentColor" strokeWidth="2" /><rect x="50" y="55" width="38" height="38" rx="10" fill="var(--pastel-yellow)" stroke="var(--pastel-yellow-text)" strokeOpacity=".3" strokeWidth="2" /><path d="m32 45 19-31a5 5 0 0 1 8 0l19 31Z" fill="var(--pastel-pink)" stroke="var(--pastel-pink-text)" strokeOpacity=".2" strokeWidth="2" /></svg>
      <svg className="nursery-shape nursery-star" viewBox="0 0 80 80" fill="none"><path d="m40 8 9 20 22 3-16 16 4 23-19-11-20 11 4-23L8 31l23-3Z" fill="var(--pastel-purple)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
    </div>
  );
}

export default function LandingPage() {
  const { dict } = useLanguage();
  const reduce = useReducedMotion();
  const scrollRoot = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    let frame = 0;
    const alignSection = () => {
      const id = window.location.hash.slice(1);
      if (!["why-ankelba", "features", "a-day-together"].includes(id)) return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "instant", block: "start" }));
    };
    alignSection();
    window.addEventListener("hashchange", alignSection);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("hashchange", alignSection); };
  }, []);

  useEffect(() => {
    const root = scrollRoot.current;
    let frame = 0;
    const update = () => {
      frame = 0;
      const scrollY = root ? (root.scrollTop || window.scrollY || document.documentElement.scrollTop || 0) : (window.scrollY || document.documentElement.scrollTop || 0);
      setOverHero(scrollY <= 20);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    if (root) root.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    update();
    return () => {
      if (root) root.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  const navigateTo = (path: string) => {
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  const openPricing = (daycareName = "") => {
    if (daycareName) {
      try { window.sessionStorage.setItem("ankelba_daycare_name", daycareName); } catch {}
    }
    navigateTo("/pricing");
  };

  // Motion animation presets
  const fadeIn = {
    initial: reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: 0.45, ease: "easeOut" as const },
  };


  return (
    <div ref={scrollRoot} className="ankelba-home-container centered-home-experiment">
      <header ref={navigation} className="ankelba-home-nav" data-over-hero={overHero}>
        <a className="ankelba-home-brand" href="/" aria-label="Ankelba Home">
          <img src={logo} alt="Ankelba Emblem" className="ankelba-home-brand-logo" />
          <div className="ankelba-home-brand-text">
            <strong>Ankelba</strong>
            <span>{dict.landing.brandTagline}</span>
          </div>
        </a>

        <PublicNavMenu activePage="home" />

        <div className="ankelba-home-nav-actions">
          <LanguageSwitcher variant="web-pill" />
          <a
            className="btn-pill btn-pill-secondary"
            href="/download"
            title={dict.landing.downloadAppTitle}
          >
            {dict.landing.downloadAppBtn}
          </a>
          <motion.button
            whileHover={reduce ? undefined : { y: -1 }}
            whileTap={reduce ? undefined : { scale: 0.98 }}
            type="button"
            className="btn-pill btn-pill-ghost"
            onClick={() => navigateTo("/admin/login")}
          >
            {dict.landing.navPortal}
          </motion.button>
          <motion.button
            whileHover={reduce ? undefined : { y: -1 }}
            whileTap={reduce ? undefined : { scale: 0.98 }}
            type="button"
            className="btn-pill btn-pill-primary"
            onClick={() => openPricing()}
          >
            {dict.landing.startTrialCta} <Icon name="arrow" size={16} />
          </motion.button>
        </div>
      </header>
      <section ref={hero} className="ankelba-home-hero" aria-label="Connected childcare with Ankelba">
        <HeroAtmosphere />
        <motion.div
          className="hero-content"
          initial={reduce ? { opacity: 1, x: 0 } : { opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" as const }}
        >
          <h1 className="hero-title">
            {dict.landing.heroTitleLine1}<br />
            <span className="highlight">{dict.landing.heroTitleLine2}</span>
          </h1>
          <p className="hero-subtitle">
            {dict.landing.heroSubtitle}
          </p>

          <div className="hero-cta-group">
            <motion.button
              whileHover={reduce ? undefined : { y: -2 }}
              whileTap={reduce ? undefined : { scale: 0.98 }}
              type="button"
              className="btn-pill btn-pill-primary"
              onClick={() => openPricing()}
              style={{ padding: "0.85rem 1.75rem", fontSize: "1rem" }}
            >
              {dict.landing.startTrialCta} <Icon name="arrow" size={18} />
            </motion.button>
            <motion.button
              whileHover={reduce ? undefined : { y: -1 }}
              whileTap={reduce ? undefined : { scale: 0.98 }}
              type="button"
              className="btn-pill btn-pill-secondary"
              onClick={() => {
                document.getElementById("a-day-together")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
              }}
              style={{ padding: "0.85rem 1.5rem" }}
            >
              {dict.landing.viewPricingCta}
            </motion.button>
          </div>

        </motion.div>

        <AppShowcase />
      </section>


      <LandingExperience />

      <section id="everyday-clarity" className="ankelba-home-why">
        <NurseryBackdrop />
        <motion.div className="section-head" {...fadeIn}>

          <h2 className="section-title">{dict.landing.keepRecordsTitle}</h2>
        </motion.div>

        <motion.div className="care-comparison" {...fadeIn}>
          <table>
            <caption className="comparison-sr-only">{dict.landing.keepRecordsTitle}</caption>
            <thead><tr><th scope="col">{dict.landing.comparison.topicCol}</th><th scope="col"><strong>{dict.landing.comparison.beforeCol}</strong></th><th scope="col" className="comparison-better"><strong>{dict.landing.comparison.afterCol}</strong></th></tr></thead>
            <tbody>{[
              { icon: "clock", label: dict.landing.comparison.attendanceLabel, before: dict.landing.comparison.attendanceBefore, after: dict.landing.comparison.attendanceAfter },
              { icon: "shield", label: dict.landing.comparison.pickupLabel, before: dict.landing.comparison.pickupBefore, after: dict.landing.comparison.pickupAfter },
              { icon: "file", label: dict.landing.comparison.feesLabel, before: dict.landing.comparison.feesBefore, after: dict.landing.comparison.feesAfter },
              { icon: "heart", label: dict.landing.comparison.momentsLabel, before: dict.landing.comparison.momentsBefore, after: dict.landing.comparison.momentsAfter },
            ].map(item => <tr key={item.label}><th scope="row"><span className="comparison-topic"><Icon name={item.icon} size={19} />{item.label}</span></th><td><span className="comparison-mobile-label">{dict.landing.comparison.beforeCol}</span><span className="comparison-cell"><span className="comparison-marker"><Icon name="close" size={14} /></span>{item.before}</span></td><td className="comparison-better"><span className="comparison-mobile-label">{dict.landing.comparison.afterCol}</span><span className="comparison-cell"><span className="comparison-marker"><Icon name="check" size={14} /></span>{item.after}</span></td></tr>)}</tbody>
          </table>
        </motion.div>
      </section>

      <section className="ankelba-home-faq" id="questions">
        <NurseryBackdrop />
        <motion.div {...fadeIn}><h2 className="section-title">{dict.landing.commonQuestionsTitle}</h2></motion.div>
        <div className="faq-list">{[
          { question: dict.landing.faqs.q1, answer: dict.landing.faqs.a1 },
          { question: dict.landing.faqs.q2, answer: dict.landing.faqs.a2 },
          { question: dict.landing.faqs.q3, answer: dict.landing.faqs.a3 },
          { question: dict.landing.faqs.q4, answer: dict.landing.faqs.a4 },
        ].map(item => <details key={item.question}><summary>{item.question}<span aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}</div>
      </section>
      <LandingFooter
        onRegister={daycareName => openPricing(daycareName)}
        onBackToTop={() => scrollRoot.current?.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" })}
      />
    </div>
  );
}

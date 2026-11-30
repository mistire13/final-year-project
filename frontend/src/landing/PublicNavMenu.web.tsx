import React from "react";
import { Icon } from "../portal/ui.web";
import { useLanguage } from "../context/LanguageContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import "./public-nav-menu.css";

export default function PublicNavMenu({ activePage }: { activePage: "home" | "pricing" }) {
  const { dict } = useLanguage();
  const links = [
    { href: "/#why-ankelba", label: dict.landing.navWhyAnkelba },
    { href: "/#features", label: dict.landing.navFeatures },
    { href: "/#a-day-together", label: dict.landing.navHowItWorks },
    { href: "/pricing", label: dict.landing.navPricing },
    { href: "/application-status", label: dict.landing.navStatus },
  ];
  const items = links.map(link => <a key={link.href} href={link.href} onClick={event => {
    const menu = event.currentTarget.closest('details');
    if (menu) menu.open = false;
  }}
    aria-current={activePage === "pricing" && link.href === "/pricing" ? "page" : undefined}>{link.label}</a>);
  return <>
    <nav className="ankelba-home-menu public-nav-desktop" aria-label="Main navigation">{items}</nav>
    <details className="public-nav-mobile">
      <summary aria-label="Navigation menu"><span>{dict.landing.navMenu}</span> <Icon name="menu" size={19} /></summary>
      <nav aria-label="Main navigation">
        {items}
        {activePage === "home" && <div className="public-nav-language"><LanguageSwitcher variant="web-pill" /></div>}
      </nav>
    </details>
  </>;
}

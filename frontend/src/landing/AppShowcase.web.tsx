import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useLanguage } from "../context/LanguageContext";
import "./app-showcase.css";

export default function AppShowcase() {
  const { dict } = useLanguage();
  const reduce = useReducedMotion();
  const screens = [
    { id: "reports", source: require("../../assets/landing/app-reports.png"), title: dict.landing.showcase.reportsTitle, alt: dict.landing.showcase.reportsTitle },
    { id: "home", source: require("../../assets/landing/app-home.png"), title: dict.landing.showcase.homeTitle, alt: dict.landing.showcase.homeTitle },
    { id: "messages", source: require("../../assets/landing/app-messages.png"), title: dict.landing.showcase.messagesTitle, alt: dict.landing.showcase.messagesTitle },
  ];
  return (
    <motion.div className="app-showcase" initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .65 }}>
      <div className="app-screen-track" role="region" aria-label="Screenshots captured from the Ankelba app" tabIndex={0}>
        {screens.map(screen => (
          <figure key={screen.id} className={`app-screen screen-${screen.id}`}>
            <div className="app-screen-frame" role="img" aria-label={screen.title}>
              <img src={screen.source} alt={screen.alt} width={860} height={2120} fetchPriority={screen.id === "home" ? "high" : "auto"} draggable={false} />
            </div>
            <figcaption>{screen.title}</figcaption>
          </figure>
        ))}
      </div>
    </motion.div>
  );
}

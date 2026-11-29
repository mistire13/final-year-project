import React, { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Icon } from "../portal/ui.web";
import { useLanguage } from "../context/LanguageContext";
import "./landing-experience.css";

function FeatureExplorer() {
  const { dict } = useLanguage();
  const exp = dict.landing.experience;
  const features = [
    { id: "reports", label: exp.features.reportsLabel, icon: "file", color: "purple", title: exp.features.reportsTitle, description: exp.features.reportsDesc, points: exp.features.reportsPoints, screen: require("../../assets/landing/app-reports.png"), alt: exp.features.reportsTitle },
    { id: "messages", label: exp.features.messagesLabel, icon: "message", color: "pink", title: exp.features.messagesTitle, description: exp.features.messagesDesc, points: exp.features.messagesPoints, screen: require("../../assets/landing/app-messages.png"), alt: exp.features.messagesTitle },
    { id: "pickup", label: exp.features.pickupLabel, icon: "shield", color: "cyan", title: exp.features.pickupTitle, description: exp.features.pickupDesc, points: exp.features.pickupPoints, screen: require("../../assets/landing/app-guardians.png"), alt: exp.features.pickupTitle },
    { id: "records", label: exp.features.recordsLabel, icon: "home", color: "yellow", title: exp.features.recordsTitle, description: exp.features.recordsDesc, points: exp.features.recordsPoints, screen: require("../../assets/landing/app-home.png"), alt: exp.features.recordsTitle },
  ];
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  const feature = features[active];
  const onTabKey = (event: React.KeyboardEvent) => {
    let next: number;
    if (["ArrowDown", "ArrowRight"].includes(event.key)) next = (active + 1) % features.length;
    else if (["ArrowUp", "ArrowLeft"].includes(event.key)) next = (active - 1 + features.length) % features.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = features.length - 1;
    else return;
    event.preventDefault();
    setActive(next);
    tabs.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <section className="experience-explorer" id="why-ankelba" aria-labelledby="explorer-title">
      <div className="experience-heading"><h2 id="explorer-title">{exp.explorerHeading1}<br />{exp.explorerHeading2}</h2><p>{exp.explorerSubtitle}</p></div>
      <div id="features" className={`explorer-stage experience-${feature.color}`}>
        <div className="explorer-navigation" ref={tabs} role="tablist" aria-label="Explore Ankelba features" aria-orientation="vertical" onKeyDown={onTabKey}>
          {features.map((item, index) => <button key={item.id} id={`feature-tab-${item.id}`} type="button" role="tab" aria-selected={index === active} aria-controls="feature-panel" tabIndex={index === active ? 0 : -1} onClick={() => setActive(index)}><span className="explorer-tab-number">0{index + 1}</span><Icon name={item.icon} size={19} /><span>{item.label}</span><span className="explorer-tab-arrow"><Icon name="arrow" size={17} /></span></button>)}
        </div>
        <div id="feature-panel" role="tabpanel" aria-labelledby={`feature-tab-${feature.id}`} tabIndex={0} className="explorer-panel">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div className="explorer-content" key={feature.id} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : .18 }}>
              <div className="explorer-copy"><span className="experience-symbol"><Icon name={feature.icon} size={30} /></span><h3>{feature.title}</h3><p>{feature.description}</p><ul>{feature.points.map(point => <li key={point}><Icon name="check" size={17} />{point}</li>)}</ul><a href="/download" className="experience-text-link">{exp.downloadParentApp} <Icon name="arrow" size={18} /></a></div>
              <div className="explorer-visual"><span className="explorer-orbit" aria-hidden="true" /><img src={feature.screen} width={860} height={2120} alt={feature.alt} loading="lazy" /></div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function DayRoadmap() {
  const { dict } = useLanguage();
  const exp = dict.landing.experience;
  const st = exp.stops;
  const dayStops = [
    { time: st.s1Time, title: st.s1Title, label: st.s1Label, icon: "home", text: st.s1Text, points: st.s1Points, color: "yellow" },
    { time: st.s2Time, title: st.s2Title, label: st.s2Label, icon: "sparkles", text: st.s2Text, points: st.s2Points, color: "purple" },
    { time: st.s3Time, title: st.s3Title, label: st.s3Label, icon: "message", text: st.s3Text, points: st.s3Points, color: "pink" },
    { time: st.s4Time, title: st.s4Title, label: st.s4Label, icon: "shield", text: st.s4Text, points: st.s4Points, color: "cyan" },
  ];
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const stop = dayStops[active];
  return (
    <section id="a-day-together" className="experience-roadmap" aria-labelledby="roadmap-title">
      <div className="experience-heading"><h2 id="roadmap-title">{exp.roadmapTitle}</h2><p>{exp.roadmapSubtitle}</p></div>
      <div className="roadmap-route">
        <svg className="roadmap-line" viewBox="0 0 1000 140" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M125 70C210 0 290 0 375 70S540 140 625 70 790 0 875 70" stroke="currentColor" strokeWidth="2" strokeDasharray="5 9" strokeLinecap="round" /></svg>
        <div className="roadmap-stops" role="group" aria-label={exp.roadmapTitle}>{dayStops.map((item, index) => <button type="button" key={item.label} className={index === active ? "is-selected" : ""} aria-pressed={index === active} aria-controls="roadmap-detail" onClick={() => setActive(index)}><span className="roadmap-node"><Icon name={item.icon} size={26} /><span>0{index + 1}</span></span><span className="roadmap-stop-copy"><strong>{item.label}</strong><small>{item.time}</small></span></button>)}</div>
      </div>
      <div className={`roadmap-detail experience-${stop.color}`} id="roadmap-detail" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="wait" initial={false}><motion.div key={active} className="roadmap-detail-inner" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : .16 }}><div className="roadmap-detail-heading"><span className="roadmap-detail-icon"><Icon name={stop.icon} size={46} /></span><div><h3>{stop.title}</h3><p>{stop.text}</p></div></div><ol>{stop.points.map((point, index) => <li key={point}><span>0{index + 1}</span>{point}</li>)}</ol></motion.div></AnimatePresence>
      </div>
    </section>
  );
}

function AudienceCarousel() {
  const { dict } = useLanguage();
  const exp = dict.landing.experience;
  const aud = exp.audiences;
  const audiences = [
    { label: aud.familiesLabel, title: aud.familiesTitle, text: aud.familiesText, items: aud.familiesItems, photo: require("../../assets/design/13-export-0.jpg"), alt: aud.familiesTitle, color: "pink", link: "/download", action: aud.familiesAction },
    { label: aud.caregiversLabel, title: aud.caregiversTitle, text: aud.caregiversText, items: aud.caregiversItems, photo: require("../../assets/design/03-home-dashboard-1.jpg"), alt: aud.caregiversTitle, color: "yellow", link: "/admin/login", action: aud.caregiversAction },
    { label: aud.teamsLabel, title: aud.teamsTitle, text: aud.teamsText, items: aud.teamsItems, photo: require("../../assets/design/13-export-0.jpg"), alt: aud.teamsTitle, color: "cyan", link: "/admin/login", action: aud.teamsAction },
  ];
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const audience = audiences[active];
  const move = (direction: number) => setActive(value => (value + direction + audiences.length) % audiences.length);
  return (
    <section id="for-everyone" className={`experience-audiences experience-${audience.color}`} aria-labelledby="audiences-title" aria-roledescription="carousel">
      <div className="audience-carousel-heading"><h2 id="audiences-title">{exp.audiencesTitle1}<br />{exp.audiencesTitle2}</h2><div className="audience-choices" role="group" aria-label={exp.audiencesTitle1}>{audiences.map((item, index) => <button type="button" key={item.label} aria-pressed={active === index} onClick={() => setActive(index)}>{item.label}</button>)}</div></div>
      <div className="audience-carousel-viewport" onTouchStart={event => { const touch = event.touches[0]; gesture.current = { x: touch.clientX, y: touch.clientY }; }} onTouchEnd={event => { const start = gesture.current; gesture.current = null; if (!start) return; const touch = event.changedTouches[0]; const x = touch.clientX - start.x; const y = touch.clientY - start.y; if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.5) move(x < 0 ? 1 : -1); }} onTouchCancel={() => { gesture.current = null; }}>
        <AnimatePresence mode="wait" initial={false}><motion.div key={active} className="audience-carousel-slide" role="group" aria-roledescription="slide" aria-label={`${active + 1} / ${audiences.length}: ${audience.label}`} initial={reduce ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : .18 }}><div className="audience-slide-copy"><h3>{audience.title}</h3><p>{audience.text}</p><ul>{audience.items.map(item => <li key={item}><Icon name="check" size={17} />{item}</li>)}</ul><a href={audience.link} className="experience-text-link">{audience.action}<Icon name="arrow" size={18} /></a></div><div className="audience-slide-photo"><img src={audience.photo} alt={audience.alt} loading="lazy" /><span className="audience-photo-shape" aria-hidden="true" /></div></motion.div></AnimatePresence>
      </div>
      <div className="audience-carousel-controls"><span className="audience-slide-count" aria-live="polite" aria-atomic="true">0{active + 1}<span> / 0{audiences.length}</span></span><div><button type="button" aria-label={dict.common.back} onClick={() => move(-1)}><span className="experience-arrow-back"><Icon name="arrow" size={20} /></span></button><button type="button" aria-label={dict.common.next} onClick={() => move(1)}><Icon name="arrow" size={20} /></button></div></div>
    </section>
  );
}

function PhotoStory() {
  const { dict } = useLanguage();
  const exp = dict.landing.experience;
  return (
    <section className="experience-photo-story" aria-labelledby="photo-story-title">
      <div className="photo-story-image"><img src={require("../../assets/design/03-home-dashboard-1.jpg")} alt={exp.photoTitle1} loading="lazy" /></div>
      <div className="photo-story-copy"><span className="photo-story-stroke" aria-hidden="true" /><h2 id="photo-story-title">{exp.photoTitle1}<br />{exp.photoTitle2}<br />{exp.photoTitle3}</h2><p>{exp.photoDesc}</p><a href="/download" className="experience-text-link">{exp.photoLink} <Icon name="arrow" size={18} /></a></div>
    </section>
  );
}

export default function LandingExperience() {
  return <div className="landing-experience"><FeatureExplorer /><DayRoadmap /><PhotoStory /><AudienceCarousel /></div>;
}

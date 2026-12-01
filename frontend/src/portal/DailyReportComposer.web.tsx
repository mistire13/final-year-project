import React, { useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { translateStatus } from "../i18n";
import { Button, ImageDropzone } from "./ui.web";

export interface WebMealDraft {
  meal_type: string;
  description: string;
  portion: string;
  photo_url: string;
}

export interface WebActivityDraft {
  activity_type: "learning" | "play";
  description: string;
  location: "indoor" | "outdoor" | "n_a";
  photo_url: string;
}

export const defaultWebMeals = (): WebMealDraft[] => [
  { meal_type: "breakfast", description: "", portion: "good", photo_url: "" },
  { meal_type: "lunch", description: "", portion: "good", photo_url: "" },
  { meal_type: "afternoon_snack", description: "", portion: "good", photo_url: "" },
];

export const defaultWebActivities = (): WebActivityDraft[] => [
  { activity_type: "learning", description: "", location: "indoor", photo_url: "" },
  { activity_type: "play", description: "", location: "outdoor", photo_url: "" },
];

export function DailyReportPhotoGallery({ report }: { report: any }) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  if (!report) return null;
  const mealPhotos = Array.isArray(report.meals) ? report.meals.filter((m: any) => !!m.photo_url) : [];
  const activityPhotos = Array.isArray(report.activities) ? report.activities.filter((a: any) => !!a.photo_url) : [];
  if (!report.photo_url && !report.sleep_photo_url && !mealPhotos.length && !activityPhotos.length) {
    return null;
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 12 }}>
      {report.sleep_photo_url && (
        <div style={{ background: "#f8fafc", padding: 8, borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            {isAm ? "የእንቅልፍ / እረፍት ፎቶ" : "Sleep / Rest Photo"}
          </div>
          <img src={report.sleep_photo_url} alt={isAm ? "የእንቅልፍ ፎቶ" : "Sleep / rest"} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 8 }} />
        </div>
      )}
      {activityPhotos.map((a: any, idx: number) => (
        <div key={`act-${a.id ?? idx}`} style={{ background: "#f8fafc", padding: 8, borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            {a.activity_type === "learning"
              ? (isAm ? "የትምህርት ፎቶ" : "Learning Photo")
              : (isAm ? "የጨዋታ ፎቶ" : "Play Photo")}
            {a.description ? ` · ${a.description.slice(0, 32)}` : ""}
          </div>
          <img src={a.photo_url} alt={translateStatus(a.activity_type || "activity", dict)} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 8 }} />
        </div>
      ))}
      {mealPhotos.map((m: any, idx: number) => (
        <div key={`meal-${m.id ?? idx}`} style={{ background: "#f8fafc", padding: 8, borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            {translateStatus(m.meal_type || "meal", dict)}
          </div>
          <img src={m.photo_url} alt={translateStatus(m.meal_type || "meal", dict)} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 8 }} />
        </div>
      ))}
      {report.photo_url && (
        <div style={{ background: "#f8fafc", padding: 8, borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            {isAm ? "የሪፖርት ፎቶ" : "Report Photo"}
          </div>
          <img src={report.photo_url} alt={isAm ? "የሪፖርት ፎቶ" : "Report"} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 8 }} />
        </div>
      )}
    </div>
  );
}

export function DailyReportComposer({
  childrenList,
  groups,
  defaultDate,
  selectedChildId,
  onSelectChild,
  onSubmitReport,
  onCancel,
  busy = false,
  errorMessage = "",
  statusMessage = "",
  submitLabel,
}: {
  childrenList: any[];
  groups: any[];
  defaultDate: string;
  selectedChildId?: string;
  onSelectChild?: (childId: string) => void;
  onSubmitReport: (payload: Record<string, any>) => Promise<boolean | void>;
  onCancel?: () => void;
  busy?: boolean;
  errorMessage?: string;
  statusMessage?: string;
  submitLabel?: string;
}) {
  const { dict, locale } = useLanguage();
  const isAm = locale === "am";
  const [internalChild, setInternalChild] = useState(selectedChildId || "");
  const child = selectedChildId !== undefined ? selectedChildId : internalChild;
  const setChild = (id: string) => {
    if (onSelectChild) onSelectChild(id);
    else setInternalChild(id);
  };

  const [childSearch, setChildSearch] = useState("");
  const [session, setSession] = useState("end_of_day");
  const [reportDate, setReportDate] = useState(defaultDate);
  const [mood, setMood] = useState("happy");
  const [sleepMinutes, setSleepMinutes] = useState("");
  const [sleepNotes, setSleepNotes] = useState("");
  const [sleepPhotoUrl, setSleepPhotoUrl] = useState("");
  const [meals, setMeals] = useState<WebMealDraft[]>(defaultWebMeals);
  const [activities, setActivities] = useState<WebActivityDraft[]>(defaultWebActivities);
  const [behaviorNotes, setBehaviorNotes] = useState("");
  const [generalObservations, setGeneralObservations] = useState("");
  const [localError, setLocalError] = useState("");

  const [processingCount, setProcessingCount] = useState(0);
  const processingRef = useRef(0);
  const trackProcessing = (pending: boolean) => {
    processingRef.current = Math.max(0, processingRef.current + (pending ? 1 : -1));
    setProcessingCount(processingRef.current);
  };
  const photoProcessing = processingCount > 0;

  const resetForm = () => {
    setSleepMinutes("");
    setSleepNotes("");
    setSleepPhotoUrl("");
    setMeals(defaultWebMeals());
    setActivities(defaultWebActivities());
    setBehaviorNotes("");
    setGeneralObservations("");
    setLocalError("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || processingRef.current > 0) return;
    setLocalError("");
    const childId = Number(child);
    if (!Number.isSafeInteger(childId) || childId <= 0) {
      setLocalError(isAm ? "እባክዎ መጀመሪያ ልጅ ይምረጡ።" : "Please select a child first.");
      return;
    }

    const activeMeals = meals
      .filter((m) => m.description.trim().length > 0 || m.photo_url.length > 0)
      .map((m) => ({
        meal_type: m.meal_type,
        description: m.description.trim(),
        portion: m.portion || "good",
        photo_url: m.photo_url || null,
      }));

    const activeActivities = activities
      .filter((a) => a.description.trim().length > 0 || a.photo_url.length > 0)
      .map((a) => ({
        activity_type: a.activity_type,
        description: a.description.trim(),
        location: a.location || "indoor",
        photo_url: a.photo_url || null,
      }));

    if (
      !activeMeals.length &&
      !activeActivities.length &&
      !generalObservations.trim() &&
      !behaviorNotes.trim() &&
      !sleepMinutes.trim() &&
      !sleepNotes.trim() &&
      !sleepPhotoUrl
    ) {
      setLocalError(
        isAm
          ? "ከማስቀመጥዎ በፊት ምግብ፣ እንቅልፍ፣ ትምህርት፣ ጨዋታ ወይም ማስታወሻ ያስገቡ።"
          : "Record a meal, sleep, learning/play activity, or observation before saving.",
      );
      return;
    }

    const payload = {
      child_id: childId,
      report_date: reportDate,
      session: session || "end_of_day",
      mood,
      sleep_duration_min: sleepMinutes.trim() ? Number(sleepMinutes) : null,
      sleep_notes: sleepNotes.trim(),
      sleep_photo_url: sleepPhotoUrl || null,
      behavior_notes: behaviorNotes.trim(),
      general_observations: generalObservations.trim(),
      meals: activeMeals,
      activities: activeActivities,
    };

    const ok = await onSubmitReport(payload);
    if (ok !== false) {
      resetForm();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="care-form">
      <div className="care-wide" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
          <label htmlFor="report-child-search" style={{ fontWeight: 600, color: "var(--navy)", margin: 0 }}>
            {isAm ? "ልጅ ይምረጡ" : "Select Student"} <span style={{ color: "#e11d48" }}>*</span>
          </label>
          {child && (
            <button
              type="button"
              onClick={() => setChild("")}
              style={{
                background: "none",
                border: "none",
                color: "#4f46e5",
                fontSize: 12,
                cursor: "pointer",
                textDecoration: "underline",
                padding: 0,
              }}
            >
              {isAm ? "ምርጫን አጽዳ" : "Clear selection"}
            </button>
          )}
        </div>
        <input type="hidden" name="child_id" value={child} required />
        <div style={{ position: "relative", marginBottom: 8 }}>
          <input
            id="report-child-search"
            type="search"
            placeholder={isAm ? "ልጆችን በስም ወይም በክፍል ይፈልጉ..." : "Search students by name or classroom..."}
            value={childSearch}
            onChange={(e) => setChildSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              fontSize: 14,
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>
        <div
          role="listbox"
          aria-label={isAm ? "ልጅ ይምረጡ" : "Select student"}
          style={{
            maxHeight: 190,
            overflowY: "auto",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            background: "#f8fafc",
            padding: 6,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          {childrenList
            .filter((c) => {
              if (!childSearch.trim()) return true;
              const q = childSearch.trim().toLowerCase();
              const group = groups.find((g) => g.id === c.group_id);
              return (
                c.full_name.toLowerCase().includes(q) ||
                (group?.name && group.name.toLowerCase().includes(q))
              );
            })
            .map((c) => {
              const isSelected = child === String(c.id);
              const group = groups.find((g) => g.id === c.group_id);
              const initials = (c.full_name || "?")
                .split(" ")
                .map((n: string) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();
              return (
                <div
                  key={c.id}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  onClick={() => setChild(isSelected ? "" : String(c.id))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setChild(isSelected ? "" : String(c.id));
                    }
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    borderRadius: 6,
                    cursor: "pointer",
                    background: isSelected ? "#eef2ff" : "#ffffff",
                    border: isSelected ? "1.5px solid #4f46e5" : "1px solid #e2e8f0",
                    userSelect: "none",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {c.photo_url ? (
                      <img src={c.photo_url} alt={c.full_name} style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover" }} />
                    ) : (
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: "50%",
                          background: isSelected ? "#4f46e5" : "#e2e8f0",
                          color: isSelected ? "#fff" : "#475569",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        {initials}
                      </div>
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5, color: "#0f172a" }}>{c.full_name}</div>
                      {group?.name && <div style={{ fontSize: 11.5, color: "#64748b" }}>{group.name}</div>}
                    </div>
                  </div>
                  {isSelected && <span style={{ fontSize: 11.5, fontWeight: 700, color: "#4f46e5" }}>{isAm ? "✓ ተመርጧል" : "✓ Selected"}</span>}
                </div>
              );
            })}
        </div>
      </div>

      <label className="care-wide">
        {isAm ? "የሪፖርት ጊዜ" : "Report session"}
        <select value={session} onChange={(e) => setSession(e.target.value)} style={{ fontWeight: 600 }}>
          <option value="end_of_day">{isAm ? "የዕለቱ ማጠቃለያ" : "End of Day Summary"}</option>
          <option value="midday">{isAm ? "የእኩለ ቀን መረጃ (ምሳ እና እንቅልፍ - አማራጭ)" : "Midday Check-in (Lunch & Nap - Optional)"}</option>
        </select>
      </label>

      <label>
        {isAm ? "የሪፖርት ቀን" : "Report date"}
        <input type="date" required value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
      </label>

      <label>
        {isAm ? "ስሜት" : "Mood"}
        <select value={mood} onChange={(e) => setMood(e.target.value)}>
          {[
            { value: "happy", label: isAm ? "ደስተኛ" : "happy" },
            { value: "calm", label: isAm ? "የተረጋጋ" : "calm" },
            { value: "fussy", label: isAm ? "ያለቅሳል / የተበሳጨ" : "fussy" },
            { value: "tired", label: isAm ? "የደከመ" : "tired" },
            { value: "excited", label: isAm ? "በጣም ደስተኛ" : "excited" },
          ].map((v) => (
            <option key={v.value} value={v.value}>
              {v.label}
            </option>
          ))}
        </select>
      </label>

      {/* Section 1: Foods & Meals */}
      <section className="care-wide" style={{ marginTop: 8, padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
              {isAm ? "1. ምግብ እና መክሰስ (ቁርስ፣ ምሳ እና መክሰስ)" : "1. Foods & Meals (Breakfast, Lunch & Snack)"}
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--muted, #64748b)" }}>
              {isAm ? "ለእያንዳንዱ ምግብ መግለጫ እና ከተፈለገ ፎቶ (አማራጭ) ማያያዝ ይችላሉ።" : "Describe what they ate and optionally attach a photo for any meal."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMeals((m) => [...m, { meal_type: "morning_snack", description: "", portion: "good", photo_url: "" }])}
            style={{ fontSize: 12, padding: "6px 12px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 999, cursor: "pointer", fontWeight: 600, color: "var(--navy)" }}
          >
            {isAm ? "+ የምግብ ረድፍ ጨምር" : "+ Add Meal Row"}
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {meals.map((m, idx) => (
            <div key={idx} style={{ padding: 12, background: "#ffffff", borderRadius: 10, border: "1px solid #e2e8f0" }}>
              <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 125px auto", gap: 8, alignItems: "center", marginBottom: 10 }}>
                <select
                  value={m.meal_type}
                  onChange={(e) => setMeals((curr) => curr.map((item, i) => (i === idx ? { ...item, meal_type: e.target.value } : item)))}
                  style={{ fontSize: 13, padding: "8px" }}
                >
                  <option value="breakfast">{isAm ? "ቁርስ" : "Breakfast"}</option>
                  <option value="morning_snack">{isAm ? "የጠዋት መክሰስ" : "Morning Snack"}</option>
                  <option value="lunch">{isAm ? "ምሳ" : "Lunch"}</option>
                  <option value="afternoon_snack">{isAm ? "የከሰዓት መክሰስ" : "Afternoon Snack"}</option>
                  <option value="dinner">{isAm ? "እራት" : "Dinner"}</option>
                </select>
                <input
                  placeholder={isAm ? "የምግቡ አይነት (ምሳሌ፦ ገንፎ እና ሙዝ)" : "Food description (e.g., Oatmeal & banana)"}
                  value={m.description}
                  onChange={(e) => setMeals((curr) => curr.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item)))}
                  style={{ fontSize: 13, padding: "8px 10px" }}
                />
                <select
                  value={m.portion}
                  onChange={(e) => setMeals((curr) => curr.map((item, i) => (i === idx ? { ...item, portion: e.target.value } : item)))}
                  style={{ fontSize: 13, padding: "8px" }}
                >
                  <option value="good">{isAm ? "ሁሉንም / ጥሩ" : "All / Good"}</option>
                  <option value="fair">{isAm ? "አብዛኛውን" : "Most / Fair"}</option>
                  <option value="poor">{isAm ? "ትንሽ" : "Some / Poor"}</option>
                  <option value="none">{isAm ? "አልበላም" : "None / Refused"}</option>
                </select>
                {meals.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMeals((curr) => curr.filter((_, i) => i !== idx))}
                    style={{ background: "none", border: "none", color: "#e11d48", cursor: "pointer", fontWeight: "bold", fontSize: 18, padding: "0 6px" }}
                    title={isAm ? "ምግብ አስወግድ" : "Remove meal"}
                  >
                    ×
                  </button>
                )}
              </div>
              <ImageDropzone
                label={
                  isAm
                    ? `${translateStatus(m.meal_type, dict)} ፎቶ (አማራጭ)`
                    : `${translateStatus(m.meal_type, dict)} picture (optional)`
                }
                value={m.photo_url}
                onChange={(url) => setMeals((curr) => curr.map((item, i) => (i === idx ? { ...item, photo_url: url } : item)))}
                onProcessingChange={trackProcessing}
                disabled={busy}
                promptTitle={isAm ? "የምግብ ፎቶውን እዚህ ይጎትቱ ወይም ይምረጡ" : "Drop meal picture here, or browse files"}
                promptSubtitle={isAm ? "አማራጭ · JPG፣ PNG ወይም WebP" : "Optional · JPG, PNG, or WebP"}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Sleep & Rest with optional photo */}
      <section className="care-wide" style={{ padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14 }}>
        <div className="care-wide">
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
            {isAm ? "2. እረፍት እና እንቅልፍ" : "2. Sleep & Rest"}
          </h3>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--muted, #64748b)" }}>
            {isAm ? "የእንቅልፍ ሰዓት፣ ማስታወሻ እና ከተፈለገ ፎቶ (አማራጭ) ያክሉ።" : "Log nap duration, notes, and optionally attach a rest/nap picture."}
          </p>
        </div>
        <label>
          {isAm ? "እረፍት / እንቅልፍ (በደቂቃ)" : "Sleep / Nap (minutes)"}
          <input
            type="number"
            min="0"
            max="1440"
            placeholder={isAm ? "ምሳሌ፦ 60" : "e.g. 60"}
            value={sleepMinutes}
            onChange={(e) => setSleepMinutes(e.target.value)}
          />
        </label>
        <label>
          {isAm ? "የእንቅልፍ ማስታወሻ (አማራጭ)" : "Sleep notes (optional)"}
          <input
            maxLength={1000}
            placeholder={isAm ? "ምሳሌ፦ ከምሳ በኋላ በሰላም ተኝቷል" : "e.g. Slept peacefully after lunch"}
            value={sleepNotes}
            onChange={(e) => setSleepNotes(e.target.value)}
          />
        </label>
        <div className="care-wide">
          <ImageDropzone
            label={isAm ? "የእንቅልፍ / እረፍት ፎቶ (አማራጭ)" : "Sleep / nap picture (optional)"}
            value={sleepPhotoUrl}
            onChange={setSleepPhotoUrl}
            onProcessingChange={trackProcessing}
            disabled={busy}
            promptTitle={isAm ? "የእንቅልፍ ፎቶ እዚህ ይጎትቱ ወይም ይምረጡ" : "Drop sleep/nap picture here, or browse files"}
            promptSubtitle={isAm ? "አማራጭ · JPG፣ PNG ወይም WebP · ለወላጆች በሪፖርቱ ውስጥ ይታያል" : "Optional · JPG, PNG, or WebP · Shown to parents under Sleep & Rest"}
          />
        </div>
      </section>

      {/* Section 3: Learning & Play Activities with per-activity optional photo */}
      <section className="care-wide" style={{ padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
              {isAm ? "3. የትምህርት እና የጨዋታ እንቅስቃሴዎች" : "3. Learning & Play Activities"}
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--muted, #64748b)" }}>
              {isAm ? "ለመማር እና ለጨዋታ መግለጫና ከተፈለገ ፎቶ (አማራጭ) ማያያዝ ይችላሉ።" : "Log learning and play activities and optionally attach a photo for each."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivities((curr) => [...curr, { activity_type: "learning", description: "", location: "indoor", photo_url: "" }])}
            style={{ fontSize: 12, padding: "6px 12px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 999, cursor: "pointer", fontWeight: 600, color: "var(--navy)" }}
          >
            {isAm ? "+ የእንቅስቃሴ ረድፍ ጨምር" : "+ Add Activity Row"}
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {activities.map((a, idx) => (
            <div key={idx} style={{ padding: 12, background: "#ffffff", borderRadius: 10, border: "1px solid #e2e8f0" }}>
              <div style={{ display: "grid", gridTemplateColumns: "145px 1fr 125px auto", gap: 8, alignItems: "center", marginBottom: 10 }}>
                <select
                  value={a.activity_type}
                  onChange={(e) =>
                    setActivities((curr) =>
                      curr.map((item, i) => (i === idx ? { ...item, activity_type: e.target.value as "learning" | "play" } : item)),
                    )
                  }
                  style={{ fontSize: 13, padding: "8px" }}
                >
                  <option value="learning">{isAm ? "ትምህርት" : "Learning"}</option>
                  <option value="play">{isAm ? "ጨዋታ" : "Play"}</option>
                </select>
                <input
                  maxLength={1000}
                  placeholder={
                    a.activity_type === "learning"
                      ? (isAm ? "የትምህርት መግለጫ (ምሳሌ፦ ፊደሎች እና ታሪክ)" : "Learning description (e.g. Alphabet blocks & story time)")
                      : (isAm ? "የጨዋታ መግለጫ (ምሳሌ፦ የውጭ ኳስ ጨዋታ)" : "Play description (e.g. Outdoor group ball play)")
                  }
                  value={a.description}
                  onChange={(e) =>
                    setActivities((curr) =>
                      curr.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item)),
                    )
                  }
                  style={{ fontSize: 13, padding: "8px 10px" }}
                />
                <select
                  value={a.location}
                  onChange={(e) =>
                    setActivities((curr) =>
                      curr.map((item, i) => (i === idx ? { ...item, location: e.target.value as "indoor" | "outdoor" | "n_a" } : item)),
                    )
                  }
                  style={{ fontSize: 13, padding: "8px" }}
                >
                  <option value="indoor">{isAm ? "የቤት ውስጥ" : "Indoor"}</option>
                  <option value="outdoor">{isAm ? "የውጭ" : "Outdoor"}</option>
                  <option value="n_a">{isAm ? "አይመለከትም" : "N/A"}</option>
                </select>
                {activities.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActivities((curr) => curr.filter((_, i) => i !== idx))}
                    style={{ background: "none", border: "none", color: "#e11d48", cursor: "pointer", fontWeight: "bold", fontSize: 18, padding: "0 6px" }}
                    title={isAm ? "እንቅስቃሴ አስወግድ" : "Remove activity"}
                  >
                    ×
                  </button>
                )}
              </div>
              <ImageDropzone
                label={
                  a.activity_type === "learning"
                    ? (isAm ? "የትምህርት ፎቶ (አማራጭ)" : "Learning picture (optional)")
                    : (isAm ? "የጨዋታ ፎቶ (አማራጭ)" : "Play picture (optional)")
                }
                value={a.photo_url}
                onChange={(url) => setActivities((curr) => curr.map((item, i) => (i === idx ? { ...item, photo_url: url } : item)))}
                onProcessingChange={trackProcessing}
                disabled={busy}
                promptTitle={
                  a.activity_type === "learning"
                    ? (isAm ? "የትምህርት ፎቶ እዚህ ይጎትቱ ወይም ይምረጡ" : "Drop learning picture here, or browse files")
                    : (isAm ? "የጨዋታ ፎቶ እዚህ ይጎትቱ ወይም ይምረጡ" : "Drop play picture here, or browse files")
                }
                promptSubtitle={isAm ? "አማራጭ · JPG፣ PNG ወይም WebP · ለወላጆች ይጋራል" : "Optional · JPG, PNG, or WebP · Shared with parents"}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Care Notes */}
      <section className="care-wide" style={{ padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)", display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
          {isAm ? "4. የእንክብካቤ ማስታወሻዎች" : "4. Care Notes"}
        </h3>
        <label>
          {isAm ? "የባህሪ ማስታወሻ (አማራጭ)" : "Behavior notes (optional)"}
          <input
            maxLength={2000}
            placeholder={isAm ? "ምሳሌ፦ ከጓደኞቹ ጋር በደንብ ተጫውቷል" : "e.g. Shared toys well with classmates"}
            value={behaviorNotes}
            onChange={(e) => setBehaviorNotes(e.target.value)}
          />
        </label>
        <label>
          {isAm ? "አጠቃላይ የእንክብካቤ ማስታወሻዎች" : "Care notes"}
          <textarea
            maxLength={10000}
            placeholder={isAm ? "ለወላጅ የሚጋራ አጭር ማስታወሻ..." : "Care notes or highlights for parents..."}
            value={generalObservations}
            onChange={(e) => setGeneralObservations(e.target.value)}
          />
        </label>
      </section>

      {(localError || errorMessage) && (
        <p role="alert" className="care-wide p-error">
          {localError || errorMessage}
        </p>
      )}
      {!!statusMessage && (
        <p role="status" className="care-wide p-notice">
          {statusMessage}
        </p>
      )}

      <div className="care-wide" style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
            {dict.common.cancel}
          </Button>
        )}
        <Button type="submit" disabled={busy || photoProcessing || !child}>
          {busy
            ? (isAm ? "በማስቀመጥ ላይ…" : "Saving…")
            : photoProcessing
              ? (isAm ? "ፎቶ በማዘጋጀት ላይ…" : "Preparing picture…")
              : (submitLabel || (isAm ? "መዝገብ አስቀምጥ" : "Save record"))}
        </Button>
      </div>
    </form>
  );
}


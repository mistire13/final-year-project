import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { formatLocalizedDate, translateStatus } from "../i18n";
import { PageContext } from "./pages.web";
import { Card, Button, Empty, ImageDropzone } from "./ui.web";
import { portalClient, apiError } from "./api";
import CommunicationWorkspace from "./CommunicationWorkspace.web";
export function CaregiverPage({
  ctx,
  page,
}: {
  ctx: PageContext;
  page: string;
}) {
  const { locale, dict } = useLanguage();
  const isAm = locale === "am";
  const [reports, setReports] = useState<any[]>(ctx.data.reports);
  const [health, setHealth] = useState<any[]>(ctx.data.health);
  const assigned = ctx.data.children.filter(
    (c) => c.caregiver_id === ctx.actor.id,
  );
  const availableChildren =
    assigned.length > 0
      ? assigned
      : ctx.data.children.filter((c) => c.enrollment_status === "active");
  const [child, setChild] = useState("");
  const [childSearch, setChildSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [processingCount, setProcessingCount] = useState(0);
  const processingRef = useRef(0);
  const trackProcessing = (pending: boolean) => {
    processingRef.current = Math.max(0, processingRef.current + (pending ? 1 : -1));
    setProcessingCount(processingRef.current);
  };
  const photoProcessing = processingCount > 0;
  const defaultMeals = () => ([
    { meal_type: "breakfast", description: "", portion: "good", photo_url: "" },
    { meal_type: "lunch", description: "", portion: "good", photo_url: "" },
    { meal_type: "afternoon_snack", description: "", portion: "good", photo_url: "" },
  ]);
  const [session, setSession] = useState<string>("end_of_day");
  const [meals, setMeals] = useState<Array<{ meal_type: string; description: string; portion: string; photo_url: string }>>(defaultMeals);
  useEffect(() => { setReports(ctx.data.reports); }, [ctx.data.reports]);
  useEffect(() => { setHealth(ctx.data.health); }, [ctx.data.health]);
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || processingRef.current > 0) return;
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setMessage("");
    try {
      const child_id = Number(values.child_id);
      const activeMeals = meals
        .filter((m) => m.description.trim().length > 0 || m.photo_url.length > 0)
        .map((m) => ({
          meal_type: m.meal_type,
          description: m.description.trim(),
          portion: m.portion || "good",
          photo_url: m.photo_url || null,
        }));
      const body =
        page === "reports"
            ? {
                child_id,
                report_date: values.date,
                session: session || "end_of_day",
                photo_url: photoUrl || null,
                mood: values.mood,
                sleep_duration_min: values.sleep ? Number(values.sleep) : null,
                behavior_notes: values.behavior_notes || "",
                general_observations: values.notes,
                meals: activeMeals,
                activities: values.activity
                  ? [
                      {
                        activity_type: values.activity_type,
                        description: values.activity,
                      },
                    ]
                  : [],
              }
            : {
                child_id,
                record_type: values.type,
                severity: values.severity,
                description: values.notes,
              };
      const { data } = await portalClient.post(
        page === "reports" ? "/reports/daily" : "/health",
        body,
      );
      setDetail(data);
      (page === "reports" ? setReports : setHealth)((rows) => [
        data,
        ...rows.filter((r) => r.id !== data.id),
      ]);
      form.reset();
      setPhotoUrl("");
      setMeals(defaultMeals());
      setMessage(isAm ? "መዝገቡ ተቀምጧል።" : "Record saved.");
    } catch (error) {
      setMessage(apiError(error));
    } finally {
      setBusy(false);
    }
  };
  if (page === "events")
    return (
      <>
        {ctx.data.events.length ? (
          ctx.data.events.map((e) => (
            <Card key={e.id} title={e.title}>
              <p>
                {e.event_date} · {e.event_time || ""}
              </p>
              <p>{e.description}</p>
            </Card>
          ))
        ) : (
          <Empty
            title={isAm ? "ምንም መጪ ዝግጅቶች የሉም" : "No upcoming events"}
            text={isAm ? "የዴይኬር ቡድንዎ መጪ ዝግጅቶች እዚህ ይታያሉ።" : "Your daycare team’s upcoming events will appear here."}
          />
        )}
      </>
    );
  if (page === "communication") return <CommunicationWorkspace ctx={ctx} />;
  return (
    <>
      <Card
        title={
          page === "reports"
            ? (isAm ? "የዕለት ሪፖርት ጻፍ" : "Write a daily report")
            : (isAm ? "የጤና እና ክስተት ሪፖርት" : "Health & incident reporting")
        }
      >
        <p className="p-kpi-note">
          {isAm
            ? "አዳዲስ ሪፖርቶች እና የጤና መዝገቦች ሊመዘገቡ የሚችሉት ለእርስዎ ለተመደቡ ልጆች ብቻ ነው።"
            : "Only children assigned to your care can receive new reports and health records."}
        </p>
        <form onSubmit={send} className="care-form">
          <>
              <div className="care-wide" style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                  <label htmlFor="caregiver-child-search" style={{ fontWeight: 600, color: "var(--navy)", margin: 0 }}>
                    {isAm ? "ልጅ ይምረጡ" : "Select Student"} <span style={{ color: "#e11d48" }}>*</span>
                  </label>
                  {child && (
                    <button
                      type="button"
                      onClick={() => {
                        setChild("");
                        setDetail(null);
                      }}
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

                {/* Hidden input preserves form submission semantics */}
                <input type="hidden" name="child_id" value={child} required />

                {/* Search input field */}
                <div style={{ position: "relative", marginBottom: 8 }}>
                  <input
                    id="caregiver-child-search"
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

                {/* Scrollable list of students */}
                <div
                  role="listbox"
                  aria-label={isAm ? "ልጅ ይምረጡ" : "Select student"}
                  style={{
                    maxHeight: 200,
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
                  {availableChildren
                    .filter((c) => {
                      if (!childSearch.trim()) return true;
                      const q = childSearch.trim().toLowerCase();
                      const group = ctx.data.groups.find((g) => g.id === c.group_id);
                      return (
                        c.full_name.toLowerCase().includes(q) ||
                        (group?.name && group.name.toLowerCase().includes(q))
                      );
                    })
                    .map((c) => {
                      const isSelected = child === String(c.id);
                      const group = ctx.data.groups.find((g) => g.id === c.group_id);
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
                          onClick={() => {
                            setChild(isSelected ? "" : String(c.id));
                            setDetail(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setChild(isSelected ? "" : String(c.id));
                              setDetail(null);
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
                            transition: "all 0.15s ease",
                            userSelect: "none",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                background: isSelected ? "#4f46e5" : "#e2e8f0",
                                color: isSelected ? "#ffffff" : "#334155",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 12,
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {initials}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontWeight: isSelected ? 700 : 600,
                                  fontSize: 14,
                                  color: isSelected ? "#1e1b4b" : "#0f172a",
                                }}
                              >
                                {c.full_name}
                              </div>
                              <div style={{ fontSize: 12, color: "#64748b" }}>
                                {group?.name || (isAm ? "ክፍል" : "Classroom")} {c.date_of_birth ? `· ${c.date_of_birth}` : ""}
                              </div>
                            </div>
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "3px 8px",
                              borderRadius: 12,
                              background: isSelected ? "#4f46e5" : "#f1f5f9",
                              color: isSelected ? "#ffffff" : "#475569",
                              flexShrink: 0,
                            }}
                          >
                            {isSelected ? (isAm ? "✓ ተመርጧል" : "✓ Selected") : (isAm ? "ምረጥ" : "Select")}
                          </span>
                        </div>
                      );
                    })}
                  {availableChildren.filter((c) => {
                    if (!childSearch.trim()) return true;
                    const q = childSearch.trim().toLowerCase();
                    const group = ctx.data.groups.find((g) => g.id === c.group_id);
                    return (
                      c.full_name.toLowerCase().includes(q) ||
                      (group?.name && group.name.toLowerCase().includes(q))
                    );
                  }).length === 0 && (
                    <div style={{ padding: "16px 12px", textAlign: "center", color: "#64748b", fontSize: 13 }}>
                      {childSearch.trim()
                        ? (isAm ? `"${childSearch.trim()}" የሚል ልጅ አልተገኘም` : `No students matching "${childSearch.trim()}"`)
                        : (isAm ? "ምንም ልጆች የሉም።" : "No students available.")}
                    </div>
                  )}
                </div>
                {!child && (
                  <p style={{ margin: "6px 0 0", fontSize: 12, color: "#64748b" }}>
                    {isAm ? "መዝገብ ለማስገባት ከላይ ካለው ዝርዝር ውስጥ ልጅ ይምረጡ።" : "Select a student from the list above to record care."}
                  </p>
                )}
              </div>
              {page === "reports" ? (
                <>
                  <label>
                    {isAm ? "የሪፖርት ክፍለ-ጊዜ" : "Report Session"}
                    <select
                      value={session}
                      onChange={(e) => setSession(e.target.value)}
                      style={{ fontWeight: 600 }}
                    >
                      <option value="end_of_day">{isAm ? "የዕለቱ ማጠቃለያ" : "End of Day Summary"}</option>
                      <option value="midday">{isAm ? "የእኩለ ቀን መረጃ (ምሳ እና እንቅልፍ - አማራጭ)" : "Midday Check-in (Lunch & Nap - Optional)"}</option>
                    </select>
                  </label>
                  <label>
                    {isAm ? "የሪፖርት ቀን" : "Report date"}
                    <input
                      name="date"
                      type="date"
                      required
                      defaultValue={ctx.date}
                    />
                  </label>
                  <label>
                    {isAm ? "ስሜት" : "Mood"}
                    <select name="mood">
                      {[
                        { value: "happy", label: isAm ? "ደስተኛ" : "happy" },
                        { value: "calm", label: isAm ? "የተረጋጋ" : "calm" },
                        { value: "fussy", label: isAm ? "ያለቅሳል / የተበሳጨ" : "fussy" },
                        { value: "tired", label: isAm ? "የደከመ" : "tired" },
                        { value: "excited", label: isAm ? "በጣም ደስተኛ" : "excited" },
                      ].map(
                        (v) => (
                          <option key={v.value} value={v.value}>{v.label}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    {isAm ? "እረፍት / እንቅልፍ (በደቂቃ)" : "Rest / Nap (minutes)"}
                    <input name="sleep" type="number" min="0" max="1440" placeholder={isAm ? "ምሳሌ፦ 60" : "e.g. 60"} />
                  </label>

                  {/* Section 1: Foods (Breakfast, Lunch & Afternoon Snack with per-meal photo upload) */}
                  <section className="care-wide" style={{ marginTop: 8, padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
                          {isAm ? "1. ምግብ እና መክሰስ (ቁርስ፣ ምሳ እና የከሰዓት መክሰስ)" : "1. Foods & Meals (Breakfast, Lunch & Afternoon Snack)"}
                        </h3>
                        <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--muted, #64748b)" }}>
                          {isAm ? "ለእያንዳንዱ ምግብ የበላውን መግለጫ እና ከተፈለገ ፎቶ ማያያዝ ይችላሉ።" : "Describe what they ate and optionally attach a photo for each meal."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMeals(m => [...m, { meal_type: "morning_snack", description: "", portion: "good", photo_url: "" }])}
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
                              onChange={e => {
                                const next = [...meals];
                                next[idx] = { ...next[idx], meal_type: e.target.value };
                                setMeals(next);
                              }}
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
                              onChange={e => {
                                const next = [...meals];
                                next[idx] = { ...next[idx], description: e.target.value };
                                setMeals(next);
                              }}
                              style={{ fontSize: 13, padding: "8px 10px" }}
                            />
                            <select
                              value={m.portion}
                              onChange={e => {
                                const next = [...meals];
                                next[idx] = { ...next[idx], portion: e.target.value };
                                setMeals(next);
                              }}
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
                                onClick={() => setMeals(curr => curr.filter((_, i) => i !== idx))}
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
                                : `${m.meal_type === "breakfast" ? "Breakfast" : m.meal_type === "lunch" ? "Lunch" : m.meal_type === "afternoon_snack" ? "Afternoon snack" : m.meal_type === "morning_snack" ? "Morning snack" : "Dinner"} picture (optional)`
                            }
                            value={m.photo_url}
                            onChange={url => {
                              setMeals(curr => curr.map((item, i) => (i === idx ? { ...item, photo_url: url } : item)));
                            }}
                            onProcessingChange={trackProcessing}
                            disabled={busy}
                            promptTitle={isAm ? "የምግብ ፎቶውን እዚህ ይጎትቱ ወይም ይምረጡ" : "Drop meal picture here, or browse files"}
                            promptSubtitle={isAm ? "JPG፣ PNG ወይም WebP · ለወላጆች በሪፖርቱ ውስጥ ይታያል" : "JPG, PNG, or WebP · Shown to parents in report details"}
                          />
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Section 2: Activity */}
                  <section className="care-wide" style={{ padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14 }}>
                    <h3 className="care-wide" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
                      {isAm ? "2. የትምህርት እና የጨዋታ እንቅስቃሴ" : "2. Activities & Play"}
                    </h3>
                    <label>
                      {isAm ? "የተግባር አይነት" : "Activity type"}
                      <select name="activity_type">
                        <option value="learning">{isAm ? "መማር" : "learning"}</option>
                        <option value="play">{isAm ? "ጨዋታ" : "play"}</option>
                      </select>
                    </label>
                    <label>
                      {isAm ? "የተግባሩ መግለጫ" : "Activity description"}
                      <input name="activity" maxLength={1000} placeholder={isAm ? "ምሳሌ፦ በጣት መሳል እና የፊደል ብሎኮች" : "e.g. Finger painting and alphabet blocks"} />
                    </label>
                    <div className="care-wide">
                      <ImageDropzone
                        label={isAm ? "የእንቅስቃሴ ፎቶ (አማራጭ)" : "Activity picture (optional)"}
                        value={photoUrl}
                        onChange={setPhotoUrl}
                        onProcessingChange={trackProcessing}
                        disabled={busy}
                        promptTitle={isAm ? "የእንቅስቃሴውን ፎቶ እዚህ ይጎትቱ ወይም ፋይል ይምረጡ" : "Drop activity picture here, or browse files"}
                        promptSubtitle={isAm ? "JPG፣ PNG ወይም WebP · ለወላጆች የሚጋራ አማራጭ ፎቶ" : "JPG, PNG, or WebP · Optional activity photo shared with parents"}
                      />
                    </div>
                  </section>

                  {/* Section 3: Care Notes */}
                  <section className="care-wide" style={{ padding: 16, background: "#fffcf7", borderRadius: 14, border: "1px solid var(--line, #eae6dc)", display: "flex", flexDirection: "column", gap: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
                      {isAm ? "3. የእንክብካቤ ማስታወሻዎች" : "3. Care Notes"}
                    </h3>
                    <label>
                      {isAm ? "የባህሪ ማስታወሻ (አማራጭ)" : "Behavior notes (optional)"}
                      <input name="behavior_notes" maxLength={2000} placeholder={isAm ? "ምሳሌ፦ ከጓደኞቹ ጋር በደንብ ተጫውቷል" : "e.g. Shared toys well with classmates"} />
                    </label>
                    <label>
                      {isAm ? "አጠቃላይ የእንክብካቤ ማስታወሻዎች" : "Care notes"}
                      <textarea
                        name="notes"
                        maxLength={10000}
                        placeholder={isAm ? "ለወላጅ የሚጋራ አጭር ማስታወሻ..." : "Care notes or highlights for parents..."}
                      />
                    </label>
                  </section>
                </>
              ) : (
                <>
                  <label>
                    {isAm ? "የመዝገብ አይነት" : "Record type"}
                    <select name="type">
                      <option value="health">{isAm ? "የጤና ክትትል" : "Health observation"}</option>
                      <option value="incident">{isAm ? "ክስተት" : "Incident"}</option>
                    </select>
                  </label>
                  <label>
                    {isAm ? "ክብደት" : "Severity"}
                    <select name="severity">
                      <option value="low">{isAm ? "ቀላል" : "low"}</option>
                      <option value="moderate">{isAm ? "መካከለኛ" : "moderate"}</option>
                      <option value="high">{isAm ? "ከፍተኛ" : "high"}</option>
                    </select>
                  </label>
                  <label className="care-wide">
                    {isAm ? "የክትትል / የክስተት መግለጫ" : "Observation / incident description"}
                    <textarea
                      name="notes"
                      required
                      maxLength={10000}
                    />
                  </label>
                </>
              )}
          </>
          {!!message && (
            <p role="status" className="care-wide p-notice">
              {message}
            </p>
          )}
          <Button
            type="submit"
            disabled={busy || photoProcessing || !child}
          >
            {busy
              ? (isAm ? "በማስቀመጥ ላይ…" : "Saving…")
              : photoProcessing ? (isAm ? "ፎቶ በማዘጋጀት ላይ…" : "Preparing picture…") : (isAm ? "መዝገብ አስቀምጥ" : "Save record")}
          </Button>
        </form>
        {page === "health" && detail?.id && (
          <Button
            onClick={async () => {
              try {
                await portalClient.patch(`/health/${detail.id}/notify`);
                setMessage(isAm ? "የወላጅ ማሳወቂያ ተመዝግቧል።" : "Parent notification recorded.");
              } catch (e) {
                setMessage(apiError(e));
              }
            }}
          >
            {isAm ? "ወላጅን በመተግበሪያው አሳውቅ" : "Notify parent in the app"}
          </Button>
        )}
      </Card>
      <Card
          title={
            page === "reports"
              ? (isAm ? "የሪፖርት ታሪክ" : "Report history")
              : (isAm ? "የጤና መዝገብ ታሪክ" : "Health record history")
          }
        >
          {(page === "reports" ? reports : health)
            .filter((r) => !child || r.child_id === Number(child))
            .map((r) => (
              <article key={r.id} className="care-history">
                <strong>
                  {availableChildren.find((c) => c.id === r.child_id)?.full_name ||
                    ctx.data.children.find((c) => c.id === r.child_id)?.full_name ||
                    (isAm ? `ልጅ #${r.child_id}` : `Child #${r.child_id}`)} ·{" "}
                  {r.report_date
                    ? formatLocalizedDate(r.report_date, locale)
                    : formatLocalizedDate(r.recorded_at, locale)}
                </strong>
                <p>{r.general_observations || r.description || r.mood}</p>
                {page === "reports" && (
                  <Button
                    variant="quiet"
                    onClick={async () => {
                      try {
                        setDetail(
                          (await portalClient.get(`/reports/daily/${r.id}`))
                            .data,
                        );
                      } catch (e) {
                        setMessage(apiError(e));
                      }
                    }}
                  >
                    {isAm ? "ሪፖርቱን አንብብ" : "Read report"}
                  </Button>
                )}
                {page === "health" && !r.parent_notified && (
                  <Button
                    variant="quiet"
                    onClick={async () => {
                      try {
                        await portalClient.patch(`/health/${r.id}/notify`);
                        setMessage(isAm ? "የወላጅ ማሳወቂያ ተመዝግቧል።" : "Parent notification recorded.");
                      } catch (e) {
                        setMessage(apiError(e));
                      }
                    }}
                  >
                    {isAm ? "ወላጅን አሳውቅ" : "Notify parent"}
                  </Button>
                )}
              </article>
            ))}
          {detail && page === "reports" && (
            <div className="p-notice">
              <h3>{isAm ? "የሪፖርት ዝርዝሮች" : "Report details"}</h3>
              {detail.behavior_notes && <p>{detail.behavior_notes}</p>}
              <p>{detail.general_observations}</p>
              <p>
                {isAm
                  ? `ስሜት፦ ${translateStatus(detail.mood || "", dict)} · እረፍት፦ ${detail.sleep_duration_min ?? "—"} ደቂቃ`
                  : `Mood: ${detail.mood} · Rest: ${detail.sleep_duration_min ?? "—"} minutes`}
              </p>
              {detail.photo_url && (
                <div style={{ margin: "10px 0" }}>
                  <img src={detail.photo_url} alt={isAm ? "የእንቅስቃሴ ፎቶ" : "Activity"} style={{ maxWidth: 260, width: "100%", borderRadius: 10, border: "1px solid #e2e8f0" }} />
                </div>
              )}
              {detail.meals?.map((m: any) => (
                <div key={m.id} style={{ marginTop: 8 }}>
                  <p style={{ margin: 0 }}>
                    <strong>{translateStatus(m.meal_type || "", dict)}</strong>{m.description ? `: ${m.description}` : ""}
                  </p>
                  {m.photo_url && (
                    <img src={m.photo_url} alt={translateStatus(m.meal_type || "", dict)} style={{ maxWidth: 220, width: "100%", borderRadius: 10, marginTop: 6, border: "1px solid #e2e8f0" }} />
                  )}
                </div>
              ))}
              {detail.activities?.map((a: any) => (
                <p key={a.id}>
                  {translateStatus(a.activity_type || "", dict)}: {a.description}
                </p>
              ))}
            </div>
          )}
      </Card>
    </>
  );
}

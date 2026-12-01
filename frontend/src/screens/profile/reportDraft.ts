export const mealTypes = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
] as const;
export const activityTypes = ["learning", "play"] as const;
export const portions = ["good", "fair", "poor", "none"] as const;
export const locations = ["indoor", "outdoor", "n_a"] as const;
export type MealDraft = {
  meal_type: (typeof mealTypes)[number];
  description: string;
  portion: (typeof portions)[number];
  photo_url?: string;
};
export type ActivityDraft = {
  activity_type: (typeof activityTypes)[number];
  description: string;
  location: (typeof locations)[number];
  photo_url?: string;
};
export const reportToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function reportPayload(draft: {
  childId: number;
  date: string;
  sleep: string;
  sleepNotes: string;
  sleepPhotoUrl?: string;
  mood: string;
  behavior: string;
  notes: string;
  meals: MealDraft[];
  activities: ActivityDraft[];
}, locale?: "en" | "am") {
  const isAm = locale === "am";
  const date = new Date(draft.date + "T00:00:00Z");
  if (!Number.isSafeInteger(draft.childId) || draft.childId <= 0)
    throw Error(isAm ? "የተመደበ ልጅ ይምረጡ።" : "Choose an assigned child.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(draft.date) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== draft.date ||
    draft.date > reportToday()
  )
    throw Error(isAm ? "ወደፊት ያልሆነ ትክክለኛ የሪፖርት ቀን ያስገቡ።" : "Enter a valid report date that is not in the future.");
  if (
    draft.sleep.trim() &&
    (!/^\d+$/.test(draft.sleep.trim()) || Number(draft.sleep) > 1440)
  )
    throw Error(isAm ? "እረፍት ከ0 እስከ 1440 ደቂቃ ባለው ሙሉ ቁጥር መሆን አለበት።" : "Rest must be a whole number from 0 to 1440 minutes.");
  const meals = draft.meals
    .filter((m) => m.description.trim() || m.photo_url)
    .map((m) => ({
      meal_type: m.meal_type,
      description: m.description.trim(),
      portion: m.portion,
      ...(m.photo_url ? { photo_url: m.photo_url } : {}),
    }));
  const activities = draft.activities
    .filter((a) => a.description.trim() || a.photo_url)
    .map((a) => ({
      activity_type: a.activity_type,
      description: a.description.trim(),
      location: a.location,
      ...(a.photo_url ? { photo_url: a.photo_url } : {}),
    }));
  if (meals.length > 10 || activities.length > 20)
    throw Error(isAm ? "ቢበዛ 10 የምግብ እና 20 የተግባር መዝገቦችን ብቻ ይጠቀሙ።" : "Use at most 10 meal entries and 20 activity entries.");
  if (
    !meals.length &&
    !activities.length &&
    !draft.notes.trim() &&
    !draft.behavior.trim() &&
    !draft.sleep.trim() &&
    !draft.sleepNotes.trim() &&
    !draft.sleepPhotoUrl
  )
    throw Error(isAm ? "ከማስቀመጥዎ በፊት ምግብ፣ ተግባር፣ እረፍት ወይም ማስታወሻ ይመዝግቡ።" : "Record a meal, activity, rest or observation before saving.");
  return {
    child_id: draft.childId,
    report_date: draft.date,
    sleep_duration_min: draft.sleep.trim() ? Number(draft.sleep) : null,
    sleep_notes: draft.sleepNotes.trim(),
    ...(draft.sleepPhotoUrl ? { sleep_photo_url: draft.sleepPhotoUrl } : {}),
    mood: draft.mood,
    behavior_notes: draft.behavior.trim(),
    general_observations: draft.notes.trim(),
    meals,
    activities,
  };
}

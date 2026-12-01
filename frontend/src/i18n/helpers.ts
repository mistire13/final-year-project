import type { Locale, TranslationDictionary } from "./types";

const ETHIOPIC_REGEX = /[\u1200-\u137F\u2D80-\u2DDF\uAB00-\uAB2F]/;

export function hasEthiopicScript(text?: string | null): boolean {
  return typeof text === "string" && ETHIOPIC_REGEX.test(text);
}

export function interpolate(
  template: string,
  params?: Record<string, string | number | null | undefined>,
): string {
  if (!params) return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const val = params[key];
    return val === undefined || val === null ? "" : String(val);
  });
}

export function getNestedString(
  obj: unknown,
  path: string,
): string | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  const parts = path.split(".");
  let cursor: any = obj;
  for (const part of parts) {
    if (cursor && typeof cursor === "object" && part in cursor) {
      cursor = cursor[part];
    } else {
      return undefined;
    }
  }
  return typeof cursor === "string" ? cursor : undefined;
}

export function translateWithDict(
  dict: TranslationDictionary,
  fallbackDict: TranslationDictionary,
  key: string,
  params?: Record<string, string | number | null | undefined>,
): string {
  const raw =
    getNestedString(dict, key) ??
    getNestedString(fallbackDict, key) ??
    key;
  return interpolate(raw, params);
}

const MONTH_NAMES: Record<Locale, readonly string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  am: ["ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን", "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር"],
};

const WEEKDAY_NAMES: Record<Locale, readonly string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  am: ["እሁድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "አርብ", "ቅዳሜ"],
};

export function formatLocalizedDate(
  input: Date | string | number | null | undefined,
  locale: Locale,
  options?: { includeWeekday?: boolean; includeYear?: boolean; includeTime?: boolean },
): string {
  if (input === null || input === undefined || input === "") return "";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);

  const month = MONTH_NAMES[locale][date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  const weekday = WEEKDAY_NAMES[locale][date.getDay()];

  let base = `${month} ${day}`;
  if (options?.includeYear) base += `, ${year}`;
  if (options?.includeWeekday) base = `${weekday}, ${base}`;

  if (options?.includeTime) {
    return `${base} · ${formatLocalizedTime(date, locale)}`;
  }
  return base;
}

export function formatLocalizedTime(
  input: Date | string | number | null | undefined,
  locale: Locale,
): string {
  if (input === null || input === undefined || input === "") return "";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, "0");
  const period = h >= 12 ? (locale === "am" ? "ከሰዓት" : "PM") : (locale === "am" ? "ጠዋት" : "AM");
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${period}`;
}

export function formatCurrencyETB(
  amount: number | string | null | undefined,
  locale: Locale,
): string {
  const num = Number(amount ?? 0);
  const formatted = Number.isFinite(num)
    ? num.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : String(amount ?? 0);
  if (locale === "am") return `${formatted} ብር`;
  return `ETB ${formatted}`;
}

export function translateStatus(
  raw: string | null | undefined,
  dict: TranslationDictionary,
): string {
  if (!raw) return dict.common.unknown;
  const norm = raw.toLowerCase().replace(/[\s_-]+/g, "");
  const map: Record<string, string> = {
    active: dict.common.status.active,
    inactive: dict.common.status.inactive,
    pending: dict.common.status.pending,
    pendingapproval: dict.common.status.pending,
    approved: dict.common.status.approved,
    rejected: dict.common.status.rejected,
    suspended: dict.common.status.suspended,
    paid: dict.common.status.paid,
    unpaid: dict.common.status.unpaid,
    overdue: dict.common.status.overdue,
    partial: dict.common.status.partial,
    checkedin: dict.common.status.checkedIn,
    present: dict.common.status.present,
    checkedout: dict.common.status.checkedOut,
    absent: dict.common.status.absent,
    verified: dict.common.status.verified,
    enrolled: dict.common.status.enrolled,
    notenrolled: dict.common.status.notEnrolled,
    draft: dict.common.status.draft,
    published: dict.common.status.published,
    sent: dict.common.status.sent,
    notsent: dict.common.status.notSent,
    low: dict.common.status.low,
    medium: dict.common.status.medium,
    high: dict.common.status.high,
    urgent: dict.common.status.urgent,
    completed: dict.common.status.completed,
    cancelled: dict.common.status.cancelled,
    trial: dict.common.status.trial,
    expired: dict.common.status.expired,
  };
  return map[norm] || raw;
}

export function translateRelationship(
  raw: string | null | undefined,
  dict: TranslationDictionary,
): string {
  if (!raw) return dict.common.relationships.other;
  const norm = raw.toLowerCase().replace(/[\s_-]+/g, "");
  const map: Record<string, string> = {
    mother: dict.common.relationships.mother,
    mom: dict.common.relationships.mother,
    father: dict.common.relationships.father,
    dad: dict.common.relationships.father,
    parent: dict.common.relationships.parent,
    guardian: dict.common.relationships.guardian,
    grandmother: dict.common.relationships.grandmother,
    grandfather: dict.common.relationships.grandfather,
    aunt: dict.common.relationships.aunt,
    uncle: dict.common.relationships.uncle,
    sibling: dict.common.relationships.sibling,
    oldersibling: dict.common.relationships.sibling,
    driver: dict.common.relationships.driver,
    authorizeddriver: dict.common.relationships.driver,
    nanny: dict.common.relationships.nanny,
    caregiver: dict.common.relationships.nanny,
  };
  return map[norm] || raw;
}

export function translateMealType(
  raw: string | null | undefined,
  dict: TranslationDictionary,
): string {
  if (!raw) return "";
  const norm = raw.toLowerCase().replace(/[\s_-]+/g, "");
  if (norm.includes("breakfast")) return dict.reports.breakfast;
  if (norm.includes("morningsnack") || norm.includes("amsnack")) return dict.reports.morningSnack;
  if (norm.includes("afternoonsnack") || norm.includes("pmsnack")) return dict.reports.afternoonSnack;
  if (norm.includes("lunch")) return dict.reports.lunch;
  if (norm.includes("dinner")) return dict.reports.dinner;
  return raw;
}

export function translatePortion(
  raw: string | null | undefined,
  dict: TranslationDictionary,
): string {
  if (!raw) return "";
  const norm = raw.toLowerCase().trim();
  if (norm === "all" || norm === "full") return dict.reports.appetiteAll;
  if (norm === "most") return dict.reports.appetiteMost;
  if (norm === "some" || norm === "half" || norm === "little") return dict.reports.appetiteSome;
  if (norm === "none") return dict.reports.appetiteNone;
  return raw;
}

export function translateMood(
  raw: string | null | undefined,
  dict: TranslationDictionary,
): string {
  if (!raw) return "";
  const norm = raw.toLowerCase().trim();
  if (norm.includes("happy") || norm.includes("cheerful")) return dict.reports.moodHappy;
  if (norm.includes("calm") || norm.includes("relaxed")) return dict.reports.moodCalm;
  if (norm.includes("sleep") || norm.includes("tired")) return dict.reports.moodSleepy;
  if (norm.includes("fuss") || norm.includes("cranky") || norm.includes("upset")) return dict.reports.moodFussy;
  if (norm.includes("play") || norm.includes("energ")) return dict.reports.moodEnergetic;
  return raw;
}

export function translateApiError(
  rawInput: unknown,
  dict: TranslationDictionary,
): string {
  const errObj = rawInput && typeof rawInput === "object" ? (rawInput as any) : null;
  const status = errObj?.response?.status ?? errObj?.status;
  const extracted =
    typeof rawInput === "string"
      ? rawInput
      : errObj?.response?.data?.error ||
      errObj?.response?.data?.message ||
      errObj?.message ||
      "";
  const rawMessage = typeof extracted === "string" ? extracted : String(extracted || "");
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("invalid email or password") ||
    lower.includes("invalid credentials") ||
    lower.includes("current password is incorrect") ||
    lower.includes("application credentials")
  ) {
    return dict.errors.invalidCredentials;
  }
  if (status === 401) return dict.errors.unauthorized;
  if (status === 403) return dict.errors.forbidden;
  if (status === 404) return dict.errors.notFound;
  if (status === 429) {
    return dict.common.back === "ተመለስ"
      ? "በጣም ብዙ ጥያቄዎች ተልከዋል። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።"
      : "Too many requests right now. Please wait a moment and try again.";
  }
  if (status === 502 || status === 503 || status === 504) {
    return dict.common.back === "ተመለስ"
      ? "ሰርቨሩ እየተነሳ ነው ወይም ለጊዜው አይገኝም፤ እባክዎ ከጥቂት ሰከንዶች በኋላ እንደገና ይሞክሩ።"
      : "Server is waking up or temporarily unavailable. Please try again in a few seconds.";
  }
  if (typeof status === "number" && status >= 500) return dict.errors.serverError;

  if (!rawMessage) return dict.errors.serverError;
  if (lower.includes("network") || lower.includes("econn") || lower.includes("timeout")) {
    return dict.errors.network;
  }
  if (lower.includes("unauthorized") || lower.includes("token expired") || lower.includes("jwt")) {
    return dict.errors.unauthorized;
  }
  if (lower.includes("forbidden") || lower.includes("not allowed") || lower.includes("permission")) {
    return dict.errors.forbidden;
  }
  if (lower.includes("not found")) {
    return dict.errors.notFound;
  }
  return rawMessage;
}

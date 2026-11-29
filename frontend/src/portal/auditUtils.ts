/**
 * auditUtils.ts
 * Formats raw database audit records and JSON metadata into clean, human-readable labels.
 * SRS Ref: §4.13 Audit and Accountability Requirements, NFR-PRV-02, NFR-USA-01.
 */

import { getActiveLocale, Locale } from "../i18n";

export function formatTargetEntity(targetTable?: string, targetId?: string | number, locale: Locale = getActiveLocale()): string {
  if (!targetTable) return "—";

  const tableLabels: Record<string, string> = locale === "am" ? {
    daycares: "ዴይኬር",
    users: "የተጠቃሚ አካውንት",
    children: "የልጅ መረጃ",
    attendance: "የመገኘት መዝገብ",
    health_records: "የጤና መዝገብ",
    announcements: "ማስታወቂያ",
    orders: "የሱቅ ትዕዛዝ",
    order_items: "የትዕዛዝ ዕቃ",
    invoices: "ደረሰኝ",
    payments: "ክፍያ",
    daycare_applications: "ማመልከቻ",
    subscription_packages: "የአባልነት እቅድ",
    front_desk_assignments: "የበር ተረኛ ምደባ",
    care_instructions: "የእንክብካቤ መመሪያ",
    emergency_contacts: "የአደጋ ጊዜ ተጠሪ",
    rooms: "ክፍል",
    events: "የካሌንደር ዝግጅት",
    messages: "ቀጥታ መልዕክት",
    auth_sessions: "የመግቢያ ክፍለ ጊዜ",
  } : {
    daycares: "Daycare",
    users: "User Account",
    children: "Child Profile",
    attendance: "Attendance Record",
    health_records: "Health Record",
    announcements: "Announcement",
    orders: "Store Order",
    order_items: "Order Item",
    invoices: "Invoice",
    payments: "Payment",
    daycare_applications: "Application",
    subscription_packages: "Subscription Package",
    front_desk_assignments: "Front Desk Assignment",
    care_instructions: "Care Instruction",
    emergency_contacts: "Emergency Contact",
    rooms: "Classroom",
    events: "Calendar Event",
    messages: "Direct Message",
    auth_sessions: "Auth Session",
  };

  const label =
    tableLabels[targetTable] ||
    targetTable
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return targetId ? `${label} #${targetId}` : label;
}

export function formatAuditAction(action?: string, locale: Locale = getActiveLocale()): string {
  if (!action) return locale === "am" ? "ድርጊት" : "Action";
  return action
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function formatAuditDetails(
  action: string,
  metadata: any,
  targetTable?: string,
  targetId?: string | number,
  locale: Locale = getActiveLocale()
): string {
  const isAm = locale === "am";
  if (!metadata) {
    if (targetTable && targetId) {
      return isAm ? `በ${formatTargetEntity(targetTable, targetId, locale)} ላይ የተፈጸመ` : `Targeted ${formatTargetEntity(targetTable, targetId, locale)}`;
    }
    return isAm ? "ድርጊቱ በተሳካ ሁኔታ ተጠናቋል" : "Action completed successfully";
  }

  let m = metadata;
  if (typeof m === "string") {
    try {
      m = JSON.parse(m);
    } catch {
      return m;
    }
  }

  if (typeof m !== "object" || m === null) {
    return String(m);
  }

  const act = (action || "").toUpperCase();

  // Daycare Onboarding & Applications
  if (act.includes("APPLICATION_APPROVED")) {
    const appId = m.application_id || targetId || "";
    return isAm
      ? `ማመልከቻ ${appId ? `#${appId} ` : ""}ጸድቆ ዴይኬሩ ተከፍቷል`
      : `Application ${appId ? `#${appId} ` : ""}approved & center initialized`;
  }
  if (act.includes("APPLICATION_REJECTED")) {
    const appId = m.application_id || targetId || "";
    return isAm
      ? `ማመልከቻ ${appId ? `#${appId} ` : ""}ውድቅ ተደርጓል${m.reason ? `፦ "${m.reason}"` : ""}`
      : `Application ${appId ? `#${appId} ` : ""}rejected${m.reason ? `: "${m.reason}"` : ""}`;
  }
  if (act.includes("APPLICATION_PURGED")) {
    const appId = m.application_id || targetId || "";
    return isAm
      ? `ማመልከቻ ${appId ? `#${appId} ` : ""}ከመዝገብ ተሰርዟል`
      : `Application ${appId ? `#${appId} ` : ""}purged from archive`;
  }
  if (act.includes("DAYCARE_REGISTERED")) {
    return isAm
      ? `አዲስ ዴይኬር ተመዝግቧል፦ ${m.daycare_name || targetId || "ማረጋገጫ በመጠባበቅ ላይ"}`
      : `New daycare registered: ${m.daycare_name || targetId || "Pending approval"}`;
  }
  if (act.includes("DAYCARE_APPROVED")) {
    return isAm ? "ዴይኬሩ ተረጋግጦ ስራ ጀምሯል" : "Daycare center verified and activated";
  }

  // Payments and Invoicing
  if (act.includes("CHILD_PAYMENT") || act.includes("PAYMENT_RECORDED") || act.includes("PAYMENT_SUCCESS")) {
    const parts: string[] = [];
    if (m.amount_paid != null) parts.push(`${Number(m.amount_paid).toLocaleString()} ${isAm ? "ብር" : "ETB"}`);
    if (m.payment_method) {
      const method = m.payment_method.replace(/_/g, " ");
      parts.push(isAm ? `በ${method}` : `via ${method.charAt(0).toUpperCase() + method.slice(1)}`);
    }
    if (m.invoice_id) parts.push(isAm ? `(ደረሰኝ #${m.invoice_id})` : `(Invoice #${m.invoice_id})`);
    if (m.receipt_number) parts.push(`[${m.receipt_number}]`);
    return parts.length > 0
      ? parts.join(" ")
      : isAm
        ? `ለደረሰኝ #${m.invoice_id || targetId || "—"} ክፍያ ተመዝግቧል`
        : `Payment recorded for Invoice #${m.invoice_id || targetId || "—"}`;
  }
  if (act.includes("INVOICES_MONTHLY") || act.includes("INVOICE_GENERATED")) {
    const total = m.total_billed != null ? `${Number(m.total_billed).toLocaleString()} ${isAm ? "ብር" : "ETB"}` : "";
    const period = m.billing_period ? `${isAm ? "ለ" : "for "}${m.billing_period}` : "";
    const count = m.generated_count != null ? `(${m.generated_count} ${isAm ? "ተዘጋጅቷል" : "issued"})` : "";
    return `${isAm ? "ወርሃዊ ደረሰኞች ተዘጋጅተዋል፦" : "Generated monthly invoices:"} ${total} ${period} ${count}`.trim();
  }

  // Subscription and Packages
  if (act.includes("SUBSCRIPTION")) {
    if (m.reason) return isAm ? `አባልነት ተቀይሯል፦ ${m.reason}` : `Subscription changed: ${m.reason}`;
    if (m.plan) return isAm ? `የአባልነት እቅድ ወደ ${m.plan} ተቀይሯል` : `Subscription plan set to ${m.plan}`;
    return isAm ? "የአባልነት ሁኔታ ታድሷል" : "Subscription status updated";
  }
  if (act.includes("PACKAGE_UPDATED")) {
    if (m.package_name) return isAm ? `"${m.package_name}" እቅድ ተሻሽሏል` : `Updated package "${m.package_name}"`;
    return isAm ? "የአባልነት እቅድ ቅንብር ተሻሽሏል" : "Subscription package parameters updated";
  }

  // Attendance & Check-in
  if (act.includes("ATTENDANCE")) {
    const type = m.type || m.event_type || "status";
    const child = m.child_name || (m.child_id ? `${isAm ? "ልጅ #" : "Child #"}${m.child_id}` : "");
    return isAm ? `የመገኘት መዝገብ (${type}) ${child}`.trim() : `Attendance ${type} recorded ${child}`.trim();
  }

  // Biometric & Pickup Verification
  if (act.includes("PICKUP")) {
    const guardian = m.guardian_name ? `${isAm ? "በ" : "by "}${m.guardian_name}` : "";
    const method = m.method ? `(${m.method})` : "";
    return isAm ? `መውሰጃ ተረጋግጧል ${guardian} ${method}`.trim() : `Pickup verified ${guardian} ${method}`.trim();
  }

  // Health & Incident
  if (act.includes("HEALTH_RECORD")) {
    const child = m.child_id ? `${isAm ? " ለልጅ #" : " for Child #"}${m.child_id}` : "";
    return m.parent_notified
      ? isAm
        ? `የጤና መረጃ ለወላጅ ተልኳል${child}`
        : `Health incident notification dispatched to parent${child}`
      : isAm
        ? `የጤና መረጃ ተመዝግቧል${child}`
        : `Health incident logged${child}`;
  }

  // Announcements & Communication
  if (act.includes("ANNOUNCEMENT")) {
    const aud = m.audience ? `(${isAm ? "ተደራሽነት፦" : "Audience:"} ${m.audience})` : "";
    return isAm
      ? `ማስታወቂያ ${m.title ? `"${m.title}"` : "ወጥቷል"} ${aud}`.trim()
      : `Announcement ${m.title ? `"${m.title}"` : "published"} ${aud}`.trim();
  }

  // Auth, Password & Security
  if (act.includes("PASSWORD_RESET") || act.includes("AUTH_")) {
    if (m.reason) return isAm ? `የደህንነት ድርጊት፦ ${m.reason}` : `Security event: ${m.reason}`;
    return isAm ? "የመግቢያ ደህንነት ድርጊት ተመዝግቧል" : "Authentication event logged";
  }

  // Direct attributes
  if (m.reason) return `${isAm ? "ምክንያት፦" : "Reason:"} ${m.reason}`;
  if (m.message) return m.message;
  if (m.description) return m.description;

  // Key-value formatted fallback (never raw JSON curly brackets)
  const entries = Object.entries(m).filter(
    ([k, v]) => v !== undefined && v !== null && typeof v !== "object" && k !== "id"
  );
  if (entries.length > 0) {
    return entries
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
      .join(" · ");
  }

  return isAm ? "ድርጊቱ በተሳካ ሁኔታ ተጠናቋል" : "Action completed successfully";
}

import { getActiveLocale } from "../i18n";

export function contactError(
  name: string,
  phone: string,
  email: string,
  emailRequired = false,
) {
  const am = getActiveLocale() === "am";
  if (!name.trim()) return am ? "እባክዎ ሙሉ ስም ያስገቡ።" : "Enter a full name.";
  if (phone.replace(/\D/g, "").length < 9) return am ? "እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ።" : "Enter a valid phone number.";
  if (
    (emailRequired || email.trim()) &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  )
    return am ? "እባክዎ ትክክለኛ ኢሜይል ያስገቡ።" : "Enter a valid email address.";
  return "";
}

import type { Locale } from '../i18n';

export function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const ch of value) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp <= 0x7f) bytes += 1;
    else if (cp <= 0x7ff) bytes += 2;
    else if (cp <= 0xffff) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
  locale: Locale = 'en',
): string | null {
  const isAm = locale === 'am';
  if (!currentPassword) {
    return isAm ? 'አሁን ያለዎትን የይለፍ ቃል ያስገቡ።' : 'Enter your current password.';
  }
  if (!newPassword || newPassword.length < 8) {
    return isAm ? 'አዲሱ የይለፍ ቃል ቢያንስ 8 ፊደል መሆን አለበት።' : 'New password must be at least 8 characters long.';
  }
  if (utf8ByteLength(newPassword) > 72) {
    return isAm ? 'የይለፍ ቃሉ ከ72 ባይት መብለጥ የለበትም።' : 'New password must be at most 72 UTF-8 bytes.';
  }
  if (newPassword === currentPassword) {
    return isAm ? 'አዲሱ የይለፍ ቃል ከአሁኑ የተለየ መሆን አለበት።' : 'New password must be different from your current password.';
  }
  if (newPassword !== confirmPassword) {
    return isAm ? 'አዲሱ የይለፍ ቃል እና ማረጋገጫው አይመሳሰሉም።' : 'New password and confirmation do not match.';
  }
  return null;
}


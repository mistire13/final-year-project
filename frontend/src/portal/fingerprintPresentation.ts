export function isFingerprintNotRecognized(raw?: string | null): boolean {
  const message = String(raw || "").toLowerCase();
  return (
    message.includes("no_match") ||
    message.includes("does not match") ||
    message.includes("not recognized") ||
    message.includes("not found")
  );
}

export function fingerprintFailureMessage(raw?: string | null, locale?: "en" | "am"): string {
  const isAm = locale === "am";
  const message = String(raw || "").toLowerCase();
  const sensorError = /(?:^|\s)(capture|image|search)\s+(\d+)\b/.exec(message);
  if (sensorError) {
    const code = Number(sensorError[2]);
    if ([1, 14, 254, 255].includes(code)) {
      return isAm
        ? `የጣት አሻራ ስካነሩ የግንኙነት ስህተት አሳይቷል (${sensorError[1].toUpperCase()} ${code})። የUSB ገመዱን እና ኃይሉን አረጋግጠው እንደገና ያገናኙት።`
        : `The fingerprint sensor reported a communication error (${sensorError[1].toUpperCase()} ${code}). Check its power, wiring, and USB connection, then reconnect the scanner.`;
    }
    if ([3, 6, 7, 21].includes(code)) {
      return isAm
        ? `ስካነሩ የጣት አሻራውን በግልጽ ማንበብ አልቻለም (${sensorError[1].toUpperCase()} ${code})። ስካነሩን አጽድተው ጣቱን በትክክል ያኑሩ።`
        : `The scanner could not read the fingerprint clearly (${sensorError[1].toUpperCase()} ${code}). Clean the sensor, reposition the finger, and try again.`;
    }
    return isAm
      ? `የጣት አሻራ ስካነሩ ስህተት አሳይቷል (${sensorError[1].toUpperCase()} ${code})። ስካነሩን አረጋግጠው እንደገና ይሞክሩ።`
      : `The fingerprint sensor reported an error (${sensorError[1].toUpperCase()} ${code}). Check the sensor and try again.`;
  }
  if (isFingerprintNotRecognized(raw)) {
    return isAm
      ? "የጣት አሻራው አልተለየም። እንደገና ይሞክሩ ወይም የታወቀ የእጅ ማረጋገጫ ዘዴን ይጠቀሙ።"
      : "Fingerprint not recognized. Try again or use the approved manual identity check.";
  }
  if (message.includes("timeout") || message.includes("timed out")) {
    return isAm
      ? "የመቃኘት ጊዜው አብቅቷል። አሳዳጊው ጣቱን በጥብቅ እንዲያኖር ጠይቀው እንደገና ይሞክሩ።"
      : "The scan timed out. Ask the adult to place their finger firmly on the sensor and try again.";
  }
  if (
    message.includes("sensor_unavailable") ||
    message.includes("not connected") ||
    message.includes("disconnected") ||
    message.includes("connection")
  ) {
    return isAm
      ? "የጣት አሻራ ስካነሩ አልተገናኘም። የUSB ግንኙነቱን አረጋግጠው እንደገና ያገናኙት።"
      : "The fingerprint scanner is not connected. Check the USB connection and reconnect it.";
  }
  if (message.includes("cancel")) {
    return isAm
      ? "የጣት አሻራ መቃኘቱ ተሰርዟል። አሳዳጊው ዝግጁ ሲሆን አዲስ ፍተሻ ይጀምሩ።"
      : "The fingerprint scan was cancelled. Start a new scan when the adult is ready.";
  }
  return isAm
    ? "የጣት አሻራ ማረጋገጫውን ማጠናቀቅ አልተቻለም። ስካነሩን አረጋግጠው እንደገና ይሞክሩ።"
    : "Fingerprint verification could not be completed. Check the scanner and try again.";
}

export function pickupRequestError(error: any, fallback: string, locale?: "en" | "am"): { message: string; sessionError: boolean } {
  if (error?.response?.status === 401) {
    return {
      message: locale === "am"
        ? "የሰራተኛ መግቢያ ክፍለ-ጊዜዎ አልቋል። እንደገና ይግቡ እና መውሰዱን ይድገሙ።"
        : "Your staff session is no longer valid. Sign in again, then retry pickup.",
      sessionError: true,
    };
  }
  return { message: fallback, sessionError: false };
}

export function unresolvedPickupSlot(
  slotId: number,
  lookup: { reason_code?: string; reason?: string },
  locale?: "en" | "am",
): { state: "needs-review" | "denied"; message: string } {
  const isAm = locale === "am";
  const slot = isAm ? `የስካነር ቦታ #${slotId}` : `Sensor slot #${slotId}`;
  switch (lookup.reason_code) {
    case "unlinked_slot":
      return {
        state: "needs-review",
        message: isAm
          ? `${slot} በዚህ ዴይኬር ከማንኛውም አሳዳጊ ጋር አልተያያዘም። አስተዳዳሪው በ'አሳዳጊ ማረጋገጫ' ውስጥ 'ነባር አሻራ ቃኝ' እንዲመርጥ ይጠይቁ።`
          : `${slot} has no guardian link in this daycare. Ask an administrator to open the approved guardian’s enrollment in Guardian verification and choose Scan existing fingerprint.`,
      };
    case "ambiguous_slot":
      return {
        state: "needs-review",
        message: isAm
          ? `${slot} በዚህ ዴይኬር ከአንድ በላይ ከሆኑ አሳዳጊዎች ጋር ተያይዟል። አስተዳዳሪው እንዲያስተካክለው ይጠይቁ። ለዚህኛው 'በእጅ ማረጋገጫ'ን ይጠቀሙ።`
          : `${slot} is linked to more than one guardian in this daycare. Ask an administrator to review the conflicting links. Use Manual check for this pickup.`,
      };
    case "guardian_not_authorized":
      return {
        state: "denied",
        message: isAm
          ? `${slot} ለዚህ ልጅ የተፈቀደ አሳዳጊን አያሳይም። የተፈቀደላቸውን አሳዳጊዎች ዝርዝር ይመልከቱ።`
          : `${slot} does not identify an approved adult for this child. Check the child’s approved pickup list.`,
      };
    default:
      return {
        state: "needs-review",
        message: isAm
          ? `${slot}። ${lookup.reason || "አስተዳዳሪው ይህን ቦታ በ'አሳዳጊ ማረጋገጫ' እንዲመለከተው ይጠይቁ።"}`
          : `${slot}. ${lookup.reason || "Ask an administrator to review this slot in Guardian verification."}`,
      };
  }
}

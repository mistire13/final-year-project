export function isFingerprintNotRecognized(raw?: string | null): boolean {
  const message = String(raw || "").toLowerCase();
  return (
    message.includes("no_match") ||
    message.includes("does not match") ||
    message.includes("not recognized") ||
    message.includes("not found")
  );
}

export function fingerprintFailureMessage(raw?: string | null): string {
  const message = String(raw || "").toLowerCase();
  const sensorError = /(?:^|\s)(capture|image|search)\s+(\d+)\b/.exec(message);
  if (sensorError) {
    const code = Number(sensorError[2]);
    if ([1, 14, 254, 255].includes(code)) {
      return `The fingerprint sensor reported a communication error (${sensorError[1].toUpperCase()} ${code}). Check its power, wiring, and USB connection, then reconnect the scanner.`;
    }
    if ([3, 6, 7, 21].includes(code)) {
      return `The scanner could not read the fingerprint clearly (${sensorError[1].toUpperCase()} ${code}). Clean the sensor, reposition the finger, and try again.`;
    }
    return `The fingerprint sensor reported an error (${sensorError[1].toUpperCase()} ${code}). Check the sensor and try again.`;
  }
  if (isFingerprintNotRecognized(raw)) {
    return "Fingerprint not recognized. Try again or use the approved manual identity check.";
  }
  if (message.includes("timeout") || message.includes("timed out")) {
    return "The scan timed out. Ask the adult to place their finger firmly on the sensor and try again.";
  }
  if (
    message.includes("sensor_unavailable") ||
    message.includes("not connected") ||
    message.includes("disconnected") ||
    message.includes("connection")
  ) {
    return "The fingerprint scanner is not connected. Check the USB connection and reconnect it.";
  }
  if (message.includes("cancel")) {
    return "The fingerprint scan was cancelled. Start a new scan when the adult is ready.";
  }
  return "Fingerprint verification could not be completed. Check the scanner and try again.";
}

export function pickupRequestError(error: any, fallback: string): { message: string; sessionError: boolean } {
  if (error?.response?.status === 401) {
    return { message: "Your staff session is no longer valid. Sign in again, then retry pickup.", sessionError: true };
  }
  return { message: fallback, sessionError: false };
}

export function unresolvedPickupSlot(
  slotId: number,
  lookup: { reason_code?: string; reason?: string },
): { state: "needs-review" | "denied"; message: string } {
  const slot = `Sensor slot #${slotId}`;
  switch (lookup.reason_code) {
    case "unlinked_slot":
      return {
        state: "needs-review",
        message: `${slot} has no guardian link in this daycare. Ask an administrator to open the approved guardian’s enrollment in Guardian verification and choose Scan existing fingerprint.`,
      };
    case "ambiguous_slot":
      return {
        state: "needs-review",
        message: `${slot} is linked to more than one guardian in this daycare. Ask an administrator to review the conflicting links. Use Manual check for this pickup.`,
      };
    case "guardian_not_authorized":
      return {
        state: "denied",
        message: `${slot} does not identify an approved adult for this child. Check the child’s approved pickup list.`,
      };
    default:
      return {
        state: "needs-review",
        message: `${slot}. ${lookup.reason || "Ask an administrator to review this slot in Guardian verification."}`,
      };
  }
}

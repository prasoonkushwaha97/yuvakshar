/**
 * Generic Hindi auth messages that avoid leaking whether an email/account exists.
 */
export const GENERIC_LOGIN_ERROR_HI =
  "ईमेल या पासवर्ड गलत है। कृपया विवरण जाँचकर पुनः प्रयास करें।";

export const GENERIC_RECOVERY_SENT_HI =
  "यदि इस ईमेल से कोई खाता पंजीकृत है, तो पासवर्ड रीसेट लिंक भेज दिया गया है। कृपया अपना इनबॉक्स व स्पैम फ़ोल्डर जाँचें।";

export const GENERIC_VERIFICATION_SENT_HI =
  "यदि यह खाता सत्यापन की प्रतीक्षा में है, तो सत्यापन ईमेल भेज दिया गया है।";

/**
 * Computes remaining cooldown seconds before another verification/recovery email may be requested.
 */
export function getRemainingCooldownSeconds(
  lastSentAtMs: number | null | undefined,
  cooldownMs: number = 60_000,
  nowMs: number = Date.now()
): number {
  if (!lastSentAtMs || !Number.isFinite(lastSentAtMs)) return 0;
  const elapsed = nowMs - lastSentAtMs;
  if (elapsed >= cooldownMs) return 0;
  return Math.ceil((cooldownMs - elapsed) / 1000);
}

/**
 * Returns true if the given authentication timestamp is within maxAgeMinutes of now.
 */
export function isRecentAuthTimestamp(
  isoTimestamp: string | null | undefined,
  maxAgeMinutes: number = 30,
  nowMs: number = Date.now()
): boolean {
  if (!isoTimestamp) return false;
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return false;
  return nowMs - parsed <= maxAgeMinutes * 60_000;
}

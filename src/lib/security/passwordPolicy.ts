const COMMON_WEAK_PASSWORDS = new Set([
  "password",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "admin123",
  "yuvakshar",
  "yuvakshar123",
  "india123",
  "welcome123",
  "letmein123",
  "abc12345",
  "iloveyou",
]);

export const MIN_PASSWORD_LENGTH = 10;

export const PASSWORD_POLICY_LABEL_HI = `पासवर्ड (${MIN_PASSWORD_LENGTH}+ अक्षर)`;

export const PASSWORD_POLICY_HINT_HI =
  `कम से कम ${MIN_PASSWORD_LENGTH} अक्षर, बड़े (A–Z) व छोटे (a–z) अक्षर, अंक (0–9) और विशेष चिह्न (!@#$%^&*) अनिवार्य हैं।`;

export interface PasswordValidationResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  errorsHi: string[];
}

/**
 * Validates password strength and rejects commonly compromised patterns.
 * Uses pure local checks so zero plaintext passwords are ever transmitted to third parties.
 */
export function validateStrongPassword(password: string, email?: string): PasswordValidationResult {
  const errorsHi: string[] = [];
  const raw = typeof password === "string" ? password : "";
  const lower = raw.toLowerCase().trim();

  if (raw.length < MIN_PASSWORD_LENGTH) {
    errorsHi.push(`पासवर्ड कम से कम ${MIN_PASSWORD_LENGTH} अक्षरों का होना चाहिए।`);
  }
  if (!/[a-z]/.test(raw) || !/[A-Z]/.test(raw)) {
    errorsHi.push("पासवर्ड में बड़े (A–Z) और छोटे (a–z) दोनों अक्षर होने चाहिए।");
  }
  if (!/\d/.test(raw)) {
    errorsHi.push("पासवर्ड में कम से कम एक अंक (0–9) होना चाहिए।");
  }
  if (!/[^a-zA-Z0-9\s]/.test(raw)) {
    errorsHi.push("पासवर्ड में कम से कम एक विशेष चिह्न (जैसे !@#$%^&*) होना चाहिए।");
  }
  if (COMMON_WEAK_PASSWORDS.has(lower) || /^(.)\1{5,}$/.test(raw)) {
    errorsHi.push("यह पासवर्ड बहुत सामान्य या असुरक्षित है। कृपया एक अनूठा पासवर्ड चुनें।");
  }
  if (email && email.includes("@")) {
    const localPart = email.split("@")[0]?.toLowerCase() || "";
    if (localPart.length >= 4 && lower.includes(localPart)) {
      errorsHi.push("पासवर्ड में आपका ईमेल नाम शामिल नहीं होना चाहिए।");
    }
  }

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (raw.length >= 8) score = 1;
  if (raw.length >= 10 && /\d/.test(raw)) score = 2;
  if (raw.length >= 10 && /[a-z]/.test(raw) && /[A-Z]/.test(raw) && /\d/.test(raw)) score = 3;
  if (score === 3 && /[^a-zA-Z0-9\s]/.test(raw) && errorsHi.length === 0) {
    score = 4;
  }

  return {
    valid: errorsHi.length === 0,
    score: errorsHi.length > 0 && score >= 3 ? 2 : score,
    errorsHi,
  };
}

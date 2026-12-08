export const PROJECT_STAGES = [
  {
    value: "idea",
    label: "فكرة لسه في البداية",
    hint: "عندي فكرة وبستكشف السوق",
  },
  {
    value: "mvp",
    label: "شغال على MVP",
    hint: "بنبني أول نسخة من المنتج",
  },
  {
    value: "live",
    label: "عندي Startup قائم",
    hint: "المشروع شغال وبيكبر",
  },
] as const;

export type ProjectStage = (typeof PROJECT_STAGES)[number]["value"];

export interface RegistrationInput {
  fullName: string;
  email: string;
  whatsapp: string;
  stage: ProjectStage;
  projectBrief: string;
}

export type RegistrationField = keyof RegistrationInput;
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

const VALID_STAGES = new Set<string>(PROJECT_STAGES.map((item) => item.value));
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9]{8,15}$/;

export const MAX_BRIEF_LENGTH = 240;

/** Converts Arabic-Indic and Eastern Arabic numerals into standard ASCII digits. */
export function normalizeArabicDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (char) =>
      String(char.charCodeAt(0) - 0x0660),
    )
    .replace(/[\u06f0-\u06f9]/g, (char) =>
      String(char.charCodeAt(0) - 0x06f0),
    );
}

/** Strips formatting characters while preserving a leading '+' for international WhatsApp numbers. */
export function normalizeWhatsapp(rawValue: string): string {
  const ascii = normalizeArabicDigits(rawValue).trim();
  const hasPlus = ascii.startsWith("+");
  const digitsOnly = ascii.replace(/\D/g, "");
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

export function getStageLabel(stage: ProjectStage): string {
  return (
    PROJECT_STAGES.find((item) => item.value === stage)?.label ?? stage
  );
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export type ValidationResult =
  | { ok: true; data: RegistrationInput }
  | { ok: false; errors: RegistrationErrors };

/** Validates and normalizes incoming registration data consistently on client and server. */
export function validateRegistration(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object") {
    return {
      ok: false,
      errors: { fullName: "البيانات المرسلة غير صالحة." },
    };
  }

  const record = raw as Record<string, unknown>;

  const fullName =
    typeof record.fullName === "string"
      ? record.fullName.trim().replace(/\s+/g, " ")
      : "";
  const email =
    typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const whatsapp =
    typeof record.whatsapp === "string" ? normalizeWhatsapp(record.whatsapp) : "";
  const stage = typeof record.stage === "string" ? record.stage.trim() : "";
  const projectBrief =
    typeof record.projectBrief === "string"
      ? record.projectBrief.trim().replace(/\r\n/g, "\n")
      : "";

  const errors: RegistrationErrors = {};

  if (fullName.length < 2) {
    errors.fullName = "من فضلك اكتب اسمك بالكامل (حرفين على الأقل).";
  } else if (fullName.length > 80) {
    errors.fullName = "الاسم طويل جداً (الحد الأقصى 80 حرفاً).";
  }

  if (!email) {
    errors.email = "البريد الإلكتروني مطلوب.";
  } else if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    errors.email = "اكتب بريد إلكتروني صحيح مثل name@example.com.";
  }

  if (!whatsapp) {
    errors.whatsapp = "رقم الواتساب مطلوب.";
  } else if (!PHONE_PATTERN.test(whatsapp)) {
    errors.whatsapp =
      "اكتب رقم واتساب صحيح مكون من 8 إلى 15 رقماً (مثال: +201012345678).";
  }

  if (!VALID_STAGES.has(stage)) {
    errors.stage = "اختر مرحلة مشروعك الحالية.";
  }

  if (projectBrief.length > MAX_BRIEF_LENGTH) {
    errors.projectBrief = `النبذة طويلة جداً (الحد الأقصى ${MAX_BRIEF_LENGTH} حرفاً).`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      fullName,
      email,
      whatsapp,
      stage: stage as ProjectStage,
      projectBrief,
    },
  };
}

import {
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";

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

export interface PhoneCountryOption {
  code: CountryCode | "INTL";
  nameAr: string;
  dialCode: string;
  flag: string;
  example: string;
}

export const PHONE_COUNTRIES: readonly PhoneCountryOption[] = [
  { code: "EG", nameAr: "مصر", dialCode: "+20", flag: "🇪🇬", example: "01012345678" },
  { code: "SA", nameAr: "السعودية", dialCode: "+966", flag: "🇸🇦", example: "0501234567" },
  { code: "AE", nameAr: "الإمارات", dialCode: "+971", flag: "🇦🇪", example: "0501234567" },
  { code: "KW", nameAr: "الكويت", dialCode: "+965", flag: "🇰🇼", example: "50123456" },
  { code: "QA", nameAr: "قطر", dialCode: "+974", flag: "🇶🇦", example: "33123456" },
  { code: "BH", nameAr: "البحرين", dialCode: "+973", flag: "🇧🇭", example: "36123456" },
  { code: "OM", nameAr: "عُمان", dialCode: "+968", flag: "🇴🇲", example: "92123456" },
  { code: "JO", nameAr: "الأردن", dialCode: "+962", flag: "🇯🇴", example: "0791234567" },
  { code: "PS", nameAr: "فلسطين", dialCode: "+970", flag: "🇵🇸", example: "0591234567" },
  { code: "LB", nameAr: "لبنان", dialCode: "+961", flag: "🇱🇧", example: "70123456" },
  { code: "IQ", nameAr: "العراق", dialCode: "+964", flag: "🇮🇶", example: "07701234567" },
  { code: "MA", nameAr: "المغرب", dialCode: "+212", flag: "🇲🇦", example: "0612345678" },
  { code: "TN", nameAr: "تونس", dialCode: "+216", flag: "🇹🇳", example: "20123456" },
  { code: "DZ", nameAr: "الجزائر", dialCode: "+213", flag: "🇩🇿", example: "0551234567" },
  { code: "SD", nameAr: "السودان", dialCode: "+249", flag: "🇸🇩", example: "0912345678" },
  { code: "LY", nameAr: "ليبيا", dialCode: "+218", flag: "🇱🇾", example: "0912345678" },
  { code: "SY", nameAr: "سوريا", dialCode: "+963", flag: "🇸🇾", example: "0932123456" },
  { code: "YE", nameAr: "اليمن", dialCode: "+967", flag: "🇾🇪", example: "771234567" },
  { code: "TR", nameAr: "تركيا", dialCode: "+90", flag: "🇹🇷", example: "05321234567" },
  { code: "GB", nameAr: "بريطانيا", dialCode: "+44", flag: "🇬🇧", example: "07700900123" },
  { code: "DE", nameAr: "ألمانيا", dialCode: "+49", flag: "🇩🇪", example: "015123456789" },
  { code: "US", nameAr: "أمريكا / كندا", dialCode: "+1", flag: "🇺🇸", example: "2025550123" },
  { code: "INTL", nameAr: "دولة أخرى", dialCode: "+", flag: "🌍", example: "+33612345678" },
];

export type PhoneCountryChoice = (typeof PHONE_COUNTRIES)[number]["code"];

const COUNTRY_BY_CODE = new Map<string, PhoneCountryOption>(
  PHONE_COUNTRIES.map((country) => [country.code, country]),
);

export const EGYPT_GOVERNORATES = [
  { code: "cairo", nameAr: "القاهرة" },
  { code: "giza", nameAr: "الجيزة" },
  { code: "alexandria", nameAr: "الإسكندرية" },
  { code: "qalyubia", nameAr: "القليوبية" },
  { code: "sharqia", nameAr: "الشرقية" },
  { code: "dakahlia", nameAr: "الدقهلية" },
  { code: "gharbia", nameAr: "الغربية" },
  { code: "monufia", nameAr: "المنوفية" },
  { code: "beheira", nameAr: "البحيرة" },
  { code: "kafr_el_sheikh", nameAr: "كفر الشيخ" },
  { code: "damietta", nameAr: "دمياط" },
  { code: "port_said", nameAr: "بورسعيد" },
  { code: "ismailia", nameAr: "الإسماعيلية" },
  { code: "suez", nameAr: "السويس" },
  { code: "faiyum", nameAr: "الفيوم" },
  { code: "beni_suef", nameAr: "بني سويف" },
  { code: "minya", nameAr: "المنيا" },
  { code: "asyut", nameAr: "أسيوط" },
  { code: "sohag", nameAr: "سوهاج" },
  { code: "qena", nameAr: "قنا" },
  { code: "luxor", nameAr: "الأقصر" },
  { code: "aswan", nameAr: "أسوان" },
  { code: "red_sea", nameAr: "البحر الأحمر" },
  { code: "matrouh", nameAr: "مطروح" },
  { code: "new_valley", nameAr: "الوادي الجديد" },
  { code: "north_sinai", nameAr: "شمال سيناء" },
  { code: "south_sinai", nameAr: "جنوب سيناء" },
  { code: "abroad", nameAr: "خارج مصر / دولي" },
] as const;

export type GovernorateCode = (typeof EGYPT_GOVERNORATES)[number]["code"];

const VALID_GOVERNORATES = new Set<string>(
  EGYPT_GOVERNORATES.map((item) => item.code),
);

export interface RegistrationInput {
  fullName: string;
  email: string;
  whatsapp: string;
  governorate: GovernorateCode;
  stage: ProjectStage;
  projectBrief: string;
}

export type RegistrationField = keyof RegistrationInput;
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

const VALID_STAGES = new Set<string>(PROJECT_STAGES.map((item) => item.value));
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

/** Strips formatting characters while preserving leading '+' or converting leading '00' to '+'. */
export function cleanPhoneInput(rawValue: string): string {
  const ascii = normalizeArabicDigits(rawValue).trim();
  const compact = ascii.replace(/[\s\-().]+/g, "");
  if (compact.startsWith("00") && compact.length > 4) {
    return `+${compact.slice(2).replace(/\D/g, "")}`;
  }
  const hasPlus = compact.startsWith("+");
  const digitsOnly = compact.replace(/\D/g, "");
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

export function getPhoneCountryOption(code?: string): PhoneCountryOption {
  return (code && COUNTRY_BY_CODE.get(code)) || PHONE_COUNTRIES[0];
}

export type ParsedWhatsappResult =
  | { ok: true; e164: string; country?: string }
  | { ok: false; error: string };

/** Parses and strictly validates an international WhatsApp number into E.164 format. */
export function parseWhatsappNumber(
  rawValue: string,
  countryCode: string = "EG",
): ParsedWhatsappResult {
  const cleaned = cleanPhoneInput(rawValue);
  if (!cleaned) {
    return { ok: false, error: "رقم الواتساب مطلوب." };
  }

  const countryMeta = getPhoneCountryOption(countryCode);
  const isIntl = countryMeta.code === "INTL";

  let parsed = cleaned.startsWith("+")
    ? parsePhoneNumberFromString(cleaned)
    : isIntl
      ? parsePhoneNumberFromString(`+${cleaned}`)
      : parsePhoneNumberFromString(cleaned, countryMeta.code as CountryCode);

  // If user pasted local digits after manually removing '+', retry with the country dial code.
  if (
    (!parsed || !parsed.isValid()) &&
    !cleaned.startsWith("+") &&
    !isIntl &&
    cleaned.length >= 6
  ) {
    const withDial = parsePhoneNumberFromString(
      `${countryMeta.dialCode}${cleaned.replace(/^0+/, "")}`,
    );
    if (withDial?.isValid()) {
      parsed = withDial;
    }
  }

  if (!parsed || !parsed.isValid()) {
    if (isIntl) {
      return {
        ok: false,
        error:
          "اكتب رقم الواتساب كاملاً يبدأ بكود الدولة مثل +33612345678.",
      };
    }

    return {
      ok: false,
      error: `رقم الواتساب غير مكتمل أو غير صحيح لدولة ${countryMeta.nameAr} (مثال: ${countryMeta.example}).`,
    };
  }

  return {
    ok: true,
    e164: parsed.number,
    country: parsed.country,
  };
}

export function normalizeWhatsapp(
  rawValue: string,
  countryCode: string = "EG",
): string {
  const result = parseWhatsappNumber(rawValue, countryCode);
  return result.ok ? result.e164 : cleanPhoneInput(rawValue);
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
  const countryCode =
    typeof record.countryCode === "string" ? record.countryCode.trim() : "EG";
  const rawWhatsapp =
    typeof record.whatsapp === "string" ? record.whatsapp : "";
  const parsedWhatsapp = parseWhatsappNumber(rawWhatsapp, countryCode);
  const governorate =
    typeof record.governorate === "string" ? record.governorate.trim() : "";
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

  if (!parsedWhatsapp.ok) {
    errors.whatsapp = parsedWhatsapp.error;
  }

  if (!VALID_GOVERNORATES.has(governorate)) {
    errors.governorate = "من فضلك اختر محافظتك الحالية.";
  }

  if (!VALID_STAGES.has(stage)) {
    errors.stage = "اختر مرحلة مشروعك الحالية.";
  }

  if (projectBrief.length > MAX_BRIEF_LENGTH) {
    errors.projectBrief = `النبذة طويلة جداً (الحد الأقصى ${MAX_BRIEF_LENGTH} حرفاً).`;
  }

  if (Object.keys(errors).length > 0 || !parsedWhatsapp.ok) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      fullName,
      email,
      whatsapp: parsedWhatsapp.e164,
      governorate: governorate as GovernorateCode,
      stage: stage as ProjectStage,
      projectBrief,
    },
  };
}

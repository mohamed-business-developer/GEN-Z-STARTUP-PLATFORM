import {
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";
import { z } from "zod";
import { GOVERNORATE_CODES } from "./governorates.js";

export const PROJECT_STAGES = ["idea", "mvp", "live"] as const;
export const MEMBER_STATUSES = ["new", "approved", "rejected"] as const;
export const COMMUNITY_PLATFORMS = ["whatsapp", "discord"] as const;
export const MEMBER_SORTS = ["newest", "oldest", "name"] as const;

export type ProjectStage = (typeof PROJECT_STAGES)[number];
export type MemberStatus = (typeof MEMBER_STATUSES)[number];
export type MemberSort = (typeof MEMBER_SORTS)[number];

export const MAX_BRIEF_LENGTH = 240;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeArabicDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (char) =>
      String(char.charCodeAt(0) - 0x0660),
    )
    .replace(/[\u06f0-\u06f9]/g, (char) =>
      String(char.charCodeAt(0) - 0x06f0),
    );
}

function cleanPhoneInput(rawValue: string): string {
  const ascii = normalizeArabicDigits(rawValue).trim();
  const compact = ascii.replace(/[\s\-().]+/g, "");
  if (compact.startsWith("00") && compact.length > 4) {
    return `+${compact.slice(2).replace(/\D/g, "")}`;
  }
  const hasPlus = compact.startsWith("+");
  const digitsOnly = compact.replace(/\D/g, "");
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

export function normalizeWhatsapp(
  rawValue: string,
  countryCode: string = "EG",
): string {
  const cleaned = cleanPhoneInput(rawValue);
  if (!cleaned) return "";

  const parsed = cleaned.startsWith("+")
    ? parsePhoneNumberFromString(cleaned)
    : countryCode === "INTL"
      ? parsePhoneNumberFromString(`+${cleaned}`)
      : parsePhoneNumberFromString(cleaned, (countryCode || "EG") as CountryCode);

  return parsed?.isValid() ? parsed.number : "";
}

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export const registerSchema = z
  .object({
    fullName: z
      .string({ required_error: "من فضلك اكتب اسمك بالكامل." })
      .transform((v) => stripControlChars(v).trim().replace(/\s+/g, " "))
      .refine(
        (v) => v.length >= 2,
        "من فضلك اكتب اسمك بالكامل (حرفين على الأقل).",
      )
      .refine((v) => v.length <= 80, "الاسم طويل جداً (الحد الأقصى 80 حرفاً)."),
    email: z
      .string({ required_error: "البريد الإلكتروني مطلوب." })
      .transform((v) => stripControlChars(v).trim().toLowerCase())
      .refine(
        (v) => EMAIL_PATTERN.test(v) && v.length <= 120,
        "اكتب بريد إلكتروني صحيح مثل name@example.com.",
      ),
    countryCode: z.string().trim().max(8).optional().default("EG"),
    whatsapp: z.string({ required_error: "رقم الواتساب مطلوب." }),
    governorate: z.enum(GOVERNORATE_CODES, {
      errorMap: () => ({ message: "من فضلك اختر محافظتك الحالية." }),
    }),
    stage: z.enum(PROJECT_STAGES, {
      errorMap: () => ({ message: "اختر مرحلة مشروعك الحالية." }),
    }),
    projectBrief: z
      .string()
      .optional()
      .default("")
      .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n"))
      .refine(
        (v) => v.length <= MAX_BRIEF_LENGTH,
        `النبذة طويلة جداً (الحد الأقصى ${MAX_BRIEF_LENGTH} حرفاً).`,
      ),
  })
  .transform((data, ctx) => {
    const normalized = normalizeWhatsapp(data.whatsapp, data.countryCode);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["whatsapp"],
        message:
          "رقم الواتساب غير مكتمل أو ينقصه كود الدولة الصحيح (مثال: +201012345678).",
      });
      return z.NEVER;
    }

    return {
      fullName: data.fullName,
      email: data.email,
      whatsapp: normalized,
      governorate: data.governorate,
      stage: data.stage,
      projectBrief: data.projectBrief,
    };
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => EMAIL_PATTERN.test(v), "البريد الإلكتروني غير صحيح."),
  password: z
    .string()
    .min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل."),
});

export const memberQuerySchema = z.object({
  search: z
    .string()
    .max(120)
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
  stage: z
    .enum(["all", ...PROJECT_STAGES])
    .optional()
    .default("all"),
  status: z
    .enum(["all", ...MEMBER_STATUSES])
    .optional()
    .default("all"),
  governorate: z
    .enum(["all", "unspecified", ...GOVERNORATE_CODES])
    .optional()
    .default("all"),
  sort: z.enum(MEMBER_SORTS).optional().default("newest"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const updateStatusSchema = z.object({
  status: z.enum(MEMBER_STATUSES, {
    errorMap: () => ({ message: "حالة العضو غير صالحة." }),
  }),
});

export const updateMemberSchema = z
  .object({
    status: z.enum(MEMBER_STATUSES).optional(),
    adminNotes: z
      .string()
      .max(1000, "ملاحظات الإدارة يجب ألا تتجاوز 1000 حرف.")
      .transform((v) => stripControlChars(v).trim())
      .optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.adminNotes !== undefined,
    { message: "لا توجد بيانات للتحديث." },
  );

export const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  status: z.enum(MEMBER_STATUSES),
});

export const bulkIdsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
});

export const updateSettingsSchema = z.object({
  registrationOpen: z.boolean(),
  communityPlatform: z.enum(COMMUNITY_PLATFORMS),
  communityInviteUrl: z
    .string()
    .trim()
    .refine(
      (v) => {
        if (!v) return true;
        try {
          const parsed = new URL(v);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "رابط الدعوة يجب أن يبدأ بـ https:// أو http://." },
    ),
  welcomeMessageTemplate: z
    .string()
    .transform((v) => stripControlChars(v).trim())
    .refine((v) => v.length >= 5, "اكتب رسالة ترحيب واضحة.")
    .refine(
      (v) => v.length <= 500,
      "رسالة الترحيب يجب ألا تتجاوز 500 حرف.",
    ),
  emailNotificationsEnabled: z.boolean().optional().default(true),
  notificationEmail: z
    .string()
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim().toLowerCase())
    .refine(
      (v) => !v || (EMAIL_PATTERN.test(v) && v.length <= 120),
      "اكتب بريد إلكتروني صحيح لاستلام الإشعارات.",
    ),
});

export const updateGovernoratesSchema = z.object({
  governorates: z
    .array(
      z.object({
        code: z.enum(GOVERNORATE_CODES),
        inviteUrl: z
          .string()
          .trim()
          .max(500, "رابط الجروب طويل جداً.")
          .refine(
            (v) => {
              if (!v) return true;
              try {
                const parsed = new URL(v);
                return (
                  parsed.protocol === "https:" || parsed.protocol === "http:"
                );
              } catch {
                return false;
              }
            },
            { message: "رابط جروب الواتساب يجب أن يبدأ بـ https:// أو http://." },
          ),
        isActive: z.boolean(),
      }),
    )
    .min(1)
    .max(30),
});

export const uuidParamSchema = z.string().uuid("معرّف العضو غير صالح.");

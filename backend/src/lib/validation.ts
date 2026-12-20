import {
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";
import { z } from "zod";
import { GOVERNORATE_CODES } from "./governorates.js";
import { COMMUNITY_PERMISSIONS } from "./roles.js";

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
    governorate: z
      .enum(["unspecified", ...GOVERNORATE_CODES])
      .optional()
      .default("unspecified"),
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

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ required_error: "كلمة المرور الحالية مطلوبة." })
    .min(1, "كلمة المرور الحالية مطلوبة."),
  newPassword: z
    .string({ required_error: "كلمة المرور الجديدة مطلوبة." })
    .min(8, "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.")
    .max(100, "كلمة المرور الجديدة طويلة جداً."),
});

export const FOLLOW_UP_STATUSES = [
  "pending",
  "contacted",
  "invited",
  "joined",
] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const MEMBER_EMAIL_PRESETS = [
  "welcome",
  "follow_up",
  "rejection",
  "custom",
] as const;
export type MemberEmailPreset = (typeof MEMBER_EMAIL_PRESETS)[number];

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
  followUp: z
    .enum(["all", ...FOLLOW_UP_STATUSES])
    .optional()
    .default("all"),
  assignedTo: z.string().trim().optional().default("all"),
  tag: z
    .string()
    .max(40)
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
  governorate: z
    .enum(["all", "unspecified", ...GOVERNORATE_CODES])
    .optional()
    .default("all"),
  sort: z.enum(MEMBER_SORTS).optional().default("newest"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  includeSummary: z
    .enum(["true", "false"])
    .optional()
    .default("true")
    .transform((v) => v !== "false"),
});

export const updateStatusSchema = z.object({
  status: z.enum(MEMBER_STATUSES, {
    errorMap: () => ({ message: "حالة العضو غير صالحة." }),
  }),
});

export const createMemberSchema = z
  .object({
    fullName: z
      .string({ required_error: "من فضلك اكتب اسم العضو بالكامل." })
      .transform((v) => stripControlChars(v).trim().replace(/\s+/g, " "))
      .refine((v) => v.length >= 2, "الاسم يجب أن يكون حرفين على الأقل.")
      .refine((v) => v.length <= 80, "الاسم طويل جداً (الحد الأقصى 80 حرفاً)."),
    email: z
      .string({ required_error: "البريد الإلكتروني مطلوب." })
      .transform((v) => stripControlChars(v).trim().toLowerCase())
      .refine(
        (v) => EMAIL_PATTERN.test(v) && v.length <= 120,
        "البريد الإلكتروني غير صحيح.",
      ),
    countryCode: z.string().trim().max(8).optional().default("EG"),
    whatsapp: z.string({ required_error: "رقم الواتساب مطلوب." }),
    governorate: z
      .enum(["unspecified", ...GOVERNORATE_CODES])
      .optional()
      .default("unspecified"),
    stage: z.enum(PROJECT_STAGES).optional().default("idea"),
    status: z.enum(MEMBER_STATUSES).optional().default("approved"),
    projectBrief: z
      .string()
      .optional()
      .default("")
      .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n"))
      .refine(
        (v) => v.length <= MAX_BRIEF_LENGTH,
        `النبذة طويلة جداً (الحد الأقصى ${MAX_BRIEF_LENGTH} حرفاً).`,
      ),
    adminNotes: z
      .string()
      .max(1000, "ملاحظات الإدارة يجب ألا تتجاوز 1000 حرف.")
      .optional()
      .default("")
      .transform((v) => stripControlChars(v).trim()),
    followUpStatus: z.enum(FOLLOW_UP_STATUSES).optional().default("pending"),
    tags: z
      .array(
        z
          .string()
          .transform((v) => stripControlChars(v).trim())
          .refine((v) => v.length >= 1 && v.length <= 32),
      )
      .max(10)
      .optional()
      .default([]),
    assignedTo: z.string().uuid().nullable().optional().default(null),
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
      status: data.status,
      projectBrief: data.projectBrief,
      adminNotes: data.adminNotes,
      followUpStatus: data.followUpStatus,
      tags: Array.from(new Set(data.tags)),
      assignedTo: data.assignedTo,
    };
  });

export const updateMemberSchema = z
  .object({
    fullName: z
      .string()
      .transform((v) => stripControlChars(v).trim().replace(/\s+/g, " "))
      .refine((v) => v.length >= 2, "الاسم يجب أن يكون حرفين على الأقل.")
      .refine((v) => v.length <= 80, "الاسم طويل جداً.")
      .optional(),
    email: z
      .string()
      .transform((v) => stripControlChars(v).trim().toLowerCase())
      .refine(
        (v) => EMAIL_PATTERN.test(v) && v.length <= 120,
        "البريد الإلكتروني غير صحيح.",
      )
      .optional(),
    countryCode: z.string().trim().max(8).optional().default("EG"),
    whatsapp: z.string().optional(),
    governorate: z.enum(["unspecified", ...GOVERNORATE_CODES]).optional(),
    stage: z.enum(PROJECT_STAGES).optional(),
    projectBrief: z
      .string()
      .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n"))
      .refine(
        (v) => v.length <= MAX_BRIEF_LENGTH,
        `النبذة طويلة جداً (الحد الأقصى ${MAX_BRIEF_LENGTH} حرفاً).`,
      )
      .optional(),
    status: z.enum(MEMBER_STATUSES).optional(),
    adminNotes: z
      .string()
      .max(1000, "ملاحظات الإدارة يجب ألا تتجاوز 1000 حرف.")
      .transform((v) => stripControlChars(v).trim())
      .optional(),
    followUpStatus: z.enum(FOLLOW_UP_STATUSES).optional(),
    tags: z
      .array(
        z
          .string()
          .transform((v) => stripControlChars(v).trim())
          .refine((v) => v.length >= 1 && v.length <= 32),
      )
      .max(10)
      .optional(),
    assignedTo: z.string().uuid("معرّف المشرف غير صالح.").nullable().optional(),
  })
  .transform((data, ctx) => {
    let normalizedWhatsapp: string | undefined;
    if (data.whatsapp !== undefined) {
      normalizedWhatsapp = normalizeWhatsapp(data.whatsapp, data.countryCode);
      if (!normalizedWhatsapp) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["whatsapp"],
          message:
            "رقم الواتساب غير مكتمل أو ينقصه كود الدولة الصحيح (مثال: +201012345678).",
        });
        return z.NEVER;
      }
    }

    const hasUpdates =
      data.fullName !== undefined ||
      data.email !== undefined ||
      normalizedWhatsapp !== undefined ||
      data.governorate !== undefined ||
      data.stage !== undefined ||
      data.projectBrief !== undefined ||
      data.status !== undefined ||
      data.adminNotes !== undefined ||
      data.followUpStatus !== undefined ||
      data.tags !== undefined ||
      data.assignedTo !== undefined;

    if (!hasUpdates) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "لا توجد بيانات للتحديث.",
      });
      return z.NEVER;
    }

    return {
      fullName: data.fullName,
      email: data.email,
      whatsapp: normalizedWhatsapp,
      governorate: data.governorate,
      stage: data.stage,
      projectBrief: data.projectBrief,
      status: data.status,
      adminNotes: data.adminNotes,
      followUpStatus: data.followUpStatus,
      tags: data.tags ? Array.from(new Set(data.tags)) : undefined,
      assignedTo: data.assignedTo,
    };
  });

export const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  status: z.enum(MEMBER_STATUSES),
});

export const bulkFollowUpSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  followUpStatus: z.enum(FOLLOW_UP_STATUSES),
});

export const bulkAssignSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  assignedTo: z.string().uuid().nullable(),
});

export const bulkEmailSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(25),
  preset: z.enum(["welcome", "follow_up"] as const).default("welcome"),
});

export const sendMemberEmailSchema = z.object({
  preset: z.enum(MEMBER_EMAIL_PRESETS),
  subject: z
    .string()
    .max(160, "عنوان الرسالة طويل جداً.")
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
  body: z
    .string()
    .max(2500, "محتوى الرسالة طويل جداً.")
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n")),
});

export const recordMemberContactSchema = z.object({
  channel: z.enum(["whatsapp", "email", "note"]),
  templateKey: z
    .string()
    .max(40)
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
  followUpStatus: z.enum(FOLLOW_UP_STATUSES).optional(),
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
  autoEmailOnApprove: z.boolean().optional().default(false),
});

export const ADMIN_ROLES = [
  "super_admin",
  "community_admin",
  "group_admin",
] as const;
export const TASK_KINDS = ["task", "target"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const TASK_STATUSES = ["todo", "in_progress", "review", "done"] as const;
export const TASK_METRIC_TYPES = [
  "manual",
  "members_total",
  "members_approved",
] as const;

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
        description: z
          .string()
          .max(500, "وصف الجروب يجب ألا يتجاوز 500 حرف.")
          .optional()
          .default("")
          .transform((v) => stripControlChars(v).trim()),
        rules: z
          .string()
          .max(2000, "قوانين الجروب يجب ألا تتجاوز 2000 حرف.")
          .optional()
          .default("")
          .transform((v) => stripControlChars(v).trim()),
        welcomeTemplate: z
          .string()
          .max(500, "رسالة الترحيب الخاصة بالجروب يجب ألا تتجاوز 500 حرف.")
          .optional()
          .default("")
          .transform((v) => stripControlChars(v).trim()),
      }),
    )
    .min(1)
    .max(30),
});

export const createAdminSchema = z
  .object({
    name: z
      .string({ required_error: "اسم المشرف مطلوب." })
      .transform((v) => stripControlChars(v).trim().replace(/\s+/g, " "))
      .refine((v) => v.length >= 2, "الاسم يجب أن يكون حرفين على الأقل.")
      .refine((v) => v.length <= 80, "الاسم طويل جداً."),
    email: z
      .string({ required_error: "البريد الإلكتروني مطلوب." })
      .transform((v) => stripControlChars(v).trim().toLowerCase())
      .refine(
        (v) => EMAIL_PATTERN.test(v) && v.length <= 120,
        "البريد الإلكتروني غير صحيح.",
      ),
    password: z
      .string({ required_error: "كلمة المرور مطلوبة." })
      .min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل.")
      .max(100),
    role: z
      .enum(ADMIN_ROLES, {
        errorMap: () => ({
          message: "الصلاحية يجب أن تكون super_admin أو community_admin.",
        }),
      })
      .transform((r) =>
        r === "super_admin" ? ("super_admin" as const) : ("community_admin" as const),
      ),
    permissions: z.array(z.enum(COMMUNITY_PERMISSIONS)).max(15).optional(),
    managedGovernorates: z
      .array(z.enum(GOVERNORATE_CODES))
      .max(30)
      .optional()
      .default([]),
    isActive: z.boolean().optional().default(true),
  })
  .refine(
    (data) =>
      data.role === "super_admin" ||
      data.permissions === undefined ||
      data.permissions.length > 0,
    { message: "اختر صلاحية واحدة على الأقل لمشرف الـ Community." },
  );

export const updateAdminSchema = z
  .object({
    name: z
      .string()
      .transform((v) => stripControlChars(v).trim().replace(/\s+/g, " "))
      .refine((v) => v.length >= 2, "الاسم يجب أن يكون حرفين على الأقل.")
      .refine((v) => v.length <= 80, "الاسم طويل جداً.")
      .optional(),
    email: z
      .string()
      .transform((v) => stripControlChars(v).trim().toLowerCase())
      .refine(
        (v) => EMAIL_PATTERN.test(v) && v.length <= 120,
        "البريد الإلكتروني غير صحيح.",
      )
      .optional(),
    password: z
      .string()
      .optional()
      .transform((v) => (v === undefined ? undefined : v.trim()))
      .refine(
        (v) => v === undefined || v === "" || (v.length >= 8 && v.length <= 100),
        "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.",
      ),
    role: z
      .enum(ADMIN_ROLES)
      .transform((r) =>
        r === "super_admin" ? ("super_admin" as const) : ("community_admin" as const),
      )
      .optional(),
    permissions: z.array(z.enum(COMMUNITY_PERMISSIONS)).max(15).optional(),
    managedGovernorates: z.array(z.enum(GOVERNORATE_CODES)).max(30).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.email !== undefined ||
      (data.password !== undefined && data.password !== "") ||
      data.role !== undefined ||
      data.permissions !== undefined ||
      data.managedGovernorates !== undefined ||
      data.isActive !== undefined,
    { message: "لا توجد بيانات للتحديث." },
  )
  .refine(
    (data) =>
      data.role === "super_admin" ||
      data.permissions === undefined ||
      data.permissions.length > 0,
    { message: "اختر صلاحية واحدة على الأقل لمشرف الـ Community." },
  );

export const taskQuerySchema = z.object({
  assignedTo: z.string().trim().optional().default("all"),
  governorate: z
    .enum(["all", ...GOVERNORATE_CODES])
    .optional()
    .default("all"),
  itemKind: z
    .enum(["all", ...TASK_KINDS])
    .optional()
    .default("all"),
  status: z
    .enum(["all", ...TASK_STATUSES])
    .optional()
    .default("all"),
  priority: z
    .enum(["all", ...TASK_PRIORITIES])
    .optional()
    .default("all"),
  search: z
    .string()
    .max(120)
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
});

export const createTaskSchema = z.object({
  itemKind: z.enum(TASK_KINDS),
  title: z
    .string({ required_error: "عنوان المهمة أو التارجت مطلوب." })
    .transform((v) => stripControlChars(v).trim())
    .refine((v) => v.length >= 2, "العنوان يجب أن يكون حرفين على الأقل.")
    .refine((v) => v.length <= 160, "العنوان طويل جداً (الحد الأقصى 160 حرفاً)."),
  description: z
    .string()
    .max(2000, "الوصف طويل جداً.")
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n")),
  governorateCode: z.enum(["all", ...GOVERNORATE_CODES]),
  assignedTo: z
    .string()
    .uuid("معرّف المشرف المسند إليه غير صالح.")
    .optional()
    .nullable()
    .default(null),
  priority: z.enum(TASK_PRIORITIES).optional().default("medium"),
  status: z.enum(TASK_STATUSES).optional().default("todo"),
  metricType: z.enum(TASK_METRIC_TYPES).optional().default("manual"),
  targetValue: z.coerce
    .number()
    .int()
    .min(1, "القيمة المستهدفة يجب أن تكون 1 على الأقل.")
    .max(1_000_000)
    .optional()
    .default(1),
  currentValue: z.coerce.number().int().min(0).max(1_000_000).optional().default(0),
  targetUnit: z
    .string()
    .max(40, "وحدة القياس طويلة جداً.")
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
  dueDate: z
    .string()
    .optional()
    .nullable()
    .transform((v) => {
      if (!v || !v.trim()) return null;
      const date = new Date(v);
      return Number.isNaN(date.getTime()) ? "INVALID" : date.toISOString();
    })
    .refine((v) => v !== "INVALID", "تاريخ التسليم غير صالح."),
});

export const updateTaskSchema = z
  .object({
    itemKind: z.enum(TASK_KINDS).optional(),
    title: z
      .string()
      .transform((v) => stripControlChars(v).trim())
      .refine((v) => v.length >= 2, "العنوان يجب أن يكون حرفين على الأقل.")
      .refine((v) => v.length <= 160, "العنوان طويل جداً.")
      .optional(),
    description: z
      .string()
      .max(2000, "الوصف طويل جداً.")
      .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n"))
      .optional(),
    governorateCode: z.enum(["all", ...GOVERNORATE_CODES]).optional(),
    assignedTo: z
      .string()
      .uuid("معرّف المشرف غير صالح.")
      .optional()
      .nullable(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    metricType: z.enum(TASK_METRIC_TYPES).optional(),
    targetValue: z.coerce.number().int().min(1).max(1_000_000).optional(),
    currentValue: z.coerce.number().int().min(0).max(1_000_000).optional(),
    targetUnit: z
      .string()
      .max(40)
      .transform((v) => stripControlChars(v).trim())
      .optional(),
    completionNotes: z
      .string()
      .max(2000, "ملاحظات التنفيذ طويلة جداً.")
      .transform((v) => stripControlChars(v).trim().replace(/\r\n/g, "\n"))
      .optional(),
    dueDate: z
      .string()
      .optional()
      .nullable()
      .transform((v) => {
        if (v === undefined) return undefined;
        if (!v || !v.trim()) return null;
        const date = new Date(v);
        return Number.isNaN(date.getTime()) ? "INVALID" : date.toISOString();
      })
      .refine((v) => v !== "INVALID", "تاريخ التسليم غير صالح."),
  })
  .refine(
    (data) =>
      data.itemKind !== undefined ||
      data.title !== undefined ||
      data.description !== undefined ||
      data.governorateCode !== undefined ||
      data.assignedTo !== undefined ||
      data.priority !== undefined ||
      data.status !== undefined ||
      data.metricType !== undefined ||
      data.targetValue !== undefined ||
      data.currentValue !== undefined ||
      data.targetUnit !== undefined ||
      data.completionNotes !== undefined ||
      data.dueDate !== undefined,
    { message: "لا توجد بيانات للتحديث." },
  );

export const auditLogQuerySchema = z.object({
  entityType: z
    .enum(["all", "member", "governorate", "task", "admin", "settings"])
    .optional()
    .default("all"),
  governorate: z
    .enum(["all", ...GOVERNORATE_CODES])
    .optional()
    .default("all"),
  search: z
    .string()
    .max(120)
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim()),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

export const testEmailSchema = z.object({
  to: z
    .string()
    .optional()
    .default("")
    .transform((v) => stripControlChars(v).trim().toLowerCase())
    .refine(
      (v) => !v || (EMAIL_PATTERN.test(v) && v.length <= 120),
      "اكتب بريد إلكتروني صحيح لإرسال الرسالة التجريبية.",
    ),
});

export const uuidParamSchema = z.string().uuid("معرّف غير صالح.");

export const ADMIN_SESSION_COOKIE = "gz_admin_token";

export type ProjectStage = "idea" | "mvp" | "live";
export type MemberStatus = "new" | "approved" | "rejected";
export type FollowUpStatus = "pending" | "contacted" | "invited" | "joined";
export type MemberEmailPreset = "welcome" | "follow_up" | "rejection" | "custom";
export type WhatsAppTemplateKey =
  | "welcome"
  | "invite_reminder"
  | "project_inquiry"
  | "follow_up_call";
export type MemberSort = "newest" | "oldest" | "name";
export type CommunityPlatform = "whatsapp" | "discord";
export type AdminRole = "super_admin" | "community_admin";

export const COMMUNITY_PERMISSIONS = [
  "members.view",
  "members.manage",
  "members.outreach",
  "members.export",
  "members.delete",
  "tasks.view",
  "tasks.manage",
  "audit.view",
  "settings.manage",
] as const;

export type CommunityPermission = (typeof COMMUNITY_PERMISSIONS)[number];

export const DEFAULT_COMMUNITY_PERMISSIONS: readonly CommunityPermission[] = [
  "members.view",
  "members.manage",
  "members.outreach",
  "members.export",
  "tasks.view",
];

export interface CommunityPermissionMeta {
  key: CommunityPermission;
  label: string;
  description: string;
  category: "members" | "communication" | "operations";
}

export const COMMUNITY_PERMISSION_META: readonly CommunityPermissionMeta[] = [
  {
    key: "members.view",
    label: "عرض الأعضاء والتقارير",
    description: "الاطلاع على لوحة القيادة ودليل الأعضاء وسجل إجراءات كل عضو",
    category: "members",
  },
  {
    key: "members.manage",
    label: "إدارة الأعضاء والقرارات",
    description:
      "قبول ورفض الطلبات، إضافة/تعديل عضو، حالات المتابعة، التصنيفات، وإسناد المشرفين",
    category: "members",
  },
  {
    key: "members.outreach",
    label: "التواصل واتساب وإيميل",
    description:
      "إرسال رسائل الواتساب وتسجيل التواصل، وإرسال الإيميلات الفردية والجماعية",
    category: "communication",
  },
  {
    key: "members.export",
    label: "تصدير البيانات CSV",
    description: "تصدير قائمة الأعضاء أو النتائج المحددة بصيغة ملف CSV",
    category: "communication",
  },
  {
    key: "members.delete",
    label: "حذف الأعضاء",
    description: "حذف سجل عضو منفرداً أو تنفيذ الحذف الجماعي للأعضاء",
    category: "communication",
  },
  {
    key: "tasks.view",
    label: "تنفيذ المهام والـ Targets",
    description: "متابعة المهام المسندة وتحديث حالة التنفيذ والتقدم والملاحظات",
    category: "operations",
  },
  {
    key: "tasks.manage",
    label: "إدارة وتوزيع المهام",
    description:
      "إنشاء وتعديل وحذف المهام والأهداف وإسنادها لباقي مشرفي الـ Community",
    category: "operations",
  },
  {
    key: "audit.view",
    label: "عرض سجل النشاط الكامل",
    description: "الاطلاع على Audit Log لكافة عمليات الفريق داخل المنصة",
    category: "operations",
  },
  {
    key: "settings.manage",
    label: "إدارة إعدادات الـ Community",
    description:
      "التحكم في فتح التسجيل، رابط الدخول، قالب الترحيب، والإيميل التلقائي",
    category: "operations",
  },
];

export interface CommunityPermissionPreset {
  id: string;
  label: string;
  hint: string;
  permissions: readonly CommunityPermission[];
}

export const COMMUNITY_PERMISSION_PRESETS: readonly CommunityPermissionPreset[] =
  [
    {
      id: "outreach",
      label: "منسّق متابعة وتواصل",
      hint: "عرض الأعضاء، التواصل بالواتساب والإيميل، ومتابعة مهامه",
      permissions: ["members.view", "members.outreach", "tasks.view"],
    },
    {
      id: "moderator",
      label: "مشرف عمليات الأعضاء",
      hint: "قبول/رفض وتعديل الأعضاء، التواصل، التصدير، والمهام المسندة",
      permissions: [
        "members.view",
        "members.manage",
        "members.outreach",
        "members.export",
        "tasks.view",
      ],
    },
    {
      id: "lead",
      label: "قائد المهام والعمليات",
      hint: "إدارة الأعضاء + توزيع المهام والـ Targets + عرض سجل النشاط",
      permissions: [
        "members.view",
        "members.manage",
        "members.outreach",
        "members.export",
        "tasks.view",
        "tasks.manage",
        "audit.view",
      ],
    },
    {
      id: "full",
      label: "مسؤول Community كامل",
      hint: "كل صلاحيات المجتمع والإعدادات (باستثناء إدارة حسابات الإدارة)",
      permissions: [...COMMUNITY_PERMISSIONS],
    },
  ];

export function normalizeClientAdminRole(
  rawRole: string | null | undefined,
): AdminRole {
  if (rawRole === "community_admin" || rawRole === "group_admin") {
    return "community_admin";
  }
  return "super_admin";
}

export function normalizeClientPermissions(
  rawPermissions: readonly string[] | undefined,
  role: AdminRole,
): CommunityPermission[] {
  if (role === "super_admin") {
    return [...COMMUNITY_PERMISSIONS];
  }
  const allowed = new Set<string>(COMMUNITY_PERMISSIONS);
  const base = Array.isArray(rawPermissions)
    ? Array.from(
        new Set(
          rawPermissions.filter((p): p is CommunityPermission => allowed.has(p)),
        ),
      )
    : [...DEFAULT_COMMUNITY_PERMISSIONS];
  const merged = new Set<CommunityPermission>(base);
  if (
    merged.has("members.manage") ||
    merged.has("members.outreach") ||
    merged.has("members.export") ||
    merged.has("members.delete")
  ) {
    merged.add("members.view");
  }
  if (merged.has("tasks.manage")) {
    merged.add("tasks.view");
  }
  return COMMUNITY_PERMISSIONS.filter((p) => merged.has(p));
}

export function hasAdminPermission(
  admin: Pick<AdminUser, "role" | "permissions"> | null | undefined,
  permission: CommunityPermission,
): boolean {
  if (!admin) return false;
  if (admin.role === "super_admin") return true;
  const list = admin.permissions ?? DEFAULT_COMMUNITY_PERMISSIONS;
  return list.includes(permission);
}

export function hasAnyAdminPermission(
  admin: Pick<AdminUser, "role" | "permissions"> | null | undefined,
  permissions: readonly CommunityPermission[],
): boolean {
  return permissions.some((permission) =>
    hasAdminPermission(admin, permission),
  );
}

export type TaskKind = "task" | "target";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskMetricType = "manual" | "members_total" | "members_approved";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions?: CommunityPermission[];
  managedGovernorates: string[];
}

export interface AdminAccount extends AdminUser {
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  actionsCount: number;
}

export interface CommunityMember {
  id: string;
  fullName: string;
  email: string;
  whatsapp: string;
  governorate: string;
  governorateName: string;
  stage: ProjectStage;
  projectBrief: string;
  adminNotes: string;
  status: MemberStatus;
  followUpStatus: FollowUpStatus;
  tags: string[];
  assignedTo: string | null;
  assignedToName: string;
  lastContactedAt: string | null;
  welcomeEmailSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ModeratorOption {
  id: string;
  name: string;
  role: AdminRole;
}

export interface MemberActivityEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface GovernorateGroup {
  code: string;
  nameAr: string;
  inviteUrl: string;
  isActive: boolean;
  description: string;
  rules: string;
  welcomeTemplate: string;
  sortOrder: number;
  membersCount: number;
  updatedAt: string | null;
}

export interface GroupTaskItem {
  id: string;
  itemKind: TaskKind;
  title: string;
  description: string;
  governorateCode: string;
  governorateName: string;
  assignedTo: string | null;
  assignedToName: string;
  assignedToEmail: string;
  priority: TaskPriority;
  status: TaskStatus;
  metricType: TaskMetricType;
  targetValue: number;
  currentValue: number;
  rawCurrentValue: number;
  targetUnit: string;
  progressPct: number;
  completionNotes: string;
  dueDate: string | null;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAssigneeOption {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  managedGovernorates: string[];
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  entityType: "member" | "governorate" | "task" | "admin" | "settings";
  entityId: string;
  governorateCode: string;
  governorateName: string;
  summary: string;
  createdAt: string;
}

export interface MembersSummary {
  totalAll: number;
  newCount: number;
  approvedCount: number;
  rejectedCount: number;
  last7DaysCount: number;
  approvalRate: number;
  byStage: {
    idea: number;
    mvp: number;
    live: number;
  };
  followUpCounts?: {
    pending: number;
    contacted: number;
    invited: number;
    joined: number;
  };
  moderators?: ModeratorOption[];
  byGovernorate?: Array<{
    code: string;
    nameAr: string;
    count: number;
  }>;
  recentMembers?: CommunityMember[];
  dailyRegistrations?: Array<{
    date: string;
    count: number;
  }>;
}

export interface MembersResponse {
  ok: boolean;
  members: CommunityMember[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary?: MembersSummary;
}

export interface CommunitySettings {
  registrationOpen: boolean;
  communityPlatform: CommunityPlatform;
  communityInviteUrl: string;
  welcomeMessageTemplate: string;
  emailNotificationsEnabled: boolean;
  notificationEmail: string;
  autoEmailOnApprove: boolean;
  effectiveInviteUrl: string | null;
  effectiveNotificationEmail: string | null;
  updatedAt: string | null;
}

export interface AdminBootstrapResponse {
  ok: boolean;
  admin: AdminUser | null;
  membersData: MembersResponse | null;
  settings: CommunitySettings;
  governorates: GovernorateGroup[];
}

export function buildWhatsAppUrl(
  rawPhone: string,
  message?: string,
): string | null {
  let digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("00") && digits.length > 4) {
    digits = digits.slice(2);
  }
  if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `20${digits.slice(1)}`;
  } else if (/^200(1[0125]\d{8})$/.test(digits)) {
    digits = `20${digits.slice(3)}`;
  }
  if (!/^\d{8,15}$/.test(digits) || digits.startsWith("0")) {
    return null;
  }
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
}

/** Composes a personalized WhatsApp outreach message using a chosen template and Community URL. */
export function composeMemberWhatsAppTemplate(
  member: Pick<CommunityMember, "fullName">,
  settings: CommunitySettings | null,
  templateKey: WhatsAppTemplateKey = "welcome",
): string {
  const firstName = member.fullName.split(" ")[0] || member.fullName;
  const communityUrl = settings?.effectiveInviteUrl?.trim() || "";

  switch (templateKey) {
    case "invite_reminder": {
      const base = `أهلاً يا ${firstName}، بنفكرك تدخل الـ Community الخاص بـ Gen Z Startup لو لسه ما انضمتش عشان تتابع اللقاءات والنقاشات مع المؤسسين.`;
      return communityUrl ? `${base}\nرابط الدخول للـ Community: ${communityUrl}` : base;
    }
    case "project_inquiry":
      return `أهلاً يا ${firstName}، معاك فريق Gen Z Startup! شوفنا بياناتك ومهتمين نعرف أكتر عن تفاصيل مشروعك الحالي وأكبر تحدي شغال عليه دلوقتي.`;
    case "follow_up_call":
      return `أهلاً يا ${firstName}، فريق Gen Z Startup حابب ينسق معاك مكالمة تعارف سريعة (10 دقائق) نتعرف فيها على مشروعك ونساعدك بالتشبيك المناسب. إيه المواعيد المناسبة ليك؟`;
    case "welcome":
    default: {
      const template =
        settings?.welcomeMessageTemplate ||
        "أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.";
      let message = template.replaceAll("{name}", firstName);
      if (communityUrl) {
        message += `\nرابط الانضمام للـ Community: ${communityUrl}`;
      }
      return message;
    }
  }
}

/** Composes a personalized welcome message with the main Community invite URL when configured. */
export function composeMemberWelcomeMessage(
  member: Pick<CommunityMember, "fullName">,
  settings: CommunitySettings | null,
): { message: string } {
  return {
    message: composeMemberWhatsAppTemplate(member, settings, "welcome"),
  };
}

/** Builds a ready-to-send WhatsApp deep link using the member's personalized message. */
export function buildPersonalizedWhatsAppUrl(
  member: Pick<CommunityMember, "fullName" | "whatsapp">,
  settings: CommunitySettings | null,
  templateKey: WhatsAppTemplateKey = "welcome",
): string | null {
  const message = composeMemberWhatsAppTemplate(member, settings, templateKey);
  return buildWhatsAppUrl(member.whatsapp, message);
}

export function getBackendApiUrl(): string {
  return (
    process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
    "http://localhost:4000"
  );
}

export async function callBackend(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const url = `${getBackendApiUrl()}${path}`;
  return fetch(url, {
    ...options,
    cache: "no-store",
    signal: options.signal ?? AbortSignal.timeout(12000),
  });
}

export const ADMIN_SESSION_COOKIE = "gz_admin_token";

export type ProjectStage = "idea" | "mvp" | "live";
export type MemberStatus = "new" | "approved" | "rejected";
export type MemberSort = "newest" | "oldest" | "name";
export type CommunityPlatform = "whatsapp" | "discord";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface GovernorateGroup {
  code: string;
  nameAr: string;
  inviteUrl: string;
  isActive: boolean;
  sortOrder: number;
  membersCount: number;
  updatedAt: string | null;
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

export interface AdminBootstrapResponse {
  ok: boolean;
  admin: AdminUser | null;
  membersData: MembersResponse;
  settings: CommunitySettings;
  governorates: GovernorateGroup[];
}

export interface CommunitySettings {
  registrationOpen: boolean;
  communityPlatform: CommunityPlatform;
  communityInviteUrl: string;
  welcomeMessageTemplate: string;
  emailNotificationsEnabled: boolean;
  notificationEmail: string;
  effectiveInviteUrl: string | null;
  effectiveNotificationEmail: string | null;
  updatedAt: string | null;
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

/** Composes the personalized welcome message including the member's governorate group link when active. */
export function composeMemberWelcomeMessage(
  member: Pick<CommunityMember, "fullName" | "governorate" | "governorateName">,
  settings: CommunitySettings | null,
  governorates?: GovernorateGroup[],
): { message: string; matchedGroupName: string | null } {
  const firstName = member.fullName.split(" ")[0] || member.fullName;
  const template =
    settings?.welcomeMessageTemplate ||
    "أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.";
  let message = template.replaceAll("{name}", firstName);

  const matchedGroup = governorates?.find(
    (g) =>
      g.code === member.governorate &&
      g.isActive &&
      Boolean(g.inviteUrl.trim()),
  );
  const groupUrl =
    matchedGroup?.inviteUrl.trim() || settings?.effectiveInviteUrl || "";

  if (groupUrl) {
    const label = matchedGroup
      ? `جروب ${member.governorateName}`
      : "جروب المجتمع";
    message += `\nرابط الانضمام لـ${label}: ${groupUrl}`;
  }

  return {
    message,
    matchedGroupName: matchedGroup ? member.governorateName : null,
  };
}

/** Builds a ready-to-send WhatsApp deep link using the member's personalized welcome message. */
export function buildPersonalizedWhatsAppUrl(
  member: Pick<
    CommunityMember,
    "fullName" | "whatsapp" | "governorate" | "governorateName"
  >,
  settings: CommunitySettings | null,
  governorates?: GovernorateGroup[],
): string | null {
  const { message } = composeMemberWelcomeMessage(
    member,
    settings,
    governorates,
  );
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

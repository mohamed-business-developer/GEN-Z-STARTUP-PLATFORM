import type {
  FollowUpStatus,
  MemberStatus,
  ProjectStage,
  WhatsAppTemplateKey,
} from "@/lib/backend";

export const STAGE_LABELS: Record<ProjectStage, string> = {
  idea: "فكرة لسه في البداية",
  mvp: "شغال على MVP",
  live: "عندي Startup قائم",
};

export const STAGE_OPTIONS: { value: ProjectStage; label: string }[] = [
  { value: "idea", label: STAGE_LABELS.idea },
  { value: "mvp", label: STAGE_LABELS.mvp },
  { value: "live", label: STAGE_LABELS.live },
];

export const STATUS_META: Record<
  MemberStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: "جديد",
    badgeClass: "border-sky-400/35 bg-sky-400/12 text-sky-300",
  },
  approved: {
    label: "مقبول",
    badgeClass: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300",
  },
  rejected: {
    label: "مرفوض",
    badgeClass: "border-rose-400/35 bg-rose-400/12 text-rose-300",
  },
};

export const STATUS_OPTIONS: { value: MemberStatus; label: string }[] = [
  { value: "new", label: "جديد" },
  { value: "approved", label: "مقبول" },
  { value: "rejected", label: "مرفوض" },
];

export const FOLLOW_UP_META: Record<
  FollowUpStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "لم يُتواصل بعد",
    badgeClass: "border-slate-500/35 bg-slate-500/12 text-slate-300",
  },
  contacted: {
    label: "تم التواصل",
    badgeClass: "border-sky-400/35 bg-sky-400/12 text-sky-300",
  },
  invited: {
    label: "أُرسلت الدعوة",
    badgeClass: "border-[#FDC903]/35 bg-[#FDC903]/12 text-[#FFD93D]",
  },
  joined: {
    label: "انضم للـ Community",
    badgeClass: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300",
  },
};

export const FOLLOW_UP_OPTIONS: { value: FollowUpStatus; label: string }[] = [
  { value: "pending", label: FOLLOW_UP_META.pending.label },
  { value: "contacted", label: FOLLOW_UP_META.contacted.label },
  { value: "invited", label: FOLLOW_UP_META.invited.label },
  { value: "joined", label: FOLLOW_UP_META.joined.label },
];

export const WHATSAPP_TEMPLATE_OPTIONS: Array<{
  key: WhatsAppTemplateKey;
  label: string;
}> = [
  { key: "welcome", label: "ترحيب وقبول + رابط الـ Community" },
  { key: "invite_reminder", label: "تذكير بدخول الـ Community" },
  { key: "project_inquiry", label: "استفسار سريع عن المشروع" },
  { key: "follow_up_call", label: "تنسيق مكالمة تعارف" },
];

export const DEFAULT_MEMBER_TAGS: readonly string[] = [
  "مؤسس نشط",
  "أولوية",
  "MVP جاهز",
  "شريك تقني",
  "تمت المقابلة",
];

const ARABIC_DATE_FORMATTER = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatArabicDate(iso: string): string {
  try {
    return ARABIC_DATE_FORMATTER.format(new Date(iso));
  } catch {
    return iso;
  }
}

import type { MemberStatus, ProjectStage } from "@/lib/backend";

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

export const GOVERNORATE_FALLBACK_LIST: Array<{ code: string; nameAr: string }> =
  [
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

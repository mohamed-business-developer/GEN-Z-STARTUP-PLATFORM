export interface GovernorateDefinition {
  code: string;
  nameAr: string;
  sortOrder: number;
}

export const EGYPT_GOVERNORATES = [
  { code: "cairo", nameAr: "القاهرة", sortOrder: 1 },
  { code: "giza", nameAr: "الجيزة", sortOrder: 2 },
  { code: "alexandria", nameAr: "الإسكندرية", sortOrder: 3 },
  { code: "qalyubia", nameAr: "القليوبية", sortOrder: 4 },
  { code: "sharqia", nameAr: "الشرقية", sortOrder: 5 },
  { code: "dakahlia", nameAr: "الدقهلية", sortOrder: 6 },
  { code: "gharbia", nameAr: "الغربية", sortOrder: 7 },
  { code: "monufia", nameAr: "المنوفية", sortOrder: 8 },
  { code: "beheira", nameAr: "البحيرة", sortOrder: 9 },
  { code: "kafr_el_sheikh", nameAr: "كفر الشيخ", sortOrder: 10 },
  { code: "damietta", nameAr: "دمياط", sortOrder: 11 },
  { code: "port_said", nameAr: "بورسعيد", sortOrder: 12 },
  { code: "ismailia", nameAr: "الإسماعيلية", sortOrder: 13 },
  { code: "suez", nameAr: "السويس", sortOrder: 14 },
  { code: "faiyum", nameAr: "الفيوم", sortOrder: 15 },
  { code: "beni_suef", nameAr: "بني سويف", sortOrder: 16 },
  { code: "minya", nameAr: "المنيا", sortOrder: 17 },
  { code: "asyut", nameAr: "أسيوط", sortOrder: 18 },
  { code: "sohag", nameAr: "سوهاج", sortOrder: 19 },
  { code: "qena", nameAr: "قنا", sortOrder: 20 },
  { code: "luxor", nameAr: "الأقصر", sortOrder: 21 },
  { code: "aswan", nameAr: "أسوان", sortOrder: 22 },
  { code: "red_sea", nameAr: "البحر الأحمر", sortOrder: 23 },
  { code: "matrouh", nameAr: "مطروح", sortOrder: 24 },
  { code: "new_valley", nameAr: "الوادي الجديد", sortOrder: 25 },
  { code: "north_sinai", nameAr: "شمال سيناء", sortOrder: 26 },
  { code: "south_sinai", nameAr: "جنوب سيناء", sortOrder: 27 },
  { code: "abroad", nameAr: "خارج مصر / دولي", sortOrder: 28 },
] as const satisfies readonly GovernorateDefinition[];

export type GovernorateCode = (typeof EGYPT_GOVERNORATES)[number]["code"];

export const GOVERNORATE_CODES = [
  "cairo",
  "giza",
  "alexandria",
  "qalyubia",
  "sharqia",
  "dakahlia",
  "gharbia",
  "monufia",
  "beheira",
  "kafr_el_sheikh",
  "damietta",
  "port_said",
  "ismailia",
  "suez",
  "faiyum",
  "beni_suef",
  "minya",
  "asyut",
  "sohag",
  "qena",
  "luxor",
  "aswan",
  "red_sea",
  "matrouh",
  "new_valley",
  "north_sinai",
  "south_sinai",
  "abroad",
] as const satisfies readonly GovernorateCode[];

const GOVERNORATE_NAME_BY_CODE = new Map<string, string>(
  EGYPT_GOVERNORATES.map((item) => [item.code, item.nameAr]),
);

export function getGovernorateNameAr(code?: string | null): string {
  if (!code || code === "unspecified") {
    return "غير محدد";
  }
  return GOVERNORATE_NAME_BY_CODE.get(code) ?? code;
}

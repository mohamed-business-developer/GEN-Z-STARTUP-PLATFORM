export type SocialPlatformId =
  | "instagram"
  | "linkedin"
  | "tiktok"
  | "facebook"
  | "x";

export interface SocialChannel {
  id: SocialPlatformId;
  name: string;
  tagline: string;
  href: string | null;
}

function normalizeUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export const SOCIAL_CHANNELS: readonly SocialChannel[] = [
  {
    id: "instagram",
    name: "Instagram",
    tagline: "لقطات يومية ومحتوى مؤسسين",
    href: normalizeUrl(process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM),
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    tagline: "أخبار المشاريع والشراكات",
    href: normalizeUrl(process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN),
  },
  {
    id: "tiktok",
    name: "TikTok",
    tagline: "مقاطع سريعة عن ريادة الأعمال",
    href: normalizeUrl(process.env.NEXT_PUBLIC_SOCIAL_TIKTOK),
  },
  {
    id: "facebook",
    name: "Facebook",
    tagline: "الفعاليات والتغطيات الرسمية",
    href: normalizeUrl(process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK),
  },
  {
    id: "x",
    name: "X",
    tagline: "نقاشات سريعة وأفكار يومية",
    href: normalizeUrl(process.env.NEXT_PUBLIC_SOCIAL_X),
  },
];

const WHATSAPP_CODE_PATTERN = /^[A-Za-z0-9_-]{12,64}$/;

export interface InviteLaunchTargets {
  cleanWebUrl: string;
  appDeepLink: string | null;
  inviteCode: string | null;
  isWhatsAppGroupLink: boolean;
}

export interface ClientEnvironment {
  isMobile: boolean;
  isInAppBrowser: boolean;
}

/**
 * Extracts a WhatsApp group invite code from chat.whatsapp.com or whatsapp:// URIs.
 */
export function extractWhatsAppInviteCode(
  rawUrl: string | null | undefined,
): string | null {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.toLowerCase();

    if (hostname === "chat.whatsapp.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const codeCandidate =
        segments[0] === "invite" ? segments[1] : segments[0];
      if (codeCandidate && WHATSAPP_CODE_PATTERN.test(codeCandidate)) {
        return codeCandidate;
      }
    }

    if (parsed.protocol === "whatsapp:" && parsed.hostname === "chat") {
      const code = parsed.searchParams.get("code")?.trim();
      if (code && WHATSAPP_CODE_PATTERN.test(code)) {
        return code;
      }
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Normalizes chat.whatsapp.com links without tracking params (?s=cl&p=a&iam=2)
 * and prepares native app deep-link (`whatsapp://chat?code=...`) for mobile launch.
 */
export function buildInviteLaunchTargets(
  rawUrl: string | null | undefined,
  platform: "whatsapp" | "discord",
): InviteLaunchTargets | null {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  if (platform === "whatsapp") {
    const inviteCode = extractWhatsAppInviteCode(trimmed);
    if (inviteCode) {
      return {
        cleanWebUrl: `https://chat.whatsapp.com/${inviteCode}`,
        appDeepLink: `whatsapp://chat?code=${inviteCode}`,
        inviteCode,
        isWhatsAppGroupLink: true,
      };
    }
  }

  return {
    cleanWebUrl: trimmed,
    appDeepLink: null,
    inviteCode: null,
    isWhatsAppGroupLink: false,
  };
}

/**
 * Detects mobile devices and social in-app WebViews (Facebook/Instagram/TikTok)
 * where HTTPS WhatsApp group links frequently fall back to Google Play instead of WhatsApp.
 */
export function detectClientEnvironment(): ClientEnvironment {
  if (typeof navigator === "undefined") {
    return { isMobile: false, isInAppBrowser: false };
  }

  const ua = navigator.userAgent || "";
  const isMobile = /android|iphone|ipad|ipod|mobile/i.test(ua);
  const isInAppBrowser =
    /FBAN|FBAV|FB_IAB|Instagram|Messenger|BytedanceWebview|musical_ly|TikTok|Snapchat|Line/i.test(
      ua,
    );

  return { isMobile, isInAppBrowser };
}

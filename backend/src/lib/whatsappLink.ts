const WHATSAPP_CODE_PATTERN = /^[A-Za-z0-9_-]{12,64}$/;

/**
 * Extracts a WhatsApp group invite code from chat.whatsapp.com or whatsapp:// URIs.
 */
export function extractWhatsAppInviteCode(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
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
 * Strips mobile tracking query params (?s=cl&p=a&iam=2, etc.) from chat.whatsapp.com
 * invite links so browsers hand off to WhatsApp more reliably instead of falling back to stores.
 */
export function normalizeCommunityInviteUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  const inviteCode = extractWhatsAppInviteCode(trimmed);
  if (inviteCode) {
    return `https://chat.whatsapp.com/${inviteCode}`;
  }

  return trimmed;
}

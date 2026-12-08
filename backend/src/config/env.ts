import "dotenv/config";

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export function getPort(): number {
  const raw = process.env.PORT?.trim();
  const parsed = raw ? Number(raw) : 4000;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 4000;
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new ConfigurationError(
      "DATABASE_URL is missing. Set your Neon/Supabase PostgreSQL connection string in backend/.env.",
    );
  }
  return url;
}

export function getJwtSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new ConfigurationError(
      "ADMIN_JWT_SECRET must be configured in backend/.env (minimum 16 characters).",
    );
  }
  return secret;
}

export function getAllowedOrigins(): string[] {
  const raw =
    process.env.ALLOWED_ORIGINS?.trim() ||
    "http://localhost:3000,http://localhost:3001";
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function resolveCommunityInvite(): {
  platform: "whatsapp" | "discord";
  inviteUrl: string | null;
} {
  const rawInvite = process.env.COMMUNITY_INVITE_URL?.trim() ?? "";
  const isPlaceholder = rawInvite.includes("YOUR_GROUP_INVITE_CODE");
  const inviteUrl =
    rawInvite && !isPlaceholder && isValidHttpUrl(rawInvite) ? rawInvite : null;

  const platform =
    process.env.COMMUNITY_PLATFORM?.trim().toLowerCase() === "discord"
      ? "discord"
      : "whatsapp";

  return { platform, inviteUrl };
}

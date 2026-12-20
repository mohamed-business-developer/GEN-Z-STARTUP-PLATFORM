import { resolveCommunityInvite } from "../config/env.js";
import { getOrLoadCached, invalidateCacheKey } from "../lib/cache.js";
import { normalizeCommunityInviteUrl } from "../lib/whatsappLink.js";
import { getPool } from "./pool.js";

export interface CommunitySettings {
  registrationOpen: boolean;
  communityPlatform: "whatsapp" | "discord";
  communityInviteUrl: string;
  welcomeMessageTemplate: string;
  emailNotificationsEnabled: boolean;
  notificationEmail: string;
  autoEmailOnApprove: boolean;
  effectiveInviteUrl: string | null;
  effectiveNotificationEmail: string | null;
  updatedAt: string | null;
}

const DEFAULT_WELCOME_TEMPLATE =
  "أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.";

function resolveFallbackNotificationEmail(): string | null {
  const candidates = [
    process.env.NOTIFY_EMAIL?.trim(),
    process.env.ADMIN_EMAIL?.trim(),
    process.env.SMTP_USER?.trim(),
  ];
  for (const candidate of candidates) {
    if (candidate && candidate.includes("@")) {
      return candidate.toLowerCase();
    }
  }
  return null;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const SETTINGS_CACHE_KEY = "settings:community";
const SETTINGS_CACHE_TTL_MS = 30_000;

export async function getCommunitySettings(): Promise<CommunitySettings> {
  const envInvite = resolveCommunityInvite();
  const fallbackNotifyEmail = resolveFallbackNotificationEmail();

  try {
    return await getOrLoadCached(
      SETTINGS_CACHE_KEY,
      SETTINGS_CACHE_TTL_MS,
      async () => {
        const result = await getPool().query<{
          registration_open: boolean;
          community_platform: "whatsapp" | "discord";
          community_invite_url: string;
          welcome_message_template: string;
          email_notifications_enabled: boolean;
          notification_email: string;
          auto_email_on_approve: boolean;
          updated_at: string;
        }>(
          `SELECT
             registration_open,
             community_platform,
             community_invite_url,
             welcome_message_template,
             email_notifications_enabled,
             notification_email,
             auto_email_on_approve,
             updated_at
           FROM community_settings
           WHERE id = 1
           LIMIT 1`,
        );

        const row = result.rows[0];
        if (!row) {
          return {
            registrationOpen: true,
            communityPlatform: envInvite.platform,
            communityInviteUrl: envInvite.inviteUrl ?? "",
            welcomeMessageTemplate: DEFAULT_WELCOME_TEMPLATE,
            emailNotificationsEnabled: true,
            notificationEmail: "",
            autoEmailOnApprove: false,
            effectiveInviteUrl: envInvite.inviteUrl,
            effectiveNotificationEmail: fallbackNotifyEmail,
            updatedAt: null,
          };
        }

        const dbInvite = normalizeCommunityInviteUrl(
          row.community_invite_url ?? "",
        );
        const fallbackEnvInvite = envInvite.inviteUrl
          ? normalizeCommunityInviteUrl(envInvite.inviteUrl)
          : null;
        const effectiveInviteUrl =
          dbInvite && isValidHttpUrl(dbInvite) ? dbInvite : fallbackEnvInvite;
        const dbNotifyEmail =
          row.notification_email?.trim().toLowerCase() ?? "";

        return {
          registrationOpen: row.registration_open,
          communityPlatform: row.community_platform,
          communityInviteUrl: dbInvite,
          welcomeMessageTemplate:
            row.welcome_message_template || DEFAULT_WELCOME_TEMPLATE,
          emailNotificationsEnabled: row.email_notifications_enabled ?? true,
          notificationEmail: dbNotifyEmail,
          autoEmailOnApprove: row.auto_email_on_approve ?? false,
          effectiveInviteUrl,
          effectiveNotificationEmail: dbNotifyEmail || fallbackNotifyEmail,
          updatedAt: row.updated_at,
        };
      },
    );
  } catch {
    return {
      registrationOpen: true,
      communityPlatform: envInvite.platform,
      communityInviteUrl: envInvite.inviteUrl ?? "",
      welcomeMessageTemplate: DEFAULT_WELCOME_TEMPLATE,
      emailNotificationsEnabled: true,
      notificationEmail: "",
      autoEmailOnApprove: false,
      effectiveInviteUrl: envInvite.inviteUrl,
      effectiveNotificationEmail: fallbackNotifyEmail,
      updatedAt: null,
    };
  }
}

export async function updateCommunitySettings(input: {
  registrationOpen: boolean;
  communityPlatform: "whatsapp" | "discord";
  communityInviteUrl: string;
  welcomeMessageTemplate: string;
  emailNotificationsEnabled: boolean;
  notificationEmail: string;
  autoEmailOnApprove: boolean;
}): Promise<CommunitySettings> {
  await getPool().query(
    `INSERT INTO community_settings (
       id,
       registration_open,
       community_platform,
       community_invite_url,
       welcome_message_template,
       email_notifications_enabled,
       notification_email,
       auto_email_on_approve,
       updated_at
     )
     VALUES (1, $1, $2, $3, $4, $5, $6, $7, NOW())
     ON CONFLICT (id) DO UPDATE SET
       registration_open = EXCLUDED.registration_open,
       community_platform = EXCLUDED.community_platform,
       community_invite_url = EXCLUDED.community_invite_url,
       welcome_message_template = EXCLUDED.welcome_message_template,
       email_notifications_enabled = EXCLUDED.email_notifications_enabled,
       notification_email = EXCLUDED.notification_email,
       auto_email_on_approve = EXCLUDED.auto_email_on_approve,
       updated_at = NOW()`,
    [
      input.registrationOpen,
      input.communityPlatform,
      normalizeCommunityInviteUrl(input.communityInviteUrl),
      input.welcomeMessageTemplate.trim() || DEFAULT_WELCOME_TEMPLATE,
      input.emailNotificationsEnabled,
      input.notificationEmail.trim().toLowerCase(),
      input.autoEmailOnApprove,
    ],
  );

  invalidateCacheKey(SETTINGS_CACHE_KEY);
  invalidateCacheKey("public:stats");
  return getCommunitySettings();
}

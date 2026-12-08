import { resolveCommunityInvite } from "../config/env.js";
import { getPool } from "./pool.js";

export interface CommunitySettings {
  registrationOpen: boolean;
  communityPlatform: "whatsapp" | "discord";
  communityInviteUrl: string;
  welcomeMessageTemplate: string;
  effectiveInviteUrl: string | null;
  updatedAt: string | null;
}

const DEFAULT_WELCOME_TEMPLATE =
  "أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.";

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function getCommunitySettings(): Promise<CommunitySettings> {
  const envInvite = resolveCommunityInvite();

  try {
    const result = await getPool().query<{
      registration_open: boolean;
      community_platform: "whatsapp" | "discord";
      community_invite_url: string;
      welcome_message_template: string;
      updated_at: string;
    }>(
      `SELECT registration_open, community_platform, community_invite_url, welcome_message_template, updated_at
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
        effectiveInviteUrl: envInvite.inviteUrl,
        updatedAt: null,
      };
    }

    const dbInvite = row.community_invite_url?.trim() ?? "";
    const effectiveInviteUrl =
      dbInvite && isValidHttpUrl(dbInvite) ? dbInvite : envInvite.inviteUrl;

    return {
      registrationOpen: row.registration_open,
      communityPlatform: row.community_platform,
      communityInviteUrl: dbInvite,
      welcomeMessageTemplate:
        row.welcome_message_template || DEFAULT_WELCOME_TEMPLATE,
      effectiveInviteUrl,
      updatedAt: row.updated_at,
    };
  } catch {
    return {
      registrationOpen: true,
      communityPlatform: envInvite.platform,
      communityInviteUrl: envInvite.inviteUrl ?? "",
      welcomeMessageTemplate: DEFAULT_WELCOME_TEMPLATE,
      effectiveInviteUrl: envInvite.inviteUrl,
      updatedAt: null,
    };
  }
}

export async function updateCommunitySettings(input: {
  registrationOpen: boolean;
  communityPlatform: "whatsapp" | "discord";
  communityInviteUrl: string;
  welcomeMessageTemplate: string;
}): Promise<CommunitySettings> {
  await getPool().query(
    `INSERT INTO community_settings (id, registration_open, community_platform, community_invite_url, welcome_message_template, updated_at)
     VALUES (1, $1, $2, $3, $4, NOW())
     ON CONFLICT (id) DO UPDATE SET
       registration_open = EXCLUDED.registration_open,
       community_platform = EXCLUDED.community_platform,
       community_invite_url = EXCLUDED.community_invite_url,
       welcome_message_template = EXCLUDED.welcome_message_template,
       updated_at = NOW()`,
    [
      input.registrationOpen,
      input.communityPlatform,
      input.communityInviteUrl.trim(),
      input.welcomeMessageTemplate.trim() || DEFAULT_WELCOME_TEMPLATE,
    ],
  );

  return getCommunitySettings();
}

import {
  EGYPT_GOVERNORATES,
  getGovernorateNameAr,
  type GovernorateCode,
} from "../lib/governorates.js";
import { normalizeCommunityInviteUrl } from "../lib/whatsappLink.js";
import { getPool } from "./pool.js";

export interface GovernorateGroup {
  code: GovernorateCode;
  nameAr: string;
  inviteUrl: string;
  isActive: boolean;
  description: string;
  rules: string;
  welcomeTemplate: string;
  sortOrder: number;
  membersCount: number;
  updatedAt: string | null;
}

let governoratesSeededInProcess = false;

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/** Ensures all 28 governorate rows exist in PostgreSQL idempotently. */
async function ensureGovernoratesSeeded(): Promise<void> {
  if (governoratesSeededInProcess) {
    return;
  }

  const pool = getPool();
  const codes = EGYPT_GOVERNORATES.map((item) => item.code);
  const names = EGYPT_GOVERNORATES.map((item) => item.nameAr);
  const sortOrders = EGYPT_GOVERNORATES.map((item) => item.sortOrder);

  await pool.query(
    `INSERT INTO governorate_groups (code, name_ar, sort_order)
     SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[])
     ON CONFLICT (code) DO NOTHING`,
    [codes, names, sortOrders],
  );
  governoratesSeededInProcess = true;
}

export async function getGovernorateGroupsWithCounts(
  allowedCodes?: string[] | null,
): Promise<GovernorateGroup[]> {
  const pool = getPool();
  const filterByCodes = Array.isArray(allowedCodes);
  if (filterByCodes && allowedCodes.length === 0) {
    return [];
  }

  const whereClause = filterByCodes ? "WHERE g.code = ANY($1::text[])" : "";
  const queryParams = filterByCodes ? [allowedCodes] : [];

  const selectSql = `
      SELECT
        g.code,
        g.name_ar,
        g.invite_url,
        g.is_active,
        g.description,
        g.rules,
        g.welcome_template,
        g.sort_order,
        COUNT(m.id)::text AS members_count,
        g.updated_at
      FROM governorate_groups g
      LEFT JOIN members m ON m.governorate = g.code
      ${whereClause}
      GROUP BY g.code, g.name_ar, g.invite_url, g.is_active, g.description, g.rules, g.welcome_template, g.sort_order, g.updated_at
      ORDER BY g.sort_order ASC
    `;

  try {
    let result = await pool.query<{
      code: GovernorateCode;
      name_ar: string;
      invite_url: string;
      is_active: boolean;
      description: string;
      rules: string;
      welcome_template: string;
      sort_order: number;
      members_count: string;
      updated_at: string;
    }>(selectSql, queryParams);

    if (!filterByCodes && result.rows.length < EGYPT_GOVERNORATES.length) {
      await ensureGovernoratesSeeded();
      result = await pool.query<{
        code: GovernorateCode;
        name_ar: string;
        invite_url: string;
        is_active: boolean;
        description: string;
        rules: string;
        welcome_template: string;
        sort_order: number;
        members_count: string;
        updated_at: string;
      }>(selectSql, queryParams);
    } else if (!filterByCodes) {
      governoratesSeededInProcess = true;
    }

    return result.rows.map((row) => ({
      code: row.code,
      nameAr: row.name_ar,
      inviteUrl: normalizeCommunityInviteUrl(row.invite_url ?? ""),
      isActive: row.is_active,
      description: row.description ?? "",
      rules: row.rules ?? "",
      welcomeTemplate: row.welcome_template ?? "",
      sortOrder: row.sort_order,
      membersCount: Number(row.members_count ?? 0),
      updatedAt: row.updated_at,
    }));
  } catch {
    const source = filterByCodes
      ? EGYPT_GOVERNORATES.filter((item) => allowedCodes.includes(item.code))
      : EGYPT_GOVERNORATES;
    return source.map((item) => ({
      code: item.code,
      nameAr: item.nameAr,
      inviteUrl: "",
      isActive: true,
      description: "",
      rules: "",
      welcomeTemplate: "",
      sortOrder: item.sortOrder,
      membersCount: 0,
      updatedAt: null,
    }));
  }
}

export async function resolveGovernorateInvite(
  governorateCode: GovernorateCode,
): Promise<{
  governorateName: string;
  inviteUrl: string | null;
  matchedGovernorate: boolean;
}> {
  const fallbackName = getGovernorateNameAr(governorateCode);
  try {
    const result = await getPool().query<{
      name_ar: string;
      invite_url: string;
      is_active: boolean;
    }>(
      `SELECT name_ar, invite_url, is_active
       FROM governorate_groups
       WHERE code = $1
       LIMIT 1`,
      [governorateCode],
    );

    const row = result.rows[0];
    if (!row) {
      return {
        governorateName: fallbackName,
        inviteUrl: null,
        matchedGovernorate: false,
      };
    }

    const cleanUrl = normalizeCommunityInviteUrl(row.invite_url ?? "");
    const valid = Boolean(row.is_active && cleanUrl && isValidHttpUrl(cleanUrl));
    return {
      governorateName: row.name_ar || fallbackName,
      inviteUrl: valid ? cleanUrl : null,
      matchedGovernorate: valid,
    };
  } catch {
    return {
      governorateName: fallbackName,
      inviteUrl: null,
      matchedGovernorate: false,
    };
  }
}

export async function updateGovernorateGroups(
  updates: Array<{
    code: GovernorateCode;
    inviteUrl: string;
    isActive: boolean;
    description?: string;
    rules?: string;
    welcomeTemplate?: string;
  }>,
  allowedCodes?: string[] | null,
): Promise<GovernorateGroup[]> {
  const pool = getPool();
  await ensureGovernoratesSeeded();

  if (updates.length > 0) {
    const codes = updates.map((item) => item.code);
    const urls = updates.map((item) =>
      normalizeCommunityInviteUrl(item.inviteUrl),
    );
    const actives = updates.map((item) => item.isActive);
    const descriptions = updates.map((item) => (item.description ?? "").trim());
    const rulesList = updates.map((item) => (item.rules ?? "").trim());
    const templates = updates.map((item) =>
      (item.welcomeTemplate ?? "").trim(),
    );

    await pool.query(
      `UPDATE governorate_groups AS g
       SET
         invite_url = v.invite_url,
         is_active = v.is_active,
         description = v.description,
         rules = v.rules,
         welcome_template = v.welcome_template,
         updated_at = NOW()
       FROM UNNEST($1::text[], $2::text[], $3::boolean[], $4::text[], $5::text[], $6::text[])
         AS v(code, invite_url, is_active, description, rules, welcome_template)
       WHERE g.code = v.code`,
      [codes, urls, actives, descriptions, rulesList, templates],
    );
  }

  return getGovernorateGroupsWithCounts(allowedCodes);
}

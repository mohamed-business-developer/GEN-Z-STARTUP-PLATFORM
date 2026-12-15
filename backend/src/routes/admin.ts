import { Router } from "express";
import { logAdminAction } from "../db/audit.js";
import {
  getGovernorateGroupsWithCounts,
  updateGovernorateGroups,
} from "../db/governorates.js";
import { getPool } from "../db/pool.js";
import {
  type CommunitySettings,
  getCommunitySettings,
  updateCommunitySettings,
} from "../db/settings.js";
import { getGovernorateNameAr } from "../lib/governorates.js";
import { sendTestNotificationEmail } from "../lib/mailer.js";
import {
  canAccessGovernorate,
  isSuperAdmin,
  resolveScopedGovernorateFilter,
  type ScopedAdminIdentity,
} from "../lib/roles.js";
import {
  auditLogQuerySchema,
  bulkIdsSchema,
  bulkStatusSchema,
  createMemberSchema,
  type MemberSort,
  memberQuerySchema,
  testEmailSchema,
  updateGovernoratesSchema,
  updateMemberSchema,
  updateSettingsSchema,
  updateStatusSchema,
  uuidParamSchema,
} from "../lib/validation.js";
import {
  getAuthAdmin,
  requireAdmin,
  requireSuperAdmin,
} from "../middleware/auth.js";
import { adminAccountsRouter } from "./adminAccounts.js";
import { groupContentRouter } from "./groupContent.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);
adminRouter.use("/admins", adminAccountsRouter);
adminRouter.use("/content", groupContentRouter);

interface MemberRow {
  id: string;
  full_name: string;
  email: string;
  whatsapp: string;
  governorate: string;
  stage: "idea" | "mvp" | "live";
  project_brief: string;
  admin_notes: string;
  status: "new" | "approved" | "rejected";
  created_at: string;
  updated_at: string;
}

const ORDER_BY_CLAUSE: Record<MemberSort, string> = {
  newest: "created_at DESC",
  oldest: "created_at ASC",
  name: "full_name ASC, created_at DESC",
};

const MEMBER_SELECT_COLUMNS =
  "id, full_name, email, whatsapp, governorate, stage, project_brief, admin_notes, status, created_at, updated_at";

function serializeMember(row: MemberRow) {
  const govCode = row.governorate || "unspecified";
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    whatsapp: row.whatsapp,
    governorate: govCode,
    governorateName: getGovernorateNameAr(govCode),
    stage: row.stage,
    projectBrief: row.project_brief,
    adminNotes: row.admin_notes ?? "",
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeSettingsForRole(
  settings: CommunitySettings,
  admin: ScopedAdminIdentity,
): CommunitySettings {
  if (isSuperAdmin(admin)) {
    return settings;
  }
  return {
    ...settings,
    notificationEmail: "",
    effectiveNotificationEmail: null,
  };
}

function buildMemberFilterClause(
  admin: ScopedAdminIdentity,
  filters: {
    search: string;
    stage: "all" | "idea" | "mvp" | "live";
    status: "all" | "new" | "approved" | "rejected";
    governorate: string;
  },
):
  | {
      allowed: true;
      whereClause: string;
      params: unknown[];
      scopeWhereClause: string;
      scopeParams: unknown[];
    }
  | { allowed: false } {
  const govScope = resolveScopedGovernorateFilter(admin, filters.governorate);
  if (!govScope.allowed) {
    return { allowed: false };
  }

  const scopeConditions: string[] = [];
  const scopeParams: unknown[] = [];

  if (govScope.mode === "single") {
    scopeParams.push(govScope.code);
    scopeConditions.push(`governorate = $${scopeParams.length}`);
  } else if (govScope.mode === "list") {
    scopeParams.push(govScope.codes);
    scopeConditions.push(`governorate = ANY($${scopeParams.length}::text[])`);
  }

  const conditions = [...scopeConditions];
  const params = [...scopeParams];

  if (filters.stage !== "all") {
    params.push(filters.stage);
    conditions.push(`stage = $${params.length}`);
  }

  if (filters.status !== "all") {
    params.push(filters.status);
    conditions.push(`status = $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(full_name ILIKE $${idx} OR email ILIKE $${idx} OR whatsapp ILIKE $${idx} OR project_brief ILIKE $${idx} OR admin_notes ILIKE $${idx})`,
    );
  }

  return {
    allowed: true,
    whereClause:
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
    scopeWhereClause:
      scopeConditions.length > 0
        ? `WHERE ${scopeConditions.join(" AND ")}`
        : "",
    scopeParams,
  };
}

async function queryMembersDashboardPayload(
  admin: ScopedAdminIdentity,
  filters: {
    search: string;
    stage: "all" | "idea" | "mvp" | "live";
    status: "all" | "new" | "approved" | "rejected";
    governorate: string;
    sort: MemberSort;
    page: number;
    limit: number;
    includeSummary: boolean;
  },
) {
  const filterResult = buildMemberFilterClause(admin, filters);
  if (!filterResult.allowed) {
    return null;
  }

  const { whereClause, params, scopeWhereClause, scopeParams } = filterResult;
  const orderBy = ORDER_BY_CLAUSE[filters.sort];
  const offset = (filters.page - 1) * filters.limit;
  const pool = getPool();

  const rowsPromise = pool.query<MemberRow>(
    `SELECT ${MEMBER_SELECT_COLUMNS}
     FROM members
     ${whereClause}
     ORDER BY ${orderBy}
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.limit, offset],
  );
  const countPromise = pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM members ${whereClause}`,
    params,
  );

  if (!filters.includeSummary) {
    const [rowsResult, filteredCountResult] = await Promise.all([
      rowsPromise,
      countPromise,
    ]);
    const total = Number(filteredCountResult.rows[0]?.total ?? 0);
    return {
      ok: true as const,
      members: rowsResult.rows.map(serializeMember),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    };
  }

  // Overall role-scoped stats (e.g. if group_admin, restrict summary to their assigned governorates)
  const roleGovScope = resolveScopedGovernorateFilter(admin, "all");
  const roleScopeConditions: string[] = [];
  const roleScopeParams: unknown[] = [];
  if (roleGovScope.allowed && roleGovScope.mode === "list") {
    roleScopeParams.push(roleGovScope.codes);
    roleScopeConditions.push(
      `governorate = ANY($${roleScopeParams.length}::text[])`,
    );
  }
  const summaryWhereClause =
    roleScopeConditions.length > 0
      ? `WHERE ${roleScopeConditions.join(" AND ")}`
      : scopeWhereClause;
  const summaryParams =
    roleScopeConditions.length > 0
      ? roleScopeParams
      : isSuperAdmin(admin)
        ? []
        : scopeParams;
  const effectiveSummaryWhere = isSuperAdmin(admin) ? "" : summaryWhereClause;

  const trendScopeJoin = isSuperAdmin(admin)
    ? ""
    : roleGovScope.allowed && roleGovScope.mode === "list"
      ? "AND m.governorate = ANY($1::text[])"
      : "";
  const trendParams =
    isSuperAdmin(admin) || !(roleGovScope.allowed && roleGovScope.mode === "list")
      ? []
      : [roleGovScope.codes];

  const [
    rowsResult,
    filteredCountResult,
    summaryResult,
    governorateBreakdownResult,
    recentMembersResult,
    dailyTrendResult,
  ] = await Promise.all([
    rowsPromise,
    countPromise,
    pool.query<{
      total_all: string;
      new_count: string;
      approved_count: string;
      rejected_count: string;
      idea_count: string;
      mvp_count: string;
      live_count: string;
      last_7_days: string;
    }>(
      `SELECT
         COUNT(*)::text AS total_all,
         COUNT(*) FILTER (WHERE status = 'new')::text AS new_count,
         COUNT(*) FILTER (WHERE status = 'approved')::text AS approved_count,
         COUNT(*) FILTER (WHERE status = 'rejected')::text AS rejected_count,
         COUNT(*) FILTER (WHERE stage = 'idea')::text AS idea_count,
         COUNT(*) FILTER (WHERE stage = 'mvp')::text AS mvp_count,
         COUNT(*) FILTER (WHERE stage = 'live')::text AS live_count,
         COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::text AS last_7_days
       FROM members
       ${effectiveSummaryWhere}`,
      summaryParams,
    ),
    pool.query<{
      governorate: string;
      count: string;
    }>(
      `SELECT governorate, COUNT(*)::text AS count
       FROM members
       ${effectiveSummaryWhere}
       GROUP BY governorate
       ORDER BY COUNT(*) DESC, governorate ASC
       LIMIT 12`,
      summaryParams,
    ),
    pool.query<MemberRow>(
      `SELECT ${MEMBER_SELECT_COLUMNS}
       FROM members
       ${effectiveSummaryWhere}
       ORDER BY created_at DESC
       LIMIT 6`,
      summaryParams,
    ),
    pool.query<{
      date: string;
      count: string;
    }>(
      `WITH days AS (
         SELECT generate_series(
           (NOW() AT TIME ZONE 'Africa/Cairo')::date - INTERVAL '13 days',
           (NOW() AT TIME ZONE 'Africa/Cairo')::date,
           INTERVAL '1 day'
         )::date AS day
       )
       SELECT
         TO_CHAR(d.day, 'YYYY-MM-DD') AS date,
         COUNT(m.id)::text AS count
       FROM days d
       LEFT JOIN members m
         ON (m.created_at AT TIME ZONE 'Africa/Cairo')::date = d.day
         ${trendScopeJoin}
       GROUP BY d.day
       ORDER BY d.day ASC`,
      trendParams,
    ),
  ]);

  const total = Number(filteredCountResult.rows[0]?.total ?? 0);
  const stats = summaryResult.rows[0];
  const totalAll = Number(stats?.total_all ?? 0);
  const approvedCount = Number(stats?.approved_count ?? 0);

  return {
    ok: true as const,
    members: rowsResult.rows.map(serializeMember),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
    summary: {
      totalAll,
      newCount: Number(stats?.new_count ?? 0),
      approvedCount,
      rejectedCount: Number(stats?.rejected_count ?? 0),
      last7DaysCount: Number(stats?.last_7_days ?? 0),
      approvalRate:
        totalAll > 0 ? Math.round((approvedCount / totalAll) * 100) : 0,
      byStage: {
        idea: Number(stats?.idea_count ?? 0),
        mvp: Number(stats?.mvp_count ?? 0),
        live: Number(stats?.live_count ?? 0),
      },
      byGovernorate: governorateBreakdownResult.rows.map((item) => ({
        code: item.governorate,
        nameAr: getGovernorateNameAr(item.governorate),
        count: Number(item.count ?? 0),
      })),
      recentMembers: recentMembersResult.rows.map(serializeMember),
      dailyRegistrations: dailyTrendResult.rows.map((item) => ({
        date: item.date,
        count: Number(item.count ?? 0),
      })),
    },
  };
}

adminRouter.get("/bootstrap", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = memberQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "معاملات البحث أو الفلترة غير صالحة.",
      });
      return;
    }

    const allowedGovCodes = isSuperAdmin(authAdmin)
      ? null
      : authAdmin.managedGovernorates;

    const safeBootstrapGov =
      !isSuperAdmin(authAdmin) &&
      parsed.data.governorate !== "all" &&
      !canAccessGovernorate(authAdmin, parsed.data.governorate)
        ? "all"
        : parsed.data.governorate;

    const [membersData, rawSettings, governorates] = await Promise.all([
      queryMembersDashboardPayload(authAdmin, {
        ...parsed.data,
        governorate: safeBootstrapGov,
        includeSummary: true,
      }),
      getCommunitySettings(),
      getGovernorateGroupsWithCounts(allowedGovCodes),
    ]);

    if (!membersData) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لعرض بيانات هذه المحافظة.",
      });
      return;
    }

    res.json({
      ok: true,
      admin: {
        id: authAdmin.sub,
        name: authAdmin.name,
        email: authAdmin.email,
        role: authAdmin.role,
        managedGovernorates: authAdmin.managedGovernorates,
      },
      membersData,
      settings: sanitizeSettingsForRole(rawSettings, authAdmin),
      governorates,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/members", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = memberQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "معاملات البحث أو الفلترة غير صالحة.",
      });
      return;
    }

    const payload = await queryMembersDashboardPayload(authAdmin, parsed.data);
    if (!payload) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية للوصول إلى هذه المحافظة.",
      });
      return;
    }

    res.json(payload);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/members/export", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = memberQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "معاملات التصدير غير صالحة.",
      });
      return;
    }

    const { search, stage, status, governorate, sort } = parsed.data;
    const filterResult = buildMemberFilterClause(authAdmin, {
      search,
      stage,
      status,
      governorate,
    });
    if (!filterResult.allowed) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لتصدير أعضاء هذه المحافظة.",
      });
      return;
    }

    const { whereClause, params } = filterResult;
    const orderBy = ORDER_BY_CLAUSE[sort];

    const result = await getPool().query<MemberRow>(
      `SELECT ${MEMBER_SELECT_COLUMNS}
       FROM members
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT 5000`,
      params,
    );

    res.json({
      ok: true,
      members: result.rows.map(serializeMember),
      totalExported: result.rows.length,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const bodyCheck = createMemberSchema.safeParse(req.body ?? {});
    if (!bodyCheck.success) {
      res.status(400).json({
        ok: false,
        message: bodyCheck.error.issues[0]?.message ?? "بيانات العضو غير صالحة.",
      });
      return;
    }

    const data = bodyCheck.data;
    if (!canAccessGovernorate(authAdmin, data.governorate)) {
      res.status(403).json({
        ok: false,
        message: "لا يمكنك إضافة عضو في محافظة خارج نطاق إدارتك.",
      });
      return;
    }

    try {
      const inserted = await getPool().query<MemberRow>(
        `INSERT INTO members (
           full_name,
           email,
           whatsapp,
           governorate,
           stage,
           status,
           project_brief,
           admin_notes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING ${MEMBER_SELECT_COLUMNS}`,
        [
          data.fullName,
          data.email,
          data.whatsapp,
          data.governorate,
          data.stage,
          data.status,
          data.projectBrief,
          data.adminNotes,
        ],
      );

      const member = serializeMember(inserted.rows[0]);
      void logAdminAction({
        actor: authAdmin,
        action: "member.created",
        entityType: "member",
        entityId: member.id,
        governorateCode: member.governorate,
        summary: `أضاف العضو ${member.fullName} (${member.governorateName})`,
      });

      res.status(201).json({
        ok: true,
        member,
      });
    } catch (dbErr: unknown) {
      const pgCode =
        typeof dbErr === "object" && dbErr && "code" in dbErr
          ? String((dbErr as { code?: unknown }).code)
          : "";
      if (pgCode === "23505") {
        res.status(409).json({
          ok: false,
          message: "هذا البريد الإلكتروني مسجل بالفعل في قائمة الأعضاء.",
        });
        return;
      }
      throw dbErr;
    }
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/members/:id", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف العضو غير صالح." });
      return;
    }

    const bodyCheck = updateMemberSchema.safeParse(req.body ?? {});
    if (!bodyCheck.success) {
      res.status(400).json({
        ok: false,
        message: bodyCheck.error.issues[0]?.message ?? "بيانات التحديث غير صالحة.",
      });
      return;
    }

    const pool = getPool();
    if (!isSuperAdmin(authAdmin)) {
      const existingRes = await pool.query<{ governorate: string }>(
        "SELECT governorate FROM members WHERE id = $1 LIMIT 1",
        [idCheck.data],
      );
      if (existingRes.rowCount === 0) {
        res.status(404).json({ ok: false, message: "العضو غير موجود." });
        return;
      }
      const currentGov = existingRes.rows[0].governorate;
      if (!canAccessGovernorate(authAdmin, currentGov)) {
        res.status(403).json({
          ok: false,
          message: "ليس لديك صلاحية لتعديل عضو خارج محافظاتك.",
        });
        return;
      }
      if (
        bodyCheck.data.governorate !== undefined &&
        !canAccessGovernorate(authAdmin, bodyCheck.data.governorate)
      ) {
        res.status(403).json({
          ok: false,
          message: "لا يمكنك نقل العضو لمحافظة خارج نطاق إدارتك.",
        });
        return;
      }
    }

    const updates: string[] = ["updated_at = NOW()"];
    const params: unknown[] = [];

    if (bodyCheck.data.fullName !== undefined) {
      params.push(bodyCheck.data.fullName);
      updates.push(`full_name = $${params.length}`);
    }

    if (bodyCheck.data.email !== undefined) {
      params.push(bodyCheck.data.email);
      updates.push(`email = $${params.length}`);
    }

    if (bodyCheck.data.whatsapp !== undefined) {
      params.push(bodyCheck.data.whatsapp);
      updates.push(`whatsapp = $${params.length}`);
    }

    if (bodyCheck.data.governorate !== undefined) {
      params.push(bodyCheck.data.governorate);
      updates.push(`governorate = $${params.length}`);
    }

    if (bodyCheck.data.stage !== undefined) {
      params.push(bodyCheck.data.stage);
      updates.push(`stage = $${params.length}`);
    }

    if (bodyCheck.data.projectBrief !== undefined) {
      params.push(bodyCheck.data.projectBrief);
      updates.push(`project_brief = $${params.length}`);
    }

    if (bodyCheck.data.status !== undefined) {
      params.push(bodyCheck.data.status);
      updates.push(`status = $${params.length}`);
    }

    if (bodyCheck.data.adminNotes !== undefined) {
      params.push(bodyCheck.data.adminNotes);
      updates.push(`admin_notes = $${params.length}`);
    }

    params.push(idCheck.data);
    try {
      const updated = await pool.query<MemberRow>(
        `UPDATE members
         SET ${updates.join(", ")}
         WHERE id = $${params.length}
         RETURNING ${MEMBER_SELECT_COLUMNS}`,
        params,
      );

      if (updated.rowCount === 0) {
        res.status(404).json({ ok: false, message: "العضو غير موجود." });
        return;
      }

      const member = serializeMember(updated.rows[0]);
      void logAdminAction({
        actor: authAdmin,
        action: "member.updated",
        entityType: "member",
        entityId: member.id,
        governorateCode: member.governorate,
        summary: `حدّث بيانات/حالة العضو ${member.fullName} (${member.status})`,
      });

      res.json({
        ok: true,
        member,
      });
    } catch (dbErr: unknown) {
      const pgCode =
        typeof dbErr === "object" && dbErr && "code" in dbErr
          ? String((dbErr as { code?: unknown }).code)
          : "";
      if (pgCode === "23505") {
        res.status(409).json({
          ok: false,
          message: "هذا البريد الإلكتروني مستخدم لعضو آخر بالفعل.",
        });
        return;
      }
      throw dbErr;
    }
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/members/:id/status", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف العضو غير صالح." });
      return;
    }

    const bodyCheck = updateStatusSchema.safeParse(req.body ?? {});
    if (!bodyCheck.success) {
      res.status(400).json({
        ok: false,
        message: bodyCheck.error.issues[0]?.message ?? "حالة العضو غير صالحة.",
      });
      return;
    }

    const pool = getPool();
    if (!isSuperAdmin(authAdmin)) {
      const existingRes = await pool.query<{ governorate: string }>(
        "SELECT governorate FROM members WHERE id = $1 LIMIT 1",
        [idCheck.data],
      );
      if (existingRes.rowCount === 0) {
        res.status(404).json({ ok: false, message: "العضو غير موجود." });
        return;
      }
      if (!canAccessGovernorate(authAdmin, existingRes.rows[0].governorate)) {
        res.status(403).json({
          ok: false,
          message: "ليس لديك صلاحية لتحديث عضو خارج محافظاتك.",
        });
        return;
      }
    }

    const updated = await pool.query<MemberRow>(
      `UPDATE members
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING ${MEMBER_SELECT_COLUMNS}`,
      [bodyCheck.data.status, idCheck.data],
    );

    if (updated.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    const member = serializeMember(updated.rows[0]);
    void logAdminAction({
      actor: authAdmin,
      action: "member.status_updated",
      entityType: "member",
      entityId: member.id,
      governorateCode: member.governorate,
      summary: `غيّر حالة العضو ${member.fullName} إلى ${member.status}`,
    });

    res.json({
      ok: true,
      member,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/bulk-status", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = bulkStatusSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "اختر أعضاء وحالة صالحة للتحديث الجماعي.",
      });
      return;
    }

    const result = isSuperAdmin(authAdmin)
      ? await getPool().query(
          `UPDATE members
           SET status = $1, updated_at = NOW()
           WHERE id = ANY($2::uuid[])`,
          [parsed.data.status, parsed.data.ids],
        )
      : await getPool().query(
          `UPDATE members
           SET status = $1, updated_at = NOW()
           WHERE id = ANY($2::uuid[]) AND governorate = ANY($3::text[])`,
          [parsed.data.status, parsed.data.ids, authAdmin.managedGovernorates],
        );

    const updatedCount = result.rowCount ?? 0;
    void logAdminAction({
      actor: authAdmin,
      action: "member.bulk_status",
      entityType: "member",
      summary: `حدّث حالة ${updatedCount} عضو بشكل جماعي إلى ${parsed.data.status}`,
    });

    res.json({ ok: true, updatedCount });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/bulk-delete", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = bulkIdsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "اختر أعضاء صالحين للحذف الجماعي.",
      });
      return;
    }

    const result = isSuperAdmin(authAdmin)
      ? await getPool().query(`DELETE FROM members WHERE id = ANY($1::uuid[])`, [
          parsed.data.ids,
        ])
      : await getPool().query(
          `DELETE FROM members
           WHERE id = ANY($1::uuid[]) AND governorate = ANY($2::text[])`,
          [parsed.data.ids, authAdmin.managedGovernorates],
        );

    const deletedCount = result.rowCount ?? 0;
    void logAdminAction({
      actor: authAdmin,
      action: "member.bulk_deleted",
      entityType: "member",
      summary: `حذف ${deletedCount} عضو بشكل جماعي`,
    });

    res.json({ ok: true, deletedCount });
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/members/:id", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف العضو غير صالح." });
      return;
    }

    const pool = getPool();
    const existingRes = await pool.query<{
      full_name: string;
      governorate: string;
    }>("SELECT full_name, governorate FROM members WHERE id = $1 LIMIT 1", [
      idCheck.data,
    ]);

    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    const targetMember = existingRes.rows[0];
    if (!canAccessGovernorate(authAdmin, targetMember.governorate)) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لحذف عضو خارج محافظاتك.",
      });
      return;
    }

    await pool.query("DELETE FROM members WHERE id = $1", [idCheck.data]);

    void logAdminAction({
      actor: authAdmin,
      action: "member.deleted",
      entityType: "member",
      entityId: idCheck.data,
      governorateCode: targetMember.governorate,
      summary: `حذف العضو ${targetMember.full_name}`,
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/settings", async (_req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const settings = await getCommunitySettings();
    res.json({ ok: true, settings: sanitizeSettingsForRole(settings, authAdmin) });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/settings", requireSuperAdmin, async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res)!;
    const parsed = updateSettingsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: parsed.error.issues[0]?.message ?? "بيانات الإعدادات غير صالحة.",
      });
      return;
    }

    const settings = await updateCommunitySettings(parsed.data);
    void logAdminAction({
      actor: authAdmin,
      action: "settings.updated",
      entityType: "settings",
      summary: `حدّث الإعدادات العامة للمجتمع (التسجيل: ${settings.registrationOpen ? "مفتوح" : "مغلق"})`,
    });

    res.json({ ok: true, settings });
  } catch (error) {
    next(error);
  }
});

adminRouter.post(
  "/settings/test-email",
  requireSuperAdmin,
  async (req, res) => {
    try {
      const parsed = testEmailSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          message:
            parsed.error.issues[0]?.message ?? "البريد الإلكتروني غير صالح.",
        });
        return;
      }

      const settings = await getCommunitySettings();
      const targetEmail =
        parsed.data.to || settings.effectiveNotificationEmail;

      if (!targetEmail) {
        res.status(400).json({
          ok: false,
          message: "أدخل بريد استقبال الإشعارات أولاً أو اضبطه في البيئة.",
        });
        return;
      }

      const { provider } = await sendTestNotificationEmail(targetEmail);
      res.json({
        ok: true,
        message: `تم إرسال رسالة الاختبار بنجاح إلى ${targetEmail} عبر ${provider.toUpperCase()}.`,
      });
    } catch (error) {
      const errMsg =
        error instanceof Error
          ? error.message
          : "تعذر إرسال الإيميل التجريبي.";
      res.status(400).json({ ok: false, message: errMsg });
    }
  },
);

adminRouter.get("/governorates", async (_req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const allowedCodes = isSuperAdmin(authAdmin)
      ? null
      : authAdmin.managedGovernorates;
    const governorates = await getGovernorateGroupsWithCounts(allowedCodes);
    res.json({ ok: true, governorates });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/governorates", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = updateGovernoratesSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "بيانات المحافظات غير صالحة.",
      });
      return;
    }

    if (!isSuperAdmin(authAdmin)) {
      const unauthorized = parsed.data.governorates.some(
        (g) => !canAccessGovernorate(authAdmin, g.code),
      );
      if (unauthorized) {
        res.status(403).json({
          ok: false,
          message: "لا يمكنك تعديل محافظات خارج نطاق إدارتك.",
        });
        return;
      }
    }

    const allowedCodes = isSuperAdmin(authAdmin)
      ? null
      : authAdmin.managedGovernorates;
    const governorates = await updateGovernorateGroups(
      parsed.data.governorates,
      allowedCodes,
    );

    const updatedNames = parsed.data.governorates
      .slice(0, 3)
      .map((g) => getGovernorateNameAr(g.code))
      .join("، ");
    const suffix =
      parsed.data.governorates.length > 3
        ? ` (+${parsed.data.governorates.length - 3} أخرى)`
        : "";

    void logAdminAction({
      actor: authAdmin,
      action: "governorate.updated",
      entityType: "governorate",
      governorateCode:
        parsed.data.governorates.length === 1
          ? parsed.data.governorates[0].code
          : "",
      summary: `حدّث إعدادات وروابط جروبات المحافظات: ${updatedNames}${suffix}`,
    });

    res.json({ ok: true, governorates });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/audit-logs", requireSuperAdmin, async (req, res, next) => {
  try {
    const parsed = auditLogQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "معاملات فلترة سجل النشاط غير صالحة.",
      });
      return;
    }

    const { entityType, governorate, search, page, limit } = parsed.data;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (entityType !== "all") {
      params.push(entityType);
      conditions.push(`entity_type = $${params.length}`);
    }

    if (governorate !== "all") {
      params.push(governorate);
      conditions.push(`governorate_code = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(actor_name ILIKE $${idx} OR actor_email ILIKE $${idx} OR summary ILIKE $${idx})`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const offset = (page - 1) * limit;
    const pool = getPool();

    const [logsRes, countRes] = await Promise.all([
      pool.query<{
        id: string;
        actor_id: string | null;
        actor_name: string;
        actor_email: string;
        actor_role: string;
        action: string;
        entity_type: string;
        entity_id: string;
        governorate_code: string;
        summary: string;
        created_at: string;
      }>(
        `SELECT id, actor_id, actor_name, actor_email, actor_role, action, entity_type, entity_id, governorate_code, summary, created_at
         FROM admin_audit_logs
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM admin_audit_logs ${whereClause}`,
        params,
      ),
    ]);

    const total = Number(countRes.rows[0]?.total ?? 0);
    res.json({
      ok: true,
      logs: logsRes.rows.map((row) => ({
        id: row.id,
        actorId: row.actor_id,
        actorName: row.actor_name,
        actorEmail: row.actor_email,
        actorRole: row.actor_role,
        action: row.action,
        entityType: row.entity_type,
        entityId: row.entity_id,
        governorateCode: row.governorate_code,
        governorateName: row.governorate_code
          ? getGovernorateNameAr(row.governorate_code)
          : "",
        summary: row.summary,
        createdAt: row.created_at,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
});

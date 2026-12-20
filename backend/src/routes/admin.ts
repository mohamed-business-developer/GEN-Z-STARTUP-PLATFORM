import { waitUntil } from "@vercel/functions";
import { Router } from "express";
import { logAdminAction } from "../db/audit.js";
import { getPool } from "../db/pool.js";
import {
  type CommunitySettings,
  getCommunitySettings,
  updateCommunitySettings,
} from "../db/settings.js";
import {
  getOrLoadCached,
  invalidateAllDerivedCaches,
} from "../lib/cache.js";
import { getGovernorateNameAr } from "../lib/governorates.js";
import {
  sendAutoWelcomeEmail,
  sendMemberEmail,
  sendTestNotificationEmail,
} from "../lib/mailer.js";
import {
  canAccessGovernorate,
  isSuperAdmin,
  resolveScopedGovernorateFilter,
  type ScopedAdminIdentity,
} from "../lib/roles.js";
import {
  auditLogQuerySchema,
  bulkAssignSchema,
  bulkEmailSchema,
  bulkFollowUpSchema,
  bulkIdsSchema,
  bulkStatusSchema,
  createMemberSchema,
  type FollowUpStatus,
  type MemberSort,
  memberQuerySchema,
  recordMemberContactSchema,
  sendMemberEmailSchema,
  testEmailSchema,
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
import { groupTasksRouter } from "./groupTasks.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);
adminRouter.use("/admins", adminAccountsRouter);
adminRouter.use("/tasks", groupTasksRouter);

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
  follow_up_status: FollowUpStatus;
  tags: string[] | null;
  assigned_to: string | null;
  assigned_to_name?: string | null;
  last_contacted_at: string | null;
  welcome_email_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

const ORDER_BY_CLAUSE: Record<MemberSort, string> = {
  newest: "m.created_at DESC",
  oldest: "m.created_at ASC",
  name: "m.full_name ASC, m.created_at DESC",
};

const MEMBER_SELECT_COLUMNS =
  "m.id, m.full_name, m.email, m.whatsapp, m.governorate, m.stage, m.project_brief, m.admin_notes, m.status, m.follow_up_status, m.tags, m.assigned_to, a.name AS assigned_to_name, m.last_contacted_at, m.welcome_email_sent_at, m.created_at, m.updated_at";

const MEMBER_FROM_JOIN =
  "FROM members m LEFT JOIN admins a ON a.id = m.assigned_to";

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
    followUpStatus: row.follow_up_status ?? "pending",
    tags: Array.isArray(row.tags) ? row.tags : [],
    assignedTo: row.assigned_to ?? null,
    assignedToName: row.assigned_to_name ?? "",
    lastContactedAt: row.last_contacted_at ?? null,
    welcomeEmailSentAt: row.welcome_email_sent_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function logAdminMutation(
  entry: Parameters<typeof logAdminAction>[0],
): void {
  invalidateAllDerivedCaches();
  void logAdminAction(entry);
}

async function fetchSerializedMemberById(id: string) {
  const result = await getPool().query<MemberRow>(
    `SELECT ${MEMBER_SELECT_COLUMNS}
     ${MEMBER_FROM_JOIN}
     WHERE m.id = $1
     LIMIT 1`,
    [id],
  );
  return result.rows[0] ? serializeMember(result.rows[0]) : null;
}

function scheduleAutoWelcomeEmailIfEnabled(
  member: {
    id: string;
    fullName: string;
    email: string;
    status: string;
    welcomeEmailSentAt: string | null;
  },
  actor: ScopedAdminIdentity,
) {
  if (member.status !== "approved" || member.welcomeEmailSentAt) {
    return;
  }

  waitUntil(
    (async () => {
      try {
        const settings = await getCommunitySettings();
        if (!settings.autoEmailOnApprove) {
          return;
        }
        const sent = await sendAutoWelcomeEmail({
          to: member.email,
          fullName: member.fullName,
          communityPlatform: settings.communityPlatform,
          communityInviteUrl: settings.effectiveInviteUrl,
          replyTo: settings.effectiveNotificationEmail ?? undefined,
        });
        if (sent) {
          await getPool().query(
            `UPDATE members
             SET welcome_email_sent_at = NOW(),
                 last_contacted_at = NOW(),
                 follow_up_status = CASE WHEN follow_up_status = 'pending' THEN 'invited' ELSE follow_up_status END,
                 updated_at = NOW()
             WHERE id = $1`,
            [member.id],
          );
          invalidateAllDerivedCaches();
          await logAdminAction({
            actor,
            action: "member.welcome_email_auto",
            entityType: "member",
            entityId: member.id,
            summary: `أرسل إيميل الترحيب تلقائياً إلى ${member.fullName} عند القبول`,
          });
        }
      } catch (err) {
        console.error(
          "Auto welcome email failed:",
          err instanceof Error ? err.message : err,
        );
      }
    })(),
  );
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
    followUp?: "all" | FollowUpStatus;
    assignedTo?: string;
    tag?: string;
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
    scopeConditions.push(`m.governorate = $${scopeParams.length}`);
  } else if (govScope.mode === "list") {
    scopeParams.push(govScope.codes);
    scopeConditions.push(`m.governorate = ANY($${scopeParams.length}::text[])`);
  }

  const conditions = [...scopeConditions];
  const params = [...scopeParams];

  if (filters.stage !== "all") {
    params.push(filters.stage);
    conditions.push(`m.stage = $${params.length}`);
  }

  if (filters.status !== "all") {
    params.push(filters.status);
    conditions.push(`m.status = $${params.length}`);
  }

  if (filters.followUp && filters.followUp !== "all") {
    params.push(filters.followUp);
    conditions.push(`m.follow_up_status = $${params.length}`);
  }

  if (filters.assignedTo && filters.assignedTo !== "all") {
    if (filters.assignedTo === "unassigned") {
      conditions.push("m.assigned_to IS NULL");
    } else if (uuidParamSchema.safeParse(filters.assignedTo).success) {
      params.push(filters.assignedTo);
      conditions.push(`m.assigned_to = $${params.length}`);
    }
  }

  if (filters.tag) {
    params.push(filters.tag);
    conditions.push(`m.tags @> ARRAY[$${params.length}]::text[]`);
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(m.full_name ILIKE $${idx} OR m.email ILIKE $${idx} OR m.whatsapp ILIKE $${idx} OR m.project_brief ILIKE $${idx} OR m.admin_notes ILIKE $${idx})`,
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
    followUp?: "all" | FollowUpStatus;
    assignedTo?: string;
    tag?: string;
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

  const { whereClause, params } = filterResult;
  const orderBy = ORDER_BY_CLAUSE[filters.sort];
  const offset = (filters.page - 1) * filters.limit;
  const pool = getPool();

  const rowsPromise = pool.query<MemberRow>(
    `SELECT ${MEMBER_SELECT_COLUMNS}
     ${MEMBER_FROM_JOIN}
     ${whereClause}
     ORDER BY ${orderBy}
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.limit, offset],
  );
  const countPromise = pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM members m ${whereClause}`,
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

  const roleGovScope = resolveScopedGovernorateFilter(admin, "all");
  const roleScopeConditions: string[] = [];
  const roleScopeParams: unknown[] = [];
  if (roleGovScope.allowed && roleGovScope.mode === "list") {
    roleScopeParams.push(roleGovScope.codes);
    roleScopeConditions.push(
      `m.governorate = ANY($${roleScopeParams.length}::text[])`,
    );
  }
  const effectiveSummaryWhere =
    isSuperAdmin(admin) || roleScopeConditions.length === 0
      ? ""
      : `WHERE ${roleScopeConditions.join(" AND ")}`;
  const summaryParams =
    isSuperAdmin(admin) || roleScopeConditions.length === 0
      ? []
      : roleScopeParams;

  const trendScopeJoin = isSuperAdmin(admin)
    ? ""
    : roleGovScope.allowed && roleGovScope.mode === "list"
      ? "AND m.governorate = ANY($1::text[])"
      : "";
  const trendParams =
    isSuperAdmin(admin) || !(roleGovScope.allowed && roleGovScope.mode === "list")
      ? []
      : [roleGovScope.codes];

  const summaryScopeKey = isSuperAdmin(admin)
    ? "super"
    : roleGovScope.allowed && roleGovScope.mode === "list"
      ? `govs:${[...roleGovScope.codes].sort().join(",")}`
      : "all";

  const summaryPromise = getOrLoadCached(
    `admin:summary:${summaryScopeKey}`,
    10_000,
    async () => {
      const [
        summaryResult,
        recentMembersResult,
        dailyTrendResult,
        moderatorsResult,
      ] = await Promise.all([
        pool.query<{
          total_all: string;
          new_count: string;
          approved_count: string;
          rejected_count: string;
          idea_count: string;
          mvp_count: string;
          live_count: string;
          last_7_days: string;
          pending_follow_up: string;
          contacted_follow_up: string;
          invited_follow_up: string;
          joined_follow_up: string;
        }>(
          `SELECT
             COUNT(*)::text AS total_all,
             COUNT(*) FILTER (WHERE m.status = 'new')::text AS new_count,
             COUNT(*) FILTER (WHERE m.status = 'approved')::text AS approved_count,
             COUNT(*) FILTER (WHERE m.status = 'rejected')::text AS rejected_count,
             COUNT(*) FILTER (WHERE m.stage = 'idea')::text AS idea_count,
             COUNT(*) FILTER (WHERE m.stage = 'mvp')::text AS mvp_count,
             COUNT(*) FILTER (WHERE m.stage = 'live')::text AS live_count,
             COUNT(*) FILTER (WHERE m.created_at >= NOW() - INTERVAL '7 days')::text AS last_7_days,
             COUNT(*) FILTER (WHERE m.follow_up_status = 'pending')::text AS pending_follow_up,
             COUNT(*) FILTER (WHERE m.follow_up_status = 'contacted')::text AS contacted_follow_up,
             COUNT(*) FILTER (WHERE m.follow_up_status = 'invited')::text AS invited_follow_up,
             COUNT(*) FILTER (WHERE m.follow_up_status = 'joined')::text AS joined_follow_up
           FROM members m
           ${effectiveSummaryWhere}`,
          summaryParams,
        ),
        pool.query<MemberRow>(
          `SELECT ${MEMBER_SELECT_COLUMNS}
           ${MEMBER_FROM_JOIN}
           ${effectiveSummaryWhere}
           ORDER BY m.created_at DESC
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
        pool.query<{ id: string; name: string; role: string }>(
          `SELECT id, name, role
           FROM admins
           WHERE is_active = TRUE
           ORDER BY CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END ASC, name ASC`,
        ),
      ]);

      const stats = summaryResult.rows[0];
      const totalAll = Number(stats?.total_all ?? 0);
      const approvedCount = Number(stats?.approved_count ?? 0);

      return {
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
        followUpCounts: {
          pending: Number(stats?.pending_follow_up ?? 0),
          contacted: Number(stats?.contacted_follow_up ?? 0),
          invited: Number(stats?.invited_follow_up ?? 0),
          joined: Number(stats?.joined_follow_up ?? 0),
        },
        moderators: moderatorsResult.rows.map((a) => ({
          id: a.id,
          name: a.name,
          role: (a.role === "group_admin" ? "group_admin" : "super_admin") as
            | "group_admin"
            | "super_admin",
        })),
        recentMembers: recentMembersResult.rows.map(serializeMember),
        dailyRegistrations: dailyTrendResult.rows.map((item) => ({
          date: item.date,
          count: Number(item.count ?? 0),
        })),
      };
    },
  );

  const [rowsResult, filteredCountResult, summary] = await Promise.all([
    rowsPromise,
    countPromise,
    summaryPromise,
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
    summary,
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

    const safeBootstrapGov =
      !isSuperAdmin(authAdmin) &&
      parsed.data.governorate !== "all" &&
      !canAccessGovernorate(authAdmin, parsed.data.governorate)
        ? "all"
        : parsed.data.governorate;

    const [membersData, rawSettings] = await Promise.all([
      queryMembersDashboardPayload(authAdmin, {
        ...parsed.data,
        governorate: safeBootstrapGov,
        includeSummary: true,
      }),
      getCommunitySettings(),
    ]);

    if (!membersData) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لعرض هذه البيانات.",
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
      governorates: [],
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

    const { search, stage, status, followUp, assignedTo, tag, governorate, sort } =
      parsed.data;
    const filterResult = buildMemberFilterClause(authAdmin, {
      search,
      stage,
      status,
      followUp,
      assignedTo,
      tag,
      governorate,
    });
    if (!filterResult.allowed) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لتصدير هذه البيانات.",
      });
      return;
    }

    const { whereClause, params } = filterResult;
    const orderBy = ORDER_BY_CLAUSE[sort];

    const result = await getPool().query<MemberRow>(
      `SELECT ${MEMBER_SELECT_COLUMNS}
       ${MEMBER_FROM_JOIN}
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
      const inserted = await getPool().query<{ id: string }>(
        `INSERT INTO members (
           full_name,
           email,
           whatsapp,
           governorate,
           stage,
           status,
           project_brief,
           admin_notes,
           follow_up_status,
           tags,
           assigned_to
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::text[], $11)
         RETURNING id`,
        [
          data.fullName,
          data.email,
          data.whatsapp,
          data.governorate,
          data.stage,
          data.status,
          data.projectBrief,
          data.adminNotes,
          data.followUpStatus,
          data.tags,
          data.assignedTo,
        ],
      );

      const member = (await fetchSerializedMemberById(inserted.rows[0].id))!;
      logAdminMutation({
        actor: authAdmin,
        action: "member.created",
        entityType: "member",
        entityId: member.id,
        governorateCode: member.governorate,
        summary:
          member.governorate === "unspecified"
            ? `أضاف العضو ${member.fullName}`
            : `أضاف العضو ${member.fullName} (${member.governorateName})`,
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
    const existingRes = await pool.query<{
      governorate: string;
      status: string;
    }>("SELECT governorate, status FROM members WHERE id = $1 LIMIT 1", [
      idCheck.data,
    ]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    const previousStatus = existingRes.rows[0].status;
    if (!isSuperAdmin(authAdmin)) {
      const currentGov = existingRes.rows[0].governorate;
      if (!canAccessGovernorate(authAdmin, currentGov)) {
        res.status(403).json({
          ok: false,
          message: "ليس لديك صلاحية لتعديل هذا العضو.",
        });
        return;
      }
      if (
        bodyCheck.data.governorate !== undefined &&
        !canAccessGovernorate(authAdmin, bodyCheck.data.governorate)
      ) {
        res.status(403).json({
          ok: false,
          message: "لا يمكنك نقل العضو خارج نطاق إدارتك.",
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

    if (bodyCheck.data.followUpStatus !== undefined) {
      params.push(bodyCheck.data.followUpStatus);
      updates.push(`follow_up_status = $${params.length}`);
      if (bodyCheck.data.followUpStatus !== "pending") {
        updates.push("last_contacted_at = NOW()");
      }
    }

    if (bodyCheck.data.tags !== undefined) {
      params.push(bodyCheck.data.tags);
      updates.push(`tags = $${params.length}::text[]`);
    }

    if (bodyCheck.data.assignedTo !== undefined) {
      params.push(bodyCheck.data.assignedTo);
      updates.push(`assigned_to = $${params.length}`);
    }

    params.push(idCheck.data);
    try {
      const updated = await pool.query<{ id: string }>(
        `UPDATE members
         SET ${updates.join(", ")}
         WHERE id = $${params.length}
         RETURNING id`,
        params,
      );

      if (updated.rowCount === 0) {
        res.status(404).json({ ok: false, message: "العضو غير موجود." });
        return;
      }

      const member = (await fetchSerializedMemberById(updated.rows[0].id))!;
      if (
        bodyCheck.data.status === "approved" &&
        previousStatus !== "approved"
      ) {
        scheduleAutoWelcomeEmailIfEnabled(member, authAdmin);
      }

      logAdminMutation({
        actor: authAdmin,
        action: "member.updated",
        entityType: "member",
        entityId: member.id,
        governorateCode: member.governorate,
        summary: `حدّث بيانات/إجراءات العضو ${member.fullName} (${member.status})`,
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
    const existingRes = await pool.query<{
      governorate: string;
      status: string;
    }>("SELECT governorate, status FROM members WHERE id = $1 LIMIT 1", [
      idCheck.data,
    ]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    const previousStatus = existingRes.rows[0].status;
    if (
      !isSuperAdmin(authAdmin) &&
      !canAccessGovernorate(authAdmin, existingRes.rows[0].governorate)
    ) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لتحديث هذا العضو.",
      });
      return;
    }

    const updated = await pool.query<{ id: string }>(
      `UPDATE members
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id`,
      [bodyCheck.data.status, idCheck.data],
    );

    if (updated.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    const member = (await fetchSerializedMemberById(updated.rows[0].id))!;
    if (
      bodyCheck.data.status === "approved" &&
      previousStatus !== "approved"
    ) {
      scheduleAutoWelcomeEmailIfEnabled(member, authAdmin);
    }

    logAdminMutation({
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

adminRouter.post("/members/:id/email", async (req, res, next) => {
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

    const parsed = sendMemberEmailSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: parsed.error.issues[0]?.message ?? "بيانات الإيميل غير صالحة.",
      });
      return;
    }

    const member = await fetchSerializedMemberById(idCheck.data);
    if (!member) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    if (
      !isSuperAdmin(authAdmin) &&
      !canAccessGovernorate(authAdmin, member.governorate)
    ) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لمراسلة هذا العضو.",
      });
      return;
    }

    const settings = await getCommunitySettings();
    let result: { provider: "resend" | "smtp"; subject: string };
    try {
      result = await sendMemberEmail({
        to: member.email,
        fullName: member.fullName,
        preset: parsed.data.preset,
        communityPlatform: settings.communityPlatform,
        communityInviteUrl: settings.effectiveInviteUrl,
        subject: parsed.data.subject,
        body: parsed.data.body,
        replyTo: settings.effectiveNotificationEmail ?? undefined,
      });
    } catch (mailError) {
      res.status(400).json({
        ok: false,
        message:
          mailError instanceof Error
            ? mailError.message
            : "تعذر إرسال الإيميل للعضو.",
      });
      return;
    }

    const nextFollowUp =
      parsed.data.preset === "welcome" ? "invited" : "contacted";
    await getPool().query(
      `UPDATE members
       SET last_contacted_at = NOW(),
           welcome_email_sent_at = CASE WHEN $2 = 'welcome' THEN NOW() ELSE welcome_email_sent_at END,
           follow_up_status = CASE WHEN follow_up_status = 'pending' THEN $3 ELSE follow_up_status END,
           updated_at = NOW()
       WHERE id = $1`,
      [member.id, parsed.data.preset, nextFollowUp],
    );

    const updatedMember = (await fetchSerializedMemberById(member.id))!;
    logAdminMutation({
      actor: authAdmin,
      action: `member.email_${parsed.data.preset}`,
      entityType: "member",
      entityId: member.id,
      summary: `أرسل إيميل (${result.subject}) إلى ${member.fullName}`,
    });

    res.json({
      ok: true,
      message: `تم إرسال الإيميل إلى ${member.email} عبر ${result.provider.toUpperCase()}.`,
      member: updatedMember,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/:id/contact", async (req, res, next) => {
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

    const parsed = recordMemberContactSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "بيانات تسجيل التواصل غير صالحة.",
      });
      return;
    }

    const member = await fetchSerializedMemberById(idCheck.data);
    if (!member) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    if (
      !isSuperAdmin(authAdmin) &&
      !canAccessGovernorate(authAdmin, member.governorate)
    ) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لتحديث هذا العضو.",
      });
      return;
    }

    const targetFollowUp =
      parsed.data.followUpStatus ??
      (parsed.data.templateKey === "welcome" ||
      parsed.data.templateKey === "invite_reminder"
        ? "invited"
        : "contacted");

    await getPool().query(
      `UPDATE members
       SET last_contacted_at = NOW(),
           follow_up_status = CASE
             WHEN $2::text IS NOT NULL THEN $2::text
             WHEN follow_up_status = 'pending' THEN $3::text
             ELSE follow_up_status
           END,
           updated_at = NOW()
       WHERE id = $1`,
      [
        member.id,
        parsed.data.followUpStatus ?? null,
        targetFollowUp,
      ],
    );

    const updatedMember = (await fetchSerializedMemberById(member.id))!;
    logAdminMutation({
      actor: authAdmin,
      action: `member.contact_${parsed.data.channel}`,
      entityType: "member",
      entityId: member.id,
      summary: `تواصل مع ${member.fullName} عبر ${parsed.data.channel === "whatsapp" ? "الواتساب" : parsed.data.channel}${parsed.data.templateKey ? ` (${parsed.data.templateKey})` : ""}`,
    });

    res.json({ ok: true, member: updatedMember });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/members/:id/activity", async (req, res, next) => {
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

    const member = await fetchSerializedMemberById(idCheck.data);
    if (!member) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    if (
      !isSuperAdmin(authAdmin) &&
      !canAccessGovernorate(authAdmin, member.governorate)
    ) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لعرض نشاط هذا العضو.",
      });
      return;
    }

    const logsRes = await getPool().query<{
      id: string;
      actor_name: string;
      actor_role: string;
      action: string;
      summary: string;
      created_at: string;
    }>(
      `SELECT id, actor_name, actor_role, action, summary, created_at
       FROM admin_audit_logs
       WHERE entity_type = 'member' AND entity_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [idCheck.data],
    );

    res.json({
      ok: true,
      logs: logsRes.rows.map((r) => ({
        id: r.id,
        actorName: r.actor_name,
        actorRole: r.actor_role,
        action: r.action,
        summary: r.summary,
        createdAt: r.created_at,
      })),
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

    const hasGovScope =
      !isSuperAdmin(authAdmin) && authAdmin.managedGovernorates.length > 0;
    const result = !hasGovScope
      ? await getPool().query<{
          id: string;
          full_name: string;
          email: string;
          status: string;
          welcome_email_sent_at: string | null;
        }>(
          `UPDATE members
           SET status = $1, updated_at = NOW()
           WHERE id = ANY($2::uuid[])
           RETURNING id, full_name, email, status, welcome_email_sent_at`,
          [parsed.data.status, parsed.data.ids],
        )
      : await getPool().query<{
          id: string;
          full_name: string;
          email: string;
          status: string;
          welcome_email_sent_at: string | null;
        }>(
          `UPDATE members
           SET status = $1, updated_at = NOW()
           WHERE id = ANY($2::uuid[]) AND governorate = ANY($3::text[])
           RETURNING id, full_name, email, status, welcome_email_sent_at`,
          [
            parsed.data.status,
            parsed.data.ids,
            ["unspecified", ...authAdmin.managedGovernorates],
          ],
        );

    const updatedCount = result.rowCount ?? 0;
    if (parsed.data.status === "approved" && result.rows.length > 0) {
      for (const row of result.rows) {
        scheduleAutoWelcomeEmailIfEnabled(
          {
            id: row.id,
            fullName: row.full_name,
            email: row.email,
            status: row.status,
            welcomeEmailSentAt: row.welcome_email_sent_at,
          },
          authAdmin,
        );
      }
    }

    logAdminMutation({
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

adminRouter.post("/members/bulk-follow-up", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = bulkFollowUpSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "اختر أعضاء وحالة متابعة صالحة.",
      });
      return;
    }

    const hasGovScope =
      !isSuperAdmin(authAdmin) && authAdmin.managedGovernorates.length > 0;
    const contactSql =
      parsed.data.followUpStatus !== "pending"
        ? ", last_contacted_at = NOW()"
        : "";
    const result = !hasGovScope
      ? await getPool().query(
          `UPDATE members
           SET follow_up_status = $1${contactSql}, updated_at = NOW()
           WHERE id = ANY($2::uuid[])`,
          [parsed.data.followUpStatus, parsed.data.ids],
        )
      : await getPool().query(
          `UPDATE members
           SET follow_up_status = $1${contactSql}, updated_at = NOW()
           WHERE id = ANY($2::uuid[]) AND governorate = ANY($3::text[])`,
          [
            parsed.data.followUpStatus,
            parsed.data.ids,
            ["unspecified", ...authAdmin.managedGovernorates],
          ],
        );

    const updatedCount = result.rowCount ?? 0;
    logAdminMutation({
      actor: authAdmin,
      action: "member.bulk_follow_up",
      entityType: "member",
      summary: `حدّث حالة المتابعة لـ ${updatedCount} عضو إلى ${parsed.data.followUpStatus}`,
    });

    res.json({ ok: true, updatedCount });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/bulk-assign", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = bulkAssignSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "بيانات إسناد المشرف غير صالحة.",
      });
      return;
    }

    const hasGovScope =
      !isSuperAdmin(authAdmin) && authAdmin.managedGovernorates.length > 0;
    const result = !hasGovScope
      ? await getPool().query(
          `UPDATE members
           SET assigned_to = $1, updated_at = NOW()
           WHERE id = ANY($2::uuid[])`,
          [parsed.data.assignedTo, parsed.data.ids],
        )
      : await getPool().query(
          `UPDATE members
           SET assigned_to = $1, updated_at = NOW()
           WHERE id = ANY($2::uuid[]) AND governorate = ANY($3::text[])`,
          [
            parsed.data.assignedTo,
            parsed.data.ids,
            ["unspecified", ...authAdmin.managedGovernorates],
          ],
        );

    const updatedCount = result.rowCount ?? 0;
    logAdminMutation({
      actor: authAdmin,
      action: "member.bulk_assigned",
      entityType: "member",
      summary: `أسند متابعة ${updatedCount} عضو ${parsed.data.assignedTo ? "لمشرف" : "(إلغاء الإسناد)"}`,
    });

    res.json({ ok: true, updatedCount });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/bulk-email", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = bulkEmailSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "اختر من 1 إلى 25 عضواً لإرسال البريد الجماعي.",
      });
      return;
    }

    const pool = getPool();
    const settings = await getCommunitySettings();
    const membersRes = await pool.query<{
      id: string;
      full_name: string;
      email: string;
      governorate: string;
    }>(
      "SELECT id, full_name, email, governorate FROM members WHERE id = ANY($1::uuid[])",
      [parsed.data.ids],
    );

    let sentCount = 0;
    let failedCount = 0;
    let configErrorMessage: string | null = null;

    for (const row of membersRes.rows) {
      if (
        !isSuperAdmin(authAdmin) &&
        !canAccessGovernorate(authAdmin, row.governorate)
      ) {
        failedCount++;
        continue;
      }

      try {
        await sendMemberEmail({
          to: row.email,
          fullName: row.full_name,
          preset: parsed.data.preset,
          communityPlatform: settings.communityPlatform,
          communityInviteUrl: settings.effectiveInviteUrl,
          replyTo: settings.effectiveNotificationEmail ?? undefined,
        });
        sentCount++;
        await pool.query(
          `UPDATE members
           SET last_contacted_at = NOW(),
               welcome_email_sent_at = CASE WHEN $2 = 'welcome' THEN NOW() ELSE welcome_email_sent_at END,
               follow_up_status = CASE WHEN follow_up_status = 'pending' THEN $3 ELSE follow_up_status END,
               updated_at = NOW()
           WHERE id = $1`,
          [
            row.id,
            parsed.data.preset,
            parsed.data.preset === "welcome" ? "invited" : "contacted",
          ],
        );
      } catch (mailErr) {
        failedCount++;
        const msg =
          mailErr instanceof Error ? mailErr.message : "فشل إرسال البريد.";
        if (msg.includes("غير مُفعّل")) {
          configErrorMessage = msg;
          break;
        }
      }
    }

    if (configErrorMessage && sentCount === 0) {
      res.status(400).json({ ok: false, message: configErrorMessage });
      return;
    }

    logAdminMutation({
      actor: authAdmin,
      action: "member.bulk_email",
      entityType: "member",
      summary: `أرسل إيميل (${parsed.data.preset}) جماعي إلى ${sentCount} عضو`,
    });

    res.json({
      ok: true,
      sentCount,
      failedCount,
      message:
        failedCount > 0
          ? `تم إرسال ${sentCount} إيميل وتعذر إرسال ${failedCount}.`
          : `تم إرسال الإيميل بنجاح إلى ${sentCount} عضو.`,
    });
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

    const hasGovScope =
      !isSuperAdmin(authAdmin) && authAdmin.managedGovernorates.length > 0;
    const result = !hasGovScope
      ? await getPool().query(`DELETE FROM members WHERE id = ANY($1::uuid[])`, [
          parsed.data.ids,
        ])
      : await getPool().query(
          `DELETE FROM members
           WHERE id = ANY($1::uuid[]) AND governorate = ANY($2::text[])`,
          [
            parsed.data.ids,
            ["unspecified", ...authAdmin.managedGovernorates],
          ],
        );

    const deletedCount = result.rowCount ?? 0;
    logAdminMutation({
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

    logAdminMutation({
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
    logAdminMutation({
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

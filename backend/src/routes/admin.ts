import { Router } from "express";
import {
  getGovernorateGroupsWithCounts,
  updateGovernorateGroups,
} from "../db/governorates.js";
import { getPool } from "../db/pool.js";
import {
  getCommunitySettings,
  updateCommunitySettings,
} from "../db/settings.js";
import { getGovernorateNameAr } from "../lib/governorates.js";
import {
  bulkIdsSchema,
  bulkStatusSchema,
  type MemberSort,
  memberQuerySchema,
  updateGovernoratesSchema,
  updateMemberSchema,
  updateSettingsSchema,
  updateStatusSchema,
  uuidParamSchema,
} from "../lib/validation.js";
import { requireAdmin } from "../middleware/auth.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);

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

adminRouter.get("/members", async (req, res, next) => {
  try {
    const parsed = memberQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "معاملات البحث أو الفلترة غير صالحة.",
      });
      return;
    }

    const { search, stage, status, governorate, sort, page, limit } = parsed.data;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (stage !== "all") {
      params.push(stage);
      conditions.push(`stage = $${params.length}`);
    }

    if (status !== "all") {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (governorate !== "all") {
      params.push(governorate);
      conditions.push(`governorate = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(full_name ILIKE $${idx} OR email ILIKE $${idx} OR whatsapp ILIKE $${idx} OR project_brief ILIKE $${idx} OR admin_notes ILIKE $${idx})`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = ORDER_BY_CLAUSE[sort];
    const offset = (page - 1) * limit;

    const pool = getPool();

    const [
      rowsResult,
      filteredCountResult,
      summaryResult,
      governorateBreakdownResult,
    ] = await Promise.all([
      pool.query<MemberRow>(
        `SELECT ${MEMBER_SELECT_COLUMNS}
         FROM members
         ${whereClause}
         ORDER BY ${orderBy}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      ),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM members ${whereClause}`,
        params,
      ),
      pool.query<{
        total_all: string;
        new_count: string;
        approved_count: string;
        rejected_count: string;
        idea_count: string;
        mvp_count: string;
        live_count: string;
        last_7_days: string;
      }>(`
        SELECT
          COUNT(*)::text AS total_all,
          COUNT(*) FILTER (WHERE status = 'new')::text AS new_count,
          COUNT(*) FILTER (WHERE status = 'approved')::text AS approved_count,
          COUNT(*) FILTER (WHERE status = 'rejected')::text AS rejected_count,
          COUNT(*) FILTER (WHERE stage = 'idea')::text AS idea_count,
          COUNT(*) FILTER (WHERE stage = 'mvp')::text AS mvp_count,
          COUNT(*) FILTER (WHERE stage = 'live')::text AS live_count,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::text AS last_7_days
        FROM members
      `),
      pool.query<{
        governorate: string;
        count: string;
      }>(`
        SELECT governorate, COUNT(*)::text AS count
        FROM members
        GROUP BY governorate
        ORDER BY COUNT(*) DESC, governorate ASC
        LIMIT 8
      `),
    ]);

    const total = Number(filteredCountResult.rows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const stats = summaryResult.rows[0];
    const totalAll = Number(stats?.total_all ?? 0);
    const approvedCount = Number(stats?.approved_count ?? 0);

    res.json({
      ok: true,
      members: rowsResult.rows.map(serializeMember),
      pagination: {
        page,
        limit,
        total,
        totalPages,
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
      },
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/members/:id", async (req, res, next) => {
  try {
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

    const updates: string[] = ["updated_at = NOW()"];
    const params: unknown[] = [];

    if (bodyCheck.data.status !== undefined) {
      params.push(bodyCheck.data.status);
      updates.push(`status = $${params.length}`);
    }

    if (bodyCheck.data.adminNotes !== undefined) {
      params.push(bodyCheck.data.adminNotes);
      updates.push(`admin_notes = $${params.length}`);
    }

    params.push(idCheck.data);
    const updated = await getPool().query<MemberRow>(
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

    res.json({
      ok: true,
      member: serializeMember(updated.rows[0]),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/members/:id/status", async (req, res, next) => {
  try {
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

    const updated = await getPool().query<MemberRow>(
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

    res.json({
      ok: true,
      member: serializeMember(updated.rows[0]),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/bulk-status", async (req, res, next) => {
  try {
    const parsed = bulkStatusSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "اختر أعضاء وحالة صالحة للتحديث الجماعي.",
      });
      return;
    }

    const result = await getPool().query(
      `UPDATE members
       SET status = $1, updated_at = NOW()
       WHERE id = ANY($2::uuid[])`,
      [parsed.data.status, parsed.data.ids],
    );

    res.json({ ok: true, updatedCount: result.rowCount ?? 0 });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/members/bulk-delete", async (req, res, next) => {
  try {
    const parsed = bulkIdsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "اختر أعضاء صالحين للحذف الجماعي.",
      });
      return;
    }

    const result = await getPool().query(
      `DELETE FROM members WHERE id = ANY($1::uuid[])`,
      [parsed.data.ids],
    );

    res.json({ ok: true, deletedCount: result.rowCount ?? 0 });
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/members/:id", async (req, res, next) => {
  try {
    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف العضو غير صالح." });
      return;
    }

    const deleted = await getPool().query(
      "DELETE FROM members WHERE id = $1 RETURNING id",
      [idCheck.data],
    );

    if (deleted.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العضو غير موجود." });
      return;
    }

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/settings", async (_req, res, next) => {
  try {
    const settings = await getCommunitySettings();
    res.json({ ok: true, settings });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/settings", async (req, res, next) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: parsed.error.issues[0]?.message ?? "بيانات الإعدادات غير صالحة.",
      });
      return;
    }

    const settings = await updateCommunitySettings(parsed.data);
    res.json({ ok: true, settings });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/governorates", async (_req, res, next) => {
  try {
    const governorates = await getGovernorateGroupsWithCounts();
    res.json({ ok: true, governorates });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/governorates", async (req, res, next) => {
  try {
    const parsed = updateGovernoratesSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "بيانات المحافظات غير صالحة.",
      });
      return;
    }

    const governorates = await updateGovernorateGroups(parsed.data.governorates);
    res.json({ ok: true, governorates });
  } catch (error) {
    next(error);
  }
});

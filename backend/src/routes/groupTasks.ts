import { Router } from "express";
import { logAdminAction } from "../db/audit.js";
import { getPool } from "../db/pool.js";
import { getGovernorateNameAr } from "../lib/governorates.js";
import {
  hasPermission,
  normalizeAdminRole,
} from "../lib/roles.js";
import {
  createTaskSchema,
  taskQuerySchema,
  updateTaskSchema,
  uuidParamSchema,
} from "../lib/validation.js";
import {
  getAuthAdmin,
  requireAnyPermission,
  requirePermission,
} from "../middleware/auth.js";

export const groupTasksRouter = Router();

interface TaskRow {
  id: string;
  item_kind: "task" | "target";
  title: string;
  description: string;
  governorate_code: string;
  assigned_to: string | null;
  assigned_to_name: string | null;
  assigned_to_email: string | null;
  assigned_govs: string[] | null;
  priority: "low" | "medium" | "high" | "urgent";
  status: "todo" | "in_progress" | "review" | "done";
  metric_type: "manual" | "members_total" | "members_approved";
  target_value: number;
  current_value: number;
  target_unit: string;
  completion_notes: string;
  due_date: string | null;
  created_by: string | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

type MemberCountsMap = Map<string, { total: number; approved: number }>;

async function loadGovernorateMemberCounts(): Promise<MemberCountsMap> {
  const res = await getPool().query<{
    governorate: string;
    total_count: string;
    approved_count: string;
  }>(`
    SELECT
      governorate,
      COUNT(*)::text AS total_count,
      COUNT(*) FILTER (WHERE status = 'approved')::text AS approved_count
    FROM members
    GROUP BY governorate
  `);

  const map: MemberCountsMap = new Map();
  for (const row of res.rows) {
    map.set(row.governorate, {
      total: Number(row.total_count ?? 0),
      approved: Number(row.approved_count ?? 0),
    });
  }
  return map;
}

function computeEffectiveCurrentValue(
  row: TaskRow,
  countsMap: MemberCountsMap,
): number {
  if (row.metric_type === "manual") {
    return row.current_value;
  }

  const pick = (entry: { total: number; approved: number }) =>
    row.metric_type === "members_approved" ? entry.approved : entry.total;

  if (row.governorate_code !== "all") {
    const entry = countsMap.get(row.governorate_code);
    return entry ? pick(entry) : 0;
  }

  let totalSum = 0;
  for (const entry of countsMap.values()) {
    totalSum += pick(entry);
  }
  return totalSum;
}

function serializeTask(row: TaskRow, countsMap: MemberCountsMap) {
  const effectiveCurrent = computeEffectiveCurrentValue(row, countsMap);
  const progressPct =
    row.target_value > 0
      ? Math.min(100, Math.round((effectiveCurrent / row.target_value) * 100))
      : 0;

  return {
    id: row.id,
    itemKind: row.item_kind,
    title: row.title,
    description: row.description,
    governorateCode: row.governorate_code,
    governorateName:
      row.governorate_code === "all"
        ? "المجتمع العام"
        : getGovernorateNameAr(row.governorate_code),
    assignedTo: row.assigned_to,
    assignedToName: row.assigned_to_name ?? "",
    assignedToEmail: row.assigned_to_email ?? "",
    priority: row.priority,
    status: row.status,
    metricType: row.metric_type,
    targetValue: row.target_value,
    currentValue: effectiveCurrent,
    rawCurrentValue: row.current_value,
    targetUnit: row.target_unit,
    progressPct,
    completionNotes: row.completion_notes,
    dueDate: row.due_date,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const TASK_SELECT_JOIN = `
  SELECT
    t.id,
    t.item_kind,
    t.title,
    t.description,
    t.governorate_code,
    t.assigned_to,
    a.name AS assigned_to_name,
    a.email AS assigned_to_email,
    a.managed_governorates AS assigned_govs,
    t.priority,
    t.status,
    t.metric_type,
    t.target_value,
    t.current_value,
    t.target_unit,
    t.completion_notes,
    t.due_date,
    t.created_by,
    t.created_by_name,
    t.created_at,
    t.updated_at
  FROM group_tasks t
  LEFT JOIN admins a ON a.id = t.assigned_to
`;

groupTasksRouter.get(
  "/",
  requireAnyPermission(
    ["tasks.view", "tasks.manage"],
    "ليس لديك صلاحية عرض المهام والأهداف.",
  ),
  async (req, res, next) => {
    try {
      const authAdmin = getAuthAdmin(res)!;

      const parsed = taskQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          message: "معاملات فلترة المهام والأهداف غير صالحة.",
        });
        return;
      }

      const canManageTasks = hasPermission(authAdmin, "tasks.manage");
      const { assignedTo, governorate, itemKind, status, priority, search } =
        parsed.data;
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (!canManageTasks) {
        params.push(authAdmin.sub);
        conditions.push(
          `(t.assigned_to = $${params.length} OR t.assigned_to IS NULL)`,
        );
      } else if (assignedTo !== "all") {
        if (assignedTo === "unassigned") {
          conditions.push("t.assigned_to IS NULL");
        } else {
          const uuidCheck = uuidParamSchema.safeParse(assignedTo);
          if (!uuidCheck.success) {
            res.status(400).json({ ok: false, message: "معرّف المشرف غير صالح." });
            return;
          }
          params.push(uuidCheck.data);
          conditions.push(`t.assigned_to = $${params.length}`);
        }
      }

      if (governorate !== "all") {
        params.push(governorate);
        conditions.push(`t.governorate_code = $${params.length}`);
      }

      if (itemKind !== "all") {
        params.push(itemKind);
        conditions.push(`t.item_kind = $${params.length}`);
      }

      if (status !== "all") {
        params.push(status);
        conditions.push(`t.status = $${params.length}`);
      }

      if (priority !== "all") {
        params.push(priority);
        conditions.push(`t.priority = $${params.length}`);
      }

      if (search) {
        params.push(`%${search}%`);
        const idx = params.length;
        conditions.push(
          `(t.title ILIKE $${idx} OR t.description ILIKE $${idx} OR t.completion_notes ILIKE $${idx})`,
        );
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const pool = getPool();

      const tasksPromise = pool.query<TaskRow>(
        `${TASK_SELECT_JOIN}
         ${whereClause}
         ORDER BY
           CASE WHEN t.status = 'done' THEN 1 ELSE 0 END ASC,
           CASE t.priority
             WHEN 'urgent' THEN 0
             WHEN 'high' THEN 1
             WHEN 'medium' THEN 2
             ELSE 3
           END ASC,
           t.due_date ASC NULLS LAST,
           t.created_at DESC
         LIMIT 300`,
        params,
      );

      const assigneesPromise = canManageTasks
        ? pool.query<{
            id: string;
            name: string;
            email: string;
            role: string;
          }>(
            `SELECT id, name, email, role
             FROM admins
             WHERE is_active = TRUE
             ORDER BY CASE WHEN role IN ('community_admin', 'group_admin') THEN 0 ELSE 1 END ASC, name ASC`,
          )
        : Promise.resolve(null);

      const [tasksRes, assigneesRes] = await Promise.all([
        tasksPromise,
        assigneesPromise,
      ]);

      const needsMemberCounts = tasksRes.rows.some(
        (row) => row.metric_type !== "manual",
      );
      const countsMap: MemberCountsMap = needsMemberCounts
        ? await loadGovernorateMemberCounts()
        : new Map();

      res.json({
        ok: true,
        tasks: tasksRes.rows.map((row) => serializeTask(row, countsMap)),
        ...(assigneesRes
          ? {
              assignees: assigneesRes.rows.map((a) => ({
                id: a.id,
                name: a.name,
                email: a.email,
                role: normalizeAdminRole(a.role),
                managedGovernorates: [],
              })),
            }
          : {}),
      });
    } catch (error) {
      next(error);
    }
  },
);

groupTasksRouter.post(
  "/",
  requirePermission(
    "tasks.manage",
    "ليس لديك صلاحية إضافة مهام أو أهداف في الـ Community.",
  ),
  async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res)!;
    const parsed = createTaskSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: parsed.error.issues[0]?.message ?? "بيانات المهمة غير صالحة.",
      });
      return;
    }

    const data = parsed.data;
    const pool = getPool();
    let assigneeName = "";

    if (data.assignedTo) {
      const checkAdmin = await pool.query<{ id: string; name: string }>(
        "SELECT id, name FROM admins WHERE id = $1 LIMIT 1",
        [data.assignedTo],
      );
      if (checkAdmin.rowCount === 0) {
        res.status(400).json({
          ok: false,
          message: "المشرف المحدد غير موجود.",
        });
        return;
      }
      assigneeName = checkAdmin.rows[0].name;
    }

    const effectiveMetricType =
      data.itemKind === "task" ? "manual" : data.metricType;
    const effectiveUnit =
      data.targetUnit ||
      (data.itemKind === "target" && effectiveMetricType !== "manual"
        ? "عضو"
        : "");

    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO group_tasks (
         item_kind,
         title,
         description,
         governorate_code,
         assigned_to,
         priority,
         status,
         metric_type,
         target_value,
         current_value,
         target_unit,
         due_date,
         created_by,
         created_by_name
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING id`,
      [
        data.itemKind,
        data.title,
        data.description,
        data.governorateCode,
        data.assignedTo,
        data.priority,
        data.status,
        effectiveMetricType,
        data.targetValue,
        data.currentValue,
        effectiveUnit,
        data.dueDate,
        authAdmin.sub,
        authAdmin.name,
      ],
    );

    const [rowRes, countsMap] = await Promise.all([
      pool.query<TaskRow>(`${TASK_SELECT_JOIN} WHERE t.id = $1 LIMIT 1`, [
        inserted.rows[0].id,
      ]),
      loadGovernorateMemberCounts(),
    ]);

    const serialized = serializeTask(rowRes.rows[0], countsMap);
    const kindLabel = data.itemKind === "target" ? "تارجت" : "مهمة";
    const targetDesc = assigneeName ? ` للمشرف ${assigneeName}` : "";

    void logAdminAction({
      actor: authAdmin,
      action: "task.created",
      entityType: "task",
      entityId: serialized.id,
      governorateCode:
        serialized.governorateCode === "all" ? "" : serialized.governorateCode,
      summary: `أضاف ${kindLabel} جديد${targetDesc}: "${serialized.title}"`,
    });

    res.status(201).json({ ok: true, task: serialized });
  } catch (error) {
    next(error);
  }
});

groupTasksRouter.patch(
  "/:id",
  requireAnyPermission(
    ["tasks.view", "tasks.manage"],
    "ليس لديك صلاحية لتحديث المهام والأهداف.",
  ),
  async (req, res, next) => {
    try {
      const authAdmin = getAuthAdmin(res)!;

      const idCheck = uuidParamSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        res.status(400).json({ ok: false, message: "معرّف المهمة غير صالح." });
        return;
      }

      const bodyCheck = updateTaskSchema.safeParse(req.body ?? {});
      if (!bodyCheck.success) {
        res.status(400).json({
          ok: false,
          message:
            bodyCheck.error.issues[0]?.message ?? "بيانات التحديث غير صالحة.",
        });
        return;
      }

      const pool = getPool();
      const existingRes = await pool.query<TaskRow>(
        `${TASK_SELECT_JOIN} WHERE t.id = $1 LIMIT 1`,
        [idCheck.data],
      );

      if (existingRes.rowCount === 0) {
        res
          .status(404)
          .json({ ok: false, message: "المهمة أو التارجت غير موجود." });
        return;
      }

      const existing = existingRes.rows[0];
      const canManageTasks = hasPermission(authAdmin, "tasks.manage");

      if (!canManageTasks) {
        const ownsTask =
          existing.assigned_to === authAdmin.sub ||
          existing.assigned_to === null;
        if (!ownsTask) {
          res.status(403).json({
            ok: false,
            message: "ليس لديك صلاحية لتحديث هذه المهمة المسندة لمشرف آخر.",
          });
          return;
        }

        const d = bodyCheck.data;
        const attemptsRestrictedEdit =
          d.itemKind !== undefined ||
          d.title !== undefined ||
          d.description !== undefined ||
          d.governorateCode !== undefined ||
          d.assignedTo !== undefined ||
          d.priority !== undefined ||
          d.metricType !== undefined ||
          d.targetValue !== undefined ||
          d.targetUnit !== undefined ||
          d.dueDate !== undefined;

        if (attemptsRestrictedEdit) {
          res.status(403).json({
            ok: false,
            message:
              "صلاحيتك تسمح بتحديث حالة التنفيذ، التقدم اليدوي للتارجت، وملاحظات الإنجاز فقط.",
          });
          return;
        }

        if (d.currentValue !== undefined && existing.metric_type !== "manual") {
          res.status(400).json({
            ok: false,
            message: "هذا التارجت يُحسب تلقائياً من قاعدة بيانات الأعضاء.",
          });
          return;
        }
      }

      const updates: string[] = ["updated_at = NOW()"];
      const params: unknown[] = [];
      const d = bodyCheck.data;

      if (canManageTasks) {
        if (d.itemKind !== undefined) {
          params.push(d.itemKind);
          updates.push(`item_kind = $${params.length}`);
        }
        if (d.title !== undefined) {
          params.push(d.title);
          updates.push(`title = $${params.length}`);
        }
        if (d.description !== undefined) {
          params.push(d.description);
          updates.push(`description = $${params.length}`);
        }
        if (d.governorateCode !== undefined) {
          params.push(d.governorateCode);
          updates.push(`governorate_code = $${params.length}`);
        }
        if (d.assignedTo !== undefined) {
          params.push(d.assignedTo);
          updates.push(`assigned_to = $${params.length}`);
        }
        if (d.priority !== undefined) {
          params.push(d.priority);
          updates.push(`priority = $${params.length}`);
        }
        if (d.metricType !== undefined) {
          params.push(d.metricType);
          updates.push(`metric_type = $${params.length}`);
        }
        if (d.targetValue !== undefined) {
          params.push(d.targetValue);
          updates.push(`target_value = $${params.length}`);
        }
        if (d.targetUnit !== undefined) {
          params.push(d.targetUnit);
          updates.push(`target_unit = $${params.length}`);
        }
        if (d.dueDate !== undefined) {
          params.push(d.dueDate);
          updates.push(`due_date = $${params.length}`);
        }
      }

      if (d.status !== undefined) {
        params.push(d.status);
        updates.push(`status = $${params.length}`);
      }
      if (d.currentValue !== undefined) {
        params.push(d.currentValue);
        updates.push(`current_value = $${params.length}`);
      }
      if (d.completionNotes !== undefined) {
        params.push(d.completionNotes);
        updates.push(`completion_notes = $${params.length}`);
      }

      params.push(idCheck.data);
      await pool.query(
        `UPDATE group_tasks SET ${updates.join(", ")} WHERE id = $${params.length}`,
        params,
      );

      const [updatedRes, countsMap] = await Promise.all([
        pool.query<TaskRow>(`${TASK_SELECT_JOIN} WHERE t.id = $1 LIMIT 1`, [
          idCheck.data,
        ]),
        loadGovernorateMemberCounts(),
      ]);

      const task = serializeTask(updatedRes.rows[0], countsMap);
      void logAdminAction({
        actor: authAdmin,
        action: "task.updated",
        entityType: "task",
        entityId: task.id,
        governorateCode:
          task.governorateCode === "all" ? "" : task.governorateCode,
        summary: `حدّث ${task.itemKind === "target" ? "تارجت" : "مهمة"} "${task.title}" (الحالة: ${task.status})`,
      });

      res.json({ ok: true, task });
    } catch (error) {
      next(error);
    }
  },
);

groupTasksRouter.delete(
  "/:id",
  requirePermission(
    "tasks.manage",
    "ليس لديك صلاحية حذف المهام والأهداف.",
  ),
  async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res)!;
    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف المهمة غير صالح." });
      return;
    }

    const deleted = await getPool().query<{
      title: string;
      governorate_code: string;
      item_kind: string;
    }>(
      "DELETE FROM group_tasks WHERE id = $1 RETURNING title, governorate_code, item_kind",
      [idCheck.data],
    );

    if (deleted.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العنصر غير موجود." });
      return;
    }

    const row = deleted.rows[0];
    void logAdminAction({
      actor: authAdmin,
      action: "task.deleted",
      entityType: "task",
      entityId: idCheck.data,
      governorateCode: row.governorate_code === "all" ? "" : row.governorate_code,
      summary: `حذف ${row.item_kind === "target" ? "تارجت" : "مهمة"} "${row.title}"`,
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

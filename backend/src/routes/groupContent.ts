import { Router } from "express";
import { logAdminAction } from "../db/audit.js";
import { getPool } from "../db/pool.js";
import { getGovernorateNameAr } from "../lib/governorates.js";
import { canAccessGovernorate, isSuperAdmin } from "../lib/roles.js";
import {
  contentQuerySchema,
  createContentSchema,
  updateContentSchema,
  uuidParamSchema,
} from "../lib/validation.js";
import { getAuthAdmin } from "../middleware/auth.js";

export const groupContentRouter = Router();

interface ContentRow {
  id: string;
  governorate_code: string;
  item_type: "post" | "resource" | "task";
  title: string;
  body: string;
  resource_url: string;
  category: string;
  status: "draft" | "scheduled" | "published" | "todo" | "in_progress" | "done";
  scheduled_for: string | null;
  is_pinned: boolean;
  created_by: string | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

const CONTENT_SELECT_COLUMNS =
  "id, governorate_code, item_type, title, body, resource_url, category, status, scheduled_for, is_pinned, created_by, created_by_name, created_at, updated_at";

function serializeContentItem(row: ContentRow) {
  return {
    id: row.id,
    governorateCode: row.governorate_code,
    governorateName:
      row.governorate_code === "all"
        ? "عام لكل المحافظات"
        : getGovernorateNameAr(row.governorate_code),
    itemType: row.item_type,
    title: row.title,
    body: row.body,
    resourceUrl: row.resource_url,
    category: row.category,
    status: row.status,
    scheduledFor: row.scheduled_for,
    isPinned: row.is_pinned,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

groupContentRouter.get("/", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = contentQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: "معاملات فلترة المحتوى غير صالحة.",
      });
      return;
    }

    const { governorate, itemType, status, search } = parsed.data;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!isSuperAdmin(authAdmin)) {
      if (governorate !== "all" && !canAccessGovernorate(authAdmin, governorate)) {
        res.status(403).json({
          ok: false,
          message: "ليس لديك صلاحية للوصول لمحتوى هذه المحافظة.",
        });
        return;
      }

      if (governorate === "all") {
        // Show group admin's assigned governorates + shared public templates/guides marked 'all'
        params.push(["all", ...authAdmin.managedGovernorates]);
        conditions.push(`governorate_code = ANY($${params.length}::text[])`);
      } else {
        params.push(governorate);
        conditions.push(`governorate_code = $${params.length}`);
      }
    } else if (governorate !== "all") {
      params.push(governorate);
      conditions.push(`governorate_code = $${params.length}`);
    }

    if (itemType !== "all") {
      params.push(itemType);
      conditions.push(`item_type = $${params.length}`);
    }

    if (status !== "all") {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(`(title ILIKE $${idx} OR body ILIKE $${idx})`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await getPool().query<ContentRow>(
      `SELECT ${CONTENT_SELECT_COLUMNS}
       FROM group_content_items
       ${whereClause}
       ORDER BY is_pinned DESC, scheduled_for ASC NULLS LAST, created_at DESC
       LIMIT 300`,
      params,
    );

    res.json({
      ok: true,
      items: result.rows.map(serializeContentItem),
    });
  } catch (error) {
    next(error);
  }
});

groupContentRouter.post("/", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = createContentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message: parsed.error.issues[0]?.message ?? "بيانات المحتوى غير صالحة.",
      });
      return;
    }

    const data = parsed.data;
    if (
      !isSuperAdmin(authAdmin) &&
      (data.governorateCode === "all" ||
        !canAccessGovernorate(authAdmin, data.governorateCode))
    ) {
      res.status(403).json({
        ok: false,
        message: "لا يمكنك إضافة محتوى إلا لمحافظاتك المخصصة فقط.",
      });
      return;
    }

    const inserted = await getPool().query<ContentRow>(
      `INSERT INTO group_content_items (
         governorate_code,
         item_type,
         title,
         body,
         resource_url,
         category,
         status,
         scheduled_for,
         is_pinned,
         created_by,
         created_by_name
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING ${CONTENT_SELECT_COLUMNS}`,
      [
        data.governorateCode,
        data.itemType,
        data.title,
        data.body,
        data.resourceUrl,
        data.category,
        data.status,
        data.scheduledFor,
        data.isPinned,
        authAdmin.sub,
        authAdmin.name,
      ],
    );

    const item = serializeContentItem(inserted.rows[0]);
    void logAdminAction({
      actor: authAdmin,
      action: "content.created",
      entityType: "content",
      entityId: item.id,
      governorateCode:
        item.governorateCode === "all" ? "" : item.governorateCode,
      summary: `أضاف ${item.itemType === "post" ? "منشوراً" : item.itemType === "resource" ? "مصدراً" : "مهمة"}: ${item.title} (${item.governorateName})`,
    });

    res.status(201).json({ ok: true, item });
  } catch (error) {
    next(error);
  }
});

groupContentRouter.patch("/:id", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف المحتوى غير صالح." });
      return;
    }

    const bodyCheck = updateContentSchema.safeParse(req.body ?? {});
    if (!bodyCheck.success) {
      res.status(400).json({
        ok: false,
        message:
          bodyCheck.error.issues[0]?.message ?? "بيانات التحديث غير صالحة.",
      });
      return;
    }

    const pool = getPool();
    const existingRes = await pool.query<{
      governorate_code: string;
      title: string;
    }>(
      "SELECT governorate_code, title FROM group_content_items WHERE id = $1 LIMIT 1",
      [idCheck.data],
    );

    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العنصر غير موجود." });
      return;
    }

    const currentGov = existingRes.rows[0].governorate_code;
    if (!isSuperAdmin(authAdmin)) {
      if (currentGov === "all" || !canAccessGovernorate(authAdmin, currentGov)) {
        res.status(403).json({
          ok: false,
          message: "ليس لديك صلاحية لتعديل هذا المحتوى.",
        });
        return;
      }
      if (
        bodyCheck.data.governorateCode !== undefined &&
        (bodyCheck.data.governorateCode === "all" ||
          !canAccessGovernorate(authAdmin, bodyCheck.data.governorateCode))
      ) {
        res.status(403).json({
          ok: false,
          message: "لا يمكنك نقل المحتوى لمحافظة خارج نطاق إدارتك.",
        });
        return;
      }
    }

    const updates: string[] = ["updated_at = NOW()"];
    const params: unknown[] = [];

    if (bodyCheck.data.governorateCode !== undefined) {
      params.push(bodyCheck.data.governorateCode);
      updates.push(`governorate_code = $${params.length}`);
    }
    if (bodyCheck.data.itemType !== undefined) {
      params.push(bodyCheck.data.itemType);
      updates.push(`item_type = $${params.length}`);
    }
    if (bodyCheck.data.title !== undefined) {
      params.push(bodyCheck.data.title);
      updates.push(`title = $${params.length}`);
    }
    if (bodyCheck.data.body !== undefined) {
      params.push(bodyCheck.data.body);
      updates.push(`body = $${params.length}`);
    }
    if (bodyCheck.data.resourceUrl !== undefined) {
      params.push(bodyCheck.data.resourceUrl);
      updates.push(`resource_url = $${params.length}`);
    }
    if (bodyCheck.data.category !== undefined) {
      params.push(bodyCheck.data.category);
      updates.push(`category = $${params.length}`);
    }
    if (bodyCheck.data.status !== undefined) {
      params.push(bodyCheck.data.status);
      updates.push(`status = $${params.length}`);
    }
    if (bodyCheck.data.scheduledFor !== undefined) {
      params.push(bodyCheck.data.scheduledFor);
      updates.push(`scheduled_for = $${params.length}`);
    }
    if (bodyCheck.data.isPinned !== undefined) {
      params.push(bodyCheck.data.isPinned);
      updates.push(`is_pinned = $${params.length}`);
    }

    params.push(idCheck.data);
    const updated = await pool.query<ContentRow>(
      `UPDATE group_content_items
       SET ${updates.join(", ")}
       WHERE id = $${params.length}
       RETURNING ${CONTENT_SELECT_COLUMNS}`,
      params,
    );

    const item = serializeContentItem(updated.rows[0]);
    void logAdminAction({
      actor: authAdmin,
      action: "content.updated",
      entityType: "content",
      entityId: item.id,
      governorateCode:
        item.governorateCode === "all" ? "" : item.governorateCode,
      summary: `حدّث المحتوى "${item.title}" (${item.status})`,
    });

    res.json({ ok: true, item });
  } catch (error) {
    next(error);
  }
});

groupContentRouter.delete("/:id", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res);
    if (!authAdmin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف المحتوى غير صالح." });
      return;
    }

    const pool = getPool();
    const existingRes = await pool.query<{
      governorate_code: string;
      title: string;
    }>(
      "SELECT governorate_code, title FROM group_content_items WHERE id = $1 LIMIT 1",
      [idCheck.data],
    );

    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "العنصر غير موجود." });
      return;
    }

    const current = existingRes.rows[0];
    if (
      !isSuperAdmin(authAdmin) &&
      (current.governorate_code === "all" ||
        !canAccessGovernorate(authAdmin, current.governorate_code))
    ) {
      res.status(403).json({
        ok: false,
        message: "ليس لديك صلاحية لحذف هذا المحتوى.",
      });
      return;
    }

    await pool.query("DELETE FROM group_content_items WHERE id = $1", [
      idCheck.data,
    ]);

    void logAdminAction({
      actor: authAdmin,
      action: "content.deleted",
      entityType: "content",
      entityId: idCheck.data,
      governorateCode:
        current.governorate_code === "all" ? "" : current.governorate_code,
      summary: `حذف عنصر المحتوى "${current.title}"`,
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

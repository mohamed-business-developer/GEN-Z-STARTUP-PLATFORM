import bcrypt from "bcryptjs";
import { Router } from "express";
import { logAdminAction } from "../db/audit.js";
import { getPool } from "../db/pool.js";
import { invalidateCachePrefix } from "../lib/cache.js";
import {
  normalizeAdminPermissions,
  normalizeAdminRole,
} from "../lib/roles.js";
import {
  createAdminSchema,
  updateAdminSchema,
  uuidParamSchema,
} from "../lib/validation.js";
import {
  getAuthAdmin,
  invalidateAdminAuthCache,
  requireSuperAdmin,
} from "../middleware/auth.js";

export const adminAccountsRouter = Router();

adminAccountsRouter.use(requireSuperAdmin);

interface AdminRow {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[] | null;
  managed_governorates: string[] | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  actions_count?: string;
}

function serializeAdminAccount(row: AdminRow) {
  const role = normalizeAdminRole(row.role);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role,
    permissions: normalizeAdminPermissions(row.permissions, role),
    managedGovernorates: [],
    isActive: row.is_active,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    actionsCount: Number(row.actions_count ?? 0),
  };
}

adminAccountsRouter.get("/", async (_req, res, next) => {
  try {
    const result = await getPool().query<AdminRow>(
      `SELECT
         a.id,
         a.name,
         a.email,
         a.role,
         a.permissions,
         a.managed_governorates,
         a.is_active,
         a.last_login_at,
         a.created_at,
         COUNT(l.id)::text AS actions_count
       FROM admins a
       LEFT JOIN admin_audit_logs l ON l.actor_id = a.id
       GROUP BY a.id, a.name, a.email, a.role, a.permissions, a.managed_governorates, a.is_active, a.last_login_at, a.created_at
       ORDER BY
         CASE WHEN a.role = 'super_admin' THEN 0 ELSE 1 END ASC,
         a.created_at ASC`,
    );

    res.json({
      ok: true,
      admins: result.rows.map(serializeAdminAccount),
    });
  } catch (error) {
    next(error);
  }
});

adminAccountsRouter.post("/", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res)!;
    const parsed = createAdminSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "بيانات حساب المشرف غير صالحة.",
      });
      return;
    }

    const data = parsed.data;
    const permissions = normalizeAdminPermissions(data.permissions, data.role);
    const passwordHash = await bcrypt.hash(data.password, 12);

    try {
      const inserted = await getPool().query<AdminRow>(
        `INSERT INTO admins (name, email, password_hash, role, permissions, managed_governorates, is_active)
         VALUES ($1, $2, $3, $4, $5::text[], '{}'::text[], $6)
         RETURNING id, name, email, role, permissions, managed_governorates, is_active, last_login_at, created_at`,
        [
          data.name,
          data.email,
          passwordHash,
          data.role,
          permissions,
          data.isActive,
        ],
      );

      const created = serializeAdminAccount(inserted.rows[0]);
      invalidateCachePrefix("admin:summary:");
      void logAdminAction({
        actor: authAdmin,
        action: "admin.created",
        entityType: "admin",
        entityId: created.id,
        summary: `أضاف مشرفاً جديداً: ${created.name} (${created.role === "super_admin" ? "Super Admin" : "مشرف Community"})`,
      });

      res.status(201).json({
        ok: true,
        admin: created,
      });
    } catch (dbErr: unknown) {
      const pgCode =
        typeof dbErr === "object" && dbErr && "code" in dbErr
          ? String((dbErr as { code?: unknown }).code)
          : "";
      if (pgCode === "23505") {
        res.status(409).json({
          ok: false,
          message: "هذا البريد الإلكتروني مستخدم لحساب إدارة آخر بالفعل.",
        });
        return;
      }
      throw dbErr;
    }
  } catch (error) {
    next(error);
  }
});

adminAccountsRouter.patch("/:id", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res)!;
    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف الحساب غير صالح." });
      return;
    }

    const bodyCheck = updateAdminSchema.safeParse(req.body ?? {});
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
      id: string;
      name: string;
      role: string;
      is_active: boolean;
    }>(
      "SELECT id, name, role, is_active FROM admins WHERE id = $1 LIMIT 1",
      [idCheck.data],
    );

    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "حساب الإدارة غير موجود." });
      return;
    }

    const target = existingRes.rows[0];
    const targetIsSuper = normalizeAdminRole(target.role) === "super_admin";
    const nextRole =
      bodyCheck.data.role ?? (targetIsSuper ? "super_admin" : "community_admin");
    const nextActive = bodyCheck.data.isActive ?? target.is_active;

    if (target.id === authAdmin.sub && (!nextActive || nextRole !== "super_admin")) {
      res.status(400).json({
        ok: false,
        message: "لا يمكنك إيقاف حسابك الحالي أو تخفيض صلاحيتك بنفسك.",
      });
      return;
    }

    if (targetIsSuper && (!nextActive || nextRole !== "super_admin")) {
      const superCountRes = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM admins WHERE role = 'super_admin' AND is_active = TRUE",
      );
      if (Number(superCountRes.rows[0]?.count ?? 0) <= 1) {
        res.status(400).json({
          ok: false,
          message: "يجب أن يظل هناك حساب Super Admin نشط واحد على الأقل.",
        });
        return;
      }
    }

    const updates: string[] = [];
    const params: unknown[] = [];

    if (bodyCheck.data.name !== undefined) {
      params.push(bodyCheck.data.name);
      updates.push(`name = $${params.length}`);
    }
    if (bodyCheck.data.email !== undefined) {
      params.push(bodyCheck.data.email);
      updates.push(`email = $${params.length}`);
    }
    if (bodyCheck.data.password) {
      const hash = await bcrypt.hash(bodyCheck.data.password, 12);
      params.push(hash);
      updates.push(`password_hash = $${params.length}`);
    }
    if (bodyCheck.data.role !== undefined) {
      params.push(bodyCheck.data.role);
      updates.push(`role = $${params.length}`);
      updates.push(`managed_governorates = '{}'::text[]`);
      if (bodyCheck.data.role === "super_admin") {
        params.push(normalizeAdminPermissions(undefined, "super_admin"));
        updates.push(`permissions = $${params.length}::text[]`);
      } else if (targetIsSuper && bodyCheck.data.permissions === undefined) {
        params.push(normalizeAdminPermissions(undefined, "community_admin"));
        updates.push(`permissions = $${params.length}::text[]`);
      }
    }
    if (
      bodyCheck.data.permissions !== undefined &&
      nextRole !== "super_admin"
    ) {
      params.push(
        normalizeAdminPermissions(bodyCheck.data.permissions, nextRole),
      );
      updates.push(`permissions = $${params.length}::text[]`);
    }
    if (bodyCheck.data.isActive !== undefined) {
      params.push(bodyCheck.data.isActive);
      updates.push(`is_active = $${params.length}`);
    }

    params.push(idCheck.data);
    try {
      const updated = await pool.query<AdminRow>(
        `UPDATE admins
         SET ${updates.join(", ")}
         WHERE id = $${params.length}
         RETURNING id, name, email, role, permissions, managed_governorates, is_active, last_login_at, created_at`,
        params,
      );

      invalidateAdminAuthCache(idCheck.data);
      invalidateCachePrefix("admin:summary:");
      const serialized = serializeAdminAccount(updated.rows[0]);
      void logAdminAction({
        actor: authAdmin,
        action: "admin.updated",
        entityType: "admin",
        entityId: serialized.id,
        summary: `حدّث صلاحيات/بيانات المشرف ${serialized.name} (${serialized.role})`,
      });

      res.json({ ok: true, admin: serialized });
    } catch (dbErr: unknown) {
      const pgCode =
        typeof dbErr === "object" && dbErr && "code" in dbErr
          ? String((dbErr as { code?: unknown }).code)
          : "";
      if (pgCode === "23505") {
        res.status(409).json({
          ok: false,
          message: "هذا البريد الإلكتروني مستخدم لحساب آخر بالفعل.",
        });
        return;
      }
      throw dbErr;
    }
  } catch (error) {
    next(error);
  }
});

adminAccountsRouter.delete("/:id", async (req, res, next) => {
  try {
    const authAdmin = getAuthAdmin(res)!;
    const idCheck = uuidParamSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ ok: false, message: "معرّف الحساب غير صالح." });
      return;
    }

    if (idCheck.data === authAdmin.sub) {
      res.status(400).json({
        ok: false,
        message: "لا يمكنك حذف حسابك الذي تسجل الدخول به حالياً.",
      });
      return;
    }

    const pool = getPool();
    const existingRes = await pool.query<{
      name: string;
      role: string;
      is_active: boolean;
    }>("SELECT name, role, is_active FROM admins WHERE id = $1 LIMIT 1", [
      idCheck.data,
    ]);

    if (existingRes.rowCount === 0) {
      res.status(404).json({ ok: false, message: "الحساب غير موجود." });
      return;
    }

    const target = existingRes.rows[0];
    if (normalizeAdminRole(target.role) === "super_admin" && target.is_active) {
      const superCountRes = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM admins WHERE role = 'super_admin' AND is_active = TRUE",
      );
      if (Number(superCountRes.rows[0]?.count ?? 0) <= 1) {
        res.status(400).json({
          ok: false,
          message: "لا يمكن حذف آخر حساب Super Admin في النظام.",
        });
        return;
      }
    }

    await pool.query("DELETE FROM admins WHERE id = $1", [idCheck.data]);
    invalidateAdminAuthCache(idCheck.data);
    invalidateCachePrefix("admin:summary:");

    void logAdminAction({
      actor: authAdmin,
      action: "admin.deleted",
      entityType: "admin",
      entityId: idCheck.data,
      summary: `حذف حساب المشرف ${target.name}`,
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

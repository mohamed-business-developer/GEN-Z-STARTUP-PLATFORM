import bcrypt from "bcryptjs";
import { Router } from "express";
import { getPool } from "../db/pool.js";
import {
  normalizeAdminPermissions,
  normalizeAdminRole,
} from "../lib/roles.js";
import { changePasswordSchema, loginSchema } from "../lib/validation.js";
import {
  getAuthAdmin,
  invalidateAdminAuthCache,
  requireAdmin,
  signAdminToken,
} from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rate-limit.js";

export const authRouter = Router();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keySelector: (req) => {
    const body = req.body as { email?: unknown } | undefined;
    return typeof body?.email === "string"
      ? body.email.trim().toLowerCase()
      : "";
  },
  message: "محاولات دخول كثيرة. انتظر 15 دقيقة وحاول مرة أخرى.",
});

authRouter.post("/login", loginRateLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "بيانات الدخول غير صحيحة.",
      });
      return;
    }

    const { email, password } = parsed.data;
    const pool = getPool();

    const result = await pool.query<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: string;
      permissions: string[] | null;
      is_active: boolean;
    }>(
      `SELECT id, name, email, password_hash, role, permissions, is_active
       FROM admins
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email],
    );

    const admin = result.rows[0];
    if (!admin) {
      res.status(401).json({
        ok: false,
        message: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
      });
      return;
    }

    const passwordValid = await bcrypt.compare(password, admin.password_hash);
    if (!passwordValid) {
      res.status(401).json({
        ok: false,
        message: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
      });
      return;
    }

    if (!admin.is_active) {
      res.status(403).json({
        ok: false,
        message: "هذا الحساب موقوف حالياً. تواصل مع السوبر أدمن.",
      });
      return;
    }

    const role = normalizeAdminRole(admin.role);
    const permissions = normalizeAdminPermissions(admin.permissions, role);
    const managedGovernorates: string[] = [];

    await pool.query("UPDATE admins SET last_login_at = NOW() WHERE id = $1", [
      admin.id,
    ]);
    invalidateAdminAuthCache(admin.id);

    const token = signAdminToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role,
      permissions,
      managedGovernorates,
    });

    res.json({
      ok: true,
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role,
        permissions,
        managedGovernorates,
      },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAdmin, (_req, res) => {
  const admin = getAuthAdmin(res);
  if (!admin) {
    res.status(401).json({ ok: false, message: "غير مصرح لك." });
    return;
  }
  res.json({
    ok: true,
    admin: {
      id: admin.sub,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      permissions: admin.permissions,
      managedGovernorates: [],
    },
  });
});

authRouter.post("/change-password", requireAdmin, async (req, res, next) => {
  try {
    const admin = getAuthAdmin(res);
    if (!admin) {
      res.status(401).json({ ok: false, message: "غير مصرح لك." });
      return;
    }

    const parsed = changePasswordSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "بيانات كلمة المرور غير صالحة.",
      });
      return;
    }

    const pool = getPool();
    const rowRes = await pool.query<{ password_hash: string }>(
      "SELECT password_hash FROM admins WHERE id = $1 LIMIT 1",
      [admin.sub],
    );

    const existing = rowRes.rows[0];
    if (!existing) {
      res.status(404).json({ ok: false, message: "حساب الإدارة غير موجود." });
      return;
    }

    const isCurrentValid = await bcrypt.compare(
      parsed.data.currentPassword,
      existing.password_hash,
    );
    if (!isCurrentValid) {
      res.status(400).json({
        ok: false,
        message: "كلمة المرور الحالية غير صحيحة.",
      });
      return;
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await pool.query("UPDATE admins SET password_hash = $1 WHERE id = $2", [
      newHash,
      admin.sub,
    ]);
    invalidateAdminAuthCache(admin.sub);

    res.json({
      ok: true,
      message: "تم تحديث كلمة مرور الإدارة بنجاح.",
    });
  } catch (error) {
    next(error);
  }
});

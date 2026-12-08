import bcrypt from "bcryptjs";
import { Router } from "express";
import { getPool } from "../db/pool.js";
import { loginSchema } from "../lib/validation.js";
import {
  getAuthAdmin,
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
    }>(
      `SELECT id, name, email, password_hash, role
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

    const token = signAdminToken({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    res.json({
      ok: true,
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAdmin, (req, res) => {
  const admin = getAuthAdmin(res);
  res.json({ ok: true, admin });
});

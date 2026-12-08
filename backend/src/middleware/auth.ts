import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";
import { getPool } from "../db/pool.js";

export interface AdminTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

export function getAuthAdmin(res: Response): AdminTokenPayload | null {
  const admin = res.locals.admin as AdminTokenPayload | undefined;
  return admin ?? null;
}

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({
      ok: false,
      message: "غير مصرح لك. يرجى تسجيل الدخول أولاً.",
    });
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      ok: false,
      message: "جلسة الدخول غير صالحة.",
    });
    return;
  }

  let decoded: Partial<AdminTokenPayload>;
  try {
    decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    }) as Partial<AdminTokenPayload>;
  } catch {
    res.status(401).json({
      ok: false,
      message: "انتهت صلاحية الجلسة. سجّل دخولك مرة أخرى.",
    });
    return;
  }

  if (
    typeof decoded.sub !== "string" ||
    !UUID_PATTERN.test(decoded.sub) ||
    typeof decoded.email !== "string"
  ) {
    res.status(401).json({
      ok: false,
      message: "جلسة الدخول غير صالحة.",
    });
    return;
  }

  try {
    const result = await getPool().query<{
      id: string;
      email: string;
      name: string;
      role: string;
    }>(
      `SELECT id, email, name, role
       FROM admins
       WHERE id = $1
       LIMIT 1`,
      [decoded.sub],
    );

    const admin = result.rows[0];
    if (!admin) {
      res.status(401).json({
        ok: false,
        message: "الحساب الإداري غير موجود أو تم إلغاء صلاحيته.",
      });
      return;
    }

    res.locals.admin = {
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}

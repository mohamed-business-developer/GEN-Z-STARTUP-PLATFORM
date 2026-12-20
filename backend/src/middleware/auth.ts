import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";
import { getPool } from "../db/pool.js";
import {
  type AdminRole,
  type CommunityPermission,
  hasAnyPermission,
  hasPermission,
  isSuperAdmin,
  normalizeAdminPermissions,
  normalizeAdminRole,
  type ScopedAdminIdentity,
} from "../lib/roles.js";

export interface AdminTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions?: CommunityPermission[];
  managedGovernorates?: string[];
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ADMIN_CACHE_TTL_MS = 15_000;
const adminLookupCache = new Map<
  string,
  { admin: ScopedAdminIdentity; expiresAt: number }
>();

export function invalidateAdminAuthCache(adminId?: string): void {
  if (adminId) {
    adminLookupCache.delete(adminId);
  } else {
    adminLookupCache.clear();
  }
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

export function getAuthAdmin(res: Response): ScopedAdminIdentity | null {
  const admin = res.locals.admin as ScopedAdminIdentity | undefined;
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
    const cached = adminLookupCache.get(decoded.sub);
    if (cached && cached.expiresAt > Date.now()) {
      res.locals.admin = cached.admin;
      next();
      return;
    }

    const result = await getPool().query<{
      id: string;
      email: string;
      name: string;
      role: string;
      permissions: string[] | null;
      is_active: boolean;
    }>(
      `SELECT id, email, name, role, permissions, is_active
       FROM admins
       WHERE id = $1
       LIMIT 1`,
      [decoded.sub],
    );

    const admin = result.rows[0];
    if (!admin) {
      adminLookupCache.delete(decoded.sub);
      res.status(401).json({
        ok: false,
        message: "الحساب الإداري غير موجود أو تم إلغاء صلاحيته.",
      });
      return;
    }

    if (!admin.is_active) {
      adminLookupCache.delete(decoded.sub);
      res.status(403).json({
        ok: false,
        message: "هذا الحساب موقوف حالياً. تواصل مع السوبر أدمن.",
      });
      return;
    }

    const role = normalizeAdminRole(admin.role);
    const verifiedAdmin: ScopedAdminIdentity = {
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role,
      permissions: normalizeAdminPermissions(admin.permissions, role),
      managedGovernorates: [],
    };

    if (adminLookupCache.size >= 50) {
      adminLookupCache.clear();
    }
    adminLookupCache.set(decoded.sub, {
      admin: verifiedAdmin,
      expiresAt: Date.now() + ADMIN_CACHE_TTL_MS,
    });

    res.locals.admin = verifiedAdmin;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireSuperAdmin(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  const admin = getAuthAdmin(res);
  if (!admin || !isSuperAdmin(admin)) {
    res.status(403).json({
      ok: false,
      message: "هذه الصلاحية مخصصة لحساب السوبر أدمن فقط.",
    });
    return;
  }
  next();
}

export function requirePermission(
  permission: CommunityPermission,
  customMessage = "ليس لديك صلاحية تنفيذ هذا الإجراء داخل الـ Community.",
) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const admin = getAuthAdmin(res);
    if (!hasPermission(admin, permission)) {
      res.status(403).json({
        ok: false,
        message: customMessage,
      });
      return;
    }
    next();
  };
}

export function requireAnyPermission(
  permissions: readonly CommunityPermission[],
  customMessage = "ليس لديك صلاحية الوصول إلى هذا القسم في الـ Community.",
) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const admin = getAuthAdmin(res);
    if (!hasAnyPermission(admin, permissions)) {
      res.status(403).json({
        ok: false,
        message: customMessage,
      });
      return;
    }
    next();
  };
}

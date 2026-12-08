import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";

export interface AdminTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function getAuthAdmin(res: Response): AdminTokenPayload | null {
  const admin = res.locals.admin as AdminTokenPayload | undefined;
  return admin ?? null;
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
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

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AdminTokenPayload;
    res.locals.admin = {
      sub: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    };
    next();
  } catch {
    res.status(401).json({
      ok: false,
      message: "انتهت صلاحية الجلسة. سجّل دخولك مرة أخرى.",
    });
  }
}

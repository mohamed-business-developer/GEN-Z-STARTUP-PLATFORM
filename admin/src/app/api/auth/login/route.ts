import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { verifySameOrigin } from "@/lib/auth";
import {
  ADMIN_SESSION_COOKIE,
  type AdminUser,
  callBackend,
} from "@/lib/backend";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) {
    return originError;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, message: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  try {
    const backendRes = await callBackend("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = (await backendRes.json()) as {
      ok?: boolean;
      message?: string;
      token?: string;
      admin?: AdminUser;
    };

    if (!backendRes.ok || !data.ok || !data.token) {
      return Response.json(
        {
          ok: false,
          message: data.message ?? "تعذر تسجيل الدخول.",
        },
        { status: backendRes.status || 401 },
      );
    }

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_SESSION_COOKIE, data.token, {
      httpOnly: true,
      sameSite: "strict",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return Response.json({ ok: true, admin: data.admin });
  } catch {
    return Response.json(
      {
        ok: false,
        message: "تعذر الاتصال بسيرفر الـ Backend. تأكد من تشغيله.",
      },
      { status: 502 },
    );
  }
}

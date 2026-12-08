import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  type AdminUser,
  callBackend,
} from "@/lib/backend";

export async function getAdminToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? null;
}

export async function getAuthenticatedAdmin(): Promise<AdminUser | null> {
  const token = await getAdminToken();
  if (!token) {
    return null;
  }

  try {
    const response = await callBackend("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      ok?: boolean;
      admin?: AdminUser & { sub?: string };
    };

    if (!data.ok || !data.admin) {
      return null;
    }

    return {
      id: data.admin.id ?? data.admin.sub ?? "",
      name: data.admin.name,
      email: data.admin.email,
      role: data.admin.role,
    };
  } catch {
    return null;
  }
}

/** Proxies an authenticated request from an admin Route Handler to the Express backend. */
export async function proxyAdminRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getAdminToken();
  if (!token) {
    return Response.json(
      { ok: false, message: "يرجى تسجيل الدخول أولاً." },
      { status: 401 },
    );
  }

  try {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const backendRes = await callBackend(path, { ...init, headers });
    const text = await backendRes.text();

    let payload: unknown;
    try {
      payload = text ? JSON.parse(text) : { ok: backendRes.ok };
    } catch {
      payload = { ok: false, message: "استجابة غير صالحة من السيرفر." };
    }

    return Response.json(payload, { status: backendRes.status });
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

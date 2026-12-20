import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  type AdminBootstrapResponse,
  type AdminUser,
  callBackend,
  normalizeClientAdminRole,
  normalizeClientPermissions,
} from "@/lib/backend";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Rejects cross-site mutating requests using Origin, Referer, and Sec-Fetch-Site headers. */
export function verifySameOrigin(request: Request): Response | null {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return Response.json(
      { ok: false, message: "طلب غير مصرح به من مصدر خارجي." },
      { status: 403 },
    );
  }

  const expectedHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase();

  if (!expectedHost) {
    return null;
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== expectedHost) {
        return Response.json(
          { ok: false, message: "طلب غير مصرح به من مصدر خارجي." },
          { status: 403 },
        );
      }
    } catch {
      return Response.json(
        { ok: false, message: "مصدر الطلب غير صالح." },
        { status: 403 },
      );
    }
    return null;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (refererHost !== expectedHost) {
        return Response.json(
          { ok: false, message: "طلب غير مصرح به من مصدر خارجي." },
          { status: 403 },
        );
      }
    } catch {
      return Response.json(
        { ok: false, message: "مرجع الطلب غير صالح." },
        { status: 403 },
      );
    }
  }

  return null;
}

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

    const role = normalizeClientAdminRole(data.admin.role);
    return {
      id: data.admin.id ?? data.admin.sub ?? "",
      name: data.admin.name,
      email: data.admin.email,
      role,
      permissions: normalizeClientPermissions(data.admin.permissions, role),
      managedGovernorates: [],
    };
  } catch {
    return null;
  }
}

export type BootstrapResult =
  | { status: "ok"; data: AdminBootstrapResponse }
  | { status: "unauthorized" }
  | { status: "error"; admin: AdminUser | null };

export async function getAdminBootstrapData(
  query: URLSearchParams,
): Promise<BootstrapResult> {
  const token = await getAdminToken();
  if (!token) {
    return { status: "unauthorized" };
  }

  try {
    const qs = query.toString();
    const path = qs ? `/api/admin/bootstrap?${qs}` : "/api/admin/bootstrap";
    const response = await callBackend(path, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401 || response.status === 403) {
      return { status: "unauthorized" };
    }

    if (!response.ok) {
      const fallbackAdmin = await getAuthenticatedAdmin();
      return fallbackAdmin
        ? { status: "error", admin: fallbackAdmin }
        : { status: "unauthorized" };
    }

    const data = (await response.json()) as Partial<AdminBootstrapResponse>;
    if (!data.ok || !data.admin || data.membersData === undefined) {
      return { status: "error", admin: await getAuthenticatedAdmin() };
    }

    const role = normalizeClientAdminRole(data.admin.role);
    const normalizedAdmin: AdminUser = {
      ...data.admin,
      role,
      permissions: normalizeClientPermissions(data.admin.permissions, role),
      managedGovernorates: [],
    };

    return {
      status: "ok",
      data: {
        ok: true,
        admin: normalizedAdmin,
        membersData: data.membersData,
        settings: data.settings!,
        governorates: data.governorates ?? [],
      },
    };
  } catch {
    const fallbackAdmin = await getAuthenticatedAdmin();
    return { status: "error", admin: fallbackAdmin };
  }
}

/** Proxies an authenticated request from an admin Route Handler to the Express backend. */
export async function proxyAdminRequest(
  path: string,
  init: RequestInit = {},
  request?: Request,
): Promise<Response> {
  if (request) {
    const originError = verifySameOrigin(request);
    if (originError) {
      return originError;
    }
  }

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

/** Parses an incoming JSON body safely and proxies it to an admin Express endpoint. */
export async function proxyAdminJsonBody(
  path: string,
  method: "POST" | "PATCH" | "PUT",
  request: Request,
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, message: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  return proxyAdminRequest(
    path,
    {
      method,
      body: JSON.stringify(body),
    },
    request,
  );
}

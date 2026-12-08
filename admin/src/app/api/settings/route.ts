import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function GET() {
  return proxyAdminRequest("/api/admin/settings", { method: "GET" });
}

export async function PUT(request: NextRequest) {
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
    "/api/admin/settings",
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
    request,
  );
}

import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function GET() {
  return proxyAdminRequest("/api/admin/admins", { method: "GET" });
}

export async function POST(request: NextRequest) {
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
    "/api/admin/admins",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    request,
  );
}

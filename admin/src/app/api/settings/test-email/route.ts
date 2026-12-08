import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function POST(request: NextRequest) {
  let body: unknown = {};
  try {
    const raw = await request.text();
    if (raw.trim()) {
      body = JSON.parse(raw);
    }
  } catch {
    return Response.json(
      { ok: false, message: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  return proxyAdminRequest(
    "/api/admin/settings/test-email",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    request,
  );
}

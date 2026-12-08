import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/members/[id]/status">,
) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, message: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  return proxyAdminRequest(`/api/admin/members/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/members/[id]">,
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

  return proxyAdminRequest(`/api/admin/members/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext<"/api/members/[id]">,
) {
  const { id } = await context.params;
  return proxyAdminRequest(`/api/admin/members/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

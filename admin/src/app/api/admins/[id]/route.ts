import type { NextRequest } from "next/server";
import { isValidUuid, proxyAdminRequest } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/admins/[id]">,
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json(
      { ok: false, message: "معرّف الحساب غير صالح." },
      { status: 400 },
    );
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

  return proxyAdminRequest(
    `/api/admin/admins/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
    request,
  );
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<"/api/admins/[id]">,
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json(
      { ok: false, message: "معرّف الحساب غير صالح." },
      { status: 400 },
    );
  }

  return proxyAdminRequest(
    `/api/admin/admins/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    request,
  );
}

import type { NextRequest } from "next/server";
import { isValidUuid, proxyAdminJsonBody } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json(
      { ok: false, message: "معرّف العضو غير صالح." },
      { status: 400 },
    );
  }

  return proxyAdminJsonBody(
    `/api/admin/members/${encodeURIComponent(id)}/contact`,
    "POST",
    request,
  );
}

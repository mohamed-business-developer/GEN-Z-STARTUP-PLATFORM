import type { NextRequest } from "next/server";
import { isValidUuid, proxyAdminRequest } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return Response.json(
      { ok: false, message: "معرّف العضو غير صالح." },
      { status: 400 },
    );
  }

  return proxyAdminRequest(
    `/api/admin/members/${encodeURIComponent(id)}/activity`,
    { method: "GET" },
  );
}

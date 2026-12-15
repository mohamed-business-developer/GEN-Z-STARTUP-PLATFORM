import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.toString();
  const path = search
    ? `/api/admin/audit-logs?${search}`
    : "/api/admin/audit-logs";
  return proxyAdminRequest(path, { method: "GET" });
}

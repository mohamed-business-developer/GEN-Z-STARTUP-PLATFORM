import type { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.toString();
  const path = search
    ? `/api/admin/members/export?${search}`
    : "/api/admin/members/export";
  return proxyAdminRequest(path, { method: "GET" });
}

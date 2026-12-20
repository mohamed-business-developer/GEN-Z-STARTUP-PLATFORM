import type { NextRequest } from "next/server";
import { proxyAdminJsonBody } from "@/lib/auth";

export async function POST(request: NextRequest) {
  return proxyAdminJsonBody("/api/admin/members/bulk-follow-up", "POST", request);
}

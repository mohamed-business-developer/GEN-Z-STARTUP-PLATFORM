import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { verifySameOrigin } from "@/lib/auth";
import { ADMIN_SESSION_COOKIE } from "@/lib/backend";

export async function POST(request: NextRequest) {
  const originError = verifySameOrigin(request);
  if (originError) {
    return originError;
  }

  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  return Response.json({ ok: true });
}

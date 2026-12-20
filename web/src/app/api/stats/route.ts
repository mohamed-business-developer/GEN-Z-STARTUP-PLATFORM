import type { NextRequest } from "next/server";

function getBackendApiUrl(): string {
  return (
    process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
    "http://localhost:4000"
  );
}

export async function GET(request: NextRequest) {
  const fresh = request.nextUrl.searchParams.get("fresh") === "1";
  const upstreamUrl = fresh
    ? `${getBackendApiUrl()}/api/public/stats?fresh=1`
    : `${getBackendApiUrl()}/api/public/stats`;

  try {
    const response = await fetch(upstreamUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return Response.json(
        { ok: false, message: "تعذر جلب إحصائيات المجتمع." },
        { status: response.status },
      );
    }

    const data = (await response.json()) as Record<string, unknown>;
    return Response.json(data, {
      status: 200,
      headers: {
        "Cache-Control": fresh
          ? "no-store"
          : "public, s-maxage=15, stale-while-revalidate=60",
      },
    });
  } catch {
    return Response.json(
      { ok: false, message: "السيرفر غير متاح حالياً." },
      { status: 502 },
    );
  }
}

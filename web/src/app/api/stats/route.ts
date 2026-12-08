function getBackendApiUrl(): string {
  return (
    process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
    "http://localhost:4000"
  );
}

export async function GET() {
  try {
    const response = await fetch(`${getBackendApiUrl()}/api/public/stats`, {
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
    return Response.json(data, { status: 200 });
  } catch {
    return Response.json(
      { ok: false, message: "السيرفر غير متاح حالياً." },
      { status: 502 },
    );
  }
}

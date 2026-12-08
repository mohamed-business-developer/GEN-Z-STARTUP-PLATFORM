import type { NextRequest } from "next/server";
import { validateRegistration } from "@/lib/validation";

function getBackendApiUrl(): string {
  return (
    process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
    "http://localhost:4000"
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, message: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  const validation = validateRegistration(body);
  if (!validation.ok) {
    return Response.json(
      {
        ok: false,
        message: "راجع البيانات المطلوبة وحاول مرة تانية.",
        errors: validation.errors,
      },
      { status: 400 },
    );
  }

  try {
    const backendResponse = await fetch(
      `${getBackendApiUrl()}/api/public/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      },
    );

    const data = (await backendResponse.json()) as Record<string, unknown>;
    return Response.json(data, { status: backendResponse.status });
  } catch (error) {
    console.error("Failed to forward registration to backend:", error);
    return Response.json(
      {
        ok: false,
        message:
          "تعذر الاتصال بسيرفر التسجيل حالياً. تأكد من تشغيل الـ Backend وحاول مرة تانية.",
      },
      { status: 502 },
    );
  }
}

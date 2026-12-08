import { createTransport } from "nodemailer";

export interface NewMemberEmailPayload {
  to: string;
  memberId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  stage: "idea" | "mvp" | "live";
  projectBrief: string;
  createdAt?: string;
}

const STAGE_LABELS: Record<NewMemberEmailPayload["stage"], string> = {
  idea: "فكرة لسه في البداية",
  mvp: "شغال على MVP",
  live: "عندي Startup قائم",
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getSafeAdminPanelUrl(): string | null {
  const raw = process.env.ADMIN_PANEL_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString().replace(/\/+$/, "")
      : null;
  } catch {
    return null;
  }
}

function formatCairoTimestamp(iso?: string): string {
  try {
    const date = iso ? new Date(iso) : new Date();
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Cairo",
    }).format(date);
  } catch {
    return new Date().toISOString();
  }
}

function buildNotificationEmail(payload: NewMemberEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const stageLabel = STAGE_LABELS[payload.stage];
  const briefText = payload.projectBrief.trim() || "لم يضف نبذة بعد.";
  const whatsappDigits = payload.whatsapp.replace(/\D/g, "");
  const whatsappUrl = whatsappDigits ? `https://wa.me/${whatsappDigits}` : null;
  const adminUrl = getSafeAdminPanelUrl();
  const timestamp = formatCairoTimestamp(payload.createdAt);

  const subject = `طلب انضمام جديد: ${payload.fullName} (${stageLabel})`;

  const text = [
    "طلب انضمام جديد لمجتمع Gen Z Startup",
    "----------------------------------------",
    `الاسم: ${payload.fullName}`,
    `البريد الإلكتروني: ${payload.email}`,
    `الواتساب: ${payload.whatsapp}`,
    `مرحلة المشروع: ${stageLabel}`,
    `نبذة المشروع: ${briefText}`,
    `وقت التسجيل: ${timestamp}`,
    whatsappUrl ? `مراسلة واتساب مباشرة: ${whatsappUrl}` : "",
    adminUrl ? `فتح لوحة الإدارة: ${adminUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;padding:24px;background-color:#000B27;font-family:Tahoma,Arial,sans-serif;color:#F8FAFC;direction:rtl;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#04143D;border:1px solid rgba(255,255,255,0.12);border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid rgba(255,255,255,0.1);background:linear-gradient(135deg,#04143D,#020D2B);">
          <div style="font-size:12px;font-weight:700;color:#FDC903;letter-spacing:0.5px;">GEN Z STARTUP</div>
          <h1 style="margin:8px 0 0;font-size:20px;line-height:1.4;color:#FFFFFF;">طلب انضمام جديد للمجتمع</h1>
          <p style="margin:6px 0 0;font-size:13px;color:#94A3B8;">تم تسجيل عضو جديد بتاريخ ${escapeHtml(timestamp)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              <td style="padding:10px 0;font-size:13px;color:#94A3B8;width:130px;vertical-align:top;">الاسم الكامل</td>
              <td style="padding:10px 0;font-size:14px;font-weight:700;color:#FFFFFF;">${escapeHtml(payload.fullName)}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;font-size:13px;color:#94A3B8;border-top:1px solid rgba(255,255,255,0.08);vertical-align:top;">البريد الإلكتروني</td>
              <td style="padding:10px 0;font-size:14px;color:#E2E8F0;border-top:1px solid rgba(255,255,255,0.08);" dir="ltr">
                <a href="mailto:${escapeHtml(payload.email)}" style="color:#FDC903;text-decoration:none;">${escapeHtml(payload.email)}</a>
              </td>
            </tr>
            <tr>
              <td style="padding:10px 0;font-size:13px;color:#94A3B8;border-top:1px solid rgba(255,255,255,0.08);vertical-align:top;">رقم الواتساب</td>
              <td style="padding:10px 0;font-size:14px;color:#FFFFFF;border-top:1px solid rgba(255,255,255,0.08);" dir="ltr">${escapeHtml(payload.whatsapp)}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;font-size:13px;color:#94A3B8;border-top:1px solid rgba(255,255,255,0.08);vertical-align:top;">مرحلة المشروع</td>
              <td style="padding:10px 0;font-size:14px;font-weight:700;color:#FDC903;border-top:1px solid rgba(255,255,255,0.08);">${escapeHtml(stageLabel)}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;font-size:13px;color:#94A3B8;border-top:1px solid rgba(255,255,255,0.08);vertical-align:top;">نبذة المشروع</td>
              <td style="padding:10px 0;font-size:14px;line-height:1.7;color:#E2E8F0;border-top:1px solid rgba(255,255,255,0.08);">${escapeHtml(briefText)}</td>
            </tr>
          </table>

          <div style="margin-top:24px;">
            ${
              whatsappUrl
                ? `<a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background-color:#FDC903;color:#000B27;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;margin-left:10px;">تواصل على واتساب</a>`
                : ""
            }
            ${
              adminUrl
                ? `<a href="${escapeHtml(adminUrl)}" style="display:inline-block;background-color:#0B2158;color:#FFFFFF;border:1px solid rgba(255,255,255,0.18);text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">فتح لوحة الإدارة</a>`
                : ""
            }
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

/** Sends a new-member notification email via Resend or SMTP without failing registration. */
export async function sendNewMemberNotificationEmail(
  payload: NewMemberEmailPayload,
): Promise<void> {
  const to = payload.to.trim();
  if (!to) {
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPortRaw = Number(process.env.SMTP_PORT?.trim() || "465");
  const smtpPort =
    Number.isInteger(smtpPortRaw) && smtpPortRaw > 0 ? smtpPortRaw : 465;

  if (!resendApiKey && (!smtpUser || !smtpPass)) {
    console.info(
      "[EMAIL NOTIFIER] Skipped email notification — configure SMTP_USER + SMTP_PASS (or RESEND_API_KEY) in environment variables.",
    );
    return;
  }

  const { subject, text, html } = buildNotificationEmail(payload);

  if (resendApiKey) {
    const from =
      process.env.MAIL_FROM?.trim() ||
      "Gen Z Startup <onboarding@resend.dev>";

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: payload.email,
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(
        `Resend API failed (${response.status}): ${errorBody.slice(0, 200)}`,
      );
    }
    return;
  }

  const from =
    process.env.MAIL_FROM?.trim() || `Gen Z Startup <${smtpUser}>`;

  const transporter = createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

  await transporter.sendMail({
    from,
    to,
    replyTo: payload.email,
    subject,
    text,
    html,
  });
}

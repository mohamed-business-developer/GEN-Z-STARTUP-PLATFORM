import { createTransport } from "nodemailer";

export interface NewMemberEmailPayload {
  to: string;
  memberId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  governorateName?: string;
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

const STAGE_BADGE_STYLES: Record<
  NewMemberEmailPayload["stage"],
  { bg: string; border: string; color: string }
> = {
  idea: {
    bg: "#1E293B",
    border: "#475569",
    color: "#E2E8F0",
  },
  mvp: {
    bg: "#172554",
    border: "#3B82F6",
    color: "#93C5FD",
  },
  live: {
    bg: "#052E16",
    border: "#10B981",
    color: "#6EE7B7",
  },
};

function buildWhatsAppUrl(rawPhone: string): string | null {
  let digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("00") && digits.length > 4) {
    digits = digits.slice(2);
  }
  if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `20${digits.slice(1)}`;
  } else if (/^200(1[0125]\d{8})$/.test(digits)) {
    digits = `20${digits.slice(3)}`;
  }
  if (!/^\d{8,15}$/.test(digits) || digits.startsWith("0")) {
    return null;
  }
  return `https://wa.me/${digits}`;
}

export function buildNotificationEmail(payload: NewMemberEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const stageLabel = STAGE_LABELS[payload.stage];
  const stageStyle = STAGE_BADGE_STYLES[payload.stage];
  const govClean = payload.governorateName?.trim() ?? "";
  const hasGovernorate = Boolean(govClean && govClean !== "غير محدد");
  const briefText = payload.projectBrief.trim() || "لم يضف نبذة بعد.";
  const whatsappUrl = buildWhatsAppUrl(payload.whatsapp);
  const adminUrl = getSafeAdminPanelUrl();
  const timestamp = formatCairoTimestamp(payload.createdAt);

  const subject = hasGovernorate
    ? `طلب انضمام جديد: ${payload.fullName} — ${govClean} (${stageLabel})`
    : `طلب انضمام جديد: ${payload.fullName} (${stageLabel})`;
  const preheader = hasGovernorate
    ? `${payload.fullName} (${govClean}) — ${stageLabel} · واتساب: ${payload.whatsapp}`
    : `${payload.fullName} — ${stageLabel} · واتساب: ${payload.whatsapp}`;

  const text = [
    "طلب انضمام جديد لمجتمع Gen Z Startup",
    "----------------------------------------",
    `الاسم: ${payload.fullName}`,
    hasGovernorate ? `المحافظة: ${govClean}` : "",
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
<html lang="ar" dir="rtl" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="color-scheme" content="dark light" />
    <meta name="supported-color-schemes" content="dark light" />
    <title>${escapeHtml(subject)}</title>
    <style>
      body, table, td, a {
        -webkit-text-size-adjust: 100%;
        -ms-text-size-adjust: 100%;
      }
      table, td {
        mso-table-lspace: 0pt;
        mso-table-rspace: 0pt;
      }
      @media only screen and (max-width: 600px) {
        .outer-pad {
          padding: 12px 10px !important;
        }
        .email-card {
          border-radius: 14px !important;
        }
        .section-pad {
          padding: 20px 16px !important;
        }
        .header-title {
          font-size: 19px !important;
        }
        .stack-col {
          display: block !important;
          width: 100% !important;
          max-width: 100% !important;
          padding-left: 0 !important;
          padding-right: 0 !important;
          padding-bottom: 10px !important;
          box-sizing: border-box !important;
        }
        .stack-col-last {
          padding-bottom: 0 !important;
        }
        .cta-btn-wrap {
          display: block !important;
          width: 100% !important;
          box-sizing: border-box !important;
          padding-left: 0 !important;
          padding-bottom: 10px !important;
        }
        .cta-btn {
          display: block !important;
          width: 100% !important;
          box-sizing: border-box !important;
          text-align: center !important;
        }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:#000B27;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Tahoma,Arial,sans-serif;color:#F8FAFC;direction:rtl;">
    <!-- Inbox preheader preview text -->
    <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
      ${escapeHtml(preheader)}
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#000B27;width:100%;">
      <tr>
        <td align="center" class="outer-pad" style="padding:28px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="email-card" style="max-width:600px;width:100%;margin:0 auto;background-color:#04143D;border:1px solid #1E2E5C;border-radius:20px;overflow:hidden;">
            <!-- Top Brand Gold Accent Bar -->
            <tr>
              <td style="height:4px;background-color:#FDC903;font-size:0;line-height:0;">&nbsp;</td>
            </tr>

            <!-- Header -->
            <tr>
              <td class="section-pad" style="padding:24px 28px 20px;background-color:#020D2B;border-bottom:1px solid #162652;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="right" style="vertical-align:middle;">
                      <span dir="ltr" style="display:inline-block;font-family:Arial,Helvetica,sans-serif;font-size:18px;font-weight:800;letter-spacing:-0.3px;color:#FFFFFF;">
                        Gen <span style="color:#FDC903;">Z</span> <span style="font-size:12px;font-weight:700;color:#CBD5E1;letter-spacing:0.6px;text-transform:uppercase;">Startup</span>
                      </span>
                    </td>
                    <td align="left" style="vertical-align:middle;">
                      <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:#1A2444;border:1px solid #4A3E10;color:#FDC903;font-size:11px;font-weight:700;">
                        عضو جديد
                      </span>
                    </td>
                  </tr>
                </table>

                <h1 class="header-title" style="margin:16px 0 6px;font-size:22px;line-height:1.4;font-weight:800;color:#FFFFFF;">
                  طلب انضمام جديد للمجتمع
                </h1>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#94A3B8;">
                  تم استلام الطلب بتاريخ ${escapeHtml(timestamp)}
                </p>
              </td>
            </tr>

            <!-- Applicant Summary Card -->
            <tr>
              <td class="section-pad" style="padding:24px 28px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#020D2B;border:1px solid #162652;border-radius:14px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">اسم المتقدم</div>
                      <div style="font-size:19px;font-weight:800;color:#FFFFFF;line-height:1.4;word-break:break-word;">
                        ${escapeHtml(payload.fullName)}
                      </div>
                      <div style="margin-top:10px;">
                        <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:${stageStyle.bg};border:1px solid ${stageStyle.border};color:${stageStyle.color};font-size:12px;font-weight:700;margin-left:6px;">
                          ${escapeHtml(stageLabel)}
                        </span>
                        ${
                          hasGovernorate
                            ? `<span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#1A2444;border:1px solid #4A3E10;color:#FDC903;font-size:12px;font-weight:700;">
                          ${escapeHtml(govClean)}
                        </span>`
                            : ""
                        }
                      </div>
                    </td>
                  </tr>
                </table>

                <!-- Two-column Contact Cards (Stack on Mobile) -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:14px;">
                  <tr>
                    <td class="stack-col" width="50%" style="width:50%;padding-left:6px;vertical-align:top;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#020D2B;border:1px solid #162652;border-radius:14px;">
                        <tr>
                          <td style="padding:14px 16px;">
                            <div style="font-size:11px;color:#94A3B8;margin-bottom:5px;">رقم الواتساب</div>
                            <div dir="ltr" style="font-size:14px;font-weight:700;color:#FDC903;text-align:left;word-break:break-word;">
                              ${
                                whatsappUrl
                                  ? `<a href="${escapeHtml(whatsappUrl)}" style="color:#FDC903;text-decoration:none;">${escapeHtml(payload.whatsapp)}</a>`
                                  : escapeHtml(payload.whatsapp)
                              }
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td class="stack-col stack-col-last" width="50%" style="width:50%;padding-right:6px;vertical-align:top;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#020D2B;border:1px solid #162652;border-radius:14px;">
                        <tr>
                          <td style="padding:14px 16px;">
                            <div style="font-size:11px;color:#94A3B8;margin-bottom:5px;">البريد الإلكتروني</div>
                            <div dir="ltr" style="font-size:13px;font-weight:600;color:#E2E8F0;text-align:left;word-break:break-all;overflow-wrap:anywhere;">
                              <a href="mailto:${escapeHtml(payload.email)}" style="color:#E2E8F0;text-decoration:none;">${escapeHtml(payload.email)}</a>
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- Project Brief Box -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:14px;background-color:#020D2B;border:1px solid #162652;border-right:3px solid #FDC903;border-radius:14px;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <div style="font-size:11px;font-weight:700;color:#FDC903;margin-bottom:6px;">نبذة المشروع</div>
                      <div style="font-size:14px;line-height:1.75;color:#E2E8F0;word-break:break-word;">
                        ${escapeHtml(briefText).replaceAll("\n", "<br />")}
                      </div>
                    </td>
                  </tr>
                </table>

                <!-- CTA Buttons (Stack full width on Mobile) -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;">
                  <tr>
                    ${
                      whatsappUrl
                        ? `<td class="cta-btn-wrap" style="padding-left:10px;vertical-align:top;">
                      <a href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer" class="cta-btn" style="display:inline-block;background-color:#FDC903;color:#000B27;text-decoration:none;font-weight:800;font-size:14px;padding:13px 22px;border-radius:12px;">
                        تواصل على واتساب
                      </a>
                    </td>`
                        : ""
                    }
                    <td class="cta-btn-wrap" style="padding-left:10px;vertical-align:top;">
                      <a href="mailto:${escapeHtml(payload.email)}" class="cta-btn" style="display:inline-block;background-color:#0B2158;color:#FFFFFF;border:1px solid #263E7A;text-decoration:none;font-weight:700;font-size:14px;padding:12px 18px;border-radius:12px;">
                        رد بالإيميل
                      </a>
                    </td>
                    ${
                      adminUrl
                        ? `<td class="cta-btn-wrap" style="vertical-align:top;">
                      <a href="${escapeHtml(adminUrl)}" target="_blank" rel="noopener noreferrer" class="cta-btn" style="display:inline-block;background-color:#0B2158;color:#FDC903;border:1px solid #4A3E10;text-decoration:none;font-weight:700;font-size:14px;padding:12px 18px;border-radius:12px;">
                        فتح لوحة الإدارة
                      </a>
                    </td>`
                        : ""
                    }
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td class="section-pad" style="padding:16px 28px;background-color:#020D2B;border-top:1px solid #162652;text-align:center;">
                <p style="margin:0;font-size:11px;line-height:1.6;color:#64748B;">
                  إشعار تلقائي من بوابة مجتمع <span dir="ltr" style="color:#94A3B8;font-weight:700;">Gen Z Startup</span> — يمكنك إيقاف أو تغيير بريد التنبيهات من إعدادات لوحة الإدارة.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

async function deliverEmail(options: {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): Promise<"resend" | "smtp" | null> {
  const to = options.to.trim();
  if (!to) {
    return null;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPortRaw = Number(process.env.SMTP_PORT?.trim() || "465");
  const smtpPort =
    Number.isInteger(smtpPortRaw) && smtpPortRaw > 0 ? smtpPortRaw : 465;

  if (!resendApiKey && (!smtpUser || !smtpPass)) {
    return null;
  }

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
        ...(options.replyTo ? { reply_to: options.replyTo } : {}),
        subject: options.subject,
        text: options.text,
        html: options.html,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(
        `Resend API failed (${response.status}): ${errorBody.slice(0, 200)}`,
      );
    }
    return "resend";
  }

  const from = process.env.MAIL_FROM?.trim() || `Gen Z Startup <${smtpUser}>`;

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
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return "smtp";
}

/** Sends a new-member notification email via Resend or SMTP without failing registration. */
export async function sendNewMemberNotificationEmail(
  payload: NewMemberEmailPayload,
): Promise<void> {
  const to = payload.to.trim();
  if (!to) {
    return;
  }

  const { subject, text, html } = buildNotificationEmail(payload);
  const provider = await deliverEmail({
    to,
    replyTo: payload.email,
    subject,
    text,
    html,
  });

  if (!provider) {
    console.info(
      "[EMAIL NOTIFIER] Skipped email notification — configure SMTP_USER + SMTP_PASS (or RESEND_API_KEY) in environment variables.",
    );
  }
}

/** Sends an interactive test email from Admin Settings and reports exact configuration issues. */
export async function sendTestNotificationEmail(
  to: string,
): Promise<{ provider: "resend" | "smtp" }> {
  const { subject, text, html } = buildNotificationEmail({
    to,
    memberId: "test-notification",
    fullName: "رسالة تجريبية — لوحة إدارة المجتمع",
    email: to,
    whatsapp: "+201000000000",
    governorateName: "القاهرة",
    stage: "mvp",
    projectBrief:
      "هذه رسالة اختبار تلقائية من إعدادات لوحة الإدارة للتأكد من أن إشعارات البريد الإلكتروني تعمل بشكل سليم.",
  });

  const provider = await deliverEmail({
    to,
    subject: `[اختبار الإشعارات] ${subject}`,
    text,
    html,
  });

  if (!provider) {
    throw new Error(
      "إرسال الإيميل غير مُفعّل في متغيرات بيئة الـ Backend (أضف RESEND_API_KEY أو SMTP_USER + SMTP_PASS).",
    );
  }

  return { provider };
}

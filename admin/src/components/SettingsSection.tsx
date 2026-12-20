"use client";

import { useState, type FormEvent } from "react";
import {
  KeyRound,
  Loader2,
  Mail,
  MessageCircle,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { CommunityPlatform, CommunitySettings } from "@/lib/backend";
import { SettingsSkeleton } from "@/components/Skeletons";

export function SettingsSection({
  settings,
  onSettingsUpdated,
  onOpenChangePassword,
}: {
  settings: CommunitySettings | null;
  onSettingsUpdated: (next: CommunitySettings) => void;
  onOpenChangePassword?: () => void;
}) {
  const [registrationOpen, setRegistrationOpen] = useState(
    settings?.registrationOpen ?? true,
  );
  const [communityPlatform, setCommunityPlatform] = useState<CommunityPlatform>(
    settings?.communityPlatform ?? "whatsapp",
  );
  const [communityInviteUrl, setCommunityInviteUrl] = useState(
    settings?.communityInviteUrl ?? "",
  );
  const [welcomeTemplate, setWelcomeTemplate] = useState(
    settings?.welcomeMessageTemplate ??
      "أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.",
  );
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    settings?.emailNotificationsEnabled ?? true,
  );
  const [notificationEmail, setNotificationEmail] = useState(
    settings?.notificationEmail ?? "",
  );
  const [autoEmailOnApprove, setAutoEmailOnApprove] = useState(
    settings?.autoEmailOnApprove ?? false,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewText = welcomeTemplate.trim().replaceAll("{name}", "أحمد");
  const previewInvite =
    communityInviteUrl.trim() || settings?.effectiveInviteUrl || "";

  if (!settings) {
    return <SettingsSkeleton />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationOpen,
          communityPlatform,
          communityInviteUrl,
          welcomeMessageTemplate: welcomeTemplate,
          emailNotificationsEnabled,
          notificationEmail,
          autoEmailOnApprove,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        settings?: CommunitySettings;
      };

      if (!response.ok || !data.ok || !data.settings) {
        setErrorMsg(data.message ?? "تعذر حفظ الإعدادات.");
        return;
      }

      setRegistrationOpen(data.settings.registrationOpen);
      setCommunityPlatform(data.settings.communityPlatform);
      setCommunityInviteUrl(data.settings.communityInviteUrl);
      setWelcomeTemplate(data.settings.welcomeMessageTemplate);
      setEmailNotificationsEnabled(data.settings.emailNotificationsEnabled);
      setNotificationEmail(data.settings.notificationEmail);
      setAutoEmailOnApprove(data.settings.autoEmailOnApprove);
      onSettingsUpdated(data.settings);
      setSuccessMsg(
        "تم حفظ إعدادات المجتمع وتطبيقها فوراً على الموقع العام.",
      );
    } catch {
      setErrorMsg("تعذر الاتصال بالسيرفر لحفظ الإعدادات.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSendTestEmail() {
    setIsTestingEmail(true);
    setTestEmailResult(null);
    try {
      const response = await fetch("/api/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: notificationEmail.trim() }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };

      setTestEmailResult({
        ok: Boolean(response.ok && data.ok),
        message:
          data.message ??
          (response.ok
            ? "تم إرسال الإيميل التجريبي بنجاح."
            : "تعذر إرسال الإيميل التجريبي."),
      });
    } catch {
      setTestEmailResult({
        ok: false,
        message: "تعذر الاتصال بالسيرفر لإرسال رسالة الاختبار.",
      });
    } finally {
      setIsTestingEmail(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-white/10 bg-[#04143D]/80 p-5 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <h2 className="text-lg font-bold text-white">
              إعدادات المجتمع والانضمام
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              أي تعديل هنا يُحفظ في قاعدة البيانات وينعكس مباشرة على الموقع العام.
            </p>
          </div>
          <ShieldCheck className="h-6 w-6 shrink-0 text-[#FDC903]" />
        </div>

        {/* Registration Toggle */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
          <div>
            <p className="text-sm font-semibold text-white">
              استقبال طلبات تسجيل جديدة
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              إيقاف الخيار يغلق التسجيل مؤقتاً في الموقع العام لحين فتح دفعة
              جديدة.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={registrationOpen}
            onClick={() => setRegistrationOpen((prev) => !prev)}
            className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
              registrationOpen ? "bg-[#FDC903]" : "bg-slate-700"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-[#000B27] transition-transform ${
                registrationOpen ? "-translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Platform & Invite URL */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="communityPlatform"
              className="mb-2 block text-xs font-medium text-slate-200"
            >
              منصة الـ Community
            </label>
            <select
              id="communityPlatform"
              value={communityPlatform}
              onChange={(event) =>
                setCommunityPlatform(event.target.value as CommunityPlatform)
              }
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm text-white focus:border-[#FDC903] focus:outline-none"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="discord">Discord</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="communityInviteUrl"
              className="mb-2 block text-xs font-medium text-slate-200"
            >
              رابط الدعوة المباشر للـ Community
            </label>
            <input
              id="communityInviteUrl"
              type="url"
              dir="ltr"
              placeholder="https://chat.whatsapp.com/..."
              value={communityInviteUrl}
              onChange={(event) => setCommunityInviteUrl(event.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-left text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>
        </div>

        {/* Welcome Template + Live Preview */}
        <div className="space-y-3">
          <div>
            <label
              htmlFor="welcomeTemplate"
              className="mb-2 block text-xs font-medium text-slate-200"
            >
              قالب رسالة الترحيب السريعة على واتساب (استخدم{" "}
              <code dir="ltr" className="font-mono text-[#FDC903]">
                {"{name}"}
              </code>{" "}
              مكان اسم العضو)
            </label>
            <textarea
              id="welcomeTemplate"
              rows={3}
              maxLength={500}
              value={welcomeTemplate}
              onChange={(event) => setWelcomeTemplate(event.target.value)}
              className="w-full resize-none rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm leading-6 text-white focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#020D2B]/65 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#FDC903]">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>معاينة حية لرسالة الترحيب:</span>
            </div>
            <p className="text-xs leading-6 whitespace-pre-line text-slate-200">
              {previewText || "اكتب نص الترحيب لمعاينته هنا..."}
              {previewInvite
                ? `\nرابط الانضمام للـ Community: ${previewInvite}`
                : ""}
            </p>
          </div>
        </div>

        {/* Email Notifications */}
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0 text-[#FDC903]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-white">
                  إشعارات البريد الإلكتروني لطلبات الانضمام
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  استلام إيميل فوري بتفاصيل العضو ورابط واتساب عند تسجيل أي عضو
                  جديد.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="تفعيل إشعارات البريد الإلكتروني"
              aria-checked={emailNotificationsEnabled}
              onClick={() => setEmailNotificationsEnabled((prev) => !prev)}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                emailNotificationsEnabled ? "bg-[#FDC903]" : "bg-slate-700"
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-[#000B27] transition-transform ${
                  emailNotificationsEnabled ? "-translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="notificationEmail"
                className="mb-2 block text-xs font-medium text-slate-200"
              >
                البريد المستقبِل للإشعارات (اتركه فارغاً لاستخدام بريد الإدارة
                الافتراضي)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="notificationEmail"
                  type="email"
                  dir="ltr"
                  placeholder={
                    settings?.effectiveNotificationEmail || "you@gmail.com"
                  }
                  value={notificationEmail}
                  onChange={(event) => setNotificationEmail(event.target.value)}
                  className="flex-1 rounded-xl border border-white/12 bg-[#04143D] px-3.5 py-2.5 text-left text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
                />

                <button
                  type="button"
                  disabled={isTestingEmail}
                  onClick={() => void handleSendTestEmail()}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#FDC903]/35 bg-[#FDC903]/10 px-4 py-2.5 text-xs font-semibold text-[#FFD93D] transition-colors hover:bg-[#FDC903]/20 disabled:opacity-60"
                >
                  {isTestingEmail ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>إرسال إيميل تجريبي</span>
                </button>
              </div>
              {settings?.effectiveNotificationEmail && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  البريد الفعلي المستخدم حالياً:{" "}
                  <span dir="ltr" className="font-mono text-[#FDC903]">
                    {settings.effectiveNotificationEmail}
                  </span>
                </p>
              )}
            </div>

            {testEmailResult && (
              <p
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  testEmailResult.ok
                    ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-200"
                    : "border-rose-500/35 bg-rose-500/12 text-rose-200"
                }`}
              >
                {testEmailResult.message}
              </p>
            )}
          </div>
        </div>

        {/* Auto Welcome Email Toggle */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
          <div>
            <p className="text-sm font-semibold text-white">
              إرسال إيميل الترحيب تلقائياً فور قبول العضو
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              عند تفعيل الخيار، يُرسل إيميل الترحيب مع رابط الـ Community للعضو
              تلقائياً بمجرد تحويل حالته إلى «مقبول» (إلى جانب زر الإرسال
              اليدوي).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="إرسال إيميل الترحيب تلقائياً عند القبول"
            aria-checked={autoEmailOnApprove}
            onClick={() => setAutoEmailOnApprove((prev) => !prev)}
            className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
              autoEmailOnApprove ? "bg-[#FDC903]" : "bg-slate-700"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-[#000B27] transition-transform ${
                autoEmailOnApprove ? "-translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}
        {successMsg && (
          <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-200">
            {successMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FDC903] px-6 py-3 text-sm font-bold text-[#000B27] shadow-[0_0_24px_rgba(253,201,3,0.25)] hover:bg-[#FFD93D] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>حفظ الإعدادات</span>
          </button>
        </div>
      </form>

      {onOpenChangePassword && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-[#FDC903]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                أمان حساب الإدارة
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                تحديث كلمة مرور الدخول إلى لوحة التحكم بشكل دوري.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenChangePassword}
            className="cursor-pointer rounded-xl border border-white/15 bg-[#020D2B] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FDC903]/50 hover:text-[#FDC903]"
          >
            تغيير كلمة المرور
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";
import {
  MAX_BRIEF_LENGTH,
  PROJECT_STAGES,
  type ProjectStage,
  type RegistrationErrors,
  type RegistrationField,
  validateRegistration,
} from "@/lib/validation";

interface FormState {
  fullName: string;
  email: string;
  whatsapp: string;
  stage: ProjectStage;
  projectBrief: string;
}

interface SuccessResult {
  memberName: string;
  platform: "whatsapp" | "discord";
  inviteUrl: string | null;
  inviteConfigured: boolean;
}

const INITIAL_FORM_STATE: FormState = {
  fullName: "",
  email: "",
  whatsapp: "",
  stage: "idea",
  projectBrief: "",
};

const REDIRECT_DELAY_SECONDS = 4;

function isSafeHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function RegistrationForm() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [success, setSuccess] = useState<SuccessResult | null>(null);
  const [countdown, setCountdown] = useState<number>(REDIRECT_DELAY_SECONDS);
  const [autoRedirectEnabled, setAutoRedirectEnabled] = useState(true);

  function focusFirstInvalidField(fieldErrors: RegistrationErrors) {
    const fieldOrder: RegistrationField[] = [
      "fullName",
      "email",
      "whatsapp",
      "stage",
      "projectBrief",
    ];
    const firstKey = fieldOrder.find((key) => Boolean(fieldErrors[key]));
    if (!firstKey) return;

    const target = document.getElementById(firstKey);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.focus({ preventScroll: true });
    }
  }

  useEffect(() => {
    if (!isSafeHttpUrl(success?.inviteUrl) || !autoRedirectEnabled) {
      return;
    }

    const safeInviteUrl = success.inviteUrl;
    if (countdown <= 0) {
      window.location.assign(safeInviteUrl);
      return;
    }

    const timer = window.setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [success, countdown, autoRedirectEnabled]);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key in errors) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key as RegistrationField];
        return next;
      });
    }
    if (serverError) {
      setServerError(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    setServerError(null);

    // Read current DOM form values too so browser autofill works even if React onChange did not fire.
    const domData = new FormData(event.currentTarget);
    const companyWebsite = String(domData.get("companyWebsite") ?? "");
    const payload: FormState = {
      fullName: String(domData.get("fullName") ?? form.fullName),
      email: String(domData.get("email") ?? form.email),
      whatsapp: String(domData.get("whatsapp") ?? form.whatsapp),
      stage:
        (String(domData.get("stage") ?? form.stage) as ProjectStage) ||
        form.stage,
      projectBrief: String(domData.get("projectBrief") ?? form.projectBrief),
    };
    setForm(payload);

    const validation = validateRegistration(payload);
    if (!validation.ok) {
      setErrors(validation.errors);
      const firstMessage =
        Object.values(validation.errors).find(Boolean) ??
        "راجع البيانات المطلوبة لإتمام التسجيل.";
      setServerError(firstMessage);
      focusFirstInvalidField(validation.errors);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, companyWebsite }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        errors?: RegistrationErrors;
        memberName?: string;
        platform?: "whatsapp" | "discord";
        inviteUrl?: string | null;
        inviteConfigured?: boolean;
      };

      if (!response.ok || !data.ok) {
        if (data.errors) {
          setErrors(data.errors);
          focusFirstInvalidField(data.errors);
        }
        setServerError(
          data.message ?? "حصل خطأ غير متوقع. حاول مرة تانية بعد لحظات.",
        );
        return;
      }

      const safeInviteUrl = isSafeHttpUrl(data.inviteUrl)
        ? data.inviteUrl
        : null;

      setSuccess({
        memberName: data.memberName ?? validation.data.fullName,
        platform: data.platform === "discord" ? "discord" : "whatsapp",
        inviteUrl: safeInviteUrl,
        inviteConfigured: Boolean(data.inviteConfigured && safeInviteUrl),
      });
      setCountdown(REDIRECT_DELAY_SECONDS);
      setAutoRedirectEnabled(true);
      window.dispatchEvent(new CustomEvent("genz:member-registered"));
    } catch {
      setServerError("تأكد من اتصالك بالإنترنت وحاول التسجيل مرة تانية.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleReset() {
    setForm(INITIAL_FORM_STATE);
    setErrors({});
    setServerError(null);
    setSuccess(null);
    setCountdown(REDIRECT_DELAY_SECONDS);
    setAutoRedirectEnabled(true);
  }

  const platformLabel =
    success?.platform === "discord" ? "Discord" : "WhatsApp";
  const firstName = success?.memberName.split(" ")[0] ?? "";

  return (
    <section id="register" className="section-defer py-10 sm:py-16">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#04143D]/90 p-5 shadow-[0_28px_90px_rgba(0,0,0,0.55)] sm:p-8 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-transparent via-[#FDC903]/80 to-transparent"
            />

            {success ? (
              <div className="animate-hero-rise py-4 text-center">
                <div className="animate-pop-in mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FDC903]/35 bg-[#FDC903]/15 text-[#FDC903] shadow-[0_0_36px_rgba(253,201,3,0.28)]">
                  <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                </div>

                <h2 className="text-2xl font-bold text-white sm:text-3xl">
                  أهلاً بيك يا {firstName} في{" "}
                  <span
                    dir="ltr"
                    className="inline-block whitespace-nowrap font-latin text-[#FDC903]"
                  >
                    Gen Z Startup
                  </span>
                </h2>

                {success.inviteUrl ? (
                  <>
                    <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-300 sm:text-base">
                      تم تسجيل بياناتك بنجاح. تقدر تدخل جروب{" "}
                      <span
                        dir="ltr"
                        className="font-latin font-semibold text-white"
                      >
                        {platformLabel}
                      </span>{" "}
                      الخاص بالمجتمع مباشرة من الزر اللي تحت.
                    </p>

                    <div className="mt-7 flex flex-col items-center gap-3">
                      <a
                        href={success.inviteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#FDC903] px-6 py-4 text-base font-bold text-[#000B27] shadow-[0_0_32px_rgba(253,201,3,0.34)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-[#FFD93D] active:scale-[0.98] sm:w-auto sm:min-w-[280px]"
                      >
                        <MessageCircle className="h-5 w-5" aria-hidden="true" />
                        <span>ادخل جروب {platformLabel} دلوقتي</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>

                      {autoRedirectEnabled ? (
                        <div className="mt-2 w-full max-w-xs space-y-2">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              style={{
                                animationDuration: `${REDIRECT_DELAY_SECONDS}s`,
                              }}
                              className="animate-countdown-bar h-full bg-[#FDC903]"
                            />
                          </div>
                          <div className="flex items-center justify-center gap-3 text-xs text-slate-300">
                            <span>
                              جاري تحويلك تلقائياً خلال {countdown} ثوانٍ...
                            </span>
                            <button
                              type="button"
                              onClick={() => setAutoRedirectEnabled(false)}
                              className="font-medium text-white underline underline-offset-4 hover:text-[#FDC903]"
                            >
                              إلغاء التحويل التلقائي
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-slate-400">
                          تم إيقاف التحويل التلقائي — اضغط الزر فوق وقت ما تحب.
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="mx-auto mt-4 max-w-md space-y-3">
                    <p className="text-sm leading-7 text-slate-200">
                      تم تسجيل بياناتك بنجاح! فريق{" "}
                      <span
                        dir="ltr"
                        className="inline-block whitespace-nowrap font-latin font-semibold text-[#FDC903]"
                      >
                        Gen Z Startup
                      </span>{" "}
                      هيتواصل معاك ويبعتلك رابط الانضمام للجروب على الواتساب
                      قريباً.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-8 text-xs font-medium text-slate-400 transition-colors hover:text-[#FDC903]"
                >
                  تسجيل عضو آخر
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-7 text-center sm:mb-8 sm:text-right">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#FDC903]/25 bg-[#FDC903]/10 px-3 py-1 text-xs font-medium text-[#FFD93D]">
                    <Sparkles
                      className="h-3.5 w-3.5 text-[#FDC903]"
                      aria-hidden="true"
                    />
                    <span>خطوة واحدة للانضمام</span>
                  </div>
                  <h2 className="text-2xl font-bold text-white sm:text-3xl">
                    سجّل بياناتك وادخل الجروب
                  </h2>
                  <p className="mt-2 text-sm text-slate-300">
                    املأ البيانات الأساسية دي وهتتحول فوراً لجروب المجتمع.
                  </p>
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed -top-[9999px] left-0 h-0 w-0 overflow-hidden opacity-0"
                  >
                    <label htmlFor="companyWebsite">الموقع الإلكتروني</label>
                    <input
                      id="companyWebsite"
                      name="companyWebsite"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      suppressHydrationWarning
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="fullName"
                      className="mb-2 block text-sm font-medium text-slate-100"
                    >
                      الاسم الكامل <span className="text-[#FDC903]">*</span>
                    </label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      suppressHydrationWarning
                      required
                      autoComplete="name"
                      placeholder="مثال: أحمد محمد"
                      value={form.fullName}
                      onChange={(event) =>
                        updateField("fullName", event.target.value)
                      }
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={
                        errors.fullName ? "fullName-error" : undefined
                      }
                      className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-4 py-3 text-sm text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25"
                    />
                    {errors.fullName && (
                      <p
                        id="fullName-error"
                        role="alert"
                        className="animate-error-in mt-1.5 text-xs text-rose-400"
                      >
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="email"
                        className="mb-2 block text-sm font-medium text-slate-100"
                      >
                        البريد الإلكتروني{" "}
                        <span className="text-[#FDC903]">*</span>
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        dir="ltr"
                        suppressHydrationWarning
                        required
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={form.email}
                        onChange={(event) =>
                          updateField("email", event.target.value)
                        }
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? "email-error" : undefined
                        }
                        className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-4 py-3 text-left text-sm text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25"
                      />
                      {errors.email && (
                        <p
                          id="email-error"
                          role="alert"
                          className="animate-error-in mt-1.5 text-xs text-rose-400"
                        >
                          {errors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="whatsapp"
                        className="mb-2 block text-sm font-medium text-slate-100"
                      >
                        رقم الواتساب <span className="text-[#FDC903]">*</span>
                      </label>
                      <input
                        id="whatsapp"
                        name="whatsapp"
                        type="tel"
                        dir="ltr"
                        inputMode="tel"
                        suppressHydrationWarning
                        required
                        autoComplete="tel"
                        placeholder="+20 101 234 5678"
                        value={form.whatsapp}
                        onChange={(event) =>
                          updateField("whatsapp", event.target.value)
                        }
                        aria-invalid={Boolean(errors.whatsapp)}
                        aria-describedby={
                          errors.whatsapp ? "whatsapp-error" : "whatsapp-hint"
                        }
                        className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-4 py-3 text-left text-sm text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25"
                      />
                      {errors.whatsapp ? (
                        <p
                          id="whatsapp-error"
                          role="alert"
                          className="animate-error-in mt-1.5 text-xs text-rose-400"
                        >
                          {errors.whatsapp}
                        </p>
                      ) : (
                        <p
                          id="whatsapp-hint"
                          className="mt-1.5 text-xs text-slate-400"
                        >
                          يفضل كتابة الرقم بكود الدولة
                        </p>
                      )}
                    </div>
                  </div>

                  <fieldset>
                    <legend className="mb-2.5 block text-sm font-medium text-slate-100">
                      حالة المشروع الحالية{" "}
                      <span className="text-[#FDC903]">*</span>
                    </legend>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                      {PROJECT_STAGES.map((stageOption) => {
                        const isSelected = form.stage === stageOption.value;
                        return (
                          <label
                            key={stageOption.value}
                            className={`relative cursor-pointer overflow-hidden rounded-xl border p-3.5 transition-all duration-200 ${
                              isSelected
                                ? "border-[#FDC903] bg-[#FDC903]/12 shadow-[inset_0_0_24px_rgba(253,201,3,0.12)]"
                                : "border-white/12 bg-[#020D2B] hover:border-white/25"
                            }`}
                          >
                            <input
                              type="radio"
                              name="stage"
                              value={stageOption.value}
                              checked={isSelected}
                              onChange={() =>
                                updateField("stage", stageOption.value)
                              }
                              className="sr-only"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold transition-colors ${
                                  isSelected ? "text-[#FFD93D]" : "text-white"
                                }`}
                              >
                                {stageOption.label}
                              </span>
                              <span
                                aria-hidden="true"
                                className={`h-2.5 w-2.5 shrink-0 rounded-full border transition-all duration-200 ${
                                  isSelected
                                    ? "scale-110 border-[#FDC903] bg-[#FDC903] shadow-[0_0_8px_rgba(253,201,3,0.8)]"
                                    : "border-slate-500"
                                }`}
                              />
                            </div>
                            <p className="mt-1 text-xs text-slate-300">
                              {stageOption.hint}
                            </p>
                          </label>
                        );
                      })}
                    </div>
                    {errors.stage && (
                      <p role="alert" className="mt-1.5 text-xs text-rose-400">
                        {errors.stage}
                      </p>
                    )}
                  </fieldset>

                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="projectBrief"
                        className="text-sm font-medium text-slate-100"
                      >
                        مجال المشروع ونبذة سريعة في سطرين{" "}
                        <span className="text-xs font-normal text-slate-400">
                          (اختياري)
                        </span>
                      </label>
                      <span
                        dir="ltr"
                        className="shrink-0 font-latin text-xs text-slate-400"
                      >
                        {form.projectBrief.length}/{MAX_BRIEF_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id="projectBrief"
                      name="projectBrief"
                      rows={3}
                      maxLength={MAX_BRIEF_LENGTH}
                      suppressHydrationWarning
                      placeholder="مثال: شغالين في مجال الـ EdTech وبنبني منصة بتساعد طلاب الجامعات يلاقوا فرص تدريب..."
                      value={form.projectBrief}
                      onChange={(event) =>
                        updateField("projectBrief", event.target.value)
                      }
                      aria-invalid={Boolean(errors.projectBrief)}
                      aria-describedby={
                        errors.projectBrief ? "projectBrief-error" : undefined
                      }
                      className="w-full resize-none rounded-xl border border-white/12 bg-[#020D2B] px-4 py-3 text-sm leading-6 text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25"
                    />
                    {errors.projectBrief && (
                      <p
                        id="projectBrief-error"
                        role="alert"
                        className="mt-1.5 text-xs text-rose-400"
                      >
                        {errors.projectBrief}
                      </p>
                    )}
                  </div>

                  {serverError && (
                    <div
                      role="alert"
                      className="animate-error-in rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-sm text-rose-200"
                    >
                      {serverError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    suppressHydrationWarning
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FDC903] px-6 py-4 text-base font-bold text-[#000B27] shadow-[0_0_32px_rgba(253,201,3,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFD93D] hover:shadow-[0_0_44px_rgba(253,201,3,0.45)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="h-5 w-5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>جاري تسجيل بياناتك...</span>
                      </>
                    ) : (
                      <>
                        <span>سجّل وادخل الجروب</span>
                        <ArrowUpLeft className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

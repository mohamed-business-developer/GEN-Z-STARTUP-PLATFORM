"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";
import {
  EGYPT_GOVERNORATES,
  getPhoneCountryOption,
  type GovernorateCode,
  MAX_BRIEF_LENGTH,
  parseWhatsappNumber,
  PHONE_COUNTRIES,
  type PhoneCountryChoice,
  PROJECT_STAGES,
  type ProjectStage,
  type RegistrationErrors,
  type RegistrationField,
  validateRegistration,
} from "@/lib/validation";
import {
  buildInviteLaunchTargets,
  detectClientEnvironment,
  type ClientEnvironment,
  type InviteLaunchTargets,
} from "@/lib/whatsappLink";

interface FormState {
  fullName: string;
  email: string;
  whatsapp: string;
  governorate: GovernorateCode | "";
  stage: ProjectStage;
  projectBrief: string;
}

interface SuccessResult {
  memberName: string;
  governorateName: string;
  platform: "whatsapp" | "discord";
  inviteUrl: string | null;
  launchTargets: InviteLaunchTargets | null;
  clientEnv: ClientEnvironment;
  inviteConfigured: boolean;
  inviteMatchedGovernorate: boolean;
}

const INITIAL_FORM_STATE: FormState = {
  fullName: "",
  email: "",
  whatsapp: "",
  governorate: "",
  stage: "idea",
  projectBrief: "",
};

const REDIRECT_DELAY_SECONDS = 4;

export function RegistrationForm() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [countryCode, setCountryCode] = useState<PhoneCountryChoice>("EG");
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [success, setSuccess] = useState<SuccessResult | null>(null);
  const [countdown, setCountdown] = useState<number>(REDIRECT_DELAY_SECONDS);
  const [autoRedirectEnabled, setAutoRedirectEnabled] = useState(true);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [appHandoffPending, setAppHandoffPending] = useState(false);

  function focusFirstInvalidField(fieldErrors: RegistrationErrors) {
    const fieldOrder: RegistrationField[] = [
      "fullName",
      "email",
      "whatsapp",
      "governorate",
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
    const targets = success?.launchTargets;
    if (!targets || !autoRedirectEnabled) {
      return;
    }

    if (countdown <= 0) {
      if (success.clientEnv.isMobile && targets.appDeepLink) {
        // Trigger the native WhatsApp URI directly instead of an automatic HTTPS redirect
        // that mobile browsers often forward to the Google Play Store.
        window.location.href = targets.appDeepLink;
        const fallbackTimer = window.setTimeout(() => {
          if (document.visibilityState === "visible") {
            setAutoRedirectEnabled(false);
            setAppHandoffPending(true);
          }
        }, 1200);
        return () => window.clearTimeout(fallbackTimer);
      }

      window.location.assign(targets.cleanWebUrl);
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
    const activeCountry =
      (String(domData.get("countryCode") ?? countryCode) as PhoneCountryChoice) ||
      countryCode;
    const payload: FormState = {
      fullName: String(domData.get("fullName") ?? form.fullName),
      email: String(domData.get("email") ?? form.email),
      whatsapp: String(domData.get("whatsapp") ?? form.whatsapp),
      governorate:
        (String(domData.get("governorate") ?? form.governorate) as
          | GovernorateCode
          | "") || form.governorate,
      stage:
        (String(domData.get("stage") ?? form.stage) as ProjectStage) ||
        form.stage,
      projectBrief: String(domData.get("projectBrief") ?? form.projectBrief),
    };
    setForm(payload);
    setCountryCode(activeCountry);

    const validation = validateRegistration({
      ...payload,
      countryCode: activeCountry,
    });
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
        body: JSON.stringify({
          ...validation.data,
          countryCode: activeCountry,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        errors?: RegistrationErrors;
        memberName?: string;
        governorateName?: string;
        platform?: "whatsapp" | "discord";
        inviteUrl?: string | null;
        inviteConfigured?: boolean;
        inviteMatchedGovernorate?: boolean;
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

      const resolvedPlatform: "whatsapp" | "discord" =
        data.platform === "discord" ? "discord" : "whatsapp";
      const launchTargets = buildInviteLaunchTargets(
        data.inviteUrl,
        resolvedPlatform,
      );
      const safeInviteUrl = launchTargets?.cleanWebUrl ?? null;
      const fallbackGovName =
        EGYPT_GOVERNORATES.find(
          (item) => item.code === validation.data.governorate,
        )?.nameAr ?? "محافظتك";

      setSuccess({
        memberName: data.memberName ?? validation.data.fullName,
        governorateName: data.governorateName ?? fallbackGovName,
        platform: resolvedPlatform,
        inviteUrl: safeInviteUrl,
        launchTargets,
        clientEnv: detectClientEnvironment(),
        inviteConfigured: Boolean(data.inviteConfigured && safeInviteUrl),
        inviteMatchedGovernorate: Boolean(
          data.inviteMatchedGovernorate && safeInviteUrl,
        ),
      });
      setCopiedInvite(false);
      setAppHandoffPending(false);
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

  function handleWhatsappChange(value: string) {
    updateField("whatsapp", value);
    const trimmed = value.trim();
    if (trimmed.startsWith("+") || trimmed.startsWith("00")) {
      const detected = parseWhatsappNumber(trimmed, countryCode);
      if (
        detected.ok &&
        detected.country &&
        PHONE_COUNTRIES.some((item) => item.code === detected.country)
      ) {
        setCountryCode(detected.country as PhoneCountryChoice);
      }
    }
  }

  function handleReset() {
    setForm(INITIAL_FORM_STATE);
    setCountryCode("EG");
    setErrors({});
    setServerError(null);
    setSuccess(null);
    setCopiedInvite(false);
    setAppHandoffPending(false);
    setCountdown(REDIRECT_DELAY_SECONDS);
    setAutoRedirectEnabled(true);
  }

  async function handleCopyInviteLink() {
    const cleanUrl = success?.launchTargets?.cleanWebUrl;
    if (!cleanUrl) return;
    try {
      await navigator.clipboard.writeText(cleanUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      // Ignore if clipboard API is unavailable inside restricted WebViews
    }
  }

  function handlePrimaryJoinClick() {
    setAutoRedirectEnabled(false);
    if (success?.clientEnv.isMobile && success.launchTargets?.appDeepLink) {
      window.setTimeout(() => {
        if (document.visibilityState === "visible") {
          setAppHandoffPending(true);
        }
      }, 1400);
    }
  }

  const selectedCountryMeta = getPhoneCountryOption(countryCode);
  const phonePreview = form.whatsapp.trim()
    ? parseWhatsappNumber(form.whatsapp, countryCode)
    : null;
  const platformLabel =
    success?.platform === "discord" ? "Discord" : "WhatsApp";
  const firstName = success?.memberName.split(" ")[0] ?? "";

  return (
    <section id="register" className="section-defer py-8 sm:py-14 lg:py-16">
      <div className="mx-auto max-w-2xl px-3.5 sm:px-6">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#04143D]/90 p-4 shadow-[0_28px_90px_rgba(0,0,0,0.55)] sm:rounded-3xl sm:p-8 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-transparent via-[#FDC903]/80 to-transparent"
            />

            {success ? (
              <div className="animate-hero-rise py-3 text-center sm:py-4">
                <div className="animate-pop-in mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FDC903]/35 bg-[#FDC903]/15 text-[#FDC903] shadow-[0_0_36px_rgba(253,201,3,0.28)] sm:mb-5 sm:h-16 sm:w-16">
                  <CheckCircle2 className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
                </div>

                <h2 className="text-xl font-bold text-white sm:text-3xl">
                  أهلاً بيك يا {firstName} في{" "}
                  <span
                    dir="ltr"
                    className="inline-block whitespace-nowrap font-latin text-[#FDC903]"
                  >
                    Gen Z Startup
                  </span>
                </h2>

                {success.launchTargets ? (
                  (() => {
                    const targets = success.launchTargets;
                    const useDirectAppLink = Boolean(
                      success.clientEnv.isMobile && targets.appDeepLink,
                    );
                    const primaryHref =
                      useDirectAppLink && targets.appDeepLink
                        ? targets.appDeepLink
                        : targets.cleanWebUrl;

                    return (
                      <>
                        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-300 sm:text-base">
                          {success.inviteMatchedGovernorate ? (
                            <>
                              تم تسجيل بياناتك بنجاح! تقدر تدخل جروب محافظة{" "}
                              <span className="font-bold text-[#FDC903]">
                                {success.governorateName}
                              </span>{" "}
                              في تطبيق{" "}
                              <span
                                dir="ltr"
                                className="font-latin font-semibold text-white"
                              >
                                {platformLabel}
                              </span>{" "}
                              مباشرة من الزر اللي تحت.
                            </>
                          ) : (
                            <>
                              تم تسجيل بياناتك بنجاح. تقدر تدخل جروب{" "}
                              <span
                                dir="ltr"
                                className="font-latin font-semibold text-white"
                              >
                                {platformLabel}
                              </span>{" "}
                              الرئيسي للمجتمع دلوقتي لحين ربط جروب{" "}
                              <span className="font-semibold text-[#FDC903]">
                                {success.governorateName}
                              </span>
                              .
                            </>
                          )}
                        </p>

                        <div className="mt-6 flex flex-col items-center gap-3 sm:mt-7">
                          <a
                            href={primaryHref}
                            target={useDirectAppLink ? undefined : "_blank"}
                            rel={
                              useDirectAppLink
                                ? undefined
                                : "noopener noreferrer"
                            }
                            onClick={handlePrimaryJoinClick}
                            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#FDC903] px-5 py-3.5 text-base font-bold text-[#000B27] shadow-[0_0_32px_rgba(253,201,3,0.34)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-[#FFD93D] active:scale-[0.98] sm:w-auto sm:min-w-[280px] sm:px-6 sm:py-4"
                          >
                            <MessageCircle
                              className="h-5 w-5"
                              aria-hidden="true"
                            />
                            <span>
                              {useDirectAppLink
                                ? success.inviteMatchedGovernorate
                                  ? `افتح واتساب — جروب ${success.governorateName}`
                                  : "افتح تطبيق واتساب دلوقتي"
                                : success.inviteMatchedGovernorate
                                  ? `ادخل جروب ${success.governorateName} دلوقتي`
                                  : `ادخل جروب ${platformLabel} دلوقتي`}
                            </span>
                            {useDirectAppLink ? (
                              <ArrowUpLeft
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            ) : (
                              <ExternalLink
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                          </a>

                          <div className="flex flex-wrap items-center justify-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void handleCopyInviteLink()}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903]"
                            >
                              {copiedInvite ? (
                                <>
                                  <Check
                                    className="h-3.5 w-3.5 text-emerald-400"
                                    aria-hidden="true"
                                  />
                                  <span className="text-emerald-300">
                                    تم نسخ رابط الجروب
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Copy
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>نسخ رابط الجروب</span>
                                </>
                              )}
                            </button>

                            {targets.appDeepLink && (
                              <a
                                href={
                                  useDirectAppLink
                                    ? targets.cleanWebUrl
                                    : targets.appDeepLink
                                }
                                target={useDirectAppLink ? "_blank" : undefined}
                                rel={
                                  useDirectAppLink
                                    ? "noopener noreferrer"
                                    : undefined
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                              >
                                <span>
                                  {useDirectAppLink
                                    ? "رابط الويب البديل"
                                    : "فتح في تطبيق واتساب"}
                                </span>
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </a>
                            )}
                          </div>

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
                              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
                                <span>
                                  {useDirectAppLink
                                    ? `جاري فتح تطبيق واتساب خلال ${countdown} ثوانٍ...`
                                    : `جاري تحويلك تلقائياً خلال ${countdown} ثوانٍ...`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setAutoRedirectEnabled(false)}
                                  className="rounded-md px-1.5 py-1 font-medium text-white underline underline-offset-4 hover:text-[#FDC903]"
                                >
                                  إلغاء التحويل التلقائي
                                </button>
                              </div>
                            </div>
                          ) : appHandoffPending ? (
                            <p className="mt-1 max-w-sm rounded-xl border border-amber-400/25 bg-amber-400/[0.08] px-3.5 py-2.5 text-xs leading-6 text-amber-100">
                              لو تطبيق واتساب ما فتحش تلقائياً، اضغط الزر
                              الأصفر فوق لفتحه مباشرة أو انسخ رابط الجروب وافتحه
                              من داخل واتساب.
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-slate-400">
                              تم إيقاف التحويل التلقائي — اضغط الزر فوق وقت ما
                              تحب.
                            </p>
                          )}

                          {success.clientEnv.isInAppBrowser && (
                            <p className="max-w-sm rounded-xl border border-sky-400/25 bg-sky-400/[0.08] px-3.5 py-2.5 text-xs leading-6 text-sky-100">
                              تنبيه: متصفح فيسبوك أو إنستغرام الداخلي بيحوّل
                              روابط واتساب لـ Google Play أحياناً. انسخ الرابط
                              بالزر اللي فوق أو افتح الصفحة في متصفح Chrome أو
                              Safari.
                            </p>
                          )}
                        </div>
                      </>
                    );
                  })()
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
                      هيتواصل معاك ويبعتلك رابط جروب محافظة{" "}
                      <span className="font-semibold text-[#FDC903]">
                        {success.governorateName}
                      </span>{" "}
                      على الواتساب قريباً.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-6 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:text-[#FDC903] sm:mt-8"
                >
                  تسجيل عضو آخر
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-6 text-center sm:mb-8 sm:text-right">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#FDC903]/25 bg-[#FDC903]/10 px-3 py-1 text-xs font-medium text-[#FFD93D]">
                    <Sparkles
                      className="h-3.5 w-3.5 text-[#FDC903]"
                      aria-hidden="true"
                    />
                    <span>خطوة واحدة للانضمام</span>
                  </div>
                  <h2 className="text-xl font-bold leading-snug text-white sm:text-3xl">
                    سجّل بياناتك وادخل الجروب
                  </h2>
                  <p className="mt-1.5 text-xs leading-6 text-slate-300 sm:mt-2 sm:text-sm">
                    املأ البيانات الأساسية دي وهتتحول فوراً لجروب المجتمع.
                  </p>
                </div>

                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-4 sm:space-y-5"
                >
                  <div>
                    <label
                      htmlFor="fullName"
                      className="mb-1.5 block text-sm font-medium text-slate-100 sm:mb-2"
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
                      className="min-h-[48px] w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-3 text-base text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25 sm:px-4 sm:text-sm"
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

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
                    <div className="min-w-0 md:col-span-5">
                      <label
                        htmlFor="email"
                        className="mb-1.5 block text-sm font-medium text-slate-100 sm:mb-2"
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
                        className="min-h-[48px] w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-3 text-left font-latin text-base text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25 sm:px-4 sm:text-sm"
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

                    <div className="min-w-0 md:col-span-7">
                      <label
                        htmlFor="whatsapp"
                        className="mb-1.5 block text-sm font-medium text-slate-100 sm:mb-2"
                      >
                        رقم الواتساب (بكود الدولة){" "}
                        <span className="text-[#FDC903]">*</span>
                      </label>
                      <div
                        dir="ltr"
                        className={`flex min-h-[48px] items-stretch overflow-hidden rounded-xl border bg-[#020D2B] transition-colors focus-within:ring-2 ${
                          errors.whatsapp
                            ? "border-rose-500/60 focus-within:border-rose-400 focus-within:ring-rose-500/20"
                            : phonePreview?.ok
                              ? "border-emerald-500/50 focus-within:border-[#FDC903] focus-within:ring-[#FDC903]/25"
                              : "border-white/12 focus-within:border-[#FDC903] focus-within:ring-[#FDC903]/25"
                        }`}
                      >
                        <div className="relative flex shrink-0 items-center border-r border-white/10 bg-[#04143D]/70 px-2.5 text-white sm:px-3">
                          <span className="pointer-events-none flex items-center gap-1 font-latin text-xs font-semibold sm:gap-1.5 sm:text-sm">
                            <span aria-hidden="true">
                              {selectedCountryMeta.flag}
                            </span>
                            <span className="text-[#FDC903]">
                              {selectedCountryMeta.dialCode}
                            </span>
                            <ChevronDown
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                          </span>
                          <select
                            id="countryCode"
                            name="countryCode"
                            aria-label="كود الدولة"
                            suppressHydrationWarning
                            value={countryCode}
                            onChange={(event) => {
                              setCountryCode(
                                event.target.value as PhoneCountryChoice,
                              );
                              if (errors.whatsapp) {
                                setErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.whatsapp;
                                  return next;
                                });
                              }
                            }}
                            className="absolute inset-0 h-full w-full cursor-pointer bg-[#04143D] text-base text-white opacity-0 sm:text-sm"
                          >
                            {PHONE_COUNTRIES.map((country) => (
                              <option
                                key={country.code}
                                value={country.code}
                                className="bg-[#04143D] text-white"
                              >
                                {country.flag} {country.nameAr} (
                                {country.dialCode})
                              </option>
                            ))}
                          </select>
                        </div>

                        <input
                          id="whatsapp"
                          name="whatsapp"
                          type="tel"
                          dir="ltr"
                          inputMode="tel"
                          suppressHydrationWarning
                          required
                          autoComplete="tel"
                          placeholder={selectedCountryMeta.example}
                          value={form.whatsapp}
                          onChange={(event) =>
                            handleWhatsappChange(event.target.value)
                          }
                          aria-invalid={Boolean(errors.whatsapp)}
                          aria-describedby={
                            errors.whatsapp ? "whatsapp-error" : "whatsapp-hint"
                          }
                          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-left font-latin text-base text-white placeholder:text-slate-400 focus:outline-none sm:px-3.5 sm:text-sm"
                        />
                      </div>

                      {errors.whatsapp ? (
                        <p
                          id="whatsapp-error"
                          role="alert"
                          className="animate-error-in mt-1.5 text-xs text-rose-400"
                        >
                          {errors.whatsapp}
                        </p>
                      ) : phonePreview?.ok ? (
                        <p
                          id="whatsapp-hint"
                          className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-emerald-400"
                        >
                          <span>رقم واتساب صحيح ✓</span>
                          <span
                            dir="ltr"
                            className="font-latin font-semibold text-emerald-300"
                          >
                            {phonePreview.e164}
                          </span>
                        </p>
                      ) : phonePreview && !phonePreview.ok ? (
                        <p
                          id="whatsapp-hint"
                          className="mt-1.5 text-xs text-amber-300/90"
                        >
                          أكمل الرقم ({selectedCountryMeta.nameAr}: مثال{" "}
                          <span dir="ltr" className="font-latin">
                            {selectedCountryMeta.example}
                          </span>
                          )
                        </p>
                      ) : (
                        <p
                          id="whatsapp-hint"
                          className="mt-1.5 text-xs text-slate-400"
                        >
                          اختر كود الدولة واكتب رقمك (مثال:{" "}
                          <span dir="ltr" className="font-latin">
                            {selectedCountryMeta.example}
                          </span>
                          )
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="governorate"
                      className="mb-1.5 block text-sm font-medium text-slate-100 sm:mb-2"
                    >
                      المحافظة (لتوجيهك لجروب محافظتك مباشرة){" "}
                      <span className="text-[#FDC903]">*</span>
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#FDC903]"
                        aria-hidden="true"
                      />
                      <select
                        id="governorate"
                        name="governorate"
                        suppressHydrationWarning
                        required
                        value={form.governorate}
                        onChange={(event) =>
                          updateField(
                            "governorate",
                            event.target.value as GovernorateCode | "",
                          )
                        }
                        aria-invalid={Boolean(errors.governorate)}
                        aria-describedby={
                          errors.governorate ? "governorate-error" : undefined
                        }
                        className={`min-h-[48px] w-full cursor-pointer appearance-none rounded-xl border bg-[#020D2B] py-3 pr-10 pl-10 text-base transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25 sm:text-sm ${
                          form.governorate ? "text-white" : "text-slate-400"
                        } ${
                          errors.governorate
                            ? "border-rose-500/60"
                            : "border-white/12"
                        }`}
                      >
                        <option value="" className="bg-[#04143D] text-slate-400">
                          -- اختر محافظتك الحالية --
                        </option>
                        {EGYPT_GOVERNORATES.map((gov) => (
                          <option
                            key={gov.code}
                            value={gov.code}
                            className="bg-[#04143D] text-white"
                          >
                            {gov.nameAr}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                    {errors.governorate && (
                      <p
                        id="governorate-error"
                        role="alert"
                        className="animate-error-in mt-1.5 text-xs text-rose-400"
                      >
                        {errors.governorate}
                      </p>
                    )}
                  </div>

                  <fieldset>
                    <legend className="mb-2 block text-sm font-medium text-slate-100 sm:mb-2.5">
                      حالة المشروع الحالية{" "}
                      <span className="text-[#FDC903]">*</span>
                    </legend>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {PROJECT_STAGES.map((stageOption) => {
                        const isSelected = form.stage === stageOption.value;
                        return (
                          <label
                            key={stageOption.value}
                            className={`relative flex min-h-[60px] cursor-pointer flex-col justify-between overflow-hidden rounded-xl border p-3.5 transition-all duration-200 sm:p-4 ${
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
                            <p className="mt-1 text-xs leading-5 text-slate-300">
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
                    <div className="mb-1.5 flex items-start justify-between gap-2 sm:mb-2">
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
                        className="shrink-0 pt-0.5 font-latin text-xs text-slate-400"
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
                      className="w-full resize-none rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-3 text-base leading-6 text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25 sm:px-4 sm:text-sm"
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
                    className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FDC903] px-5 py-3.5 text-base font-bold text-[#000B27] shadow-[0_0_32px_rgba(253,201,3,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFD93D] hover:shadow-[0_0_44px_rgba(253,201,3,0.45)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-70 sm:px-6 sm:py-4"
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

"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import logoImg from "@/assets/logo.png";
import { useIsClient } from "@/lib/use-is-client";

export function LoginForm() {
  const router = useRouter();
  const isClient = useIsClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isClient) {
    return (
      <div className="w-full max-w-md rounded-3xl border border-white/12 bg-[#04143D]/90 p-8 text-center text-sm text-slate-300 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
        جاري تجهيز صفحة تسجيل الدخول...
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("أدخل البريد الإلكتروني وكلمة المرور.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };

      if (!response.ok || !data.ok) {
        setError(data.message ?? "بيانات الدخول غير صحيحة.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالسيرفر. تأكد من تشغيل النظام.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/12 bg-[#04143D]/90 p-6 shadow-[0_28px_90px_rgba(0,0,0,0.65)] sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-transparent via-[#FDC903]/80 to-transparent"
      />

      <div className="mb-8 text-center">
        <Image
          src={logoImg}
          alt="Gen Z Startup"
          preload
          className="mx-auto mb-4 h-12 w-auto object-contain"
        />
        <h1 className="text-2xl font-bold text-white">نظام إدارة المجتمع</h1>
        <p className="mt-2 text-sm text-slate-300">
          سجّل دخولك للوصول إلى لوحة الإدارة ومتابعة الأعضاء.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-2 block text-sm font-medium text-slate-100"
          >
            البريد الإلكتروني
          </label>
          <input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            placeholder="admin@genzstartup.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-4 py-3 text-left text-sm text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-2 block text-sm font-medium text-slate-100"
          >
            كلمة المرور
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              dir="ltr"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-3 pr-4 pl-11 text-left text-sm text-white placeholder:text-slate-400 transition-colors focus:border-[#FDC903] focus:outline-none focus:ring-2 focus:ring-[#FDC903]/25"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
              }
              className="absolute inset-y-0 left-0 flex items-center px-3.5 text-slate-400 hover:text-white"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FDC903] px-6 py-3.5 text-sm font-bold text-[#000B27] shadow-[0_0_28px_rgba(253,201,3,0.3)] transition-all hover:bg-[#FFD93D] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>جاري التحقق...</span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>تسجيل الدخول</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}

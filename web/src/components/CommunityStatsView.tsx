"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownLeft, Lightbulb, Rocket, Users } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

export interface PublicCommunityStats {
  totalMembers: number;
  approvedMembers: number;
  activeProjects: number;
  byStage: {
    idea: number;
    mvp: number;
    live: number;
  };
}

function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState(value);
  const prevValueRef = useRef(value);
  const hasAnimatedInitialRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedMotion =
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      prevValueRef.current = value;
      const id = window.requestAnimationFrame(() => setDisplay(value));
      return () => window.cancelAnimationFrame(id);
    }

    let frameId = 0;
    const animateToTarget = (fromValue: number, toValue: number) => {
      const duration = 550;
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(Math.round(fromValue + (toValue - fromValue) * eased));
        if (progress < 1) {
          frameId = window.requestAnimationFrame(tick);
        }
      };
      frameId = window.requestAnimationFrame(tick);
    };

    if (hasAnimatedInitialRef.current) {
      const from = prevValueRef.current;
      prevValueRef.current = value;
      animateToTarget(from, value);
      return () => {
        if (frameId) window.cancelAnimationFrame(frameId);
      };
    }

    if (value <= 0) {
      prevValueRef.current = 0;
      const id = window.requestAnimationFrame(() => setDisplay(0));
      return () => window.cancelAnimationFrame(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedInitialRef.current) {
          return;
        }
        hasAnimatedInitialRef.current = true;
        prevValueRef.current = value;
        observer.disconnect();
        animateToTarget(0, value);
      },
      { threshold: 0.3 },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [value]);

  return (
    <span ref={ref} dir="ltr" className="font-latin tabular-nums">
      {display.toLocaleString("en-US")}
    </span>
  );
}

export function CommunityStatsView({
  stats: initialStats,
}: {
  stats: PublicCommunityStats | null;
}) {
  const [stats, setStats] = useState<PublicCommunityStats | null>(initialStats);

  useEffect(() => {
    let cancelled = false;

    async function refreshStats() {
      try {
        const res = await fetch("/api/stats?fresh=1", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          stats?: PublicCommunityStats;
        };
        if (!cancelled && data.ok && data.stats) {
          setStats(data.stats);
        }
      } catch {
        // Keep current state silently if backend is temporarily unreachable
      }
    }

    if (!initialStats) {
      void refreshStats();
    }

    const onMemberRegistered = () => {
      void refreshStats();
    };
    window.addEventListener("genz:member-registered", onMemberRegistered);

    return () => {
      cancelled = true;
      window.removeEventListener("genz:member-registered", onMemberRegistered);
    };
  }, [initialStats]);

  const total = stats?.totalMembers ?? 0;
  const activeProjects = stats?.activeProjects ?? 0;
  const ideaCount = stats?.byStage.idea ?? 0;
  const mvpCount = stats?.byStage.mvp ?? 0;
  const liveCount = stats?.byStage.live ?? 0;

  const stageTotal = Math.max(1, ideaCount + mvpCount + liveCount);
  const ideaPct = stats ? Math.round((ideaCount / stageTotal) * 100) : 0;
  const mvpPct = stats ? Math.round((mvpCount / stageTotal) * 100) : 0;
  const livePct = stats ? Math.max(0, 100 - ideaPct - mvpPct) : 0;

  const cards = [
    {
      label: "الأعضاء المسجلين",
      value: stats ? total : null,
      hint:
        total > 0
          ? "مؤسسين ورواد أعمال مسجلين في المجتمع"
          : "كن من أوائل الأعضاء المؤسسين",
      icon: Users,
      accentClass: "text-[#FDC903] border-[#FDC903]/25 bg-[#FDC903]/12",
    },
    {
      label: "مشاريع MVP و Startups",
      value: stats ? activeProjects : null,
      hint: "أعضاء شغالين على منتج أو شركة ناشئة قائمة",
      icon: Rocket,
      accentClass: "text-sky-300 border-sky-400/25 bg-sky-400/12",
    },
    {
      label: "أفكار في بداية الطريق",
      value: stats ? ideaCount : null,
      hint: "رواد أعمال بيستكشفوا السوق ويبنوا أول خطوة",
      icon: Lightbulb,
      accentClass: "text-emerald-300 border-emerald-400/25 bg-emerald-400/12",
    },
  ];

  return (
    <section id="community" className="section-defer py-10 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#04143D]/75 p-5 sm:p-8 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#FDC903]/60 to-transparent"
            />

            <div className="mb-7 flex flex-col items-start justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FDC903]/25 bg-[#FDC903]/10 px-3 py-1 text-xs font-medium text-[#FFD93D]">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FDC903] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FDC903]" />
                  </span>
                  <span>إحصائيات حية من المجتمع</span>
                </div>
                <h2 className="text-xl font-bold text-white sm:text-3xl">
                  مجتمع بيكبر بأعضائه يوم بعد يوم
                </h2>
              </div>

              <a
                href="#register"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FDC903] transition-colors hover:text-[#FFD93D]"
              >
                <span>احجز مكانك معاهم</span>
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {cards.map((card, index) => {
                const Icon = card.icon;
                const isLast = index === cards.length - 1;
                return (
                  <div
                    key={card.label}
                    className={`rounded-2xl border border-white/10 bg-[#020D2B]/90 p-5 ${
                      isLast ? "sm:col-span-2 lg:col-span-1" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-300">
                        {card.label}
                      </span>
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${card.accentClass}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    <p className="mt-4 text-3xl font-bold text-white sm:text-4xl">
                      {card.value !== null ? (
                        <AnimatedNumber value={card.value} />
                      ) : (
                        <span dir="ltr" className="font-latin text-slate-400">
                          --
                        </span>
                      )}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-slate-400">
                      {card.hint}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-white/10 bg-[#020D2B]/70 p-4 sm:mt-6 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span className="font-semibold text-white">
                  توزيع مراحل المشاريع داخل المجتمع
                </span>
                {stats ? (
                  <span>
                    {total > 0
                      ? `بناءً على ${total} عضو مسجّل`
                      : "سيظهر التوزيع تلقائياً مع أول تسجيلات"}
                  </span>
                ) : (
                  <span>يتحدث تلقائياً عند الاتصال بقاعدة البيانات</span>
                )}
              </div>

              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                {total > 0 ? (
                  <>
                    <div
                      style={{ width: `${ideaPct}%` }}
                      className="bg-emerald-400 transition-all duration-500"
                      title={`أفكار: ${ideaPct}%`}
                    />
                    <div
                      style={{ width: `${mvpPct}%` }}
                      className="bg-[#FDC903] transition-all duration-500"
                      title={`MVP: ${mvpPct}%`}
                    />
                    <div
                      style={{ width: `${livePct}%` }}
                      className="bg-sky-400 transition-all duration-500"
                      title={`Startup قائم: ${livePct}%`}
                    />
                  </>
                ) : (
                  <div className="h-full w-full bg-gradient-to-l from-[#FDC903]/30 via-sky-400/20 to-emerald-400/25" />
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>أفكار ({total > 0 ? `${ideaPct}%` : ideaCount})</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#FDC903]" />
                  <span>
                    شغالين على MVP ({total > 0 ? `${mvpPct}%` : mvpCount})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  <span>
                    Startup قائم ({total > 0 ? `${livePct}%` : liveCount})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

export function CommunityStatsSkeleton() {
  return (
    <section
      id="community"
      aria-busy="true"
      aria-label="جاري تحميل إحصائيات المجتمع"
      className="section-defer py-10 sm:py-16"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#04143D]/75 p-5 sm:p-8 lg:p-10">
          <div className="mb-7 flex flex-col items-start justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end">
            <div className="space-y-3">
              <div className="skeleton-shimmer h-6 w-40 rounded-full" />
              <div className="skeleton-shimmer h-8 w-64 rounded-xl sm:w-80" />
            </div>
            <div className="skeleton-shimmer h-5 w-32 rounded-lg" />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`rounded-2xl border border-white/10 bg-[#020D2B]/90 p-5 ${
                  idx === 2 ? "sm:col-span-2 lg:col-span-1" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="skeleton-shimmer h-4 w-28 rounded-md" />
                  <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
                </div>
                <div className="skeleton-shimmer mt-5 h-9 w-20 rounded-lg" />
                <div className="skeleton-shimmer mt-3 h-3.5 w-44 rounded-md" />
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-[#020D2B]/70 p-4 sm:mt-6 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="skeleton-shimmer h-4 w-44 rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-28 rounded-md" />
            </div>
            <div className="skeleton-shimmer h-2.5 w-full rounded-full" />
            <div className="mt-3 flex flex-wrap gap-5">
              <div className="skeleton-shimmer h-3.5 w-20 rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-28 rounded-md" />
              <div className="skeleton-shimmer h-3.5 w-24 rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import {
  ArrowUpLeft,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Percent,
  Rocket,
  Users,
  XCircle,
} from "lucide-react";
import type {
  CommunityMember,
  MemberStatus,
  MembersSummary,
} from "@/lib/backend";
import { OverviewSkeleton } from "@/components/Skeletons";
import { STAGE_LABELS, STATUS_META } from "@/lib/constants";

function formatShortDayLabel(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

export function OverviewSection({
  summary,
  recentMembers,
  isLoading = false,
  canManageMembers = true,
  onOpenMembersFilter,
  onSelectMember,
  onQuickApprove,
}: {
  summary: MembersSummary | undefined;
  recentMembers: CommunityMember[];
  isLoading?: boolean;
  canManageMembers?: boolean;
  onOpenMembersFilter: (status: "all" | MemberStatus) => void;
  onSelectMember: (member: CommunityMember) => void;
  onQuickApprove: (memberId: string) => void;
}) {
  if (!summary && isLoading) {
    return <OverviewSkeleton />;
  }

  const total = summary?.totalAll ?? 0;
  const newCount = summary?.newCount ?? 0;
  const approvedCount = summary?.approvedCount ?? 0;
  const rejectedCount = summary?.rejectedCount ?? 0;
  const last7Days = summary?.last7DaysCount ?? 0;
  const approvalRate = summary?.approvalRate ?? 0;

  const latestQueue = summary?.recentMembers ?? recentMembers;
  const dailyTrend = summary?.dailyRegistrations ?? [];
  const maxDailyCount = Math.max(1, ...dailyTrend.map((d) => d.count));
  const last14DaysTotal = dailyTrend.reduce((acc, d) => acc + d.count, 0);

  const ideaCount = summary?.byStage.idea ?? 0;
  const mvpCount = summary?.byStage.mvp ?? 0;
  const liveCount = summary?.byStage.live ?? 0;
  const stageTotal = Math.max(1, ideaCount + mvpCount + liveCount);

  const stageBars = [
    {
      key: "idea",
      label: STAGE_LABELS.idea,
      count: ideaCount,
      pct: total > 0 ? Math.round((ideaCount / stageTotal) * 100) : 0,
      barClass: "bg-emerald-400",
    },
    {
      key: "mvp",
      label: STAGE_LABELS.mvp,
      count: mvpCount,
      pct: total > 0 ? Math.round((mvpCount / stageTotal) * 100) : 0,
      barClass: "bg-[#FDC903]",
    },
    {
      key: "live",
      label: STAGE_LABELS.live,
      count: liveCount,
      pct: total > 0 ? Math.round((liveCount / stageTotal) * 100) : 0,
      barClass: "bg-sky-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3 xl:grid-cols-6">
        <button
          type="button"
          onClick={() => onOpenMembersFilter("all")}
          className="cursor-pointer rounded-2xl border border-white/10 bg-[#04143D]/80 p-4 text-right transition-colors hover:border-[#FDC903]/45"
        >
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs">إجمالي الطلبات</span>
            <Users className="h-4 w-4 text-[#FDC903]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-white">
            {total}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenMembersFilter("new")}
          className="cursor-pointer rounded-2xl border border-sky-400/25 bg-[#04143D]/80 p-4 text-right transition-colors hover:border-sky-400/60"
        >
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs">بانتظار المراجعة</span>
            <Clock className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-sky-300">
            {newCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenMembersFilter("approved")}
          className="cursor-pointer rounded-2xl border border-white/10 bg-[#04143D]/80 p-4 text-right transition-colors hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs">أعضاء مقبولون</span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-emerald-300">
            {approvedCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenMembersFilter("rejected")}
          className="cursor-pointer rounded-2xl border border-white/10 bg-[#04143D]/80 p-4 text-right transition-colors hover:border-rose-400/50"
        >
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs">مرفوضون</span>
            <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-rose-300">
            {rejectedCount}
          </p>
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs">آخر 7 أيام</span>
            <CalendarClock
              className="h-4 w-4 text-[#FDC903]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-[#FFD93D]">
            {last7Days}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs">نسبة القبول</span>
            <Percent className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-white">
            {approvalRate}%
          </p>
        </div>
      </div>

      {/* Daily Registration Growth Chart */}
      {dailyTrend.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3
                className="h-4 w-4 text-[#FDC903]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-bold text-white">
                  نمو التسجيلات خلال آخر 14 يوماً
                </h2>
                <p className="text-xs text-slate-400">
                  متابعة التفاعل اليومي بتوقيت القاهرة
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="rounded-full border border-[#FDC903]/30 bg-[#FDC903]/10 px-3 py-1 font-semibold text-[#FFD93D]">
                إجمالي الفترة: {last14DaysTotal} عضو
              </span>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto pb-1">
            <div
              dir="ltr"
              style={{
                gridTemplateColumns: `repeat(${dailyTrend.length}, minmax(0, 1fr))`,
              }}
              className="grid min-w-[460px] items-end gap-1.5 sm:min-w-0 sm:gap-2.5"
            >
            {dailyTrend.map((day, idx) => {
              const heightPct =
                day.count > 0
                  ? Math.max(14, Math.round((day.count / maxDailyCount) * 100))
                  : 6;
              const isToday = idx === dailyTrend.length - 1;
              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.count} مسجل`}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="h-4 font-latin text-[10px] font-bold text-[#FFD93D]">
                    {day.count > 0 ? day.count : ""}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-lg bg-[#020D2B]/70 p-0.5">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-md transition-all duration-500 ${
                        day.count > 0
                          ? isToday
                            ? "bg-gradient-to-t from-[#FDC903] to-amber-300 shadow-[0_0_12px_rgba(253,201,3,0.35)]"
                            : "bg-gradient-to-t from-sky-500/80 to-[#FDC903]/90"
                          : "bg-white/[0.06]"
                      }`}
                    />
                  </div>
                  <span
                    className={`font-latin text-[10px] ${
                      isToday
                        ? "font-bold text-[#FDC903]"
                        : "text-slate-400"
                    }`}
                  >
                    {formatShortDayLabel(day.date)}
                  </span>
                </div>
              );
            })}
            </div>
          </div>
        </section>
      )}

      {/* Stage Breakdown & Recent Queue */}
      <div className="grid gap-5 lg:grid-cols-5">
        {/* Stage Breakdown */}
        <section className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                توزيع مراحل المشاريع
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                تحليل نوعية المؤسسين المسجلين
              </p>
            </div>
            <Rocket className="h-5 w-5 text-[#FDC903]" aria-hidden="true" />
          </div>

          <div className="space-y-4">
            {stageBars.map((bar) => (
              <div key={bar.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{bar.label}</span>
                  <span dir="ltr" className="font-latin text-slate-300">
                    {bar.count} ({bar.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${bar.pct}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${bar.barClass}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Registrations */}
        <section className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                أحدث الطلبات الواردة
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                تحديث تلقائي لآخر الأعضاء بغض النظر عن فلاتر البحث
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenMembersFilter("all")}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#FDC903] hover:text-[#FFD93D]"
            >
              <span>عرض الكل</span>
              <ArrowUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {latestQueue.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              لا توجد طلبات مسجلة حتى الآن.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {latestQueue.slice(0, 6).map((member) => {
                const badge = STATUS_META[member.status];
                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectMember(member)}
                      className="min-w-0 flex-1 cursor-pointer text-right"
                    >
                      <p className="truncate text-sm font-semibold text-white hover:text-[#FDC903]">
                        {member.fullName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {STAGE_LABELS[member.stage]} •{" "}
                        <span dir="ltr" className="font-latin">
                          {member.whatsapp}
                        </span>
                      </p>
                    </button>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                      {canManageMembers && member.status === "new" && (
                        <button
                          type="button"
                          onClick={() => onQuickApprove(member.id)}
                          className="cursor-pointer rounded-lg border border-emerald-400/35 bg-emerald-400/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-400/20"
                        >
                          قبول سريع
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

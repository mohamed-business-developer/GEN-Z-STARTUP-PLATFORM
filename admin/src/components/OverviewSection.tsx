"use client";

import {
  ArrowUpLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Percent,
  Rocket,
  Users,
  XCircle,
} from "lucide-react";
import type {
  CommunityMember,
  MemberStatus,
  MembersSummary,
  ProjectStage,
} from "@/lib/backend";

const STAGE_LABELS: Record<ProjectStage, string> = {
  idea: "فكرة لسه في البداية",
  mvp: "شغال على MVP",
  live: "عندي Startup قائم",
};

const STATUS_BADGE: Record<MemberStatus, { label: string; cls: string }> = {
  new: {
    label: "جديد",
    cls: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  },
  approved: {
    label: "مقبول",
    cls: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  },
  rejected: {
    label: "مرفوض",
    cls: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  },
};

export function OverviewSection({
  summary,
  recentMembers,
  onOpenMembersFilter,
  onOpenMembersGovernorate,
  onSelectMember,
  onQuickApprove,
}: {
  summary: MembersSummary | undefined;
  recentMembers: CommunityMember[];
  onOpenMembersFilter: (status: "all" | MemberStatus) => void;
  onOpenMembersGovernorate?: (govCode: string) => void;
  onSelectMember: (member: CommunityMember) => void;
  onQuickApprove: (memberId: string) => void;
}) {
  const total = summary?.totalAll ?? 0;
  const newCount = summary?.newCount ?? 0;
  const approvedCount = summary?.approvedCount ?? 0;
  const rejectedCount = summary?.rejectedCount ?? 0;
  const last7Days = summary?.last7DaysCount ?? 0;
  const approvalRate = summary?.approvalRate ?? 0;

  const ideaCount = summary?.byStage.idea ?? 0;
  const mvpCount = summary?.byStage.mvp ?? 0;
  const liveCount = summary?.byStage.live ?? 0;
  const stageTotal = Math.max(1, ideaCount + mvpCount + liveCount);

  const stageBars = [
    {
      key: "idea",
      label: "فكرة لسه في البداية",
      count: ideaCount,
      pct: total > 0 ? Math.round((ideaCount / stageTotal) * 100) : 0,
      barClass: "bg-emerald-400",
    },
    {
      key: "mvp",
      label: "شغال على MVP",
      count: mvpCount,
      pct: total > 0 ? Math.round((mvpCount / stageTotal) * 100) : 0,
      barClass: "bg-[#FDC903]",
    },
    {
      key: "live",
      label: "عندي Startup قائم",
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
                راجع وقابل الطلبات الجديدة بسرعة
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

          {recentMembers.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              لا توجد طلبات مسجلة حتى الآن.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {recentMembers.slice(0, 5).map((member) => {
                const badge = STATUS_BADGE[member.status];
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
                        {member.governorateName} • {STAGE_LABELS[member.stage]} •{" "}
                        <span dir="ltr" className="font-latin">
                          {member.whatsapp}
                        </span>
                      </p>
                    </button>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>

                      {member.status === "new" && (
                        <button
                          type="button"
                          onClick={() => onQuickApprove(member.id)}
                          className="cursor-pointer rounded-lg bg-[#FDC903] px-2.5 py-1 text-xs font-bold text-[#000B27] hover:bg-[#FFD93D]"
                        >
                          قبول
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

      {/* Governorate Distribution */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#04143D]/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#FDC903]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-white">
              توزيع الأعضاء حسب المحافظات
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            أكثر المحافظات تسجيلاً في المجتمع
          </span>
        </div>

        {(summary?.byGovernorate ?? []).length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">
            لا توجد بيانات محافظات كافية للعرض حتى الآن.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(summary?.byGovernorate ?? []).map((item) => {
              const pct =
                total > 0 ? Math.round((item.count / total) * 100) : 0;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onOpenMembersGovernorate?.(item.code)}
                  className="group cursor-pointer rounded-xl border border-white/[0.07] bg-[#020D2B]/75 p-3 text-right transition-all hover:border-[#FDC903]/40 hover:bg-[#020D2B]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white group-hover:text-[#FDC903]">
                      {item.nameAr}
                    </span>
                    <span className="font-latin text-xs font-bold text-[#FDC903]">
                      {item.count}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#FDC903] to-sky-400 transition-all"
                      style={{ width: `${Math.max(8, pct)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 font-latin text-[10px] text-slate-400">
                    {pct}% من إجمالي المسجلين
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

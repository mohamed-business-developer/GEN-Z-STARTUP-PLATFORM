"use client";

import { useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  buildPersonalizedWhatsAppUrl,
  type CommunityMember,
  type CommunitySettings,
  type GovernorateGroup,
  type MemberSort,
  type MemberStatus,
  type MembersResponse,
  type ProjectStage,
} from "@/lib/backend";
import {
  formatArabicDate,
  GOVERNORATE_FALLBACK_LIST,
  STAGE_LABELS,
  STATUS_META,
} from "@/lib/constants";

export function MembersSection({
  isSuperAdmin = true,
  members,
  pagination,
  isLoading,
  hasData,
  searchInput,
  stageFilter,
  statusFilter,
  governorateFilter,
  sortOrder,
  governorates,
  settings,
  selectedIds,
  updatingId,
  isBulkWorking,
  confirmBulkDelete,
  onSearchChange,
  onStageChange,
  onStatusChange,
  onGovernorateChange,
  onSortChange,
  onResetFilters,
  onOpenAddMember,
  onSelectMember,
  onToggleRow,
  onToggleAll,
  onStatusUpdate,
  onBulkStatus,
  onConfirmBulkDeleteChange,
  onBulkDelete,
  onClearSelection,
  onPageChange,
}: {
  isSuperAdmin?: boolean;
  members: CommunityMember[];
  pagination: MembersResponse["pagination"] | undefined;
  isLoading: boolean;
  hasData: boolean;
  searchInput: string;
  stageFilter: "all" | ProjectStage;
  statusFilter: "all" | MemberStatus;
  governorateFilter: string;
  sortOrder: MemberSort;
  governorates: GovernorateGroup[];
  settings: CommunitySettings | null;
  selectedIds: string[];
  updatingId: string | null;
  isBulkWorking: boolean;
  confirmBulkDelete: boolean;
  onSearchChange: (value: string) => void;
  onStageChange: (value: "all" | ProjectStage) => void;
  onStatusChange: (value: "all" | MemberStatus) => void;
  onGovernorateChange: (value: string) => void;
  onSortChange: (value: MemberSort) => void;
  onResetFilters: () => void;
  onOpenAddMember: () => void;
  onSelectMember: (member: CommunityMember) => void;
  onToggleRow: (memberId: string) => void;
  onToggleAll: () => void;
  onStatusUpdate: (memberId: string, nextStatus: MemberStatus) => void;
  onBulkStatus: (nextStatus: MemberStatus) => void;
  onConfirmBulkDeleteChange: (confirm: boolean) => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
  onPageChange: (nextPage: number) => void;
}) {
  const allVisibleSelected =
    members.length > 0 && members.every((m) => selectedIds.includes(m.id));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    stageFilter !== "all" ||
    statusFilter !== "all" ||
    governorateFilter !== "all";

  const governorateSelectOptions = useMemo(
    () =>
      governorates.length > 0
        ? governorates.map((g) => ({
            code: g.code,
            label: `${g.nameAr} (${g.membersCount})`,
          }))
        : isSuperAdmin
          ? GOVERNORATE_FALLBACK_LIST.map((g) => ({
              code: g.code,
              label: g.nameAr,
            }))
          : [],
    [governorates, isSuperAdmin],
  );

  return (
    <>
      {/* Search, Filters & Manual Add */}
      <section className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                placeholder="ابحث بالاسم، البريد، الواتساب، نبذة المشروع، أو ملاحظات الإدارة..."
                value={searchInput}
                onChange={(event) => onSearchChange(event.target.value)}
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-2.5 pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:border-[#FDC903] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={onOpenAddMember}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FDC903] px-4 py-2.5 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.2)] transition-colors hover:bg-[#FFD93D] sm:text-sm"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>إضافة عضو</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <select
              aria-label="فلترة حسب مرحلة المشروع"
              value={stageFilter}
              onChange={(event) =>
                onStageChange(event.target.value as "all" | ProjectStage)
              }
              className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
            >
              <option value="all">كل المراحل</option>
              <option value="idea">فكرة لسه في البداية</option>
              <option value="mvp">شغال على MVP</option>
              <option value="live">عندي Startup قائم</option>
            </select>

            <select
              aria-label="فلترة حسب حالة العضو"
              value={statusFilter}
              onChange={(event) =>
                onStatusChange(event.target.value as "all" | MemberStatus)
              }
              className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
            >
              <option value="all">كل الحالات</option>
              <option value="new">جديد</option>
              <option value="approved">مقبول</option>
              <option value="rejected">مرفوض</option>
            </select>

            <select
              aria-label="فلترة حسب المحافظة"
              value={governorateFilter}
              onChange={(event) => onGovernorateChange(event.target.value)}
              className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
            >
              <option value="all">
                {isSuperAdmin ? "كل المحافظات" : "كل جروباتي"}
              </option>
              {isSuperAdmin && <option value="unspecified">غير محدد</option>}
              {governorateSelectOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="hidden h-4 w-4 text-slate-400 sm:block" />
              <select
                aria-label="ترتيب الأعضاء"
                value={sortOrder}
                onChange={(event) =>
                  onSortChange(event.target.value as MemberSort)
                }
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
              >
                <option value="newest">الأحدث تسجيلاً</option>
                <option value="oldest">الأقدم تسجيلاً</option>
                <option value="name">حسب الاسم (أ-ي)</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="col-span-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#020D2B] px-3 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903] sm:col-span-1"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مسح الفلاتر</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDC903]/35 bg-[#FDC903]/10 px-4 py-3">
          <span className="text-xs font-bold text-[#FFD93D] sm:text-sm">
            تم تحديد {selectedIds.length} عضو
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBulkWorking}
              onClick={() => onBulkStatus("approved")}
              className="cursor-pointer rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-400 disabled:opacity-60"
            >
              قبول المحدد
            </button>
            <button
              type="button"
              disabled={isBulkWorking}
              onClick={() => onBulkStatus("rejected")}
              className="cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-60"
            >
              رفض المحدد
            </button>

            {confirmBulkDelete ? (
              <>
                <button
                  type="button"
                  disabled={isBulkWorking}
                  onClick={onBulkDelete}
                  className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  تأكيد حذف ({selectedIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => onConfirmBulkDeleteChange(false)}
                  className="cursor-pointer rounded-xl border border-white/15 px-3 py-1.5 text-xs text-slate-200"
                >
                  إلغاء
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isBulkWorking}
                onClick={() => onConfirmBulkDeleteChange(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-[#020D2B] px-3 py-1.5 text-xs text-rose-300 hover:border-rose-400/45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف المحدد</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClearSelection}
              className="cursor-pointer px-2 py-1 text-xs text-slate-300 underline"
            >
              إلغاء التحديد
            </button>
          </div>
        </section>
      )}

      {/* Members Table / Cards */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#04143D]/80">
        {isLoading && hasData && (
          <div
            aria-hidden="true"
            className="h-0.5 w-full animate-pulse bg-gradient-to-l from-transparent via-[#FDC903] to-transparent"
          />
        )}
        {isLoading && !hasData ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-[#FDC903]" />
            <span>جاري تحميل الأعضاء...</span>
          </div>
        ) : members.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-semibold text-white">
              لا يوجد أعضاء مطابقين للبحث حالياً
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              جرب تغيير الفلاتر أو أضف عضواً جديداً من الزر بالأعلى.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div
              className={`hidden overflow-x-auto transition-opacity duration-150 md:block ${
                isLoading ? "opacity-65" : "opacity-100"
              }`}
            >
              <table className="w-full text-right text-sm">
                <thead className="border-b border-white/10 bg-[#020D2B]/65 text-xs text-slate-400">
                  <tr>
                    <th className="w-10 px-4 py-3.5">
                      <input
                        type="checkbox"
                        aria-label="تحديد كل الأعضاء في الصفحة"
                        checked={allVisibleSelected}
                        onChange={onToggleAll}
                        className="h-4 w-4 accent-[#FDC903]"
                      />
                    </th>
                    <th className="px-4 py-3.5 font-medium">العضو والمشروع</th>
                    <th className="px-4 py-3.5 font-medium">التواصل</th>
                    <th className="px-4 py-3.5 font-medium">المحافظة</th>
                    <th className="px-4 py-3.5 font-medium">المرحلة</th>
                    <th className="px-4 py-3.5 font-medium">الحالة</th>
                    <th className="px-4 py-3.5 font-medium">التاريخ</th>
                    <th className="px-4 py-3.5 font-medium">إدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {members.map((member) => {
                    const isBusy = updatingId === member.id;
                    const isChecked = selectedIds.includes(member.id);
                    const statusInfo = STATUS_META[member.status];
                    const waUrl = buildPersonalizedWhatsAppUrl(
                      member,
                      settings,
                      governorates,
                    );

                    return (
                      <tr
                        key={member.id}
                        className={`transition-colors hover:bg-white/[0.03] ${
                          isChecked ? "bg-[#FDC903]/[0.05]" : ""
                        }`}
                      >
                        <td className="px-4 py-4 align-top">
                          <input
                            type="checkbox"
                            aria-label={`تحديد ${member.fullName}`}
                            checked={isChecked}
                            onChange={() => onToggleRow(member.id)}
                            className="mt-1 h-4 w-4 accent-[#FDC903]"
                          />
                        </td>

                        <td className="max-w-xs px-4 py-4 align-top">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectMember(member)}
                              className="cursor-pointer font-semibold text-white hover:text-[#FDC903]"
                            >
                              {member.fullName}
                            </button>
                            {member.adminNotes && (
                              <span
                                title={member.adminNotes}
                                className="inline-flex items-center gap-1 rounded-md border border-[#FDC903]/30 bg-[#FDC903]/10 px-1.5 py-0.5 text-[10px] text-[#FFD93D]"
                              >
                                <FileText className="h-2.5 w-2.5" />
                                ملاحظة
                              </span>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-6 text-slate-400">
                            {member.projectBrief || "بدون نبذة مضافة"}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <p
                            dir="ltr"
                            className="font-latin text-left text-xs text-slate-200"
                          >
                            {member.email}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <span
                              dir="ltr"
                              className="font-latin text-xs text-slate-400"
                            >
                              {member.whatsapp}
                            </span>
                            {waUrl ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="إرسال رسالة ترحيب مخصصة على واتساب"
                                className="inline-flex items-center gap-1 rounded-md border border-[#FDC903]/30 bg-[#FDC903]/10 px-2 py-0.5 text-[11px] font-medium text-[#FFD93D] hover:bg-[#FDC903]/20"
                              >
                                <MessageCircle
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>ترحيب واتساب</span>
                              </a>
                            ) : (
                              <span className="rounded-md border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-300">
                                رقم غير مكتمل
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <button
                            type="button"
                            onClick={() =>
                              onGovernorateChange(member.governorate)
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FDC903]/25 bg-[#FDC903]/[0.08] px-2.5 py-1 text-xs font-medium text-[#FFD93D] transition-colors hover:border-[#FDC903]/50"
                          >
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            <span>{member.governorateName}</span>
                          </button>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <span className="inline-flex rounded-lg border border-white/12 bg-[#020D2B] px-2.5 py-1 text-xs text-slate-200">
                            {STAGE_LABELS[member.stage]}
                          </span>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <select
                            aria-label={`حالة ${member.fullName}`}
                            value={member.status}
                            disabled={isBusy}
                            onChange={(event) =>
                              onStatusUpdate(
                                member.id,
                                event.target.value as MemberStatus,
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium focus:outline-none ${statusInfo.badgeClass}`}
                          >
                            <option
                              value="new"
                              className="bg-[#04143D] text-white"
                            >
                              جديد
                            </option>
                            <option
                              value="approved"
                              className="bg-[#04143D] text-white"
                            >
                              مقبول
                            </option>
                            <option
                              value="rejected"
                              className="bg-[#04143D] text-white"
                            >
                              مرفوض
                            </option>
                          </select>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-400">
                          {formatArabicDate(member.createdAt)}
                        </td>

                        <td className="px-4 py-4 align-top">
                          <button
                            type="button"
                            onClick={() => onSelectMember(member)}
                            className="cursor-pointer rounded-lg border border-white/12 bg-[#020D2B] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903]"
                          >
                            تفاصيل
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div
              className={`divide-y divide-white/[0.06] transition-opacity duration-150 md:hidden ${
                isLoading ? "opacity-65" : "opacity-100"
              }`}
            >
              {members.map((member) => {
                const isBusy = updatingId === member.id;
                const isChecked = selectedIds.includes(member.id);
                const statusInfo = STATUS_META[member.status];
                const waUrl = buildPersonalizedWhatsAppUrl(
                  member,
                  settings,
                  governorates,
                );

                return (
                  <article key={member.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          aria-label={`تحديد ${member.fullName}`}
                          checked={isChecked}
                          onChange={() => onToggleRow(member.id)}
                          className="mt-1 h-4 w-4 accent-[#FDC903]"
                        />
                        <div>
                          <button
                            type="button"
                            onClick={() => onSelectMember(member)}
                            className="text-right font-semibold text-white hover:text-[#FDC903]"
                          >
                            {member.fullName}
                          </button>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {member.governorateName} •{" "}
                            {STAGE_LABELS[member.stage]}
                          </p>
                        </div>
                      </div>

                      <select
                        aria-label={`حالة ${member.fullName}`}
                        value={member.status}
                        disabled={isBusy}
                        onChange={(event) =>
                          onStatusUpdate(
                            member.id,
                            event.target.value as MemberStatus,
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium focus:outline-none ${statusInfo.badgeClass}`}
                      >
                        <option
                          value="new"
                          className="bg-[#04143D] text-white"
                        >
                          جديد
                        </option>
                        <option
                          value="approved"
                          className="bg-[#04143D] text-white"
                        >
                          مقبول
                        </option>
                        <option
                          value="rejected"
                          className="bg-[#04143D] text-white"
                        >
                          مرفوض
                        </option>
                      </select>
                    </div>

                    {member.projectBrief && (
                      <p className="text-xs leading-6 text-slate-300">
                        {member.projectBrief}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span dir="ltr" className="font-latin">
                        {member.email}
                      </span>
                      <div className="flex items-center gap-2">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FDC903]/30 bg-[#FDC903]/10 px-2.5 py-1 text-xs font-medium text-[#FFD93D]"
                          >
                            <MessageCircle
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>واتساب</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectMember(member)}
                          className="rounded-lg border border-white/12 bg-[#020D2B] px-2.5 py-1 text-xs font-medium text-[#FFD93D]"
                        >
                          تفاصيل
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-slate-300 sm:px-5">
                <span>
                  صفحة {pagination.page} من {pagination.totalPages} (إجمالي{" "}
                  {pagination.total})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1 || isLoading}
                    onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 text-slate-200 hover:bg-white/5 disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>السابق</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      pagination.page >= pagination.totalPages || isLoading
                    }
                    onClick={() => onPageChange(pagination.page + 1)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 text-slate-200 hover:bg-white/5 disabled:opacity-40"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}

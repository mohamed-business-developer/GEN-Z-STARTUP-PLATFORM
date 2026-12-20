"use client";

import { memo, useCallback, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Mail,
  MessageCircle,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { MembersRowsSkeleton } from "@/components/Skeletons";
import {
  buildPersonalizedWhatsAppUrl,
  type CommunityMember,
  type CommunitySettings,
  type FollowUpStatus,
  type MemberSort,
  type MemberStatus,
  type MembersResponse,
  type ModeratorOption,
  type ProjectStage,
  type WhatsAppTemplateKey,
} from "@/lib/backend";
import {
  FOLLOW_UP_META,
  FOLLOW_UP_OPTIONS,
  formatArabicDate,
  STAGE_LABELS,
  STATUS_META,
  WHATSAPP_TEMPLATE_OPTIONS,
} from "@/lib/constants";
import {
  preloadAddMemberModal,
  preloadMemberDetailDrawer,
} from "@/lib/preload";

function CopyValueButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={label}
      aria-label={label}
      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-[#020D2B] px-1.5 py-0.5 text-[10px] text-slate-300 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903]"
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3" aria-hidden="true" />
      )}
    </button>
  );
}

const MemberQuickActions = memo(function MemberQuickActions({
  member,
  settings,
  isBusy,
  isConfirmDelete,
  canManage,
  canOutreach,
  canDelete,
  onQuickPatch,
  onSelectMember,
  onRecordContact,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  member: CommunityMember;
  settings: CommunitySettings | null;
  isBusy: boolean;
  isConfirmDelete: boolean;
  canManage: boolean;
  canOutreach: boolean;
  canDelete: boolean;
  onQuickPatch: (
    memberId: string,
    patch: Partial<{
      status: MemberStatus;
      followUpStatus: FollowUpStatus;
    }>,
  ) => void;
  onSelectMember: (
    member: CommunityMember,
    tab?: "overview" | "outreach" | "activity",
  ) => void;
  onRecordContact: (
    memberId: string,
    channel: "whatsapp" | "email" | "note",
    templateKey?: WhatsAppTemplateKey,
    followUpStatus?: FollowUpStatus,
  ) => void;
  onRequestDelete: (memberId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (memberId: string) => void;
}) {
  const [waTemplate, setWaTemplate] = useState<WhatsAppTemplateKey>("welcome");
  const waUrl = useMemo(
    () => buildPersonalizedWhatsAppUrl(member, settings, waTemplate),
    [member, settings, waTemplate],
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {canManage && member.status === "new" && (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickPatch(member.id, { status: "approved" })}
            title="قبول فوري"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            <span>قبول</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onQuickPatch(member.id, { status: "rejected" })}
            title="رفض"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
          >
            <XCircle className="h-3 w-3" aria-hidden="true" />
            <span>رفض</span>
          </button>
        </>
      )}

      {canOutreach && waUrl && (
        <div className="inline-flex items-stretch overflow-hidden rounded-lg border border-[#FDC903]/30 bg-[#FDC903]/10">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              onRecordContact(member.id, "whatsapp", waTemplate)
            }
            title="إرسال رسالة واتساب وتسجيل التواصل"
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#FFD93D] transition-colors hover:bg-[#FDC903]/20"
          >
            <MessageCircle className="h-3 w-3" aria-hidden="true" />
            <span>واتساب</span>
          </a>
          <select
            aria-label={`اختيار قالب واتساب لـ ${member.fullName}`}
            value={waTemplate}
            onChange={(e) =>
              setWaTemplate(e.target.value as WhatsAppTemplateKey)
            }
            className="max-w-[78px] cursor-pointer border-r border-[#FDC903]/25 bg-[#04143D] px-1 py-1 text-[10px] text-slate-200 focus:outline-none"
          >
            {WHATSAPP_TEMPLATE_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {canOutreach && (
        <button
          type="button"
          onMouseEnter={preloadMemberDetailDrawer}
          onFocus={preloadMemberDetailDrawer}
          onClick={() => onSelectMember(member, "outreach")}
          title="إرسال إيميل مباشر للعضو"
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-400/12 px-2 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-400/20"
        >
          <Mail className="h-3 w-3" aria-hidden="true" />
          <span>إيميل</span>
        </button>
      )}

      <button
        type="button"
        onMouseEnter={preloadMemberDetailDrawer}
        onFocus={preloadMemberDetailDrawer}
        onClick={() => onSelectMember(member, "overview")}
        className="cursor-pointer rounded-lg border border-white/12 bg-[#020D2B] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903]"
      >
        تفاصيل
      </button>

      {canDelete &&
        (isConfirmDelete ? (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onConfirmDelete(member.id)}
              className="cursor-pointer rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
            >
              تأكيد الحذف
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="cursor-pointer rounded-lg border border-white/15 px-2 py-1 text-[10px] text-slate-300"
            >
              إلغاء
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRequestDelete(member.id)}
            aria-label={`حذف ${member.fullName}`}
            title="حذف العضو"
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-500/25 bg-[#020D2B] p-1.5 text-rose-300 transition-colors hover:bg-rose-500/15 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ))}
    </div>
  );
});

const MemberDesktopRow = memo(function MemberDesktopRow({
  member,
  settings,
  isBusy,
  isChecked,
  isConfirmDelete,
  canBulkSelect,
  canManage,
  canOutreach,
  canDelete,
  onToggleRow,
  onSelectMember,
  onTagChange,
  onQuickPatch,
  onRecordContact,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  member: CommunityMember;
  settings: CommunitySettings | null;
  isBusy: boolean;
  isChecked: boolean;
  isConfirmDelete: boolean;
  canBulkSelect: boolean;
  canManage: boolean;
  canOutreach: boolean;
  canDelete: boolean;
  onToggleRow: (memberId: string) => void;
  onSelectMember: (
    member: CommunityMember,
    tab?: "overview" | "outreach" | "activity",
  ) => void;
  onTagChange: (tag: string) => void;
  onQuickPatch: (
    memberId: string,
    patch: Partial<{
      status: MemberStatus;
      followUpStatus: FollowUpStatus;
    }>,
  ) => void;
  onRecordContact: (
    memberId: string,
    channel: "whatsapp" | "email" | "note",
    templateKey?: WhatsAppTemplateKey,
    followUpStatus?: FollowUpStatus,
  ) => void;
  onRequestDelete: (memberId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (memberId: string) => void;
}) {
  const statusInfo = STATUS_META[member.status];
  const followUpInfo = FOLLOW_UP_META[member.followUpStatus ?? "pending"];
  const createdLabel = useMemo(
    () => formatArabicDate(member.createdAt),
    [member.createdAt],
  );

  return (
    <tr
      className={`list-defer transition-colors hover:bg-white/[0.03] ${
        isChecked ? "bg-[#FDC903]/[0.05]" : ""
      }`}
    >
      {canBulkSelect && (
        <td className="px-3 py-4 align-top">
          <input
            type="checkbox"
            aria-label={`تحديد ${member.fullName}`}
            checked={isChecked}
            onChange={() => onToggleRow(member.id)}
            className="mt-1 h-4 w-4 accent-[#FDC903]"
          />
        </td>
      )}

      <td className="max-w-xs px-3 py-4 align-top">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onMouseEnter={preloadMemberDetailDrawer}
            onFocus={preloadMemberDetailDrawer}
            onClick={() => onSelectMember(member, "overview")}
            className="cursor-pointer font-semibold text-white hover:text-[#FDC903]"
          >
            {member.fullName}
          </button>
          <span className="rounded-md border border-white/10 bg-[#020D2B] px-1.5 py-0.5 text-[10px] text-slate-300">
            {STAGE_LABELS[member.stage]}
          </span>
          {member.adminNotes && (
            <span
              title={member.adminNotes}
              className="inline-flex items-center gap-0.5 rounded-md border border-[#FDC903]/30 bg-[#FDC903]/10 px-1.5 py-0.5 text-[10px] text-[#FFD93D]"
            >
              <FileText className="h-2.5 w-2.5" />
              ملاحظة
            </span>
          )}
        </div>

        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
          {member.projectBrief || "بدون نبذة مضافة"}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {member.assignedToName && (
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/25 bg-sky-400/10 px-1.5 py-0.5 text-[10px] text-sky-200">
              <UserCheck className="h-2.5 w-2.5" />
              {member.assignedToName}
            </span>
          )}
          {(member.tags ?? []).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTagChange(t)}
              className="cursor-pointer rounded-md border border-white/12 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-[#FDC903]/40 hover:text-[#FFD93D]"
            >
              #{t}
            </button>
          ))}
        </div>
      </td>

      <td className="px-3 py-4 align-top">
        <div className="flex items-center gap-1.5">
          <span
            dir="ltr"
            className="max-w-[170px] truncate font-latin text-left text-xs text-slate-200"
          >
            {member.email}
          </span>
          <CopyValueButton
            value={member.email}
            label={`نسخ بريد ${member.fullName}`}
          />
        </div>
        <div className="mt-1.5 flex items-center gap-1.5">
          <span dir="ltr" className="font-latin text-xs text-slate-400">
            {member.whatsapp}
          </span>
          <CopyValueButton
            value={member.whatsapp}
            label={`نسخ رقم ${member.fullName}`}
          />
        </div>
        <p className="mt-1 text-[10px] text-slate-500">{createdLabel}</p>
      </td>

      <td className="px-3 py-4 align-top">
        <select
          aria-label={`حالة ${member.fullName}`}
          value={member.status}
          disabled={isBusy || !canManage}
          onChange={(event) =>
            onQuickPatch(member.id, {
              status: event.target.value as MemberStatus,
            })
          }
          className={`rounded-lg border px-2.5 py-1 text-xs font-medium focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 ${statusInfo.badgeClass}`}
        >
          <option value="new" className="bg-[#04143D] text-white">
            جديد
          </option>
          <option value="approved" className="bg-[#04143D] text-white">
            مقبول
          </option>
          <option value="rejected" className="bg-[#04143D] text-white">
            مرفوض
          </option>
        </select>
      </td>

      <td className="px-3 py-4 align-top">
        <select
          aria-label={`حالة المتابعة لـ ${member.fullName}`}
          value={member.followUpStatus ?? "pending"}
          disabled={isBusy || !canManage}
          onChange={(event) =>
            onQuickPatch(member.id, {
              followUpStatus: event.target.value as FollowUpStatus,
            })
          }
          className={`rounded-lg border px-2 py-1 text-[11px] font-medium focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 ${followUpInfo.badgeClass}`}
        >
          {FOLLOW_UP_OPTIONS.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-[#04143D] text-white"
            >
              {opt.label}
            </option>
          ))}
        </select>
        {member.welcomeEmailSentAt && (
          <p className="mt-1 text-[10px] text-emerald-300">
            ✓ أُرسل إيميل الترحيب
          </p>
        )}
      </td>

      <td className="px-3 py-4 align-top">
        <MemberQuickActions
          member={member}
          settings={settings}
          isBusy={isBusy}
          isConfirmDelete={isConfirmDelete}
          canManage={canManage}
          canOutreach={canOutreach}
          canDelete={canDelete}
          onQuickPatch={onQuickPatch}
          onSelectMember={onSelectMember}
          onRecordContact={onRecordContact}
          onRequestDelete={onRequestDelete}
          onCancelDelete={onCancelDelete}
          onConfirmDelete={onConfirmDelete}
        />
      </td>
    </tr>
  );
});

const MemberMobileCard = memo(function MemberMobileCard({
  member,
  settings,
  isBusy,
  isChecked,
  isConfirmDelete,
  canBulkSelect,
  canManage,
  canOutreach,
  canDelete,
  onToggleRow,
  onSelectMember,
  onQuickPatch,
  onRecordContact,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  member: CommunityMember;
  settings: CommunitySettings | null;
  isBusy: boolean;
  isChecked: boolean;
  isConfirmDelete: boolean;
  canBulkSelect: boolean;
  canManage: boolean;
  canOutreach: boolean;
  canDelete: boolean;
  onToggleRow: (memberId: string) => void;
  onSelectMember: (
    member: CommunityMember,
    tab?: "overview" | "outreach" | "activity",
  ) => void;
  onQuickPatch: (
    memberId: string,
    patch: Partial<{
      status: MemberStatus;
      followUpStatus: FollowUpStatus;
    }>,
  ) => void;
  onRecordContact: (
    memberId: string,
    channel: "whatsapp" | "email" | "note",
    templateKey?: WhatsAppTemplateKey,
    followUpStatus?: FollowUpStatus,
  ) => void;
  onRequestDelete: (memberId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (memberId: string) => void;
}) {
  const statusInfo = STATUS_META[member.status];
  const followUpInfo = FOLLOW_UP_META[member.followUpStatus ?? "pending"];

  return (
    <article className="list-defer space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          {canBulkSelect && (
            <input
              type="checkbox"
              aria-label={`تحديد ${member.fullName}`}
              checked={isChecked}
              onChange={() => onToggleRow(member.id)}
              className="mt-1 h-4 w-4 accent-[#FDC903]"
            />
          )}
          <div>
            <button
              type="button"
              onMouseEnter={preloadMemberDetailDrawer}
              onFocus={preloadMemberDetailDrawer}
              onClick={() => onSelectMember(member, "overview")}
              className="text-right font-semibold text-white hover:text-[#FDC903]"
            >
              {member.fullName}
            </button>
            <p className="mt-0.5 text-xs text-slate-400">
              {STAGE_LABELS[member.stage]}
            </p>
          </div>
        </div>

        <select
          aria-label={`حالة ${member.fullName}`}
          value={member.status}
          disabled={isBusy || !canManage}
          onChange={(event) =>
            onQuickPatch(member.id, {
              status: event.target.value as MemberStatus,
            })
          }
          className={`rounded-lg border px-2.5 py-1 text-xs font-medium focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 ${statusInfo.badgeClass}`}
        >
          <option value="new" className="bg-[#04143D] text-white">
            جديد
          </option>
          <option value="approved" className="bg-[#04143D] text-white">
            مقبول
          </option>
          <option value="rejected" className="bg-[#04143D] text-white">
            مرفوض
          </option>
        </select>
      </div>

      {member.projectBrief && (
        <p className="text-xs leading-6 text-slate-300">
          {member.projectBrief}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span dir="ltr" className="font-latin">
          {member.email}
        </span>
        <CopyValueButton
          value={member.whatsapp}
          label={`نسخ رقم ${member.fullName}`}
        />
        <select
          aria-label={`حالة المتابعة لـ ${member.fullName}`}
          value={member.followUpStatus ?? "pending"}
          disabled={isBusy || !canManage}
          onChange={(event) =>
            onQuickPatch(member.id, {
              followUpStatus: event.target.value as FollowUpStatus,
            })
          }
          className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 ${followUpInfo.badgeClass}`}
        >
          {FOLLOW_UP_OPTIONS.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-[#04143D] text-white"
            >
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <MemberQuickActions
        member={member}
        settings={settings}
        isBusy={isBusy}
        isConfirmDelete={isConfirmDelete}
        canManage={canManage}
        canOutreach={canOutreach}
        canDelete={canDelete}
        onQuickPatch={onQuickPatch}
        onSelectMember={onSelectMember}
        onRecordContact={onRecordContact}
        onRequestDelete={onRequestDelete}
        onCancelDelete={onCancelDelete}
        onConfirmDelete={onConfirmDelete}
      />
    </article>
  );
});

export function MembersSection({
  members,
  pagination,
  isLoading,
  hasData,
  canManageMembers = true,
  canOutreachMembers = true,
  canExportMembers = true,
  canDeleteMembers = true,
  searchInput,
  stageFilter,
  statusFilter,
  followUpFilter,
  assignedToFilter,
  tagFilter,
  sortOrder,
  moderators,
  settings,
  selectedIds,
  updatingId,
  isBulkWorking,
  confirmBulkDelete,
  onSearchChange,
  onStageChange,
  onStatusChange,
  onFollowUpChange,
  onAssignedToChange,
  onTagChange,
  onSortChange,
  onResetFilters,
  onOpenAddMember,
  onSelectMember,
  onToggleRow,
  onToggleAll,
  onQuickPatch,
  onQuickDelete,
  onRecordContact,
  onBulkStatus,
  onBulkFollowUp,
  onBulkAssign,
  onBulkEmail,
  onExportSelected,
  onConfirmBulkDeleteChange,
  onBulkDelete,
  onClearSelection,
  onPageChange,
}: {
  members: CommunityMember[];
  pagination: MembersResponse["pagination"] | undefined;
  isLoading: boolean;
  hasData: boolean;
  canManageMembers?: boolean;
  canOutreachMembers?: boolean;
  canExportMembers?: boolean;
  canDeleteMembers?: boolean;
  searchInput: string;
  stageFilter: "all" | ProjectStage;
  statusFilter: "all" | MemberStatus;
  followUpFilter: "all" | FollowUpStatus;
  assignedToFilter: string;
  tagFilter: string;
  sortOrder: MemberSort;
  moderators: ModeratorOption[];
  settings: CommunitySettings | null;
  selectedIds: string[];
  updatingId: string | null;
  isBulkWorking: boolean;
  confirmBulkDelete: boolean;
  onSearchChange: (value: string) => void;
  onStageChange: (value: "all" | ProjectStage) => void;
  onStatusChange: (value: "all" | MemberStatus) => void;
  onFollowUpChange: (value: "all" | FollowUpStatus) => void;
  onAssignedToChange: (value: string) => void;
  onTagChange: (value: string) => void;
  onSortChange: (value: MemberSort) => void;
  onResetFilters: () => void;
  onOpenAddMember: () => void;
  onSelectMember: (
    member: CommunityMember,
    tab?: "overview" | "outreach" | "activity",
  ) => void;
  onToggleRow: (memberId: string) => void;
  onToggleAll: () => void;
  onQuickPatch: (
    memberId: string,
    patch: Partial<{
      status: MemberStatus;
      followUpStatus: FollowUpStatus;
      assignedTo: string | null;
      tags: string[];
    }>,
  ) => void;
  onQuickDelete: (memberId: string) => void;
  onRecordContact: (
    memberId: string,
    channel: "whatsapp" | "email" | "note",
    templateKey?: WhatsAppTemplateKey,
    followUpStatus?: FollowUpStatus,
  ) => void;
  onBulkStatus: (nextStatus: MemberStatus) => void;
  onBulkFollowUp: (nextFollowUp: FollowUpStatus) => void;
  onBulkAssign: (nextAdminId: string | null) => void;
  onBulkEmail: (preset: "welcome" | "follow_up") => void;
  onExportSelected: () => void;
  onConfirmBulkDeleteChange: (confirm: boolean) => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
  onPageChange: (nextPage: number) => void;
}) {
  const [confirmRowDeleteId, setConfirmRowDeleteId] = useState<string | null>(
    null,
  );
  const canBulkAny =
    canManageMembers ||
    canOutreachMembers ||
    canExportMembers ||
    canDeleteMembers;

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const handleAskDelete = useCallback(
    (id: string) => setConfirmRowDeleteId(id),
    [],
  );
  const handleCancelDelete = useCallback(() => setConfirmRowDeleteId(null), []);
  const handleConfirmDelete = useCallback(
    (id: string) => {
      setConfirmRowDeleteId(null);
      onQuickDelete(id);
    },
    [onQuickDelete],
  );

  const allVisibleSelected =
    members.length > 0 && members.every((m) => selectedIdSet.has(m.id));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    stageFilter !== "all" ||
    statusFilter !== "all" ||
    followUpFilter !== "all" ||
    assignedToFilter !== "all" ||
    Boolean(tagFilter.trim());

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

            {canManageMembers && (
              <button
                type="button"
                onMouseEnter={preloadAddMemberModal}
                onFocus={preloadAddMemberModal}
                onClick={onOpenAddMember}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FDC903] px-4 py-2.5 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.2)] transition-colors hover:bg-[#FFD93D] sm:text-sm"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>إضافة عضو</span>
              </button>
            )}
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
              aria-label="فلترة حسب حالة المتابعة"
              value={followUpFilter}
              onChange={(event) =>
                onFollowUpChange(event.target.value as "all" | FollowUpStatus)
              }
              className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
            >
              <option value="all">كل حالات المتابعة</option>
              {FOLLOW_UP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {moderators.length > 0 && (
              <select
                aria-label="فلترة حسب المشرف المسؤول"
                value={assignedToFilter}
                onChange={(event) => onAssignedToChange(event.target.value)}
                className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
              >
                <option value="all">كل المشرفين</option>
                <option value="unassigned">غير مسند لمشرف</option>
                {moderators.map((mod) => (
                  <option key={mod.id} value={mod.id}>
                    المسؤول: {mod.name}
                  </option>
                ))}
              </select>
            )}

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

            {tagFilter && (
              <button
                type="button"
                onClick={() => onTagChange("")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#FDC903]/40 bg-[#FDC903]/15 px-3 py-2 text-xs font-semibold text-[#FFD93D]"
              >
                <Tag className="h-3 w-3" aria-hidden="true" />
                <span>تصنيف: {tagFilter}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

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
      {canBulkAny && selectedIds.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-[#FDC903]/35 bg-[#FDC903]/10 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs font-bold text-[#FFD93D] sm:text-sm">
              تم تحديد {selectedIds.length} عضو — اختر الإجراء الجماعي:
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {canManageMembers && (
                <>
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
                  <button
                    type="button"
                    disabled={isBulkWorking}
                    onClick={() => onBulkStatus("new")}
                    className="cursor-pointer rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-60"
                  >
                    إعادة للمراجعة
                  </button>
                </>
              )}

              {canExportMembers && (
                <button
                  type="button"
                  disabled={isBulkWorking}
                  onClick={onExportSelected}
                  className="cursor-pointer rounded-xl border border-white/20 bg-[#020D2B] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#FDC903]/45 hover:text-[#FDC903] disabled:opacity-60"
                >
                  تصدير المحدد CSV
                </button>
              )}

              {canDeleteMembers &&
                (confirmBulkDelete ? (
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
                ))}

              <button
                type="button"
                onClick={onClearSelection}
                className="cursor-pointer px-2 py-1 text-xs text-slate-300 underline"
              >
                إلغاء التحديد
              </button>
            </div>
          </div>

          {(canManageMembers || canOutreachMembers) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#FDC903]/20 pt-2.5">
              {canManageMembers && (
                <>
                  <select
                    aria-label="تحديث حالة المتابعة للمحدد"
                    defaultValue=""
                    disabled={isBulkWorking}
                    onChange={(e) => {
                      const v = e.target.value as FollowUpStatus | "";
                      if (v) {
                        onBulkFollowUp(v);
                        e.target.value = "";
                      }
                    }}
                    className="rounded-xl border border-white/15 bg-[#020D2B] px-3 py-1.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="" disabled>
                      تعيين حالة المتابعة لـ {selectedIds.length} عضو...
                    </option>
                    {FOLLOW_UP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {moderators.length > 0 && (
                    <select
                      aria-label="إسناد المحدد لمشرف"
                      defaultValue=""
                      disabled={isBulkWorking}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__unassign__") {
                          onBulkAssign(null);
                          e.target.value = "";
                        } else if (v) {
                          onBulkAssign(v);
                          e.target.value = "";
                        }
                      }}
                      className="rounded-xl border border-white/15 bg-[#020D2B] px-3 py-1.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none"
                    >
                      <option value="" disabled>
                        إسناد المتابعة لمشرف...
                      </option>
                      <option value="__unassign__">إلغاء الإسناد</option>
                      {moderators.map((mod) => (
                        <option key={mod.id} value={mod.id}>
                          إسناد إلى: {mod.name}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              )}

              {canOutreachMembers && (
                <>
                  <button
                    type="button"
                    disabled={isBulkWorking}
                    onClick={() => onBulkEmail("welcome")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#FDC903]/45 bg-[#020D2B] px-3 py-1.5 text-xs font-semibold text-[#FFD93D] hover:bg-[#FDC903]/15 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إرسال إيميل ترحيب للمحدد</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBulkWorking}
                    onClick={() => onBulkEmail("follow_up")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-[#020D2B] px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/15 disabled:opacity-60"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إيميل متابعة للمحدد</span>
                  </button>
                </>
              )}
            </div>
          )}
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
          <MembersRowsSkeleton rows={6} />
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
                    {canBulkAny && (
                      <th className="w-10 px-3 py-3.5">
                        <input
                          type="checkbox"
                          aria-label="تحديد كل الأعضاء في الصفحة"
                          checked={allVisibleSelected}
                          onChange={onToggleAll}
                          className="h-4 w-4 accent-[#FDC903]"
                        />
                      </th>
                    )}
                    <th className="px-3 py-3.5 font-medium">العضو والمشروع</th>
                    <th className="px-3 py-3.5 font-medium">التواصل</th>
                    <th className="px-3 py-3.5 font-medium">الحالة</th>
                    <th className="px-3 py-3.5 font-medium">المتابعة والانضمام</th>
                    <th className="px-3 py-3.5 font-medium">إجراءات سريعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {members.map((member) => (
                    <MemberDesktopRow
                      key={member.id}
                      member={member}
                      settings={settings}
                      isBusy={updatingId === member.id}
                      isChecked={selectedIdSet.has(member.id)}
                      isConfirmDelete={confirmRowDeleteId === member.id}
                      canBulkSelect={canBulkAny}
                      canManage={canManageMembers}
                      canOutreach={canOutreachMembers}
                      canDelete={canDeleteMembers}
                      onToggleRow={onToggleRow}
                      onSelectMember={onSelectMember}
                      onTagChange={onTagChange}
                      onQuickPatch={onQuickPatch}
                      onRecordContact={onRecordContact}
                      onRequestDelete={handleAskDelete}
                      onCancelDelete={handleCancelDelete}
                      onConfirmDelete={handleConfirmDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div
              className={`divide-y divide-white/[0.06] transition-opacity duration-150 md:hidden ${
                isLoading ? "opacity-65" : "opacity-100"
              }`}
            >
              {members.map((member) => (
                <MemberMobileCard
                  key={member.id}
                  member={member}
                  settings={settings}
                  isBusy={updatingId === member.id}
                  isChecked={selectedIdSet.has(member.id)}
                  isConfirmDelete={confirmRowDeleteId === member.id}
                  canBulkSelect={canBulkAny}
                  canManage={canManageMembers}
                  canOutreach={canOutreachMembers}
                  canDelete={canDeleteMembers}
                  onToggleRow={onToggleRow}
                  onSelectMember={onSelectMember}
                  onQuickPatch={onQuickPatch}
                  onRecordContact={onRecordContact}
                  onRequestDelete={handleAskDelete}
                  onCancelDelete={handleCancelDelete}
                  onConfirmDelete={handleConfirmDelete}
                />
              ))}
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

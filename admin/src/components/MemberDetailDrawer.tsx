"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  buildPersonalizedWhatsAppUrl,
  composeMemberWelcomeMessage,
  type CommunityMember,
  type CommunitySettings,
  type GovernorateGroup,
  type MemberStatus,
  type ProjectStage,
} from "@/lib/backend";
import {
  formatArabicDate,
  GOVERNORATE_FALLBACK_LIST,
  STAGE_LABELS,
  STAGE_OPTIONS,
  STATUS_OPTIONS,
} from "@/lib/constants";

export function MemberDetailDrawer({
  member,
  isSuperAdmin = true,
  settings,
  governorates,
  onClose,
  onUpdated,
  onDelete,
}: {
  member: CommunityMember;
  isSuperAdmin?: boolean;
  settings: CommunitySettings | null;
  governorates?: GovernorateGroup[];
  onClose: () => void;
  onUpdated: (member: CommunityMember) => void;
  onDelete: (memberId: string) => Promise<void>;
}) {
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [fullName, setFullName] = useState(member.fullName);
  const [email, setEmail] = useState(member.email);
  const [whatsapp, setWhatsapp] = useState(member.whatsapp);
  const [governorate, setGovernorate] = useState(member.governorate);
  const [stage, setStage] = useState<ProjectStage>(member.stage);
  const [projectBrief, setProjectBrief] = useState(member.projectBrief);

  const [status, setStatus] = useState<MemberStatus>(member.status);
  const [notes, setNotes] = useState(member.adminNotes);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const governorateOptions =
    governorates && governorates.length > 0
      ? governorates.map((g) => ({ code: g.code, nameAr: g.nameAr }))
      : isSuperAdmin
        ? GOVERNORATE_FALLBACK_LIST
        : [];

  const selectedGovName =
    governorate === "unspecified"
      ? "غير محدد"
      : (governorateOptions.find((g) => g.code === governorate)?.nameAr ??
        member.governorateName);

  async function handleSave() {
    setIsSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        status,
        adminNotes: notes,
      };

      if (isEditingProfile) {
        payload.fullName = fullName.trim();
        payload.email = email.trim();
        payload.whatsapp = whatsapp.trim();
        payload.governorate = governorate;
        payload.stage = stage;
        payload.projectBrief = projectBrief.trim();
      }

      const response = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        member?: CommunityMember;
      };

      if (!response.ok || !data.ok || !data.member) {
        setError(data.message ?? "تعذر حفظ التعديلات.");
        return;
      }

      setFullName(data.member.fullName);
      setEmail(data.member.email);
      setWhatsapp(data.member.whatsapp);
      setGovernorate(data.member.governorate);
      setStage(data.member.stage);
      setProjectBrief(data.member.projectBrief);
      setStatus(data.member.status);
      setNotes(data.member.adminNotes);
      setIsEditingProfile(false);
      onUpdated(data.member);
      setSaveMessage("تم حفظ التعديلات بنجاح.");
    } catch {
      setError("حدث خطأ أثناء الاتصال بالسيرفر.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard unsupported
    }
  }

  const previewMember = {
    fullName,
    whatsapp,
    governorate,
    governorateName: selectedGovName,
  };
  const welcomePreview = composeMemberWelcomeMessage(
    previewMember,
    settings,
    governorates,
  );
  const waUrl = buildPersonalizedWhatsAppUrl(
    previewMember,
    settings,
    governorates,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل ${member.fullName}`}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-r border-white/12 bg-[#04143D] shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-white">
              {member.fullName}
            </h2>
            <p className="text-xs text-slate-400">
              {member.governorateName} • {STAGE_LABELS[member.stage]}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditingProfile((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isEditingProfile
                  ? "border-[#FDC903] bg-[#FDC903]/15 text-[#FFD93D]"
                  : "border-white/12 bg-[#020D2B] text-slate-200 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEditingProfile ? "عرض الملخص" : "تعديل البيانات"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق التفاصيل"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {isEditingProfile ? (
            <div className="space-y-3.5 rounded-2xl border border-[#FDC903]/30 bg-[#020D2B]/90 p-4">
              <p className="text-xs font-bold text-[#FDC903]">
                تعديل بيانات العضو
              </p>

              <div>
                <label
                  htmlFor="edit-fullName"
                  className="mb-1 block text-xs text-slate-300"
                >
                  الاسم بالكامل
                </label>
                <input
                  id="edit-fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-sm text-white focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-email"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    البريد الإلكتروني
                  </label>
                  <input
                    id="edit-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-whatsapp"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    رقم الواتساب
                  </label>
                  <input
                    id="edit-whatsapp"
                    type="tel"
                    dir="ltr"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-governorate"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    المحافظة
                  </label>
                  <select
                    id="edit-governorate"
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    {isSuperAdmin && (
                      <option value="unspecified">غير محدد</option>
                    )}
                    {governorateOptions.map((gov) => (
                      <option key={gov.code} value={gov.code}>
                        {gov.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-stage"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    مرحلة المشروع
                  </label>
                  <select
                    id="edit-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value as ProjectStage)}
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    {STAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-brief"
                  className="mb-1 block text-xs text-slate-300"
                >
                  نبذة المشروع
                </label>
                <textarea
                  id="edit-brief"
                  rows={3}
                  maxLength={240}
                  value={projectBrief}
                  onChange={(e) => setProjectBrief(e.target.value)}
                  className="w-full resize-none rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs leading-6 text-white focus:border-[#FDC903] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <>
              {/* Contact Info */}
              <div className="space-y-3 rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    البريد الإلكتروني
                  </span>
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="font-latin text-xs text-slate-100">
                      {member.email}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      aria-label="نسخ البريد الإلكتروني"
                      className="cursor-pointer rounded-lg border border-white/10 p-1 text-slate-400 hover:text-[#FDC903]"
                    >
                      {copiedEmail ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">المحافظة</span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FDC903]/30 bg-[#FDC903]/10 px-2.5 py-0.5 text-xs font-medium text-[#FDC903]">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    <span>{member.governorateName}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">رقم الواتساب</span>
                  <span dir="ltr" className="font-latin text-xs text-slate-100">
                    {member.whatsapp}
                  </span>
                </div>

                {waUrl ? (
                  <div className="space-y-2 pt-1">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#FDC903]/35 bg-[#FDC903]/12 px-4 py-2.5 text-xs font-bold text-[#FFD93D] transition-colors hover:bg-[#FDC903]/20"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {welcomePreview.matchedGroupName
                          ? `إرسال ترحيب + رابط جروب ${welcomePreview.matchedGroupName}`
                          : "إرسال رسالة ترحيب جاهزة على واتساب"}
                      </span>
                    </a>
                    <p className="rounded-xl border border-white/[0.06] bg-[#04143D]/70 p-2.5 text-[11px] leading-5 whitespace-pre-line text-slate-400">
                      {welcomePreview.message}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-center text-xs text-rose-300">
                    رقم الواتساب المسجل غير مكتمل أو ينقصه كود الدولة.
                  </p>
                )}
              </div>

              {/* Project Brief */}
              <div className="rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
                <p className="mb-2 text-xs font-medium text-slate-400">
                  مجال المشروع ونبذة العضو
                </p>
                <p className="text-sm leading-7 text-slate-200">
                  {member.projectBrief || "لم يضف العضو نبذة عن المشروع."}
                </p>
              </div>
            </>
          )}

          {/* Status Decision */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-300">
              قرار الإدارة (حالة العضو)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`cursor-pointer rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#FDC903] bg-[#FDC903]/15 text-[#FFD93D]"
                        : "border-white/10 bg-[#020D2B] text-slate-300 hover:border-white/25"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin Notes */}
          <div>
            <label
              htmlFor="adminNotes"
              className="mb-2 block text-xs font-medium text-slate-300"
            >
              ملاحظات الإدارة (داخلية — لا يراها العضو)
            </label>
            <textarea
              id="adminNotes"
              rows={4}
              maxLength={1000}
              placeholder="اكتب تقييم المشروع، سبب القبول/الرفض، أو ملاحظات المتابعة..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="w-full resize-none rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm leading-6 text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </p>
          )}
          {saveMessage && (
            <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200">
              {saveMessage}
            </p>
          )}

          <div className="space-y-1 text-[11px] text-slate-500">
            <p>تاريخ التسجيل: {formatArabicDate(member.createdAt)}</p>
            <p>آخر تحديث: {formatArabicDate(member.updatedAt)}</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void onDelete(member.id)}
                className="cursor-pointer rounded-xl bg-rose-500 px-3 py-2 text-xs font-bold text-white hover:bg-rose-400"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="cursor-pointer rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/25 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حذف العضو</span>
            </button>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FDC903] px-5 py-2.5 text-sm font-bold text-[#000B27] hover:bg-[#FFD93D] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>حفظ التغييرات</span>
          </button>
        </div>
      </div>
    </div>
  );
}

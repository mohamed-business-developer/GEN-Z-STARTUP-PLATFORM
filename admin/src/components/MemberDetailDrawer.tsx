"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  MapPin,
  MessageCircle,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  buildWhatsAppUrl,
  type CommunityMember,
  type CommunitySettings,
  type GovernorateGroup,
  type MemberStatus,
  type ProjectStage,
} from "@/lib/backend";

const STAGE_LABELS: Record<ProjectStage, string> = {
  idea: "فكرة لسه في البداية",
  mvp: "شغال على MVP",
  live: "عندي Startup قائم",
};

const STATUS_OPTIONS: { value: MemberStatus; label: string }[] = [
  { value: "new", label: "جديد" },
  { value: "approved", label: "مقبول" },
  { value: "rejected", label: "مرفوض" },
];

function buildPersonalizedWhatsAppUrl(
  member: CommunityMember,
  settings: CommunitySettings | null,
  governorates?: GovernorateGroup[],
): string | null {
  const firstName = member.fullName.split(" ")[0] || member.fullName;
  const template =
    settings?.welcomeMessageTemplate ||
    "أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.";
  let message = template.replaceAll("{name}", firstName);

  const matchedGroup = governorates?.find(
    (g) =>
      g.code === member.governorate &&
      g.isActive &&
      Boolean(g.inviteUrl.trim()),
  );
  const groupUrl =
    matchedGroup?.inviteUrl.trim() || settings?.effectiveInviteUrl || "";

  if (groupUrl) {
    const label = matchedGroup
      ? `جروب ${member.governorateName}`
      : "جروب المجتمع";
    message += `\nرابط الانضمام لـ${label}: ${groupUrl}`;
  }

  return buildWhatsAppUrl(member.whatsapp, message);
}

function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function MemberDetailDrawer({
  member,
  settings,
  governorates,
  onClose,
  onUpdated,
  onDelete,
}: {
  member: CommunityMember;
  settings: CommunitySettings | null;
  governorates?: GovernorateGroup[];
  onClose: () => void;
  onUpdated: (member: CommunityMember) => void;
  onDelete: (memberId: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<MemberStatus>(member.status);
  const [notes, setNotes] = useState(member.adminNotes);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleSave() {
    setIsSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const response = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNotes: notes }),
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

      setStatus(data.member.status);
      setNotes(data.member.adminNotes);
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
      await navigator.clipboard.writeText(member.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard unsupported
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل ${member.fullName}`}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-r border-white/12 bg-[#04143D] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">{member.fullName}</h2>
            <p className="text-xs text-slate-400">
              {STAGE_LABELS[member.stage]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التفاصيل"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Contact Info */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">البريد الإلكتروني</span>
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

            {(() => {
              const waUrl = buildPersonalizedWhatsAppUrl(
                member,
                settings,
                governorates,
              );
              return waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#FDC903]/35 bg-[#FDC903]/12 px-4 py-2.5 text-xs font-bold text-[#FFD93D] transition-colors hover:bg-[#FDC903]/20"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>إرسال رسالة ترحيب جاهزة على واتساب</span>
                </a>
              ) : (
                <p className="mt-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-center text-xs text-rose-300">
                  رقم الواتساب المسجل غير مكتمل أو ينقصه كود الدولة.
                </p>
              );
            })()}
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

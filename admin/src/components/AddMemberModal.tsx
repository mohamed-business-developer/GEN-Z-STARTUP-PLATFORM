"use client";

import { useState, type FormEvent } from "react";
import { Loader2, UserPlus, X } from "lucide-react";
import type {
  CommunityMember,
  GovernorateGroup,
  MemberStatus,
  ProjectStage,
} from "@/lib/backend";
import {
  GOVERNORATE_FALLBACK_LIST,
  STAGE_OPTIONS,
  STATUS_OPTIONS,
} from "@/lib/constants";

export function AddMemberModal({
  isSuperAdmin,
  governorates,
  onClose,
  onCreated,
}: {
  isSuperAdmin: boolean;
  governorates: GovernorateGroup[];
  onClose: () => void;
  onCreated: (member: CommunityMember) => void;
}) {
  const govOptions =
    governorates.length > 0
      ? governorates.map((g) => ({ code: g.code, nameAr: g.nameAr }))
      : isSuperAdmin
        ? GOVERNORATE_FALLBACK_LIST
        : [];

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [governorate, setGovernorate] = useState(
    govOptions[0]?.code ?? (isSuperAdmin ? "cairo" : ""),
  );

  const [stage, setStage] = useState<ProjectStage>("idea");
  const [status, setStatus] = useState<MemberStatus>("approved");
  const [projectBrief, setProjectBrief] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          countryCode: "EG",
          whatsapp: whatsapp.trim(),
          governorate,
          stage,
          status,
          projectBrief: projectBrief.trim(),
          adminNotes: adminNotes.trim(),
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        member?: CommunityMember;
      };

      if (!response.ok || !data.ok || !data.member) {
        setError(data.message ?? "تعذر إضافة العضو.");
        return;
      }

      onCreated(data.member);
    } catch {
      setError("تعذر الاتصال بالسيرفر لإضافة العضو.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="إضافة عضو جديد يدوياً"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#04143D] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#FDC903]" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">
              إضافة عضو جديد يدوياً
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="add-fullName"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              الاسم بالكامل *
            </label>
            <input
              id="add-fullName"
              type="text"
              required
              placeholder="مثال: أحمد محمد علي"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-email"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                البريد الإلكتروني *
              </label>
              <input
                id="add-email"
                type="email"
                required
                dir="ltr"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-left text-xs text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="add-whatsapp"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                رقم الواتساب *
              </label>
              <input
                id="add-whatsapp"
                type="tel"
                required
                dir="ltr"
                placeholder="01012345678 أو +201012345678"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-left text-xs text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="add-governorate"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                المحافظة
              </label>
              <select
                id="add-governorate"
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
              >
                {isSuperAdmin && <option value="unspecified">غير محدد</option>}
                {govOptions.map((gov) => (
                  <option key={gov.code} value={gov.code}>
                    {gov.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="add-stage"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                المرحلة
              </label>
              <select
                id="add-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as ProjectStage)}
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
              >
                {STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="add-status"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                الحالة
              </label>
              <select
                id="add-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MemberStatus)}
                className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="add-brief"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              نبذة المشروع (اختياري)
            </label>
            <textarea
              id="add-brief"
              rows={2}
              maxLength={240}
              value={projectBrief}
              onChange={(e) => setProjectBrief(e.target.value)}
              className="w-full resize-none rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="add-notes"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              ملاحظات الإدارة (اختياري)
            </label>
            <input
              id="add-notes"
              type="text"
              maxLength={1000}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FDC903] px-5 py-2 text-xs font-bold text-[#000B27] hover:bg-[#FFD93D] disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>إضافة العضو</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

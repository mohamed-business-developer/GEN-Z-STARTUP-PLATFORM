"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Save,
  Search,
  Users,
} from "lucide-react";
import type { GovernorateGroup } from "@/lib/backend";

export function GovernoratesSection({
  governorates,
  onGovernoratesUpdated,
  onFilterMembersByGovernorate,
}: {
  governorates: GovernorateGroup[];
  onGovernoratesUpdated: (next: GovernorateGroup[]) => void;
  onFilterMembersByGovernorate: (code: string) => void;
}) {
  const [drafts, setDrafts] = useState<GovernorateGroup[]>(governorates);
  const [searchTerm, setSearchTerm] = useState("");
  const [onlyUnlinked, setOnlyUnlinked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const configuredCount = drafts.filter(
    (g) => g.isActive && g.inviteUrl.trim().length > 0,
  ).length;

  const filtered = drafts.filter((item) => {
    const query = searchTerm.trim();
    const matchesSearch =
      !query ||
      item.nameAr.includes(query) ||
      item.code.toLowerCase().includes(query.toLowerCase());
    const matchesUnlinked = !onlyUnlinked || !item.inviteUrl.trim();
    return matchesSearch && matchesUnlinked;
  });

  function updateDraft(
    code: string,
    patch: Partial<Pick<GovernorateGroup, "inviteUrl" | "isActive">>,
  ) {
    setDrafts((prev) =>
      prev.map((item) => (item.code === code ? { ...item, ...patch } : item)),
    );
    if (successMsg) setSuccessMsg(null);
    if (errorMsg) setErrorMsg(null);
  }

  async function handleSaveAll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/governorates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          governorates: drafts.map((item) => ({
            code: item.code,
            inviteUrl: item.inviteUrl.trim(),
            isActive: item.isActive,
          })),
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        governorates?: GovernorateGroup[];
      };

      if (!response.ok || !data.ok || !data.governorates) {
        setErrorMsg(data.message ?? "تعذر حفظ روابط المحافظات.");
        return;
      }

      setDrafts(data.governorates);
      onGovernoratesUpdated(data.governorates);
      setSuccessMsg(
        "تم حفظ روابط جروبات المحافظات وتفعيل التحويل التلقائي لكل محافظة فوراً.",
      );
    } catch {
      setErrorMsg("تعذر الاتصال بالسيرفر لحفظ روابط المحافظات.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-5">
      {/* Summary & Filter Controls */}
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FDC903]/30 bg-[#FDC903]/15 text-[#FDC903]">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                جروبات المحافظات على واتساب
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-300">
                أضف رابط الدعوة الخاص بكل محافظة من جروبات الـ WhatsApp Community،
                وسيتم تحويل كل عضو تلقائياً لجروب محافظته فور التسجيل.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start rounded-xl border border-[#FDC903]/30 bg-[#FDC903]/10 px-3.5 py-2 text-xs font-semibold text-[#FFD93D]">
            <CheckCircle2 className="h-4 w-4 text-[#FDC903]" aria-hidden="true" />
            <span>
              مربوط حالياً: {configuredCount} / {drafts.length}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="ابحث باسم المحافظة (مثل: القاهرة، الإسكندرية)..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-2.5 pr-10 pl-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={onlyUnlinked}
                onChange={(event) => setOnlyUnlinked(event.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[#020D2B] accent-[#FDC903]"
              />
              <span>المحافظات بدون رابط فقط</span>
            </label>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FDC903] px-5 py-2.5 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)] hover:bg-[#FFD93D] disabled:opacity-60 sm:text-sm"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>حفظ جميع التغييرات</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}
        {successMsg && (
          <p className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-200">
            {successMsg}
          </p>
        )}
      </div>

      {/* Governorates List */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {filtered.map((gov) => {
          const hasUrl = Boolean(gov.inviteUrl.trim());
          return (
            <div
              key={gov.code}
              className={`rounded-2xl border p-4 transition-colors ${
                hasUrl && gov.isActive
                  ? "border-emerald-500/25 bg-[#04143D]/85"
                  : "border-white/10 bg-[#04143D]/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-white">
                    {gov.nameAr}
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterMembersByGovernorate(gov.code)}
                    title="عرض أعضاء هذه المحافظة"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300 transition-colors hover:border-[#FDC903]/40 hover:text-[#FDC903]"
                  >
                    <Users className="h-3 w-3" aria-hidden="true" />
                    <span>{gov.membersCount} عضو</span>
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  {hasUrl && gov.isActive ? (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      مربوط ✓
                    </span>
                  ) : hasUrl && !gov.isActive ? (
                    <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                      متوقف مؤقتاً
                    </span>
                  ) : (
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-400">
                      بدون رابط
                    </span>
                  )}

                  <button
                    type="button"
                    role="switch"
                    aria-label={`تفعيل جروب ${gov.nameAr}`}
                    aria-checked={gov.isActive}
                    onClick={() =>
                      updateDraft(gov.code, { isActive: !gov.isActive })
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                      gov.isActive ? "bg-[#FDC903]" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-[#000B27] transition-transform ${
                        gov.isActive ? "-translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="mt-3">
                <label
                  htmlFor={`gov-url-${gov.code}`}
                  className="sr-only"
                >
                  رابط جروب {gov.nameAr}
                </label>
                <input
                  id={`gov-url-${gov.code}`}
                  type="url"
                  dir="ltr"
                  placeholder="https://chat.whatsapp.com/..."
                  value={gov.inviteUrl}
                  onChange={(event) =>
                    updateDraft(gov.code, { inviteUrl: event.target.value })
                  }
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2 text-left text-xs text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none sm:text-sm"
                />
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/70 p-8 text-center text-sm text-slate-400">
          لا توجد محافظات مطابقة للبحث الحالي.
        </div>
      )}
    </form>
  );
}

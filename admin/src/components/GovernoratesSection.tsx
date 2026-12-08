"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  Search,
  Users,
} from "lucide-react";
import type { GovernorateGroup } from "@/lib/backend";

type GovFilterMode = "all" | "linked" | "unlinked" | "priority";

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
  const [filterMode, setFilterMode] = useState<GovFilterMode>("all");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const originalMap = new Map(
    governorates.map((item) => [item.code, item] as const),
  );

  const dirtyCodes = new Set(
    drafts
      .filter((item) => {
        const orig = originalMap.get(item.code);
        if (!orig) return false;
        return (
          orig.inviteUrl.trim() !== item.inviteUrl.trim() ||
          orig.isActive !== item.isActive
        );
      })
      .map((item) => item.code),
  );

  const configuredCount = drafts.filter(
    (g) => g.isActive && g.inviteUrl.trim().length > 0,
  ).length;
  const totalKnownGovMembers = drafts.reduce((sum, g) => sum + g.membersCount, 0);
  const coveredMembers = drafts.reduce(
    (sum, g) =>
      sum + (g.isActive && g.inviteUrl.trim().length > 0 ? g.membersCount : 0),
    0,
  );
  const coveragePct =
    totalKnownGovMembers > 0
      ? Math.round((coveredMembers / totalKnownGovMembers) * 100)
      : 0;

  const priorityCount = drafts.filter(
    (item) =>
      item.membersCount > 0 &&
      (!item.isActive || item.inviteUrl.trim().length === 0),
  ).length;

  const filtered = drafts.filter((item) => {
    const query = searchTerm.trim();
    const matchesSearch =
      !query ||
      item.nameAr.includes(query) ||
      item.code.toLowerCase().includes(query.toLowerCase());
    if (!matchesSearch) return false;

    const isLinked = item.isActive && item.inviteUrl.trim().length > 0;
    if (filterMode === "linked") return isLinked;
    if (filterMode === "unlinked") return !item.inviteUrl.trim();
    if (filterMode === "priority") return item.membersCount > 0 && !isLinked;
    return true;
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

  function handleDiscardChanges() {
    setDrafts(governorates);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleCopyUrl(code: string, url: string) {
    const clean = url.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Clipboard unsupported
    }
  }

  async function submitSave() {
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
        "تم حفظ روابط جروبات المحافظات وتنظيفها للفتح المباشر داخل واتساب.",
      );
    } catch {
      setErrorMsg("تعذر الاتصال بالسيرفر لحفظ روابط المحافظات.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveAll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitSave();
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-5 pb-16">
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
                وسيتم توجيه كل عضو لتطبيق واتساب مباشرة.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <div className="flex items-center gap-2 rounded-xl border border-[#FDC903]/30 bg-[#FDC903]/10 px-3 py-1.5 text-xs font-semibold text-[#FFD93D]">
              <CheckCircle2
                className="h-4 w-4 text-[#FDC903]"
                aria-hidden="true"
              />
              <span>
                مربوط: {configuredCount} / {drafts.length}
              </span>
            </div>
            {totalKnownGovMembers > 0 && (
              <div className="rounded-xl border border-sky-400/25 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-200">
                تغطية الأعضاء: {coveragePct}%
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `الكل (${drafts.length})` },
                { id: "linked", label: `المربوطة (${configuredCount})` },
                { id: "unlinked", label: "بدون رابط" },
                { id: "priority", label: `لها أعضاء بدون رابط (${priorityCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterMode === tab.id
                    ? "border-[#FDC903] bg-[#FDC903]/15 text-[#FFD93D]"
                    : "border-white/10 bg-[#020D2B] text-slate-300 hover:border-white/25"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FDC903] px-4 py-2 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)] hover:bg-[#FFD93D] disabled:opacity-60"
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
          const isDirty = dirtyCodes.has(gov.code);
          const safeTestHref = /^https?:\/\//i.test(gov.inviteUrl.trim())
            ? gov.inviteUrl.trim()
            : null;
          return (
            <div
              key={gov.code}
              className={`rounded-2xl border p-4 transition-colors ${
                isDirty
                  ? "border-[#FDC903]/60 bg-[#04143D]/95"
                  : hasUrl && gov.isActive
                    ? "border-emerald-500/25 bg-[#04143D]/85"
                    : "border-white/10 bg-[#04143D]/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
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
                  {isDirty && (
                    <span className="rounded-full bg-[#FDC903]/20 px-2 py-0.5 text-[10px] font-bold text-[#FFD93D]">
                      معدّل
                    </span>
                  )}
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

              <div className="mt-3 flex items-center gap-2">
                <div className="relative flex-1">
                  <label htmlFor={`gov-url-${gov.code}`} className="sr-only">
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

                {hasUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(gov.code, gov.inviteUrl)}
                      title="نسخ الرابط"
                      aria-label={`نسخ رابط ${gov.nameAr}`}
                      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 transition-colors hover:border-[#FDC903]/50 hover:text-[#FDC903]"
                    >
                      {copiedCode === gov.code ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>

                    {safeTestHref && (
                      <a
                        href={safeTestHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="اختبار الرابط"
                        aria-label={`اختبار رابط ${gov.nameAr}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 transition-colors hover:border-[#FDC903]/50 hover:text-[#FDC903]"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/70 p-8 text-center text-sm text-slate-400">
          لا توجد محافظات مطابقة للفلتر الحالي.
        </div>
      )}

      {/* Sticky Unsaved Changes Bar */}
      {dirtyCodes.size > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-2xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDC903]/50 bg-[#04143D]/95 px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.75)] backdrop-blur-md">
            <span className="text-xs font-bold text-[#FFD93D] sm:text-sm">
              يوجد {dirtyCodes.size} تعديل غير محفوظ على جروبات المحافظات
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleDiscardChanges}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-[#020D2B] px-3 py-2 text-xs font-medium text-slate-200 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تراجع</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => void submitSave()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FDC903] px-4 py-2 text-xs font-bold text-[#000B27] hover:bg-[#FFD93D] disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>حفظ التعديلات</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

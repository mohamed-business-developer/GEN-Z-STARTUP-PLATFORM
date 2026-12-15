"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  MapPin,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  AdminUser,
  GovernorateGroup,
  GroupContentItem,
  GroupContentStatus,
  GroupContentType,
} from "@/lib/backend";
import { formatArabicDate, GOVERNORATE_FALLBACK_LIST } from "@/lib/constants";

type WorkspaceTab = "all" | "post" | "calendar" | "resource" | "task";

const TYPE_META: Record<
  GroupContentType,
  { label: string; badgeClass: string }
> = {
  post: {
    label: "منشور واتساب",
    badgeClass: "border-[#FDC903]/35 bg-[#FDC903]/12 text-[#FFD93D]",
  },
  resource: {
    label: "مصدر ورابط",
    badgeClass: "border-sky-400/35 bg-sky-400/12 text-sky-300",
  },
  task: {
    label: "مهمة جروب",
    badgeClass: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300",
  },
};

const STATUS_LABEL: Record<GroupContentStatus, { label: string; cls: string }> = {
  draft: {
    label: "مسودة",
    cls: "border-slate-500/35 bg-slate-500/15 text-slate-300",
  },
  scheduled: {
    label: "مجدول للنشر",
    cls: "border-amber-400/35 bg-amber-400/12 text-amber-300",
  },
  published: {
    label: "تم النشر ✓",
    cls: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300",
  },
  todo: {
    label: "قيد الانتظار",
    cls: "border-sky-400/35 bg-sky-400/12 text-sky-300",
  },
  in_progress: {
    label: "جاري التنفيذ",
    cls: "border-amber-400/35 bg-amber-400/12 text-amber-300",
  },
  done: {
    label: "مكتملة ✓",
    cls: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300",
  },
};

const CATEGORY_OPTIONS = [
  { value: "announcement", label: "إعلان وتنويه" },
  { value: "networking", label: "تعارف ونقاش" },
  { value: "opportunity", label: "فرصة / منحة" },
  { value: "event", label: "فعالية وورشة" },
  { value: "template", label: "تمبلت وأداة" },
  { value: "growth", label: "خطة نمو وتنشيط" },
  { value: "general", label: "عام" },
];

const CATEGORY_LABEL_MAP = new Map(
  CATEGORY_OPTIONS.map((opt) => [opt.value, opt.label] as const),
);

function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

export function ContentWorkspaceSection({
  admin,
  governorates,
}: {
  admin: AdminUser;
  governorates: GovernorateGroup[];
}) {
  const isSuper = admin.role === "super_admin";
  const [items, setItems] = useState<GroupContentItem[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("all");
  const [govFilter, setGovFilter] = useState<string>("all");
  const queryKey = `${govFilter}:${workspaceTab}:${reloadNonce}`;
  const [resolvedKey, setResolvedKey] = useState("");
  const isLoading = resolvedKey !== queryKey;
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const assignableGovs = useMemo(() => {
    if (governorates.length > 0) {
      return governorates.map((g) => ({ code: g.code, nameAr: g.nameAr }));
    }
    if (isSuper) {
      return GOVERNORATE_FALLBACK_LIST;
    }
    return GOVERNORATE_FALLBACK_LIST.filter((g) =>
      admin.managedGovernorates.includes(g.code),
    );
  }, [admin.managedGovernorates, governorates, isSuper]);

  // Editor state (Create / Edit)
  const [showEditor, setShowEditor] = useState(false);
  const [editingItem, setEditingItem] = useState<GroupContentItem | null>(null);
  const [itemType, setItemType] = useState<GroupContentType>("post");
  const [governorateCode, setGovernorateCode] = useState<string>(
    isSuper ? "all" : (assignableGovs[0]?.code ?? ""),
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [category, setCategory] = useState("announcement");
  const [status, setStatus] = useState<GroupContentStatus>("draft");
  const [scheduledFor, setScheduledFor] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadContent() {
      try {
        const params = new URLSearchParams();
        if (govFilter !== "all") params.set("governorate", govFilter);
        if (
          workspaceTab === "post" ||
          workspaceTab === "resource" ||
          workspaceTab === "task"
        ) {
          params.set("itemType", workspaceTab);
        }

        const qs = params.toString();
        const response = await fetch(
          qs ? `/api/content?${qs}` : "/api/content",
          { cache: "no-store" },
        );
        const data = (await response.json()) as {
          ok?: boolean;
          message?: string;
          items?: GroupContentItem[];
        };

        if (cancelled) return;

        if (!response.ok || !data.ok || !Array.isArray(data.items)) {
          setError(data.message ?? "تعذر تحميل محتوى الجروبات.");
        } else {
          setError(null);
          setItems(data.items);
        }
      } catch {
        if (!cancelled) {
          setError("تعذر الاتصال بالسيرفر لجلب المحتوى.");
        }
      } finally {
        if (!cancelled) {
          setResolvedKey(queryKey);
        }
      }
    }

    void loadContent();
    return () => {
      cancelled = true;
    };
  }, [govFilter, queryKey, workspaceTab]);

  function triggerReload() {
    setReloadNonce((n) => n + 1);
  }

  function openCreate(defaultType: GroupContentType = "post") {
    setEditingItem(null);
    setItemType(defaultType);
    setGovernorateCode(
      govFilter !== "all"
        ? govFilter
        : isSuper
          ? "all"
          : (assignableGovs[0]?.code ?? ""),
    );
    setTitle("");
    setBody("");
    setResourceUrl("");
    setCategory(defaultType === "resource" ? "template" : defaultType === "task" ? "growth" : "announcement");
    setStatus(defaultType === "task" ? "todo" : "draft");
    setScheduledFor("");
    setIsPinned(false);
    setFormError(null);
    setShowEditor(true);
  }

  function openEdit(item: GroupContentItem) {
    setEditingItem(item);
    setItemType(item.itemType);
    setGovernorateCode(item.governorateCode);
    setTitle(item.title);
    setBody(item.body);
    setResourceUrl(item.resourceUrl);
    setCategory(item.category);
    setStatus(item.status);
    setScheduledFor(toDateTimeLocalValue(item.scheduledFor));
    setIsPinned(item.isPinned);
    setFormError(null);
    setShowEditor(true);
  }

  async function handleSaveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!governorateCode) {
      setFormError("اختر المحافظة أولاً.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const payload = {
        governorateCode,
        itemType,
        title: title.trim(),
        body: body.trim(),
        resourceUrl: resourceUrl.trim(),
        category,
        status,
        scheduledFor: scheduledFor
          ? new Date(scheduledFor).toISOString()
          : null,
        isPinned,
      };

      const url = editingItem
        ? `/api/content/${editingItem.id}`
        : "/api/content";
      const method = editingItem ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        item?: GroupContentItem;
      };

      if (!response.ok || !data.ok) {
        setFormError(data.message ?? "تعذر حفظ العنصر.");
        return;
      }

      setShowEditor(false);
      triggerReload();
    } catch {
      setFormError("تعذر الاتصال بالسيرفر أثناء الحفظ.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleQuickPatch(
    item: GroupContentItem,
    patch: Partial<Pick<GroupContentItem, "status" | "isPinned">>,
  ) {
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (response.ok) {
        triggerReload();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(itemId: string) {
    setBusyId(itemId);
    try {
      const response = await fetch(`/api/content/${itemId}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setItems((prev) => prev.filter((item) => item.id !== itemId));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyWhatsAppPost(item: GroupContentItem) {
    const parts = [`*${item.title}*`];
    if (item.body.trim()) parts.push(item.body.trim());
    if (item.resourceUrl.trim()) parts.push(item.resourceUrl.trim());
    try {
      await navigator.clipboard.writeText(parts.join("\n\n"));
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unsupported
    }
  }

  const visibleItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    let list = items;
    if (workspaceTab === "calendar") {
      list = items
        .filter((item) => Boolean(item.scheduledFor))
        .slice()
        .sort(
          (a, b) =>
            new Date(a.scheduledFor!).getTime() -
            new Date(b.scheduledFor!).getTime(),
        );
    }
    if (!q) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.governorateName.toLowerCase().includes(q),
    );
  }, [items, searchTerm, workspaceTab]);

  const counts = useMemo(
    () => ({
      posts: items.filter((i) => i.itemType === "post").length,
      scheduled: items.filter((i) => Boolean(i.scheduledFor)).length,
      resources: items.filter((i) => i.itemType === "resource").length,
      openTasks: items.filter(
        (i) => i.itemType === "task" && i.status !== "done",
      ).length,
    }),
    [items],
  );

  const canModifyItem = (item: GroupContentItem) =>
    isSuper ||
    (item.governorateCode !== "all" &&
      admin.managedGovernorates.includes(item.governorateCode));

  const statusChoices: GroupContentStatus[] =
    itemType === "task"
      ? ["todo", "in_progress", "done"]
      : ["draft", "scheduled", "published"];

  return (
    <div className="space-y-5">
      {/* Unassigned warning for Group Admin */}
      {!isSuper && assignableGovs.length === 0 && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 text-xs leading-6 text-amber-200">
          لم يتم تعيين محافظات لحسابك بعد. بمجرد أن يربط السوبر أدمن حسابك
          بمحافظة أو أكثر، ستتمكن من نشر المحتوى وإدارة المصادر والمهام الخاصة
          بها.
        </div>
      )}

      {/* Workspace Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <p className="text-xs text-slate-400">منشورات الواتساب</p>
          <p className="mt-1.5 font-latin text-2xl font-bold text-[#FDC903]">
            {counts.posts}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <p className="text-xs text-slate-400">مجدولة بالتقويم</p>
          <p className="mt-1.5 font-latin text-2xl font-bold text-amber-300">
            {counts.scheduled}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <p className="text-xs text-slate-400">مكتبة المصادر</p>
          <p className="mt-1.5 font-latin text-2xl font-bold text-sky-300">
            {counts.resources}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <p className="text-xs text-slate-400">مهام قيد التنفيذ</p>
          <p className="mt-1.5 font-latin text-2xl font-bold text-emerald-300">
            {counts.openTasks}
          </p>
        </div>
      </div>

      {/* Header Controls & Navigation */}
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "الكل", icon: Sparkles },
                { id: "post", label: "منشورات الواتساب", icon: FileText },
                { id: "calendar", label: "تقويم المحتوى", icon: Calendar },
                { id: "resource", label: "المصادر والروابط", icon: FolderOpen },
                { id: "task", label: "مهام الجروب", icon: ClipboardList },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = workspaceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWorkspaceTab(tab.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#FDC903] bg-[#FDC903] text-[#000B27]"
                      : "border-white/10 bg-[#020D2B] text-slate-300 hover:border-white/25"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!isSuper && assignableGovs.length === 0}
            onClick={() =>
              openCreate(
                workspaceTab === "resource" || workspaceTab === "task"
                  ? workspaceTab
                  : "post",
              )
            }
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FDC903] px-4 py-2.5 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)] hover:bg-[#FFD93D] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة محتوى / مهمة</span>
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="ابحث في العناوين والنصوص..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-2.5 pr-10 pl-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          <select
            aria-label="تصفية المحتوى حسب الجروب"
            value={govFilter}
            onChange={(e) => setGovFilter(e.target.value)}
            className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
          >
            <option value="all">
              {isSuper ? "كل المحافظات والعام" : "كل جروباتي (+ الإرشادات العامة)"}
            </option>
            {assignableGovs.map((gov) => (
              <option key={gov.code} value={gov.code}>
                {gov.nameAr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Items Feed / Calendar */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#04143D]/70 py-14 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#FDC903]" />
          <span>جاري تحميل محتوى الجروبات...</span>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/70 p-10 text-center">
          <p className="text-sm font-semibold text-white">
            {workspaceTab === "calendar"
              ? "لا توجد منشورات أو مهام مجدولة بتاريخ بعد"
              : "لا يوجد محتوى مسجل في هذا القسم حتى الآن"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            ابدأ بإضافة بوست واتساب جاهز أو مصدر تعليمي أو مهمة لتنشيط الجروب.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {visibleItems.map((item) => {
            const typeInfo = TYPE_META[item.itemType];
            const statusInfo = STATUS_LABEL[item.status];
            const editable = canModifyItem(item);
            const isBusy = busyId === item.id;
            const catLabel =
              CATEGORY_LABEL_MAP.get(item.category) ?? item.category;

            return (
              <article
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  item.isPinned
                    ? "border-[#FDC903]/45 bg-[#04143D]/95"
                    : "border-white/10 bg-[#04143D]/75"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeInfo.badgeClass}`}
                      >
                        {typeInfo.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2 py-0.5 text-[10px] text-slate-200">
                        <MapPin className="h-2.5 w-2.5 text-[#FDC903]" />
                        {item.governorateName}
                      </span>
                      <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
                        {catLabel}
                      </span>
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FDC903]/20 px-2 py-0.5 text-[10px] font-bold text-[#FDC903]">
                          <Pin className="h-2.5 w-2.5" />
                          مثبت
                        </span>
                      )}
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusInfo.cls}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {item.title}
                    </h3>
                    {item.body && (
                      <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-xs leading-6 text-slate-300">
                        {item.body}
                      </p>
                    )}
                    {item.resourceUrl && (
                      <a
                        href={item.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="mt-2 inline-flex max-w-full items-center gap-1 truncate rounded-lg border border-sky-400/25 bg-sky-400/10 px-2.5 py-1 text-[11px] text-sky-300 hover:bg-sky-400/15"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span className="truncate">{item.resourceUrl}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-white/[0.07] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>بواسطة: {item.createdByName || "الإدارة"}</span>
                    {item.scheduledFor && (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Calendar className="h-3 w-3" />
                        مجدول: {formatArabicDate(item.scheduledFor)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyWhatsAppPost(item)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FDC903]/30 bg-[#FDC903]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#FFD93D] hover:bg-[#FDC903]/20"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span>تم النسخ للواتساب</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>نسخ لواتساب</span>
                          </>
                        )}
                      </button>

                      {editable &&
                        item.itemType !== "task" &&
                        item.status !== "published" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQuickPatch(item, {
                                status: "published",
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-400/20 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>تم النشر</span>
                          </button>
                        )}

                      {editable &&
                        item.itemType === "task" &&
                        item.status !== "done" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQuickPatch(item, { status: "done" })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-400/20 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>إنهاء المهمة</span>
                          </button>
                        )}
                    </div>

                    {editable ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickPatch(item, {
                              isPinned: !item.isPinned,
                            })
                          }
                          title={item.isPinned ? "إلغاء التثبيت" : "تثبيت"}
                          className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                            item.isPinned
                              ? "border-[#FDC903]/45 bg-[#FDC903]/15 text-[#FDC903]"
                              : "border-white/10 bg-[#020D2B] text-slate-400 hover:text-white"
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`تعديل ${item.title}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#020D2B] text-slate-300 hover:border-[#FDC903]/45 hover:text-[#FDC903]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(item.id)}
                          aria-label={`حذف ${item.title}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-rose-500/25 bg-[#020D2B] text-rose-300 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-500">
                        دليل عام (للقراءة والنسخ)
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Content Modal */}
      {showEditor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? "تعديل المحتوى" : "إضافة محتوى جديد"}
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#04143D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-base font-bold text-white">
                {editingItem ? "تعديل عنصر المحتوى" : "إضافة عنصر محتوى للجروب"}
              </h2>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                aria-label="إغلاق"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="content-type"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    النوع
                  </label>
                  <select
                    id="content-type"
                    value={itemType}
                    onChange={(e) => {
                      const next = e.target.value as GroupContentType;
                      setItemType(next);
                      setStatus(next === "task" ? "todo" : "draft");
                    }}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="post">منشور واتساب جاهز</option>
                    <option value="resource">مصدر / رابط مفيد</option>
                    <option value="task">مهمة إدارة الجروب</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="content-gov"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    الجروب / المحافظة
                  </label>
                  <select
                    id="content-gov"
                    value={governorateCode}
                    onChange={(e) => setGovernorateCode(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    {isSuper && (
                      <option value="all">عام لكل المحافظات (مشترك)</option>
                    )}
                    {assignableGovs.map((gov) => (
                      <option key={gov.code} value={gov.code}>
                        {gov.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="content-title"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  العنوان *
                </label>
                <input
                  id="content-title"
                  type="text"
                  required
                  placeholder="مثال: بوست الترحيب الأسبوعي بأعضاء القاهرة"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="content-body"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  {itemType === "post"
                    ? "نص البوست (جاهز للنسخ في واتساب)"
                    : "التفاصيل والوصف"}
                </label>
                <textarea
                  id="content-body"
                  rows={5}
                  maxLength={4000}
                  placeholder="اكتب المحتوى بالتنسيق المناسب للمشاركة مع أعضاء الجروب..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-xs leading-6 text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="content-url"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  رابط مرفق (اختياري — لمصدر أو تسجيل فعالية)
                </label>
                <input
                  id="content-url"
                  type="url"
                  dir="ltr"
                  placeholder="https://..."
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-left text-xs text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="content-category"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    التصنيف
                  </label>
                  <select
                    id="content-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="content-status"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    الحالة
                  </label>
                  <select
                    id="content-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as GroupContentStatus)
                    }
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    {statusChoices.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABEL[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="content-date"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    موعد النشر / التنفيذ
                  </label>
                  <input
                    id="content-date"
                    type="datetime-local"
                    dir="ltr"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-2.5 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 accent-[#FDC903]"
                />
                <span>تثبيت في أعلى قائمة المحتوى</span>
              </label>

              {formError && (
                <p className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FDC903] px-5 py-2 text-xs font-bold text-[#000B27] hover:bg-[#FFD93D] disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{editingItem ? "حفظ التعديلات" : "إضافة العنصر"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

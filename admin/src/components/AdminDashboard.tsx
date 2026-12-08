"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import logoImg from "@/assets/logo.png";
import { GovernoratesSection } from "@/components/GovernoratesSection";
import { MemberDetailDrawer } from "@/components/MemberDetailDrawer";
import { OverviewSection } from "@/components/OverviewSection";
import { SettingsSection } from "@/components/SettingsSection";
import {
  buildWhatsAppUrl,
  type AdminUser,
  type CommunityMember,
  type CommunitySettings,
  type GovernorateGroup,
  type MemberSort,
  type MemberStatus,
  type MembersResponse,
  type ProjectStage,
} from "@/lib/backend";
import { useIsClient } from "@/lib/use-is-client";

type AdminTab = "overview" | "members" | "governorates" | "settings";

const STAGE_LABELS: Record<ProjectStage, string> = {
  idea: "فكرة لسه في البداية",
  mvp: "شغال على MVP",
  live: "عندي Startup قائم",
};

const STATUS_META: Record<
  MemberStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: "جديد",
    badgeClass: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  },
  approved: {
    label: "مقبول",
    badgeClass: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  },
  rejected: {
    label: "مرفوض",
    badgeClass: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  },
};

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

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, " ");
  const formulaSafe = /^[\s]*[=+\-@\t\r]/.test(normalized)
    ? `'${normalized}`
    : normalized;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

function downloadMembersCsv(members: CommunityMember[]) {
  const headers = [
    "الاسم",
    "البريد الإلكتروني",
    "الواتساب",
    "المحافظة",
    "مرحلة المشروع",
    "الحالة",
    "نبذة المشروع",
    "ملاحظات الإدارة",
    "تاريخ التسجيل",
  ];

  const rows = members.map((m) => [
    m.fullName,
    m.email,
    m.whatsapp,
    m.governorateName,
    STAGE_LABELS[m.stage],
    STATUS_META[m.status].label,
    m.projectBrief,
    m.adminNotes,
    m.createdAt,
  ]);

  const csvContent =
    "\uFEFF" +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `genz-startup-members-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminDashboard({ admin }: { admin: AdminUser }) {
  const router = useRouter();
  const isClient = useIsClient();

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | ProjectStage>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | MemberStatus>("all");
  const [governorateFilter, setGovernorateFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<MemberSort>("newest");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<MembersResponse | null>(null);
  const [settings, setSettings] = useState<CommunitySettings | null>(null);
  const [governorates, setGovernorates] = useState<GovernorateGroup[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [resolvedKey, setResolvedKey] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isBulkWorking, setIsBulkWorking] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [drawerMember, setDrawerMember] = useState<CommunityMember | null>(
    null,
  );
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const queryKey = `${page}:${stageFilter}:${statusFilter}:${governorateFilter}:${sortOrder}:${debouncedSearch}:${reloadKey}`;
  const isLoading = resolvedKey !== queryKey;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!isClient) return;
    let cancelled = false;

    async function fetchMembers() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
          stage: stageFilter,
          status: statusFilter,
          governorate: governorateFilter,
          sort: sortOrder,
        });
        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }

        const response = await fetch(`/api/members?${params.toString()}`, {
          cache: "no-store",
        });

        if (response.status === 401) {
          if (!cancelled) router.replace("/login");
          return;
        }

        const json = (await response.json()) as MembersResponse & {
          message?: string;
        };

        if (cancelled) return;

        if (!response.ok || !json.ok) {
          setError(json.message ?? "تعذر تحميل بيانات الأعضاء.");
        } else {
          setError(null);
          setData(json);
          setSelectedIds([]);
          setConfirmBulkDelete(false);
        }
      } catch {
        if (!cancelled) {
          setError("تعذر الاتصال بالسيرفر. تأكد من تشغيل الـ Backend.");
        }
      } finally {
        if (!cancelled) {
          setResolvedKey(queryKey);
        }
      }
    }

    void fetchMembers();
    return () => {
      cancelled = true;
    };
  }, [
    isClient,
    page,
    stageFilter,
    statusFilter,
    governorateFilter,
    sortOrder,
    debouncedSearch,
    queryKey,
    router,
  ]);

  useEffect(() => {
    if (!isClient) return;
    let cancelled = false;

    async function fetchAdminConfig() {
      try {
        const [settingsRes, govRes] = await Promise.all([
          fetch("/api/settings", { cache: "no-store" }),
          fetch("/api/governorates", { cache: "no-store" }),
        ]);

        if (settingsRes.ok) {
          const settingsJson = (await settingsRes.json()) as {
            ok?: boolean;
            settings?: CommunitySettings;
          };
          if (!cancelled && settingsJson.ok && settingsJson.settings) {
            setSettings(settingsJson.settings);
          }
        }

        if (govRes.ok) {
          const govJson = (await govRes.json()) as {
            ok?: boolean;
            governorates?: GovernorateGroup[];
          };
          if (!cancelled && govJson.ok && Array.isArray(govJson.governorates)) {
            setGovernorates(govJson.governorates);
          }
        }
      } catch {
        // Keep null/empty silently
      }
    }

    void fetchAdminConfig();
    return () => {
      cancelled = true;
    };
  }, [isClient, reloadKey]);

  function triggerReload() {
    setReloadKey((prev) => prev + 1);
  }

  async function handleStatusChange(memberId: string, nextStatus: MemberStatus) {
    setUpdatingId(memberId);
    setError(null);
    try {
      const response = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };

      if (!response.ok || !json.ok) {
        setError(json.message ?? "تعذر تحديث حالة العضو.");
        return;
      }

      triggerReload();
    } catch {
      setError("حصل خطأ أثناء تحديث حالة العضو.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(memberId: string) {
    setUpdatingId(memberId);
    setError(null);
    try {
      const response = await fetch(`/api/members/${memberId}`, {
        method: "DELETE",
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };

      if (!response.ok || !json.ok) {
        setError(json.message ?? "تعذر حذف العضو.");
        return;
      }

      if (drawerMember?.id === memberId) {
        setDrawerMember(null);
      }
      triggerReload();
    } catch {
      setError("حصل خطأ أثناء حذف السجل.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleBulkStatus(nextStatus: MemberStatus) {
    if (selectedIds.length === 0) return;
    setIsBulkWorking(true);
    setError(null);
    try {
      const response = await fetch("/api/members/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, status: nextStatus }),
      });

      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !json.ok) {
        setError(json.message ?? "تعذر تنفيذ التحديث الجماعي.");
        return;
      }

      setSelectedIds([]);
      triggerReload();
    } catch {
      setError("حصل خطأ أثناء التحديث الجماعي.");
    } finally {
      setIsBulkWorking(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setIsBulkWorking(true);
    setError(null);
    try {
      const response = await fetch("/api/members/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });

      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !json.ok) {
        setError(json.message ?? "تعذر تنفيذ الحذف الجماعي.");
        return;
      }

      setSelectedIds([]);
      setConfirmBulkDelete(false);
      triggerReload();
    } catch {
      setError("حصل خطأ أثناء الحذف الجماعي.");
    } finally {
      setIsBulkWorking(false);
    }
  }

  async function handleExportCsv() {
    setIsExporting(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "100",
        stage: stageFilter,
        status: statusFilter,
        governorate: governorateFilter,
        sort: sortOrder,
      });
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      }

      const response = await fetch(`/api/members?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await response.json()) as MembersResponse & {
        message?: string;
      };
      if (!response.ok || !json.ok) {
        setError(json.message ?? "تعذر تصدير البيانات.");
        return;
      }

      downloadMembersCsv(json.members);
    } catch {
      setError("تعذر تصدير ملف CSV حالياً.");
    } finally {
      setIsExporting(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  function toggleRowSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const summary = data?.summary;
  const members = data?.members ?? [];
  const pagination = data?.pagination;
  const allVisibleSelected =
    members.length > 0 && members.every((m) => selectedIds.includes(m.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(members.map((m) => m.id));
    }
  }

  if (!isClient) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000B27] text-sm text-slate-300">
        جاري تحميل لوحة إدارة المجتمع...
      </div>
    );
  }

  const linkedGovernoratesCount = governorates.filter(
    (g) => Boolean(g.inviteUrl.trim()) && g.isActive,
  ).length;

  const navItems: {
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: string | number;
  }[] = [
    { id: "overview", label: "نظرة عامة وتقارير", icon: LayoutDashboard },
    {
      id: "members",
      label: "إدارة الأعضاء",
      icon: Users,
      badge: summary?.newCount,
    },
    {
      id: "governorates",
      label: "جروبات المحافظات",
      icon: MapPin,
      badge:
        governorates.length > 0
          ? `${linkedGovernoratesCount}/${governorates.length}`
          : undefined,
    },
    { id: "settings", label: "إعدادات المجتمع", icon: Settings },
  ];

  const tabHeaderMeta: Record<AdminTab, { title: string; subtitle: string }> =
    {
      overview: {
        title: "لوحة القيادة والتقارير",
        subtitle: "متابعة نمو المجتمع والطلبات الجديدة في لمحة واحدة",
      },
      members: {
        title: "دليل وإدارة الأعضاء",
        subtitle: "بحث، فلترة، ملاحظات الإدارة، والقرارات الفردية والجماعية",
      },
      governorates: {
        title: "إدارة جروبات المحافظات",
        subtitle: "ربط روابط دعوة الواتساب الخاصة بكل محافظة لفرز المنضمين تلقائياً",
      },
      settings: {
        title: "إعدادات المجتمع والانضمام",
        subtitle: "التحكم في فتح التسجيل، رابط الدعوة، وقوالب الترحيب",
      },
    };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <div>
            <Image
              src={logoImg}
              alt="Gen Z Startup"
              preload
              className="h-9 w-auto object-contain"
            />
            <p className="mt-1.5 text-[11px] font-medium text-slate-400">
              بوابة إدارة المجتمع
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="إغلاق القائمة"
            className="rounded-lg p-1.5 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="أقسام الإدارة" className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FDC903] font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)]"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {(typeof item.badge === "number"
                  ? item.badge > 0
                  : Boolean(item.badge)) && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-latin text-[11px] font-bold ${
                      active
                        ? "bg-[#000B27] text-[#FDC903]"
                        : "bg-sky-400/20 text-sky-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-4">
        <div className="rounded-xl border border-white/10 bg-[#020D2B]/90 px-3.5 py-2.5">
          <p className="truncate text-xs font-semibold text-white">
            {admin.name}
          </p>
          <p
            dir="ltr"
            className="truncate font-latin text-[11px] text-slate-400"
          >
            {admin.email}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-rose-400/45 hover:bg-rose-500/12 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#000B27] text-white">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-l border-white/[0.08] bg-[#04143D]/75 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full w-64 border-l border-white/12 bg-[#04143D] shadow-2xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="إغلاق الخلفية"
            onClick={() => setMobileSidebarOpen(false)}
            className="flex-1 bg-black/60"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#000B27]/85 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="فتح قائمة الإدارة"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#04143D] text-slate-200 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div>
                <h1 className="text-base font-bold text-white sm:text-lg">
                  {tabHeaderMeta[activeTab].title}
                </h1>
                <p className="hidden text-xs text-slate-400 sm:block">
                  {tabHeaderMeta[activeTab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {settings && (
                <span
                  className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${
                    settings.registrationOpen
                      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                      : "border-amber-400/30 bg-amber-400/10 text-amber-200"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      settings.registrationOpen
                        ? "bg-emerald-400"
                        : "bg-amber-400"
                    }`}
                  />
                  <span>
                    {settings.registrationOpen
                      ? "التسجيل مفتوح"
                      : "التسجيل مغلق مؤقتاً"}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={isExporting}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">تصدير CSV</span>
              </button>

              <button
                type="button"
                onClick={triggerReload}
                title="تحديث البيانات"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">تحديث</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 space-y-5 p-4 sm:p-6">
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {activeTab === "overview" && (
            <OverviewSection
              summary={summary}
              recentMembers={members}
              onOpenMembersFilter={(nextStatus) => {
                setStatusFilter(nextStatus);
                setPage(1);
                setActiveTab("members");
              }}
              onOpenMembersGovernorate={(govCode) => {
                setGovernorateFilter(govCode);
                setStatusFilter("all");
                setStageFilter("all");
                setPage(1);
                setActiveTab("members");
              }}
              onSelectMember={(member) => setDrawerMember(member)}
              onQuickApprove={(memberId) =>
                void handleStatusChange(memberId, "approved")
              }
            />
          )}

          {activeTab === "members" && (
            <>
              {/* Search & Filters */}
              <section className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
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
                      onChange={(event) => setSearchInput(event.target.value)}
                      className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-2.5 pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:border-[#FDC903] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                    <select
                      aria-label="فلترة حسب مرحلة المشروع"
                      value={stageFilter}
                      onChange={(event) => {
                        setStageFilter(
                          event.target.value as "all" | ProjectStage,
                        );
                        setPage(1);
                      }}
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
                      onChange={(event) => {
                        setStatusFilter(
                          event.target.value as "all" | MemberStatus,
                        );
                        setPage(1);
                      }}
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
                      onChange={(event) => {
                        setGovernorateFilter(event.target.value);
                        setPage(1);
                      }}
                      className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
                    >
                      <option value="all">كل المحافظات</option>
                      <option value="unspecified">غير محدد</option>
                      {governorates.map((g) => (
                        <option key={g.code} value={g.code}>
                          {g.nameAr} ({g.membersCount})
                        </option>
                      ))}
                    </select>

                    <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                      <SlidersHorizontal className="hidden h-4 w-4 text-slate-400 sm:block" />
                      <select
                        aria-label="ترتيب الأعضاء"
                        value={sortOrder}
                        onChange={(event) => {
                          setSortOrder(event.target.value as MemberSort);
                          setPage(1);
                        }}
                        className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
                      >
                        <option value="newest">الأحدث تسجيلاً</option>
                        <option value="oldest">الأقدم تسجيلاً</option>
                        <option value="name">حسب الاسم (أ-ي)</option>
                      </select>
                    </div>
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
                      onClick={() => void handleBulkStatus("approved")}
                      className="cursor-pointer rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-400 disabled:opacity-60"
                    >
                      قبول المحدد
                    </button>
                    <button
                      type="button"
                      disabled={isBulkWorking}
                      onClick={() => void handleBulkStatus("rejected")}
                      className="cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                    >
                      رفض المحدد
                    </button>

                    {confirmBulkDelete ? (
                      <>
                        <button
                          type="button"
                          disabled={isBulkWorking}
                          onClick={() => void handleBulkDelete()}
                          className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                        >
                          تأكيد حذف ({selectedIds.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBulkDelete(false)}
                          className="cursor-pointer rounded-xl border border-white/15 px-3 py-1.5 text-xs text-slate-200"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isBulkWorking}
                        onClick={() => setConfirmBulkDelete(true)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-[#020D2B] px-3 py-1.5 text-xs text-rose-300 hover:border-rose-400/45"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف المحدد</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds([]);
                        setConfirmBulkDelete(false);
                      }}
                      className="cursor-pointer px-2 py-1 text-xs text-slate-300 underline"
                    >
                      إلغاء التحديد
                    </button>
                  </div>
                </section>
              )}

              {/* Members Table / Cards */}
              <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#04143D]/80">
                {isLoading && !data ? (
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
                      جرب تغيير الفلاتر أو انتظر تسجيل أعضاء جدد من الموقع.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-right text-sm">
                        <thead className="border-b border-white/10 bg-[#020D2B]/65 text-xs text-slate-400">
                          <tr>
                            <th className="w-10 px-4 py-3.5">
                              <input
                                type="checkbox"
                                aria-label="تحديد كل الأعضاء في الصفحة"
                                checked={allVisibleSelected}
                                onChange={toggleSelectAll}
                                className="h-4 w-4 accent-[#FDC903]"
                              />
                            </th>
                            <th className="px-4 py-3.5 font-medium">
                              العضو والمشروع
                            </th>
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
                                    onChange={() =>
                                      toggleRowSelection(member.id)
                                    }
                                    className="mt-1 h-4 w-4 accent-[#FDC903]"
                                  />
                                </td>

                                <td className="max-w-xs px-4 py-4 align-top">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setDrawerMember(member)}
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
                                    {(() => {
                                      const waUrl = buildWhatsAppUrl(
                                        member.whatsapp,
                                      );
                                      return waUrl ? (
                                        <a
                                          href={waUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 rounded-md border border-[#FDC903]/30 bg-[#FDC903]/10 px-2 py-0.5 text-[11px] font-medium text-[#FFD93D] hover:bg-[#FDC903]/20"
                                        >
                                          <MessageCircle
                                            className="h-3 w-3"
                                            aria-hidden="true"
                                          />
                                          <span>واتساب</span>
                                        </a>
                                      ) : (
                                        <span className="rounded-md border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-300">
                                          رقم غير مكتمل
                                        </span>
                                      );
                                    })()}
                                  </div>
                                </td>

                                <td className="px-4 py-4 align-top">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGovernorateFilter(member.governorate);
                                      setPage(1);
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FDC903]/25 bg-[#FDC903]/[0.08] px-2.5 py-1 text-xs font-medium text-[#FFD93D] transition-colors hover:border-[#FDC903]/50"
                                  >
                                    <MapPin
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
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
                                      void handleStatusChange(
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
                                    onClick={() => setDrawerMember(member)}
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
                    <div className="divide-y divide-white/[0.06] md:hidden">
                      {members.map((member) => {
                        const isBusy = updatingId === member.id;
                        const isChecked = selectedIds.includes(member.id);
                        const statusInfo = STATUS_META[member.status];

                        return (
                          <article key={member.id} className="space-y-3 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  aria-label={`تحديد ${member.fullName}`}
                                  checked={isChecked}
                                  onChange={() => toggleRowSelection(member.id)}
                                  className="mt-1 h-4 w-4 accent-[#FDC903]"
                                />
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => setDrawerMember(member)}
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
                                  void handleStatusChange(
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
                              <button
                                type="button"
                                onClick={() => setDrawerMember(member)}
                                className="rounded-lg border border-white/12 bg-[#020D2B] px-2.5 py-1 text-xs font-medium text-[#FFD93D]"
                              >
                                تفاصيل وملاحظات
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {/* Pagination */}
                    {pagination && pagination.totalPages > 1 && (
                      <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-slate-300 sm:px-5">
                        <span>
                          صفحة {pagination.page} من {pagination.totalPages}{" "}
                          (إجمالي {pagination.total})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={pagination.page <= 1 || isLoading}
                            onClick={() =>
                              setPage((prev) => Math.max(1, prev - 1))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 text-slate-200 hover:bg-white/5 disabled:opacity-40"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                            <span>السابق</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              pagination.page >= pagination.totalPages ||
                              isLoading
                            }
                            onClick={() => setPage((prev) => prev + 1)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 text-slate-200 hover:bg-white/5 disabled:opacity-40"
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
          )}

          {activeTab === "governorates" && (
            <GovernoratesSection
              key={governorates.length > 0 ? "gov-loaded" : "gov-loading"}
              governorates={governorates}
              onGovernoratesUpdated={(next) => setGovernorates(next)}
              onFilterMembersByGovernorate={(govCode) => {
                setGovernorateFilter(govCode);
                setStatusFilter("all");
                setStageFilter("all");
                setPage(1);
                setActiveTab("members");
              }}
            />
          )}

          {activeTab === "settings" && (
            <SettingsSection
              key={settings ? "loaded" : "loading"}
              settings={settings}
              onSettingsUpdated={(updated) => setSettings(updated)}
            />
          )}
        </main>
      </div>

      {drawerMember && (
        <MemberDetailDrawer
          key={drawerMember.id}
          member={drawerMember}
          settings={settings}
          governorates={governorates}
          onClose={() => setDrawerMember(null)}
          onUpdated={(updated) => {
            setDrawerMember(updated);
            triggerReload();
          }}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

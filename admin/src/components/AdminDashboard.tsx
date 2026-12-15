"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Menu, RefreshCw } from "lucide-react";
import { AdminSidebar, type AdminTab } from "@/components/AdminSidebar";
import { OverviewSection } from "@/components/OverviewSection";
import type {
  AdminUser,
  CommunityMember,
  CommunitySettings,
  GovernorateGroup,
  MemberSort,
  MemberStatus,
  MembersResponse,
  ProjectStage,
} from "@/lib/backend";
import { downloadMembersCsv } from "@/lib/csv";

function SectionLoadingFallback() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-2xl bg-[#04143D]/70" />
      <div className="h-72 animate-pulse rounded-2xl bg-[#04143D]/70" />
    </div>
  );
}

const MembersSection = dynamic(
  () => import("@/components/MembersSection").then((m) => m.MembersSection),
  { loading: () => <SectionLoadingFallback /> },
);

const ContentWorkspaceSection = dynamic(
  () =>
    import("@/components/ContentWorkspaceSection").then(
      (m) => m.ContentWorkspaceSection,
    ),
  { loading: () => <SectionLoadingFallback /> },
);

const GovernoratesSection = dynamic(
  () =>
    import("@/components/GovernoratesSection").then(
      (m) => m.GovernoratesSection,
    ),
  { loading: () => <SectionLoadingFallback /> },
);

const AdminAccountsSection = dynamic(
  () =>
    import("@/components/AdminAccountsSection").then(
      (m) => m.AdminAccountsSection,
    ),
  { loading: () => <SectionLoadingFallback /> },
);

const AuditLogsSection = dynamic(
  () =>
    import("@/components/AuditLogsSection").then((m) => m.AuditLogsSection),
  { loading: () => <SectionLoadingFallback /> },
);

const SettingsSection = dynamic(
  () => import("@/components/SettingsSection").then((m) => m.SettingsSection),
  { loading: () => <SectionLoadingFallback /> },
);

const MemberDetailDrawer = dynamic(() =>
  import("@/components/MemberDetailDrawer").then((m) => m.MemberDetailDrawer),
);

const AddMemberModal = dynamic(() =>
  import("@/components/AddMemberModal").then((m) => m.AddMemberModal),
);

const ChangePasswordModal = dynamic(() =>
  import("@/components/ChangePasswordModal").then((m) => m.ChangePasswordModal),
);

const SUPER_ONLY_TABS: AdminTab[] = ["admins", "audit", "settings"];
const VALID_TABS: AdminTab[] = [
  "overview",
  "members",
  "content",
  "governorates",
  "admins",
  "audit",
  "settings",
];
const VALID_STAGES: Array<"all" | ProjectStage> = [
  "all",
  "idea",
  "mvp",
  "live",
];
const VALID_STATUSES: Array<"all" | MemberStatus> = [
  "all",
  "new",
  "approved",
  "rejected",
];
const VALID_SORTS: MemberSort[] = ["newest", "oldest", "name"];

function parseEnumParam<T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return raw && allowed.includes(raw as T) ? (raw as T) : fallback;
}

const TAB_HEADER_META: Record<AdminTab, { title: string; subtitle: string }> =
  {
    overview: {
      title: "لوحة القيادة والتقارير",
      subtitle: "متابعة نمو المجتمع والطلبات الجديدة في لمحة واحدة",
    },
    members: {
      title: "دليل وإدارة الأعضاء",
      subtitle: "بحث، فلترة، تعديل البيانات، والقرارات الفردية والجماعية",
    },
    content: {
      title: "نظام إدارة الجروب والمحتوى",
      subtitle:
        "تجهيز وجدولة منشورات الواتساب، تقويم المحتوى، المصادر، ومهام الجروب",
    },
    governorates: {
      title: "إدارة جروبات المحافظات",
      subtitle:
        "روابط الدعوة، وصف الجروب، القوانين، ورسائل الترحيب المخصصة لكل محافظة",
    },
    admins: {
      title: "إدارة حسابات الإدارة والصلاحيات",
      subtitle: "إنشاء وتعيين حسابات Super Admin وGroup Admin والمحافظات المسندة",
    },
    audit: {
      title: "سجل النشاط والمراجعة",
      subtitle: "متابعة جميع الإجراءات والتعديلات التي تمت عبر المشرفين",
    },
    settings: {
      title: "إعدادات المجتمع والانضمام",
      subtitle: "التحكم في فتح التسجيل، الإيميل التجريبي، وقوالب الترحيب",
    },
  };

export function AdminDashboard({
  admin,
  initialMembersData,
  initialSettings,
  initialGovernorates,
  initialQueryKey,
}: {
  admin: AdminUser;
  initialMembersData?: MembersResponse | null;
  initialSettings?: CommunitySettings | null;
  initialGovernorates?: GovernorateGroup[];
  initialQueryKey?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSuper = admin.role === "super_admin";

  const requestedTab = parseEnumParam(
    searchParams.get("tab"),
    VALID_TABS,
    "overview",
  );
  const initialTab =
    !isSuper && SUPER_ONLY_TABS.includes(requestedTab)
      ? "overview"
      : requestedTab;

  const initialStage = parseEnumParam(
    searchParams.get("stage"),
    VALID_STAGES,
    "all",
  );
  const initialStatus = parseEnumParam(
    searchParams.get("status"),
    VALID_STATUSES,
    "all",
  );
  const initialSort = parseEnumParam(
    searchParams.get("sort"),
    VALID_SORTS,
    "newest",
  );
  const initialGovernorate = searchParams.get("governorate")?.trim() || "all";
  const initialSearch = searchParams.get("search") ?? "";
  const rawPage = Number(searchParams.get("page") || "1");
  const initialPage =
    Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim());
  const [stageFilter, setStageFilter] =
    useState<"all" | ProjectStage>(initialStage);
  const [statusFilter, setStatusFilter] =
    useState<"all" | MemberStatus>(initialStatus);
  const [governorateFilter, setGovernorateFilter] =
    useState<string>(initialGovernorate);
  const [sortOrder, setSortOrder] = useState<MemberSort>(initialSort);
  const [page, setPage] = useState(initialPage);

  const [data, setData] = useState<MembersResponse | null>(
    initialMembersData ?? null,
  );
  const [settings, setSettings] = useState<CommunitySettings | null>(
    initialSettings ?? null,
  );
  const [governorates, setGovernorates] = useState<GovernorateGroup[]>(
    initialGovernorates ?? [],
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [resolvedKey, setResolvedKey] = useState(initialQueryKey ?? "");
  const [error, setError] = useState<string | null>(null);

  const hasInitialConfigRef = useRef(
    Boolean(
      initialSettings ||
        (initialGovernorates && initialGovernorates.length > 0),
    ),
  );
  const lastFetchedReloadKeyRef = useRef(0);
  const hasSummaryRef = useRef(Boolean(initialMembersData?.summary));

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isBulkWorking, setIsBulkWorking] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [drawerMember, setDrawerMember] = useState<CommunityMember | null>(
    null,
  );
  const [showAddMember, setShowAddMember] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const queryKey = `${page}:${stageFilter}:${statusFilter}:${governorateFilter}:${sortOrder}:${debouncedSearch}:${reloadKey}`;
  const isLoading = resolvedKey !== queryKey;

  const syncUrl = useCallback(
    (overrides?: {
      tab?: AdminTab;
      stage?: "all" | ProjectStage;
      status?: "all" | MemberStatus;
      governorate?: string;
      sort?: MemberSort;
      search?: string;
      page?: number;
    }) => {
      if (typeof window === "undefined") return;
      const next = {
        tab: overrides?.tab ?? activeTab,
        stage: overrides?.stage ?? stageFilter,
        status: overrides?.status ?? statusFilter,
        governorate: overrides?.governorate ?? governorateFilter,
        sort: overrides?.sort ?? sortOrder,
        search: (overrides?.search ?? debouncedSearch).trim(),
        page: overrides?.page ?? page,
      };

      const params = new URLSearchParams();
      if (next.tab !== "overview") params.set("tab", next.tab);
      if (next.stage !== "all") params.set("stage", next.stage);
      if (next.status !== "all") params.set("status", next.status);
      if (next.governorate !== "all") {
        params.set("governorate", next.governorate);
      }
      if (next.sort !== "newest") params.set("sort", next.sort);
      if (next.search) params.set("search", next.search);
      if (next.page > 1) params.set("page", String(next.page));

      const qs = params.toString();
      const targetUrl = qs
        ? `${window.location.pathname}?${qs}`
        : window.location.pathname;
      window.history.replaceState(null, "", targetUrl);
    },
    [
      activeTab,
      debouncedSearch,
      governorateFilter,
      page,
      sortOrder,
      stageFilter,
      statusFilter,
    ],
  );

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
      syncUrl({ search: trimmed, page: 1 });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [debouncedSearch, searchInput, syncUrl]);

  useEffect(() => {
    if (resolvedKey === queryKey) {
      return;
    }

    let cancelled = false;
    const needsSummary =
      !hasSummaryRef.current || reloadKey !== lastFetchedReloadKeyRef.current;

    async function fetchMembers() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
          stage: stageFilter,
          status: statusFilter,
          governorate: governorateFilter,
          sort: sortOrder,
          includeSummary: needsSummary ? "true" : "false",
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
          lastFetchedReloadKeyRef.current = reloadKey;
          if (json.summary) {
            hasSummaryRef.current = true;
          }
          setData((prev) => ({
            ...json,
            summary: json.summary ?? prev?.summary,
          }));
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
    page,
    stageFilter,
    statusFilter,
    governorateFilter,
    sortOrder,
    debouncedSearch,
    reloadKey,
    queryKey,
    resolvedKey,
    router,
  ]);

  useEffect(() => {
    if (reloadKey === 0 && hasInitialConfigRef.current) {
      return;
    }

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

        if (!cancelled) {
          hasInitialConfigRef.current = true;
        }
      } catch {
        // Keep current config silently
      }
    }

    void fetchAdminConfig();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function triggerReload() {
    setReloadKey((prev) => prev + 1);
  }

  function selectTab(nextTab: AdminTab) {
    if (!isSuper && SUPER_ONLY_TABS.includes(nextTab)) return;
    setActiveTab(nextTab);
    syncUrl({ tab: nextTab });
  }

  async function handleStatusChange(
    memberId: string,
    nextStatus: MemberStatus,
  ) {
    setUpdatingId(memberId);
    setError(null);
    try {
      const response = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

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
      setError("حصل خطأ أثناء تحديث الحالة.");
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
        stage: stageFilter,
        status: statusFilter,
        governorate: governorateFilter,
        sort: sortOrder,
      });
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      }

      const response = await fetch(`/api/members/export?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
        members?: CommunityMember[];
      };
      if (!response.ok || !json.ok || !Array.isArray(json.members)) {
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

  const summary = data?.summary;
  const members = data?.members ?? [];
  const pagination = data?.pagination;
  const linkedGovernoratesBadge = useMemo(() => {
    if (governorates.length === 0) return undefined;
    const linked = governorates.filter(
      (g) => Boolean(g.inviteUrl.trim()) && g.isActive,
    ).length;
    return `${linked}/${governorates.length}`;
  }, [governorates]);

  const scopedGovSummary = useMemo(() => {
    if (isSuper) return null;
    if (governorates.length === 0) return "بدون محافظات مسندة";
    return governorates.map((g) => g.nameAr).join("، ");
  }, [governorates, isSuper]);

  return (
    <div className="flex min-h-screen bg-[#000B27] text-white">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-l border-white/[0.08] bg-[#04143D]/75 lg:block">
        <AdminSidebar
          admin={admin}
          activeTab={activeTab}
          newMembersCount={summary?.newCount}
          linkedGovernoratesBadge={linkedGovernoratesBadge}
          isLoggingOut={isLoggingOut}
          onSelectTab={selectTab}
          onOpenChangePassword={() => setShowChangePassword(true)}
          onLogout={() => void handleLogout()}
        />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full w-64 border-l border-white/12 bg-[#04143D] shadow-2xl">
            <AdminSidebar
              admin={admin}
              activeTab={activeTab}
              newMembersCount={summary?.newCount}
              linkedGovernoratesBadge={linkedGovernoratesBadge}
              isLoggingOut={isLoggingOut}
              onSelectTab={selectTab}
              onOpenChangePassword={() => setShowChangePassword(true)}
              onLogout={() => void handleLogout()}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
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
                  {TAB_HEADER_META[activeTab].title}
                </h1>
                <p className="hidden text-xs text-slate-400 sm:block">
                  {scopedGovSummary
                    ? `نطاق إدارتك: ${scopedGovSummary}`
                    : TAB_HEADER_META[activeTab].subtitle}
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
                title="تصدير جميع النتائج المطابقة للفلاتر"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">تصدير الكل CSV</span>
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
              governorates={governorates}
              onOpenMembersFilter={(nextStatus) => {
                setStatusFilter(nextStatus);
                setPage(1);
                setActiveTab("members");
                syncUrl({ tab: "members", status: nextStatus, page: 1 });
              }}
              onOpenMembersGovernorate={(govCode) => {
                setGovernorateFilter(govCode);
                setStatusFilter("all");
                setStageFilter("all");
                setPage(1);
                setActiveTab("members");
                syncUrl({
                  tab: "members",
                  governorate: govCode,
                  status: "all",
                  stage: "all",
                  page: 1,
                });
              }}
              onSelectMember={(member) => setDrawerMember(member)}
              onQuickApprove={(memberId) =>
                void handleStatusChange(memberId, "approved")
              }
            />
          )}

          {activeTab === "members" && (
            <MembersSection
              isSuperAdmin={isSuper}
              members={members}
              pagination={pagination}
              isLoading={isLoading}
              hasData={Boolean(data)}
              searchInput={searchInput}
              stageFilter={stageFilter}
              statusFilter={statusFilter}
              governorateFilter={governorateFilter}
              sortOrder={sortOrder}
              governorates={governorates}
              settings={settings}
              selectedIds={selectedIds}
              updatingId={updatingId}
              isBulkWorking={isBulkWorking}
              confirmBulkDelete={confirmBulkDelete}
              onSearchChange={(val) => setSearchInput(val)}
              onStageChange={(val) => {
                setStageFilter(val);
                setPage(1);
                syncUrl({ stage: val, page: 1 });
              }}
              onStatusChange={(val) => {
                setStatusFilter(val);
                setPage(1);
                syncUrl({ status: val, page: 1 });
              }}
              onGovernorateChange={(val) => {
                setGovernorateFilter(val);
                setPage(1);
                syncUrl({ governorate: val, page: 1 });
              }}
              onSortChange={(val) => {
                setSortOrder(val);
                setPage(1);
                syncUrl({ sort: val, page: 1 });
              }}
              onResetFilters={() => {
                setSearchInput("");
                setDebouncedSearch("");
                setStageFilter("all");
                setStatusFilter("all");
                setGovernorateFilter("all");
                setPage(1);
                syncUrl({
                  search: "",
                  stage: "all",
                  status: "all",
                  governorate: "all",
                  page: 1,
                });
              }}
              onOpenAddMember={() => setShowAddMember(true)}
              onSelectMember={(member) => setDrawerMember(member)}
              onToggleRow={(id) =>
                setSelectedIds((prev) =>
                  prev.includes(id)
                    ? prev.filter((item) => item !== id)
                    : [...prev, id],
                )
              }
              onToggleAll={() => {
                const allSelected =
                  members.length > 0 &&
                  members.every((m) => selectedIds.includes(m.id));
                setSelectedIds(allSelected ? [] : members.map((m) => m.id));
              }}
              onStatusUpdate={(memberId, nextStatus) =>
                void handleStatusChange(memberId, nextStatus)
              }
              onBulkStatus={(nextStatus) => void handleBulkStatus(nextStatus)}
              onConfirmBulkDeleteChange={setConfirmBulkDelete}
              onBulkDelete={() => void handleBulkDelete()}
              onClearSelection={() => {
                setSelectedIds([]);
                setConfirmBulkDelete(false);
              }}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                syncUrl({ page: nextPage });
              }}
            />
          )}

          {activeTab === "content" && (
            <ContentWorkspaceSection
              admin={admin}
              governorates={governorates}
            />
          )}

          {activeTab === "governorates" && (
            <GovernoratesSection
              key={governorates.length > 0 ? "gov-loaded" : "gov-loading"}
              admin={admin}
              governorates={governorates}
              onGovernoratesUpdated={(next) => setGovernorates(next)}
              onFilterMembersByGovernorate={(govCode) => {
                setGovernorateFilter(govCode);
                setStatusFilter("all");
                setStageFilter("all");
                setPage(1);
                setActiveTab("members");
                syncUrl({
                  tab: "members",
                  governorate: govCode,
                  status: "all",
                  stage: "all",
                  page: 1,
                });
              }}
            />
          )}

          {isSuper && activeTab === "admins" && (
            <AdminAccountsSection
              currentAdmin={admin}
              governorates={governorates}
            />
          )}

          {isSuper && activeTab === "audit" && (
            <AuditLogsSection governorates={governorates} />
          )}

          {isSuper && activeTab === "settings" && (
            <SettingsSection
              key={settings ? "loaded" : "loading"}
              settings={settings}
              onSettingsUpdated={(updated) => setSettings(updated)}
              onOpenChangePassword={() => setShowChangePassword(true)}
            />
          )}
        </main>
      </div>

      {drawerMember && (
        <MemberDetailDrawer
          key={drawerMember.id}
          member={drawerMember}
          isSuperAdmin={isSuper}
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

      {showAddMember && (
        <AddMemberModal
          isSuperAdmin={isSuper}
          governorates={governorates}
          onClose={() => setShowAddMember(false)}
          onCreated={() => {
            setShowAddMember(false);
            triggerReload();
          }}
        />
      )}

      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}
    </div>
  );
}

"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Menu, RefreshCw } from "lucide-react";
import { AdminSidebar, type AdminTab } from "@/components/AdminSidebar";
import { OverviewSection } from "@/components/OverviewSection";
import {
  AdminAccountsSkeleton,
  AuditLogsSkeleton,
  MembersSectionSkeleton,
  SettingsSkeleton,
  TasksSectionSkeleton,
} from "@/components/Skeletons";
import {
  type AdminUser,
  type CommunityMember,
  type CommunitySettings,
  type FollowUpStatus,
  hasAdminPermission,
  hasAnyAdminPermission,
  type MemberSort,
  type MemberStatus,
  type MembersResponse,
  type ProjectStage,
  type WhatsAppTemplateKey,
} from "@/lib/backend";
import {
  invalidateClientCache,
  readClientCache,
  writeClientCache,
} from "@/lib/clientCache";
import { downloadMembersCsv } from "@/lib/csv";

const MembersSection = dynamic(
  () => import("@/components/MembersSection").then((m) => m.MembersSection),
  { loading: () => <MembersSectionSkeleton /> },
);

const TasksTargetsSection = dynamic(
  () =>
    import("@/components/TasksTargetsSection").then(
      (m) => m.TasksTargetsSection,
    ),
  { loading: () => <TasksSectionSkeleton /> },
);

const AdminAccountsSection = dynamic(
  () =>
    import("@/components/AdminAccountsSection").then(
      (m) => m.AdminAccountsSection,
    ),
  { loading: () => <AdminAccountsSkeleton /> },
);

const AuditLogsSection = dynamic(
  () =>
    import("@/components/AuditLogsSection").then((m) => m.AuditLogsSection),
  { loading: () => <AuditLogsSkeleton /> },
);

const SettingsSection = dynamic(
  () => import("@/components/SettingsSection").then((m) => m.SettingsSection),
  { loading: () => <SettingsSkeleton /> },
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

const VALID_TABS: AdminTab[] = [
  "overview",
  "members",
  "tasks",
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
const VALID_FOLLOW_UPS: Array<"all" | FollowUpStatus> = [
  "all",
  "pending",
  "contacted",
  "invited",
  "joined",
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
    tasks: {
      title: "إدارة المهام والأهداف",
      subtitle:
        "توزيع الـ Tasks والـ Targets على المشرفين ومتابعة نسب الإنجاز",
    },
    admins: {
      title: "إدارة حسابات الإدارة والصلاحيات",
      subtitle: "إنشاء وتعيين حسابات Super Admin ومشرفي المجتمع",
    },
    audit: {
      title: "سجل النشاط والمراجعة",
      subtitle: "متابعة جميع الإجراءات والتعديلات التي تمت عبر المشرفين",
    },
    settings: {
      title: "إعدادات المجتمع والانضمام",
      subtitle:
        "التحكم في فتح التسجيل، رابط الـ Community، الإيميل التجريبي، وقوالب الترحيب",
    },
  };

export function AdminDashboard({
  admin,
  initialMembersData,
  initialSettings,
  initialQueryKey,
}: {
  admin: AdminUser;
  initialMembersData?: MembersResponse | null;
  initialSettings?: CommunitySettings | null;
  initialQueryKey?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSuper = admin.role === "super_admin";

  const canViewMembers = hasAdminPermission(admin, "members.view");
  const canManageMembers = hasAdminPermission(admin, "members.manage");
  const canOutreachMembers = hasAdminPermission(admin, "members.outreach");
  const canExportMembers = hasAdminPermission(admin, "members.export");
  const canDeleteMembers = hasAdminPermission(admin, "members.delete");
  const canViewTasks = hasAnyAdminPermission(admin, [
    "tasks.view",
    "tasks.manage",
  ]);
  const canViewAudit = hasAdminPermission(admin, "audit.view");
  const canManageSettings = hasAdminPermission(admin, "settings.manage");

  function canAccessTab(tab: AdminTab): boolean {
    switch (tab) {
      case "overview":
      case "members":
        return canViewMembers;
      case "tasks":
        return canViewTasks;
      case "admins":
        return isSuper;
      case "audit":
        return canViewAudit;
      case "settings":
        return canManageSettings;
      default:
        return false;
    }
  }

  const firstAllowedTab: AdminTab = canViewMembers
    ? "overview"
    : canViewTasks
      ? "tasks"
      : canViewAudit
        ? "audit"
        : canManageSettings
          ? "settings"
          : "overview";

  const requestedTab = parseEnumParam(
    searchParams.get("tab"),
    VALID_TABS,
    firstAllowedTab,
  );
  const initialTab = canAccessTab(requestedTab)
    ? requestedTab
    : firstAllowedTab;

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
  const initialFollowUp = parseEnumParam(
    searchParams.get("followUp"),
    VALID_FOLLOW_UPS,
    "all",
  );
  const initialAssignedTo = searchParams.get("assignedTo")?.trim() || "all";
  const initialTag = searchParams.get("tag")?.trim() || "";
  const initialSort = parseEnumParam(
    searchParams.get("sort"),
    VALID_SORTS,
    "newest",
  );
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
  const [followUpFilter, setFollowUpFilter] =
    useState<"all" | FollowUpStatus>(initialFollowUp);
  const [assignedToFilter, setAssignedToFilter] =
    useState<string>(initialAssignedTo);
  const [tagFilter, setTagFilter] = useState<string>(initialTag);
  const [sortOrder, setSortOrder] = useState<MemberSort>(initialSort);
  const [page, setPage] = useState(initialPage);

  const [data, setData] = useState<MembersResponse | null>(
    initialMembersData ?? null,
  );
  const [settings, setSettings] = useState<CommunitySettings | null>(
    initialSettings ?? null,
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [resolvedKey, setResolvedKey] = useState(initialQueryKey ?? "");
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const hasInitialConfigRef = useRef(Boolean(initialSettings));
  const lastFetchedReloadKeyRef = useRef(0);
  const hasSummaryRef = useRef(Boolean(initialMembersData?.summary));

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isBulkWorking, setIsBulkWorking] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [drawerMember, setDrawerMember] = useState<CommunityMember | null>(
    null,
  );
  const [drawerInitialTab, setDrawerInitialTab] = useState<
    "overview" | "outreach" | "activity"
  >("overview");
  const [showAddMember, setShowAddMember] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const queryKey = `${page}:${stageFilter}:${statusFilter}:${followUpFilter}:${assignedToFilter}:${tagFilter}:${sortOrder}:${debouncedSearch}:${reloadKey}`;
  const isLoading = canViewMembers && resolvedKey !== queryKey;

  const syncUrl = useCallback(
    (overrides?: {
      tab?: AdminTab;
      stage?: "all" | ProjectStage;
      status?: "all" | MemberStatus;
      followUp?: "all" | FollowUpStatus;
      assignedTo?: string;
      tag?: string;
      sort?: MemberSort;
      search?: string;
      page?: number;
    }) => {
      if (typeof window === "undefined") return;
      const next = {
        tab: overrides?.tab ?? activeTab,
        stage: overrides?.stage ?? stageFilter,
        status: overrides?.status ?? statusFilter,
        followUp: overrides?.followUp ?? followUpFilter,
        assignedTo: overrides?.assignedTo ?? assignedToFilter,
        tag: (overrides?.tag ?? tagFilter).trim(),
        sort: overrides?.sort ?? sortOrder,
        search: (overrides?.search ?? debouncedSearch).trim(),
        page: overrides?.page ?? page,
      };

      const params = new URLSearchParams();
      if (next.tab !== "overview") params.set("tab", next.tab);
      if (next.stage !== "all") params.set("stage", next.stage);
      if (next.status !== "all") params.set("status", next.status);
      if (next.followUp !== "all") params.set("followUp", next.followUp);
      if (next.assignedTo !== "all") params.set("assignedTo", next.assignedTo);
      if (next.tag) params.set("tag", next.tag);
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
      assignedToFilter,
      debouncedSearch,
      followUpFilter,
      page,
      sortOrder,
      stageFilter,
      statusFilter,
      tagFilter,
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
    if (initialMembersData && initialQueryKey) {
      writeClientCache(`members:${initialQueryKey}`, initialMembersData);
    }
  }, [initialMembersData, initialQueryKey]);

  useEffect(() => {
    if (!canViewMembers || resolvedKey === queryKey) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    const cacheKey = `members:${queryKey}`;
    const needsSummary =
      !hasSummaryRef.current || reloadKey !== lastFetchedReloadKeyRef.current;

    async function fetchMembers() {
      const cached =
        reloadKey === lastFetchedReloadKeyRef.current
          ? readClientCache<MembersResponse>(cacheKey, 15_000)
          : null;
      if (cached?.isFresh) {
        await Promise.resolve();
        if (cancelled) return;
        setError(null);
        setData((prev) => ({
          ...cached.value,
          summary: cached.value.summary ?? prev?.summary,
        }));
        setSelectedIds([]);
        setConfirmBulkDelete(false);
        setResolvedKey(queryKey);
        return;
      }

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
          stage: stageFilter,
          status: statusFilter,
          followUp: followUpFilter,
          assignedTo: assignedToFilter,
          sort: sortOrder,
          includeSummary: needsSummary ? "true" : "false",
        });
        if (tagFilter) {
          params.set("tag", tagFilter);
        }
        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }

        const response = await fetch(`/api/members?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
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
          setData((prev) => {
            const merged = {
              ...json,
              summary: json.summary ?? prev?.summary,
            };
            writeClientCache(cacheKey, merged);
            return merged;
          });
          setSelectedIds([]);
          setConfirmBulkDelete(false);
        }
      } catch (err) {
        if (
          !cancelled &&
          !(err instanceof DOMException && err.name === "AbortError")
        ) {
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
      controller.abort();
    };
  }, [
    page,
    stageFilter,
    statusFilter,
    followUpFilter,
    assignedToFilter,
    tagFilter,
    sortOrder,
    debouncedSearch,
    reloadKey,
    queryKey,
    resolvedKey,
    canViewMembers,
    router,
  ]);

  useEffect(() => {
    if (reloadKey === 0 && hasInitialConfigRef.current) {
      return;
    }

    let cancelled = false;

    async function fetchAdminConfig() {
      try {
        const settingsRes = await fetch("/api/settings", { cache: "no-store" });

        if (settingsRes.ok) {
          const settingsJson = (await settingsRes.json()) as {
            ok?: boolean;
            settings?: CommunitySettings;
          };
          if (!cancelled && settingsJson.ok && settingsJson.settings) {
            setSettings(settingsJson.settings);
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
    invalidateClientCache("members:");
    invalidateClientCache("activity:");
    invalidateClientCache("audit:");
    setReloadKey((prev) => prev + 1);
  }

  function selectTab(nextTab: AdminTab) {
    if (!canAccessTab(nextTab)) return;
    startTransition(() => {
      setActiveTab(nextTab);
    });
    syncUrl({ tab: nextTab });
  }

  async function handleQuickMemberPatch(
    memberId: string,
    patch: Partial<{
      status: MemberStatus;
      followUpStatus: FollowUpStatus;
      assignedTo: string | null;
      tags: string[];
    }>,
  ) {
    setUpdatingId(memberId);
    setError(null);
    setActionBanner(null);
    try {
      const response = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
        member?: CommunityMember;
      };
      if (!response.ok || !json.ok) {
        setError(json.message ?? "تعذر تنفيذ الإجراء على العضو.");
        return;
      }

      if (json.member && drawerMember?.id === memberId) {
        setDrawerMember(json.member);
      }
      triggerReload();
    } catch {
      setError("حصل خطأ أثناء تنفيذ الإجراء على العضو.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleRecordContact(
    memberId: string,
    channel: "whatsapp" | "email" | "note",
    templateKey?: WhatsAppTemplateKey,
    followUpStatus?: FollowUpStatus,
  ) {
    try {
      const response = await fetch(`/api/members/${memberId}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          templateKey: templateKey ?? "",
          ...(followUpStatus ? { followUpStatus } : {}),
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        member?: CommunityMember;
      };
      if (response.ok && json.ok && json.member) {
        if (drawerMember?.id === memberId) {
          setDrawerMember(json.member);
        }
        triggerReload();
      }
    } catch {
      // Non-blocking telemetry
    }
  }

  async function handleDelete(memberId: string) {
    setUpdatingId(memberId);
    setError(null);
    setActionBanner(null);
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

  async function runBulkAction(
    endpoint: string,
    body: Record<string, unknown>,
    fallbackError: string,
    successText?: string,
  ) {
    if (selectedIds.length === 0) return;
    setIsBulkWorking(true);
    setError(null);
    setActionBanner(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !json.ok) {
        setError(json.message ?? fallbackError);
        return;
      }

      const feedback = json.message || successText || null;
      if (feedback) {
        setActionBanner(feedback);
      }
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      triggerReload();
    } catch {
      setError(fallbackError);
    } finally {
      setIsBulkWorking(false);
    }
  }

  async function handleBulkStatus(nextStatus: MemberStatus) {
    await runBulkAction(
      "/api/members/bulk-status",
      { ids: selectedIds, status: nextStatus },
      "تعذر تنفيذ التحديث الجماعي.",
    );
  }

  async function handleBulkFollowUp(nextFollowUp: FollowUpStatus) {
    await runBulkAction(
      "/api/members/bulk-follow-up",
      { ids: selectedIds, followUpStatus: nextFollowUp },
      "تعذر تحديث حالة المتابعة جماعياً.",
    );
  }

  async function handleBulkAssign(nextAdminId: string | null) {
    await runBulkAction(
      "/api/members/bulk-assign",
      { ids: selectedIds, assignedTo: nextAdminId },
      "تعذر إسناد المتابعة جماعياً.",
    );
  }

  async function handleBulkEmail(preset: "welcome" | "follow_up") {
    await runBulkAction(
      "/api/members/bulk-email",
      { ids: selectedIds.slice(0, 25), preset },
      "تعذر إرسال البريد الجماعي.",
      "تم إرسال البريد الجماعي بنجاح.",
    );
  }

  async function handleBulkDelete() {
    await runBulkAction(
      "/api/members/bulk-delete",
      { ids: selectedIds },
      "تعذر تنفيذ الحذف الجماعي.",
    );
  }

  function handleExportSelectedCsv() {
    const selectedMembers = members.filter((m) => selectedIds.includes(m.id));
    if (selectedMembers.length === 0) return;
    downloadMembersCsv(selectedMembers);
  }

  async function handleExportCsv() {
    setIsExporting(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        stage: stageFilter,
        status: statusFilter,
        followUp: followUpFilter,
        assignedTo: assignedToFilter,
        sort: sortOrder,
      });
      if (tagFilter) {
        params.set("tag", tagFilter);
      }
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

  return (
    <div className="flex min-h-screen bg-[#000B27] text-white">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-l border-white/[0.08] bg-[#04143D]/75 lg:block">
        <AdminSidebar
          admin={admin}
          activeTab={activeTab}
          newMembersCount={summary?.newCount}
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
                  {TAB_HEADER_META[activeTab].subtitle}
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

              {canViewMembers && canExportMembers && (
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
              )}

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

          {actionBanner && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-200 sm:text-sm">
              <span>{actionBanner}</span>
              <button
                type="button"
                onClick={() => setActionBanner(null)}
                className="cursor-pointer text-xs underline"
              >
                إغلاق
              </button>
            </div>
          )}

          {canViewMembers && activeTab === "overview" && (
            <OverviewSection
              summary={summary}
              recentMembers={members}
              isLoading={isLoading}
              canManageMembers={canManageMembers}
              onOpenMembersFilter={(nextStatus) => {
                startTransition(() => {
                  setStatusFilter(nextStatus);
                  setPage(1);
                  setActiveTab("members");
                });
                syncUrl({ tab: "members", status: nextStatus, page: 1 });
              }}
              onSelectMember={(member) => {
                setDrawerInitialTab("overview");
                setDrawerMember(member);
              }}
              onQuickApprove={(memberId) =>
                void handleQuickMemberPatch(memberId, { status: "approved" })
              }
            />
          )}

          {canViewMembers && activeTab === "members" && (
            <MembersSection
              members={members}
              pagination={pagination}
              isLoading={isLoading}
              hasData={Boolean(data)}
              canManageMembers={canManageMembers}
              canOutreachMembers={canOutreachMembers}
              canExportMembers={canExportMembers}
              canDeleteMembers={canDeleteMembers}
              searchInput={searchInput}
              stageFilter={stageFilter}
              statusFilter={statusFilter}
              followUpFilter={followUpFilter}
              assignedToFilter={assignedToFilter}
              tagFilter={tagFilter}
              sortOrder={sortOrder}
              moderators={summary?.moderators ?? []}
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
              onFollowUpChange={(val) => {
                setFollowUpFilter(val);
                setPage(1);
                syncUrl({ followUp: val, page: 1 });
              }}
              onAssignedToChange={(val) => {
                setAssignedToFilter(val);
                setPage(1);
                syncUrl({ assignedTo: val, page: 1 });
              }}
              onTagChange={(val) => {
                setTagFilter(val);
                setPage(1);
                syncUrl({ tag: val, page: 1 });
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
                setFollowUpFilter("all");
                setAssignedToFilter("all");
                setTagFilter("");
                setPage(1);
                syncUrl({
                  search: "",
                  stage: "all",
                  status: "all",
                  followUp: "all",
                  assignedTo: "all",
                  tag: "",
                  page: 1,
                });
              }}
              onOpenAddMember={() => setShowAddMember(true)}
              onSelectMember={(member, tab = "overview") => {
                setDrawerInitialTab(tab);
                setDrawerMember(member);
              }}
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
              onQuickPatch={(memberId, patch) =>
                void handleQuickMemberPatch(memberId, patch)
              }
              onQuickDelete={(memberId) => void handleDelete(memberId)}
              onRecordContact={(memberId, channel, templateKey, followUp) =>
                void handleRecordContact(
                  memberId,
                  channel,
                  templateKey,
                  followUp,
                )
              }
              onBulkStatus={(nextStatus) => void handleBulkStatus(nextStatus)}
              onBulkFollowUp={(nextFollowUp) =>
                void handleBulkFollowUp(nextFollowUp)
              }
              onBulkAssign={(nextAdminId) => void handleBulkAssign(nextAdminId)}
              onBulkEmail={(preset) => void handleBulkEmail(preset)}
              onExportSelected={handleExportSelectedCsv}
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

          {canViewTasks && activeTab === "tasks" && (
            <TasksTargetsSection admin={admin} />
          )}

          {isSuper && activeTab === "admins" && (
            <AdminAccountsSection currentAdmin={admin} />
          )}

          {canViewAudit && activeTab === "audit" && <AuditLogsSection />}

          {canManageSettings && activeTab === "settings" && (
            <SettingsSection
              key={settings ? "loaded" : "loading"}
              settings={settings}
              onSettingsUpdated={(updated) => setSettings(updated)}
              onOpenChangePassword={() => setShowChangePassword(true)}
            />
          )}
        </main>
      </div>

      {canViewMembers && drawerMember && (
        <MemberDetailDrawer
          key={`${drawerMember.id}:${drawerInitialTab}`}
          member={drawerMember}
          initialTab={drawerInitialTab}
          moderators={summary?.moderators ?? []}
          settings={settings}
          canManage={canManageMembers}
          canOutreach={canOutreachMembers}
          canDelete={canDeleteMembers}
          onClose={() => setDrawerMember(null)}
          onUpdated={(updated) => {
            setDrawerMember(updated);
            triggerReload();
          }}
          onDelete={handleDelete}
        />
      )}

      {canManageMembers && showAddMember && (
        <AddMemberModal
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

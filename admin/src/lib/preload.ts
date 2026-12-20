import type { AdminTab } from "@/components/AdminSidebar";

const loadedFlags = new Set<string>();

function runPreloadOnce(key: string, importer: () => Promise<unknown>): void {
  if (loadedFlags.has(key)) return;
  loadedFlags.add(key);
  void importer().catch(() => {
    loadedFlags.delete(key);
  });
}

export function preloadMembersSection(): void {
  runPreloadOnce("tab:members", () => import("@/components/MembersSection"));
}

export function preloadTasksTargetsSection(): void {
  runPreloadOnce("tab:tasks", () => import("@/components/TasksTargetsSection"));
}

export function preloadAdminAccountsSection(): void {
  runPreloadOnce(
    "tab:admins",
    () => import("@/components/AdminAccountsSection"),
  );
}

export function preloadAuditLogsSection(): void {
  runPreloadOnce("tab:audit", () => import("@/components/AuditLogsSection"));
}

export function preloadSettingsSection(): void {
  runPreloadOnce("tab:settings", () => import("@/components/SettingsSection"));
}

export function preloadMemberDetailDrawer(): void {
  runPreloadOnce(
    "modal:drawer",
    () => import("@/components/MemberDetailDrawer"),
  );
}

export function preloadAddMemberModal(): void {
  runPreloadOnce("modal:add", () => import("@/components/AddMemberModal"));
}

export function preloadChangePasswordModal(): void {
  runPreloadOnce(
    "modal:pwd",
    () => import("@/components/ChangePasswordModal"),
  );
}

/** Preloads code-split bundles on hover or focus so tab transitions feel instantaneous. */
export function preloadAdminTab(tab: AdminTab): void {
  switch (tab) {
    case "members":
      preloadMembersSection();
      break;
    case "tasks":
      preloadTasksTargetsSection();
      break;
    case "admins":
      preloadAdminAccountsSection();
      break;
    case "audit":
      preloadAuditLogsSection();
      break;
    case "settings":
      preloadSettingsSection();
      break;
    case "overview":
    default:
      break;
  }
}

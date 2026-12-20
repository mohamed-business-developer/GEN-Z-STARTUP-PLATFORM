export type AdminRole = "super_admin" | "community_admin";

export const COMMUNITY_PERMISSIONS = [
  "members.view",
  "members.manage",
  "members.outreach",
  "members.export",
  "members.delete",
  "tasks.view",
  "tasks.manage",
  "audit.view",
  "settings.manage",
] as const;

export type CommunityPermission = (typeof COMMUNITY_PERMISSIONS)[number];

const PERMISSION_SET = new Set<string>(COMMUNITY_PERMISSIONS);

export const DEFAULT_COMMUNITY_PERMISSIONS: readonly CommunityPermission[] = [
  "members.view",
  "members.manage",
  "members.outreach",
  "members.export",
  "tasks.view",
];

export interface ScopedAdminIdentity {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions: CommunityPermission[];
  managedGovernorates: string[];
}

export function normalizeAdminRole(
  rawRole: string | null | undefined,
): AdminRole {
  if (rawRole === "community_admin" || rawRole === "group_admin") {
    return "community_admin";
  }
  return "super_admin";
}

export function isSuperAdmin(
  admin: Pick<ScopedAdminIdentity, "role"> | null | undefined,
): boolean {
  return admin?.role === "super_admin";
}

export function normalizeAdminPermissions(
  rawPermissions: unknown,
  role: AdminRole,
): CommunityPermission[] {
  if (role === "super_admin") {
    return [...COMMUNITY_PERMISSIONS];
  }

  const baseList: CommunityPermission[] = Array.isArray(rawPermissions)
    ? Array.from(
        new Set(
          rawPermissions.filter(
            (item): item is CommunityPermission =>
              typeof item === "string" && PERMISSION_SET.has(item),
          ),
        ),
      )
    : [...DEFAULT_COMMUNITY_PERMISSIONS];

  const finalSet = new Set<CommunityPermission>(baseList);
  if (
    finalSet.has("members.manage") ||
    finalSet.has("members.outreach") ||
    finalSet.has("members.export") ||
    finalSet.has("members.delete")
  ) {
    finalSet.add("members.view");
  }
  if (finalSet.has("tasks.manage")) {
    finalSet.add("tasks.view");
  }

  return COMMUNITY_PERMISSIONS.filter((p) => finalSet.has(p));
}

export function hasPermission(
  admin:
    | Pick<ScopedAdminIdentity, "role" | "permissions">
    | null
    | undefined,
  permission: CommunityPermission,
): boolean {
  if (!admin) return false;
  if (isSuperAdmin(admin)) return true;
  return admin.permissions.includes(permission);
}

export function hasAnyPermission(
  admin:
    | Pick<ScopedAdminIdentity, "role" | "permissions">
    | null
    | undefined,
  permissions: readonly CommunityPermission[],
): boolean {
  if (!admin) return false;
  if (isSuperAdmin(admin)) return true;
  return permissions.some((permission) =>
    admin.permissions.includes(permission),
  );
}

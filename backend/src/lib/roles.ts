export type AdminRole = "super_admin" | "group_admin";

export interface ScopedAdminIdentity {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  managedGovernorates: string[];
}

export function normalizeAdminRole(rawRole: string | null | undefined): AdminRole {
  if (rawRole === "group_admin") {
    return "group_admin";
  }
  return "super_admin";
}

export function isSuperAdmin(
  admin: Pick<ScopedAdminIdentity, "role"> | null | undefined,
): boolean {
  return admin?.role === "super_admin";
}

export function canAccessGovernorate(
  admin: Pick<ScopedAdminIdentity, "role" | "managedGovernorates">,
  governorateCode: string,
): boolean {
  if (
    isSuperAdmin(admin) ||
    admin.managedGovernorates.length === 0 ||
    governorateCode === "unspecified"
  ) {
    return true;
  }
  return admin.managedGovernorates.includes(governorateCode);
}

/**
 * Resolves the effective SQL scope for a request.
 * Unassigned Community moderators (empty managedGovernorates) manage all Community members;
 * legacy scoped moderators still retain access to general ('unspecified') Community members.
 */
export function resolveScopedGovernorateFilter(
  admin: Pick<ScopedAdminIdentity, "role" | "managedGovernorates">,
  requestedGovernorate: string,
):
  | { allowed: true; mode: "all" }
  | { allowed: true; mode: "single"; code: string }
  | { allowed: true; mode: "list"; codes: string[] }
  | { allowed: false } {
  if (isSuperAdmin(admin) || admin.managedGovernorates.length === 0) {
    if (requestedGovernorate === "all") {
      return { allowed: true, mode: "all" };
    }
    return { allowed: true, mode: "single", code: requestedGovernorate };
  }

  const assigned = Array.from(
    new Set(["unspecified", ...admin.managedGovernorates]),
  );

  if (requestedGovernorate === "all") {
    return { allowed: true, mode: "list", codes: assigned };
  }

  if (!assigned.includes(requestedGovernorate)) {
    return { allowed: false };
  }

  return { allowed: true, mode: "single", code: requestedGovernorate };
}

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
  if (isSuperAdmin(admin)) {
    return true;
  }
  return admin.managedGovernorates.includes(governorateCode);
}

/**
 * Resolves the effective SQL governorate scope for a request.
 * Group admins can only query their assigned governorates (and receive empty scope if unassigned).
 */
export function resolveScopedGovernorateFilter(
  admin: Pick<ScopedAdminIdentity, "role" | "managedGovernorates">,
  requestedGovernorate: string,
):
  | { allowed: true; mode: "all" }
  | { allowed: true; mode: "single"; code: string }
  | { allowed: true; mode: "list"; codes: string[] }
  | { allowed: false } {
  if (isSuperAdmin(admin)) {
    if (requestedGovernorate === "all") {
      return { allowed: true, mode: "all" };
    }
    return { allowed: true, mode: "single", code: requestedGovernorate };
  }

  const assigned = admin.managedGovernorates;
  if (assigned.length === 0) {
    return { allowed: true, mode: "list", codes: [] };
  }

  if (requestedGovernorate === "all") {
    return { allowed: true, mode: "list", codes: assigned };
  }

  if (!assigned.includes(requestedGovernorate)) {
    return { allowed: false };
  }

  return { allowed: true, mode: "single", code: requestedGovernorate };
}

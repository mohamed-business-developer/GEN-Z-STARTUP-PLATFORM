import type { ScopedAdminIdentity } from "../lib/roles.js";
import { getPool } from "./pool.js";

export interface AuditEntryInput {
  actor: ScopedAdminIdentity;
  action: string;
  entityType: "member" | "governorate" | "content" | "admin" | "settings";
  entityId?: string;
  governorateCode?: string;
  summary: string;
}

/** Writes an admin audit entry without failing the primary operation on logging error. */
export async function logAdminAction(entry: AuditEntryInput): Promise<void> {
  try {
    await getPool().query(
      `INSERT INTO admin_audit_logs (
         actor_id,
         actor_name,
         actor_email,
         actor_role,
         action,
         entity_type,
         entity_id,
         governorate_code,
         summary
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        entry.actor.sub,
        entry.actor.name,
        entry.actor.email,
        entry.actor.role,
        entry.action,
        entry.entityType,
        entry.entityId ?? "",
        entry.governorateCode ?? "",
        entry.summary,
      ],
    );
  } catch (err) {
    console.warn(
      "[AUDIT LOG] Failed to record action:",
      err instanceof Error ? err.message : String(err),
    );
  }
}

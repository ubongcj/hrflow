import { db } from "@/lib/db";
import type { AuditAction } from "@prisma/client";

/**
 * Options object accepted by {@link logAudit}.
 */
export interface LogAuditOptions {
  userId: string;
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Create an audit log entry in the database.
 *
 * Accepts either a single options object **or** positional arguments for
 * backwards compatibility:
 *
 * ```ts
 * // Object form (preferred)
 * await logAudit({ userId, action: "CREATE", entity: "Job", entityId: job.id });
 *
 * // Positional form (legacy)
 * await logAudit(userId, "CREATE", "Job", job.id);
 * ```
 */
export async function logAudit(options: LogAuditOptions): Promise<void>;
export async function logAudit(
  userId: string,
  action: AuditAction,
  entity: string,
  entityId?: string | null,
  oldValues?: Record<string, unknown> | null,
  newValues?: Record<string, unknown> | null,
  ipAddress?: string | null,
  userAgent?: string | null,
): Promise<void>;
export async function logAudit(
  userIdOrOptions: string | LogAuditOptions,
  action?: AuditAction,
  entity?: string,
  entityId?: string | null,
  oldValues?: Record<string, unknown> | null,
  newValues?: Record<string, unknown> | null,
  ipAddress?: string | null,
  userAgent?: string | null,
): Promise<void> {
  let opts: LogAuditOptions;

  if (typeof userIdOrOptions === "object") {
    opts = userIdOrOptions;
  } else {
    opts = {
      userId: userIdOrOptions,
      action: action!,
      entity: entity!,
      entityId,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
    };
  }
  try {
    await db.auditLog.create({
      data: {
        userId: opts.userId,
        action: opts.action,
        entity: opts.entity,
        entityId: opts.entityId ?? null,
        oldValues: (opts.oldValues ?? undefined) as any,
        newValues: (opts.newValues ?? undefined) as any,
        ipAddress: opts.ipAddress ?? null,
        userAgent: opts.userAgent ?? null,
      },
    });
  } catch (error) {
    // Log the error but do not throw -- audit logging should never
    // break the main application flow.
    console.error("[AuditLog] Failed to create audit log entry:", error);
  }
}

/**
 * Convenience wrapper to extract IP address and user agent from a
 * Next.js / Web API Request object.
 */
export function getRequestMeta(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null;
  const userAgent = request.headers.get("user-agent") ?? null;

  return { ipAddress, userAgent };
}

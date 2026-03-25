import { auth } from "@/lib/auth";
import type { Role } from "@prisma/client";

export type Permission =
  | "manage_employees"
  | "view_employees"
  | "manage_payroll"
  | "view_payroll"
  | "run_payroll"
  | "manage_recruitment"
  | "manage_leave"
  | "approve_leave"
  | "manage_settings"
  | "view_reports"
  | "manage_training"
  | "view_own_data";

const permissionsMap: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "manage_employees",
    "view_employees",
    "manage_payroll",
    "view_payroll",
    "run_payroll",
    "manage_recruitment",
    "manage_leave",
    "approve_leave",
    "manage_settings",
    "view_reports",
    "manage_training",
    "view_own_data",
  ],
  HR_ADMIN: [
    "manage_employees",
    "view_employees",
    "manage_payroll",
    "view_payroll",
    "run_payroll",
    "manage_recruitment",
    "manage_leave",
    "approve_leave",
    "manage_settings",
    "view_reports",
    "manage_training",
    "view_own_data",
  ],
  DEPARTMENT_MANAGER: [
    "view_employees",
    "manage_recruitment",
    "approve_leave",
    "view_reports",
    "manage_training",
    "view_own_data",
  ],
  EMPLOYEE: [
    "view_own_data",
  ],
  CANDIDATE: [
    "view_own_data",
  ],
  PAYROLL_ACCOUNTANT: [
    "manage_payroll",
    "view_payroll",
    "run_payroll",
    "view_reports",
    "view_own_data",
  ],
};

/**
 * Check if a role has a specific permission.
 */
export function hasPermission(role: Role, permission: Permission): boolean {
  const permissions = permissionsMap[role];
  if (!permissions) return false;
  return permissions.includes(permission);
}

/**
 * Get all permissions for a given role.
 */
export function getPermissions(role: Role): Permission[] {
  return permissionsMap[role] ?? [];
}

/**
 * Server-side check that the current user has one of the required roles.
 * Throws an error if the user is not authenticated or lacks the required role.
 * Returns the session if the check passes.
 */
export async function requireRole(...roles: Role[]) {
  const session = await auth();

  if (!session?.user) {
    throw new Error("Unauthorized: Not authenticated.");
  }

  if (!roles.includes(session.user.role)) {
    throw new Error(
      `Forbidden: Role '${session.user.role}' does not have access. Required: ${roles.join(", ")}.`
    );
  }

  return session;
}

/**
 * Server-side check that the current user has a specific permission.
 * Throws an error if the user is not authenticated or lacks the permission.
 * Returns the session if the check passes.
 */
export async function requirePermission(permission: Permission) {
  const session = await auth();

  if (!session?.user) {
    throw new Error("Unauthorized: Not authenticated.");
  }

  if (!hasPermission(session.user.role, permission)) {
    throw new Error(
      `Forbidden: Role '${session.user.role}' does not have the '${permission}' permission.`
    );
  }

  return session;
}

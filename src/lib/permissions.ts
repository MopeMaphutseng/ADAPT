// Shared role/permission rules. Safe to import from both server and client.

export const SUPER_ADMIN = "SUPER_ADMIN";

export const PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ["*"],
  CONTENT_ADMIN: ["dashboard.view", "content.manage", "media.manage"],
  COMMS_ADMIN: ["dashboard.view", "comms.manage"],
};

/** Permissions reserved for the founder account. */
export const FOUNDER_ONLY_PERMISSIONS = [
  "security.manage",
  "security.settings",
  "admins.manage",
  "invoices.manage",
  "proposals.manage",
];

/**
 * True when a role (or its explicit permission grants) can perform an action.
 * `grantedPermissions` must come from a fresh server-side lookup — never the client.
 */
export function userHasPermission(
  role: string,
  permission: string,
  grantedPermissions?: string[],
): boolean {
  if (role === SUPER_ADMIN) return true;
  const granted =
    grantedPermissions && grantedPermissions.length > 0
      ? grantedPermissions
      : PERMISSIONS[role] ?? [];
  return granted.includes(permission) || granted.includes("*");
}

import { ROLE_RANK, type Role } from "@/types";

export type Permission =
  | "view"
  | "manage_numbers"
  | "delete_numbers"
  | "manage_campaigns"
  | "manage_settings"
  | "manage_admins"
  | "export";

/** Minimum role for each permission. */
const MIN_ROLE: Record<Permission, Role> = {
  view: "analyst",
  export: "analyst",
  manage_campaigns: "manager",
  manage_numbers: "manager",
  delete_numbers: "admin",
  manage_settings: "admin",
  manage_admins: "super_admin",
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[MIN_ROLE[permission]];
}

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  manager: "Manager",
  analyst: "Analyst",
};

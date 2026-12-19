/** Who can do what in a group. */

export type Role = "admin" | "manager" | "member";
export const ROLES: { key: Role; label: string; hint: string }[] = [
  { key: "admin", label: "Admin", hint: "Everything, including roles and deleting the group" },
  { key: "manager", label: "Manager", hint: "Runs the group: people, settings and approvals" },
  { key: "member", label: "Member", hint: "Adds expenses and payments" },
];

export const roleLabel = (role: string) => ROLES.find((r) => r.key === role)?.label ?? "Member";

/** Admins and managers run the group. */
export const canManage = (role: string) => role === "admin" || role === "manager";

/** In a group that asks for approval, a member's changes wait for an admin or manager. */
export const needsApproval = (group: { requireApproval: boolean }, role: string) => group.requireApproval && !canManage(role);

/** Managers can't remove or rename admins; admins can do anything. */
export const canActOn = (myRole: string, targetRole: string) => myRole === "admin" || (myRole === "manager" && targetRole !== "admin");

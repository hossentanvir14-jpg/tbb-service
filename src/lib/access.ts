/** Users & Access rules shared by the dashboard and tests. Mirrors cms_role_defaults / cms_doc_area in SQL. */
export const roles = ["super_admin", "content_admin", "editor", "viewer"] as const;
export type AccessRole = typeof roles[number];
export const roleLabels: Record<AccessRole, string> = { super_admin: "Super Admin", content_admin: "Admin", editor: "Editor", viewer: "Viewer" };
export const roleSummaries: Record<AccessRole, string> = {
  super_admin: "Full access: all content, publishing, settings, history and every user account.",
  content_admin: "Dashboard access; add, edit, delete and publish authorized content. Cannot manage Super Admins or grant Super Admin.",
  editor: "Edits authorized content and adds new content. Publishes only when given Publish Changes.",
  viewer: "Views permitted admin information. Cannot add, edit, delete or publish.",
};
export const permissions = [
  ["dashboard", "Access Admin Dashboard", "Open the admin dashboard."],
  ["content_mgmt", "Access Content Management", "Use the dashboard content editors and drafts."],
  ["edit_faq", "Edit FAQ Content", "FAQ pages (Hairpack, Acne Pack, Voice FAQ…)."],
  ["edit_product", "Edit Product Content", "Hair, Face, Body and Lip & Maju product pages."],
  ["edit_messages", "Edit Customer Messages", "Offer, combo, portal link, picture and tag pages."],
  ["edit_scripts", "Edit Scripts and Templates", "SOP and guideline pages."],
  ["edit_home", "Edit Home Page", "Home page cards, links and contacts."],
  ["edit_upsell", "Edit Up-Sell Campaign", "Up-Sell Offer Campaign page."],
  ["edit_pushsell", "Edit Push-Sell Campaign", "Push-Sell Offer Campaign."],
  ["edit_consultancy", "Edit Acne Free Consultancy", "Acne Free Consultancy page."],
  ["edit_delivery", "Edit Delivery Charges & Courier Rules", "Delivery charges, delivery times, area lists, HIAN Select police stations and the delivery notice."],
  ["edit_referral", "Edit Referral Campaign", "Employee Referral Campaign page, rewards, interview schedule and announcement."],
  ["manage_referrals", "Manage Referral Records", "View and verify referral records, certification and payment status."],
  ["add_content", "Add New Content", "Add new items, offers, questions and cards."],
  ["delete_content", "Delete Content", "Remove items, offers, questions and cards."],
  ["publish", "Publish Changes", "Make changes live (Save Changes on the page, Publish in the dashboard)."],
  ["view_history", "View Content History", "See who changed what and when."],
  ["restore", "Restore Previous Versions", "Put back earlier content from history."],
  ["users_access", "Access Users & Access", "Open Users & Access and see accounts."],
  ["manage_admins", "Manage Admin Accounts", "Invite and change Admin, Editor and Viewer accounts."],
  ["settings", "Manage Portal Settings", "Website Settings."],
] as const;
export type Permission = typeof permissions[number][0];
export const allPermissions = permissions.map(p => p[0]) as Permission[];
const editAreas: Permission[] = ["edit_faq", "edit_product", "edit_messages", "edit_scripts", "edit_home", "edit_upsell", "edit_pushsell", "edit_consultancy"];
export const roleDefaults: Record<AccessRole, Permission[]> = {
  super_admin: [...allPermissions],
  content_admin: ["dashboard", "content_mgmt", ...editAreas, "edit_delivery", "edit_referral", "manage_referrals", "add_content", "delete_content", "publish", "view_history", "restore"],
  editor: ["dashboard", "content_mgmt", ...editAreas, "edit_referral", "add_content", "view_history"],
  viewer: ["dashboard", "view_history"],
};
/** Permission a portal page needs for editing (same mapping as SQL cms_doc_area). */
export function pageArea(page: { slug: string; kind: string }): Permission {
  if (page.slug === "special-offer-campaign") return "edit_upsell";
  return page.kind === "product" ? "edit_product" : page.kind === "faq" ? "edit_faq" : page.kind === "sop" || page.kind === "guideline" ? "edit_scripts" : "edit_messages";
}
export type AccountStatus = "invited" | "active" | "deactivated" | "removed";
/** Whether `actor` may manage an account with `targetRole`, giving it `newRole`. */
export function canManage(actor: { role: AccessRole | null; perms: readonly string[]; userId: string }, target: { id: string; role: AccessRole | null }, newRole: AccessRole | null = target.role) {
  if (!actor.role || actor.userId === target.id) return false;
  if (actor.role === "super_admin") return true;
  if (!actor.perms.includes("manage_admins")) return false;
  return target.role !== "super_admin" && newRole !== "super_admin";
}
/** Recovery codes: how long to wait before asking for another one. */
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_CODE_ATTEMPTS = 5;
/** Dashboard draft editing per document (same as SQL cms_can_edit). */
export function canEditDocument(role: AccessRole | null, perms: readonly string[], key: string) {
  if (!role) return false;
  if (role === "super_admin") return true;
  if (key === "settings") return perms.includes("settings");
  if (!perms.includes("content_mgmt")) return false;
  if (key === "site") return ["edit_faq", "edit_product", "edit_messages", "edit_scripts", "edit_home", "edit_upsell"].some(p => perms.includes(p));
  if (key === "push-sell") return perms.includes("edit_pushsell");
  if (key === "consultancy") return perms.includes("edit_consultancy");
  if (key === "delivery") return perms.includes("edit_delivery");
  if (key === "referral") return perms.includes("edit_referral");
  return key === "assets";
}

/** Picture Replace/Delete controls: Super Admin and Admin only (Editors and Viewers can only view images). */
export function canManageImages(role: AccessRole | null | undefined) {
  return role === "super_admin" || role === "content_admin";
}

/** Who may create products from the portal pages. Mirrors cms_add_product in SQL. */
export function canAddProduct(role: AccessRole | null | undefined, perms: string[]) {
  if (role === "super_admin") return true;
  if (!role || role === "viewer") return false;
  return ["edit_product", "add_content", "publish"].every((p) => perms.includes(p));
}

/** Referral records (HR/Admin verification and payments). Mirrors SQL cms_can_manage_referrals. */
export function canManageReferrals(role: AccessRole | null | undefined, perms: readonly string[]) {
  return role === "super_admin" || (!!role && perms.includes("manage_referrals"));
}

/** Permission needed to edit a page of this kind (mirrors SQL cms_page_area). */
export function pageAreaPerm(kind: string, slug = ""): string {
  if (slug === "special-offer-campaign") return "edit_upsell";
  return kind === "product" ? "edit_product" : kind === "faq" ? "edit_faq" : kind === "sop" || kind === "guideline" ? "edit_scripts" : "edit_messages";
}
/** May open Manage Pages (create / duplicate pages): Super Admin, or Add Content + Publish. */
export function canManagePages(role: AccessRole | null | undefined, perms: string[]) {
  if (role === "super_admin") return true;
  if (!role || role === "viewer") return false;
  return perms.includes("add_content") && perms.includes("publish");
}
/** May create a page of this kind (SQL cms_create_page checks the same). */
export function canCreatePage(role: AccessRole | null | undefined, perms: string[], kind: string) {
  return role === "super_admin" || (canManagePages(role, perms) && perms.includes(pageAreaPerm(kind)));
}
/** May create Home categories or move page links between them. */
export function canArrangeHome(role: AccessRole | null | undefined, perms: string[]) {
  return role === "super_admin" || (!!role && role !== "viewer" && perms.includes("edit_home") && perms.includes("publish"));
}

/** Published tag data may only be changed by administrators with the matching content permissions. */
export function canManageTags(role: string | null | undefined, perms: readonly string[], action: "read" | "edit" | "add" | "delete" | "import" = "edit") {
  if(role === "super_admin")return true;
  if(role !== "content_admin")return false;
  return ["edit_scripts","publish",...(action === "delete"?["delete_content"]:action === "add"||action === "import"?["add_content"]:[])].every(p=>perms.includes(p));
}

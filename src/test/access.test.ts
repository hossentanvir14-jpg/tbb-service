import { describe, expect, it } from "vitest";
import { canEditDocument, canManage, pageArea, roleDefaults } from "@/lib/access";

const superA = { role: "super_admin" as const, perms: roleDefaults.super_admin, userId: "s" };
const adminA = { role: "content_admin" as const, perms: [...roleDefaults.content_admin, "manage_admins"], userId: "a" };
describe("Users & Access rules", () => {
  it("Admins cannot manage Super Admin accounts or grant Super Admin", () => {
    expect(canManage(adminA, { id: "x", role: "super_admin" })).toBe(false);
    expect(canManage(adminA, { id: "x", role: "editor" }, "super_admin")).toBe(false);
    expect(canManage(adminA, { id: "x", role: "editor" }, "viewer")).toBe(true);
  });
  it("Admins without Manage Admin Accounts cannot manage anyone", () => {
    expect(canManage({ ...adminA, perms: roleDefaults.content_admin }, { id: "x", role: "viewer" })).toBe(false);
  });
  it("nobody can change their own access", () => {
    expect(canManage(superA, { id: "s", role: "super_admin" })).toBe(false);
  });
  it("Editors cannot publish, delete or manage users by default", () => {
    for (const p of ["publish", "delete_content", "users_access", "manage_admins"]) expect(roleDefaults.editor).not.toContain(p);
  });
  it("Viewers cannot edit any content", () => {
    for (const k of ["site", "push-sell", "consultancy", "assets", "settings"]) expect(canEditDocument("viewer", roleDefaults.viewer, k)).toBe(false);
  });
  it("Admins publish but cannot manage users or settings by default", () => {
    expect(roleDefaults.content_admin).toContain("publish");
    expect(canEditDocument("content_admin", roleDefaults.content_admin, "settings")).toBe(false);
    expect(roleDefaults.content_admin).not.toContain("users_access");
  });
  it("maps pages to the right editing permission", () => {
    expect(pageArea({ slug: "acne-pack-faq", kind: "faq" })).toBe("edit_faq");
    expect(pageArea({ slug: "secret-lip-balm", kind: "product" })).toBe("edit_product");
    expect(pageArea({ slug: "special-offer-campaign", kind: "offer" })).toBe("edit_upsell");
    expect(pageArea({ slug: "non-voice-sop", kind: "sop" })).toBe("edit_scripts");
  });
});

import { canManageImages } from "@/lib/access";
describe("image management", () => {
  it("only Super Admin and Admin can replace or delete images", () => {
    expect(canManageImages("super_admin")).toBe(true);
    expect(canManageImages("content_admin")).toBe(true);
    expect(canManageImages("editor")).toBe(false);
    expect(canManageImages("viewer")).toBe(false);
    expect(canManageImages(null)).toBe(false);
  });
});

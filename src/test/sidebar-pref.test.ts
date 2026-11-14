import { describe, expect, it } from "vitest";

import { readLocalPref, resolveSidebarCollapsed, sidebarStorageKey } from "@/lib/sidebar-pref";

describe("sidebar preference", () => {
  it("collapses the sidebar when nothing is saved yet (first login)", () => {
    expect(resolveSidebarCollapsed(null)).toBe(true);
    expect(resolveSidebarCollapsed(undefined)).toBe(true);
  });

  it("restores a saved choice", () => {
    expect(resolveSidebarCollapsed(false)).toBe(false);
    expect(resolveSidebarCollapsed(true)).toBe(true);
  });

  it("keeps a separate preference per user", () => {
    expect(sidebarStorageKey("a")).not.toBe(sidebarStorageKey("b"));
    expect(sidebarStorageKey(null)).not.toBe(sidebarStorageKey("a"));
  });

  it("reads only saved 1/0 values", () => {
    expect(readLocalPref("1")).toBe(true);
    expect(readLocalPref("0")).toBe(false);
    expect(readLocalPref(null)).toBeNull();
  });
});

/**
 * Desktop sidebar preference. Each signed-in user has their own saved state
 * (on their profile, cached per user in this browser); visitors who are not
 * signed in keep one state per browser. With nothing saved yet — a first
 * login or first visit — the sidebar starts collapsed.
 */
export const sidebarStorageKey = (userId: string | null) =>
  userId ? `pkg-sidebar-hidden:${userId}` : "pkg-sidebar-hidden";

export function resolveSidebarCollapsed(saved: boolean | null | undefined) {
  return saved ?? true;
}

export function readLocalPref(value: string | null): boolean | null {
  return value === "1" ? true : value === "0" ? false : null;
}

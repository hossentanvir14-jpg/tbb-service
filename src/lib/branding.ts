export const PORTAL_FAVICON = "/favicon.png?v=7";

/** Legacy stored favicon addresses show the portal icon (temporary TBB lettermark until the official logo arrives) at display time. */
export function portalFavicon(url?: string) {
  return !url || url === "/favicon.ico" ? PORTAL_FAVICON : url;
}

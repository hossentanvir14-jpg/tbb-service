export const PORTAL_FAVICON = "/favicon.png?v=5";

/** Legacy stored favicon addresses show the PKG logo icon at display time without rewriting CMS history. */
export function portalFavicon(url?: string) {
  return !url || url === "/favicon.ico" ? PORTAL_FAVICON : url;
}

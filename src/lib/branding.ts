export const PORTAL_NAME = "Paikarighor Admin Portal";
export const PORTAL_FAVICON = "/favicon.png";

/** Upgrade legacy branding at display time without rewriting CMS history. */
export function portalName(name?: string) {
  return !name || name === "PKG Service Portal" ? PORTAL_NAME : name;
}

export function portalFavicon(url?: string) {
  return !url || url === "/favicon.ico" ? PORTAL_FAVICON : url;
}
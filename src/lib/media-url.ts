// Pictures live on Lovable's file storage (/__l5e/...) or behind the published
// media endpoint (/api/public/cms-media/...). Both are relative addresses that
// only exist on this project's Lovable-hosted site. The TBB portal's pictures belong
// to this project, so they stay relative (the PKG site cannot serve them). To host
// elsewhere (e.g. Netlify), set this to the TBB portal's published Lovable address.
export const MEDIA_ORIGIN: string = "";
export function mediaUrl(src: string | undefined | null): string {
  if (!src) return "";
  if (src.startsWith("/__l5e/") || src.startsWith("/api/public/cms-media/")) return MEDIA_ORIGIN + src;
  return src;
}

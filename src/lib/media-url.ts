// Pictures live on Lovable's file storage (/__l5e/...) or behind the published
// media endpoint (/api/public/cms-media/...). Both are relative addresses that
// only exist on the Lovable-hosted site, so on any other host (e.g. Netlify)
// they 404. Always point them at the permanent published origin instead.
export const MEDIA_ORIGIN = "https://paikarighor-content-keeper.lovable.app";
export function mediaUrl(src: string | undefined | null): string {
  if (!src) return "";
  if (src.startsWith("/__l5e/") || src.startsWith("/api/public/cms-media/")) return MEDIA_ORIGIN + src;
  return src;
}

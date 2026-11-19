/** Returns a cleaned link address, or null when it is not a valid web address or portal page path. */
export function normalizeLinkUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^\/[a-z0-9\-_/]*$/i.test(v)) return v;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) && u.hostname !== "localhost") return null;
    return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : u.toString();
  } catch { return null; }
}

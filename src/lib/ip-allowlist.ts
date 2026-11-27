// Pure IP helpers for the IP Allowlist (validation, display, matching).
// The database (Postgres inet/cidr) is the authority for access checks; these mirror it for the UI and tests.

export type ParsedIp = { version: 4 | 6; value: bigint };
export type ParsedEntry =
  | { ok: true; version: 4 | 6; network: string; prefix: number }
  | { ok: false; error: string };

function parseV4(s: string): bigint | null {
  const parts = s.split(".");
  if (parts.length !== 4) return null;
  let v = 0n;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p) || (p.length > 1 && p.startsWith("0"))) return null;
    const n = Number(p);
    if (n > 255) return null;
    v = (v << 8n) | BigInt(n);
  }
  return v;
}

function parseV6(input: string): bigint | null {
  let s = input;
  if (!/^[0-9a-fA-F:.]+$/.test(s) || s.split("::").length > 2) return null;
  if (s.includes(".")) {
    // Embedded IPv4 tail (e.g. ::ffff:1.2.3.4) becomes two hex groups.
    const i = s.lastIndexOf(":");
    const v4 = parseV4(s.slice(i + 1));
    if (v4 === null) return null;
    s = `${s.slice(0, i + 1)}${(v4 >> 16n).toString(16)}:${(v4 & 0xffffn).toString(16)}`;
  }
  const halves = s.split("::");
  const split = (x: string) => (x === "" ? [] : x.split(":"));
  let groups: string[];
  if (halves.length === 1) {
    groups = split(s);
    if (groups.length !== 8) return null;
  } else {
    const h = split(halves[0] ?? "");
    const r = split(halves[1] ?? "");
    const missing = 8 - h.length - r.length;
    if (missing < 1) return null;
    groups = [...h, ...Array<string>(missing).fill("0"), ...r];
  }
  let v = 0n;
  for (const g of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
    v = (v << 16n) | BigInt(parseInt(g, 16));
  }
  return v;
}

/** Parse a single IPv4/IPv6 address (no prefix). */
export function parseIp(input: string): ParsedIp | null {
  const s = input.trim();
  if (!s) return null;
  if (s.includes(":")) {
    const v = parseV6(s);
    return v === null ? null : { version: 6, value: v };
  }
  const v = parseV4(s);
  return v === null ? null : { version: 4, value: v };
}

function v6ToString(v: bigint): string {
  const groups: number[] = [];
  for (let i = 7; i >= 0; i--) groups.push(Number((v >> BigInt(i * 16)) & 0xffffn));
  let bestStart = -1, bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (groups[i] !== 0) { i++; continue; }
    let j = i;
    while (j < 8 && groups[j] === 0) j++;
    if (j - i > bestLen && j - i > 1) { bestStart = i; bestLen = j - i; }
    i = j;
  }
  const hex = groups.map((g) => g.toString(16));
  if (bestStart < 0) return hex.join(":");
  return `${hex.slice(0, bestStart).join(":")}::${hex.slice(bestStart + bestLen).join(":")}`;
}

function v4ToString(v: bigint): string {
  return [24n, 16n, 8n, 0n].map((s) => Number((v >> s) & 0xffn)).join(".");
}

export function ipToString(ip: ParsedIp): string {
  return ip.version === 4 ? v4ToString(ip.value) : v6ToString(ip.value);
}

const bits = (version: 4 | 6) => (version === 4 ? 32 : 128);
const mask = (version: 4 | 6, prefix: number) => {
  const total = BigInt(bits(version));
  return ((1n << total) - 1n) ^ ((1n << (total - BigInt(prefix))) - 1n);
};

/** Validate an allowlist entry: single IPv4/IPv6 address or CIDR range. */
export function parseIpEntry(input: string): ParsedEntry {
  const s = input.trim();
  if (!s) return { ok: false, error: "Enter an IP address" };
  const [addr, pfx, extra] = s.split("/");
  if (extra !== undefined) return { ok: false, error: "Invalid IP address or network range" };
  const ip = parseIp(addr ?? "");
  if (!ip) return { ok: false, error: "Invalid IP address. Use IPv4 (103.219.162.242), IPv6 (2001:db8::1) or a CIDR range (103.219.162.0/24)." };
  const max = bits(ip.version);
  let prefix = max;
  if (pfx !== undefined) {
    if (!/^\d{1,3}$/.test(pfx) || Number(pfx) > max) return { ok: false, error: `Network size must be between /0 and /${max}` };
    prefix = Number(pfx);
  }
  const m = mask(ip.version, prefix);
  if ((ip.value & m) !== ip.value) {
    const base = ipToString({ version: ip.version, value: ip.value & m });
    return { ok: false, error: `For a range, use the network address: ${base}/${prefix}` };
  }
  const text = ipToString(ip);
  return { ok: true, version: ip.version, prefix, network: prefix === max ? text : `${text}/${prefix}` };
}

/** Display a stored cidr value: single addresses without their /32 or /128. */
export function displayNetwork(stored: string): string {
  const r = parseIpEntry(stored);
  return r.ok ? r.network : stored;
}

/** Normalize a detected client IP (IPv4-mapped IPv6 becomes plain IPv4). Returns null when not a valid IP. */
export function normalizeClientIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let s = raw.trim();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(s);
  if (mapped?.[1]) s = mapped[1];
  const ip = parseIp(s);
  return ip ? ipToString(ip) : null;
}

/** Does the address fall inside the entry (single address or CIDR)? Different IP versions never match. */
export function ipMatches(address: string, entry: string): boolean {
  const ip = parseIp(normalizeClientIp(address) ?? "");
  const e = parseIpEntry(entry);
  if (!ip || !e.ok || e.version !== ip.version) return false;
  const base = parseIp(e.network.split("/")[0] ?? "");
  if (!base) return false;
  const m = mask(e.version, e.prefix);
  return (ip.value & m) === base.value;
}

export type AllowEntry = { network: string; enabled: boolean; blocked_until?: string | null };
export type EntryStatus = "allowed" | "blocked" | "temporary" | "expired";

/**
 * Mirror of SQL ip_entry_active: an entry lets visitors in when it is turned on, or when it was
 * blocked temporarily and that time has passed. A temporary block ends on its own; nothing has to run.
 */
export function entryStatus(e: { enabled: boolean; blocked_until?: string | null }, now: number): EntryStatus {
  if (e.enabled) return "allowed";
  if (!e.blocked_until) return "blocked";
  return Date.parse(e.blocked_until) > now ? "temporary" : "expired";
}
export function entryActive(e: { enabled: boolean; blocked_until?: string | null }, now: number): boolean {
  const s = entryStatus(e, now);
  return s === "allowed" || s === "expired";
}
export type AccessInput = { restrictionOn: boolean; isOwner: boolean; ip: string | null; entries: AllowEntry[] };

/** Mirror of SQL ip_verify_session: Owner and restriction-off always pass; otherwise only an active matching entry (on, or temporary block ended). */
export function ipAccessAllowed({ restrictionOn, isOwner, ip, entries }: AccessInput, now: number = Date.now()): boolean {
  if (isOwner || !restrictionOn) return true;
  if (!ip) return false;
  return entries.some((e) => entryActive(e, now) && ipMatches(ip, e.network));
}

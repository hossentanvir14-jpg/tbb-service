/**
 * Shared-password admin gate for the bulk Excel/CSV check.
 * The password (BULK_ADMIN_PASSWORD) and signing key (BULK_ADMIN_SESSION_SECRET)
 * are server secrets; the browser only ever holds a signed, expiring token.
 */

import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";

export const SESSION_HOURS = 8;
export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 10;

const enc = new TextEncoder();

function b64url(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

function config() {
  const password = process.env["BULK_ADMIN_PASSWORD"];
  const secret = process.env["BULK_ADMIN_SESSION_SECRET"];
  if (!password || !secret) return null;
  return { password, secret };
}

/** Constant-time password check (both sides are hashed first so length doesn't leak). */
export async function passwordMatches(input: string) {
  const cfg = config();
  if (!cfg) return false;
  const [a, b] = await Promise.all([hmac(cfg.secret, `pw:${input}`), hmac(cfg.secret, `pw:${cfg.password}`)]);
  return sameBytes(a, b);
}

export function isConfigured() {
  return config() !== null;
}

export async function issueToken(now = Date.now()) {
  const cfg = config();
  if (!cfg) throw new Error("Bulk admin is not configured");
  const expiresAt = now + SESSION_HOURS * 3600_000;
  const body = b64url(enc.encode(JSON.stringify({ scope: "bulk-admin", exp: expiresAt })));
  const sig = b64url(await hmac(cfg.secret, body));
  return { token: `${body}.${sig}`, expiresAt };
}

export async function verifyToken(token: string | undefined | null, now = Date.now()) {
  const cfg = config();
  if (!cfg || !token) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  try {
    if (!sameBytes(fromB64url(sig), await hmac(cfg.secret, body))) return false;
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as { scope?: string; exp?: number };
    return payload.scope === "bulk-admin" && typeof payload.exp === "number" && payload.exp > now;
  } catch {
    return false;
  }
}

/**
 * Failed-login limiter, per caller IP. Kept in worker memory, so it slows guessing within
 * an instance; it is not a global counter across all servers.
 */
const failures = new Map<string, { count: number; until: number; first: number }>();

export function lockedFor(ip: string, now = Date.now()) {
  const f = failures.get(ip);
  if (!f) return 0;
  if (f.until > now) return Math.ceil((f.until - now) / 1000);
  if (now - f.first > LOCK_MINUTES * 60_000) failures.delete(ip);
  return 0;
}

/** Records a failed attempt; returns attempts left before lock (0 = now locked). */
export function recordFailure(ip: string, now = Date.now()) {
  const f = failures.get(ip);
  const fresh = !f || now - f.first > LOCK_MINUTES * 60_000 || f.until > 0;
  const entry = fresh ? { count: 1, until: 0, first: now } : { ...f, count: f.count + 1 };
  if (entry.count >= MAX_FAILURES) entry.until = now + LOCK_MINUTES * 60_000;
  failures.set(ip, entry);
  return Math.max(0, MAX_FAILURES - entry.count);
}

export function clearFailures(ip: string) {
  failures.delete(ip);
}

export function callerIp() {
  try {
    return getRequestHeader("cf-connecting-ip") ?? getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch {
    return "unknown";
  }
}

import { getRequestHeader } from "@tanstack/react-start/server";
import { normalizeClientIp } from "./ip-allowlist";

/**
 * The caller's public IP as seen by the hosting edge.
 * Only `cf-connecting-ip` is trusted: the Cloudflare edge in front of the app sets it and
 * overwrites any value a browser sends. X-Forwarded-For and other client-supplied headers are
 * never used. Returns null when no trusted IP is present, which denies access when restricted.
 */
export function detectClientIp(): string | null {
  try {
    return normalizeClientIp(getRequestHeader("cf-connecting-ip"));
  } catch {
    return null;
  }
}

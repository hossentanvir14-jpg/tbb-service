// Browser side of the IP Allowlist: asks the server to verify this session's IP.
// This only drives the user experience; the database refuses admin access by itself when a session is not verified.
import { supabase } from "@/integrations/supabase/client";
import { verifyIpAccess } from "./ip-allowlist.functions";

export type IpEvent = "sign_in" | "session" | "refresh";

export function ipDeniedMessage(reason: string, ip: string | null) {
  return reason === "not_listed"
    ? `Access denied: this network${ip ? ` (IP ${ip})` : ""} is not on the IP Allowlist. Ask the Owner or a Super Admin to add it.`
    : "Access denied: your IP address could not be verified. Please try again from an approved network.";
}

/** Verifies the session's IP; signs out and throws when access is denied. Returns the server result when allowed. */
export async function ensureIpAccess(event: IpEvent) {
  const r = await verifyIpAccess({ data: { event } });
  if (!r.allowed) {
    await supabase.auth.signOut();
    throw new Error(ipDeniedMessage(r.reason, r.ip));
  }
  return r;
}

// Browser side of the IP Allowlist: asks the server to verify this session's IP.
// This only drives the user experience; the database refuses admin access by itself when a session is not verified.
import { supabase } from "@/integrations/supabase/client";
import { verifyIpAccess } from "./ip-allowlist.functions";
import { LOGIN_UNAVAILABLE } from "./admin-login";

export type IpEvent = "sign_in" | "session" | "refresh";

/** Shown whenever a network is refused; never reveals the allowlist or the detected address. */
export const IP_RESTRICTED_MESSAGE = "Access Restricted\n\nYour current network is not authorized to access this Service Portal.\n\nPlease contact your administrator for access permission.";

export function ipDeniedMessage(_reason?: string, _ip?: string | null) {
  return IP_RESTRICTED_MESSAGE;
}

/** Verifies the session's IP; signs out and throws when access is denied. Returns the server result when allowed. */
export async function ensureIpAccess(event: IpEvent) {
  const r = await verifyIpAccess({ data: { event } });
  if (!r.allowed) {
    if (r.reason === "error") throw new Error(LOGIN_UNAVAILABLE);
    await supabase.auth.signOut();
    throw new Error(ipDeniedMessage(r.reason, r.ip));
  }
  return r;
}

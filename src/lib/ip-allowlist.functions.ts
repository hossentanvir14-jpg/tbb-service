import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { detectClientIp } from "./ip-allowlist.server";
import { parseIpEntry } from "./ip-allowlist";
import { LOGIN_UNAVAILABLE, loginErrorMessage } from "./admin-login";

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string };

async function requireManager(context: Ctx) {
  const r = await context.supabase.rpc("cms_current_role");
  if (r.error) throw new Error("Unable to check permissions");
  if (r.data !== "super_admin") throw new Error("Only Super Admins can manage the IP Allowlist.");
}
/** Server-only diagnostic record of each network decision (visible in server logs, never sent to the browser). */
function logIpDecision(stage: string, detail: Record<string, unknown>) {
  console.info(JSON.stringify({ tag: "ip-allowlist", stage, ...detail }));
}
function friendly(message: string) {
  return message === "Forbidden" ? "Only Super Admins can manage the IP Allowlist." : message;
}

/** Checks this signed-in session's IP on the server and records the result (allowed sessions get a 15-minute pass). */
export const verifyIpAccess = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ event: z.enum(["sign_in", "session", "refresh"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const ip = detectClientIp();
    const sessionId = (context.claims as Record<string, unknown>)["session_id"];
    const email = (context.claims as Record<string, unknown>)["email"];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await supabaseAdmin.rpc("ip_verify_session", {
      _user: context.userId,
      _session: typeof sessionId === "string" ? sessionId : (null as unknown as string),
      _ip: ip as string,
      _email: typeof email === "string" ? email : (null as unknown as string),
      _event: data.event,
    });
    // Fail closed: if the check itself fails, access is denied.
    const out = r.error || !r.data ? null : (r.data as { allowed: boolean; reason: "owner" | "off" | "listed" | "not_listed" | "undetected"; label?: string | null });
    logIpDecision("session_check", { event: data.event, ip, user: context.userId, email, reason: out?.reason ?? "error", label: out?.label ?? null, allowed: !!out?.allowed });
    // A service failure denies access but is not a network verdict; do not revoke valid sessions during an outage.
    if (!out) return { allowed: false, reason: "error" as const, ip };
    if (!out?.allowed) {
      // Revoke the session on the sign-in service too, so its refresh token stops working.
      const token = (getRequestHeader("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (token) await supabaseAdmin.auth.admin.signOut(token, "local").catch(() => undefined);
      return { allowed: false, reason: out?.reason ?? ("error" as const), ip };
    }
    return { allowed: true, reason: out.reason, ip };
  });

/**
 * Password sign-in through the server: the network is checked first, and only an
 * allowed network (or the Owner) reaches the sign-in service, so a refused
 * attempt never gets a session or tokens.
 */
export const signInWithIpCheck = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const ip = detectClientIp();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const pre = await supabaseAdmin.rpc("ip_login_precheck", { _email: data.email, _ip: ip as string });
    const verdict = pre.error || !pre.data ? null : (pre.data as { allowed: boolean; reason?: string; restriction?: boolean; entry_id?: string | null; label?: string | null });
    logIpDecision("sign_in_precheck", { ip, email: data.email.toLowerCase(), restriction: verdict?.restriction ?? null, reason: verdict?.reason ?? "error", entryId: verdict?.entry_id ?? null, label: verdict?.label ?? null, allowed: !!verdict?.allowed });
    if (!verdict) return { ok: false as const, restricted: false as const, error: LOGIN_UNAVAILABLE };
    if (!verdict?.allowed) return { ok: false as const, restricted: true as const };
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return { ok: false as const, restricted: false as const, error: "Sign-in is unavailable right now." };
    const auth = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
    });
    const r = await auth.auth.signInWithPassword({ email: data.email, password: data.password });
    if (r.error || !r.data.session) return { ok: false as const, restricted: false as const, error: r.error ? loginErrorMessage(r.error) : "Sign in failed" };
    return { ok: true as const, accessToken: r.data.session.access_token, refreshToken: r.data.session.refresh_token };
  });

export const ipAllowlistData = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireManager(context);
  const [entries, settings, logs] = await Promise.all([
    context.supabase.from("ip_allowlist").select("*").order("created_at", { ascending: true }).limit(1000),
    context.supabase.from("ip_allowlist_settings").select("*").maybeSingle(),
    context.supabase.from("ip_access_logs").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  if (entries.error || settings.error || logs.error) throw new Error("Unable to load the IP Allowlist");
  let ownerEmail: string | null = null;
  const ownerId = settings.data?.owner_user_id ?? null;
  if (ownerId) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    ownerEmail = (await supabaseAdmin.auth.admin.getUserById(ownerId)).data.user?.email ?? null;
  }
  return {
    entries: entries.data.map((e) => ({ ...e, network: String(e.network) })),
    restrictionOn: settings.data?.enabled ?? false,
    ownerEmail,
    isOwner: ownerId === context.userId,
    myIp: detectClientIp(),
    serverNow: Date.now(),
    logs: logs.data,
  };
});

const entrySchema = z.object({
  id: z.string().uuid().nullable(),
  network: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1, "Label is required").max(80),
});
export const saveIpEntry = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => entrySchema.parse(d))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const parsed = parseIpEntry(data.network);
    if (!parsed.ok) throw new Error(parsed.error);
    const r = await context.supabase.rpc("ip_allowlist_save", { _id: data.id as string, _network: parsed.network, _label: data.label, _caller_ip: detectClientIp() as string });
    if (r.error) throw new Error(friendly(r.error.message));
    return { id: r.data };
  });

export const toggleIpEntry = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const r = await context.supabase.rpc("ip_allowlist_toggle", { _id: data.id, _enabled: data.enabled, _caller_ip: detectClientIp() as string });
    if (r.error) throw new Error(friendly(r.error.message));
    return { ok: true };
  });

export const deleteIpEntry = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const r = await context.supabase.rpc("ip_allowlist_remove", { _id: data.id, _caller_ip: detectClientIp() as string });
    if (r.error) throw new Error(friendly(r.error.message));
    return { ok: true };
  });

export const setIpRestriction = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const r = await context.supabase.rpc("ip_allowlist_set_restriction", { _enabled: data.enabled, _caller_ip: detectClientIp() as string });
    if (r.error) throw new Error(friendly(r.error.message));
    return { ok: true };
  });

/** Blocks one address for a number of minutes; the database lets it back in automatically when the time ends. */
export const blockIpTemporarily = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), minutes: z.number().int().min(1).max(43200) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const r = await context.supabase.rpc("ip_allowlist_block_temporarily", { _id: data.id, _minutes: data.minutes, _caller_ip: detectClientIp() as string });
    if (r.error) throw new Error(friendly(r.error.message));
    return { until: String(r.data) };
  });

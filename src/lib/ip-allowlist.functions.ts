import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { detectClientIp } from "./ip-allowlist.server";
import { parseIpEntry } from "./ip-allowlist";

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string };

async function requireManager(context: Ctx) {
  const r = await context.supabase.rpc("cms_current_role");
  if (r.error) throw new Error("Unable to check permissions");
  if (r.data !== "super_admin") throw new Error("Only Super Admins can manage the IP Allowlist.");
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
    if (r.error || !r.data) return { allowed: false, reason: "error" as const, ip };
    const out = r.data as { allowed: boolean; reason: "owner" | "off" | "listed" | "not_listed" | "undetected"; label?: string | null };
    return { allowed: out.allowed, reason: out.reason, ip };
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

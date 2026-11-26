import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callerIp } from "./bulk-admin.server";
import { EMPTY_METRICS, LOB, matchEid, normalizeEid, type AgentMetrics, type Lob } from "./agent-performance";

const NUPORT = "https://api.nuport.io/integration";
const EID_PER_MINUTE = 20;
const EID_PER_HOUR = 300;
const EXPORT_FAILS_PER_15MIN = 5;
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function hash(text: string) {
  const secret = process.env["NUPORT_API_KEY"] ?? "agent-perf";
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Anonymous hashed-IP counters in nuport_public_lookups (prefix `eid:` / `xlp:`); records no person. */
async function counter(prefix: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const ipHash = await hash(`agent-perf:${callerIp()}`);
  const count = async (ms: number, onlyFailed = false) => {
    let q = supabaseAdmin.from("nuport_public_lookups").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).like("invoice", `${prefix}:%`).gte("looked_up_at", new Date(Date.now() - ms).toISOString());
    if (onlyFailed) q = q.eq("ok", false);
    const r = await q;
    if (r.error) throw new Error("This check is unavailable right now. Please try again shortly.");
    return r.count ?? 0;
  };
  const add = (ref: string, ok: boolean) => supabaseAdmin.from("nuport_public_lookups").insert({ ip_hash: ipHash, invoice: `${prefix}:${ref}`, ok }).then(({ error }) => { if (error) console.warn("Could not count", error.message); });
  return { count, add };
}

async function nuportUsers(): Promise<{ internalId?: string | null; name?: string | null }[]> {
  const key = process.env["NUPORT_API_KEY"];
  if (!key) throw new Error("The Nuport connection isn't set up.");
  let res: Response;
  try {
    res = await fetch(`${NUPORT}/users`, { headers: { Authorization: key, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  } catch { throw new Error("Nuport didn't respond. Please try again in a moment."); }
  if (!res.ok) { console.error("Nuport users failed", res.status); throw new Error(`Nuport couldn't load the employee list (error ${res.status}).`); }
  const data = (await res.json().catch(() => null)) as unknown;
  const list = Array.isArray(data) ? data : Array.isArray((data as { data?: unknown })?.data) ? (data as { data: unknown[] }).data : null;
  if (!list) throw new Error("Nuport returned an unexpected employee list.");
  return list as { internalId?: string | null; name?: string | null }[];
}

/** Nuport connection check for the dashboard. */
export const nuportStatus = createServerFn({ method: "GET" }).handler(async (): Promise<{ checkedAt: string; ok: boolean; detail: string }> => {
  try {
    const users = await nuportUsers();
    return { checkedAt: new Date().toISOString(), ok: true, detail: `Connected — ${users.filter((u) => u.internalId).length} employees with an Employee ID.` };
  } catch (e) {
    return { checkedAt: new Date().toISOString(), ok: false, detail: e instanceof Error ? e.message : "Nuport is unavailable." };
  }
});

export type AgentLookup =
  | { kind: "found"; name: string; eid: string; lob: Lob; metrics: AgentMetrics }
  | { kind: "none"; eid: string }
  | { kind: "duplicate"; eid: string; count: number };

/**
 * Exact Employee ID search against Nuport's employee directory, for the chosen period.
 * Metrics stay null: Nuport's API has no per-agent call, status or upsell data (see NUPORT_GAPS).
 */
export const findAgentByEid = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ eid: z.string().max(30), from: DATE, to: DATE }).parse(d))
  .handler(async ({ data }): Promise<AgentLookup> => {
    const eid = normalizeEid(data.eid);
    if (!eid) throw new Error("Please enter a valid Employee ID (letters and numbers only).");
    if (data.from > data.to) throw new Error("The start date must be before the end date.");
    const c = await counter("eid");
    if ((await c.count(60_000)) >= EID_PER_MINUTE || (await c.count(3_600_000)) >= EID_PER_HOUR) throw new Error("Too many searches in a short time. Please wait a few minutes and try again.");
    const users = await nuportUsers();
    const hit = matchEid(users, eid);
    await c.add(eid, hit.kind === "found");
    if (hit.kind === "none") return { kind: "none", eid };
    if (hit.kind === "duplicate") return { kind: "duplicate", eid, count: hit.count };
    return { kind: "found", name: hit.name, eid: hit.eid, lob: LOB, metrics: { ...EMPTY_METRICS } };
  });

export type ExportRow = { name: string; eid: string } & AgentMetrics;

/** Password-checked Up-Sell export. Password lives only in the AGENT_EXPORT_PASSWORD secret. */
export const exportAgentReport = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().max(100), from: DATE, to: DATE }).parse(d))
  .handler(async ({ data }): Promise<{ rows: ExportRow[]; notes: string[] }> => {
    const secret = process.env["AGENT_EXPORT_PASSWORD"];
    if (!secret) throw new Error("The export password isn't set up yet.");
    if (data.from > data.to) throw new Error("The start date must be before the end date.");
    const c = await counter("xlp");
    if ((await c.count(15 * 60_000, true)) >= EXPORT_FAILS_PER_15MIN) throw new Error("Too many wrong passwords. Please wait 15 minutes and try again.");
    const [a, b] = [await hash(`pw:${data.password}`), await hash(`pw:${secret}`)];
    let diff = a.length ^ b.length;
    for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    if (diff !== 0) { await c.add("fail", false); throw new Error("Incorrect password."); }
    await c.add(LOB, true);
    // Nuport supplies no LOB list and no per-agent call/upsell data, so no rows are invented.
    return {
      rows: [],
      notes: [
        "No agent rows: Nuport has no LOB field, so it can't say which employees are Up-Sell agents.",
        "Assigned/Approved/Hold/Pending/Cancelled: Nuport's API can't list orders by date or agent, and assignedUserId is empty on orders.",
        "Upsell Count and Upsale Amount: Nuport orders have no upsell flag or upsale amount field.",
        "Basket Value = Upsale Amount ÷ Approved Count (delivery charge excluded); N/A until both exist.",
      ],
    };
  });

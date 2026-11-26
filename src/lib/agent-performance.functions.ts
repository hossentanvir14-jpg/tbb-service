import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callerIp } from "./bulk-admin.server";
import { LOBS, matchEid, normalizeEid, type Lob, type SourceState } from "./agent-performance";

const NUPORT = "https://api.nuport.io/integration";
const IDESK = "https://insights.idesk360.com";
const EID_PER_MINUTE = 20;
const EID_PER_HOUR = 300;
const EXPORT_FAILS_PER_15MIN = 5;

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

async function ideskState(): Promise<SourceState> {
  const token = process.env["IDESK360_API_TOKEN"];
  if (!token) return { source: "iDesk 360", status: "not_configured", detail: "No iDesk 360 token is saved." };
  try {
    const r = await fetch(`${IDESK}/reports/agents`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
    if (r.ok) return { source: "iDesk 360", status: "unavailable", detail: "Token accepted, but the chat-metric report fields are not mapped yet." };
    const body = (await r.json().catch(() => null)) as { detail?: string } | null;
    return { source: "iDesk 360", status: "unavailable", detail: `iDesk 360 refused the saved token (HTTP ${r.status}${body?.detail ? `: ${body.detail}` : ""}). The iDesk 360 API documentation is needed.` };
  } catch {
    return { source: "iDesk 360", status: "unavailable", detail: "iDesk 360 didn't respond." };
  }
}

/** Which data sources can provide numbers right now. */
export const agentSourceStatus = createServerFn({ method: "GET" }).handler(async (): Promise<{ checkedAt: string; sources: SourceState[] }> => {
  let nuport: SourceState;
  try {
    const users = await nuportUsers();
    nuport = { source: "Nuport", status: "connected", detail: `Connected: ${users.filter((u) => u.internalId).length} employees with an Employee ID. Nuport's API has no LOB list, chat, order-by-agent or upsale reports, so performance numbers stay N/A.` };
  } catch (e) {
    nuport = { source: "Nuport", status: "unavailable", detail: e instanceof Error ? e.message : "Nuport is unavailable." };
  }
  return {
    checkedAt: new Date().toISOString(),
    sources: [
      nuport,
      await ideskState(),
      { source: "Quality Audit Report", status: "not_configured", detail: "No Quality Audit Report source is connected to the portal yet." },
      { source: "Pending formula", status: "not_configured", detail: "No approved Average Performance formula exists — pending confirmation." },
    ],
  };
});

export type AgentLookup =
  | { kind: "found"; name: string; eid: string; lob: Lob | null; lobNote: string }
  | { kind: "none"; eid: string }
  | { kind: "duplicate"; eid: string; count: number };

/** Exact Employee ID search against Nuport's employee directory. Returns only name and EID. */
export const findAgentByEid = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ eid: z.string().max(30) }).parse(d))
  .handler(async ({ data }): Promise<AgentLookup> => {
    const eid = normalizeEid(data.eid);
    if (!eid) throw new Error("Please enter a valid Employee ID (letters and numbers only).");
    const c = await counter("eid");
    if ((await c.count(60_000)) >= EID_PER_MINUTE || (await c.count(3_600_000)) >= EID_PER_HOUR) throw new Error("Too many searches in a short time. Please wait a few minutes and try again.");
    const users = await nuportUsers();
    const hit = matchEid(users, eid);
    await c.add(eid, hit.kind === "found");
    if (hit.kind === "none") return { kind: "none", eid };
    if (hit.kind === "duplicate") return { kind: "duplicate", eid, count: hit.count };
    return { kind: "found", name: hit.name, eid: hit.eid, lob: null, lobNote: "LOB not recorded: Nuport doesn't store agents' LOBs and no LOB list is connected." };
  });

export type ExportRow = Record<string, string | number | null>;

/** Password-checked LOB export. Password lives only in the AGENT_EXPORT_PASSWORD secret. */
export const exportAgentReport = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().max(100), lob: z.enum(LOBS), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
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
    await c.add(data.lob, true);
    // No source currently assigns agents to LOBs or supplies per-agent metrics, so no rows are invented.
    return {
      rows: [],
      notes: [
        "No agent rows: no data source assigns agents to this LOB yet (Nuport has no LOB field).",
        data.lob === "Non-Voice" ? "iDesk 360 metrics unavailable: the saved iDesk 360 token is refused by iDesk 360's report service." : "Nuport's API provides no chat, FRT/AHT or per-agent order reports.",
        "Quality Score and Audit Count unavailable: no Quality Audit Report source is connected.",
        "Average Performance: pending an approved formula.",
      ],
    };
  });

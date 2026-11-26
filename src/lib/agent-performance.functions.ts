import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callerIp } from "./bulk-admin.server";
import { countOrders, dhakaBounds, matchEid, normalizeEid, type DirectoryUser, type OrderCounts } from "./agent-performance";

const NUPORT = "https://api.nuport.io/integration";
const EID_PER_MINUTE = 20;
const EID_PER_HOUR = 300;
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ADMIN_ROLES = ["super_admin", "content_admin"];

async function hash(text: string) {
  const secret = process.env["NUPORT_API_KEY"] ?? "agent-perf";
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function nuportUsers(): Promise<DirectoryUser[]> {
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
  return list as DirectoryUser[];
}

export const nuportStatus = createServerFn({ method: "GET" }).handler(async (): Promise<{ ok: boolean; detail: string }> => {
  try {
    const users = await nuportUsers();
    return { ok: true, detail: `Connected — ${users.filter((u) => u.internalId).length} employees with an Employee ID` };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : "Nuport is unavailable." };
  }
});

export type AgentLookup =
  | { kind: "found"; name: string; eid: string; userId: string; counts: OrderCounts | null; hasAnyRecords: boolean }
  | { kind: "none"; eid: string }
  | { kind: "duplicate"; eid: string; count: number };

/** Exact EID → Nuport user id → imported orders whose authorId is that id, created within the Dhaka-time period. */
export const findAgentByEid = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ eid: z.string().max(30), from: DATE, to: DATE }).parse(d))
  .handler(async ({ data }): Promise<AgentLookup> => {
    const eid = normalizeEid(data.eid);
    if (!eid) throw new Error("Please enter a valid Employee ID (letters and numbers only).");
    if (data.from > data.to) throw new Error("The start date must be before the end date.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ipHash = await hash(`agent-perf:${callerIp()}`);
    const recent = async (ms: number) => (await supabaseAdmin.from("nuport_public_lookups").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).like("invoice", "eid:%").gte("looked_up_at", new Date(Date.now() - ms).toISOString())).count ?? 0;
    if ((await recent(60_000)) >= EID_PER_MINUTE || (await recent(3_600_000)) >= EID_PER_HOUR) throw new Error("Too many searches in a short time. Please wait a few minutes and try again.");
    const hit = matchEid(await nuportUsers(), eid);
    await supabaseAdmin.from("nuport_public_lookups").insert({ ip_hash: ipHash, invoice: `eid:${eid}`, ok: hit.kind === "found" });
    if (hit.kind === "none") return { kind: "none", eid };
    if (hit.kind === "duplicate") return { kind: "duplicate", eid, count: hit.count };
    const { start, end } = dhakaBounds(data.from, data.to);
    const rows: { invoice: string; status: string }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const r = await supabaseAdmin.from("nonvoice_orders").select("invoice,status").eq("author_id", hit.userId).gte("order_created_at", start).lt("order_created_at", end).range(offset, offset + 999);
      if (r.error) throw new Error("Order records are unavailable right now. Please try again shortly.");
      rows.push(...r.data);
      if (r.data.length < 1000) break;
    }
    let hasAnyRecords = rows.length > 0;
    if (!hasAnyRecords) hasAnyRecords = ((await supabaseAdmin.from("nonvoice_orders").select("invoice", { count: "exact", head: true }).eq("author_id", hit.userId)).count ?? 0) > 0;
    return { kind: "found", name: hit.name, eid: hit.eid, userId: hit.userId, counts: rows.length ? countOrders(rows) : null, hasAnyRecords };
  });

async function assertAdmin(supabase: { rpc: (fn: "cms_current_role") => PromiseLike<{ data: unknown }> }) {
  const { data } = await supabase.rpc("cms_current_role");
  if (!ADMIN_ROLES.includes(String(data))) throw new Error("Only Super Admins and Content Admins can upload order reports.");
}

const importRow = z.object({ invoice: z.string().min(1).max(100), eid: z.string().max(30).nullable(), authorId: z.string().max(100).nullable(), createdAt: z.string().datetime(), status: z.string().min(1).max(50), subStatus: z.string().max(100).nullable() });

/** Admin-only: upserts orders by invoice (re-imports update the existing row, never add one) and records import history. */
export const importOrders = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ fileName: z.string().min(1).max(200), rows: z.array(importRow).min(1).max(20000) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase as never);
    const users = await nuportUsers();
    const byEid = new Map<string, DirectoryUser>(); const byId = new Map<string, DirectoryUser>();
    for (const u of users) { if (u.id != null) byId.set(String(u.id), u); if (u.internalId) { const e = normalizeEid(String(u.internalId)); if (e) byEid.set(e, u); } }
    const skipped: string[] = [];
    const ready = data.rows.flatMap((r) => {
      const u = r.authorId ? byId.get(r.authorId) : r.eid ? byEid.get(r.eid) : undefined;
      if (!u) { skipped.push(`${r.invoice}: employee ${r.authorId ?? r.eid} not found in Nuport.`); return []; }
      if (r.authorId && r.eid && normalizeEid(String(u.internalId ?? "")) !== r.eid) { skipped.push(`${r.invoice}: Employee ID and Author ID belong to different employees.`); return []; }
      return [{ invoice: r.invoice, author_id: String(u.id), author_eid: u.internalId ? normalizeEid(String(u.internalId)) : null, order_created_at: r.createdAt, status: r.status, sub_status: r.subStatus }];
    });
    const existing = new Set<string>();
    for (let i = 0; i < ready.length; i += 500) {
      const r = await context.supabase.from("nonvoice_orders").select("invoice").in("invoice", ready.slice(i, i + 500).map((x) => x.invoice));
      if (r.error) throw new Error("Couldn't check existing orders.");
      r.data.forEach((x) => existing.add(x.invoice));
    }
    const imp = await context.supabase.from("nonvoice_order_imports").insert({ file_name: data.fileName, uploaded_by: context.userId, uploader_email: (context.claims as { email?: string }).email ?? null, rows_total: data.rows.length, inserted: ready.length - existing.size, updated: existing.size, skipped: skipped.length }).select("id").single();
    if (imp.error) throw new Error("Couldn't record the import.");
    for (let i = 0; i < ready.length; i += 500) {
      const chunk = ready.slice(i, i + 500).map((x) => ({ ...x, import_id: imp.data.id, updated_at: new Date().toISOString() }));
      const r = await context.supabase.from("nonvoice_orders").upsert(chunk, { onConflict: "invoice" });
      if (r.error) { console.error(r.error); throw new Error("Some orders couldn't be saved. Please upload the file again — nothing is counted twice."); }
    }
    return { inserted: ready.length - existing.size, updated: existing.size, skipped };
  });

export const listImports = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await assertAdmin(context.supabase as never);
  const r = await context.supabase.from("nonvoice_order_imports").select("id,file_name,uploader_email,rows_total,inserted,updated,skipped,created_at").order("created_at", { ascending: false }).limit(50);
  if (r.error) throw new Error("Import history is unavailable.");
  return r.data;
});

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parsedFromNuport, type Parsed } from "./order-format";
import { callerIp } from "./bulk-admin.server";
import {
  normalizeOrderBatch, normalizeOrderQuery, normalizePhone, phoneMatchesOrder, FORMATTER_BATCH_LIMIT, FORMATTER_PER_HOUR, FORMATTER_PER_MINUTE, PUBLIC_FAILS_PER_ORDER_HOUR, PUBLIC_PER_HOUR, PUBLIC_PER_MINUTE,
  toPublicOrder, type PublicNuportOrder,
  belongsToCustomer, detectQuery, looksLikePhone, mapNuportOrder, matchesQuery, MAX_PAGES, PAGE_LIMIT, RECENT_LIMIT,
  SEARCHES_PER_MINUTE, sortNewestFirst, summarizeOrders, type CustomerSummary, type NuportOrder,
} from "./nuport";

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string };

const API = "https://api.nuport.io/integration";

/** Only active portal accounts (any role) may use the tracker; deactivated or role-less accounts are refused. */
async function requireEmployee(context: Ctx) {
  const r = await context.supabase.rpc("cms_current_role");
  if (r.error) throw new Error("Unable to check your access. Please try again.");
  if (!r.data) throw new Error("Your account doesn't have access to the Nuport Order Tracker.");
}

/** Per-employee limit, counted from the employee's own recent searches. */
async function checkRate(context: Ctx) {
  const since = new Date(Date.now() - 60_000).toISOString();
  const r = await context.supabase.from("nuport_recent_searches").select("id", { count: "exact", head: true })
    .eq("user_id", context.userId).gte("searched_at", since);
  if ((r.count ?? 0) >= SEARCHES_PER_MINUTE) throw new Error("Too many searches in a minute. Please wait a moment and try again.");
}

async function remember(context: Ctx, query: string, found: boolean, status: string | null) {
  const ins = await context.supabase.from("nuport_recent_searches").insert({ user_id: context.userId, query, found, status });
  if (ins.error) return console.warn("Could not save recent search", ins.error.message);
  const old = await context.supabase.from("nuport_recent_searches").select("id").eq("user_id", context.userId)
    .order("searched_at", { ascending: false }).range(RECENT_LIMIT, RECENT_LIMIT + 50);
  const ids = (old.data ?? []).map((r) => r.id);
  if (ids.length) await context.supabase.from("nuport_recent_searches").delete().in("id", ids);
}

function apiKey() {
  const key = process.env["NUPORT_API_KEY"];
  if (!key) throw new Error("The Nuport connection isn't set up yet. Please contact a Super Admin.");
  return key;
}

async function nuportGet(path: string, key: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers: { Authorization: key, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error("Nuport didn't respond. Please try again in a moment.");
  }
  if (res.status === 401 || res.status === 403) {
    console.error("Nuport rejected the API key", res.status);
    throw new Error("Nuport refused the connection. The Nuport API key may have been changed — please contact a Super Admin.");
  }
  if (res.status === 429) throw new Error("Nuport is receiving too many searches right now. Please wait a few seconds and try again.");
  return res;
}

export type LookupResult =
  | { kind: "order"; order: NuportOrder }
  | { kind: "customer"; phone: string; customerName: string | null; orders: NuportOrder[]; summary: CustomerSummary; complete: boolean }
  | { kind: "not_found"; query: string; searchType: "invoice" | "phone" };

/** Anonymous per-connection counter (hashed IP, `prefix:` rows) — limits bulk scraping, records no person. */
async function checkOpenRate(prefix: string, key: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const ipHash = await hashIp(callerIp(), key);
  const t = () => supabaseAdmin.from("nuport_public_lookups").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).like("invoice", `${prefix}:%`);
  const [perMin, perHour] = await Promise.all([
    t().gte("looked_up_at", new Date(Date.now() - 60_000).toISOString()),
    t().gte("looked_up_at", new Date(Date.now() - 3_600_000).toISOString()),
  ]);
  if (perMin.error || perHour.error) throw new Error("Nuport check is unavailable right now. Please try again shortly.");
  if ((perMin.count ?? 0) >= FORMATTER_PER_MINUTE || (perHour.count ?? 0) >= FORMATTER_PER_HOUR)
    throw new Error("Too many searches in a short time. Please wait a few minutes and try again.");
  return (ref: string, ok: boolean) => supabaseAdmin.from("nuport_public_lookups").insert({ ip_hash: ipHash, invoice: `${prefix}:${ref}`, ok }).then(({ error }) => {
    if (error) console.warn("Could not count lookup", error.message);
  });
}

/** Nuport Order Check: open to everyone on Delivery Partner Check (no sign-in, no search history). */
export const lookupNuportOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ query: z.string().max(60) }).parse(d))
  .handler(async ({ data }): Promise<LookupResult> => {
    const q = detectQuery(data.query);
    if (!q) {
      throw new Error(looksLikePhone(data.query)
        ? "Please enter a valid Bangladesh mobile number, e.g. 01712345678 or +8801712345678."
        : "Please enter a valid Invoice Number, Order Number or customer phone number.");
    }
    const key = apiKey();
    const count = await checkOpenRate("trk", key);
    const remember = (_c: unknown, ref: string, found: boolean, _s: unknown) => count(ref, found);
    const context = null;

    if (q.kind === "invoice") {
      const res = await nuportGet(`/orders/${encodeURIComponent(q.invoice)}`, key);
      if (res.status === 404) {
        await remember(context, q.invoice, false, null);
        return { kind: "not_found", query: q.invoice, searchType: "invoice" };
      }
      if (!res.ok) {
        console.error("Nuport order lookup failed", res.status);
        throw new Error("Nuport couldn't load this order right now. Please try again.");
      }
      const raw = await res.json().catch(() => null);
      // Never show an unrelated order: the returned invoice/order number must match what was searched.
      if (!matchesQuery(raw, q.invoice)) {
        await remember(context, q.invoice, false, null);
        return { kind: "not_found", query: q.invoice, searchType: "invoice" };
      }
      const order = mapNuportOrder(raw, q.invoice);
      await remember(context, order.invoiceNumber, true, order.deliveryStatus ?? order.orderStatus);
      return { kind: "order", order };
    }

    // Phone: Nuport's customer orders endpoint, followed page by page via its cursor.
    const all: NuportOrder[] = [];
    let cursor: string | null = null;
    let customerId: string | null = null;
    let complete = false;
    let dropped = 0;
    for (let page = 0; page < MAX_PAGES; page++) {
      const params = new URLSearchParams({ limit: String(PAGE_LIMIT) });
      if (cursor) params.set("cursor", cursor);
      const res = await nuportGet(`/customers/${q.phone}/orders?${params}`, key);
      if (res.status === 404 || res.status === 400) {
        if (page > 0) throw new Error("Nuport stopped part-way through this customer's orders. Please try again.");
        await remember(context, q.phone, false, null);
        return { kind: "not_found", query: q.phone, searchType: "phone" };
      }
      if (!res.ok) {
        console.error("Nuport customer lookup failed", res.status);
        throw new Error("Nuport couldn't load this customer's orders right now. Please try again.");
      }
      const body = (await res.json().catch(() => null)) as { customerId?: unknown; orders?: unknown; meta?: { hasMore?: unknown; nextCursor?: unknown } } | null;
      if (!body || !Array.isArray(body.orders)) throw new Error("Nuport sent an unexpected reply. Please try again.");
      if (page === 0 && typeof body.customerId === "string") customerId = body.customerId;
      for (const raw of body.orders) {
        if (belongsToCustomer(raw, customerId, q.phone)) all.push(mapNuportOrder(raw, ""));
        else dropped++;
      }
      const next = typeof body.meta?.nextCursor === "string" ? body.meta.nextCursor : null;
      if (body.meta?.hasMore !== true || !next) { complete = true; break; }
      cursor = next;
    }
    if (dropped) console.warn("Dropped orders not belonging to searched customer", dropped);
    const orders = sortNewestFirst(all.filter((o) => o.invoiceNumber));
    if (!orders.length) {
      await remember(context, q.phone, false, null);
      return { kind: "not_found", query: q.phone, searchType: "phone" };
    }
    await remember(context, q.phone, true, `${orders.length} order${orders.length === 1 ? "" : "s"}`);
    return { kind: "customer", phone: q.phone, customerName: orders.find((o) => o.customerName)?.customerName ?? null, orders, summary: summarizeOrders(orders), complete };
  });

export const recentNuportSearches = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireEmployee(context);
    const r = await context.supabase.from("nuport_recent_searches").select("id, query, found, status, searched_at")
      .eq("user_id", context.userId).order("searched_at", { ascending: false }).limit(RECENT_LIMIT);
    if (r.error) throw new Error("Unable to load recent searches");
    return r.data;
  });

export const clearNuportSearches = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const r = await context.supabase.from("nuport_recent_searches").delete().eq("user_id", context.userId);
    if (r.error) throw new Error("Unable to clear recent searches");
    return { ok: true };
  });

export const deleteNuportSearch = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.from("nuport_recent_searches").delete().eq("id", data.id).eq("user_id", context.userId);
    if (r.error) throw new Error("Unable to remove this search");
    return { ok: true };
  });

// ---------- Public (visitor) order check: order number + matching customer phone, status only ----------

async function hashIp(ip: string, key: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`nuport-public:${ip}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type PublicLookupResult = { kind: "order"; order: PublicNuportOrder } | { kind: "no_match" };

const NO_MATCH: PublicLookupResult = { kind: "no_match" };

export const publicNuportLookup = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ order: z.string().max(60), phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }): Promise<PublicLookupResult> => {
    const invoice = normalizeOrderQuery(data.order);
    if (!invoice || normalizePhone(data.order)) throw new Error("Please enter your Invoice Number (PKG-100018612) or Order Number (100018612).");
    const phone = normalizePhone(data.phone);
    if (!phone) throw new Error("Please enter the mobile number used for this order, e.g. 01712345678.");
    const key = apiKey();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ipHash = await hashIp(callerIp(), key);
    const minuteAgo = new Date(Date.now() - 60_000).toISOString();
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const [perMin, perHour, orderFails] = await Promise.all([
      supabaseAdmin.from("nuport_public_lookups").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).not("invoice", "like", "%:%").gte("looked_up_at", minuteAgo),
      supabaseAdmin.from("nuport_public_lookups").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).not("invoice", "like", "%:%").gte("looked_up_at", hourAgo),
      supabaseAdmin.from("nuport_public_lookups").select("id", { count: "exact", head: true }).eq("invoice", invoice).eq("ok", false).gte("looked_up_at", hourAgo),
    ]);
    if (perMin.error || perHour.error || orderFails.error) throw new Error("Order check is unavailable right now. Please try again shortly.");
    if ((perMin.count ?? 0) >= PUBLIC_PER_MINUTE || (perHour.count ?? 0) >= PUBLIC_PER_HOUR)
      throw new Error("Too many order checks. Please wait a while and try again.");
    if ((orderFails.count ?? 0) >= PUBLIC_FAILS_PER_ORDER_HOUR)
      throw new Error("Too many unsuccessful checks for this order. Please try again in an hour or contact Paikarighor.");

    const log = (ok: boolean) => supabaseAdmin.from("nuport_public_lookups").insert({ ip_hash: ipHash, invoice, ok }).then(({ error }) => {
      if (error) console.warn("Could not log public lookup", error.message);
    });
    const res = await nuportGet(`/orders/${encodeURIComponent(invoice)}`, key).catch((e: Error) => {
      // Never show staff-facing API key messages to visitors.
      throw new Error(/key|Super Admin/i.test(e.message) ? "Order check is unavailable right now. Please try again later." : e.message);
    });
    if (res.status === 404) { await log(false); return NO_MATCH; }
    if (!res.ok) {
      console.error("Nuport public lookup failed", res.status);
      throw new Error("Couldn't load this order right now. Please try again.");
    }
    const raw = await res.json().catch(() => null);
    // Same answer whether the order is missing or the phone is wrong, so visitors can't probe either.
    if (!matchesQuery(raw, invoice) || !phoneMatchesOrder(raw, phone)) { await log(false); return NO_MATCH; }
    await log(true);
    return { kind: "order", order: toPublicOrder(mapNuportOrder(raw, invoice)) };
  });

/** Automatic Order Copy Creator: open to everyone on Delivery Partner Check (no sign-in), like the Courier Zone Checker.
 *  Only anonymous per-connection counters (hashed IP, `fmt:` rows) limit bulk scraping of customer details. */
type FormatterOrderResult = { order: string; found: false; error?: string } | { order: string; found: true; parsed: Parsed };

function formatterError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/key|Super Admin/i.test(message)) return "Order copy is unavailable right now. Please try again later.";
  return message || "Nuport couldn't load this order right now. Please try again.";
}

/** Checks the shared anonymous limits before a batch and returns its anonymous lookup recorder. */
async function formatterRateLimit(key: string, additional: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const ipHash = await hashIp(callerIp(), key);
  const t = supabaseAdmin.from("nuport_public_lookups");
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const [perMin, perHour] = await Promise.all([
    t.select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).like("invoice", "fmt:%").gte("looked_up_at", minuteAgo),
    t.select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).like("invoice", "fmt:%").gte("looked_up_at", hourAgo),
  ]);
  if (perMin.error || perHour.error) throw new Error("Order copy is unavailable right now. Please try again shortly.");
  if ((perMin.count ?? 0) + additional > FORMATTER_PER_MINUTE || (perHour.count ?? 0) + additional > FORMATTER_PER_HOUR)
    throw new Error("This batch would exceed the order-copy limit. Please wait a few minutes or enter fewer orders.");
  return (invoice: string, ok: boolean) => supabaseAdmin.from("nuport_public_lookups").insert({ ip_hash: ipHash, invoice: `fmt:${invoice}`, ok }).then(({ error }) => {
    if (error) console.warn("Could not count formatter lookup", error.message);
  });
}

async function fetchFormatterOrder(invoice: string, key: string): Promise<FormatterOrderResult> {
  const res = await nuportGet(`/orders/${encodeURIComponent(invoice)}`, key);
  if (res.status === 404) return { order: invoice, found: false };
  if (!res.ok) {
    console.error("Nuport formatter lookup failed", res.status);
    throw new Error("Nuport couldn't load this order right now. Please try again.");
  }
  const raw = await res.json().catch(() => null);
  if (!matchesQuery(raw, invoice)) return { order: invoice, found: false };
  return { order: invoice, found: true, parsed: parsedFromNuport(raw) };
}

export const nuportOrderForFormatter = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ order: z.string().max(60) }).parse(d))
  .handler(async ({ data }): Promise<{ found: false } | { found: true; parsed: Parsed }> => {
    const invoice = normalizeOrderQuery(data.order);
    if (!invoice || normalizePhone(data.order)) throw new Error("Please enter a valid Nuport Order ID, e.g. 100018612 or PKG-100018612.");
    const key = apiKey();
    const log = await formatterRateLimit(key, 1);
    try {
      const result = await fetchFormatterOrder(invoice, key);
      await log(invoice, result.found);
      return result.found ? { found: true, parsed: result.parsed } : { found: false };
    } catch (error) {
      throw new Error(formatterError(error));
    }
  });

/** Loads a deduplicated batch with five concurrent Nuport requests; one bad order never hides the other results. */
export const nuportOrdersForFormatter = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ orders: z.array(z.string().max(60)).min(1).max(50) }).parse(d))
  .handler(async ({ data }): Promise<{ results: FormatterOrderResult[]; duplicates: string[]; invalid: string[] }> => {
    const batch = normalizeOrderBatch(data.orders);
    if (batch.orders.length > FORMATTER_BATCH_LIMIT) throw new Error(`You can load up to ${FORMATTER_BATCH_LIMIT} different orders at a time.`);
    if (!batch.orders.length) return { results: [], duplicates: batch.duplicates, invalid: batch.invalid };
    const key = apiKey();
    const log = await formatterRateLimit(key, batch.orders.length);
    const results = new Array<FormatterOrderResult>(batch.orders.length);
    let next = 0;
    const worker = async () => {
      while (next < batch.orders.length) {
        const index = next++;
        const invoice = batch.orders[index];
        if (!invoice) continue;
        try {
          const result = await fetchFormatterOrder(invoice, key);
          results[index] = result;
          await log(invoice, result.found);
        } catch (error) {
          results[index] = { order: invoice, found: false, error: formatterError(error) };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(5, batch.orders.length) }, () => worker()));
    return { results, duplicates: batch.duplicates, invalid: batch.invalid };
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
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

export const lookupNuportOrder = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ query: z.string().max(60) }).parse(d))
  .handler(async ({ context, data }): Promise<LookupResult> => {
    await requireEmployee(context);
    const q = detectQuery(data.query);
    if (!q) {
      throw new Error(looksLikePhone(data.query)
        ? "Please enter a valid Bangladesh mobile number, e.g. 01712345678 or +8801712345678."
        : "Please enter a valid Invoice Number, Order Number or customer phone number.");
    }
    await checkRate(context);
    const key = apiKey();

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

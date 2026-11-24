import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { matchesQuery, mapNuportOrder, normalizeOrderQuery, RECENT_LIMIT, type NuportOrder } from "./nuport";

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string };

/** Only active portal accounts (any role) may use the tracker; deactivated or role-less accounts are refused. */
async function requireEmployee(context: Ctx) {
  const r = await context.supabase.rpc("cms_current_role");
  if (r.error) throw new Error("Unable to check your access. Please try again.");
  if (!r.data) throw new Error("Your account doesn't have access to the Nuport Order Tracker.");
}

async function remember(context: Ctx, query: string, found: boolean, status: string | null) {
  const ins = await context.supabase.from("nuport_recent_searches").insert({ user_id: context.userId, query, found, status });
  if (ins.error) return console.warn("Could not save recent search", ins.error.message);
  const old = await context.supabase.from("nuport_recent_searches").select("id").eq("user_id", context.userId)
    .order("searched_at", { ascending: false }).range(RECENT_LIMIT, RECENT_LIMIT + 50);
  const ids = (old.data ?? []).map((r) => r.id);
  if (ids.length) await context.supabase.from("nuport_recent_searches").delete().in("id", ids);
}

export type LookupResult = { found: true; order: NuportOrder } | { found: false; query: string };

export const lookupNuportOrder = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ query: z.string().max(60) }).parse(d))
  .handler(async ({ context, data }): Promise<LookupResult> => {
    await requireEmployee(context);
    const invoice = normalizeOrderQuery(data.query);
    if (!invoice) throw new Error("Please enter a valid Order ID or Invoice Number, e.g. PKG-100018612.");
    const key = process.env["NUPORT_API_KEY"];
    if (!key) throw new Error("The Nuport connection isn't set up yet. Please contact a Super Admin.");
    let res: Response;
    try {
      res = await fetch(`https://api.nuport.io/integration/orders/${encodeURIComponent(invoice)}`, {
        headers: { Authorization: key, Accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new Error("Nuport didn't respond. Please try again in a moment.");
    }
    if (res.status === 404) {
      await remember(context, invoice, false, null);
      return { found: false, query: invoice };
    }
    if (res.status === 401 || res.status === 403) {
      console.error("Nuport rejected the API key", res.status);
      throw new Error("Nuport refused the connection. The Nuport API key may have been changed — please contact a Super Admin.");
    }
    if (res.status === 429) throw new Error("Too many searches right now. Please wait a few seconds and try again.");
    if (!res.ok) {
      console.error("Nuport lookup failed", res.status);
      throw new Error("Nuport couldn't load this order right now. Please try again.");
    }
    const raw = await res.json().catch(() => null);
    // Never show an unrelated order: the returned invoice/order number must match what was searched.
    if (!matchesQuery(raw, invoice)) {
      await remember(context, invoice, false, null);
      return { found: false, query: invoice };
    }
    const order = mapNuportOrder(raw, invoice);
    await remember(context, order.invoiceNumber, true, order.deliveryStatus ?? order.orderStatus);
    return { found: true, order };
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

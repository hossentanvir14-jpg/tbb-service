import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_DELIVERY, normalizeDelivery, type DeliveryConfig } from "./delivery";

/** Published delivery config (CMS document "delivery"); the official defaults when unavailable. */
export async function loadDeliveryConfig(): Promise<DeliveryConfig> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return DEFAULT_DELIVERY;
  try {
    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data, error } = await client.from("cms_documents").select("published").eq("key", "delivery").maybeSingle();
    if (error) {
      console.error("delivery config load failed", error.message);
      return DEFAULT_DELIVERY;
    }
    return normalizeDelivery(data?.published);
  } catch (e) {
    console.error("delivery config load failed", e);
    return DEFAULT_DELIVERY;
  }
}

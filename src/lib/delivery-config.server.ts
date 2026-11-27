import { DEFAULT_DELIVERY, normalizeDelivery, type DeliveryConfig } from "./delivery";

/** Published delivery config (CMS document "delivery"); the official defaults when unavailable. */
export async function loadDeliveryConfig(): Promise<DeliveryConfig> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const client = supabaseAdmin;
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

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { buildProductPage } from "./images";
import { validateDocument } from "./cms-model";

const picture = z.string().max(500).regex(/^(\/api\/public\/cms-media\/[A-Za-z0-9._-]+|https:\/\/[^\s"<>]+)$/, "Invalid picture");

/** Creates a product page and its category link in one conflict-safe step (permissions checked in SQL). */
export const addProduct = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    name: z.string().trim().min(1, "Product name is required").max(200),
    description: z.string().max(5000),
    price: z.string().max(200),
    photo: picture.or(z.literal("")),
    extraPhotos: z.array(picture).max(20),
    hidden: z.boolean(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Page address may use only a–z, 0–9 and dashes").max(80),
    groupIndex: z.number().int().min(0).max(50),
    position: z.number().int().min(0).max(1000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const page = buildProductPage(data);
    const doc = await context.supabase.from("cms_documents").select("published").eq("key", "site").single();
    if (doc.error) throw new Error("Content unavailable");
    const site = doc.data.published as { pages: unknown[] };
    validateDocument("site", { ...site, pages: [...site.pages, page] });
    const r = await context.supabase.rpc("cms_add_product", { new_page: page as unknown as Json, group_index: data.groupIndex, link_position: data.position });
    if (r.error) throw new Error(r.error.message === "Forbidden" ? "You don't have permission to add products. Ask a Super Admin for access." : r.error.message);
    return { slug: page.slug };
  });

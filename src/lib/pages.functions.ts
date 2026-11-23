import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validateDocument } from "./cms-model";
import { buildNewPage, duplicatePage as copyPage } from "./pages";
import type { SitePage } from "./site";

const picture = z.string().max(500).regex(/^(\/api\/public\/cms-media\/[A-Za-z0-9._-]+|https:\/\/[^\s"<>]+)$/, "Invalid picture");
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Page address may use only a–z, 0–9 and dashes").max(80);
const placement = {
  section: z.enum(["productGroups", "faqGroups", "resources", "none", "newFaqGroup", "newProductGroup"]),
  groupIndex: z.number().int().min(0).max(100),
  position: z.number().int().min(0).max(1000),
  newGroup: z.string().trim().max(100),
};
function friendly(msg: string) {
  return msg === "Forbidden" ? "You don't have permission to do this. Ask a Super Admin for access." : msg;
}
async function siteDoc(context: { supabase: SupabaseClient<Database> }) {
  const doc = await context.supabase.from("cms_documents").select("published").eq("key", "site").single();
  if (doc.error) throw new Error("Content unavailable");
  return doc.data.published as unknown as { pages: SitePage[] };
}

/** Creates a new page (FAQ or any other kind) and lists it in the chosen Home category. */
export const createPage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    title: z.string().trim().min(1, "Page title is required").max(200), slug,
    kind: z.enum(["product", "faq", "sop", "guideline", "offer", "resource", "gallery"]),
    description: z.string().max(1000), photo: picture.or(z.literal("")), icon: z.string().max(40), hidden: z.boolean(),
    qa: z.array(z.object({ q: z.string().max(3000), a: z.string().max(10000) })).max(200),
    ...placement,
  }).parse(d))
  .handler(async ({ data, context }) => {
    const page = buildNewPage(data);
    const site = await siteDoc(context);
    validateDocument("site", { ...site, pages: [...site.pages, page] });
    const r = await context.supabase.rpc("cms_create_page", { new_page: page as unknown as Json, section: data.section, group_index: data.groupIndex, link_position: data.position, new_group: data.newGroup, action: "create" });
    if (r.error) throw new Error(friendly(r.error.message));
    return { slug: page.slug, index: r.data as number };
  });

/** Independent copy of an existing page (sections, Q&A, pictures, formatting, description). */
export const duplicatePage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ source: slug, title: z.string().trim().min(1, "Page title is required").max(200), slug, description: z.string().max(1000), hidden: z.boolean(), ...placement }).parse(d))
  .handler(async ({ data, context }) => {
    const site = await siteDoc(context);
    const src = site.pages.find((p) => p.slug === data.source && !p.deleted);
    if (!src) throw new Error("The page to copy was not found");
    const assets = await context.supabase.from("cms_documents").select("published").eq("key", "assets").single();
    const map = (assets.data?.published ?? {}) as Record<string, { url?: string }>;
    const page = copyPage(src, data, (k) => map[k]?.url || undefined);
    validateDocument("site", { ...site, pages: [...site.pages, page] });
    const r = await context.supabase.rpc("cms_create_page", { new_page: page as unknown as Json, section: data.section, group_index: data.groupIndex, link_position: data.position, new_group: data.newGroup, action: "duplicate" });
    if (r.error) throw new Error(friendly(r.error.message));
    return { slug: page.slug, index: r.data as number };
  });

/** Moves a page's Home link to another category (or removes it from Home). */
export const placePage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ slug, ...placement }).parse(d))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.rpc("cms_place_page", { page_slug: data.slug, section: data.section, group_index: data.groupIndex, link_position: data.position, new_group: data.newGroup });
    if (r.error) throw new Error(friendly(r.error.message));
    return { ok: true };
  });

/** Deletes a page (kept for restoring) or restores a deleted page as a Draft. */
export const deletePage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ slug, restore: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.rpc("cms_delete_page", { page_slug: data.slug, do_restore: data.restore });
    if (r.error) throw new Error(friendly(r.error.message));
    return { ok: true };
  });

/** Latest change time per page address (for "Last updated"); empty without history access. */
export const pageUpdates = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const r = await context.supabase.from("cms_changes").select("scope,created_at").eq("document_key", "site").order("created_at", { ascending: false }).limit(2000);
    const out: Record<string, string> = {};
    for (const c of r.data ?? []) if (c.scope && !out[c.scope]) out[c.scope] = c.created_at;
    return out;
  });

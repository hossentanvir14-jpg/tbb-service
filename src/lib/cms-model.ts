import { z } from "zod";
import { FONT_KEYS } from "./rich-format";

export type CmsRole = "super_admin" | "content_admin" | "editor" | "viewer";
export type Value = null | string | number | boolean | Value[] | { [key: string]: Value };
export const documentKeys = ["site", "push-sell", "consultancy", "delivery", "referral", "assets", "settings"] as const;
export type DocumentKey = typeof documentKeys[number];
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const segment = z.object({ t: z.string(), b: z.number().optional(), c: z.enum(["red", "green", "blue", "violet", "maroon"]).optional(), h: z.string().optional(),
  i: z.number().optional(), u: z.number().optional(), s: z.number().optional(), f: z.enum(FONT_KEYS).optional(), z: z.number().min(8).max(96).optional(), fg: hex.optional(), bg: hex.optional() }).passthrough();
const para = { align: z.enum(["left", "center", "right", "justify"]).optional(), lh: z.number().min(0.5).max(5).optional(), sa: z.number().min(0).max(4).optional(), ind: z.number().int().min(0).max(6).optional() };
const block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("p"), content: z.array(segment), ...para }).passthrough(),
  z.object({ type: z.literal("h1"), content: z.array(segment), ...para }).passthrough(),
  z.object({ type: z.literal("h2"), content: z.array(segment), ...para }).passthrough(),
  z.object({ type: z.literal("h3"), content: z.array(segment), ...para }).passthrough(),
  z.object({ type: z.literal("li"), content: z.array(segment), list: z.enum(["ul", "ol"]), level: z.number(), ...para }).passthrough(),
  z.object({ type: z.literal("image"), src: z.string() }).passthrough(),
  z.object({ type: z.literal("button"), label: z.string(), href: z.string() }).passthrough(),
]);
export const pinSchema = z.object({ where: z.enum(["page", "home"]), priority: z.number().int().min(1).max(999), title: z.string().max(200).optional(), cta: z.string().max(80).optional(), href: z.string().max(500).optional() }).strict();
const meta = { pin: pinSchema.optional(), hidden: z.boolean().optional() };
const node = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("row"), columns: z.array(z.array(block)).min(1).max(4), ...meta }).passthrough(),
  z.object({ kind: z.literal("fields"), items: z.array(z.object({ label: z.string(), blocks: z.array(block) }).passthrough()), ...meta }).passthrough(),
  z.object({ kind: z.literal("table"), header: z.array(z.string()), rows: z.array(z.array(z.array(block))), ...meta }).passthrough(),
]);
const link = z.object({ label: z.string(), href: z.string() }).passthrough();
const group = z.object({ label: z.string(), links: z.array(link) }).passthrough();
export const pageSchema = z.object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), title: z.string().min(1), pageTitle: z.string(), kind: z.enum(["product", "faq", "sop", "guideline", "offer", "resource", "gallery"]), source: z.string(), nodes: z.array(node), photo: z.string().optional(), hidden: z.boolean().optional(), description: z.string().max(1000).optional(), icon: z.string().max(40).optional(), deleted: z.boolean().optional() }).passthrough();
const homeSchema = z.object({ productGroups: z.array(group), faqGroups: z.array(group), resources: z.array(link), courierCheck: link, special: link, breakPortal: link, upSellBreakPortal: link.optional(), acneConsultancy: link, pushSellCampaign: link, contacts: z.array(z.object({label:z.string(),number:z.string()})), source:z.string() }).passthrough();
const offer = z.object({ id:z.string().min(1), name:z.string().min(1), details:z.array(z.object({label:z.string(),value:z.string()})), hidden:z.boolean().optional() }).passthrough();
export function canEdit(role: CmsRole | null, key: string, assignments: string[] = []) {
  return role === "super_admin" || (role === "content_admin" && key !== "settings") || (role === "editor" && key !== "settings" && assignments.includes(key));
}
export function canPublish(role: CmsRole | null) { return role === "super_admin" || role === "content_admin"; }
export function validateDocument(key: DocumentKey, value: unknown): Value {
  if (key === "site") {
    const parsed = z.object({home:homeSchema,pages:z.array(pageSchema)}).passthrough().parse(value);
    const slugs=parsed.pages.map(p=>p.slug);
    if(new Set(slugs).size!==slugs.length) throw new Error("Page addresses must be unique");
    if(slugs.some(s=>["admin","auth","reset-password","accept-invite","api","referral-campaign","faq"].includes(s))) throw new Error("This page address is reserved");
  } else if(key === "push-sell") {
    const parsed=z.object({title:z.string(),source:z.string(),offers:z.array(offer)}).passthrough().parse(value);
    if(new Set(parsed.offers.map(o=>o.id)).size!==parsed.offers.length) throw new Error("Offer IDs must be unique");
  } else if(key === "consultancy") {
    z.object({label:z.string(),title:z.string(),kicker:z.string(),subtitle:z.string(),steps:z.array(z.object({id:z.string(),title:z.string(),navTitle:z.string(),items:z.array(z.object({type:z.enum(["script","sub","note","empty","p","rich","list","table","routine","products","price"])}).passthrough())}).passthrough())}).passthrough().parse(value);
  } else if(key === "delivery") {
    const entries=z.array(z.string().max(300)).max(500);
    const cat=z.object({label:z.string(),short:z.string(),charge:z.string().regex(/^\s*৳?\s*\d+(\.\d+)?\s*$/,"Delivery charge must be a number"),time:z.string(),bn:z.string()}).passthrough();
    z.object({title:z.string(),categories:z.object({inside:cat,suburb:cat,outside:cat}).passthrough(),northAreas:entries,southAreas:entries,suburbAreas:entries,otherNote:z.string(),hianThanas:entries,notice:z.object({title:z.string(),body:z.string(),listTitle:z.string(),thanas:entries,link:z.string()}).passthrough()}).passthrough().parse(value);
  } else if(key === "referral") {
    const amount=z.string().regex(/^\s*৳?\s*\d[\d,]*\s*$/,"Amounts must be whole numbers");
    const date=z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/,"Dates must be YYYY-MM-DD or empty");
    const lines=z.array(z.string().max(600)).max(60);
    z.object({enabled:z.boolean(),showPopup:z.boolean(),showShortcut:z.boolean(),startDate:date,endDate:date,title:z.string().max(200),subtitle:z.string().max(400),rewardAmount:amount,bonusAmount:amount,target:z.string().regex(/^\s*[1-9]\d{0,2}\s*$/,"Target must be a number from 1 to 999"),steps:z.array(z.object({title:z.string().max(200),body:z.string().max(1500)}).passthrough()).max(12),cvFields:lines,closedDays:z.array(z.enum(["Saturday","Sunday","Monday","Tuesday","Wednesday","Thursday","Friday"])).max(7),guidelines:lines,terms:lines,rewardPoints:lines,bonusPoints:lines,banner:z.string()}).passthrough().parse(value);
  } else if(key === "assets") {
    z.record(z.object({url:z.string(),alt:z.string().optional(),fit:z.enum(["cover","contain"]).optional(),position:z.enum(["center","top","bottom","left","right"]).optional()}).passthrough()).parse(value);
  } else z.object({name:z.string().min(1),description:z.string(),language:z.enum(["bn","en"]),logo:z.string(),favicon:z.string(),brandColors:z.record(z.string().regex(/^#[0-9a-fA-F]{6}$/))}).passthrough().parse(value);
  // Validate every destination, including rich-text links; disallow executable URL schemes.
  const walk=(v:unknown):void=>{
    if(Array.isArray(v)) { v.forEach(walk); return; }
    if(v && typeof v === "object") for(const [k,x] of Object.entries(v)) {
      if(["href","h","url","favicon","hero","banner"].includes(k) && typeof x === "string" && x && !(/^(https?:\/\/|\/|#|tel:|mailto:)/i.test(x)) ) throw new Error(`Invalid link in ${k}`);
      walk(x);
    }
  };walk(value);
  return JSON.parse(JSON.stringify(value)) as Value;
}
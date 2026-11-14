import { describe, expect, it } from "vitest";
import { defaults } from "@/lib/cms-defaults";
import { canEdit, canPublish, documentKeys, validateDocument } from "@/lib/cms-model";
describe("CMS access and content integrity",()=>{
 it("denies regular users all editing",()=>{for(const key of documentKeys)expect(canEdit(null,key)).toBe(false);});
 it("allows Super Admins to manage all content",()=>{for(const key of documentKeys)expect(canEdit("super_admin",key)).toBe(true);});
 it("keeps website security settings outside Content Admin access",()=>{expect(canEdit("content_admin","settings")).toBe(false);expect(canEdit("content_admin","site")).toBe(true);});
 it("limits Editors to assigned content",()=>{expect(canEdit("editor","site",["push-sell"])).toBe(false);expect(canEdit("editor","push-sell",["push-sell"])).toBe(true);expect(canEdit("editor","settings",["settings"])).toBe(false);});
 it("does not allow Editors to publish",()=>{expect(canPublish("editor")).toBe(false);expect(canPublish("content_admin")).toBe(true);});
 it("validates the original content without modifying it",()=>{for(const key of documentKeys)expect(validateDocument(key,defaults[key])).toEqual(defaults[key]);});
 it("rejects executable content destinations",()=>{const site=structuredClone(defaults.site) as {home:{resources:{href:string}[]}};const first=site.home.resources[0];if(!first)throw new Error("No source resources");first.href="javascript:alert(1)";expect(()=>validateDocument("site",site)).toThrow("Invalid link");});
 it("preserves separate campaign records",()=>{const push=defaults["push-sell"] as {offers:{id:string}[]};const site=defaults.site as {pages:{slug:string}[]};expect(push.offers).toHaveLength(18);expect(site.pages.filter(p=>p.slug==="special-offer-campaign")).toHaveLength(1);});
});
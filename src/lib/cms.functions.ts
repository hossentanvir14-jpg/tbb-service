import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { documentKeys, validateDocument } from "./cms-model";

export const publishedDocuments = createServerFn({method:"GET"}).handler(async()=>{
  const url=process.env["SUPABASE_URL"];
  const key=process.env["SUPABASE_PUBLISHABLE_KEY"];
  if(!url || !key) throw new Error("Content service unavailable");
  const client=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{
    const headers=new Headers(init?.headers);if(key.startsWith("sb_") && headers.get("Authorization")===`Bearer ${key}`) headers.delete("Authorization");headers.set("apikey",key);return fetch(input,{...init,headers});
  }}});
  const {data,error}=await client.from("cms_documents").select("key,published,updated_at");
  if(error) throw new Error("Content service unavailable");
  return data;
});
export const adminWorkspace = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:role,error}=await context.supabase.rpc("cms_current_role");
  if(error) throw new Error("Unable to check permissions");
  const permsR=await context.supabase.rpc("cms_my_permissions");const perms:string[]=permsR.data??[];
  if(!role || !perms.includes("dashboard")) return {actors:{} as Record<string,string>,role:null,perms:[] as string[],userId:context.userId,documents:[],drafts:[],assignments:[],activity:[],versions:[]};
  const results=await Promise.all([
    context.supabase.from("cms_documents").select("*"),context.supabase.from("cms_drafts").select("*"),
    context.supabase.from("cms_assignments").select("*"),context.supabase.from("cms_activity").select("*").order("created_at",{ascending:false}).limit(100),
    context.supabase.from("cms_versions").select("*").order("created_at",{ascending:false}).limit(100),
  ]);
  if(results.some(r=>r.error)) throw new Error("Unable to load workspace");
  const names=await context.supabase.rpc("cms_actor_names");
  return {actors:Object.fromEntries((names.data??[]).map(a=>[a.id,a.display_name])) as Record<string,string>,role,perms,userId:context.userId,documents:results[0]?.data??[],drafts:results[1]?.data??[],assignments:results[2]?.data??[],activity:results[3]?.data??[],versions:results[4]?.data??[]};
});
export const saveDraft = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({key:z.enum(documentKeys),content:z.unknown(),revision:z.number().int().min(0)}).parse(d))
  .handler(async({data,context})=>{
    const content=validateDocument(data.key,data.content);
    const r=await context.supabase.rpc("cms_save_draft",{k:data.key,payload:content as Json,expected_revision:data.revision});
    if(r.error) throw new Error(r.error.message);return {revision:r.data};
  });
export const draftAction = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({key:z.enum(documentKeys),revision:z.number().int().positive(),action:z.enum(["publish","discard"])}).parse(d))
  .handler(async({data,context})=>{
    if(data.action==="publish") {
      const draft=await context.supabase.from("cms_drafts").select("content").eq("document_key",data.key).single();
      if(draft.error) throw new Error("Draft unavailable"); validateDocument(data.key,draft.data.content);
    }
    const r=await context.supabase.rpc(data.action==="publish"?"cms_publish":"cms_discard",{k:data.key,expected_revision:data.revision});
    if(r.error) throw new Error(r.error.message);return {ok:true};
  });
export const cmsUsers = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const role=await context.supabase.rpc("cms_current_role");if(role.data!=="super_admin") throw new Error("Forbidden");
  const profiles=await context.supabase.from("profiles").select("*");const roles=await context.supabase.from("user_roles").select("*");
  if(profiles.error || roles.error) throw new Error("Unable to load accounts");
  return (profiles.data??[]).map(p=>({...p,role:roles.data?.find(r=>r.user_id===p.id)?.role??null}));
});
export const setAccess = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({userId:z.string().uuid(),role:z.enum(["super_admin","content_admin","editor"]).nullable(),documents:z.array(z.enum(documentKeys))}).parse(d))
  .handler(async({data,context})=>{
    // Null is deliberately accepted by the SQL function to revoke access.
    const {error}=await context.supabase.rpc("cms_set_access",{target:data.userId,new_role:data.role as Database["public"]["Enums"]["cms_role"],documents:data.documents});
    if(error) throw new Error(error.message);return {ok:true};
  });
export const importOriginalContent = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const role=await context.supabase.rpc("cms_current_role");if(role.data!=="super_admin") throw new Error("Forbidden");
  const {defaults}=await import("./cms-defaults");
  const result=await context.supabase.rpc("cms_import_original",{payload:defaults as Json});
  if(result.error) throw new Error(result.error.message);return {ok:true};
});
const pathPart=z.union([z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),z.number().int().min(0).max(100000)]);
/** Role of the signed-in user for showing on-page Edit Mode; null = no CMS access. */
export const myCmsRole = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const [r,p]=await Promise.all([context.supabase.rpc("cms_current_role"),context.supabase.rpc("cms_my_permissions")]);
  if(r.error||p.error) throw new Error("Unable to check permissions");
  return {role:(r.data??null) as Database["public"]["Enums"]["cms_role"]|null,perms:(p.data??[]) as string[]};
});
/** Changes one location of a published document and publishes it immediately (admins only, conflict-checked in SQL). */
export const inlinePatch = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({key:z.enum(documentKeys),path:z.array(pathPart).min(1).max(16),expected:z.unknown(),value:z.unknown(),scope:z.string().max(120),label:z.string().max(300)}).parse(d))
  .handler(async({data,context})=>{
    const {getAt,setAt,sameJson}=await import("./cms-patch");
    const doc=await context.supabase.from("cms_documents").select("published").eq("key",data.key).single();
    if(doc.error) throw new Error("Content unavailable");
    if(!sameJson(getAt(doc.data.published,data.path),data.expected)) throw new Error("This content was changed by someone else. Reload the page and try again.");
    try { validateDocument(data.key,setAt(doc.data.published,data.path,data.value)); }
    catch(e) { throw new Error(e instanceof z.ZodError ? "This change doesn't fit the page layout, so it was not saved." : e instanceof Error ? e.message : "Invalid change"); }
    const r=await context.supabase.rpc("cms_patch",{k:data.key,path:data.path.map(String),expected:data.expected as Json,new_value:data.value as Json,scope:data.scope,label:data.label});
    if(r.error) throw new Error(r.error.message==="Forbidden"?"You don't have permission to change this content. Ask a Super Admin for access.":r.error.message);
    return {id:r.data};
  });
async function actorNames(supabase:SupabaseClient<Database>){
  const r=await supabase.rpc("cms_actor_names");return new Map<string,string>((r.data??[]).map(a=>[a.id,a.display_name]));
}
/** On-page change history (newest first) with who made each change. */
export const inlineHistory = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({key:z.enum(documentKeys).optional(),scope:z.string().max(120).optional()}).parse(d))
  .handler(async({data,context})=>{
    let q=context.supabase.from("cms_changes").select("*").order("created_at",{ascending:false}).limit(100);
    if(data.key) q=q.eq("document_key",data.key);
    if(data.scope) q=q.eq("scope",data.scope);
    const r=await q;if(r.error) throw new Error("Unable to load history");
    const names=await actorNames(context.supabase);
    return (r.data??[]).map(c=>({id:c.id,key:c.document_key,scope:c.scope,path:c.path,label:c.label,oldValue:c.old_value,newValue:c.new_value,createdAt:c.created_at,actor:(c.actor_id&&names.get(c.actor_id))||"Admin"}));
  });
/** Puts back the content that existed before a recorded change. */
export const restoreChange = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({id:z.string().uuid()}).parse(d))
  .handler(async({data,context})=>{
    const {getAt,setAt,sameJson}=await import("./cms-patch");
    const allowed=await context.supabase.rpc("cms_has_perm",{p:"restore"});
    if(!allowed.data) throw new Error("You don't have permission to restore previous versions.");
    const c=await context.supabase.from("cms_changes").select("*").eq("id",data.id).single();
    if(c.error) throw new Error("Change not found");
    const key=c.data.document_key as typeof documentKeys[number];
    const doc=await context.supabase.from("cms_documents").select("published").eq("key",key).single();
    if(doc.error) throw new Error("Content unavailable");
    const path=c.data.path.map(p=>/^\d+$/.test(p)?Number(p):p);
    const current=getAt(doc.data.published,path);
    if(current===undefined || c.data.old_value==null) throw new Error("This content no longer exists, so it can't be restored here.");
    // Only restore when the content still is what this change produced, so a later edit or moved section is never overwritten.
    if(!sameJson(current,c.data.new_value)) throw new Error("This content was changed again after this edit. Restore the newer change first.");
    validateDocument(key,setAt(doc.data.published,path,c.data.old_value));
    const r=await context.supabase.rpc("cms_patch",{k:key,path:c.data.path,expected:current as Json,new_value:c.data.old_value,scope:c.data.scope,label:`Restored: ${c.data.label}`.slice(0,300)});
    if(r.error) throw new Error(r.error.message==="Forbidden"?"You don't have permission to restore this content.":r.error.message);
    return {ok:true};
  });

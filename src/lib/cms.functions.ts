import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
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
  if(!role) return {role:null,documents:[],drafts:[],assignments:[],activity:[],versions:[]};
  const results=await Promise.all([
    context.supabase.from("cms_documents").select("*"),context.supabase.from("cms_drafts").select("*"),
    context.supabase.from("cms_assignments").select("*"),context.supabase.from("cms_activity").select("*").order("created_at",{ascending:false}).limit(100),
    context.supabase.from("cms_versions").select("*").order("created_at",{ascending:false}).limit(100),
  ]);
  if(results.some(r=>r.error)) throw new Error("Unable to load workspace");
  return {role,documents:results[0]?.data??[],drafts:results[1]?.data??[],assignments:results[2]?.data??[],activity:results[3]?.data??[],versions:results[4]?.data??[]};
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
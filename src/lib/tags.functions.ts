import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import type { SitePage } from "./site";
import { importTags, readTag, tagKey, tagRow, tagSchema, tagTable, type TagRow } from "./tags";
import { sameJson } from "./cms-patch";
import { canManageTags } from "./access";

export const mutateTags=createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({action:z.enum(["add","edit","delete","import"]),index:z.number().int().min(0).optional(),records:z.array(tagSchema).max(2000),expected:z.array(z.unknown()).max(10000)}).parse(d))
  .handler(async({data,context})=>{
    const [role,permissions]=await Promise.all([context.supabase.rpc("cms_current_role"),context.supabase.rpc("cms_my_permissions")]);
    const perms=permissions.data??[];
    if(role.error||permissions.error||!canManageTags(role.data,perms,data.action))throw new Error("You don't have permission to manage tags.");
    const result=await context.supabase.from("cms_documents").select("published").eq("key","site").single();
    if(result.error)throw new Error("Tag content unavailable");
    const table=tagTable((result.data.published as unknown as {pages:SitePage[]}).pages);
    if(!table)throw new Error("Tag table not found");
    if(!sameJson(table.rows,data.expected))throw new Error("Tags changed by another administrator. Refresh and try again.");
    let rows:TagRow[]=[...table.rows];let summary={added:0,updated:0,skipped:0,failed:0};
    if(data.action==="import"){const planned=importTags(rows,data.records);rows=planned.rows;summary=planned.summary;}
    else if(data.action==="delete"){
      if(data.index===undefined||!rows[data.index])throw new Error("Tag not found");
      rows=rows.filter((_,i)=>i!==data.index);
    }else{
      const tag=data.records[0];if(!tag||data.records.length!==1)throw new Error("Submit one tag record");
      if(rows.some((r,i)=>(data.action!=="edit"||i!==data.index)&&tagKey(readTag(r))===tagKey(tag)))throw new Error("This Category and Tag Name already exist. Edit the existing tag instead.");
      if(data.action==="add"){rows.push(tagRow(tag));summary.added=1;}
      else{if(data.index===undefined||!rows[data.index])throw new Error("Tag not found");rows[data.index]=tagRow(tag);summary.updated=1;}
    }
    if(sameJson(rows,table.rows))return {summary};
    const saved=await context.supabase.rpc("cms_patch",{k:"site",path:["pages",String(table.pageIndex),"nodes",String(table.nodeIndex),"rows"],expected:table.rows as unknown as Json,new_value:rows as unknown as Json,scope:"tag-disposition",label:`Tags ${data.action}: ${summary.added} added, ${summary.updated} updated${data.action==="delete"?", 1 deleted":""}`});
    if(saved.error)throw new Error(saved.error.message);return {summary};
  });
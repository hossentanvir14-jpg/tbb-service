import { createFileRoute } from "@tanstack/react-router";
export const Route=createFileRoute("/api/public/cms-media/$path")({server:{handlers:{GET:async({params})=>{
 const path=params.path;if(!/^[a-zA-Z0-9._-]+$/.test(path))return new Response("Not found",{status:404});
 // This is deliberately a public read endpoint, but only files referenced by
 // published content are eligible. Draft-only private uploads remain inaccessible.
 const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
 const docs=await supabaseAdmin.from("cms_documents").select("published");
 const address=`/api/public/cms-media/${path}`;
 if(docs.error||!docs.data.some(d=>JSON.stringify(d.published).includes(address)))return new Response("Not found",{status:404});
 const result=await supabaseAdmin.storage.from("cms-media").download(path);
 if(result.error||!result.data)return new Response("Not found",{status:404});
 return new Response(result.data,{headers:{"Content-Type":result.data.type,"Cache-Control":"public, max-age=31536000, immutable","X-Content-Type-Options":"nosniff","Access-Control-Allow-Origin":"*"}});
}}}});
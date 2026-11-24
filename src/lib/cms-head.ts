import { mediaUrl } from "@/lib/media-url";
import { portalName } from "./branding";
export function cmsHead(documents:{key:string;published:unknown}[],label:string,description:string){
 const settings=documents.find(d=>d.key==="settings")?.published as {name?:string;description?:string;hero?:string}|undefined;
 const name=portalName(settings?.name);
 const title=label==="Home"?name:`${label} — ${name}`;
 const desc=(label==="Home"?settings?.description??description:description).replaceAll("PKG Service Portal",name);
 const image=label==="Home"&&settings?.hero?.startsWith("https://")?settings.hero:undefined;
 return {meta:[{title},{name:"description",content:desc},{property:"og:title",content:title},{property:"og:description",content:desc},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"},...(image?[{property:"og:image",content:mediaUrl(image)},{name:"twitter:image",content:mediaUrl(image)}]:[])]};
}
import { mediaUrl } from "@/lib/media-url";
import type { Value } from "./cms-model";
export function cmsHead(documents:{key:string;published:unknown}[],label:string,description:string){
 const settings=documents.find(d=>d.key==="settings")?.published as {name?:string;description?:string;hero?:string}|undefined;
 const title=`${label} — ${settings?.name??"TBB Service Portal"}`;
 const desc=label==="Home"?settings?.description??description:description;
 const image=label==="Home"&&settings?.hero?.startsWith("https://")?settings.hero:undefined;
 return {meta:[{title},{name:"description",content:desc},{property:"og:title",content:title},{property:"og:description",content:desc},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"},...(image?[{property:"og:image",content:mediaUrl(image)},{name:"twitter:image",content:mediaUrl(image)}]:[])]};
}
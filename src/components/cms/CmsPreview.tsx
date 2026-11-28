import { PageContent } from "@/components/portal/PageContent";
import { OfferCard } from "@/components/offers/OfferCard";
import { CmsProvider } from "./CmsProvider";
import { parseUpSell } from "@/lib/up-sell";
import type { Value, DocumentKey } from "@/lib/cms-model";
import type { SitePage } from "@/lib/site";
import type { Offer } from "@/lib/push-sell";
import { defaults } from "@/lib/cms-defaults";
import { UnifiedFaq } from "@/components/portal/UnifiedFaq";
/** While the admin switches documents, a section can briefly hold another document's value; preview the original content until it arrives. */
function shaped(bundle:Record<DocumentKey,Value>):Record<DocumentKey,Value>{
 const ok=(k:DocumentKey,field:string)=>{const v=bundle[k] as Record<string,unknown>|null|undefined;return !!v&&typeof v==="object"&&Array.isArray(v[field]);};
 return {...bundle,site:ok("site","pages")?bundle.site:defaults.site,"push-sell":ok("push-sell","offers")?bundle["push-sell"]:defaults["push-sell"],consultancy:ok("consultancy","steps")?bundle.consultancy:defaults.consultancy};
}
export function CmsPreview({bundle:raw,keyName}:{bundle:Record<DocumentKey,Value>;keyName:DocumentKey}){
 const bundle=shaped(raw);
 const site=bundle.site as unknown as {pages:SitePage[]};
 return <CmsProvider override={bundle}><div className="space-y-8 p-5">{keyName==="site"?<><UnifiedFaq preview/>{site.pages.filter(p=>!p.deleted&&p.kind!=="faq"&&(!p.hidden||p.added)).map(p=><article key={p.slug}><h2 className="mb-4 text-2xl font-semibold text-primary">{p.title}{p.hidden?" · Unpublished draft":""}</h2>{p.slug==="special-offer-campaign"?<div className="grid gap-3 md:grid-cols-2">{parseUpSell(p).offers.map(o=><OfferCard key={o.id} offer={o}/>)}</div>:<PageContent page={p}/>}</article>)}</>:keyName==="push-sell"?<div className="grid gap-4 md:grid-cols-2">{(bundle["push-sell"] as unknown as {offers:(Offer&{hidden?:boolean})[]}).offers.filter(o=>!o.hidden).map(o=><OfferCard key={o.id} offer={o}/>)}</div>:<pre className="whitespace-pre-wrap break-words text-sm">{JSON.stringify(bundle[keyName],null,2)}</pre>}</div></CmsProvider>;
}
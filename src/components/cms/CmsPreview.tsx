import { PageContent } from "@/components/portal/PageContent";
import { OfferCard } from "@/components/offers/OfferCard";
import { CmsProvider } from "./CmsProvider";
import { parseUpSell } from "@/lib/up-sell";
import type { Value, DocumentKey } from "@/lib/cms-model";
import type { SitePage } from "@/lib/site";
import type { Offer } from "@/lib/push-sell";
export function CmsPreview({bundle,keyName}:{bundle:Record<DocumentKey,Value>;keyName:DocumentKey}){
 const site=bundle.site as unknown as {pages:SitePage[]};
 return <CmsProvider override={bundle}><div className="space-y-8 p-5">{keyName==="site"?site.pages.filter(p=>!p.hidden).map(p=><article key={p.slug}><h2 className="mb-4 text-2xl font-semibold text-primary">{p.title}</h2>{p.slug==="special-offer-campaign"?<div className="grid gap-3 md:grid-cols-2">{parseUpSell(p).offers.map(o=><OfferCard key={o.id} offer={o}/>)}</div>:<PageContent page={p}/>}</article>):keyName==="push-sell"?<div className="grid gap-4 md:grid-cols-2">{(bundle["push-sell"] as unknown as {offers:(Offer&{hidden?:boolean})[]}).offers.filter(o=>!o.hidden).map(o=><OfferCard key={o.id} offer={o}/>)}</div>:<pre className="whitespace-pre-wrap break-words text-sm">{JSON.stringify(bundle[keyName],null,2)}</pre>}</div></CmsProvider>;
}
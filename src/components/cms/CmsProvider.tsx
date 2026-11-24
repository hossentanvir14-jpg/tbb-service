import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQuery, queryOptions } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { defaults } from "@/lib/cms-defaults";
import { publishedDocuments } from "@/lib/cms.functions";
import type { DocumentKey, Value } from "@/lib/cms-model";
import type { HomeData, SitePage } from "@/lib/site";
import type { Offer } from "@/lib/push-sell";
import { normalizeDelivery, type DeliveryConfig } from "@/lib/delivery";
import { normalizeReferral, type ReferralConfig } from "@/lib/referral";
import { portalName, portalFavicon } from "@/lib/branding";

export const contentQuery = queryOptions({queryKey:["cms","published"],queryFn:()=>publishedDocuments(),staleTime:15_000,refetchInterval:30_000});
type Bundle=Record<DocumentKey,Value>;
export type CmsSettings = { name:string; description:string; language:string; logo:string; favicon:string; hero?:string; footer?:string; brandColors:Record<string,string>; socialLinks?:Value[] };
const ContentContext=createContext<Bundle>(defaults);
export function CmsProvider({children,override,initialDocuments}:{children:ReactNode;override?:Bundle;initialDocuments?:Awaited<ReturnType<typeof publishedDocuments>>}) {
  const hydrated = useHydrated();
  const query=useQuery({...contentQuery, ...(initialDocuments ? {initialData:initialDocuments} : {})});
  useEffect(()=>{
    if(initialDocuments) query.refetch();
  },[initialDocuments]);
  const bundle=useMemo(()=>{
    const result={...defaults};
    for(const row of (hydrated ? query.data : initialDocuments) ?? initialDocuments ?? query.data ?? []) if(row.key in result) result[row.key as DocumentKey]=row.published as Value;
    return override??result;
  },[query.data,override,initialDocuments,hydrated]);
  const settings=bundle.settings as unknown as CmsSettings;
  useEffect(()=>{
    const colors=settings.brandColors as Record<string,string>;
    const allowed=["primary","background","card","foreground","surface-green","gold","sidebar"];
    for(const key of allowed) {
      const color=colors?.[key];
      if(color && /^#[0-9a-f]{6}$/i.test(color)) document.documentElement.style.setProperty(`--${key}`,color);
      else document.documentElement.style.removeProperty(`--${key}`);
    }
    document.documentElement.lang=String(settings.language??"bn");
    const icon=document.querySelector<HTMLLinkElement>('link[rel="icon"]');if(icon) { icon.href=portalFavicon(settings.favicon); icon.type=icon.href.endsWith(".png")?"image/png":""; }
  },[settings]);
  return <ContentContext.Provider value={bundle}>{children}</ContentContext.Provider>;
}
export function useCmsBundle(){return useContext(ContentContext);}
export function useSiteContent(){
  const b=useCmsBundle();
  const site=b.site as unknown as {home:HomeData;pages:SitePage[]};
  const pages=site.pages.filter(p=>!p.hidden&&!p.deleted);
  const hidden=new Set(site.pages.filter(p=>p.hidden||p.deleted).map(p=>`/${p.slug}`));
  const visible=(l:{hidden?:boolean;href:string})=>!l.hidden&&!hidden.has(l.href);
  const fallbackHome=(defaults.site as unknown as {home:HomeData}).home;
  const home={...site.home,upSellBreakPortal:site.home.upSellBreakPortal??fallbackHome.upSellBreakPortal,resources:site.home.resources.filter(visible),productGroups:site.home.productGroups.map(g=>({...g,links:g.links.filter(visible)})),faqGroups:site.home.faqGroups.map(g=>({...g,links:g.links.filter(visible)}))};
  const settings=b.settings as unknown as CmsSettings;
  const assets=b.assets as Record<string,{url:string;alt?:string;fit?:string;position?:string}>;
  // Keys name assets entries; uploaded pictures may also be stored as their own address. Empty = deleted.
  const imageUrl=(key:string)=>assets[key]!==undefined?(assets[key]?.url||undefined):(/^(\/|https?:\/\/)/i.test(key)?key:undefined);
  return {home,pages,getPage:(slug:string)=>pages.find(p=>p.slug===slug),imageUrl,imageMeta:(key:string)=>assets[key],logoUrl:imageUrl(String(settings.logo??"site-logo")),SITE_NAME:portalName(settings.name),settings};
}
export function usePushSell(){ const b=useCmsBundle();const d=b["push-sell"] as unknown as {title:string;offers:(Offer & {hidden?:boolean})[]};return {...d,offers:d.offers.filter(o=>!o.hidden)}; }
/** Central delivery config (charges, area lists, HIAN Select police stations, notice). */
export function useDelivery(): DeliveryConfig { const b=useCmsBundle(); return useMemo(()=>normalizeDelivery(b.delivery),[b.delivery]); }
/** Employee Referral Campaign settings. */
export function useReferral(): ReferralConfig { const b=useCmsBundle(); return useMemo(()=>normalizeReferral(b.referral),[b.referral]); }

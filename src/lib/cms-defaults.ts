import site from "@/content/site.json";
import pushSell from "@/content/push-sell-offers.json";
import consultancy from "@/content/acne-consultancy.json";
import delivery from "@/content/delivery-config.json";
import referral from "@/content/referral-campaign.json";
import novemberImport from "@/content/november-picture-import.json";
import type { DocumentKey, Value } from "./cms-model";
const modules = import.meta.glob<{url:string}>("../assets/site/*.asset.json",{eager:true,import:"default"});
const assets: Record<string,Value> = {};
for(const [path,asset] of Object.entries(modules)) {
  const filename=path.split("/").at(-1);
  if(filename) assets[filename.replace(/\.(webp|png|jpg)\.asset\.json$/,"")]={url:asset.url,alt:"",fit:"cover",position:"center"};
}
const fallbackSite = {
  ...site,
  pages: [...site.pages.map((p) => p.slug === "paikarighor-product-picture" ? { ...p, nodes: novemberImport.galleryNodes } : p), novemberImport.facePage],
};
export const defaults: Record<DocumentKey,Value> = {
  site:fallbackSite as unknown as Value,
  "push-sell":pushSell as unknown as Value,
  consultancy:consultancy as unknown as Value,
  delivery:delivery as unknown as Value,
  referral:referral as unknown as Value,
  assets,
  settings:{name:"PKG Service Portal",language:"bn",logo:"site-logo",hero:"",favicon:"/favicon.ico",description:"PKG Service Portal — পাইকারিঘর product details, FAQ, SOP and guidelines for the service team.",footer:"",brandColors:{},socialLinks:[]},
};
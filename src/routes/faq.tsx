import { createFileRoute, Link } from "@tanstack/react-router";
import { contentQuery } from "@/components/cms/CmsProvider";
import { UnifiedFaq } from "@/components/portal/UnifiedFaq";

export const Route = createFileRoute("/faq")({
  validateSearch: (search:Record<string,unknown>):{category?:string} => typeof search["category"]==="string"?{category:search["category"]}:{},
  loader: ({context})=>context.queryClient.ensureQueryData(contentQuery),
  head:()=>({meta:[{title:"FAQ — TBB Service Portal"},{name:"description",content:"All Tasneem Beauty Box product FAQs, questions and answers in one searchable page."},{property:"og:title",content:"FAQ — TBB Service Portal"},{property:"og:description",content:"Night Cream, Body Cream and Fairness Pack FAQ categories and original customer scripts."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}]}),
  component:FaqPage,
});
function FaqPage(){const {category}=Route.useSearch();return <article className="pb-16"><header className="border-b border-primary/20 bg-primary-soft"><div className="mx-auto max-w-6xl px-5 py-8 md:px-10"><Link to="/" className="text-sm text-primary">Home</Link><h1 className="mt-3 font-display text-3xl font-bold text-primary md:text-4xl">FAQ</h1></div></header><UnifiedFaq key={category??"all"} initialCategory={category??""}/></article>;}
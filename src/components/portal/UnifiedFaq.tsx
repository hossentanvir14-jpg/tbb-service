import { useState } from "react";
import { BookOpen, ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCmsBundle } from "@/components/cms/CmsProvider";
import { useEditMode } from "@/components/cms/EditMode";
import { faqHeading, faqNodeMatches, faqPages } from "@/lib/faq-unified";
import type { SitePage } from "@/lib/site";
import { Blocks } from "./RichText";
import { NodeView, PageContent } from "./PageContent";

export function UnifiedFaq({ initialCategory = "", preview = false }: { initialCategory?: string; preview?: boolean }) {
  const site = useCmsBundle().site as unknown as {pages:SitePage[]};
  const { active } = useEditMode();
  const categories = faqPages(site.pages, preview);
  const [category,setCategory] = useState(initialCategory);
  const [query,setQuery] = useState("");
  const [collapsed,setCollapsed] = useState<Set<string>>(new Set());
  const selected = categories.filter(p => !category || p.slug === category);
  const matches = selected.reduce((sum,p) => sum + p.nodes.filter(n => !n.hidden && faqNodeMatches(n,query)).length,0);
  return <div className="mx-auto max-w-6xl px-5 py-8 md:px-10">
    <div className="mb-7 flex flex-col gap-4 border-b border-border pb-6">
      <label className="relative block"><Search className="absolute start-3 top-3 size-4 text-primary"/><Input aria-label="Search FAQ" placeholder="Search questions and answers" value={query} onChange={e=>setQuery(e.target.value)} className="h-10 ps-10"/></label>
      <nav aria-label="FAQ categories" className="flex flex-wrap gap-2"><Button variant={!category?"default":"outline"} onClick={()=>setCategory("")}>All categories</Button>{categories.map(p=><Button key={p.slug} variant={category===p.slug?"default":"outline"} className="h-auto whitespace-normal text-left" onClick={()=>setCategory(p.slug)}>{p.title}</Button>)}</nav>
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted-foreground">{categories.length} categories · {matches} sections</span><div className="flex gap-2"><Button variant="ghost" size="sm" onClick={()=>setCollapsed(new Set())}>Expand all</Button><Button variant="ghost" size="sm" onClick={()=>setCollapsed(new Set(categories.flatMap(p=>p.nodes.map((_,i)=>`${p.slug}-${i}`))))}>Collapse all</Button></div></div>
    </div>
    <div className="space-y-10">{selected.map(p=>{
      const nodes = p.nodes.map((node,index)=>({node,index})).filter(({node})=>(preview||!node.hidden)&&faqNodeMatches(node,query));
      if(!nodes.length) return null;
      return <section key={p.slug} id={p.slug} aria-label={p.title}>
        <h2 className="mb-4 flex items-center gap-3 font-display text-2xl font-semibold text-primary"><BookOpen className="size-5 shrink-0"/>{p.title}</h2>
        {active&&!preview?<PageContent page={p}/>:<div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card shadow-card">{nodes.map(({node,index})=>{
          const id=`${p.slug}-${index}`;const open=!!query||!collapsed.has(id);
          return <div key={id}><Button variant="ghost" aria-expanded={open} aria-controls={`${id}-body`} className="h-auto min-h-14 w-full justify-between gap-4 rounded-none px-5 py-4 text-left text-base hover:bg-primary-soft" onClick={()=>setCollapsed(old=>{const next=new Set(old);if(next.has(id))next.delete(id);else next.add(id);return next;})}><span className="min-w-0 whitespace-normal break-words font-semibold text-primary">{faqHeading(node,index)}</span><ChevronDown className={`size-4 shrink-0 transition-transform ${open?"rotate-180":""}`}/></Button>
            {open&&<div id={`${id}-body`} className="px-5 pb-5">{node.kind==="row"?<div className="grid gap-5 md:grid-cols-2">{node.columns.map((blocks,i)=><div key={i} className={node.columns.length===1?"md:col-span-2":""}><Blocks blocks={blocks} copyable touchCopy/></div>)}</div>:<NodeView node={node} copyable/>}</div>}
          </div>;
        })}</div>}
      </section>;
    })}{!matches&&<p className="py-12 text-center text-muted-foreground">No matching questions or answers</p>}</div>
  </div>;
}
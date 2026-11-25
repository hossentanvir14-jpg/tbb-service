import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Blocks } from "./RichText";
import { faqMatches, faqSections } from "@/lib/faq";
import type { Block } from "@/lib/site";

export function FaqSections({ blocks, query, expanded, lineCopy = true, doc = false }: { blocks: Block[]; query: string; expanded: boolean; lineCopy?: boolean; doc?: boolean }) {
  const { prelude, sections } = faqSections(blocks);
  return <div className={doc ? "divide-y divide-border rounded-lg border border-border bg-card px-5 sm:px-8" : "space-y-4"}>
    {prelude.length > 0 && (!query || faqMatches(prelude, query)) && <div className={doc ? "py-5" : undefined}><Blocks blocks={prelude} copyable touchCopy={lineCopy} /></div>}
    {sections.filter((s) => faqMatches([s.question, ...s.answers], query)).map((s, i) => <FaqEntry key={i} {...s} expanded={expanded} searching={!!query.trim()} lineCopy={lineCopy} doc={doc} />)}
  </div>;
}

function FaqEntry({ question, answers, expanded, searching, lineCopy, doc }: { question: Block; answers: Block[]; expanded: boolean; searching: boolean; lineCopy: boolean; doc: boolean }) {
  const [open, setOpen] = useState(expanded);
  useEffect(() => setOpen(expanded), [expanded]);
  const visible = searching || open;
  return <section className={doc ? "py-5" : "rounded-lg border border-border bg-card p-5 shadow-card"}>
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1"><Blocks blocks={[question]} copyable={lineCopy} touchCopy={lineCopy} /></div>
      <Button size="icon" variant="ghost" className={doc ? "size-7 shrink-0" : undefined} title={visible ? "Collapse answer" : "Expand answer"} aria-label={visible ? "Collapse answer" : "Expand answer"} aria-expanded={visible} onClick={() => setOpen((v) => !v)}>{visible ? <ChevronUp /> : <ChevronDown />}</Button>
    </div>
    {visible && <div className={doc ? "mt-3" : "mt-4 border-t border-border pt-4"}><Blocks blocks={answers} copyable touchCopy={lineCopy} /></div>}
  </section>;
}
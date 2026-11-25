import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Blocks } from "./RichText";
import { faqMatches, faqSections, faqText } from "@/lib/faq";
import type { Block } from "@/lib/site";

export function FaqSections({ blocks, query, expanded, lineCopy = false }: { blocks: Block[]; query: string; expanded: boolean; lineCopy?: boolean }) {
  const { prelude, sections } = faqSections(blocks);
  return <div className="space-y-4">
    {prelude.length > 0 && (!query || faqMatches(prelude, query)) && <Blocks blocks={prelude} copyable touchCopy={lineCopy} />}
    {sections.filter((s) => faqMatches([s.question, ...s.answers], query)).map((s, i) => <FaqEntry key={i} {...s} expanded={expanded} searching={!!query.trim()} lineCopy={lineCopy} />)}
  </div>;
}

function FaqEntry({ question, answers, expanded, searching, lineCopy }: { question: Block; answers: Block[]; expanded: boolean; searching: boolean; lineCopy: boolean }) {
  const [open, setOpen] = useState(expanded);
  useEffect(() => setOpen(expanded), [expanded]);
  const visible = searching || open;
  const copy = async (blocks: Block[]) => {
    try { await navigator.clipboard.writeText(faqText(blocks)); toast.success("Copied"); }
    catch { toast.error("Could not copy text"); }
  };
  return <section className="rounded-lg border border-border bg-card p-5 shadow-card">
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1"><Blocks blocks={[question]} copyable={lineCopy} touchCopy={lineCopy} /></div>
      <Button size="icon" variant="ghost" title={visible ? "Collapse answer" : "Expand answer"} aria-label={visible ? "Collapse answer" : "Expand answer"} aria-expanded={visible} onClick={() => setOpen((v) => !v)}>{visible ? <ChevronUp /> : <ChevronDown />}</Button>
    </div>
    {visible && <div className="mt-4 border-t border-border pt-4"><Blocks blocks={answers} copyable touchCopy={lineCopy} /></div>}
    {!lineCopy && <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
      <Button size="sm" variant="ghost" title="Copy question" onClick={() => void copy([question])}><Copy />Question</Button>
      <Button size="sm" variant="ghost" title="Copy answer" onClick={() => void copy(answers)}><Copy />Answer</Button>
      <Button size="sm" variant="ghost" title="Copy complete Q&A" onClick={() => void copy([question, ...answers])}><Copy />Q&amp;A</Button>
    </div>}
  </section>;
}
import { useNavigate } from "@tanstack/react-router";
import { CornerDownLeft, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { KIND_LABEL, pages, pageText } from "@/lib/site";
import { KIND_ICON } from "./kind-icons";

const index = pages.map((p) => ({ page: p, text: pageText(p).replace(/\s+/g, " ") }));

function snippet(text: string, q: string) {
  const at = text.toLowerCase().indexOf(q);
  if (at < 0) return null;
  const start = Math.max(0, at - 50);
  const end = Math.min(text.length, at + q.length + 70);
  return {
    pre: (start > 0 ? "…" : "") + text.slice(start, at),
    hit: text.slice(at, at + q.length),
    post: text.slice(at + q.length, end) + (end < text.length ? "…" : ""),
  };
}

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const query = q.trim().toLowerCase();

  const results = useMemo(() => {
    if (!query) return index.map((r) => ({ ...r, snip: null as ReturnType<typeof snippet> }));
    return index
      .map((r) => {
        const inTitle = r.page.title.toLowerCase().includes(query);
        const snip = snippet(r.text, query);
        return { ...r, snip, score: inTitle ? 2 : snip ? 1 : 0 };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [query]);

  const go = (slug: string) => {
    onOpenChange(false);
    setQ("");
    void navigate({ to: "/$slug", params: { slug } });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[12%] max-w-2xl translate-y-0 gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="size-5 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && results[active]) {
                go(results[active].page.slug);
              }
            }}
            placeholder="Search this site — পণ্য, দাম, প্রশ্ন…"
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-4 py-10 text-center text-sm text-muted-foreground">কোনো ফলাফল পাওয়া যায়নি</li>
          )}
          {results.map((r, i) => {
            const Icon = KIND_ICON[r.page.kind];
            return (
              <li key={r.page.slug}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r.page.slug)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                    i === active ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                  )}
                >
                  <Icon className="mt-1 size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium">{r.page.title}</span>
                      <span className="rounded-full bg-gold-soft px-2 text-[11px] font-medium text-accent-foreground">
                        {KIND_LABEL[r.page.kind]}
                      </span>
                    </span>
                    {r.snip && (
                      <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">
                        {r.snip.pre}
                        <mark className="rounded bg-gold/40 px-0.5 text-foreground">{r.snip.hit}</mark>
                        {r.snip.post}
                      </span>
                    )}
                  </span>
                  {i === active && <CornerDownLeft className="mt-1 size-4 text-muted-foreground" />}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

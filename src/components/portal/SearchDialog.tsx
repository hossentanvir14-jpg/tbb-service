import { useNavigate } from "@tanstack/react-router";
import { CornerDownLeft, LayoutGrid, Search, Tags, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getPage } from "@/lib/site";
import { cn } from "@/lib/utils";
import {
  SCOPE_LABEL,
  buildSearchIndex,
  searchPortal,
  snippet,
  type SearchEntry,
  type SearchMode,
  type SearchScope,
} from "@/lib/portal-search";
import { KIND_ICON } from "./kind-icons";
import { useSiteContent, usePushSell } from "@/components/cms/CmsProvider";
import { moduleOn } from "@/lib/modules";

/** English-only search window over all portal content (content itself stays as stored). */
const OFFERS_ON = moduleOn("pushSellCampaign");
export const SEARCH_PLACEHOLDER = OFFERS_ON ? "Search products, categories, FAQs, offers or keywords..." : "Search products, categories, FAQs or keywords...";
// The Offers scope only exists while the Push-Sell Offer Campaign is switched on (src/lib/modules.ts).
const SCOPES = (Object.keys(SCOPE_LABEL) as SearchScope[]).filter((s) => OFFERS_ON || s !== "offer");
const MODES: { value: SearchMode; label: string }[] = [
  { value: "keyword", label: "Search by Keyword" },
  { value: "name", label: "Search by Product Name" },
];
const PREVIEW = 8;

function iconFor(e: SearchEntry) {
  if (e.target.kind === "category") return LayoutGrid;
  if (e.target.kind === "offer") return Tags;
  const p = getPage(e.target.slug);
  return p ? KIND_ICON[p.kind] : Search;
}

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { home, pages } = useSiteContent();
  const pushSell = usePushSell();
  const offers = OFFERS_ON ? pushSell.offers : [];
  const index = useMemo(() => buildSearchIndex(home, pages, offers), [home, pages, offers]);
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [mode, setMode] = useState<SearchMode>("keyword");
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const refocus = () => requestAnimationFrame(() => inputRef.current?.focus());
  const query = q.trim();

  const results = useMemo(() => searchPortal(query, scope, mode, index), [query, scope, mode, index]);
  const visible = showAll ? results : results.slice(0, PREVIEW);

  const reset = () => {
    setQ("");
    setActive(0);
    setShowAll(false);
    refocus();
  };

  const go = (e: SearchEntry) => {
    onOpenChange(false);
    reset();
    const t = e.target;
    if (t.kind === "page" && e.type === "faq") void navigate({ to: "/faq", search: { category: t.slug } });
    else if (t.kind === "page") void navigate({ to: "/$slug", params: { slug: t.slug } });
    else if (t.kind === "category") void navigate({ to: "/", hash: t.id });
    else void navigate({ to: "/push-sell-offer-campaign", hash: t.id });
  };

  const chip = (on: boolean) =>
    cn(
      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
      on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[8%] max-w-2xl translate-y-0 gap-0 overflow-hidden p-0 [&>button.absolute]:hidden">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Search products, categories and FAQs across the portal.</DialogDescription>
        <div className="border-b border-border px-4 pb-3">
          <div className="flex items-center gap-3">
            <Search className="size-5 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              ref={inputRef}
              aria-label="Search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
                setShowAll(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, visible.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter" && visible[active]) {
                  go(visible[active]);
                }
              }}
              placeholder={SEARCH_PLACEHOLDER}
              className="h-14 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          <div role="radiogroup" aria-label="Search area" className="flex flex-wrap gap-1.5">
            {SCOPES.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={scope === s} onClick={() => { setScope(s); setActive(0); setShowAll(false); refocus(); }} className={chip(scope === s)}>
                {SCOPE_LABEL[s]}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Match" className="mt-1.5 flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} onClick={() => { setMode(m.value); setActive(0); refocus(); }} className={chip(mode === m.value)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-5 pt-3 text-xs font-semibold text-muted-foreground">
          <span>
            {query ? "Search Results" : "Suggestions"}
            {query && <span className="font-normal"> · {results.length} {results.length === 1 ? "result" : "results"}</span>}
          </span>
          {query && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
              <X className="size-3.5" /> Clear Search
            </button>
          )}
        </div>

        <ul className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-4 py-10 text-center">
              <p className="font-medium">No Results Found</p>
              <p className="mt-1 text-sm text-muted-foreground">Try another product name, category or keyword.</p>
            </li>
          )}
          {visible.map((r, i) => {
            const Icon = iconFor(r);
            const snip = query ? snippet(r.text, query) : null;
            return (
              <li key={r.key}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                    i === active ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                  )}
                >
                  <Icon className="mt-1 size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium">{r.title}</span>
                      <span className="shrink-0 rounded-full bg-gold-soft px-2 text-[11px] font-medium text-accent-foreground">{r.badge}</span>
                    </span>
                    {snip && (
                      <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">
                        {snip.pre}
                        <mark className="rounded bg-gold/40 px-0.5 text-foreground">{snip.hit}</mark>
                        {snip.post}
                      </span>
                    )}
                  </span>
                  {i === active && <CornerDownLeft className="mt-1 size-4 text-muted-foreground" />}
                </button>
              </li>
            );
          })}
          {!showAll && results.length > PREVIEW && (
            <li className="px-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="w-full rounded-lg border border-dashed border-primary/40 py-2 text-sm font-medium text-primary hover:bg-primary-soft/50"
              >
                View All Results ({results.length})
              </button>
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

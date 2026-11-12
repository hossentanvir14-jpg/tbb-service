import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { searchOffers, type Offer, type SearchScope } from "@/lib/push-sell";
import { TYPE_ICON, TypeBadges } from "./OfferCard";

// The search interface is English only; offer content is shown exactly as stored.
export type OfferSearchConfig = {
  search: (q: string, scope: SearchScope) => Offer[];
  scopes: { value: SearchScope; label: string }[];
  placeholder: string;
  description: string;
  hint: string;
  emptyHint: string;
};

/** Push-Sell Offer Campaign search (the default). */
export const PUSH_SELL_SEARCH: OfferSearchConfig = {
  search: searchOffers,
  scopes: [
    { value: "all", label: "All Fields" },
    { value: "product", label: "Search by Product Name" },
    { value: "combo", label: "Search by Combo Name" },
    { value: "type", label: "Search by Offer Type" },
  ],
  placeholder: "Search offers, products or combo names...",
  description: "Search the Push-Sell offers by product, combo name or offer type.",
  hint: "Type a product name, combo name or offer type to see matching offers.",
  emptyHint: "Try another product name, combo name or offer type.",
};

export function OfferSearchDialog({
  open,
  onOpenChange,
  onPick,
  config = PUSH_SELL_SEARCH,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onPick: (id: string) => void;
  config?: OfferSearchConfig;
}) {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const { search } = config;
  const results = useMemo(() => search(q, scope), [search, q, scope]);
  const clear = () => {
    setQ("");
    setScope("all");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[8%] flex max-h-[84vh] max-w-2xl translate-y-0 flex-col gap-0 overflow-hidden p-0" lang="en">
        <div className="border-b border-border p-5 pb-4">
          <DialogTitle className="font-display text-xl text-primary">Search Offers</DialogTitle>
          <DialogDescription className="sr-only">{config.description}</DialogDescription>
          <label htmlFor="offer-search" className="mt-4 block text-sm font-medium">
            Search
          </label>
          <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-primary/25 bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
            <Search className="size-4 text-muted-foreground" />
            <input
              id="offer-search"
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={config.placeholder}
              className="h-11 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div role="radiogroup" aria-label="Search filter" className="mt-3 flex flex-wrap gap-1.5">
            {config.scopes.map((s) => (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={scope === s.value}
                onClick={() => setScope(s.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  scope === s.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-primary/25 bg-card text-secondary-foreground hover:bg-primary-soft",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
          {scope === "type" && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(TYPE_ICON) as (keyof typeof TYPE_ICON)[]).map((t) => {
                const Icon = TYPE_ICON[t];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setQ(t)}
                    className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs text-secondary-foreground hover:bg-accent"
                  >
                    <Icon className="size-3.5" /> {t}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-5 pt-4">
          {q.trim() ? (
            <>
              <h3 className="mb-2 text-sm font-semibold">
                Search Results <span className="font-normal text-muted-foreground">· {results.length} {results.length === 1 ? "offer" : "offers"}</span>
              </h3>
              {results.length ? (
                <ul className="space-y-2">
                  {results.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenChange(false);
                          onPick(o.id);
                        }}
                        className="w-full rounded-xl border border-primary/15 bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block font-semibold text-primary">
                              {o.name}
                              {o.nameBn && <span className="font-normal text-muted-foreground"> · {o.nameBn}</span>}
                            </span>
                            <span className="block text-sm text-muted-foreground">{o.details[0]?.value ?? o.benefit ?? ""}</span>
                          </span>
                          <span className="shrink-0 text-end text-xs text-muted-foreground">
                            Final Price
                            <span className="block font-display text-base font-bold text-primary">{o.final ?? "Not specified"}</span>
                          </span>
                        </span>
                        <TypeBadges offer={o} className="mt-2" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-xl border border-dashed border-primary/30 p-6 text-center">
                  <p className="font-semibold">No Results Found</p>
                  <p className="mt-1 text-sm text-muted-foreground">{config.emptyHint}</p>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{config.hint}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border bg-muted/50 px-5 py-3">
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 px-3 py-1.5 text-sm font-medium text-secondary-foreground hover:bg-primary-soft"
          >
            <X className="size-4" /> Clear Search
          </button>
          <DialogClose className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
            Close
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

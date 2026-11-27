import { Button } from "@/components/ui/button";
import type { SpellingSuggestion } from "@/lib/place-spelling";

/** "Did you mean …?" hints: the misspelt word is underlined in red; clicking the
 * suggestion replaces only that word, Keep leaves it as written. */
export function SpellingHints({ hints, onAccept, onKeep }: {
  hints: SpellingSuggestion[];
  onAccept: (hint: SpellingSuggestion) => void;
  onKeep: (hint: SpellingSuggestion) => void;
}) {
  if (!hints.length) return null;
  return (
    <div role="region" aria-label="Spelling suggestions" className="space-y-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
      {hints.map((h) => (
        <div key={`${h.start}-${h.word}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" lang="en">
          <span className="font-semibold underline decoration-destructive decoration-wavy decoration-2 underline-offset-4">{h.word}</span>
          <span>
            Did you mean{" "}
            <button type="button" onClick={() => onAccept(h)} className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">
              {h.suggestion}
            </button>
            ?
          </span>
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground" onClick={() => onKeep(h)}>
            Keep “{h.word}”
          </Button>
        </div>
      ))}
    </div>
  );
}

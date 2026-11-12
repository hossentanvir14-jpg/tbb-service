<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All portal text, labels, links and image keys live in `src/content/site.json` (word-for-word capture of the original Google Site); components only render it. Why: content must stay identical to the original while design changes.
- Content is a page → nodes (`row` / `fields` / `table`) → blocks → inline segments model typed in `src/lib/site.ts`; segment tone `c` keeps the original text colour meaning and maps to `--tone-*` tokens. Why: all original and added FAQ pages share the same renderer and copy/search behavior.
- Every subpage is served by the single dynamic route `src/routes/$slug.tsx`; menu order = `pages` array order. Why: page list stays data-driven and matches the original menu.
- Content images are CDN assets in `src/assets/site/*.asset.json`, keyed by filename stem (e.g. `24-01`) and resolved with `imageUrl()`. Why: keeps binaries out of the repo.
- `src/test/site-content.test.ts` guards page count/order, internal links, contact numbers and photos. Why: catches accidental content loss.
- UI libraries used by the shell and pages (Radix dialog/slot, cva, clsx, tailwind-merge, lucide, sonner, xlsx) are listed in `vite.optimizeDeps.include`. Why: late discovery triggers a mid-session re-optimize that loads two React copies and blanks the preview.
- Delivery Partner Check (`src/routes/delivery-courier-check.tsx`, URL kept for old bookmarks) is built in-house: zone data in `src/content/courier-zones.json`, rule matching in `src/lib/courier.ts` (shared by single and bulk checks), and only unmatched single addresses go to the AI lookup in `courier-ai.server.ts`. Why: instant, free answers for known areas.
- Bulk Excel/CSV check is admin-only: the browser parses the file, but rows are checked by `bulkCheckRows` in `src/lib/bulk-admin.functions.ts`, which requires an HMAC-signed, expiring token issued after the server compares the password secret (`src/lib/bulk-admin.server.ts`). Never put the password in client code. Why: the lock must hold even against direct requests.
- Push-Sell Break Portal is only an external link card (new tab); never embed or rebuild it here. Why: it is a separate live app.
- Acne Free Consultancy (`src/routes/acne-free-consultancy.tsx`) renders `src/content/acne-consultancy.json`, a word-for-word copy of the Free Acne Consultancy project. Why: same content-in-data rule as site.json.
- Product pages wrap every row after the product fields in the ingredient explanation slab (`PageContent.tsx`). Why: those rows are always the ingredient explanations.
- Push-Sell offers live once in `src/content/push-sell-offers.json` (read via `src/lib/push-sell.ts`); `/push-sell-offer-campaign` is the only offer view (`/push-sell-offers` just redirects there for old links), and offer-type labels are derived from the benefit text. Why: one source of truth, no duplicate offer data.
- Search windows (`SearchDialog` over `src/lib/portal-search.ts` — pages, product categories and offers — and `OfferSearchDialog`) use English-only interface labels while content stays as stored. Why: user requirement for the search UI.
- The Up-Sell campaign (now titled "Push-Sell Offer Campaign", formerly Special Offer Campaign) keeps URL `/special-offer-campaign` and its own route file; its offers are parsed from that page's rows in `site.json` by `src/lib/up-sell.ts` and shown with the shared `OfferCard`/`OfferSearchDialog`. The older 18-offer page `/push-sell-offer-campaign` stays reachable by URL and search but is hidden from the home page and menu. Why: user renamed the Up-Sell campaign and chose to hide, not delete, the 18-offer page.

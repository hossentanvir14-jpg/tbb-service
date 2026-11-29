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

- Admin login uses `admin-login.ts` to validate installed sessions before navigation and clear failed local sessions; service outages fail closed without being misreported as network denial or revoking valid sessions. Why: preserves accounts and distinguishes authentication failures from infrastructure outages.

- A legacy stored favicon address is mapped to the PKG logo icon only at display time by `src/lib/branding.ts`; site name and custom icons stay as stored. Why: preserves stored content and history.

- Courier, bulk-check, delivery-charge and referral-campaign rules: see `src/lib/AGENTS.md`.
- Public portal content reads published `cms_documents` through `CmsProvider`; original JSON files remain a lossless fallback/import archive and integrity-test baseline. Why: ordinary admin edits publish without deployment while preserving original content.
- Content is a page → nodes (`row` / `fields` / `table`) → blocks → inline segments model typed in `src/lib/site.ts`; segment tone `c` keeps the original text colour meaning and maps to `--tone-*` tokens; Word-style formatting keys: see `src/components/cms/AGENTS.md`. Why: all original and added pages share the same renderer and copy/search behavior.
- Content subpages use `src/routes/$slug.tsx`, except the consolidated `/faq` route; old published FAQ slugs redirect to their category there. FAQ categories remain original site pages/nodes, and category order uses `order` rather than moving page records. Why: one FAQ reader without content duplication or broken history paths.
- Image placements use the CMS assets document keyed by original filename stem; original CDN pointers remain the fallback, and new private uploads are served publicly only when referenced by published content. Why: preserves existing images and keeps unpublished uploads private.
- This remix is the TBB Service Portal: `site.json` holds the TBB pages converted word for word from the TBB portal's published content (baseline `src/content/tbb-source.json`); PKG-only pages were removed from `site.json` (recoverable from git history) and the Up-Sell page stays as a hidden entry. Why: user's TBB transformation brief; never mix PKG and TBB content.
- Hidden modules (Up-Sell, Push-Sell, Acne Free Consultancy, PKG facewash training) are switched by `src/lib/modules.ts`: their routes redirect to Home and menu, Home cards and search skip them; code and data stay. Why: user wants them recoverable.
- `src/test/site-content.test.ts` guards the TBB page list/order, word-for-word text against the baseline, photos, contact numbers and internal links. Why: catches accidental content loss.
- UI libraries used by the shell and pages (Radix dialog/slot, cva, clsx, tailwind-merge, lucide, sonner, xlsx) are listed in `vite.optimizeDeps.include`. Why: late discovery triggers a mid-session re-optimize that loads two React copies and blanks the preview.
- Push-Sell Break Portal is only an external link card (new tab); never embed or rebuild it here. Why: it is a separate live app.
- Acne Free Consultancy renders the independent CMS consultancy document, imported word for word from the source JSON. Why: retains the original call journey while allowing controlled edits.
- Product pages wrap every row after the product fields in the ingredient explanation slab (`PageContent.tsx`). Why: those rows are always the ingredient explanations.
- Push-Sell offers live in the independent CMS push-sell document; source JSON stays the import baseline, `/push-sell-offers` redirects to the campaign, and benefit text determines offer types. Why: no duplicate campaign records.
- Search windows (`SearchDialog` over `src/lib/portal-search.ts` — pages, product categories and offers — and `OfferSearchDialog`) use English-only interface labels while content stays as stored. Why: user requirement for the search UI.
- Two independent offer campaigns: the Up-Sell Offer Campaign keeps URL `/special-offer-campaign` and its own route file, with offers parsed from that page's rows in `site.json` by `src/lib/up-sell.ts`; the 18-offer Push-Sell Offer Campaign (`/push-sell-offer-campaign`, `push-sell-offers.json`) sits right below it on the home page and in the menu. Both use the shared `OfferCard`/`OfferSearchDialog` but never share records. Why: user wants two separate campaigns with separate data.
- CMS mutations use authenticated functions and permission-checking transactional SQL RPCs with draft revisions; roles live only in user_roles and Editors cannot publish. Why: prevents privilege escalation, lost updates and partial publishing.
- Root loader serializes the public content snapshot for hydration; the Query cache handles later refreshes, and private drafts never enter the public snapshot. Why: avoids content mismatch and private-data leakage.
- Sidebar state: per user on `profiles.sidebar_collapsed`, per browser for visitors; unset = collapsed. Why: first login opens collapsed.
- Menu and Back controls live in `AppShell` only: desktop collapsed = slim fixed rail (Menu, then Back), desktop open = Back under the sidebar header, phone = Back on a second row of the sticky header; the main column is padded so neither overlaps content. Why: user requires Back pinned directly below Menu on every page.
- On-page Edit Mode is document-style: text is typed in place (`InlineEdit.tsx`: `InlineBlocks` for rich block lists, `InlineText`/`InlineList` for structured strings) and held as unsaved changes in `EditModeProvider` until the single Save Changes publishes each via `inlinePatch` → SQL `cms_patch` (Super/Content Admin only, conflict-checked) with old/new values in `cms_changes` for per-change restore; list add/remove/link changes go through the toolbar actions of the focused `EditableItem` and are refused while unsaved changes exist. Why: Word-like editing without lost updates or index drift.

- The admin sign-in page remembers only the last signed-in admin email in localStorage (`pkg-admin-email`) and asks just for the password; passwords are never stored. Why: user wants password-only repeat sign-in without weakening authentication.
- Users & Access: roles in `user_roles`, per-user status/permissions in `cms_user_access`; SQL (`cms_has_perm`, `cms_doc_area`, `cms_manage_user`) is the authority and `src/lib/access.ts` mirrors it for UI/tests. Why: backend-enforced permissions per content area.
- `ImageControls` (hover overlay; touch = edit button) patch an assets entry, or a picture address stored directly in the site document (`sitePath`, used by uploads); empty value = deleted and renders `ImagePlaceholder`. New pictures are added via `AddImagesCard` (gallery rows hold max 4, extras start new rows). Why: uploads need no new asset keys, which `cms_patch` cannot create.
- Pages are created only by appending (`added: true`) via `cms_add_product` / `cms_create_page` and soft-deleted (`deleted: true`), never removed; details in `src/components/cms/AGENTS.md`. Why: page indices in history paths stay valid.
- Link-button columns get Edit/Add/Delete in Edit Mode (`LinkControls.tsx`, Super/Content Admin), saved via `cms_patch`. Why: URLs change without code.
- IP Allowlist enforcement rules: see `src/lib/AGENTS.md`.

- Tag records remain the original `site` document's Tag Disposition table, managed through `tags.functions.ts` and conflict-checked `cms_patch`; database guards validate required fields, duplicate category/name identities and admin-only changes. Only unchanged incomplete source rows are grandfathered. Why: adds persistent management, audit/restore and imports without duplicating or rewriting the source records.
- Structured FAQ/product dashboard editors keep page identities and array indices stable, soft-delete pages, and use revision-checked draft save/publish plus display-order metadata; database guards enforce per-area permissions even for direct RPC writes. Why: ordinary editing stays safe for limited admins and history remains restorable.

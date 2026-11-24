# Delivery & courier rules

- Delivery Partner Check (`src/routes/delivery-courier-check.tsx`, URL kept for old bookmarks) is built in-house: zone data in `src/content/courier-zones.json`, rule matching in `src/lib/courier.ts` (shared by single and bulk checks), and only unmatched single addresses go to the AI lookup in `courier-ai.server.ts`. Why: instant, free answers for known areas.
- Bulk Excel/CSV check is admin-only: the browser parses the file, but rows are checked by `bulkCheckRows` in `src/lib/bulk-admin.functions.ts`, which requires an HMAC-signed, expiring token issued after the server compares the password secret (`src/lib/bulk-admin.server.ts`). Never put the password in client code. Why: the lock must hold even against direct requests.
- Courier result comes only from `src/lib/courier.ts` rules; AI (or the OpenStreetMap geocoder fallback when AI fails) only names the place; every address (single, bulk, export) resolves to HIAN or Pathao — anything not placed inside the 19 thanas (including vague or unfound addresses) is Pathao; there is no unrecognised/verify outcome. Why: 19-thana list is the source of truth.
- Delivery charges, area lists, HIAN Select police stations and the delivery notice live in one CMS document `delivery` (fallback `src/content/delivery-config.json`, entries "English | বাংলা | alias"); `src/lib/delivery.ts` decides the charge category independently of the courier, and the checker, bulk check and `/delivery-charges` page all read it (server via `delivery-config.server.ts`). Areas not on the official lists show "Needs More Information", never a guessed charge. Edits need `edit_delivery`. Why: one source of truth admins can change without code.
- Anything HIAN Select delivers shows the `delivery.hianTime` value (set in `deliveryForResult`); Pathao keeps the charge-category times. Why: HIAN has its own maximum delivery time.

# Referral campaign

- Employee Referral Campaign: settings and page text live in CMS document `referral` (fallback `src/content/referral-campaign.json`, edit permission `edit_referral`); reward/bonus/visibility rules are in `src/lib/referral.ts`; HR records live in table `referrals` (RLS via `cms_can_manage_referrals` / `manage_referrals`, one row per normalized candidate phone, certified ⇔ certification date, verifier stamped by trigger). Why: admins change the campaign without code and rewards can't be double-counted or self-approved.
- Rendered picture addresses go through `mediaUrl` (`src/lib/media-url.ts`), which makes stored `/__l5e/` and `/api/public/cms-media/` paths absolute on the published Lovable origin. Why: those paths exist only on Lovable hosting and 404 on other hosts such as Netlify.

# Nuport

- Nuport Order Tracker calls Nuport only from `src/lib/nuport.functions.ts` (authenticated server function, active portal role required, raw `Authorization: <NUPORT_API_KEY>` header, lookup by exact invoice number); `src/lib/nuport.ts` normalizes input and whitelists shown fields; recent searches live in `nuport_recent_searches` (own rows only, last 10). Why: key never reaches the browser and the project uses server functions instead of Edge Functions.

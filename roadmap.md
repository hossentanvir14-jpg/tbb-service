# Roadmap

## Bangladesh name gender reference
- [x] Added the user's male/female name list for Mr./Ms. (fallback after the reviewed list); brief examples, Bangla spellings, ambiguous/family names and place names tested; 343 tests pass, page checked.

## Strict Name, Address & Phone output
- [x] Parse compact/reordered customer details into name → house → road → area → thana → district → phone, preserving digits and conservative titles/districts; standalone district inference requires a verified thana/upazila.
- [x] Final details only, copy/edit and layout retained; exact acceptance output, clipboard, edit/save, Clear and desktop/695px/390px verified; 338 tests pass, build OK, quoted hook error absent.

## Address formatter: Additional Note, sections, Enter key, position
- [x] Delivery instructions translated into a separate Additional Note; four sections with own Copy/Edit; darker section bars; Enter formats, Shift+Enter new line; formatter moved to 2nd place on Delivery Partner Check. 322 tests pass, browser-verified.

## Address formatter: meaning, districts, names, phones, editing
- [x] Bangla/Banglish directions and admin labels, improved Bengali phonetics, unique thana→district fill-in, Mr./Ms. titles, Bangla phone digits, Edit/Save/Cancel, per-line hover copy, shared heading bars; 304 tests pass, desktop/phone browser checks done.

## Locality spellings and unified address formatter
- [x] Added an expandable Bangladesh locality dictionary before generic vocabulary, corrected Bengali phonetic fallback, and verified all 12 required spellings through the actual engine and page; other tools unchanged.
- [x] Shared theme-derived surface tokens cover all formatter panels and controls; desktop/390px/695px, original input, English output, individual/all clipboard and Clear verified; 289 tests pass, latest build OK, reported hook error absent.

## English-only Auto Address Formatter
- [x] Remove all language controls and Bangla/Auto output paths; keep English output for Bangla, English and mixed input, preserving original input and existing cleanup. Unknown Bangla uses local phonetic transliteration with a verification notice, never an invented location or claimed translation.
- [x] Coordinate formatter surfaces, borders, corners and spacing; browser verified English output, original input, clipboard/Copy All/Clear, desktop/390px/695px and dark theme; 272 tests pass, latest build OK and reported hook error absent. Order Copy Creator and all other portal features unchanged.

## Strict Nuport Customer Address source
- [x] Remove administrative address merging/fallback from the order copy only; retain existing formatting and all product/financial rules.
- [x] 71 relevant tests pass, including conflicting/incomplete/missing Customer Address; real Nuport order 100018612 generates and copies correctly with products, discount and 1011 TK total unchanged. No browser errors, latest build OK, reported mobile-helper error absent.

## Address formatter language update
- [x] Add English (default), Bangla and Auto Detect to the existing formatter only, with local translation, cleanup and conservative verification for unknown text.
- [x] 265 tests pass, including language conversion, arrangement, instructions, postal codes, duplicates, multiple addresses and unchanged order-copy behavior. Browser verified English/Bangla/Auto Detect, individual/all clipboard, Clear and desktop/390px/695px layouts; no runtime errors, latest build OK, quoted hook error absent.

## Face FAQ minimal-copy UI correction
- [x] Removed Face FAQ footer copy buttons and reused original individual-line icons; hidden until hover or touch/keyboard focus, exact individual text copied.
- [x] Both Face FAQ images use equal responsive square frames with contain fitting (272×272 desktop/current, 169×169 phone); content and other FAQ presentation unchanged.
- [x] Desktop/phone/current-size clipboard, icon reveal/hide, search, collapse and equal uncropped image frames verified; Acne controls unchanged, 207 tests pass, build OK, quoted hook error absent.

## Original Face FAQ embedded images
- [x] Imported both original Google Sites images unchanged into permanent project assets and published them in their original opening row, indoor then outdoor; all 50 paragraphs and all other CMS data unchanged, prior row saved in history.
- [x] Verified both served files are byte-identical to source downloads (1280×1089 and 1263×1303), uncropped at original aspect ratios, before the first question on desktop/390px phone/695×495 preview; no browser errors, 24 relevant checks pass, latest build OK and quoted hook error absent.

## Exact Face Pack source replacement
- [x] Replaced 15 old customer Q&A and added product details/table/training note with all 50 exact source paragraphs: 14 customer Q&A and 5 example questions. Existing photo, URL and shared Acne FAQ controls retained; previous content saved in history.
- [x] Verified all already-imported 15 singles/10 combos load on desktop/phone; no duplicates, all other pages/gallery/referral data unchanged and popup disabled.
- [x] Published text matches source character for character; desktop/phone search, question/answer/Q&A clipboard, individual/all expand-collapse and navigation verified; 207 tests pass, latest build OK, reported hook error absent.

## Face FAQ and November picture import
- [x] Earlier 15-question Face FAQ import superseded by the exact-source replacement above; Google Sites is now the sole Face FAQ text source.
- [x] Imported 15 single-product and 10 combo pictures unchanged into the existing gallery; 15 original pictures retained. Unique captions/image names, categories, type filters and admin name/category editing.
- [x] Disabled referral auto-popup in published CMS and fallback; campaign/shortcut/tracking and admin re-enable setting retained.
- [x] FAQ search/collapse/copy, all 25 images, admin category save/read-back/restore, desktop/phone/current viewport verified; reported hook error absent, latest build OK, 204 tests passed. Temporary category test history/admin role removed.

## Paikarighor branding
- [x] Browser tab icon = PKG logo. Renaming to "Paikarighor Admin Portal" was undone at user request: original "PKG Service Portal" name, titles, header and logos restored.
- [x] Check phone/desktop branding and the reported mobile-hook error: 191 tests pass, preview build OK, no browser errors at 1280/695/375 widths; reported error absent. Platform badge visibility remains a user-controlled project setting.

## Nuport Order Tracker
- [x] Inspect existing hook, authentication, roles, server-function infrastructure and official Nuport order lookup documentation; no existing Edge Functions directory or Nuport connection found.
- [x] Signed-in sidebar tracker (`/nuport-order-tracker`) with per-employee recent searches; Nuport key stored as a secure secret
- [x] Verified live lookup by invoice (PKG-…) and bare order number; not-found, visitor redirect and history checked

## Centralized CMS
- [x] Connect Cloud and import 32 original pages, independent campaign/consultancy documents and original image references
- [x] Secure sign-in, profiles, separate roles and access controls; authenticated editing/publishing verified with a temporary account (removed)
- [x] Structured content editors for pages/products/FAQs, categories, separate campaigns, navigation data, links, contacts and settings
- [x] Private media upload/preview, drafts, publish/discard, activity history and content backup/version restore controls
- [x] Public content reads Cloud; authenticated publish/read-back/sign-out and media upload/delete verified; 57 tests passed
- [ ] First real Super Admin approval — waiting for the user's account at /auth to be created and identified
- [ ] Complete visual CMS refinements — full homepage/consultancy preview, utility/search label editing, section backgrounds/icons, direct image replacement picker, per-page assignments and comprehensive restore/security testing remain unfinished

- [x] Rebuild the Paikarighor FAQ Google Site as "PKG Service Portal" (green theme), keeping all original content
  - [x] Inventory + content capture
  - [x] Images uploaded
  - [x] Content data file, design system, homepage, page template, search, mobile menu
  - [x] Verify pages render; tests for page list + internal links
- [x] Remove Paikarighor Delivery Charge button
- [x] Delivery Courier Check (own build of Courier Zone Checker — Hian or Pathao + bulk check) above Special Offer Campaign
- [x] Final quality check: 33 pages, 45 browser checks and 19 automated tests passed; fixed mobile next/previous link overflow. Admin/database verification unavailable because this portal has no connected Cloud or admin editor.
- [x] Check reported root Window error: absent from current source, browser has no page errors and preview build is OK; no root-code change needed.
- [x] Add complete source Acne Pack FAQ under Face FAQ using the existing Hair FAQ renderer: all 38 text blocks and two photos imported; desktop/tablet/mobile navigation, search, clipboard and image loading verified; 13 affected tests passed.
- [x] Check existing editing capabilities: no admin/content management system is implemented, so none could be reused or verified; content remains in the same editable site data as Hair FAQ.
- [ ] Complete project update (uploaded brief, 9 parts):
  - [x] 1. Push-Sell Offer Campaign — 18 offers built from the details in the follow-up brief (PDF itself never attached)
  - [x] 2. Acne Free Consultancy copied word for word (7 steps, 2 photos, checklist)
  - [x] 3. Premium "উপকরণের বিশ্লেষণ ও ব্যাখ্যা" slab on product ingredient explanations
  - [x] 4. Premium portal link cards (3/2/1 grid)
  - [x] 5. Push-Sell Break Portal card below Special Offer Campaign (new tab)
  - [x] 6. Rename Delivery Courier Check → Delivery Partner Check (keep URL)
  - [x] 7. Admin password lock for bulk Excel/CSV (server-checked secret, signed session, rate limit)
  - [x] 8. Admin editing and publishing now save in Cloud; real first-admin approval pending above
  - [x] 9. Final QA for parts 2–7 (browser + 32 tests)
- [x] Push-Sell update brief:
  - [x] Acne Free Consultancy moved right below Push-Sell Break Portal
  - [x] Number badges removed from portal cards and group cards; green card styling
  - [x] Push-Sell Offer Campaign page with all 18 offers + English-only search
  - [x] Separate Push-Sell Offer slab and page below it, reusing the same 18 records
  - [x] Offer editing now saves in Cloud through the CMS

## Home search & category slabs
- [x] English-only portal search (Everything/Products/Categories/FAQs/Offers, keyword or product name, View All, Clear, Close) with a search box on the home page
- [x] Remove the separate Push-Sell Offer slab (old URL redirects to Push-Sell Offer Campaign; all 18 offers kept)
- [x] Four premium category slabs: Hair, Face, Body, Lip & Maju (later removed at user request)

## Home restoration & Up-Sell campaign
- [x] Remove the four category slabs; restore the earlier category list cards with a subtle green background
- [x] Subtle green background (only) on the 10 portal link cards
- [x] Outbound Helpline Number → 09643214972 (contact card with tel: link + Closing Guideline NV scripts)
- [x] Rename Special Offer Campaign → Up-Sell অফার ক্যাম্পেইন (same URL)
- [x] Up-Sell campaign with Push-Sell features: offer cards, type badges, prices, English search, copy
- [x] Up-Sell admin editing + Cloud saving using the original page rows independently

## Campaign rename & Break Portal position
- [x] Rename Up-Sell অফার ক্যাম্পেইন → Push-Sell Offer Campaign (same URL, offers and search kept)
- [x] Push-Sell Break Portal moved into the old 18-offer Push-Sell card's spot (new tab); 18-offer page hidden from home and menu, still saved and reachable by link

## Two separate offer campaigns
- [x] Rename the current campaign (special-offer-campaign) → Up-Sell Offer Campaign (offers, search, copy kept)
- [x] Restore the 18-offer Push-Sell Offer Campaign card right below it on home + menu link, with search and copy
- [x] Both campaigns have independent Cloud draft editing; first real admin approval pending above

## Smart courier checker & sidebar auto-collapse
- [x] HIAN / Pathao / Address Verification Required result card; AI only identifies the place, rules decide
- [x] Other-district addresses (Bangla + English) go to Pathao; bare "Dhaka" asks for verification
- [x] Bulk check: Recommended Courier column, Total/HIAN/Pathao/Unrecognized summary, works without Delivery Partner column
- [x] Sidebar starts collapsed on first login/visit and remembers each user's choice on their account


## Courier module exact migration
- [ ] Copy the source portal's private code, server functions and database records — blocked: the source project is not shared with this workspace (needs project access, a code download/GitHub link, or data exports)

## Courier sync & Up-Sell portal (Nov 2026)
- [x] Agargaon → Sher-e-Bangla Nagar thana, Pathao (single + bulk)
- [x] Up-Sell Break Portal card right below Push-Sell Break Portal
- [ ] Shared courier database with Push-Sell Break Portal — blocked: source project not accessible from this workspace
- [ ] Google Maps lookup — blocked: needs a Google Maps connection from a workspace admin

- [x] Delivery Partner Check: removed Unrecognized / Address Verification Required — every address is HIAN Select or Pathao (single, bulk, export); typo-tolerant matching added.
- [x] Portal UI update: static (non-blinking) glass Break Portal slabs, two Acne FAQ scripts reworded (file + live content), Back pinned under Menu (desktop rail/sidebar, phone header), Hair/Face/Body/Lip & Maju products open in new tab, Enter runs কুরিয়ার যাচাই (Shift+Enter = new line, double-submit guarded)
- [x] Final updates: Acne FAQ 'first use' + '8 years' scripts reworded (file + live), Break Portal cards redesigned as solid premium lavender/emerald slabs (no glass, no animation)

- [x] Replace only ম্যাম, → স্যার / ম্যাম, across existing FAQ templates and related customer scripts; preserve all other content and formatting (source + published content + existing drafts).

## On-page admin CMS (Edit Mode)
- [x] Edit Mode on portal pages: edit/add/delete text, FAQ question & answer, headings, field labels, page titles; publishes immediately with conflict check
- [x] Per-change history with who/when, view previous version, restore; dashboard totals and last-updated
- [x] Show/hide password on sign-in
- [ ] Requested 4-digit password: not set — sign-in requires at least 8 characters (user to choose a longer one via Forgot password)

## On-page editing for remaining sections
- [x] Edit Mode (edit/add/delete/history/restore) on Home, Up-Sell, Push-Sell, Acne Free Consultancy and the Hair/Face/Body/Lip & Maju categories
- [x] Super Admin password updated through the sign-in system (sign-in verified)
- [x] Admin Login button at the top right of Home; sign-out returns to the visitor view

## Document-style editing & remembered sign-in
- [x] Click-and-type editing on every editable section with one Save Changes button, unsaved indicator, formatting toolbar and toolbar item actions
- [x] Sign-in page remembers the admin Gmail; password-only repeat sign-in; Use another account

## Image management & products (Nov 2026)
- [x] Hover overlay Replace / Delete on every editable picture (phone: edit button), placeholder after delete
- [x] + Add New Image on galleries and picture sections (multiple files), saved to storage and content
- [x] + Add New Product (name, category, description, price, images, status, order) on Home and Product Picture page
- [x] HIAN deliveries show Maximum 24 Hours everywhere; Pathao unchanged
- [ ] Premium colour grading from the earlier attached prompt — not started

## Employee Referral Campaign
- [x] Daily announcement, menu/Home shortcut, campaign page, admin settings, referral records with monthly rewards

## Advanced CMS brief (global images, Word-style editor, page builder)
- [x] Hover image Replace/Delete for admins without entering Edit Mode
- [x] Manage Pages on Home: create, duplicate, FAQ page, publish/unpublish, move category, delete/restore
- [x] Word-style toolbar: fonts, sizes, B/I/U/S, colours, highlight, align, lists, indent, spacing, headings, undo/redo, shortcuts
- [x] Format Painter (single + locked, Esc)
- [x] Pin to Top with campaign-style highlight (page or Home), priority, unpin
- [x] Official Website + Delivery Charges dedicated layout on Home
- [x] Save status, exit confirmation, honest history restore
- [x] Tests + browser check

## Required corrections brief
- [x] Home: Official Website under Objection Handling, Delivery Charges under Return Parcel
- [x] Face Pack FAQ page created under Face FAQ (Q&A text waiting on user)
- [x] Picture controls on the picture itself, no row below
- [x] Right-click section menu in Edit Mode

## Unified Delivery Partner Check + Nuport
- [x] Tracker moved into Delivery Partner Check page, separate menu item removed, old link redirects
- [x] One search box: invoice, order number, phone (all BD formats) with full paged order history, summary, expandable details, status badges
- [x] Per-item history removal, rate limit, tests and real-data browser check

## Delivery Partner Check order + public Nuport check
- [x] Section order: Delivery Partner Check → Nuport Order Check → Bulk Verification
- [x] Visitor order check (order number + matching phone, status only, rate-limited)
- [x] View Order in Nuport button for employees

## AI Order Formatter & Calculator
- [x] Slab below Courier Zone Checker, fixed prices/zones/totals in code, tests
- [x] Switched to local Nuport text parser (no AI credits); verified with brief test case

## Facewash training + Agent Performance Dashboard
- [x] PKG Anti Acne Facewash training under Face (ingredients, scripts with copy, 8-question quiz)
- [x] Agent Performance Dashboard below Up-Sell Break Portal: EID search (Nuport), filters, summaries, password export
- [ ] iDesk 360 metrics — blocked: saved token refused (401); needs iDesk 360 API documentation
- [ ] Quality Audit Report — blocked: source not provided
- [ ] Agent LOB assignment — blocked: Nuport has no LOB field; user to choose source
- [ ] Nuport chat/FRT/AHT/order-by-agent/upsale metrics — blocked: not in Nuport's API
- [ ] Average Performance formula — pending confirmation

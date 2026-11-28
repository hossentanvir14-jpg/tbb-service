# TBB FAQ and CMS implementation report

## Completed
- One `/faq` page contains all three original TBB FAQ categories and all 39 stored sections, preserving text, formatting and colour meaning.
- Category navigation, question/answer search, expand/collapse controls, line-level copy, and desktop/phone layouts use the existing TBB red/gold theme.
- Home, menu, portal search and existing FAQ bookmarks lead to the consolidated FAQ page.
- Tag Disposition retains all 32 original records in its existing CMS document. Admin controls add, edit, change category/definition, delete, search, filter, export CSV, and import CSV/XLSX/pasted tables.
- Imports validate before confirmation, preview additions/updates/skips, and upsert by case-insensitive Category + Tag Name. Conflicts and duplicates are refused.
- Structured dashboard FAQ/product editors support categories, questions/answers, information, draft changes, preview, publication/unpublication, ordering and restorable deletion. Existing history, media and user-access modules are retained.
- Dashboard counts show products, FAQ categories, FAQ sections, tags, drafts and versions.

## Database changes
- Imported the original TBB documents into the previously empty CMS without overwriting existing records.
- Hardened draft save/publish and direct document writes with per-content-area authorization, immutable page identities, structural permission checks, tag validation and administrator-only tag changes.
- Existing transactional patch history is reused for tags; no duplicate tag dataset was created.
- Preserved the original blank definition for “Not Interested”; all newly added or changed tags require a definition.
- Existing authentication, IP restrictions, courier rules and Nuport integration were not changed.

## Verification
- **386 tests passed across 44 files.** Added FAQ completeness, tag validation, duplicates, CSV/TSV/XLSX, export round-trip and role-permission tests.
- Browser-tested 39 FAQ sections, category filtering, answer search, empty results, expand/collapse and old-bookmark redirects at desktop, 695×495 and 390×844 sizes; no runtime errors or page overflow.
- Temporary Super Admin browser tests verified real tag add/edit/delete with refresh readback; CSV import; XLSX upsert (1 added, 1 updated, 1 skipped); pasted duplicates; invalid-batch refusal; temporary-record cleanup.
- Temporary Super Admin browser tests verified FAQ category/Q&A drafts, preview, publish, public readback, unpublish and soft deletion. Product draft edits persisted after refresh and discarded back to the original published content.
- Viewer browser tests verified no editing modules or tag controls. Direct patch/draft requests returned Forbidden; direct updates affected zero rows. Anonymous draft writes returned Forbidden.
- Temporary verification account’s CMS role was removed. Temporary FAQ content remains soft-deleted for history integrity; original public content is unchanged.
- Repaired an existing flaky tampering-test assertion so it always changes a signature character; bulk-checker behavior was not changed.

## Remaining acceptance checks
- The named Super Admin email has no account in this remix yet. Existing secure confirmation/bootstrap assigns Super Admin and Owner when that account is created and verified; its actual sign-in remains untested.
- Product image upload/replacement, drag-and-drop ordering, and history restoration controls were inspected but not exercised end-to-end in this turn.
- The user must supply the missing original “Not Interested” definition; it was not invented.
- The latest preview build is successful; publication/live-network testing was not performed.
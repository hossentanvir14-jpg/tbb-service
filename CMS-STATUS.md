# CMS status

## Implemented
Secure `/admin`, email/password and social sign-in, confirmation-required registration, profile creation, separate roles, structured content editors, drafts, preview, publish/discard, activity history, content backup/version restore controls and private media uploads.

Original content was imported unchanged into five independent Cloud documents. Existing public pages, home groups, products, FAQs, links, contacts, images, consultancy and both separate campaigns read published content. Original JSON remains a fallback and test baseline.

## Verified
Temporary Super Admin sign-in, contact editing/save, preview, publish/public read-back, sign-out and protected-route redirect. Real media upload/preview/delete. Admin layouts on desktop, phone, tablet and current viewport. All 57 automated tests passed and latest preview build is OK. Test content was restored and temporary account/permissions removed.

The reported Window property was absent and could not be reproduced.

## Pending and limitations
- First real Super Admin: create an account at `/auth`, then identify it for explicit approval; signup never grants privileges automatically.
- This is a structured CMS foundation, not the complete requested visual CMS. Full homepage/consultancy preview, utility/search labels, section backgrounds/icons, image cropping and direct replacement picker remain unfinished.
- Image placements are edited through the assets document using uploaded URLs. Workspace policy blocks public buckets; private images become public only when referenced in published content.
- Editor assignments currently cover whole documents rather than individual pages.
- Backup/version restore controls exist, but comprehensive end-to-end restore and multi-role security tests remain unverified.
- Several public metadata descriptions still use source defaults; homepage settings and dynamic page titles are connected.
- Courier logic, bulk password gate and the external Break Portal are unchanged and code-controlled.
- Publish the application once to expose `/admin` on the live website; subsequent CMS publishing does not require code deployment.
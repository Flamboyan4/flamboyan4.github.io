# Audit repository — 4 Desember 2026

Basis: HEAD main saat riset = 5c29882bb543df33a087f73eed438b0ed92859bc. Ini adalah audit awal file inti dan workflow, bukan audit setiap baris semua portal. Refresh sebelum tindakan; jangan pakai hash ini untuk menimpa pekerjaan baru.

## Fakta terverifikasi dari source

| Area | File/jalur utama | Fakta / kewajiban |
|---|---|---|
| Instruksi pemilik | AGENTS.md | Source asli, no duplicate/demo/spa-preview, SPA no iframe, no CSS override/important, SVG, bukti aktual. |
| Route shell | portal-live/direct-shell.js | F4PortalNavigation.go, canAccessPortal, mountedContent, verified session, content adapters, role-aware nav; applyCmsDesign, cmsApplyPresentation, cmsHomeLayout, cmsExtraComponentLayout. |
| Lifecycle | portal-live/portal-runtime.js | Native scope factories, prepare/mount/dispose, track listeners/timers/requests, guard pending writes, persistent body/chrome, source HTML fetch no-store pada cross-route. Preserve lifecycle, no runtime rewrite. |
| Superadmin | portal-live/superadmin-content.js | websiteStudio() imports website-studio.js, calls mountStudio with actual fetch credentials include. |
| CMS editor | portal-live/website-studio.js | Tabs Laman/Editor visual/Susunan/Komponen/Menu/Pengaturan/PDF; designEditor launches F4LiveStudio; compactPreview still constructs iframe for other tabs, page renderer path distinct. |
| Live editor | portal-live/website-live-editor.js | Persistent overlay and bridge, theme/component fields, click interception, native navigation; currently limited fields, no unified tree/undo/responsive authoring. |
| Additional page | portal-live/website-renderer.js, website-page.js, laman/index.html | Renderer for heading/text/image/button/module blocks; renderPage replaces root, module uses public read projection, renderer shared by article preview and published additional pages. NOT renderer for native portals. |
| Main finance | index.html, portal-panels.js, home-base.css, home-legacy.js, portal-d1-bridge.js | Public summary #f4-public-cash distinct from signed-in #keuangan; #f4-cash-summary-slides and #f4-private-transactions. Same route can show different role. Do not use public summary as signed-in preview. |
| Bank | bank-sampah/index.html, bank-content.js, bank-mobile-app.js, bank-inline.js, bank-policy-admin.js, f4-bank-write-bridge.js | Public/member/admin branches; operations and data bridge preserved. |
| Pembukuan | pembukuan/index.html, book-content.js, book-inline.js, bookkeeping-extras.js, f4-book-operations-bridge.js, f4-book-write-bridge.js | Iuran, batch, reports, financial operations; preserve IDs/event/lifecycle. |
| Projects | project-card-renderer.js, project-card-source.js, project-modules.js, project-card-builder.css | Existing project cards & module bindings; audit before editing. |
| Other | resident-finance*, resident-agenda.js, resident-profile.js, dokumentasi/*, treasury-center.js, superadmin-documentation.js | Separate native modules; inventory and preserve. |
| PDF | portal-live/pdf-export.js | Shared standard reportPaper, normalizeReportPaper, renderRtVector; transaction-receipts separate. |
| CSS | direct-shell.css, home-base.css, home-overrides.css, community-home.css, portal-polish.css, modern-portals.css, bank-*.css, bookkeeping-*.css, website-studio.css, inline styles | Many owners currently exist; file list confirms risk, not proof that all rules conflict. Audit matching/computed style per actual element. |
| Backend | cloudflare/worker-terpadu-operasional-teruji.js | f4CmsSchema, f4CmsNormalize, f4CmsPublic, f4CmsAdmin; D1 entries/versions, audit_log. |
| CI | .github/workflows/f4-website-studio-check.yml, .github/scripts/test-website-api.mjs, test-website-browser.mjs | Syntax + isolated SQLite + browser fixture. Other module regression workflows in .github/workflows. |
| Worker release | .github/workflows/f4-finance-guarded-deploy.yml, .github/scripts/f4_api_release.py | Main push Worker paths, preserves D1/R2/other bindings; PR does not publish; production smoke. Not a Website Builder GitHub publishing endpoint. |

Current backend behavior: public GET /api/v2/public/website returns {site:null,menu:[]} if table absent; site null also when no published entry. GET admin requires superadmin, returns siteDefault when absent. POST /api/v2/admin/website accepts id, revision, action(save/publish/unpublish/restore), value, restoreRevision. Origin must equal apex. CAS via revision and change_token, writes batched entry/version/audit. Restore copies old draft but does not automatically restore published version. Public read only published; no schema writes on public request. Site JSON normalized whitelist; existing design fields global/portal/bank/book/superadmin, 7 homeOrder slots, 39 extra component keys as of audited revision, component style background/padding/radius and limited hidden. Page max 30 blocks/16KB serialized/100 pages. Report fields limited. Current publish writes D1, not GitHub. Verify worker production API before migrating.

## Important known gaps and leads

1. Actual builder entry issue not reproduced under real authenticated browser in this audit. Source does reveal a concrete failure condition: F4LiveStudio.open reads public config and throws when site is null, even though no site published is a valid backend state. Treat as reproducible hypothesis (not claim of user's specific cause); test site=null, missing tables, default site, published site, denied role, API 500, pending mount. A default published state should be derived from canonical defaults without writing database.
2. Existing browser test intercepts HTML into a minimal main#studio and replaces window.F4LiveStudio.open with its own fixture bridge; navigate/persist/apply mocked. It proves isolated UI/state, not real shell entry/navigation/auth/data/publish. Do not use CMS_*_OK or successful workflows as proof of user-facing functionality.
3. Multiple preview implementations: actual-page overlay, compactPreview iframe recreated per settings draw, page preview renderer and message branch. Need coherent model/editor/render integration and retire replaced pathways once tested. Preserve owner AGENTS.md no iframe SPA instruction.
4. Role message path previously compared event source with parent vs shell; now portal-panels compares window. Verify actual scope/runtime source under native mount, no impersonation. Public/private cash reorder grouped, but native components have separate DOM and styles.
5. Current style registry/validator/UI lists repeated; generic CSS vars/selector lists have limited component specificity, no dedicated responsive schema. Verify every target and effective style, not count registered keys as actual supported components.
6. Existing scope/route choices can point to unsupported pages/roles; audit route aliases and data access. Do not claim public/member preview under superadmin without actual permission-safe read-only projection.
7. Existing CI green on v7 at time of previous turn; deployment/authenticated editor screenshot was not verified. Need frontend release marker fetched from apex and actual sign-in path before stating live success.
8. No automated GitHub publish integration currently in CMS. Worker deploy workflow is not evidence that user-facing Publish builds GitHub. Need dedicated GitHub App/secrets/workflow and publishing policy before implementing.

## Required deeper inventory (open tasks, not complete)

For each role/page: identify route, original renderer & parent, component identity, fields, layout, CSS rule source and media query, read/write API path and authorization, native action/submit and lifecycle, persistence, responsive/visual baseline, tests. Inventory asset ownership, favicon/logo, all PDF callers and report modes; all existing settings that overlap builder; navigation alias/canonical URL; actual Pages deployment settings, Cloudflare secrets/bindings and quotas (never print values). Use read-only source and metadata. Do not include real resident data in skill, logs, fixtures, or commits. Update this file with evidence/date/head after audit; maintain unresolved list.

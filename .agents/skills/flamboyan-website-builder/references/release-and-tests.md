# Acceptance, GitHub publishing, and incident recovery

## Evidence ladder

L0 research / plan. L1 syntax/static. L2 isolated state/API with mock fixtures. L3 actual frontend source + real shell/runtime/renderer, controlled authentication/data API responses, temporary local browser harness (NOT duplicate application). L4 actual deployment read-only verification at apex and authorized Superadmin browser. Report exact level; never convert L1/L2 to L3/L4 claim. Keep test fixture separate from production, no fake user-facing pages/routes. No production test transaction or destructive query. Actual source served at same paths by harness; mock only external API/network and supply sanitized deterministic data; use normal auth/session handling. Assert attempted requests and no write to finance. Do not replace editor open/bridge/router in integration tests.

## Acceptance matrix (must pass affected cases)

| ID | Scenario | Pass evidence |
|---|---|---|
| A01 | Real Superadmin > Website > Editor Visual > start | Actual route and DOM, editor controls visible; no mock open/bridge, no uncaught errors, correct role; screenshot/trace. |
| A02 | No published CMS config (site null), valid defaults | Starts with native defaults, no forced publish or database write. |
| A03 | Published vs draft base, cold/warm load | Same original page before edits, no flash/layout drift; screenshot comparison same viewport/role/deterministic data. |
| A04 | Signed-in cash cards + table, public summary separately | Both match corresponding native state; selection identifies correct component, values and action functions intact. |
| A05 | Switch Portal Utama > Bank > Pembukuan > Superadmin > back | One workspace/session; draft/undo retained; route & scope agree, no document reload, stale data, repeated shell/dock, lost focus, duplicate listener. |
| A06 | Select nested element via canvas/layers and change property | Inspector type-aware; computed style changes immediately on existing native element; sibling/other portal unaffected; no API fetch for style edit. |
| A07 | Move allowed section / add supported block | Stable IDs and real bindings, protected slot constraints, data unchanged; no duplicate IDs, no losing click handler; reorder public/private alternatives together. |
| A08 | Responsive actual viewport 390/768/1366 and actual breakpoints | Compare native same viewport; layout/visibility correct, zoom independent, no horizontal overflow; Chrome/Firefox especially mobile. |
| A09 | Undo/redo, reset, close/discard | Undo coalesces input; reset removes override; re-enter retains saved draft; discard restores published/base; no stale outline or overlay. |
| A10 | Save/refresh/revision conflict | Draft not public; consistent serialized config, concurrent 409 without overwriting other change. Failed save re-enables controls and retains data. |
| A11 | Security | Public/member/admin cannot access Superadmin or draft/write endpoint; no fake role data; XSS/CSS/URL validation; no secret/log leaks; preview cannot run transaction. |
| A12 | Idempotent CSS and lifecycle | 20+ edits/reset/switch/save cycles; stable style/selector count, unique keys, byte-identical canonical generation, removed old CSS, computed values correct, no new !important, no orphan observers or listeners. |
| A13 | Publish, frontend and backend if relevant | Publish validated revision, show pending/error/success accurately, verify apex release + config version, screenshot matches editor after publish; public request no draft. |
| A14 | Rollback | Republish immutable prior revision or guarded revert of generated files, no changes to financial data; verify apex again. |
| A15 | Preserve bank/book/portal operations | Existing regression tests plus real component behavior under controlled APIs; no actual production transactions. Menu/SPA/dock stable. |
| A16 | PDF / assets | Shared renderer with actual settings, A4/kop/margins/table/signature, vector text where supported, no broken images, resi intact. |
| A17 | Network failures/retry, session loss, back/forward | Visible retry status; no stale scope, no silent blank; controls accessible; session loss aborts editor and restores base without exposing private data. |
| A18 | Performance/accessibility | Record cold/warm timings, requests and style input-to-paint; keyboard navigation, focus not obscured, contrast, labels, reduced motion, phone controls. Compare before/after. |

Use Playwright screenshots/traces and network logs with private data redacted, deterministic font/browser/viewport, freeze time and animations, mask only genuinely changing data values (not layout), compare computed styles/geometry. Don't regenerate baseline to hide regressions. Use current module tests .github/scripts/test-website-api.mjs and test-website-browser.mjs as unit/isolated tests; extend with actual integration harness. CI must run affected browser/API/finance guard tests; canceled/skipped/unrun require explanation and rerun, not success. Report commit SHA, workflow results, expected version, actual live marker, evidence, outstanding blockers.

## Two publication modes — decision needed before implementing

Current mode: CMS POST publish changes D1 published_json immediately; frontend pulls published config. No GitHub build required; desirable for ordinary content/style edits when schema renderer supports. Retain if user chooses. Proposed GitHub-backed publish mode (requested possibility, not installed): Superadmin explicitly chooses publish; backend accepts only authorized normalized versioned design data and revision/idempotency key; creates immutable release candidate (not active), queued job. GitHub App restricted to repository and least privilege (Contents, Actions or Pull requests as needed; no broad admin), private key/secrets server-only, installation token short-lived. Validate repository, ref, path allowlist; never accept arbitrary path/script from browser. Use server-side authorization, rate limits, CSRF, audit actor/job/hash. Never store production user data/secrets in generated files; repo is potentially public.

Proposed pipeline:
1. Validate schema, lock expected draft revision + canonical content hash, create job ID. Save draft independently.
2. Compile deterministic allowlisted generated artifact/config/CSS from immutable snapshot. Write file replacement atomically (no append), delete obsolete generated rules/assets with reference checks, no raw JS/HTML/CSS injection. If using generated CSS, single owner per rule; source templates retain functionality. Build twice and compare digest.
3. Use GitHub App API commit with expected parent/ref, dedicated branch or guarded PR. Serialize publish per site. No force push, no overwrite parallel edits. Only generated allowlisted presentation paths; do not edit transaction code or worker on routine design publication. CI tests actual source and candidate; do not deploy on failure. If workflow uses GITHUB_TOKEN for commit, GitHub Pages build will not automatically trigger; explicitly choose supported deploy-pages workflow or GitHub App commit + verified trigger. workflow_dispatch/repository_dispatch are documented exceptions; configure correct default branch and permissions. Do not create a second website URL.
4. Deployment target is existing apex domain. Keep existing worker bindings/secrets/database. Inspect actual Pages source/config before choosing mechanism. Avoid worker release for design-only assets. If D1 and GitHub both involved, choose ONE canonical snapshot/authority; do not mark D1 active before artifact verified. Use pointer/CAS to activate release after successful deploy or design explicit compatible two-phase rollout; no promise of atomic cross-system transaction. Failure retains old active release; handle partial deploy by guarded rollback. Prevent stale/incompatible shell asset release versions. 
5. Status flow draft -> validated -> queued -> building -> testing -> deploying -> verifying -> published, or failed/rolled back. Show real status, job/run/commit/ref, error/retry. Verify actual HTTP content version + canonical hash at apex; if app/API required check expected config, health and actual logged-in UI. No claim published just because commit merged. GitHub Pages deploy event proof separate from Worker deploy.
6. Rollback restores prior immutable presentation snapshot and matching artifact; test old/new schema compatibility. Do not revert transaction history or database rows. Keep audit and release history. 
7. Verify free-tier/quota/licensing before deploying, pin dependencies, check supply chain, no new paid services without approval.

Potential simplified architecture: D1 authoritative design, deterministic artifact and GitHub release mirror for design changes; choose explicitly whether GitHub publish is required on every change or only structure/assets. If every publish must GitHub build, coordinate state activation and frontend cache/release ID. Never maintain two competing sources of truth. Current user asked whether possible, not final selection. Document decision before code.

## Incident response

If reported no change, compare actual frontend script URL/release marker, main SHA, PR merged state, deployment result, network response, browser console, runtime errors, session/role, site null, selected route. Reproduce before change; use smallest source correction. If critical transaction/data/UI regression, stop deployment and restore known good presentation revision/guarded source revert; verify production read-only. No blanket cache-clearing blame, no mock-up as substitute. Don't repeat the same speculative fix; collect concrete evidence. 

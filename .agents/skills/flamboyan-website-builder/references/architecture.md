# Arsitektur dan evaluasi mesin builder

Status: standar desain dan keputusan sementara, bukan implementasi. Perbarui setelah uji kompatibilitas nyata.

## 1. Sasaran

Builder adalah alat authoring aplikasi yang telah ada, bukan pengganti aplikasi atau CMS artikel saja. Satu workspace: toolbar (portal, page, role yang sah, viewport, zoom, history, status, publish), navigator tree dan block library, canvas, inspector kontekstual. Desktop full width, panels dapat ditutup/resize; tablet/HP dapat disunting dengan panel yang tidak menutupi tindakan; keyboard focus, label, contrast, min target size, screen reader, reduced motion. Preview mode tidak menunjukkan outline atau kontrol editor. Komponen dinamis memakai renderer produksi yang sama.

## 2. Pelajaran framework

| Sistem | Kekuatan | Risiko/kondisi F4 |
|---|---|---|
| GrapesJS Core | BSD-3-Clause, model/view, component tree, traits, blocks, CSS composer, pages, devices, storage JSON, undo, assets | Model/view & script kanvas sendiri, tidak mempertahankan event handler arbitrary DOM yang diimpor. Core dapat digunakan sendiri, Studio SDK komersial terpisah. Jangan export seluruh portal. |
| Puck | Registry, field schema, render, external data, permissions, viewports | React; bukan drop-in untuk native vanilla JS F4. Migrasi React tidak disetujui. |
| Builder.io | Registered application components, preview protocol, dynamic renderer | SDK/service, ketergantungan/biaya harus diverifikasi; bukan import HTML seluruh aplikasi. |
| Elementor/WordPress | Site/template/block editor, inspector, global styles theme.json | WordPress runtime bukan stack F4; gunakan konsep. |
| Webflow | class, variables, breakpoint cascade, layers | Desain sistem dan struktur, bukan jalur deploy aplikasi F4. |
| Wix Studio/Framer | UX visual, responsive controls, data binding, history | Referensi interaksi; layanan pihak ketiga bukan pilihan otomatis. |
| Native adapter | Shared existing DOM/render/lifecycle, tidak perlu mengganti SPA | Perlu registry, schema, editor state, style engine, selection, history & robust integration. Risiko membuat semuanya dari nol bila tidak disiplin. |

Riset GrapesJS: editor.getProjectData/loadProjectData untuk model, bukan getHtml/getCss sebagai penyimpanan utama. Component model menentukan struktur; view untuk kanvas; scripts berjalan dalam dokumen canvas. Traits map property, draggable/droppable/removable/stylable untuk permission; CSS composer setRule/remove; Pages & Devices API; Layers, asset manager, undo manager. Daftar API resmi di sources.md. Jangan menggunakan Studio SDK berbayar tanpa verifikasi harga/lisensi. Pin versi, cek lisensi plugin/transitive dependencies, simpan license notice, lakukan security scan, tidak pakai CDN latest. Tidak ada klaim kompatibilitas sampai diuji.

## 3. Rekomendasi arsitektur (harus diuji, belum diputus final)

Utamakan adapter ke source/renderer asli dengan schema model yang jelas. Evaluasi GrapesJS Core sebagai editor model untuk bagian yang dapat dibangun bebas (laman konten baru) atau komponen terdaftar yang tidak mengandung logic operasional; jangan mengimpor seluruh DOM native. Jika perlu kanvas responsive terisolasi, dokumentasikan bahwa ini bukan iframe SPA dan minta persetujuan atas perubahan kontrak no-iframe; jangan diam-diam menggunakan iframe duplikat portal. Alternatif: workspace dalam dokumen utama dengan layout surface dan container queries pada komponen yang refactor responsif; media queries viewport tidak berubah hanya karena elemen diperkecil. Full fidelity viewport harus dibuktikan, bukan diklaim. Gunakan existing renderer/native component lifecycle tanpa cloning, tanpa rewrite markup, tanpa evaluasi arbitrary JS. Jangan menggunakan snapshot HTML sebagai sumber data atau screenshot sebagai kanvas.

Uji vertikal pada source asli: beranda signed-in (kas saldo, pemasukan/pengeluaran, tabel transaksi); form bank setoran (field dan validation yang nyata); sidebar/dock; halaman tambahan CMS. Bandingkan native node identity, focus, listener, API request count dan screenshot sebelum/sesudah. Uji komponen graph real; cek kemampuan reorder tanpa remount, role boundaries, performance, rollback. Baru pilih mesin yang memenuhi semua gate. Tidak mengubah live code pada tahap riset.

## 4. Model tunggal

Usulan schema versioned: schemaVersion, site identity, global tokens, portal definitions {id, routes, permitted roles, theme, pages}, page tree {id, componentIds, layout}, instances {id, type, props, stylesByBreakpoint, bindings, allowedSlots}, navigation definitions, assets references, report presentation. Data transaction tidak disimpan di model desain. Existing site JSON mempunyai design/menus/homeOrder/components/report/options/nav. Migrasi kompatibel, buat adapter dari bentuk lama, tidak kehilangan config yang sudah terbit. Jangan menyimpan framework-specific JSON dan config aplikasi sebagai dua master yang saling menimpa. Jika GrapesJS dipilih, project model jadi canonical untuk subset yang diotorisasi, transform adapter deterministic ke contract aplikasi. Stable IDs tidak berasal dari index array, label, selector CSS rapuh, atau data warga. Schema version ditetapkan hanya setelah inventory.

Registry per type mencakup stable key, owner file, default props/style, schema inspector, native render/update/mount/dispose, slots & constraints, data source/permissions, action policy, breakpoint behaviors, reset, migration, tests. Backend harus memvalidasi schema yang sama/hasil generate; jangan copy daftar field di 4 file yang divergen. Binding adalah ID projection/read adapter yang telah disetujui, bukan URL/API/SQL yang bisa diketik sembarang. Cache key memuat portal/role/data scope; tidak berbagi private cache lintas akun.

Contoh inspector:
- Section: flex/grid, columns/order/gap/width/height/minmax, alignment, padding/margin, background/border/radius, visibility.
- Text: content atau binding, typography, color, line-height, wrapping/alignment.
- Image/banner: asset chooser, alt, aspect, object fit/position, link, overlay, breakpoint.
- Button: label, SVG icon, permitted action/route, normal/hover/focus/active/disabled, size/gap.
- Card saldo: safe labels, typography, gradient, icon, layout, visibility; saldo dari adapter existing, action asli dilindungi.
- Table: allowed column config, order, width, alignment, header/body styles, pagination/filter behavior; mandatory columns/total calculations tetap protected.
- Form: label, help, spacing, grid, field sizing, allowed style; validation, names, required, submit, auth, calculations locked.
- Chart: existing type-supported options, palette, label/legend, size; data, calculations tetap.
- Navbar/sidebar/dock: role-visible registry, grouping, label/icon/theme, layout constraints. Jangan hilangkan tombol wajib atau ubah target.
- PDF: shared print renderer settings (kop, margins, font, signature, tables), separate from visual page CSS. Assets: native media integration, R2/reference id, SVG sanitize, allowed MIME & size, alt, revoke URL, no credentials.
- Project: data/finance module linked, not manual duplicate, existing project-card-renderer/source, preserve dynamic progress. 

## 5. State, lifecycle, performance

Central store with draft revision, published base, selection, current page/portal, breakpoint, zoom, dirty, undo/redo command history, pending writes, publish job. One action patch updates model and exact affected component; coalesce slider events into undo action; drag uses model transaction and constraints. Persist draft via debounce or explicit save; server conflict returns 409, never overwrite newer revisions. History for editor actions vs release revisions separated. Reset removes override and reveals inherited default, not a hardcoded approximation.

Renderer loads current route once, uses existing SPA lifecycle. Changes to theme do not trigger route/data fetch, destroy/reinit controls or regenerate all markup. Stable node references where possible. Data fetch in existing adapter, no repeat on style updates; abort stale read, request sequence guard, write protection. Observer observes only meaningful boundaries; no self-induced mutation loop, disconnect listeners on disposal. Prevent late messages and stale loads overriding current draft. Use RAF for style input, measure input-to-paint, request counts, reflows, listener/stylesheet counts over repeated navigation, compare p50/p95 before/after. Proposed goals (not measured): local style updates under ~100 ms on representative hardware, no document navigation or API request for style edits; portal switching no extra shell bootstrap and no redundant session check. Measure actual budgets then enforce.

Viewport must reflect actual CSS breakpoint; zoom is only optical. Match actual sidebar mode, document root class, device viewport, orientation, scroll and fonts. Resolve cascade in a documented order: defaults then global then portal then page then component, responsive override in declared scope, state selectors separate. Do not silently apply global when portal selected. Global explicit opt-in, preview shows when local override wins. Use actual existing breakpoints discovered in CSS, not guessed. CSS custom properties for values, not media query breakpoints. A generated stylesheet (if required) contains canonical one rule per selector/media/state and overwrites previous output, not append; reject unsupported values and selectors. Remove obsolete declarations/overrides, examine computed styles and specificity, do not hide conflicts using !important or a giant :is list. One owner per property and context. On reset, verify native default restored. CSS output deterministic across repeated save/publish; no additional style elements or orphan rules.

## 6. Security

Superadmin authorization verified on server for draft/edit/publish; server checks origin/CSRF as appropriate, role and revision. Public endpoints expose published projection only. Editor cannot submit transaction by click, form submit, keyboard, programmatic action, or direct request via preview adapter; enforce write policy at runtime adapter/server context; UI blocking alone insufficient. No fake role events exposing private data. Separate read-only role fixtures for CI; no actual financial writes. Validate text, URLs, SVG assets, paths, numeric values/enums, schema size, allowed bindings and event types. Never permit eval/arbitrary JS/CSS/HTML from design data. CSP & safe DOM rendering. If a future approved isolated canvas uses messages, strict origin/source/session nonce/version/type/sequence, no wildcard, no secrets, guard against same-origin iframe sandbox with scripts+same-origin (not a security boundary). No GitHub tokens in HTML or localStorage. See release procedure.

## 7. Roadmap gates

G0 inventory + evidence of problem; G1 native vertical slice + screenshot and end-to-end; G2 choose engine / refactor source and remove old duplicate mechanisms; G3 expand registry page by page after G1; G4 responsive, assets, layers, undo/redo, templates; G5 verified publish pipeline, immutable versions/rollback; G6 performance, security and production verification. No bulk implementation before G1/G2; no claim all components are editable until coverage is measured.

var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/unified_api.js
var J = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
var ok = /* @__PURE__ */ __name((payload, status = 200) => new Response(JSON.stringify({ ok: true, ...payload }), { status, headers: J }), "ok");
var err = /* @__PURE__ */ __name((message, status = 400) => new Response(JSON.stringify({ ok: false, error: message }), { status, headers: J }), "err");
var admin = /* @__PURE__ */ __name((who) => !who ? err("Silakan login.", 401) : !["admin", "superadmin"].includes(who.role) ? err("Khusus pengelola.", 403) : null, "admin");
var superadmin = /* @__PURE__ */ __name((who) => !who ? err("Silakan login.", 401) : who.role !== "superadmin" ? err("Khusus superadmin.", 403) : null, "superadmin");
var integer = /* @__PURE__ */ __name((v) => Number.isSafeInteger(v) && v >= 0, "integer");
var validDate = /* @__PURE__ */ __name((v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) && (/* @__PURE__ */ new Date(v + "T00:00:00Z")).toISOString().slice(0, 10) === v, "validDate");
var validMonth = /* @__PURE__ */ __name((s) => /^20\d{2}-(?:0[1-9]|1[0-2])$/.test(s || ""), "validMonth");
var paramLimit = /* @__PURE__ */ __name((u, max = 250) => { const raw = u.searchParams.get("limit"); const n = raw === null || raw.trim() === "" ? 100 : Number(raw); return Math.min(max, Math.max(1, Number.isSafeInteger(n) ? n : 100)); }, "paramLimit");
var list = /* @__PURE__ */ __name(async (db, sql, params = []) => {
  const q = db.prepare(sql).bind(...params);
  const r = await q.all();
  return r.results || [];
}, "list");
var one = /* @__PURE__ */ __name(async (db, sql, params = []) => db.prepare(sql).bind(...params).first(), "one");
var body = /* @__PURE__ */ __name(async (req) => {
  if (!/^application\/json\b/i.test(req.headers.get("content-type") || "")) throw Error("Harus menggunakan JSON.");
  if (Number(req.headers.get("content-length") || 0) > 2e4) throw Error("Permintaan terlalu besar.");
  const raw = await req.text();
  if (raw.length > 2e4) throw Error("Permintaan terlalu besar.");
  const p = JSON.parse(raw);
  if (!p || typeof p !== "object" || Array.isArray(p)) throw Error("Objek JSON diperlukan.");
  return p;
}, "body");
function guardedWrite(who, env) {
  const denial = admin(who);
  return denial || (env.BANK_WRITE_ENABLED === "true" ? null : err("Transaksi Bank Sampah belum diaktifkan pada staging.", 503));
}
__name(guardedWrite, "guardedWrite");
var urlSafe = /* @__PURE__ */ __name((url) => typeof url === "string" && /^https:\/\//i.test(url) ? url : null, "urlSafe");
var sha = /* @__PURE__ */ __name(async (str) => {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(h)].map((v) => v.toString(16).padStart(2, "0")).join("");
}, "sha");
var periodFilter = /* @__PURE__ */ __name((u) => {
  const s = u.searchParams.get("month");
  if (!s) return null;
  if (!validMonth(s)) throw Error("Bulan wajib YYYY-MM.");
  return s;
}, "periodFilter");
async function publicPortal(db) {
  const [agenda, banners, projects, inventory, meetings, documentation, orderSummary, contributionSummary, cashSummary] = await Promise.all([
    list(db, `SELECT id,title,starts_on,ends_on,event_time,location,description,image_ref,status FROM portal_agenda WHERE visibility='publik' ORDER BY starts_on DESC LIMIT 40`),
    list(db, `SELECT id,title,image_ref,target_url FROM portal_banners WHERE active=1 ORDER BY sort_order,id LIMIT 20`),
    list(db, `SELECT id,title,description,image_ref,target_url,project_kind,fund_source,fund_target_rp,linked_key,display_source,photo_source,display_fields,finance_source,sort_order FROM portal_project_cards WHERE active=1 ORDER BY sort_order,id LIMIT 60`),
    list(db, `SELECT id,name,description,quantity,unit,photo_ref,category FROM portal_inventory WHERE visibility='publik' ORDER BY rowid DESC LIMIT 250`),
    list(db, `SELECT id,title,meeting_on,summary,document_ref FROM portal_meeting_records WHERE visibility='publik' ORDER BY meeting_on DESC LIMIT 50`),
    list(db, `SELECT id,event_on,title,description,drive_url,category FROM portal_documentation WHERE visibility='publik' AND active=1 ORDER BY event_on DESC,sort_order LIMIT 100`),
    list(db, `SELECT project_id,COUNT(*) AS jumlah,COALESCE(SUM(amount_due_rp),0) AS tagihanRp,COALESCE(SUM(paid_rp),0) AS diterimaRp,COALESCE(SUM(CASE WHEN amount_due_rp>0 AND paid_rp>=amount_due_rp THEN 1 ELSE 0 END),0) AS lunas,COALESCE(SUM(CASE WHEN paid_rp>0 AND paid_rp<amount_due_rp THEN 1 ELSE 0 END),0) AS dp FROM portal_project_orders WHERE status='aktif' GROUP BY project_id`),
    list(db, `SELECT project_id,COUNT(*) AS jumlah,COALESCE(SUM(amount_rp),0) AS diterimaRp FROM portal_project_contributions WHERE status='aktif' GROUP BY project_id`),
    list(db, `SELECT category,COALESCE(SUM(debit_rp),0) AS masukRp,COALESCE(SUM(credit_rp),0) AS keluarRp FROM bookkeeping_cash_transactions_recognized WHERE status='aktif' AND category IS NOT NULL GROUP BY category`)
  ]);
  // Arisan & Jersey were the last public Sheets CSV datasets. Absent migration
  // tables yield empty arrays instead of making the rest of Portal unavailable.
  const [arisan,jerseyBapak,jerseyIbu,jerseyAnak]=await Promise.all([
    list(db,"SELECT period_on,host_name,status FROM (SELECT period_on,host_name,status FROM portal_arisan_schedule ORDER BY period_on DESC,id DESC LIMIT 500) ORDER BY period_on").catch(()=>[]),
    list(db,"SELECT sort_order,resident,sleeves,size,printed_name,back_name,back_number,payment_status,nominal_rp,method,package_type FROM portal_jersey_orders WHERE group_key='bapak' ORDER BY sort_order LIMIT 200").catch(()=>[]),
    list(db,"SELECT sort_order,resident,sleeves,size,printed_name,back_name,back_number,payment_status,nominal_rp,method,package_type FROM portal_jersey_orders WHERE group_key='ibu' ORDER BY sort_order LIMIT 200").catch(()=>[]),
    list(db,"SELECT sort_order,resident,sleeves,size,printed_name,back_name,back_number,payment_status,nominal_rp,method,package_type FROM portal_jersey_orders WHERE group_key='anak' ORDER BY sort_order LIMIT 200").catch(()=>[])
  ]);
  const ordersByProject=new Map(orderSummary.map(r=>[r.project_id,r]));
  const fundsByProject=new Map(contributionSummary.map(r=>[r.project_id,r]));
  const kasByCategory=new Map(cashSummary.map(r=>[String(r.category||"").trim().toLowerCase(),r]));
  const publicProjects=projects.map(p=>{
    const kind=String(p.project_kind||"informasi"),order=ordersByProject.get(p.id),funds=fundsByProject.get(p.id);
    const cash=kasByCategory.get(String(p.fund_source||"").trim().toLowerCase());
    return {...p,ringkasan:{
      jumlahPesanan:kind==="pesanan"?Number(order?.jumlah||0):0,
      lunas:kind==="pesanan"?Number(order?.lunas||0):0,
      dp:kind==="pesanan"?Number(order?.dp||0):0,
      totalTagihanRp:kind==="pesanan"?Number(order?.tagihanRp||0):0,
      danaMasukRp:p.finance_source==="none"?0:p.finance_source==="category"&&p.fund_source?Number(cash?.masukRp||0):kind==="pesanan"?Number(order?.diterimaRp||0):
        kind==="penggalangan"?Number(funds?.diterimaRp||0):
        kind==="kas"&&p.fund_source?Number(cash?.masukRp||0):0,
      danaKeluarRp:p.finance_source==="none"?0:(kind==="kas"||p.finance_source==="category")&&p.fund_source?Number(cash?.keluarRp||0):0,
      jumlahKontributor:kind==="penggalangan"?Number(funds?.jumlah||0):0
    }};
  });
  // Public album metadata only; keep the legacy documentation consumer contract.
  const [communityAlbums,bankAlbums]=await Promise.all([
    list(db,"SELECT g.id,g.title,g.description,substr(g.created_at,1,10) AS event_on,COALESCE(c.category,'') AS category FROM f4_gallery_albums g LEFT JOIN f4_gallery_categories c ON c.album_ref=g.id WHERE g.status='aktif' ORDER BY g.created_at DESC LIMIT 150").catch(()=>[]),
    list(db,"SELECT id,title,description,event_on,category FROM albums WHERE visibility='publik' AND status='aktif' ORDER BY event_on DESC,id LIMIT 500").catch(()=>[])
  ]);
  const galleryDocumentation=[...communityAlbums,...bankAlbums];
  const residentAgenda=await residentPublicAgenda(db);
  return ok({agenda:[...agenda,...residentAgenda].sort((a,b)=>String(b.starts_on).localeCompare(String(a.starts_on))),banners,projects:publicProjects,inventory,meetings,documentation,galleryDocumentation,arisan,jerseyBapak,jerseyIbu,jerseyAnak});
}
__name(publicPortal, "publicPortal");
// Login-only cash report: read only, from the authoritative active D1 cash journal.
// No superadmin reports are exposed; only date, cash category and amounts as in the
// signed-in Kas Lingkungan report.
// Cash uses the booked period; fines use the original assessed event period.
// Count distinct resident/household identities, never allocation rows.
// Journal dates, amounts, stages and links remain unchanged.
async function f4CashDisplayLabels(db,rows){
 const labels=new Map();
 const ids=new Set(rows.filter(x=>x.transaction_type==="batch_kas_lorong"||x.transaction_type==="batch_denda_gorol").map(x=>x.id));
 if(!ids.size)return labels;
 const months=["","Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
 const all=[...ids];
 for(let offset=0;offset<all.length;offset+=80){
  const chunk=all.slice(offset,offset+80);
  const result=await db.prepare(`SELECT b.cash_transaction_id,b.category,b.period_year,b.period_month,
    COUNT(DISTINCT CASE WHEN b.category='kas_lorong' THEN
      COALESCE('h:'||p.household_id,'h:'||kp.household_id,'p:'||p.payer_id)
      ELSE COALESCE('h:'||fp.household_id,'p:'||f.payer_id) END) AS residents,
    COUNT(*) AS items,
    GROUP_CONCAT(DISTINCT CASE WHEN b.category='denda_gorol' THEN substr(fine.event_on,1,7) END) AS fine_periods,
    SUM(CASE WHEN b.category='denda_gorol' AND (fine.id IS NULL OR fine.event_on IS NULL OR strftime('%Y-%m',fine.event_on) IS NULL) THEN 1 ELSE 0 END) AS unknown_periods,
    SUM(CASE WHEN (b.category='kas_lorong' AND COALESCE(p.household_id,kp.household_id,p.payer_id) IS NULL)
      OR (b.category='denda_gorol' AND COALESCE(fp.household_id,f.payer_id) IS NULL) THEN 1 ELSE 0 END) AS unknown
    FROM bookkeeping_kas_batches b JOIN bookkeeping_kas_batch_items i ON i.batch_id=b.id
    LEFT JOIN bookkeeping_payment_allocations a ON b.category='kas_lorong' AND a.id=i.source_id
    LEFT JOIN bookkeeping_payments p ON p.id=a.payment_id
    LEFT JOIN bookkeeping_payers kp ON kp.id=p.payer_id
    LEFT JOIN bookkeeping_cash_transactions f ON b.category='denda_gorol' AND f.id=i.source_id
    LEFT JOIN bookkeeping_payers fp ON fp.id=f.payer_id
    LEFT JOIN bookkeeping_fine_payments paid ON b.category='denda_gorol' AND paid.cash_transaction_id=i.source_id
    LEFT JOIN bookkeeping_fines fine ON fine.id=paid.fine_id
    WHERE b.cash_transaction_id IN (${chunk.map(()=>'?').join(',')})
    GROUP BY b.cash_transaction_id,b.category,b.period_year,b.period_month`).bind(...chunk).all();
  for(const b of result.results||[]){
   const title=b.category==="denda_gorol"?"Denda Gorol":"Kas";
   const month=months[Number(b.period_month)],year=Number(b.period_year);
   let period="";
   if(b.category==="denda_gorol"){
    const keys=[...new Set(String(b.fine_periods||"").split(",").filter(Boolean))].sort();
    if(keys.length&&Number(b.unknown_periods)===0&&keys.every(k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k))){
     const byYear=new Map();
     for(const key of keys){
      const [y,m]=key.split("-");
      if(!byYear.has(y))byYear.set(y,[]);
      byYear.get(y).push(months[Number(m)]);
     }
     period=[...byYear].map(([y,names])=>names.join(", ")+" "+y).join("; ");
    }
   }else if(month&&Number.isInteger(year))period=month+" "+year;
   const count=Number(b.residents);
   labels.set(b.cash_transaction_id,title+(period?" "+period:"")+(Number(b.unknown)===0&&count>0?" - "+count+" Warga":""));
  }
 }
 return labels;
}
function f4CashDisplayNote(row,labels){
 if(labels.has(row.id))return labels.get(row.id);
 // Never substitute a batch's payment month for an unverified fine period.
 if(row.transaction_type==="batch_denda_gorol")return "Denda Gorol";
 const note=String(row.note||row.category||"").trim();
 // Historical human-readable titles: normalize only recognized batch-style labels.
 const legacy=note.match(/^(Kas|Denda Gorol)\s+(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s+(20\d{2})\s*(?:[•–—-]\s*)+(?:(?:Setoran RT|Arisan|Susulan)\s*[•–—-]\s*)?(\d+)\s*(warga|orang|pembayaran|alokasi)\s*$/i);
 if(legacy){
  const [,kind,month,year,count,unit]=legacy;
  const title=(/^kas$/i.test(kind)?"Kas":"Denda Gorol")+" "+month+" "+year;
  // Without a matching batch, allocation/payment count cannot prove unique residents.
  return title+(/^(warga|orang)$/i.test(unit)?" - "+count+" Warga":"");
 }
 return note;
}
async function publicPortalCash(db){
  const found=await db.prepare(`SELECT id,occurred_on,transaction_type,category,debit_rp,credit_rp,note,payment_method
    FROM bookkeeping_cash_transactions_recognized WHERE status='aktif'
    ORDER BY occurred_on DESC,id DESC LIMIT 1001`).all();
  const source=found.results||[];
  if(source.length>1000)return err("Laporan Kas D1 melebihi batas; jangan tampilkan saldo parsial.",503);
  if(!source.length)return err("Riwayat Kas belum tersedia di database D1.",503);
  const labels=await f4CashDisplayLabels(db,source);
  const rows=source.map(x=>({
    idTransaksi:x.id,tanggal:x.occurred_on,jenis:Number(x.debit_rp)>0?"Debit":"Kredit",
    kategori:x.category||"",keterangan:f4CashDisplayNote(x,labels),
    debit:Number(x.debit_rp||0),kredit:Number(x.credit_rp||0),
    catatan:"",metode:x.payment_method||"",sumber:"Cloudflare D1"
  }));
  if(rows.some(x=>!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.tanggal)||!Number.isSafeInteger(x.debit)||!Number.isSafeInteger(x.kredit)||x.debit<0||x.kredit<0||
    (x.debit>0&&x.kredit>0)||(x.debit===0&&x.kredit===0)))
    return err("Jurnal Kas memerlukan pemeriksaan sebelum laporan publik diterbitkan.",409);
  return ok({data:{rows,jumlahTransaksi:rows.length,source:"cloudflare-d1"},readOnly:true});
}
__name(publicPortalCash,"publicPortalCash");
// Saldo kas penuh untuk akun login (tanpa batas 1000 baris laporan).
// Termasuk saldo awal serah terima sebagaimana dicatat pada buku kas aktif.
async function authenticatedPortalCashBalance(db){
  const row=await one(db,`SELECT COUNT(*) AS jumlahTransaksi,
      COALESCE(SUM(debit_rp),0) AS totalMasukRp,
      COALESCE(SUM(credit_rp),0) AS totalKeluarRp
    FROM bookkeeping_cash_transactions_recognized WHERE status='aktif'`);
  const totalMasukRp=Number(row?.totalMasukRp??0);
  const totalKeluarRp=Number(row?.totalKeluarRp??0);
  const saldoRp=totalMasukRp-totalKeluarRp;
  const jumlahTransaksi=Number(row?.jumlahTransaksi??0);
  if(![totalMasukRp,totalKeluarRp,saldoRp,jumlahTransaksi].every(Number.isSafeInteger)||
     totalMasukRp<0||totalKeluarRp<0||jumlahTransaksi<0)
    return err("Saldo Kas perlu diperiksa sebelum ditampilkan.",409);
  return ok({data:{saldoRp,totalMasukRp,totalKeluarRp,jumlahTransaksi,source:"cloudflare-d1"},readOnly:true});
}
__name(authenticatedPortalCashBalance,"authenticatedPortalCashBalance");
// Public read-only aggregate. Never return rows, notes, names or payment methods.
async function publicPortalCashSummary(db){
  const row=await one(db,`SELECT COUNT(*) AS jumlahTransaksi,
    COALESCE(SUM(debit_rp),0) AS totalMasukRp,
    COALESCE(SUM(credit_rp),0) AS totalKeluarRp
    FROM bookkeeping_cash_transactions_recognized WHERE status='aktif'`);
  const {jumlahTransaksi,totalMasukRp,totalKeluarRp}=row||{};
  const saldoRp=totalMasukRp-totalKeluarRp;
  if(![jumlahTransaksi,totalMasukRp,totalKeluarRp,saldoRp].every(Number.isSafeInteger)||jumlahTransaksi<=0||totalMasukRp<0||totalKeluarRp<0)return err("Ringkasan Kas belum tersedia.",503);
  return ok({data:{saldoRp,totalMasukRp,totalKeluarRp},readOnly:true});
}
__name(publicPortalCashSummary,"publicPortalCashSummary");
/* One publication program for both portals, not duplicate uploads.
   Use the original photo ID for shared D1 reactions and comments. */
function f4BankGalleryAlbumMatch(a,c){
 return "("+c+".category='bank_sampah' OR LOWER(COALESCE("+a+".title,'')) LIKE '%bank sampah%' OR LOWER(COALESCE("+a+".description,'')) LIKE '%bank sampah%' OR LOWER(COALESCE("+a+".title,'')) LIKE '%#banksampah%')";
}
function f4BankGalleryPhotoMatch(p,pc){
 return "("+pc+".category='bank_sampah' OR LOWER(COALESCE("+p+".caption,'')) LIKE '%bank sampah%' OR LOWER(COALESCE("+p+".caption,'')) LIKE '%bank_sampah%' OR LOWER(COALESCE("+p+".caption,'')) LIKE '%bank-sampah%' OR LOWER(COALESCE("+p+".caption,'')) LIKE '%#banksampah%')";
}
// Public milestones are independent of gallery, finance and weighing queries.
async function publicBankProgressRows(db){
  const rows=await list(db, `SELECT p.id,p.happened_on,p.title,p.stage,p.description,p.status,p.next_step,pm.photo_url AS photoUrl FROM progress_entries p LEFT JOIN bank_progress_photos pm ON pm.progress_id=p.id WHERE p.public_visible=1 ORDER BY p.happened_on DESC,p.id DESC LIMIT 70`);
  return rows.map(p=>({...p,photoUrl:urlSafe(p.photoUrl)}));
}
async function publicBank(db) {
  await f4GallerySchema(db);
  const [catalog, albums, progress, inventory, overview, monthlyWeights, monthlyDeposits, depositPeriods, itemWeights] = await Promise.all([
    list(db, `SELECT i.id,i.name,CASE WHEN LOWER(i.name) LIKE '%duplex%' OR LOWER(i.name) LIKE '%duplek%' THEN 'Kertas' ELSE i.category END AS category,i.unit, p.citizen_rate_rp_per_kg AS priceRpPerKg,p.effective_from AS effectiveFrom FROM waste_items i LEFT JOIN waste_prices p ON p.id=(SELECT p2.id FROM waste_prices p2 WHERE p2.waste_item_id=i.id AND p2.effective_from<=date('now','+7 hours') ORDER BY p2.effective_from DESC,p2.id DESC LIMIT 1) WHERE i.active=1 ORDER BY i.category,i.name`),
    list(db, `SELECT a.id,a.title,a.category,a.event_on,a.description,
      CASE WHEN a.id LIKE 'album:api:%' OR a.id LIKE 'album:bank:%'
       OR LOWER(a.category) LIKE 'bank sampah:%' OR LOWER(a.category) LIKE 'bank_sampah:%'
       OR (LOWER(TRIM(a.title))='gorol membersihkan drop point' AND LOWER(TRIM(a.category))='kerja bakti')
       THEN 'bank-sampah' ELSE 'portal-utama' END AS portal_scope,
      COUNT(m.id) AS mediaCount,
      (SELECT cm.external_url FROM album_media cm WHERE cm.album_id=a.id AND cm.media_type='foto'
       AND cm.status='aktif' AND cm.external_url IS NOT NULL ORDER BY cm.sort_order,cm.id LIMIT 1) AS coverUrl
      FROM albums a LEFT JOIN album_media m ON m.album_id=a.id AND m.status='aktif'
      WHERE a.visibility='publik' AND a.status='aktif'
      GROUP BY a.id ORDER BY a.event_on DESC,a.id DESC LIMIT 80`),
    publicBankProgressRows(db),
    list(db, `SELECT i.id,i.name,i.quantity,i.unit,i.condition,im.external_url AS photoUrl
    FROM inventory i LEFT JOIN inventory_external_media im ON im.inventory_id=i.id
    WHERE i.active=1 AND i.category='bank_sampah' ORDER BY i.name LIMIT 150`),
    one(db, `SELECT (SELECT COUNT(*) FROM waste_deposits WHERE status='terkonfirmasi') AS confirmedDeposits,(SELECT COUNT(*) FROM waste_deposits WHERE status IN ('estimasi','terkonfirmasi')) AS recordedDeposits,(SELECT COALESCE(SUM(total_grams),0)/1000.0 FROM waste_deposits WHERE status IN ('estimasi','terkonfirmasi')) AS recordedWeightKg,(SELECT COUNT(*) FROM members WHERE status='aktif') AS activeMembers,(SELECT COALESCE(SUM(sl.grams),0)/1000.0 FROM waste_sale_lines sl JOIN waste_sales sa ON sa.id=sl.sale_id JOIN waste_batches b ON b.id=sa.batch_id WHERE sa.status='terkonfirmasi' AND b.status='disahkan') AS confirmedWeightKg,
    (SELECT COALESCE(SUM(total_grams),0)/1000.0 FROM waste_deposits WHERE status='terkonfirmasi') AS weighedConfirmedKg,(SELECT COALESCE(SUM(sl.grams),0)/1000.0 FROM waste_sale_lines sl JOIN waste_sales sa ON sa.id=sl.sale_id WHERE sa.status='terkonfirmasi') AS confirmedSalesWeightKg,(SELECT COUNT(*) FROM waste_items WHERE active=1) AS activeItems,(SELECT COUNT(*) FROM albums WHERE visibility='publik' AND status='aktif') AS albumCount`),
    list(db, `SELECT substr(s.sold_on,1,7) AS month,COALESCE(SUM(l.grams),0)/1000.0 AS beratKg
      FROM waste_sale_lines l JOIN waste_sales s ON s.id=l.sale_id
      JOIN waste_batches b ON b.id=s.batch_id AND b.status='disahkan'
      WHERE s.status='terkonfirmasi'
      GROUP BY substr(s.sold_on,1,7) ORDER BY month DESC LIMIT 12`),
    // Aggregate weights by deposit date (estimated + confirmed; exclude cancelled).
    list(db, `SELECT substr(deposited_on,1,7) AS month,COALESCE(SUM(total_grams),0)/1000.0 AS beratKg
      FROM waste_deposits WHERE status IN ('estimasi','terkonfirmasi')
      GROUP BY substr(deposited_on,1,7) ORDER BY month DESC LIMIT 12`),
    // Public-only aggregate by weighing date: exclude cancelled deposits and personal identifiers.
    list(db, `SELECT substr(deposited_on,1,10) AS tanggal,
      COALESCE(SUM(total_grams),0)/1000.0 AS beratKg
      FROM waste_deposits
      WHERE status IN ('estimasi','terkonfirmasi') AND deposited_on IS NOT NULL
      GROUP BY substr(deposited_on,1,10) ORDER BY tanggal DESC LIMIT 18`),
    // Public waste composition must reflect deposited weights, never sale weights or prices.
    list(db, `SELECT i.id,i.name,
      CASE WHEN LOWER(i.name) LIKE '%duplex%' OR LOWER(i.name) LIKE '%duplek%'
       THEN 'Kertas' ELSE i.category END AS category,
      COALESCE(SUM(l.grams),0)/1000.0 AS beratKg
      FROM waste_deposit_lines l
      JOIN waste_deposits d ON d.id=l.deposit_id
      JOIN waste_items i ON i.id=l.waste_item_id
      WHERE d.status IN ('estimasi','terkonfirmasi')
      GROUP BY i.id,i.name,i.category
      HAVING SUM(l.grams)>0
      ORDER BY beratKg DESC,i.name COLLATE NOCASE`)
  ]);
  const albumTagged=f4BankGalleryAlbumMatch('g','c');
  const photoTagged=f4BankGalleryPhotoMatch('p','pc');
  const coverTagged=f4BankGalleryPhotoMatch('p2','pc2');
  const taggedGalleryAlbums=await list(db,`SELECT g.id,g.title,'Bank Sampah' AS category,
   substr(g.created_at,1,10) AS event_on,g.description,
   'bank-sampah' AS portal_scope,COUNT(DISTINCT CASE WHEN ${albumTagged} OR ${photoTagged} THEN p.id END) AS mediaCount,
   (SELECT p2.drive_file_id FROM f4_gallery_photos p2
    LEFT JOIN f4_gallery_photo_categories pc2 ON pc2.photo_ref=p2.id
    WHERE p2.album_ref=g.id AND p2.status IN ('baru','ditinjau')
     AND (${albumTagged} OR ${coverTagged})
    ORDER BY p2.created_at,p2.id LIMIT 1) AS coverDriveId
   FROM f4_gallery_albums g
   LEFT JOIN f4_gallery_categories c ON c.album_ref=g.id
   LEFT JOIN f4_gallery_photos p ON p.album_ref=g.id AND p.status IN ('baru','ditinjau')
   LEFT JOIN f4_gallery_photo_categories pc ON pc.photo_ref=p.id
   WHERE g.status='aktif' AND (${albumTagged} OR EXISTS(
     SELECT 1 FROM f4_gallery_photos pf
     LEFT JOIN f4_gallery_photo_categories pcf ON pcf.photo_ref=pf.id
     WHERE pf.album_ref=g.id AND pf.status IN ('baru','ditinjau')
     AND ${f4BankGalleryPhotoMatch('pf','pcf')}
   ))
   GROUP BY g.id ORDER BY g.created_at DESC LIMIT 80`);
  return ok({ catalog, albums:[...taggedGalleryAlbums.map(a=>({...a,coverUrl:a.coverDriveId?f4GalleryImageUrl(a.coverDriveId):null})),...albums.map(a=>({...a,coverUrl:urlSafe(a.coverUrl)}))], progress, monthlyWeights: monthlyWeights.slice().reverse(), monthlyDeposits:monthlyDeposits.slice().reverse(), depositPeriods:depositPeriods.slice().reverse(), itemWeights, inventory: inventory.map((x) => ({
    ...x,
    photoUrl: urlSafe(x.photoUrl)
  })), overview });
}
__name(publicBank, "publicBank");
// Ringkasan rupiah khusus akun login: hitung dari SELURUH jurnal sah,
// bukan data riwayat yang dibatasi pagination atau estimasi timbang.
async function authenticatedBankFinanceSummary(db) {
  const [sales,savings,cash,pending] = await Promise.all([
    one(db,`SELECT COALESCE(SUM(s.amount_received_rp),0) AS total
      FROM waste_sales s
      JOIN waste_batches b ON b.id=s.batch_id AND b.status='disahkan'
      WHERE s.status='terkonfirmasi'`),
    one(db,`SELECT COALESCE(SUM(CASE WHEN kind IN ('kredit','koreksi_kredit')
      THEN amount_rp ELSE -amount_rp END),0) AS total FROM waste_savings_ledger`),
    list(db,`SELECT fund_position,
      COALESCE(SUM(cash_in_rp-cash_out_rp),0) AS total
      FROM waste_cash_ledger
      WHERE status='aktif' AND fund_position IN ('operasional','lingkungan','kas_lorong','cadangan')
      GROUP BY fund_position`),bankPendingValuation(db)
  ]);
  const totalPenjualanRp=Number(sales?.total ?? 0);
  const saldoSiapCairRp=Number(savings?.total ?? 0);
  const saldoMenungguPenjualanRp=[...pending.byMember.values()].reduce((n,x)=>n+x,0);
  const totalTabunganWargaRp=saldoSiapCairRp+saldoMenungguPenjualanRp;
  const kasBankSampahRp=cash.reduce((total,row)=>total+Number(row.total),0);
  if(![totalPenjualanRp,totalTabunganWargaRp,kasBankSampahRp].every(Number.isSafeInteger) ||
      totalPenjualanRp<0 || totalTabunganWargaRp<0)
    return err('Saldo Bank Sampah perlu diperiksa sebelum ditampilkan.',409);
  return ok({
    totalPenjualanRp,totalTabunganWargaRp,kasBankSampahRp,saldoSiapCairRp,saldoMenungguPenjualanRp,
    source:'cloudflare-d1',readOnly:true,
    detail:'Penjualan sah, saldo bersih tabungan warga, dan saldo kas seluruh pos Bank Sampah di luar tabungan warga.'
  });
}
__name(authenticatedBankFinanceSummary, "authenticatedBankFinanceSummary");
async function publicBankReport(db, url) {
  const month=periodFilter(url);
  // One row per confirmed batch. Avoid multiplying totals by joining deposit lines
  // to sale lines. Financial aggregates require an authenticated session.
  const [sales,expenses,valuation]=await Promise.all([
    list(db,`SELECT substr(s.sold_on,1,7) AS periode,COUNT(*) AS batch,
      COALESCE(SUM(a.received_rp),0) AS hasilPenjualan,
      COALESCE(SUM(a.citizen_rights_rp+COALESCE((SELECT SUM(c.cash_out_rp) FROM waste_cash_ledger c WHERE c.source_transaction_id=s.id AND c.status='aktif' AND c.id LIKE 'bank-loss:%'),0)),0) AS hakWarga,
      COALESCE(SUM(COALESCE((SELECT SUM(c.cash_out_rp) FROM waste_cash_ledger c WHERE c.source_transaction_id=s.id AND c.status='aktif' AND c.id LIKE 'bank-loss:%'),0)),0) AS bankLossRp,
      COALESCE(SUM(a.reserve_rp),0) AS cadangan,
      COALESCE(SUM(a.neighborhood_rp),0) AS kasLorong,
      COALESCE(SUM(a.operation_rp),0) AS operasional,
      COALESCE(SUM((SELECT COALESCE(SUM(l.grams),0)/1000.0
        FROM waste_sale_lines l WHERE l.sale_id=s.id)),0) AS beratKg
      FROM waste_allocations a
      JOIN waste_batches b ON b.id=a.batch_id AND b.status='disahkan'
      JOIN waste_sales s ON s.batch_id=a.batch_id AND s.status='terkonfirmasi'
      GROUP BY substr(s.sold_on,1,7) ORDER BY periode`),
    list(db,`SELECT substr(incurred_on,1,7) AS periode,COALESCE(SUM(amount_rp),0) AS pengeluaran
      FROM waste_expenses WHERE status='lunas'
      GROUP BY substr(incurred_on,1,7) ORDER BY periode`),
    bankPendingValuation(db)
  ]);
  const byMonth=new Map();
  const ensure=m=>{
    if(!byMonth.has(m))byMonth.set(m,{periode:m,batch:0,beratKg:0,hasilPenjualan:0,hakWarga:0,bankLossRp:0,
      cadangan:0,kasLorong:0,operasional:0,pengeluaran:0,pendingCount:0,pendingEstimateRp:0,pendingWeightKg:0});
    return byMonth.get(m);
  };
  for(const r of sales){
    const row=ensure(r.periode);
    for(const k of ['batch','beratKg','hasilPenjualan','hakWarga','bankLossRp','cadangan','kasLorong','operasional'])
      row[k]=Number(r[k]||0);
    if(!Number.isSafeInteger(row.hasilPenjualan)||row.hasilPenjualan<0||
      row.hakWarga+row.cadangan+row.kasLorong+row.operasional!==row.hasilPenjualan+row.bankLossRp)
      return err('Alokasi hasil penjualan memerlukan rekonsiliasi sebelum ditampilkan.',409);
  }
  for(const r of expenses)ensure(r.periode).pengeluaran=Number(r.pengeluaran||0);
  const seenPending=new Set();
  for(const line of valuation.byLine.values()){
    const row=ensure(line.deposited_on.slice(0,7));
    if(!seenPending.has(line.depositId)){seenPending.add(line.depositId);row.pendingCount++}
    row.pendingEstimateRp+=line.held;
    row.pendingWeightKg+=Number(line.grams)/1000;
  }
  const periodeTersedia=[...byMonth.keys()].sort().reverse();
  const bulanan=periodeTersedia.filter(m=>!month||m===month).map(m=>byMonth.get(m));
  const summary={batch:0,beratKg:0,hasilPenjualan:0,hakWarga:0,bankLossRp:0,cadangan:0,kasLorong:0,operasional:0,pengeluaran:0,pendingCount:0,pendingEstimateRp:0,pendingWeightKg:0};
  for(const row of bulanan)for(const key of Object.keys(summary))summary[key]+=row[key];
  // Grafik 7/30 hari: hanya agregat publik, tanpa anggota/ID transaksi.
  // Periode harian mengikuti tanggal WIB agar batas hari sama dengan tampilan warga.
  const dailySales=await list(db,`SELECT s.sold_on AS tanggal,
      COALESCE(SUM(a.received_rp),0) AS hasilPenjualan,
      COALESCE(SUM((SELECT COALESCE(SUM(l.grams),0)/1000.0
        FROM waste_sale_lines l WHERE l.sale_id=s.id)),0) AS beratKg
      FROM waste_allocations a
      JOIN waste_batches b ON b.id=a.batch_id AND b.status='disahkan'
      JOIN waste_sales s ON s.batch_id=a.batch_id AND s.status='terkonfirmasi'
      WHERE s.sold_on BETWEEN date('now','+7 hours','-29 days') AND date('now','+7 hours')
      GROUP BY s.sold_on ORDER BY s.sold_on`);
  const dailyMap=new Map();
  const dailyRow=date=>{
    if(!dailyMap.has(date))dailyMap.set(date,{tanggal:date,beratKg:0,hasilPenjualan:0,pendingWeightKg:0,pendingEstimateRp:0});
    return dailyMap.get(date);
  };
  for(const entry of dailySales){
    const row=dailyRow(String(entry.tanggal||''));
    row.beratKg=Number(entry.beratKg||0);
    row.hasilPenjualan=Number(entry.hasilPenjualan||0);
  }
  const now=new Date(Date.now()+7*3600000),recent=new Date(now.getTime()-29*86400000).toISOString().slice(0,10);
  for(const line of valuation.byLine.values()){
    if(line.deposited_on<recent||line.deposited_on>now.toISOString().slice(0,10))continue;
    const row=dailyRow(line.deposited_on);
    row.pendingWeightKg+=Number(line.grams)/1000;
    row.pendingEstimateRp+=line.held;
  }
  const harian=[...dailyMap.values()].sort((a,b)=>a.tanggal.localeCompare(b.tanggal));
  if(harian.some(row=>!Number.isSafeInteger(row.hasilPenjualan)||!Number.isSafeInteger(row.pendingEstimateRp)||
    row.hasilPenjualan<0||row.pendingEstimateRp<0||!Number.isFinite(row.beratKg)||!Number.isFinite(row.pendingWeightKg)))
    return err('Rekap harian belum dapat diperiksa.',409);
  return ok({period:month||'semua',ringkasan:summary,bulanan,harian,periodeTersedia,
    readOnly:true,source:'cloudflare-d1',
    notice:'Tabungan warga berdasarkan daftar tarif. Hasil jual dan stok menunggu pencairan disajikan terpisah.'});
}
__name(publicBankReport, "publicBankReport");
async function publicAlbum(db, id) {
  if(String(id).startsWith('galbum:')){
   await f4GallerySchema(db);
   const album=await one(db,`SELECT g.id,g.title,g.description,substr(g.created_at,1,10) AS event_on,
     'Bank Sampah' AS category,COALESCE(c.category,'') AS galleryCategory
     FROM f4_gallery_albums g LEFT JOIN f4_gallery_categories c ON c.album_ref=g.id
     WHERE g.id=? AND g.status='aktif'`,[id]);
   if(!album)return err("Album tidak ditemukan.",404);
   const allBank=f4BankGalleryAlbumMatch('g','c'),photoBank=f4BankGalleryPhotoMatch('p','pc');
   const media=await list(db,`SELECT p.id,'foto' AS media_type,p.caption,p.drive_file_id,p.created_at
     FROM f4_gallery_photos p
     JOIN f4_gallery_albums g ON g.id=p.album_ref
     LEFT JOIN f4_gallery_categories c ON c.album_ref=g.id
     LEFT JOIN f4_gallery_photo_categories pc ON pc.photo_ref=p.id
     WHERE p.album_ref=? AND g.status='aktif' AND p.status IN ('baru','ditinjau')
     AND (${allBank} OR ${photoBank})
     ORDER BY p.created_at,p.id LIMIT 400`,[id]);
   if(!media.length)return err("Tidak ada foto Bank Sampah pada album ini.",404);
   return ok({album,media:media.map((m,i)=>({id:m.id,media_type:m.media_type,caption:m.caption,
     external_url:f4GalleryImageUrl(m.drive_file_id),sort_order:i,hasStoredMedia:0,mediaUrl:null}))});
  }
  const album = await one(db, `SELECT id,title,category,event_on,description FROM albums WHERE id=? AND visibility='publik' AND status='aktif'`, [id]);
  if (!album) return err("Album tidak ditemukan.", 404);
  const media = await list(db, `SELECT id,media_type,caption,external_url,sort_order,CASE WHEN storage_key IS NULL THEN 0 ELSE 1 END AS hasStoredMedia FROM album_media WHERE album_id=? AND status='aktif' ORDER BY sort_order,id`, [id]);
  return ok({ album, media: media.map((m) => ({ ...m, external_url: urlSafe(m.external_url), mediaUrl: m.hasStoredMedia ? "/api/v2/public/bank/media/" + encodeURIComponent(m.id) : null })) });
}
__name(publicAlbum, "publicAlbum");
async function publicAlbumMedia(env, id) {
  if (!env.PHOTOS) return err("Penyimpanan media tidak tersedia.", 503);
  const media = await one(env.DB, `SELECT m.storage_key FROM album_media m JOIN albums a ON a.id=m.album_id WHERE m.id=? AND m.status='aktif' AND a.visibility='publik' AND a.status='aktif'`, [id]);
  if (!media?.storage_key) return err("Media tidak tersedia.", 404);
  const obj = await env.PHOTOS.get(media.storage_key);
  if (!obj) return err("Media tidak ditemukan di penyimpanan.", 404);
  const type = obj.httpMetadata?.contentType || "";
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return err("Jenis media belum didukung.", 415);
  return new Response(obj.body, { headers: { "content-type": type, "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
}
__name(publicAlbumMedia, "publicAlbumMedia");
async function adminBank(db, url) {
  const kind = url.pathname.split("/").pop(), limit = paramLimit(url, 300);
  const tables = {
    catalog: `SELECT i.id,i.name,CASE WHEN LOWER(i.name) LIKE '%duplex%' OR LOWER(i.name) LIKE '%duplek%' THEN 'Kertas' ELSE i.category END AS category,i.unit,i.active,p.citizen_rate_rp_per_kg AS priceRpPerKg,p.effective_from AS effectiveFrom, CAST(ref.setting_value AS INTEGER) AS reference_price_rp, (SELECT p3.effective_from FROM waste_prices p3 WHERE p3.waste_item_id=i.id AND p3.effective_from>date('now','+7 hours') ORDER BY p3.effective_from LIMIT 1) AS nextEffectiveFrom FROM waste_items i LEFT JOIN waste_prices p ON p.id=(SELECT p2.id FROM waste_prices p2 WHERE p2.waste_item_id=i.id AND p2.effective_from<=date('now','+7 hours') ORDER BY p2.effective_from DESC,p2.id DESC LIMIT 1) LEFT JOIN app_settings ref ON ref.setting_key='BANK_ITEM_REFERENCE_RP:'||i.id ORDER BY i.category,i.name LIMIT ?`,
    members: `SELECT m.id,m.display_name AS nama,h.house_code AS rumah,m.status, EXISTS(SELECT 1 FROM accounts a JOIN member_account_profiles p ON p.account_id=a.id WHERE a.member_id=m.id AND a.status='aktif' AND p.avatar_key IS NOT NULL AND p.avatar_key<>'') AS hasAvatar FROM members m LEFT JOIN households h ON h.id=m.household_id ORDER BY m.display_name LIMIT ?`,
    batches: `SELECT b.id,b.label,b.status,b.confirmed_at,COUNT(d.id) AS deposits,COALESCE(SUM(CASE WHEN d.status!='dibatalkan' THEN d.total_grams ELSE 0 END),0) AS grams,COALESCE(SUM(CASE WHEN d.status!='dibatalkan' THEN d.estimated_total_rp ELSE 0 END),0) AS estimatedRp FROM waste_batches b LEFT JOIN waste_deposits d ON d.batch_id=b.id GROUP BY b.id ORDER BY b.id DESC LIMIT ?`,
    deposits: `SELECT d.id,d.deposited_on,d.batch_id,d.member_id,m.display_name AS memberName,
      h.house_code AS houseCode,d.status,d.total_grams,d.estimated_total_rp,
      (SELECT sold_on FROM waste_sales s WHERE s.batch_id=d.batch_id AND s.status='terkonfirmasi' ORDER BY s.sold_on DESC LIMIT 1) AS sold_on
      FROM waste_deposits d JOIN members m ON m.id=d.member_id
      LEFT JOIN households h ON h.id=m.household_id
      ORDER BY d.deposited_on DESC,d.rowid DESC LIMIT ?`,
    sales: `SELECT s.id,s.batch_id,s.sold_on,s.buyer_name,s.amount_gross_rp,s.amount_received_rp,s.status,
      COALESCE(r.receipt_no,'') AS receipt_no,COALESCE(r.evidence_url,'') AS evidence_url
      FROM waste_sales s LEFT JOIN waste_sale_receipts r ON r.sale_id=s.id
      ORDER BY s.sold_on DESC,s.rowid DESC LIMIT ?`,
    ledger: `SELECT id,member_id,transaction_on,kind,amount_rp,batch_id,reference_id,note FROM waste_savings_ledger ORDER BY transaction_on DESC,id DESC LIMIT ?`,
    allocations: `SELECT a.id,a.batch_id,b.label AS batchLabel,b.status AS batchStatus,a.received_rp AS receivedRp,a.citizen_rights_rp+COALESCE((SELECT SUM(c.cash_out_rp) FROM waste_cash_ledger c JOIN waste_sales s ON s.id=c.source_transaction_id WHERE s.batch_id=a.batch_id AND c.status='aktif' AND c.id LIKE 'bank-loss:%'),0) AS citizenRightsRp,a.reserve_rp AS reserveRp,a.neighborhood_rp AS neighborhoodRp,a.operation_rp AS operationRp,a.adjustment_rp AS adjustmentRp,a.created_at FROM waste_allocations a JOIN waste_batches b ON b.id=a.batch_id WHERE b.status='disahkan' ORDER BY a.created_at DESC,a.id DESC LIMIT ?`,
    savings: `WITH cash AS (
      SELECT member_id,SUM(CASE WHEN kind IN ('kredit','koreksi_kredit') THEN amount_rp ELSE -amount_rp END) AS balanceRp
      FROM waste_savings_ledger GROUP BY member_id
    )
    SELECT m.id AS member_id,m.display_name AS memberName,h.house_code AS houseCode,COALESCE(c.balanceRp,0) AS balanceRp
    FROM members m LEFT JOIN households h ON h.id=m.household_id LEFT JOIN cash c ON c.member_id=m.id
    WHERE c.member_id IS NOT NULL OR EXISTS(SELECT 1 FROM waste_deposits d JOIN waste_batches b ON b.id=d.batch_id WHERE d.member_id=m.id AND d.status!='dibatalkan' AND b.status!='dibatalkan') ORDER BY m.display_name LIMIT ?`,
    expenses: `SELECT id,incurred_on,kind,budget_post,description,amount_rp,status,vendor FROM waste_expenses ORDER BY incurred_on DESC,id DESC LIMIT ?`,
    cash: `SELECT id,occurred_on,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note FROM waste_cash_ledger ORDER BY occurred_on DESC,id DESC LIMIT ?`,
    albums: `SELECT id,title,category,event_on,description,visibility,status FROM albums ORDER BY event_on DESC,id DESC LIMIT ?`,
    progress: `SELECT p.id,p.happened_on,p.title,p.stage,p.description,p.status,p.next_step,p.public_visible,pm.photo_url AS photoUrl FROM progress_entries p LEFT JOIN bank_progress_photos pm ON pm.progress_id=p.id ORDER BY p.happened_on DESC,p.id DESC LIMIT ?`,
    inventory: `SELECT id,name,quantity,unit,category,location,condition,active FROM inventory ORDER BY name LIMIT ?`
  };
  if (!tables[kind]) return null;
  const data=await list(db,tables[kind],[limit]);
  if(kind==='savings'){
    const pending=await bankPendingValuation(db);
    return ok({data:data.map(x=>({...x,saldoMenungguPenjualanRp:pending.byMember.get(x.member_id)||0,
      saldoTabunganRp:Number(x.balanceRp)+(pending.byMember.get(x.member_id)||0)})),limit});
  }
  if(kind!=='deposits')return ok({data,limit});
  // Angka sah per setoran berasal dari kredit jurnal warga pada batch disahkan.
  // Untuk satu warga beberapa setoran: persis pembagian yang dipakai pada laporan pribadinya.
  const batchIds=[...new Set(data.filter(x=>x.status==='terkonfirmasi').map(x=>x.batch_id).filter(Boolean))];
  const actual=new Map();
  const confirmedGrams=await f4ConfirmedDepositGrams(db,batchIds);
  if(batchIds.length){
    const placeholders=batchIds.map(()=>'?').join(',');
    const confirmed=await list(db,`SELECT d.id,d.member_id,d.batch_id,d.estimated_total_rp,
      COALESCE(credits.credit_count,0) AS credit_count,COALESCE(credits.credit_rp,0) AS credit_rp
      FROM waste_deposits d JOIN waste_batches b ON b.id=d.batch_id
      JOIN waste_allocations a ON a.batch_id=d.batch_id
      JOIN waste_sales s ON s.batch_id=d.batch_id AND s.status='terkonfirmasi'
      LEFT JOIN (SELECT member_id,batch_id,COUNT(*) AS credit_count,SUM(amount_rp) AS credit_rp
        FROM waste_savings_ledger WHERE kind='kredit' GROUP BY member_id,batch_id) credits
        ON credits.member_id=d.member_id AND credits.batch_id=d.batch_id
      WHERE d.status='terkonfirmasi' AND b.status='disahkan'
        AND d.batch_id IN (${placeholders})
      ORDER BY d.batch_id,d.member_id,d.id`,batchIds);
    const groups=new Map();
    for(const x of confirmed){
      const key=x.batch_id+'|'+x.member_id;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(x);
    }
    for(const rows of groups.values()){
      if(Number(rows[0].credit_count)!==1)continue;
      const portions=f4ShareConfirmedSavings(rows,Number(rows[0].credit_rp));
      if(portions)for(const x of portions)actual.set(x.id,x.nilaiSahRp);
    }
  }
  const pending=await bankPendingValuation(db);
  // For v3, sold rights follow originating lots, including later partial sales.
  if(data.length){
    for(let offset=0;offset<data.length;offset+=80){
    const chunk=data.slice(offset,offset+80),marks=chunk.map(()=>"?").join(",");
    const amounts=await list(db,`SELECT l.source_deposit_id AS id,SUM(m.member_right_rp) AS amount
      FROM bank_v3_inventory_lots l JOIN bank_v3_inventory_movements m ON m.lot_id=l.id
      JOIN waste_sales s ON s.id=m.sale_id AND s.status='terkonfirmasi'
      WHERE l.source_deposit_id IN (${marks}) GROUP BY l.source_deposit_id`,chunk.map(x=>x.id));
    for(const x of amounts)actual.set(x.id,Number(x.amount));
    }
  }
  return ok({data:data.map(d=>({...d,
    saldoTertahanRp:pending.byDeposit.get(d.id)||0,
    saldoSetoranRp:(actual.get(d.id)||0)+(pending.byDeposit.get(d.id)||0),
    nilaiSahRp:actual.has(d.id)?actual.get(d.id):null,
    beratSahGram:confirmedGrams.byDeposit.has(d.id)?confirmedGrams.byDeposit.get(d.id):null
  })),limit});
}
__name(adminBank, "adminBank");
async function detailBank(db, url) {
  if (!["/api/v2/admin/bank/deposit-detail", "/api/v2/admin/bank/sale-detail"].includes(url.pathname)) return null;
  const id = url.searchParams.get("id");
  if (!id || id.length > 128) return err("ID tidak valid.", 400);
  if (url.pathname === "/api/v2/admin/bank/deposit-detail") {
    const deposit = await one(db, `SELECT d.*,m.display_name AS memberName FROM waste_deposits d JOIN members m ON m.id=d.member_id WHERE d.id=?`, [id]);
    if (!deposit) return err("Setoran tidak ditemukan.", 404);
    const lines = await list(db, `SELECT l.id,l.waste_item_id,i.name,l.grams,l.citizen_rate_rp_per_kg AS priceRpPerKg,l.estimated_rp FROM waste_deposit_lines l JOIN waste_items i ON i.id=l.waste_item_id WHERE deposit_id=?`, [id]);
    return ok({ deposit, lines });
  }
  if (url.pathname === "/api/v2/admin/bank/sale-detail") {
    const sale = await one(db, `SELECT s.*,COALESCE(r.receipt_no,'') AS receipt_no,
      COALESCE(r.evidence_url,'') AS evidence_url
      FROM waste_sales s LEFT JOIN waste_sale_receipts r ON r.sale_id=s.id WHERE s.id=?`, [id]);
    if (!sale) return err("Penjualan tidak ditemukan.", 404);
    const lines = await list(db, `SELECT l.id,l.waste_item_id,i.name,l.grams,l.actual_rate_rp_per_kg AS priceRpPerKg,l.total_rp FROM waste_sale_lines l JOIN waste_items i ON i.id=l.waste_item_id WHERE sale_id=?`, [id]);
    return ok({ sale, lines });
  }
  return null;
}
__name(detailBank, "detailBank");
// Setoran MILIK Bank Sampah: tidak terhubung ke member, batch, atau jurnal tabungan.
// Uang baru masuk kas operasional ketika nominal yang benar-benar diterima dicatat.
// Semua berat/jenis disimpan sebagai jejak audit pada transaksi kas yang sama.
// BANK_V3_OWN_START
// Setoran milik Bank adalah STOCK, BUKAN pemasukan kas sebelum laku.
async function bankOwnDeposit(request,env,who){
 const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
 const db=env.DB;
 if(request.method==="GET"){
  const [old,stock]=await Promise.all([
   list(db,"SELECT c.id,c.occurred_on AS depositedOn,c.cash_in_rp AS amountRp,c.note,a.after_json AS detailJson FROM waste_cash_ledger c LEFT JOIN audit_log a ON a.target_id=c.id AND a.action='own_bank_deposit' WHERE c.transaction_type='setoran_milik_bank' AND c.status='aktif' ORDER BY c.occurred_on DESC,c.id DESC LIMIT 300",[]),
   list(db,"SELECT e.request_key,e.deposited_on,e.note,l.id,l.waste_item_id,l.initial_grams,l.remaining_grams,i.name FROM bank_v3_own_events e JOIN bank_v3_inventory_lots l ON l.request_key=e.request_key JOIN waste_items i ON i.id=l.waste_item_id ORDER BY e.deposited_on DESC,e.request_key LIMIT 600",[])
  ]);
  const result=old.map(r=>{let d={};try{d=JSON.parse(r.detailJson||"{}")}catch{}
   return {id:r.id,tanggal:r.depositedOn,amountRp:r.amountRp,beratGram:d.totalGrams||0,items:d.items||[],note:d.note||r.note||"",status:"kas_historis"};
  });
  const grouped=new Map();
  for(const l of stock){
   let x=grouped.get(l.request_key);
   if(!x){x={id:"stock:bank:"+l.request_key,tanggal:l.deposited_on,amountRp:0,beratGram:0,sisaGram:0,items:[],note:l.note,status:"stok_belum_terjual"};grouped.set(l.request_key,x)}
   x.beratGram+=Number(l.initial_grams);x.sisaGram+=Number(l.remaining_grams);
   x.items.push({itemId:l.waste_item_id,name:l.name,grams:l.initial_grams,remainingGrams:l.remaining_grams});
  }
  return json({ok:true,items:[...grouped.values(),...result].sort((a,b)=>String(b.tanggal).localeCompare(String(a.tanggal)))});
 }
 if(request.method!=="POST")return safeError("Metode tidak tersedia.",405);
 if(env.BANK_WRITE_ENABLED!=="true")return safeError("Pencatatan stok belum diaktifkan.",503);
 let p;try{p=await requestJson(request)}catch{return safeError("Input setoran tidak valid.",400)}
 if(p.amountRp!==undefined && Number(p.amountRp)!==0)return safeError("Form lama masih mengirim nominal kas. Muat ulang halaman; setoran sampah adalah stok, bukan uang.",409);
 const key=String(p.requestKey||""),date=String(p.depositedOn||""),note=String(p.note||"").trim();
 if(!/^[a-zA-Z0-9_-]{12,64}$/.test(key)||!validDate(date)||note.length>200)
  return safeError("Tanggal, catatan, atau kode transaksi tidak valid.",400);
 if(!Array.isArray(p.items)||p.items.length<1||p.items.length>30)return safeError("Isi 1–30 jenis sampah.",400);
 const combined=new Map();
 for(const row of p.items){
  const id=String(row?.itemId||""),grams=Number(row?.grams);
  if(!id||id.length>128||!Number.isSafeInteger(grams)||grams<1||grams>10000000)
   return safeError("Jenis dan berat harus valid.",400);
  combined.set(id,(combined.get(id)||0)+grams);
  if(combined.get(id)>10000000)return safeError("Berat melampaui batas.",400);
 }
 const items=[...combined].sort(([a],[b])=>a.localeCompare(b));
 const allowed=new Set((await list(db,"SELECT id FROM waste_items WHERE active=1",[])).map(x=>x.id));
 if(items.some(([id])=>!allowed.has(id)))return safeError("Jenis sampah tidak aktif.",409);
 if(await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(date.slice(0,4))]))
  return safeError("Tahun tersebut sudah ditutup.",409);
 const digest=await sha(JSON.stringify({date,note,items}));
 const previous=await one(db,"SELECT checksum FROM bank_v3_own_events WHERE request_key=?",[key]);
 if(previous)return previous.checksum===digest?json({ok:true,id:"stock:bank:"+key,duplicate:true,status:"stok"}):safeError("Kode transaksi dipakai untuk data berbeda.",409);
 const stmt=[db.prepare("INSERT INTO bank_v3_own_events(request_key,deposited_on,checksum,note,created_by) VALUES(?,?,?,?,?)").bind(key,date,digest,note,who.id)];
 for(const [id,grams] of items){
  stmt.push(db.prepare("INSERT INTO bank_v3_inventory_lots(id,owner_kind,member_id,source_deposit_id,source_line_id,request_key,waste_item_id,deposited_on,initial_grams,remaining_grams,created_by) VALUES(?,'bank',NULL,NULL,NULL,?,?,?,?,?,?)")
   .bind("stock:bank:"+key+":"+id,key,id,date,grams,grams,who.id));
 }
 stmt.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','record_bank_stock','bank_v3_own_events',?,?,?)")
  .bind("audit:bank-stock:"+key,who.id,key,note||"Catat stok fisik milik Bank",JSON.stringify({date,items})));
 try{await db.batch(stmt)}catch{
  const old=await one(db,"SELECT checksum FROM bank_v3_own_events WHERE request_key=?",[key]);
  if(old?.checksum===digest)return json({ok:true,id:"stock:bank:"+key,duplicate:true,status:"stok"});
  return safeError("Stok belum disimpan. Tidak ada kas yang berubah.",409);
 }
 return json({ok:true,id:"stock:bank:"+key,status:"stok",totalGrams:items.reduce((n,x)=>n+x[1],0),amountRp:0},201);
}
__name(bankOwnDeposit,"bankOwnDeposit");
// BANK_V3_OWN_END
async function bankDeposit(request, env) {
  let p;
  try {
    p = await body(request);
  } catch (e) {
    return err(e.message, 400);
  }
  const key = p.requestKey;
  if (typeof key !== "string" || !/^[\w-]{16,100}$/.test(key)) return err("requestKey wajib 16\u2013100 karakter alfanumerik/_/-.", 400);
  const batchId = String(p.batchId || ""), memberId = String(p.memberId || ""), date = String(p.depositedOn || "");
  if (batchId.length > 120 || memberId.length > 120 || !validDate(date)) return err("Batch, warga, atau tanggal tidak valid.", 400);
  if (!Array.isArray(p.items) || !p.items.length || p.items.length > 40) return err("Isi 1\u201340 jenis barang.", 400);
  const merged = /* @__PURE__ */ new Map();
  for (const line of p.items) {
    const item = String(line?.itemId || "");
    const grams = Number(line?.grams);
    if (!item || item.length > 128 || !integer(grams) || grams < 1 || grams > 1e7) return err("Barang atau berat (gram) tidak valid.", 400);
    merged.set(item, (merged.get(item) || 0) + grams);
    if (merged.get(item) > 1e7) return err("Berat terlalu besar.", 400);
  }
  const normalized = [...merged].sort(([a], [b]) => a.localeCompare(b));
  const digest = await sha(JSON.stringify({ batchId, memberId, date, items: normalized }));
  const db = env.DB;
  if(await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(date.slice(0,4))]))return err("Tahun setoran sudah ditutup.",409);
  const previous = await one(db, `SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='waste_deposit' AND source_row_key=? AND target_table='waste_deposits'`, [key]);
  if (previous) {
    if (previous.source_fingerprint !== digest) return err("requestKey dipakai untuk transaksi berbeda.", 409);
    return ok({ id: previous.target_id, status: "estimasi", duplicate: true });
  }
  const [batch, member] = await Promise.all([
    one(db, "SELECT id,status FROM waste_batches WHERE id=?", [batchId]),
    one(db, "SELECT id FROM members WHERE id=? AND status='aktif'", [memberId])
  ]);
  if (!batch || batch.status !== "draft" || !member) return err("Batch harus draft dan warga harus aktif.", 409);
  const hasSale = await one(db, "SELECT id FROM waste_sales WHERE batch_id=? AND status!='dibatalkan' LIMIT 1", [batchId]);
  if (hasSale) return err("Batch sudah memiliki penjualan aktif. Setoran baru tidak diizinkan.", 409);
  const prices = await list(db, `SELECT i.id,i.name,p.citizen_rate_rp_per_kg AS rateRp FROM waste_items i LEFT JOIN waste_prices p ON p.id=(SELECT id FROM waste_prices WHERE waste_item_id=i.id AND effective_from<=? ORDER BY effective_from DESC,id DESC LIMIT 1) WHERE i.active=1`, [date]);
  const catalog = new Map(prices.map((i) => [i.id, i]));
  let totalGrams = 0, totalRp = 0;
  const details = [];
  for (const [id, grams] of normalized) {
    const item = catalog.get(id);
    if (!item || !integer(item.rateRp) || item.rateRp <= 0) return err("Tarif barang belum aktif atau tidak tersedia: " + id, 409);
    const price = Math.round(grams * item.rateRp / 1e3);
    totalGrams += grams;
    totalRp += price;
    details.push({ id, grams, rate: item.rateRp, price });
  }
  if (!Number.isSafeInteger(totalRp) || totalRp < 0) return err("Total tidak valid.", 400);
  const depositId = "deposit:api:" + crypto.randomUUID();
  const sql = [
    db.prepare("INSERT INTO migration_source_map(source_system,source_sheet,source_row_key,target_table,target_id,source_fingerprint) VALUES('api_v2','waste_deposit',?,'waste_deposits',?,?)").bind(key, depositId, digest),
    db.prepare("INSERT INTO waste_deposits(id,batch_id,member_id,deposited_on,estimated_total_rp,total_grams,status) SELECT ?,?,?,?,?,?,'estimasi' WHERE EXISTS(SELECT 1 FROM waste_batches WHERE id=? AND status='draft') AND NOT EXISTS(SELECT 1 FROM waste_sales WHERE batch_id=? AND status!='dibatalkan')").bind(depositId, batchId, memberId, date, totalRp, totalGrams, batchId, batchId),
    ...details.map((d) => db.prepare("INSERT INTO waste_deposit_lines(id,deposit_id,waste_item_id,grams,citizen_rate_rp_per_kg,estimated_rp) VALUES(?,?,?,?,?,?)").bind("depositline:api:" + crypto.randomUUID(), depositId, d.id, d.grams, d.rate, d.price))
  ];
  try {
    await db.batch(sql);
  } catch (e) {
    const latest = await one(db, "SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='waste_deposit' AND source_row_key=? AND target_table='waste_deposits'", [key]);
    if (latest) {
      if (latest.source_fingerprint !== digest) return err("requestKey sudah dipakai untuk data lain.", 409);
      return ok({ id: latest.target_id, status: "estimasi", duplicate: true });
    }
    return err("Setoran gagal disimpan; tidak ada transaksi sebagian yang disahkan.", 409);
  }
  return ok({ id: depositId, status: "estimasi", totalGrams, estimatedRp: totalRp, duplicate: false }, 201);
}
__name(bankDeposit, "bankDeposit");

/* Edit only an unconfirmed API deposit in an open, unsold D1 batch.
   Edit preserves the deposit ID and all related historical audit entries;
   never touches citizen savings or confirmed cash ledgers. */
async function bankEditDeposit(request,env,who){
 const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
 if(env.BANK_WRITE_ENABLED!=="true")return err("Perubahan setoran sedang terkunci.",503);
 let p;try{p=await body(request)}catch(e){return err(e.message,400)}
 const id=String(p.id||""),memberId=String(p.memberId||""),date=String(p.depositedOn||"");
 const reason=String(p.reason||"Koreksi salah input setoran").trim();
 if(!/^deposit:api:[0-9a-f-]{36}$/i.test(id))return err("Hanya setoran estimasi baru yang dapat diedit; setoran historis memerlukan audit.",409);
 if(!memberId||memberId.length>120||!validDate(date)||reason.length<5||reason.length>300)
  return err("Nama warga, tanggal, dan alasan koreksi harus valid.",400);
 if(!Array.isArray(p.items)||p.items.length<1||p.items.length>40)return err("Isi 1–40 jenis sampah.",400);
 const merged=new Map();
 for(const line of p.items){
  const key=String(line?.itemId||""),grams=Number(line?.grams);
  if(!key||key.length>128||!Number.isSafeInteger(grams)||grams<1||grams>1e7)return err("Jenis atau berat sampah tidak valid.",400);
  merged.set(key,(merged.get(key)||0)+grams);
  if(merged.get(key)>1e7)return err("Berat sampah terlalu besar.",400);
 }
 const normalized=[...merged.entries()].sort(([a],[b])=>a.localeCompare(b));
 const db=env.DB;
 const previous=await one(db,"SELECT id,batch_id,member_id,deposited_on,status,total_grams,estimated_total_rp FROM waste_deposits WHERE id=?",[id]);
 if(!previous)return err("Setoran tidak ditemukan.",404);
 if(previous.status!=="estimasi")return err("Setoran telah disahkan atau dibatalkan. Perubahan ditolak.",409);
 if(String(previous.deposited_on).slice(0,7)!==date.slice(0,7))return err("Tanggal koreksi harus tetap pada bulan kelompok setoran yang sama.",409);
 if(await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year IN (?,?)",[Number(date.slice(0,4)),Number(String(previous.deposited_on).slice(0,4))]))
  return err("Tahun transaksi telah ditutup.",409);
 const [batch,member,sale,allocation,ledger,priorLines]=await Promise.all([
  one(db,"SELECT status FROM waste_batches WHERE id=?",[previous.batch_id]),
  one(db,"SELECT id FROM members WHERE id=? AND status='aktif'",[memberId]),
  one(db,"SELECT id FROM waste_sales WHERE batch_id=? AND status!='dibatalkan' LIMIT 1",[previous.batch_id]),
  one(db,"SELECT id FROM waste_allocations WHERE batch_id=? LIMIT 1",[previous.batch_id]),
  one(db,"SELECT id FROM waste_savings_ledger WHERE batch_id=? LIMIT 1",[previous.batch_id]),
  list(db,"SELECT waste_item_id,grams,citizen_rate_rp_per_kg,estimated_rp FROM waste_deposit_lines WHERE deposit_id=?",[id])
 ]);
 if(batch?.status!=="draft"||sale||allocation||ledger)return err("Setoran sudah masuk tahap penjualan atau pengesahan; tidak boleh diedit.",409);
 if(!member)return err("Anggota tidak aktif atau tidak tersedia.",409);
 if(!priorLines.length)return err("Rincian awal setoran tidak lengkap; koreksi otomatis ditolak.",409);
 const prices=await list(db,`SELECT i.id,p.citizen_rate_rp_per_kg AS rateRp FROM waste_items i
 LEFT JOIN waste_prices p ON p.id=(SELECT id FROM waste_prices WHERE waste_item_id=i.id
  AND effective_from<=? ORDER BY effective_from DESC,id DESC LIMIT 1)
 WHERE i.active=1`,[date]);
 const catalog=new Map(prices.map(x=>[x.id,Number(x.rateRp)]));
 let totalGrams=0,totalRp=0;
 const lines=[];
 for(const [key,grams] of normalized){
  const rate=catalog.get(key);
  if(!Number.isSafeInteger(rate)||rate<=0)return err("Tarif barang tidak tersedia untuk tanggal koreksi.",409);
  const amount=Math.round(grams*rate/1000);
  totalGrams+=grams;totalRp+=amount;lines.push({key,grams,rate,amount});
 }
 if(!Number.isSafeInteger(totalGrams)||!Number.isSafeInteger(totalRp)||totalGrams<1||totalRp<0)
  return err("Total setoran tidak valid.",400);
 const digest=await sha(JSON.stringify({batchId:previous.batch_id,memberId,date,items:normalized}));
 const auditId="audit:bank-edit-deposit:"+crypto.randomUUID();
 const guard=`INSERT INTO waste_batches(id,label,status)
 SELECT b.id,b.label,b.status FROM waste_batches b
 JOIN waste_deposits d ON d.batch_id=b.id
 WHERE d.id=? AND (d.status!='estimasi' OR b.status!='draft'
 OR d.member_id!=? OR d.deposited_on!=? OR d.total_grams!=? OR d.estimated_total_rp!=?
 OR (SELECT COUNT(*) FROM waste_deposit_lines l WHERE l.deposit_id=d.id)!=?
 OR EXISTS(SELECT 1 FROM waste_sales s WHERE s.batch_id=b.id AND s.status!='dibatalkan')
 OR EXISTS(SELECT 1 FROM waste_allocations a WHERE a.batch_id=b.id)
 OR EXISTS(SELECT 1 FROM waste_savings_ledger l WHERE l.batch_id=b.id))`;
 const ops=[
  db.prepare(guard).bind(id,previous.member_id,previous.deposited_on,
   Number(previous.total_grams),Number(previous.estimated_total_rp),priorLines.length),
  db.prepare(`UPDATE waste_deposits SET member_id=?,deposited_on=?,total_grams=?,estimated_total_rp=?
    WHERE id=? AND batch_id=? AND status='estimasi' AND EXISTS
    (SELECT 1 FROM waste_batches WHERE id=? AND status='draft')
    AND NOT EXISTS(SELECT 1 FROM waste_sales WHERE batch_id=? AND status!='dibatalkan')
    AND NOT EXISTS(SELECT 1 FROM waste_allocations WHERE batch_id=?)`)
    .bind(memberId,date,totalGrams,totalRp,id,previous.batch_id,previous.batch_id,previous.batch_id,previous.batch_id),
  db.prepare("DELETE FROM waste_deposit_lines WHERE deposit_id=?").bind(id),
  ...lines.map(line=>db.prepare(`INSERT INTO waste_deposit_lines
   (id,deposit_id,waste_item_id,grams,citizen_rate_rp_per_kg,estimated_rp)
   VALUES(?,?,?,?,?,?)`).bind("depositline:api:"+crypto.randomUUID(),id,line.key,line.grams,line.rate,line.amount)),
  db.prepare(`UPDATE migration_source_map SET source_fingerprint=?
    WHERE source_system='api_v2' AND source_sheet='waste_deposit'
    AND target_table='waste_deposits' AND target_id=?`).bind(digest,id),
  db.prepare(`INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json)
   VALUES(?,?,'banksampah','edit_estimated_deposit','waste_deposits',?,?,?,?)`)
    .bind(auditId,who.id,id,reason,JSON.stringify({...previous,lines:priorLines}),
     JSON.stringify({memberId,date,totalGrams,totalRp,items:lines}))
 ];
 try{
  const result=await db.batch(ops);
  if(Number(result[1]?.meta?.changes||0)!==1||Number(result[2]?.meta?.changes||0)!==priorLines.length)
   return err("Setoran perlu diverifikasi ulang sebelum digunakan.",409);
 }catch(e){return err("Koreksi tidak disimpan. Pastikan setoran masih estimasi dan belum dijual.",409)}
 return ok({id,status:"estimasi",totalGrams,estimatedRp:totalRp,edited:true});
}
__name(bankEditDeposit,"bankEditDeposit");

async function bankPrice(request, env, who) {
  let p;
  try {
    p = await body(request);
  } catch (e) {
    return err(e.message, 400);
  }
  const itemId = String(p.itemId || ""), effectiveFrom = String(p.effectiveFrom || ""), rate = Number(p.priceRpPerKg);
  if (!itemId || itemId.length > 128 || !validDate(effectiveFrom) || !integer(rate) || rate < 1 || rate > 1e6) return err("Tarif, tanggal atau barang tidak valid.", 400);
  if(await one(env.DB,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(effectiveFrom.slice(0,4))]))return err("Tahun tarif sudah ditutup.",409);
  const item = await one(env.DB, "SELECT id FROM waste_items WHERE id=? AND active=1", [itemId]);
  if (!item) return err("Barang tidak aktif.", 404);
  const old = await one(env.DB, "SELECT id,citizen_rate_rp_per_kg FROM waste_prices WHERE waste_item_id=? AND effective_from=?", [itemId, effectiveFrom]);
  if (old) return old.citizen_rate_rp_per_kg === rate ? ok({ id: old.id, duplicate: true }) : err("Tarif di tanggal ini sudah ada; tidak menimpa histori.", 409);
  const id = "price:api:" + crypto.randomUUID();
  try {
    await env.DB.prepare("INSERT INTO waste_prices(id,waste_item_id,effective_from,citizen_rate_rp_per_kg,created_by) VALUES(?,?,?,?,?)").bind(id, itemId, effectiveFrom, rate, who.id).run();
  } catch {
    return err("Tarif gagal disimpan. Periksa tanggal yang mungkin sudah dipakai.", 409);
  }
  return ok({ id, itemId, effectiveFrom, priceRpPerKg: rate }, 201);
}
__name(bankPrice, "bankPrice");

async function bankSaveCatalogItem(request,env,who){
 let p;try{p=await body(request)}catch(e){return err(e.message,400)}
 const db=env.DB,editing=typeof p.itemId==='string'&&p.itemId.length>0;
 const code=String(p.code||'').trim().toUpperCase(),name=String(p.name||'').trim().replace(/\s+/g,' ');
 const category=String(p.category||''),active=p.active,reference=p.referencePriceRp,rate=p.priceRpPerKg;
 const effective=String(p.effectiveFrom||''),today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const id=editing?p.itemId:'waste:'+code;
 if((!editing&&!/^[A-Z0-9_-]{2,24}$/.test(code))||id.length>128||!name||name.length>100||
  !['Kertas','Plastik','Logam','Campuran','Lainnya'].includes(category)||typeof active!=='boolean'||
  !Number.isSafeInteger(reference)||reference<0||reference>1000000||!Number.isSafeInteger(rate)||rate<1||rate>1000000||
  !validDate(effective)||effective<today||(!editing&&effective!==today))
  return err('Lengkapi nama, kategori, kode, harga dan tanggal berlaku yang valid.',400);
 const before=await one(db,"SELECT id,name,category,active FROM waste_items WHERE id=?",[id]);
 if(editing&&!before)return err('Jenis barang tidak ditemukan.',404);
 if(!editing&&(before||await one(db,"SELECT id FROM waste_items WHERE lower(id)=lower(?)",[id])))return err('Kode barang sudah digunakan.',409);
 if(await one(db,"SELECT id FROM waste_items WHERE lower(trim(name))=lower(?) AND id<>?",[name,id]))return err('Nama jenis barang sudah terdaftar.',409);
 const current=await one(db,"SELECT citizen_rate_rp_per_kg AS rate FROM waste_prices WHERE waste_item_id=? AND effective_from<=? ORDER BY effective_from DESC,id DESC LIMIT 1",[id,today]);
 const sameDate=await one(db,"SELECT id,citizen_rate_rp_per_kg AS rate FROM waste_prices WHERE waste_item_id=? AND effective_from=?",[id,effective]);
 const priceChanged=!editing||Number(current?.rate)!==rate||effective!==today;
 if(priceChanged&&sameDate&&Number(sameDate.rate)!==rate)return err('Tarif pada tanggal ini sudah tercatat. Pilih tanggal berlaku berikutnya agar histori tarif tetap utuh.',409);
 if(priceChanged&&await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(effective.slice(0,4))]))return err('Tahun tarif sudah ditutup.',409);
 const stockSQL="EXISTS(SELECT 1 FROM bank_v3_inventory_lots WHERE waste_item_id=? AND remaining_grams>0) OR EXISTS(SELECT 1 FROM waste_deposit_lines l JOIN waste_deposits d ON d.id=l.deposit_id WHERE l.waste_item_id=? AND d.status='estimasi')";
 if(editing&&!active){
  const pending=await one(db,"SELECT CASE WHEN "+stockSQL+" THEN 1 ELSE 0 END AS pending",[id,id]);
  if(pending?.pending)return err('Barang masih memiliki stok atau setoran estimasi. Selesaikan penjualannya sebelum menonaktifkan.',409);
 }
 const q=[];
 q.push(db.prepare("SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM waste_items WHERE lower(trim(name))=lower(?) AND id<>?) THEN 1 ELSE json_extract('duplicate-name','$') END").bind(name,id));
 if(editing){
  if(!active)q.push(db.prepare("SELECT CASE WHEN NOT ("+stockSQL+") THEN 1 ELSE json_extract('invalid-stock-state','$') END").bind(id,id));
  q.push(db.prepare("UPDATE waste_items SET name=?,category=?,active=? WHERE id=?").bind(name,category,active?1:0,id));
 }else q.push(db.prepare("INSERT INTO waste_items(id,name,category,unit,active) VALUES(?,?,?,'kg',?)").bind(id,name,category,active?1:0));
 if(priceChanged&&!sameDate)q.push(db.prepare("INSERT INTO waste_prices(id,waste_item_id,effective_from,citizen_rate_rp_per_kg,created_by) VALUES(?,?,?,?,?)").bind("price:api:"+crypto.randomUUID(),id,effective,rate,who.id));
 q.push(db.prepare("INSERT INTO app_settings(setting_key,setting_value,description,updated_at,updated_by) VALUES(?,?,?,CURRENT_TIMESTAMP,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP,updated_by=excluded.updated_by").bind("BANK_ITEM_REFERENCE_RP:"+id,String(reference),"Harga acuan lapak per kg",who.id));
 q.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,'banksampah',?,'waste_items',?,?,?)").bind(crypto.randomUUID(),who.id,editing?"edit_catalog":"create_catalog",id,before?JSON.stringify({...before,priceRpPerKg:current?.rate??null}):null,JSON.stringify({name,category,active,referencePriceRp:reference,priceRpPerKg:rate,effectiveFrom:effective})));
 try{await db.batch(q)}catch{return err('Jenis barang tidak tersimpan. Periksa kode, stok, atau tanggal tarif yang mungkin sudah digunakan.',409)}
 return ok({id,name,category,active,referencePriceRp:reference,priceRpPerKg:rate,effectiveFrom:effective},editing?200:201);
}

// Batal hanya untuk data draft. Tidak membalik saldo atau transaksi yang telah disahkan.
async function cancelBankDraft(request,env,who,type){
  if(env.BANK_WRITE_ENABLED!=="true" || env.BANK_CANCEL_WRITE_ENABLED!=="true")
    return err('Pembatalan Bank Sampah masih terkunci.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const id=String(p.id||''),reason=String(p.reason||'').trim();
  if(!id||id.length>128||reason.length<5||reason.length>300)return err('ID dan alasan pembatalan minimal 5 karakter diperlukan.',400);
  const isSale=type==='sale';
  const tab=isSale?'waste_sales':'waste_deposits';
  const dateCol=isSale?'sold_on':'deposited_on';
  const data=await one(env.DB,`SELECT id,batch_id,status,${dateCol} AS date FROM ${tab} WHERE id=?`,[id]);
  if(!data)return err('Transaksi tidak ditemukan.',404);
  if(data.status==='dibatalkan')return ok({id,status:'dibatalkan',duplicate:true});
  if(data.status!==(isSale?'draft':'estimasi'))return err('Transaksi sudah diproses atau disahkan, tidak dapat dibatalkan dengan menu ini.',409);
  if(await one(env.DB,'SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?',[Number(data.date.slice(0,4))]))return err('Tahun transaksi sudah ditutup.',409);
  if(await one(env.DB,'SELECT id FROM waste_allocations WHERE batch_id=?',[data.batch_id]))return err('Batch sudah direkonsiliasi.',409);
  const sourceGuard=isSale?`AND NOT EXISTS(SELECT 1 FROM waste_cash_ledger c WHERE c.source_transaction_id=?)`:
    `AND NOT EXISTS(SELECT 1 FROM waste_sales s WHERE s.batch_id=${tab}.batch_id AND s.status!='dibatalkan')`;
  const sql=`UPDATE ${tab} SET status='dibatalkan' WHERE id=? AND status=?
    AND EXISTS(SELECT 1 FROM waste_batches b WHERE b.id=${tab}.batch_id AND b.status ${isSale?"IN ('draft','siap')":"='draft'"})
    AND NOT EXISTS(SELECT 1 FROM waste_allocations a WHERE a.batch_id=${tab}.batch_id)
    ${sourceGuard}`;
  const auditId='audit:bank-cancel:'+type+':'+id;
  const updateParams=isSale?[id,'draft',id]:[id,'estimasi'];
  const auditSql=`INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason)
    SELECT ?,?,'banksampah',?,?,?,? WHERE changes()=1`;
  try{
    const results=await env.DB.batch([
      env.DB.prepare(sql).bind(...updateParams),
      ...(isSale?[env.DB.prepare("UPDATE bank_v3_batches SET sale_id=NULL WHERE batch_id=? AND sale_id=? AND EXISTS(SELECT 1 FROM waste_sales WHERE id=? AND status='dibatalkan')").bind(data.batch_id,id,id)]:[]),
      env.DB.prepare(auditSql).bind(auditId,who.id,isSale?'cancel_draft_sale':'cancel_estimated_deposit',tab,id,reason)
    ]);
    if(Number(results[0]?.meta?.changes||0)!==1)return err('Batch tidak lagi terbuka untuk pembatalan. Muat ulang riwayat.',409);
  }catch(e){
    const latest=await one(env.DB,`SELECT status FROM ${tab} WHERE id=?`,[id]);
    if(latest?.status==='dibatalkan')return ok({id,status:'dibatalkan',duplicate:true});
    return err('Pembatalan gagal dan tidak ada transaksi disahkan yang diubah.',409);
  }
  return ok({id,status:'dibatalkan',duplicate:false});
}
__name(cancelBankDraft,"cancelBankDraft");
async function bookkeepingOverview(db, url) {
  const month = periodFilter(url);
  const f = month ? " AND substr(occurred_on,1,7)=?" : "";
  const fp = month ? " AND substr(paid_on,1,7)=?" : "";
  const fd = month ? " AND substr(event_on,1,7)=?" : "";
  const [cash, payments, fines, loans, advances] = await Promise.all([
    one(db, `SELECT COUNT(*) AS count,COALESCE(SUM(debit_rp),0) AS debitRp,COALESCE(SUM(credit_rp),0) AS creditRp FROM bookkeeping_cash_transactions_recognized WHERE status='aktif'${f}`, month ? [month] : []),
    one(db, `SELECT COUNT(*) AS count,COALESCE(SUM(amount_rp),0) AS totalRp FROM bookkeeping_payments WHERE status='aktif'${fp}`, month ? [month] : []),
    one(db, `SELECT COUNT(*) AS count,COALESCE(SUM(amount_rp),0) AS chargedRp,COALESCE(SUM(paid_rp),0) AS paidRp FROM bookkeeping_fines WHERE status!='dibatalkan'${fd}`, month ? [month] : []),
    one(db, `SELECT COUNT(*) AS count,COALESCE(SUM(amount_rp),0) AS loanRp FROM bookkeeping_loans WHERE status!='dibatalkan'`, []),
    one(db, `SELECT COUNT(*) AS count,COALESCE(SUM(amount_rp),0) AS advanceRp,COALESCE(SUM(reimbursed_rp),0) AS reimbursedRp FROM bookkeeping_advances WHERE status='aktif'`, [])
  ]);
  return ok({ period: month || "semua", cash, payments, fines, loans, advances, notice: "Ringkasan operasional, bukan laporan saldo akhir atau izin tutup buku." });
}
__name(bookkeepingOverview, "bookkeepingOverview");
async function adminPortal(db, url) {
  const kind = url.pathname.split("/").pop(), limit = paramLimit(url, 250);
  const statements = {
    agenda: `SELECT * FROM portal_agenda ORDER BY starts_on DESC,id DESC LIMIT ?`,
    banners: `SELECT * FROM portal_banners ORDER BY sort_order,id LIMIT ?`,
    projects: `SELECT * FROM portal_project_cards ORDER BY sort_order,id LIMIT ?`,
    inventory: `SELECT * FROM portal_inventory ORDER BY rowid DESC LIMIT ?`,
    meetings: `SELECT * FROM portal_meeting_records ORDER BY meeting_on DESC,id DESC LIMIT ?`,
    comments: `SELECT id,display_name,body,status,created_at FROM portal_comments ORDER BY created_at DESC,id DESC LIMIT ?`
  };
  return statements[kind] ? ok({ data: await list(db, statements[kind], [limit]), limit }) : null;
}
__name(adminPortal, "adminPortal");
async function createPortalAgenda(request, env) {
  let p;
  try {
    p = await body(request);
  } catch (e) {
    return err(e.message, 400);
  }
  const title = String(p.title || "").trim(), startsOn = String(p.startsOn || "").trim(), endsOn = p.endsOn ? String(p.endsOn) : null;
  const location = p.location ? String(p.location).trim() : null, description = p.description ? String(p.description).trim() : null;
  if (title.length < 3 || title.length > 160 || !validDate(startsOn) || endsOn && !validDate(endsOn) || endsOn && endsOn < startsOn || location && location.length > 160 || description && description.length > 3e3) return err("Judul, tanggal atau deskripsi tidak valid.", 400);
  let eventTime;try{eventTime=normalizeContent("time",p.event_time??p.eventTime??"");}catch(e){return err(e.message,400);}
  const id = "agenda:api:" + crypto.randomUUID();
  await env.DB.prepare("INSERT INTO portal_agenda(id,title,starts_on,ends_on,location,description,event_time,status,visibility,sort_order) VALUES(?,?,?,?,?,?,?,'Akan Datang','publik',0)").bind(id, title, startsOn, endsOn, location, description, eventTime).run();
  return ok({ id }, 201);
}
__name(createPortalAgenda, "createPortalAgenda");
async function createBankBatch(request, env) {
  let p;
  try { p=await body(request); } catch(e){ return err(e.message,400); }
  const month=String(p.month||'');
  if(!validMonth(month))return err('Bulan harus YYYY-MM.',400);
  if(await one(env.DB,'SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?',[Number(month.slice(0,4))]))
    return err('Tahun setoran sudah ditutup.',409);
  const base='B'+month.replace('-',''), oldId='batch:'+base;
  // API lama tetap kompatibel: permintaan tanpa openForDeposits memakai batch dasar yang sudah ada.
  if(p.openForDeposits!==true){
    const old=await one(env.DB,'SELECT id,status FROM waste_batches WHERE id=?',[oldId]);
    if(old)return ok({...old,duplicate:true});
    try{await env.DB.prepare("INSERT INTO waste_batches(id,label,status) VALUES(?,?,'draft')").bind(oldId,base).run()}
    catch{return err('Batch dengan bulan ini sudah tersedia.',409)}
    return ok({id:oldId,status:'draft'},201);
  }
  // Satu bulan boleh berisi beberapa batch. Batch yang punya penjualan bukan tujuan setoran baru.
  const writableSql=`SELECT b.id,b.label FROM waste_batches b
    WHERE (b.id=? OR b.id LIKE ?) AND b.status='draft'
      AND NOT EXISTS(SELECT 1 FROM waste_sales s WHERE s.batch_id=b.id AND s.status!='dibatalkan')
    ORDER BY b.id DESC LIMIT 1`;
  const writable=()=>one(env.DB,writableSql,[oldId,oldId+'-%']);
  const ready=await writable();
  if(ready)return ok({id:ready.id,status:'draft',duplicate:true});
  const all=await list(env.DB,'SELECT id FROM waste_batches WHERE id=? OR id LIKE ?',[oldId,oldId+'-%']);
  const indexes=all.map(x=>x.id===oldId?1:Number(x.id.slice(oldId.length+1))).filter(x=>Number.isSafeInteger(x)&&x>0);
  const next=(indexes.length?Math.max(...indexes):0)+1;
  if(next>9999)return err('Jumlah batch bulanan sudah melampaui batas.',409);
  const label=next===1?base:base+'-'+String(next).padStart(2,'0'),id='batch:'+label;
  try{await env.DB.prepare("INSERT INTO waste_batches(id,label,status) VALUES(?,?,'draft')").bind(id,label).run()}
  catch{
    const concurrent=await writable();
    if(concurrent)return ok({id:concurrent.id,status:'draft',duplicate:true});
    return err('Gagal membuat batch lanjutan. Silakan muat ulang.',409);
  }
  return ok({id,status:'draft',duplicate:false},201);
}
__name(createBankBatch, "createBankBatch");

// Finalisasi pengeluaran dan inventaris, bersifat opt-in per operasi.
async function createBankExpense(request, env, who) {
  if(env.BANK_WRITE_ENABLED !== 'true' || env.BANK_EXPENSE_WRITE_ENABLED !== 'true')
    return err('Pengeluaran Bank Sampah belum diaktifkan.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const key=String(p.requestKey||''),date=String(p.incurredOn||''),kind=String(p.kind||''),post=String(p.budgetPost||'');
  const desc=String(p.description||'').trim(),vendor=String(p.vendor||'').trim();
  const qty=Number(p.quantity),unitPrice=p.unitPriceRp,unit=String(p.unit||'unit').trim(),extraNote=String(p.note||'').trim();
  const toInventory=p.toInventory===true,photoUrl=String(p.evidenceUrl||'').trim();
  const total=qty*Number(unitPrice);
  if(!/^[A-Za-z0-9_-]{12,100}$/.test(key)||!validDate(date)||!['pembelian','pengeluaran'].includes(kind)||
     !['operasional','kas_lorong','cadangan'].includes(post)||desc.length<3||desc.length>200||vendor.length>120||
     !Number.isFinite(qty)||qty<0.001||qty>1e6||Math.round(qty*1000)!==qty*1000||
     !Number.isSafeInteger(unitPrice)||unitPrice<=0||unitPrice>1e9||
     !Number.isSafeInteger(total)||total<1||total>1e12||unit.length>40||extraNote.length>400||
     (toInventory&&kind!=='pembelian')||(photoUrl&&!urlSafe(photoUrl))){
    return err('Data pengeluaran, pos kas, harga atau inventaris tidak valid.',400);
  }
  if(await one(env.DB,'SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?',[Number(date.slice(0,4))]))return err('Tahun pengeluaran sudah ditutup.',409);
  const hash=await sha(JSON.stringify({date,kind,post,desc,vendor,qty,unitPrice,unit,toInventory,photoUrl,extraNote}));
  const previous=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_expense' AND source_row_key=? AND target_table='waste_expenses'",[key]);
  if(previous)return previous.source_fingerprint===hash?ok({id:previous.target_id,duplicate:true}):err('requestKey sudah digunakan untuk transaksi berbeda.',409);
  const expenseId='expense:api:'+crypto.randomUUID(),cashId='cash:expense:'+expenseId,invId='inventory:expense:'+expenseId;
  const statements=[
    env.DB.prepare("INSERT INTO migration_source_map(source_system,source_sheet,source_row_key,target_table,target_id,source_fingerprint) VALUES('api_v2','bank_expense',?,'waste_expenses',?,?)").bind(key,expenseId,hash),
    env.DB.prepare("INSERT INTO waste_expenses(id,incurred_on,kind,budget_post,description,amount_rp,status,vendor,evidence_ref,created_by) VALUES(?,?,?,?,?,?,'lunas',?,?,?)").bind(expenseId,date,kind,post,extraNote?desc+' — Catatan: '+extraNote:desc,total,vendor||null,photoUrl||null,who.id),
    env.DB.prepare(`INSERT INTO waste_cash_ledger(id,occurred_on,source_transaction_id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note) VALUES(?,?,?,'pengeluaran',?,0,
      CASE WHEN (SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) FROM waste_cash_ledger WHERE status='aktif' AND fund_position=?) >= ? THEN ? ELSE 0 END,'aktif',?)`)
      .bind(cashId,date,expenseId,post,post,total,total,extraNote?desc+' — '+extraNote:desc),
    ...(toInventory?[env.DB.prepare("INSERT INTO inventory(id,name,quantity,unit,category,location,condition,expense_id,active) VALUES(?,?,?,?,'bank_sampah',?,NULL,?,1)")
      .bind(invId,desc,qty,unit||'unit','Bank Sampah',expenseId)]:[]),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','record_expense','waste_expenses',?,?,?)")
      .bind('audit:'+expenseId,who.id,expenseId,'Pembayaran sudah dilakukan',JSON.stringify({date,kind,post,amountRp:total,inventoryId:toInventory?invId:null,extraNote}))
  ];
  try{await env.DB.batch(statements)}catch(e){
    const found=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_expense' AND source_row_key=? AND target_table='waste_expenses'",[key]);
    if(found)return found.source_fingerprint===hash?ok({id:found.target_id,duplicate:true}):err('requestKey sudah digunakan untuk transaksi berbeda.',409);
    return err('Pengeluaran ditolak: saldo pos kas tidak cukup atau data tidak valid.',409);
  }
  return ok({id:expenseId,nominal:total,inventarisId:toInventory?invId:null,duplicate:false},201);
}
__name(createBankExpense,'createBankExpense');
async function createBankInventory(request, env, who) {
  if(env.BANK_WRITE_ENABLED !== 'true' || env.BANK_INVENTORY_WRITE_ENABLED !== 'true')
    return err('Inventaris Bank Sampah belum diaktifkan.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const key=String(p.requestKey||''),name=String(p.name||'').trim(),category=String(p.subcategory||'').trim(),location=String(p.location||'').trim(),photo=String(p.photoUrl||'').trim(),description=String(p.description||'').trim();
  const quantity=Number(p.quantity),unit=String(p.unit||'unit').trim();
  if(!/^[A-Za-z0-9_-]{12,100}$/.test(key)||name.length<3||name.length>160||category.length>100||location.length>100||
     !Number.isFinite(quantity)||quantity<=0||quantity>1e6||Math.round(quantity*1000)!==quantity*1000||unit.length<1||unit.length>40||
     (photo&&!urlSafe(photo))||description.length>1500)return err('Data inventaris, jumlah, satuan atau URL foto tidak valid.',400);
  const hash=await sha(JSON.stringify({name,category,location,photo,quantity,unit,description}));
  const previous=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_inventory' AND source_row_key=? AND target_table='inventory'",[key]);
  if(previous)return previous.source_fingerprint===hash?ok({id:previous.target_id,duplicate:true}):err('requestKey sudah dipakai data inventaris lain.',409);
  const id='inventory:api:'+crypto.randomUUID();
  const stmts=[
    env.DB.prepare("INSERT INTO migration_source_map(source_system,source_sheet,source_row_key,target_table,target_id,source_fingerprint) VALUES('api_v2','bank_inventory',?,'inventory',?,?)").bind(key,id,hash),
    env.DB.prepare("INSERT INTO inventory(id,name,quantity,unit,category,location,condition,active) VALUES(?,?,?,?,'bank_sampah',?,?,1)")
      .bind(id,name,quantity,unit,location||null,(category?'Kategori: '+category+'\n':'')+description||null),
    ...(photo?[env.DB.prepare("INSERT INTO inventory_external_media(inventory_id,external_url,source_system,source_sheet,source_row_key) VALUES(?,?,'api_v2','bank_inventory',?)").bind(id,photo,key)]:[]),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','record_inventory','inventory',?,?,?)")
      .bind('audit:'+id,who.id,id,'Tambah inventaris nonpembelian',JSON.stringify({quantity,unit,category,location}))
  ];
  try{await env.DB.batch(stmts)}catch(e){
    const found=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_inventory' AND source_row_key=? AND target_table='inventory'",[key]);
    if(found)return found.source_fingerprint===hash?ok({id:found.target_id,duplicate:true}):err('requestKey sudah dipakai data inventaris lain.',409);
    return err('Gagal menyimpan inventaris.',409);
  }
  return ok({id,duplicate:false},201);
}
__name(createBankInventory,'createBankInventory');

async function createBankMediaLink(request,env,who){
  if(env.BANK_WRITE_ENABLED!=='true'||env.BANK_MEDIA_WRITE_ENABLED!=='true')return err('Penulisan dokumentasi Bank Sampah masih terkunci.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const key=String(p.requestKey||''),albumId=String(p.albumId||''),type=String(p.mediaType||''),url=String(p.url||'').trim(),caption=String(p.caption||'').trim();
  if(!/^[A-Za-z0-9_-]{12,100}$/.test(key)||!albumId||albumId.length>128||!['foto','video'].includes(type)||!urlSafe(url)||url.length>2000||caption.length>350)
    return err('ID album, jenis media, tautan HTTPS, atau keterangan tidak valid.',400);
  if(!await one(env.DB,"SELECT id FROM albums WHERE id=? AND status='aktif'",[albumId]))return err('Album tidak aktif atau tidak ditemukan.',404);
  const digest=await sha(JSON.stringify({albumId,type,url,caption}));
  const old=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_media_link' AND source_row_key=? AND target_table='album_media'",[key]);
  if(old)return old.source_fingerprint===digest?ok({id:old.target_id,duplicate:true}):err('requestKey sudah dipakai media lain.',409);
  const id='media:api:'+crypto.randomUUID();
  try{await env.DB.batch([
    env.DB.prepare("INSERT INTO migration_source_map(source_system,source_sheet,source_row_key,target_table,target_id,source_fingerprint) VALUES('api_v2','bank_media_link',?,'album_media',?,?)").bind(key,id,digest),
    env.DB.prepare("INSERT INTO album_media(id,album_id,media_type,external_url,caption,sort_order,status) VALUES(?,?,?,?,?,0,'aktif')").bind(id,albumId,type,url,caption||null),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','record_media_link','album_media',?,?,?)").bind('audit:'+id,who.id,id,'Tambah media album',JSON.stringify({albumId,type,caption}))
  ])}catch(e){
    const latest=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_media_link' AND source_row_key=? AND target_table='album_media'",[key]);
    if(latest)return latest.source_fingerprint===digest?ok({id:latest.target_id,duplicate:true}):err('requestKey sudah dipakai media lain.',409);
    return err('Gagal menyimpan tautan media.',409);
  }
  return ok({id,duplicate:false},201);
}
__name(createBankMediaLink,'createBankMediaLink');
async function createBankAlbum(request, env) {
  let p;
  try {p=await body(request)} catch(e){return err(e.message,400)}
  const title=String(p.title||'').trim(),category=String(p.category||'Lainnya').trim();
  const eventOn=p.eventOn?String(p.eventOn):null,description=p.description?String(p.description).trim():null;
  const visibility=String(p.visibility||'publik'),coverUrl=String(p.coverUrl||'').trim();
  if(title.length<3||title.length>200||category.length<2||category.length>100||
    eventOn&&!validDate(eventOn)||description&&description.length>2500||
    !['publik','privat'].includes(visibility)||
    (coverUrl&&(!urlSafe(coverUrl)||coverUrl.length>2000)))
    return err('Data album atau tautan sampul HTTPS tidak valid.',400);
  const id='album:bank:'+crypto.randomUUID();
  const statements=[env.DB.prepare("INSERT INTO albums(id,title,category,event_on,description,visibility,status) VALUES(?,?,?,?,?,?,'aktif')")
    .bind(id,title,category,eventOn,description,visibility)];
  if(coverUrl)statements.push(env.DB.prepare("INSERT INTO album_media(id,album_id,media_type,external_url,caption,sort_order,status) VALUES(?,?,'foto',?,?,0,'aktif')")
    .bind('media:cover:'+crypto.randomUUID(),id,coverUrl,'Sampul album'));
  try{await env.DB.batch(statements)}catch{return err('Album tidak berhasil disimpan; ulangi hanya setelah memeriksa daftar album.',409)}
  return ok({id,coverSaved:!!coverUrl},201);
}
__name(createBankAlbum, "createBankAlbum");
// Perubahan konten Bank Sampah — operasi terjaga dan diaudit (bukan keuangan).
async function bankAlbumCategoryUpdate(request,env,who){
  if(env.BANK_WRITE_ENABLED!=='true')return err('Pengelolaan album Bank Sampah masih terkunci.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const id=String(p.id||'').trim(),category=String(p.category||'').trim();
  if(!id||id.length>128||category.length<2||category.length>100)return err('Album atau kategori tidak valid.',400);
  const old=await one(env.DB,"SELECT id,category,status FROM albums WHERE id=?",[id]);
  if(!old||old.status!=='aktif')return err('Album tidak tersedia/aktif.',404);
  if(old.category===category)return ok({id,category,unchanged:true});
  const auditId='audit:bank-album-category:'+crypto.randomUUID();
  try{await env.DB.batch([
   env.DB.prepare("UPDATE albums SET category=? WHERE id=? AND status='aktif'").bind(category,id),
   env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json) VALUES(?,?,'banksampah','update_album_category','albums',?,?,?,?)")
   .bind(auditId,who.id,id,'Kategori album diperbarui',JSON.stringify({category:old.category}),JSON.stringify({category}))
  ])}catch(e){return err('Gagal memperbarui kategori album.',409)}
  return ok({id,category,updated:true});
}
__name(bankAlbumCategoryUpdate,'bankAlbumCategoryUpdate');
async function bankAlbumDetailsUpdate(request,env,who){
  if(env.BANK_WRITE_ENABLED!=='true')return err('Pengelolaan album Bank Sampah masih terkunci.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const id=String(p.id||'').trim(),title=String(p.title||'').trim(),category=String(p.category||'').trim(),
    eventOn=p.eventOn?String(p.eventOn):null,description=p.description?String(p.description).trim():null,
    visibility=String(p.visibility||'publik');
  if(!id||id.length>128||title.length<3||title.length>200||category.length<2||category.length>100||
    eventOn&&!validDate(eventOn)||description&&description.length>2500||
    !['publik','privat'].includes(visibility))return err('Data album tidak valid.',400);
  const old=await one(env.DB,"SELECT id,title,category,event_on,description,visibility,status FROM albums WHERE id=?",[id]);
  if(!old||old.status!=='aktif')return err('Album tidak ditemukan atau tidak aktif.',404);
  const after={title,category,event_on:eventOn,description,visibility};
  if(Object.entries(after).every(([k,v])=>String(v??'')===String(old[k]??'')))return ok({id,unchanged:true});
  try{await env.DB.batch([
    env.DB.prepare("UPDATE albums SET title=?,category=?,event_on=?,description=?,visibility=? WHERE id=? AND status='aktif'")
      .bind(title,category,eventOn,description,visibility,id),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json) VALUES(?,?,'banksampah','update_album_details','albums',?,?,?,?)")
      .bind('audit:bank-album:'+crypto.randomUUID(),who.id,id,'Perbaikan detail album',JSON.stringify(old),JSON.stringify(after))
  ])}catch(e){return err('Perubahan album tidak berhasil disimpan.',409)}
  return ok({id,updated:true});
}
__name(bankAlbumDetailsUpdate,'bankAlbumDetailsUpdate');
async function bankProgressUpdate(request,env,who){
  if(env.BANK_WRITE_ENABLED!=='true')return err('Pengelolaan perkembangan Bank Sampah masih terkunci.',503);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const id=String(p.id||''),date=String(p.date||''),title=String(p.title||'').trim(),stage=String(p.stage||'').trim();
  const description=String(p.description||'').trim(),status=String(p.status||'').trim();
  const next=p.nextStep?String(p.nextStep).trim():null,publicVisible=p.publicVisible===false?0:1;
  const photo=String(p.photoUrl||'').trim();
  if(!id||id.length>150||!validDate(date)||title.length<3||title.length>160||stage.length>100||
     description.length>4000||status.length<2||status.length>100||next&&next.length>1500||
     (photo&&(!urlSafe(photo)||photo.length>2000)))
    return err('Perkembangan atau URL foto HTTPS tidak valid.',400);
  const old=await one(env.DB,`SELECT p.id,p.happened_on,p.title,p.stage,p.description,p.status,p.next_step,p.public_visible,
    pm.photo_url AS photoUrl FROM progress_entries p
    LEFT JOIN bank_progress_photos pm ON pm.progress_id=p.id WHERE p.id=?`,[id]);
  if(!old)return err('Perkembangan tidak ditemukan.',404);
  const auditId='audit:bank-progress-edit:'+crypto.randomUUID();
  const statements=[
    env.DB.prepare('UPDATE progress_entries SET happened_on=?,title=?,stage=?,description=?,status=?,next_step=?,public_visible=? WHERE id=?')
      .bind(date,title,stage,description,status,next,publicVisible,id)
  ];
  if(photo){
    statements.push(env.DB.prepare(`INSERT INTO bank_progress_photos(progress_id,photo_url,updated_at)
      VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(progress_id)
      DO UPDATE SET photo_url=excluded.photo_url,updated_at=CURRENT_TIMESTAMP`).bind(id,photo));
  }else{
    statements.push(env.DB.prepare("DELETE FROM bank_progress_photos WHERE progress_id=?").bind(id));
  }
  statements.push(env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json) VALUES(?,?,'banksampah','update_progress','progress_entries',?,?,?,?)")
    .bind(auditId,who.id,id,'Perkembangan diperbarui',JSON.stringify(old),
      JSON.stringify({date,title,stage,description,status,nextStep:next,publicVisible,photoUrl:photo})));
  try{await env.DB.batch(statements)}catch{return err('Gagal memperbarui perkembangan atau tautan foto.',409)}
  return ok({id,updated:true,photoUrl:photo||null});
}
__name(bankProgressUpdate,'bankProgressUpdate');
async function createBankProgress(request, env) {
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const date=String(p.date||''),title=String(p.title||'').trim(),stage=String(p.stage||'').trim();
  const description=String(p.description||'').trim(),status=String(p.status||'').trim();
  const next=p.nextStep?String(p.nextStep).trim():null,publicVisible=p.publicVisible===false?0:1;
  const photo=String(p.photoUrl||'').trim();
  if(!validDate(date)||title.length<3||title.length>160||stage.length>100||
     description.length>4000||status.length<2||status.length>100||next&&next.length>1500||
     (photo&&(!urlSafe(photo)||photo.length>2000)))
    return err('Perkembangan atau URL foto HTTPS tidak valid.',400);
  const id='progress:api:'+crypto.randomUUID();
  const statements=[
    env.DB.prepare("INSERT INTO progress_entries(id,happened_on,title,stage,description,status,next_step,public_visible) VALUES(?,?,?,?,?,?,?,?)")
      .bind(id,date,title,stage,description,status,next,publicVisible)
  ];
  if(photo)statements.push(env.DB.prepare("INSERT INTO bank_progress_photos(progress_id,photo_url) VALUES(?,?)").bind(id,photo));
  try{await env.DB.batch(statements)}catch{return err('Gagal menyimpan perkembangan dan fotonya; tidak ada catatan sebagian.',409)}
  return ok({id,photoSaved:!!photo},201);
}
__name(createBankProgress, "createBankProgress");
async function addBankMedia(request, env, who) {
  if (!env.PHOTOS) return err("R2 belum terhubung.", 503);
  const albumId = new URL(request.url).searchParams.get("albumId");
  if (!albumId || albumId.length > 128) return err("Album tidak valid.", 400);
  const album = await one(env.DB, "SELECT id,status FROM albums WHERE id=? AND status='aktif'", [albumId]);
  if (!album) return err("Album tidak ditemukan.", 404);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 5 * 1024 * 1024) return err("Foto maksimal 5 MB.", 413);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength < 12 || bytes.byteLength > 5 * 1024 * 1024) return err("Ukuran foto tidak valid.", 400);
  const buf = new Uint8Array(bytes);
  let extension, type;
  if (buf[0] === 255 && buf[1] === 216 && buf[2] === 255) {
    extension = "jpg";
    type = "image/jpeg";
  } else if (buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10) {
    extension = "png";
    type = "image/png";
  } else if (String.fromCharCode(...buf.slice(0, 4)) === "RIFF" && String.fromCharCode(...buf.slice(8, 12)) === "WEBP") {
    extension = "webp";
    type = "image/webp";
  } else return err("Unggah JPG, PNG atau WebP.", 415);
  const id = "media:api:" + crypto.randomUUID(), key = "albums/" + albumId.replace(/[^a-zA-Z0-9_-]/g, "_") + "/" + crypto.randomUUID() + "." + extension;
  await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: type } });
  try {
    await env.DB.prepare("INSERT INTO album_media(id,album_id,media_type,storage_key,caption,status) VALUES(?,?,'foto',?,?,'aktif')").bind(id, albumId, key, null).run();
  } catch {
    await env.PHOTOS.delete(key).catch(() => {
    });
    return err("Gagal menyimpan metadata foto.", 409);
  }
  return ok({ id, albumId, mediaUrl: "/api/v2/public/bank/media/" + encodeURIComponent(id) }, 201);
}
__name(addBankMedia, "addBankMedia");
var contentModel = {
  agenda: { table: "portal_agenda", fields: { title: "text", starts_on: "date", ends_on: "date", event_time: "time", location: "text", description: "long", image_ref: "url", status: "text", visibility: "visibility", sort_order: "order" }, required: ["title"] },
  banners: { table: "portal_banners", fields: { title: "text", image_ref: "url", target_url: "urlOrAnchor", sort_order: "order", active: "bool" }, required: ["image_ref"] },
  projects: { table: "portal_project_cards", fields: { title: "text", description: "long", image_ref: "url", target_url: "urlOrAnchor", sort_order: "order", active: "bool", project_kind: "projectKind", fund_source: "text", fund_target_rp: "fundTarget", linked_key: "text", display_source: "text", photo_source: "text", display_fields: "text", finance_source: "text" }, required: ["title"] },
  inventory: { table: "portal_inventory", fields: { name: "text", description: "long", quantity: "quantity", unit: "text", photo_ref: "url", category: "text", visibility: "visibility" }, required: ["name"] },
  meetings: { table: "portal_meeting_records", fields: { title: "text", meeting_on: "date", summary: "long", document_ref: "url", visibility: "visibility" }, required: ["title"] },
  documentation: { table: "portal_documentation", fields: { event_on: "date", title: "text", description: "long", drive_url: "url", category: "text", sort_order: "order", visibility: "visibility", active: "bool" }, required: ["title"] },
  arisan: { table: "portal_arisan_schedule", fields: {period_on:"date",host_name:"text",status:"text"}, required:["period_on","host_name"] },
  jersey: { table: "portal_jersey_orders", fields: {group_key:"text",package_type:"text",sort_order:"order",resident:"text",sleeves:"text",size:"text",printed_name:"text",back_name:"text",back_number:"text",payment_status:"text",nominal_rp:"order",method:"text"}, required:["group_key","resident"] }
};
var contentPath = "/api/v2/admin/content/";
function normalizeContent(type, v) {
  if (v === void 0 || v === null || v === "") return null;
  if (type === "bool") return v === true || v === 1 || v === "1" ? 1 : 0;
  if (type === "projectKind") {
    const choice=String(v||"informasi").trim().toLowerCase();
    if(!["informasi","kas","penggalangan","pesanan","portal"].includes(choice))throw Error("Jenis proyek tidak dikenal.");
    return choice;
  }
  if (type === "fundTarget") {
    const n=Number(v||0);
    if(!Number.isSafeInteger(n)||n<0||n>100000000000)throw Error("Target dana harus rupiah bulat yang valid.");
    return n;
  }
  if (type === "order" || type === "quantity") {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 1e7 || type === "order" && !Number.isInteger(n)) throw Error("Angka tidak valid.");
    return n;
  }
  if (typeof v !== "string") throw Error("Kolom teks harus berupa teks.");
  const t = v.trim(), max = type === "long" ? 5e3 : 500;
  if (t.length > max) throw Error("Teks terlalu panjang.");
  if (type === "date" && !validDate(t)) throw Error("Tanggal harus YYYY-MM-DD.");
  if (type === "time" && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)) throw Error("Jam harus HH:mm (WIB).");
  if (type === "visibility" && !["publik", "privat"].includes(t)) throw Error("Visibilitas tidak valid.");
  if (type === "url" && t && !/^https:\/\//i.test(t)) throw Error("Gunakan tautan HTTPS, misalnya Google Drive.");
  if (type === "urlOrAnchor" && t && !/^https:\/\//i.test(t) && !/^#[a-zA-Z0-9_-]+$/.test(t) && !/^\/(?!\/)[a-zA-Z0-9_/#?=&%.-]*$/.test(t)) throw Error("Tautan target tidak valid.");
  return t || null;
}
__name(normalizeContent, "normalizeContent");
// Atomic, audited destination change for documentation and inventory.
async function transferF4Content(request,env,who){
 const denied=superadmin(who);if(denied)return denied;
 if(env.BANK_WRITE_ENABLED!=='true')return err('Pengelolaan Bank Sampah belum aktif.',503);
 let p;try{p=await body(request)}catch(e){return err(e.message,400)}
 const kind=String(p.kind||''),source=String(p.source||''),dest=String(p.destination||''),id=String(p.id||''),
       v=p.values||{},db=env.DB;
 if(!['documentation','inventory'].includes(kind)||!['portal','bank-sampah'].includes(source)||
 !['portal','bank-sampah'].includes(dest)||!id||id.length>128||!v||typeof v!=='object'||Array.isArray(v))return err('Pemindahan tidak valid.',400);
 if(kind==='inventory'&&env.BANK_INVENTORY_WRITE_ENABLED!=='true')return err('Pengelolaan inventaris Bank Sampah belum aktif.',503);
 const title=String(v.title||'').trim(),name=String(v.name||'').trim(),
 desc=String(v.description||'').trim(),cat=String(v.category||'Lainnya').trim(),
 date=String(v.event_on||''),url=String(v.url||'').trim(),vis=String(v.visibility||'publik'),
 qty=Number(v.quantity),unit=String(v.unit||'unit').trim(),sort=Number(v.sort_order||0),
 location=String(v.location||'').trim();
 if(!['publik','privat'].includes(vis)||cat.length>100||desc.length>2000||
 (url&&(!urlSafe(url)||url.length>2000)))return err('Isian tidak valid.',400);
 if(kind==='documentation'&&(!title||title.length>200||date&&!validDate(date)||!Number.isInteger(sort)||sort<0||sort>1e7))
 return err('Data dokumentasi tidak valid.',400);
 if(kind==='inventory'&&(!name||name.length>160||!Number.isFinite(qty)||qty<=0||qty>1e6||
 Math.round(qty*1000)!==qty*1000||!unit||unit.length>40||location.length>100))return err('Data inventaris tidak valid.',400);
 const table=kind==='documentation'?(source==='portal'?'portal_documentation':'albums'):
 (source==='portal'?'portal_inventory':'inventory');
 const old=await one(db,'SELECT * FROM '+table+' WHERE id=?',[id]);
 if(!old)return err('Data asal tidak ditemukan. Muat ulang daftar.',404);
 if(source==='portal'&&kind==='documentation'&&
  Number(old.active)===0&&/^Pindah Bank Sampah\s*[:/]/i.test(String(old.category||'')))
  return err('Dokumentasi ini sudah dipindahkan. Muat ulang daftar.',409);
 if(source==='portal'&&kind==='inventory'&&
  /^Pindah Bank Sampah\s*[:/]/i.test(String(old.category||'')))
  return err('Inventaris ini sudah dipindahkan. Muat ulang daftar.',409);
 if(source==='bank-sampah'&&kind==='documentation'&&
  (old.status!=='aktif'||/^Portal Utama\s*[:/]/i.test(String(old.category||''))))
  return err('Album ini sudah dipindahkan atau diarsipkan.',409);
 if(source==='bank-sampah'&&kind==='inventory'&&Number(old.active)!==1)
  return err('Inventaris ini sudah dipindahkan atau dinonaktifkan.',409);
 const q=[];
 const audit=(action,newId)=>db.prepare('INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)')
 .bind('audit:'+crypto.randomUUID(),who.id,'portal_content',action,table,id,JSON.stringify(old),JSON.stringify({destination:dest,targetId:newId,values:v}));
 if(source===dest){
  if(kind!=='inventory'||source!=='bank-sampah')return err('Gunakan penyimpanan editor biasa.',400);
  q.push(db.prepare("UPDATE inventory SET name=?,quantity=?,unit=?,location=?,condition=? WHERE id=? AND category='bank_sampah' AND active=1")
   .bind(name,qty,unit,location||null,(cat?'Kategori: '+cat+'\n':'')+desc,id));
  if(url){
   const media=await one(db,'SELECT inventory_id FROM inventory_external_media WHERE inventory_id=? LIMIT 1',[id]);
   q.push(media?db.prepare('UPDATE inventory_external_media SET external_url=? WHERE inventory_id=?').bind(url,id):
    db.prepare("INSERT INTO inventory_external_media(inventory_id,external_url,source_system,source_sheet,source_row_key) VALUES(?,?,'api_v2','bank_inventory_edit',?)")
    .bind(id,url,'edit_'+crypto.randomUUID()));
  }
  q.push(audit('edit_inventory',id));
  try{await db.batch(q)}catch{return err('Gagal memperbarui inventaris.',409)}
  return ok({id,updated:true});
 }
 let next=kind+':move:'+crypto.randomUUID();
 if(kind==='documentation'&&source==='portal'){
  const exists=await one(db,"SELECT id FROM albums WHERE id=? AND status='aktif'",[id]);
  if(exists)next=id;
  const bankCat='Bank Sampah: '+cat.replace(/^Bank Sampah\s*[:/]\s*/i,'');
  const folder=/drive\.google\.com\/drive\/folders\//i.test(url);
  const description=(desc+(folder&&url?'\nTautan folder: '+url:'')).trim();
  if(description.length>2500)return err('Deskripsi terlalu panjang.',400);
  q.push(exists?db.prepare('UPDATE albums SET title=?,category=?,event_on=?,description=?,visibility=? WHERE id=?')
    .bind(title,bankCat,date||null,description||null,vis,id):
   db.prepare("INSERT INTO albums(id,title,category,event_on,description,visibility,status) VALUES(?,?,?,?,?,?,'aktif')")
    .bind(next,title,bankCat,date||null,description||null,vis));
  if(url&&!folder)q.push(db.prepare("INSERT INTO album_media(id,album_id,media_type,external_url,caption,sort_order,status) VALUES(?,?,?,?,?,0,'aktif')")
   .bind('media:move:'+crypto.randomUUID(),next,/\.(mp4|webm)(\?|$)|youtu|youtube/i.test(url)?'video':'foto',url,title));
  q.push(db.prepare("UPDATE portal_documentation SET category=?,visibility='privat',active=0 WHERE id=?")
   .bind('Pindah Bank Sampah: '+cat,id));
 }else if(kind==='documentation'){
  const exists=await one(db,'SELECT id FROM portal_documentation WHERE id=?',[id]);
  if(exists)next=id;
  const media=await one(db,"SELECT external_url FROM album_media WHERE album_id=? AND status='aktif' ORDER BY sort_order,id LIMIT 1",[id]);
  const link=url||String(media?.external_url||'');
  q.push(exists?db.prepare('UPDATE portal_documentation SET title=?,event_on=?,description=?,drive_url=?,category=?,sort_order=?,visibility=?,active=1 WHERE id=?')
   .bind(title,date||null,desc||null,link||null,cat,sort,vis,id):
   db.prepare('INSERT INTO portal_documentation(id,event_on,title,description,drive_url,category,sort_order,visibility,active) VALUES(?,?,?,?,?,?,?,?,1)')
   .bind(next,date||null,title,desc||null,link||null,cat,sort,vis));
  q.push(db.prepare("UPDATE albums SET category=?,visibility='privat' WHERE id=?").bind('Portal Utama: '+cat,id));
 }else if(source==='portal'){
  q.push(db.prepare("INSERT INTO inventory(id,name,quantity,unit,category,location,condition,active) VALUES(?,?,?,?,'bank_sampah',?,?,1)")
   .bind(next,name,qty,unit,location||null,(cat?'Kategori: '+cat+'\n':'')+desc));
  if(url)q.push(db.prepare("INSERT INTO inventory_external_media(inventory_id,external_url,source_system,source_sheet,source_row_key) VALUES(?,?,'api_v2','portal_inventory_move',?)")
   .bind(next,url,'move_'+crypto.randomUUID()));
  q.push(db.prepare("UPDATE portal_inventory SET category=?,visibility='privat' WHERE id=?").bind('Pindah Bank Sampah: '+cat,id));
 }else{
  const media=await one(db,'SELECT external_url FROM inventory_external_media WHERE inventory_id=? LIMIT 1',[id]);
  q.push(db.prepare('INSERT INTO portal_inventory(id,name,description,quantity,unit,photo_ref,category,visibility) VALUES(?,?,?,?,?,?,?,?)')
    .bind(next,name,desc||String(old.condition||''),qty,unit,url||media?.external_url||null,cat,vis));
  q.push(db.prepare('UPDATE inventory SET active=0 WHERE id=?').bind(id));
 }
 q.push(audit('transfer_'+kind,next));
 try{await db.batch(q)}catch{return err('Pemindahan gagal. Data asal tetap utuh.',409)}
 return ok({id:next,sourceId:id,moved:true});
}
__name(transferF4Content,'transferF4Content');
// Rounds use new, stable ID prefixes; existing IDs and rows are untouched.
// An unprefixed schedule belongs to the original round (1).
function f4ArisanRound(id){
 const m=String(id||'').match(/^arisan:round:(\d+):/);
 return m?Number(m[1]):1;
}
function f4ArisanMonthAt(month,offset){
 const d=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7))-1+offset,1));
 return d.toISOString().slice(0,10);
}
async function f4ArisanRows(db){return list(db,"SELECT * FROM portal_arisan_schedule ORDER BY period_on,id")}
function f4ArisanSlotProblem(rows,round,date,except=''){
 const month=date.slice(0,7);
 for(const row of rows){
  if(row.id===except||!row.period_on)continue;
  const existing=String(row.period_on).slice(0,7),other=f4ArisanRound(row.id);
  if(existing===month)return 'Bulan ini sudah memiliki jadwal arisan.';
  if(other<round&&existing>=month||other>round&&existing<=month)return 'Jadwal tidak boleh melampaui batas putaran lain.';
 }
 return '';
}
async function f4CreateArisanRound(db,who,payload){
 const start=String(payload.startMonth||''),names=payload.participants;
 if(!validMonth(start)||!Array.isArray(names)||names.length<1||names.length>100)return err('Pilih bulan mulai dan 1–100 peserta.',400);
 const participants=names.map(n=>typeof n==='string'?n.trim():'');
 if(participants.some(n=>!n||n.length>150||/[\x00-\x1f]/.test(n)))return err('Nama peserta harus terisi (maksimal 150 karakter).',400);
 const keys=participants.map(n=>n.toLocaleLowerCase('id-ID').replace(/\s+/g,' '));
 if(new Set(keys).size!==keys.length)return err('Ada peserta yang tercatat dua kali. Periksa daftar.',400);
 const rows=await f4ArisanRows(db);
 const last=rows.length?Math.max(...rows.map(r=>f4ArisanRound(r.id))):0;
 const lastMonth=rows.reduce((m,r)=>String(r.period_on||'').slice(0,7)>m?String(r.period_on).slice(0,7):m,'');
 // Require the same snapshot the editor loaded. A duplicate submission or a
 // second admin creating the next round cannot silently append another cycle.
 if(Number(payload.previousRound)!==last||String(payload.previousLastMonth||'')!==lastMonth)return err('Jadwal sudah berubah. Muat ulang daftar sebelum membuat putaran.',409);
 if(lastMonth&&start<=lastMonth)return err('Mulai setelah bulan terakhir putaran lama: '+lastMonth+'.',400);
 const round=last+1;
 const next=participants.map((host_name,i)=>({id:'arisan:round:'+round+':'+(i+1),period_on:f4ArisanMonthAt(start,i),host_name,status:'Belum'}));
 if(next.some(r=>!validMonth(r.period_on.slice(0,7))))return err('Tahun jadwal di luar batas.',400);
 // The first insert also checks the last month inside the atomic batch. If
 // another schedule was added after the read, the existing primary key makes
 // the transaction fail rather than silently creating overlapping months.
 const statements=next.map((r,i)=>i===0?
  db.prepare("INSERT INTO portal_arisan_schedule(id,period_on,host_name,status) VALUES(COALESCE((SELECT id FROM portal_arisan_schedule WHERE substr(period_on,1,7)>? ORDER BY period_on DESC,id LIMIT 1),?),?,?,?)").bind(lastMonth,r.id,r.period_on,r.host_name,r.status):
  db.prepare("INSERT INTO portal_arisan_schedule(id,period_on,host_name,status) VALUES(?,?,?,?)").bind(r.id,r.period_on,r.host_name,r.status));
 statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind('audit:'+crypto.randomUUID(),who.id,'portal_content','create_round','portal_arisan_schedule','arisan:round:'+round,null,JSON.stringify({round,startMonth:start,rows:next})));
 try{await db.batch(statements)}catch(e){return err('Putaran belum dibuat. Muat ulang untuk memastikan jadwal; data lama tetap utuh.',409)}
 return ok({round,created:next.length},201);
}

const F4_AGENDA_UPLOAD_FOLDER="1QelR9uQ3_ejlZtSPqVOdJEaA5Pcg56oK";
const F4_AGENDA_PHOTO_ROOT="https://api.flamboyan4.web.id/api/v2/portal/agenda-photo?id=";
const f4AgendaPhotoId=id=>/^[A-Za-z0-9_-]{12,110}$/.test(String(id||""));
function f4AgendaPhotoMime(raw){
 const bytes=new Uint8Array(raw);
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return "image/jpeg";
 if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return "image/png";
 if(String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP")return "image/webp";
 return "";
}
async function f4AgendaPhotoSave(request,env,who,url){
 const denied=superadmin(who);if(denied)return denied;
 if(!f4GalleryDriveReady(env))return err("Penyimpanan Google Drive belum diaktifkan.",503);
 if(Number(request.headers.get("content-length")||0)>6*1024*1024)return err("Ukuran foto maksimal 5 MB.",413);
 let payload,file;
 try{
  const multipart=await request.formData(),raw=String(multipart.get("payload")||"");
  if(raw.length>20000)return err("Data agenda terlalu besar.",413);
  payload=JSON.parse(raw);file=multipart.get("photo");
 }catch{return err("Data unggahan tidak valid.",400)}
 if(!payload||!["save","create"].includes(payload.action)||!payload.values||typeof payload.values!=="object"||Array.isArray(payload.values)||!file||typeof file.arrayBuffer!=="function")return err("Data agenda atau foto tidak valid.",400);
 if(file.size<100||file.size>5*1024*1024)return err("Ukuran foto tidak valid (maksimal 5 MB).",413);
 const raw=await file.arrayBuffer(),mime=f4AgendaPhotoMime(raw);
 if(!mime)return err("Foto harus JPG, PNG, atau WebP.",415);
 let token,id;
 const rollback=async()=>{if(id)try{await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(id)+"?supportsAllDrives=true",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({trashed:true})})}catch{}};
 try{
  token=await f4GalleryDriveToken(env);
  const folder=await f4GalleryDriveRequest(token,"files/"+F4_AGENDA_UPLOAD_FOLDER+"?fields=id,mimeType,trashed,capabilities(canAddChildren)&supportsAllDrives=true");
  if(folder.trashed||folder.mimeType!=="application/vnd.google-apps.folder")return err("Folder Undangan Warga tidak tersedia.",409);
  if(folder.capabilities?.canAddChildren!==true)return err("Akun Google tidak memiliki izin unggah ke Undangan Warga.",403);
  const ext={"image/jpeg":".jpg","image/png":".png","image/webp":".webp"}[mime];
  const name=(String(file.name||"Undangan").replace(/[<>/\\\x00-\x1f]/g,"_").replace(/\.[^.]+$/,"").trim().slice(0,100)||"Undangan")+ext;
  const boundary="f4_agenda_"+crypto.randomUUID().replace(/-/g,"");
  const metadata={name,parents:[F4_AGENDA_UPLOAD_FOLDER],mimeType:mime};
  const multipart=new Blob(["--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n",JSON.stringify(metadata),"\r\n","--"+boundary+"\r\nContent-Type: "+mime+"\r\n\r\n",raw,"\r\n--"+boundary+"--\r\n"]);
  const response=await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,parents",{method:"POST",headers:{"authorization":"Bearer "+token,"content-type":"multipart/related; boundary="+boundary},body:multipart});
  const uploaded=await response.json().catch(()=>({}));
  if(!response.ok||!f4AgendaPhotoId(uploaded.id))return err("Google Drive gagal menerima foto undangan.",502);
  id=uploaded.id;
  if(!uploaded.parents?.includes(F4_AGENDA_UPLOAD_FOLDER)){await rollback();return err("Folder unggahan tidak sesuai.",502)}
  payload.values.image_ref=F4_AGENDA_PHOTO_ROOT+encodeURIComponent(id);
  const headers=new Headers(request.headers);headers.set("content-type","application/json");headers.delete("content-length");
  const inner=new Request(request.url,{method:"POST",headers,body:JSON.stringify(payload)});
  const saved=await handleAdminContent(inner,env,who,url);
  if(!saved.ok)await rollback();
  return saved;
 }catch{await rollback();return err("Foto undangan belum berhasil disimpan. Periksa koneksi dan izin Google Drive.",502)}
}
async function f4AgendaPhotoRead(env,who,url){
 const id=String(url.searchParams.get("id")||"");
 if(!f4AgendaPhotoId(id))return err("Foto tidak ditemukan.",404);
 const row=await one(env.DB,"SELECT visibility FROM portal_agenda WHERE image_ref=? AND (visibility='publik' OR ?=1) LIMIT 1",[F4_AGENDA_PHOTO_ROOT+encodeURIComponent(id),who?.role==="superadmin"?1:0]);
 if(!row)return err("Foto tidak tersedia.",404);
 try{
  const token=await f4GalleryDriveToken(env);
  const response=await fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(id)+"?alt=media&supportsAllDrives=true",{headers:{authorization:"Bearer "+token}});
  const mime=(response.headers.get("content-type")||"").split(";")[0].trim();
  if(!response.ok||!["image/jpeg","image/png","image/webp"].includes(mime))return err("Foto tidak tersedia.",404);
  return new Response(response.body,{headers:{"content-type":mime,"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
 }catch{return err("Foto undangan tidak dapat dimuat.",502)}
}
async function handleAdminContent(request, env, who, url) {
  const denied = superadmin(who);
  if (denied) return denied;
  const kind = url.pathname.slice(contentPath.length), model = contentModel[kind], db = env.DB;
  if (!model && !["tariffs", "settings", "obligations"].includes(kind)) return err("Jenis data tidak dikenal.", 404);
  if (request.method === "GET") {
    if (model) {
      const order = kind === "arisan" ? "period_on ASC,id" : kind === "jersey" ? "group_key,sort_order,id" : kind === "agenda" ? "starts_on DESC,id DESC" : kind === "documentation" ? "event_on DESC,id DESC" : kind === "inventory" ? "rowid DESC" : kind === "meetings" ? "meeting_on DESC,id DESC" : "sort_order,id";
      const rows = kind==="arisan"?await f4ArisanRows(db):await list(db, "SELECT * FROM " + model.table + " ORDER BY " + order + " LIMIT 500");
      return ok({ data: rows, kind });
    }
    if (kind === "tariffs") return ok({ data: (await list(db, "SELECT contribution_type,amount_rp,active,updated_at FROM bookkeeping_contribution_tariffs ORDER BY contribution_type")).map(row => row.contribution_type === "KEBERSIHAN" ? {...row, amount_rp:f4CleaningRate(f4CurrentIuranMonth())} : row) });
    if (kind === "settings") return ok({ data: await list(db, "SELECT setting_key,setting_value,description FROM app_settings WHERE setting_key IN ('TANGGAL_SETOR_RT','BATAS_PERIODE_KAS')") });
    const payers=await list(db,"SELECT p.id AS payer_id,p.display_name AS nama,h.house_code AS rumah,p.active,COALESCE(pro.keterangan,'') AS keterangan FROM bookkeeping_payers p JOIN households h ON h.id=p.household_id LEFT JOIN resident_directory_profiles pro ON pro.payer_id=p.id WHERE p.payer_type='warga' ORDER BY h.house_code");
    const versions=await list(db,"SELECT payer_id,effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan FROM bookkeeping_payer_obligation_periods ORDER BY payer_id,effective_from LIMIT 10000");
    const grouped=new Map();
    for(const v of versions){const id=String(v.payer_id);if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(v)}
    const keys=["qty_iuran_bulanan","qty_kebersihan","qty_kas_lorong","qty_arisan"];
    return ok({ data:payers.map(p=>{
      const entries=grouped.get(String(p.payer_id))||[];
      const latest=entries.at(-1)||null;
      // Tabel master menampilkan aturan terbaru untuk setoran BELUM dicatat.
      // Aturan periode yang sudah dibayar tetap dicari dari versi historis.
      const result={...p,obligation_rule:"unrecorded_payments"};
      for(const k of keys)result[k]=Number(latest?.[k]||0);
      return result;
    }) });
  }
  if (request.method !== "POST") return err("Metode tidak didukung.", 405);
  const origin = request.headers.get("origin") || "";
  if (origin && !["https://flamboyan4.web.id", "https://www.flamboyan4.web.id"].includes(origin)) return err("Asal permintaan tidak diizinkan.", 403);
  if(kind==="agenda"&&/^multipart\/form-data\b/i.test(request.headers.get("content-type")||""))return f4AgendaPhotoSave(request,env,who,url);
  let payload;
  try {
    payload = await body(request);
  } catch (e) {
    return err(e.message, 400);
  }
  const action = String(payload.action || "save"), id = String(payload.id || "");
  if (id.length > 150) return err("ID terlalu panjang.", 400);
  if(kind==="arisan"&&action==="create_round")return f4CreateArisanRound(db,who,payload);
  if(action==="delete"){
    if(!model)return err("Data acuan tidak boleh dihapus melalui editor konten.",403);
    if(!id)return err("ID konten wajib diisi.",400);
    const before=await one(db,"SELECT * FROM "+model.table+" WHERE id=?",[id]);
    if(!before)return err("Konten tidak ditemukan; muat ulang daftar.",404);
    // Project is presentation/configuration only. Archive instead of deleting money/order records.
    if(kind==="projects"){
      await db.batch([
        db.prepare("UPDATE portal_project_cards SET active=0 WHERE id=?").bind(id),
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
          .bind("audit:"+crypto.randomUUID(),who.id,"portal_content","archive","portal_project_cards",id,JSON.stringify(before),JSON.stringify({...before,active:0}))
      ]);
      return ok({id,archived:true});
    }
    try{
      await db.batch([
        db.prepare("DELETE FROM "+model.table+" WHERE id=?").bind(id),
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
          .bind("audit:"+crypto.randomUUID(),who.id,"portal_content","delete",model.table,id,JSON.stringify(before),null)
      ]);
    }catch(e){return err("Konten memiliki referensi terkait atau tidak dapat dihapus. Data tetap utuh.",409)}
    return ok({id,deleted:true});
  }
  if (!["save", "create"].includes(action) && !(kind === "obligations" && ["add_payer","update_note"].includes(action))) return err("Aksi tidak diizinkan.", 400);
  if (kind === "tariffs") {
    const tariff = String(payload.contribution_type || ""), amount = Number(payload.amount_rp);
    if (!["IURAN_BULANAN", "KEBERSIHAN", "KAS_LORONG", "ARISAN"].includes(tariff) || !Number.isSafeInteger(amount) || amount < 0 || amount > 5e6) return err("Tarif tidak valid.", 400);
    if (tariff === "KEBERSIHAN") return err("Tarif Kebersihan mengikuti periode: Rp20.000 sampai November 2026, Rp25.000 mulai Desember 2026.",409);
    const before = await one(db, "SELECT * FROM bookkeeping_contribution_tariffs WHERE contribution_type=?", [tariff]);
    if (!before) return err("Tarif tidak ditemukan.", 404);
    await db.batch([
      db.prepare("UPDATE bookkeeping_contribution_tariffs SET amount_rp=?,updated_at=CURRENT_TIMESTAMP WHERE contribution_type=?").bind(amount, tariff),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:" + crypto.randomUUID(), who.id, "master_pembukuan", "ubah_tarif", "bookkeeping_contribution_tariffs", tariff, JSON.stringify(before), JSON.stringify({ amount_rp: amount }))
    ]);
    return ok({ id: tariff });
  }
  if (kind === "settings") {
    const key = String(payload.setting_key || ""), value2 = Number(payload.setting_value);
    if (!["TANGGAL_SETOR_RT", "BATAS_PERIODE_KAS"].includes(key) || !Number.isSafeInteger(value2) || value2 < 1 || value2 > 31) return err("Pengaturan tanggal harus 1 sampai 31.", 400);
    const before = await one(db, "SELECT * FROM app_settings WHERE setting_key=?", [key]);
    await db.batch([
      db.prepare("INSERT INTO app_settings(setting_key,setting_value,description,updated_at,updated_by) VALUES(?,?,?,CURRENT_TIMESTAMP,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP,updated_by=excluded.updated_by").bind(key, String(value2), key === "TANGGAL_SETOR_RT" ? "Tanggal Setor RT" : "Batas Periode Kas", who.id),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:" + crypto.randomUUID(), who.id, "master_pembukuan", "ubah_aturan", "app_settings", key, JSON.stringify(before), JSON.stringify({ setting_value: value2 }))
    ]);
    return ok({ id: key });
  }
  if (kind === "obligations") {
    if(action==="update_note"){
      const payerId=String(payload.payer_id||"").trim();
      const remark=String(payload.keterangan??"").trim();
      if(!payerId||payerId.length>150||remark.length>500)
        return err("ID pembayar atau keterangan tidak valid (maksimal 500 karakter).",400);
      const found=await one(db,"SELECT id FROM bookkeeping_payers WHERE id=? AND payer_type='warga'",[payerId]);
      if(!found)return err("Pembayar tidak ditemukan.",404);
      const previous=await one(db,"SELECT keterangan FROM resident_directory_profiles WHERE payer_id=?",[payerId]);
      await db.batch([
        db.prepare("INSERT INTO resident_directory_profiles(payer_id,status_tinggal,status_aktif,nomor_hp,keterangan) VALUES(?,NULL,'Ya',NULL,?) ON CONFLICT(payer_id) DO UPDATE SET keterangan=excluded.keterangan").bind(payerId,remark||null),
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:"+crypto.randomUUID(),who.id,"master_pembukuan","ubah_keterangan_pembayar","resident_directory_profiles",payerId,JSON.stringify(previous),JSON.stringify({keterangan:remark}))
      ]);
      return ok({id:payerId,keterangan:remark});
    }
    const nextMonth=f4NextIuranMonth();
    const nowMonth=f4CurrentIuranMonth();
    const effective=String(payload.effective_from||"").trim();
    // Aksi edit tidak lagi memilih bulan; versi terbaru untuk periode tanpa
    // alokasi pembayaran aktif. Tanggal hanya penanda versi internal.
    let effectiveFrom=action==="add_payer"
      ?(/^(20\d{2})-(0[1-9]|1[0-2])$/.test(effective)?effective+"-01":nowMonth)
      :nextMonth;
    if(action==="add_payer"&&effectiveFrom<nowMonth)
      return err("Pembayar baru tidak bisa berlaku mundur sebelum bulan berjalan.",409);
    if(action!=="add_payer"&&action!=="save")
      return err("Aksi kewajiban tidak dikenal.",400);
    if (action === "add_payer") {
      // A TPQ or other payer can pay iuran without becoming a Bank Sampah
      // member or receiving a login. Never alter an existing resident's identity.
      const householdId = String(payload.household_id || "").trim();
      const name = String(payload.nama || "").trim();
      const remark=String(payload.keterangan??"").trim();
      const keys = ["qty_iuran_bulanan", "qty_kebersihan", "qty_kas_lorong", "qty_arisan"];
      const vals = keys.map(k => Number(payload[k]));
      if (!householdId || householdId.length > 120 || !name || name.length > 160 ||
          /[\x00-\x1F\x7F]/.test(name))
        return err("Pilih rumah dan isi nama pembayar yang valid.", 400);
      if(remark.length>500)return err("Keterangan maksimal 500 karakter.",400);
      if (vals.some(n => !Number.isInteger(n) || n < 0 || n > 100) ||
          !vals.some(n => n > 0))
        return err("Isi minimal satu kewajiban bernilai 1 sampai 100.", 400);
      const house = await one(db, "SELECT id FROM households WHERE id=?", [householdId]);
      if (!house) return err("Rumah tidak ditemukan; muat ulang daftar.", 404);
      const existing = await one(db,
        "SELECT id FROM bookkeeping_payers WHERE household_id=? AND payer_type='warga' AND lower(trim(display_name))=lower(trim(?))",
        [householdId,name]);
      if (existing) return err("Pembayar sudah ada di rumah ini. Gunakan Edit atau tampilkan Tanpa Kewajiban untuk mengaktifkan lagi.", 409);
      const payerId="payer:"+crypto.randomUUID();
      await db.batch([
        db.prepare("INSERT INTO bookkeeping_payers(id,household_id,member_id,display_name,payer_type,active) VALUES(?,?,NULL,?,'warga',1)")
          .bind(payerId,householdId,name),
        db.prepare("INSERT INTO resident_directory_profiles(payer_id,status_tinggal,status_aktif,nomor_hp,keterangan) VALUES(?,?,?,?,?)")
          .bind(payerId,null,"Ya",null,remark||null),
        db.prepare("INSERT INTO bookkeeping_payer_iuran_obligations(payer_id,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan) VALUES(?,?,?,?,?)")
          .bind(payerId,...vals),
        db.prepare("INSERT INTO bookkeeping_payer_obligation_periods(payer_id,effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan,created_by) VALUES(?,?,?,?,?,?,?)")
          .bind(payerId,effectiveFrom,...vals,who.id),
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
          .bind("audit:"+crypto.randomUUID(),who.id,"master_pembukuan","tambah_pembayar_iuran","bookkeeping_payers",payerId,null,
            JSON.stringify({householdId,nama:name,keterangan:remark,effectiveFrom,obligations:Object.fromEntries(keys.map((k,i)=>[k,vals[i]])),memberCreated:false}))
      ]);
      return ok({id:payerId,effective_from:effectiveFrom,keterangan:remark,memberCreated:false});
    }
    const payer = String(payload.payer_id || "");
    if (!payer || payer.length > 130) return err("ID Warga wajib.", 400);
    const keys = ["qty_iuran_bulanan", "qty_kebersihan", "qty_kas_lorong", "qty_arisan"];
    const vals = keys.map((x) => Number(payload[x]));
    if (vals.some((x) => !Number.isInteger(x) || x < 0 || x > 100)) return err("Kewajiban harus 0\u2013100.", 400);
    const valid = await one(db, "SELECT id FROM bookkeeping_payers WHERE id=? AND payer_type='warga'", [payer]);
    if (!valid) return err("Warga tidak ditemukan.", 404);
    // Pembayaran aktif tidak boleh diperbarui oleh perubahan master:
    // f4PeriodObligation memakai versi historis untuk periode yang telah
    // dicatat, dan versi terbaru hanya untuk periode yang belum dicatat.
    // Versi terbaru selalu ditambahkan (append-only), tidak menimpa aturan
    // yang pernah dipakai periode berbayar. Bulan ini BUKAN tanggal mulai:
    // tanggal hanya ID internal untuk urutan versi kebijakan.
    const [latestRow,latestRecorded]=await Promise.all([
      one(db,"SELECT effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan FROM bookkeeping_payer_obligation_periods WHERE payer_id=? ORDER BY effective_from DESC LIMIT 1",[payer]),
      one(db,`SELECT MAX(a.period_year*12+a.period_month-1) AS latest_month
        FROM bookkeeping_payment_allocations a
        JOIN bookkeeping_payments p ON p.id=a.payment_id
        WHERE a.payer_id=? AND a.status='aktif' AND p.status='aktif'`,[payer])
    ]);
    const unchanged=latestRow&&keys.every((key,i)=>Number(latestRow[key])===vals[i]);
    if(unchanged&&!Object.hasOwn(payload,"keterangan"))
      return ok({id:payer,rule:"unrecorded_payments",unchanged:true});
    const currentNext=f4PeriodIndex(Number(nextMonth.slice(0,4)),Number(nextMonth.slice(5,7)));
    const latestIndex=latestRow?f4PeriodIndex(Number(latestRow.effective_from.slice(0,4)),Number(latestRow.effective_from.slice(5,7))):-1;
    const recordedIndex=latestRecorded?.latest_month==null?-1:Number(latestRecorded.latest_month);
    const newVersion=f4IndexPeriod(Math.max(currentNext,latestIndex+1,recordedIndex+1));
    effectiveFrom=f4IuranMonth(newVersion.year,newVersion.month);
    const prior=null;
    const updates=[
      db.prepare("INSERT INTO bookkeeping_payer_obligation_periods(payer_id,effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan,created_by) VALUES(?,?,?,?,?,?,?)")
        .bind(payer,effectiveFrom,...vals,who.id),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
        .bind("audit:" + crypto.randomUUID(),who.id,"master_pembukuan","ubah_kewajiban_belum_tercatat","bookkeeping_payer_obligation_periods",payer,JSON.stringify(prior),JSON.stringify({rule:"unrecorded_payments",version:effectiveFrom,qty:Object.fromEntries(keys.map((k,i)=>[k,vals[i]]))}))
    ];
    let remark;
    if(Object.hasOwn(payload,"keterangan")){
      remark=String(payload.keterangan??"").trim();
      if(remark.length>500)return err("Keterangan maksimal 500 karakter.",400);
      const previous=await one(db,"SELECT keterangan FROM resident_directory_profiles WHERE payer_id=?",[payer]);
      updates.push(
        db.prepare("INSERT INTO resident_directory_profiles(payer_id,status_tinggal,status_aktif,nomor_hp,keterangan) VALUES(?,NULL,'Ya',NULL,?) ON CONFLICT(payer_id) DO UPDATE SET keterangan=excluded.keterangan").bind(payer,remark||null),
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
          .bind("audit:"+crypto.randomUUID(),who.id,"master_pembukuan","ubah_keterangan_pembayar","resident_directory_profiles",payer,JSON.stringify(previous),JSON.stringify({keterangan:remark}))
      );
    }
    await db.batch(updates);
    return ok({id:payer,rule:"unrecorded_payments",transactionHistoryUnchanged:true,...(remark!==undefined?{keterangan:remark}:{})});
  }
  if(kind==="jersey" && payload?.values?.group_key!==undefined && !["bapak","ibu","anak"].includes(String(payload.values.group_key)))
    return err("Kelompok Jersey harus bapak, ibu, atau anak.",400);
  if(kind==="jersey" && payload?.values?.package_type!==undefined &&
     !["atasan","set"].includes(String(payload.values.package_type)))
    return err("Jenis pesanan Jersey harus Atasan saja atau Atasan + Celana.",400);
  const fields = Object.keys(model.fields), value = payload.values || {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return err("Isian tidak valid.", 400);
  const extraneous = Object.keys(value).filter((k) => !fields.includes(k));
  if (extraneous.length) return err("Kolom tidak didukung: " + extraneous.join(", "), 400);
  let clean = {};
  try {
    for (const key of fields) {
      if(!Object.hasOwn(value,key))continue;
      // Kolom relasi proyek memakai NOT NULL DEFAULT ''; kosong adalah nilai sah,
      // bukan NULL. Proyek pesanan tidak wajib punya relasi kas atau portal.
      if(kind==="projects"&&["display_source","photo_source","display_fields","finance_source"].includes(key)){
        const raw=String(value[key]??"").trim();
        const allowed={display_source:["","auto","bank-progress","summary","information"],photo_source:["","auto","manual","latest","none"],finance_source:["","auto","none","category","total"],display_fields:["","auto","latest","stage","status","next","count","date","orders","paid","received","remaining","balance","target","contributors"]};
        const entries=key==="display_fields"?raw.split(",").filter(Boolean):[raw];
        if(entries.some(x=>!allowed[key].includes(x))||raw.length>250)throw Error("Konfigurasi kartu projek tidak valid.");
        clean[key]=raw;
      }else if(kind==="projects"&&["fund_source","linked_key"].includes(key)){
        const raw=String(value[key]??"").trim();
        if(raw.length>500)throw Error("Kategori kas atau portal terlalu panjang.");
        clean[key]=raw;
      }else clean[key]=normalizeContent(model.fields[key],value[key]);
    }
  } catch (e) {
    return err(e.message, 400);
  }
  if(kind==="jersey"){
    if(clean.back_name!=null&&String(clean.back_name).length>80)return err("Nama punggung maksimal 80 karakter.",400);
    if(clean.back_number!=null&&!/^\d{1,3}$/.test(String(clean.back_number)))
      return err("Nomor punggung harus 1–3 angka.",400);
  }
  const exists = id ? await one(db, "SELECT * FROM " + model.table + " WHERE id=?", [id]) : null;
  if (id && !exists) return err("Data yang diedit tidak ditemukan.", 404);
  let arisanRound=1;
  if(kind==="arisan"){
    const schedule=await f4ArisanRows(db);
    const latestRound=schedule.length?Math.max(...schedule.map(r=>f4ArisanRound(r.id))):1;
    arisanRound=exists?f4ArisanRound(id):Number(payload.round??latestRound);
    if(!Number.isSafeInteger(arisanRound)||arisanRound<1||(!exists&&schedule.length&&!schedule.some(r=>f4ArisanRound(r.id)===arisanRound))||(!schedule.length&&arisanRound!==1))return err("Putaran arisan tidak ditemukan.",409);
    if(!exists||clean.period_on&&String(clean.period_on).slice(0,7)!==String(exists.period_on).slice(0,7)){
      if(!clean.period_on)return err("Tanggal arisan wajib diisi.",400);
      const problem=f4ArisanSlotProblem(schedule,arisanRound,clean.period_on,id);if(problem)return err(problem,409);
    }
  }
  if (exists) {
    const updates = Object.keys(clean);
    if (!updates.length) return err("Tidak ada perubahan.", 400);
    // Jangan ganti jenis proyek yang sudah memiliki pesanan/kontribusi; catatan lama harus tetap bisa diaudit.
    if(kind==="projects"&&clean.project_kind&&clean.project_kind!==exists.project_kind){
      const [orders,contributions]=await Promise.all([
        one(db,"SELECT COUNT(*) AS n FROM portal_project_orders WHERE project_id=?",[id]),
        one(db,"SELECT COUNT(*) AS n FROM portal_project_contributions WHERE project_id=?",[id])
      ]);
      if(Number(orders?.n||0)+Number(contributions?.n||0)>0)
        return err("Jenis proyek sudah memiliki catatan. Arsipkan proyek dan buat proyek baru agar riwayat tetap aman.",409);
    }
    const changed = { ...exists, ...clean };
    if (model.required.some((k) => !changed[k])) return err("Kolom wajib belum diisi.", 400);
    if(kind==="jersey"){
      // Serialize financial edits against the original payment fields. A stale save must
      // not create another receipt observation or central event.
      const guard="audit:"+crypto.randomUUID();
      const receipts=await treasuryJerseyReceiptStatements(db,who,id,exists,changed,guard);
      const result=await db.batch([
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM portal_jersey_orders WHERE id=? AND method IS ? AND payment_status IS ? AND nominal_rp IS ?)")
          .bind(guard,who.id,"portal_content","edit",model.table,id,JSON.stringify(exists),JSON.stringify(changed),id,exists.method??null,exists.payment_status??null,exists.nominal_rp??null),
        db.prepare("UPDATE "+model.table+" SET "+updates.map(k=>k+"=?").join(",")+" WHERE id=? AND EXISTS(SELECT 1 FROM audit_log WHERE id=?)")
          .bind(...updates.map(k=>clean[k]),id,guard),
        ...receipts
      ]);
      if(result[0]?.meta?.changes!==1)return err("Pembayaran Jersey sudah berubah. Muat ulang sebelum menyimpan.",409);
    }else await db.batch([
      db.prepare("UPDATE " + model.table + " SET " + updates.map((k) => k + "=?").join(",") + " WHERE id=?").bind(...updates.map((k) => clean[k]), id),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:" + crypto.randomUUID(), who.id, "portal_content", "edit", model.table, id, JSON.stringify(exists), JSON.stringify(changed))
    ]);
    return ok({ id, updated: true });
  }
  for (const k of fields) if (!(k in clean)) clean[k] =
    kind==="projects"&&k==="project_kind"?"informasi":
    kind==="projects"&&["fund_source","linked_key","display_source","photo_source","display_fields","finance_source"].includes(k)?"": 
    model.fields[k]==="bool"?1:["order","fundTarget"].includes(model.fields[k])?0:null;
  if (model.required.some((k) => !clean[k])) return err("Kolom wajib belum diisi.", 400);
  if (kind==="jersey" && !["atasan","set"].includes(clean.package_type))
    return err("Pilih jenis pesanan Jersey terlebih dahulu.",400);
  let orderFields=null;
  if(kind==="projects"&&Object.hasOwn(payload,"orderFields")){
    if(clean.project_kind!=="pesanan"||clean.linked_key!=="project")return err("Struktur tabel hanya untuk pesanan proyek sendiri.",400);
    try{orderFields=normalizeProjectOrderFields(payload.orderFields);await projectOrderSchema(db)}catch(e){return err(e.message,400)}
  }
  const newId = kind==="arisan"&&arisanRound>1?"arisan:round:"+arisanRound+":"+crypto.randomUUID():kind + ":web:" + crypto.randomUUID(), cols = ["id", ...fields];
  const jerseyReceipts=kind==="jersey"?await treasuryJerseyReceiptStatements(db,who,newId,null,clean):[];
  await db.batch([
    db.prepare("INSERT INTO " + model.table + "(" + cols.join(",") + ") VALUES(" + cols.map(() => "?").join(",") + ")").bind(newId, ...fields.map((k) => clean[k])),
    ...jerseyReceipts,
    ...(orderFields!==null?[
      db.prepare("INSERT INTO f4_project_order_fields(project_id,fields_json) VALUES(?,?)").bind(newId,JSON.stringify(orderFields)),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:"+crypto.randomUUID(),who.id,"project_module","schema","project_order_fields",newId,null,JSON.stringify(orderFields))
    ]:[]),
    db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:" + crypto.randomUUID(), who.id, "portal_content", "create", model.table, newId, null, JSON.stringify(clean))
  ]);
  return ok({ id: newId, created: true, ...(orderFields!==null?{orderFieldsSaved:true}:{}) }, 201);
}
__name(handleAdminContent, "handleAdminContent");
// Pusat Keuangan: dua dimensi per rupiah (pos dana + tempat uang).
// Jurnal ini add-only. Saldo awal ditetapkan sekali; tidak mengimpor buku kas historis.
async function treasuryCatalog(db){
  const funds=[
    {id:"kas_rt",name:"Kas Lorong",cash:"cash:kas_rt"},
    {id:"bank_warga",name:"Bank Sampah — Hak Warga",cash:"cash:bank_sampah"},
    {id:"bank_lingkungan",name:"Bank Sampah — Kas Pengelola",cash:"cash:bank_sampah"},
    {id:"bank_kas_lorong",name:"Bank Sampah — Bagian Kas Lorong",cash:"cash:bank_sampah"},
    {id:"bank_cadangan",name:"Bank Sampah — Cadangan",cash:"cash:bank_sampah"},
    {id:"jersey",name:"Jersey",cash:"cash:jersey"}
  ];
  const [projects,customFunds,usedFunds]=await Promise.all([
    list(db,"SELECT id,title,linked_key,active FROM portal_project_cards WHERE project_kind IN ('pesanan','penggalangan') ORDER BY sort_order,id LIMIT 150"),
    list(db,"SELECT id,name,cash_location,purpose,active FROM treasury_funds ORDER BY name LIMIT 150"),
    list(db,"SELECT DISTINCT fund_id FROM treasury_entries")
  ]);
  const used=new Set(usedFunds.map(x=>x.fund_id));
  for(const p of projects){
    // Avoid a second Jersey fund for a project card that links to the Jersey module.
    const linked=String(p.linked_key||"").trim().toLowerCase()==="jersey"||
      /^(?:pemesanan\s*)?jersey$/i.test(String(p.title||"").trim());
    if(linked){
      if(!used.has("project:"+p.id))continue;
    }
    if(!Number(p.active)){
      if(!used.has("project:"+p.id))continue;
    }
    funds.push({id:"project:"+p.id,name:"Projek — "+p.title,cash:"cash:project:"+p.id,kind:"project",active:!!Number(p.active)});
  }
  for(const f of customFunds){
    if(!Number(f.active)&&!used.has(f.id))continue;
    funds.push({id:f.id,name:f.name,cash:f.cash_location,kind:"custom",
      purpose:f.purpose,active:!!Number(f.active)});
  }
  const locations=[
    {id:"qris",name:"QRIS",type:"qris"},
    {id:"mandiri",name:"Mandiri",type:"bank"},
    ...[...new Map(funds.map(f=>[f.cash,{id:f.cash,name:"Tunai "+(f.cash==="cash:kas_rt"?"Kas Lorong":f.cash==="cash:bank_sampah"?"Bank Sampah":f.cash==="cash:jersey"?"Jersey":f.name.replace(/^Projek — /,"")),type:"cash"}])).values()]
  ];
  return {funds,locations,customFunds:customFunds.map(f=>({
    id:f.id,name:f.name,purpose:f.purpose,active:!!Number(f.active),hasHistory:used.has(f.id)
  }))};
}
__name(treasuryCatalog,"treasuryCatalog");
// Persis mengikuti fund_position hasil pengesahan penjualan Bank Sampah.
// Kas lorong dari Bank Sampah belum dianggap Cash Humas sampai ada serah terima.
function treasuryBankFund(position){
 const value=String(position||"").trim().toLowerCase();
 if(value==="tabungan_warga")return "bank_warga";
 if(value==="operasional"||value==="lingkungan")return "bank_lingkungan";
 if(value==="kas_lorong")return "bank_kas_lorong";
 if(value==="cadangan")return "bank_cadangan";
 return "";
}
__name(treasuryBankFund,"treasuryBankFund");
// Only posted Humas cash belongs to Kas Lorong. Never import Iuran RT,
// Kebersihan or Arisan payment allocations into the Humas treasury.
function treasuryBookCashEligible(row){
 const category=String(row?.category||"").trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ");
 const type=String(row?.transaction_type||"").trim().toLowerCase().replace(/[_-]+/g," ");
 if(!category&&!type)return false;
 if(/^(?:setoran\s*rt|iuran\s*rt|kebersihan|arisan|saldo\s*awal)(?:\s|$)/.test(category))return false;
 if(/^(?:setoran\s*rt|iuran\s*rt|kebersihan|arisan|saldo\s*awal)(?:\s|$)/.test(type))return false;
 return true;
}
__name(treasuryBookCashEligible,"treasuryBookCashEligible");
// Documented payment observations are proposals, NOT automatically booked cash.
function treasuryJerseyPaid(row){
  if(!row)return 0;
  const tags=[...String(row.method||"").matchAll(/\[F4BAYAR:(\d{1,12})\]/g)];
  if(tags.length)return Number(tags[tags.length-1][1]);
  const price=Math.max(0,Number(row.nominal_rp)||0);
  const st=String(row.payment_status||"").toLowerCase();
  if(st.includes("lunas")&&!/\b(belum|blm|tidak|non)\s*lunas\b/.test(st))return price;
  if(!/dp|cicil/.test(st))return 0;
  const m=st.match(/(?:rp\s*)?(\d[\d.,]*)/i);
  if(!m)return 0;
  let n=Number(m[1].replace(/[.,]/g,""));
  if(n>0&&n<1000)n*=1000;
  return Number.isSafeInteger(n)?n:0;
}
__name(treasuryJerseyPaid,"treasuryJerseyPaid");
function treasuryJerseyWalletParts(row){
 if(!row||treasuryJerseyPaid(row)===0)return {qris:0,mandiri:0,"cash:jersey":0};
 const raw=String(row.method||"");
 const paidTags=[...raw.matchAll(/\[F4BAYAR:(\d{1,12})\]/g)];
 if(paidTags.length!==1)return null;
 const paid=Number(paidTags[0][1]);
 if(!Number.isSafeInteger(paid)||paid<0)return null;
 const result={qris:0,mandiri:0,"cash:jersey":0};
 const splits=[...raw.matchAll(/\[F4SPLIT:(\d{1,12}):(\d{1,12})\]/g)];
 const method=raw.replace(/\[F4(?:BAYAR|SPLIT):[^\]]+\]/g,"").trim().toLowerCase();
 if(splits.length){
  if(splits.length!==1||!/^qris\s*\+\s*cash(?:\s*—.*)?$/.test(method))return null;
  const q=Number(splits[0][1]),c=Number(splits[0][2]);
  if(!Number.isSafeInteger(q)||!Number.isSafeInteger(c)||q+c!==paid)return null;
  result.qris=q;result["cash:jersey"]=c;return result;
 }
 // Use the explicit payment channel, not free-form notes.
 const base=method.split(" — ")[0].trim();
 const key=/^(qris|qr|qr code)$/.test(base)?"qris":/^(cash|tunai|kontan)$/.test(base)?"cash:jersey":/^(mandiri|transfer mandiri)$/.test(base)?"mandiri":"";
 if(!key)return null;
 result[key]=paid;return result;
}
function treasuryJerseyWalletDelta(before,after){
 const old=treasuryJerseyWalletParts(before),next=treasuryJerseyWalletParts(after);
 if(!old||!next)return null;
 const parts=Object.keys(next).map(location=>({location,amount:next[location]-old[location]}));
 if(parts.some(x=>x.amount<0)||parts.reduce((n,x)=>n+x.amount,0)!==treasuryJerseyPaid(after)-treasuryJerseyPaid(before))return null;
 return parts.filter(x=>x.amount>0);
}
async function treasuryJerseyReceiptStatements(db,who,id,before,after,guard){
 const increase=treasuryJerseyPaid(after)-treasuryJerseyPaid(before);
 if(!Number.isSafeInteger(increase)||increase<=0)return [];
 const oid="observation:"+crypto.randomUUID(),eid="treasury:source:"+crypto.randomUUID(),key="source:receipt:"+oid;
 const note="Penerimaan Jersey — "+String(after.resident||"").slice(0,90);
 const check=guard?" AND EXISTS(SELECT 1 FROM audit_log WHERE id=?)":"";
 const statements=[db.prepare(`INSERT INTO treasury_receipt_observations(id,source_kind,source_id,fund_id,amount_rp,observed_on,note)
 SELECT ?,'jersey',?,'jersey',?,date('now','+7 hours'),?
 WHERE EXISTS(SELECT 1 FROM treasury_config WHERE id=1 AND confirmed_at IS NOT NULL)${check}`).bind(oid,id,increase,note,...(guard?[guard]:[]))];
 const delta=treasuryJerseyWalletDelta(before,after);
 if(!delta||!delta.length)return statements;
 // Record one source event, potentially split across wallets; the source key prevents
 // a second approval of the same receipt. Everything commits with the Jersey update.
 const fingerprint=await sha(JSON.stringify({key,id,delta,amount:increase,fund:"jersey"}));
 statements.push(db.prepare("INSERT INTO treasury_events(id,request_key,payload_hash,kind,occurred_on,note,created_by) SELECT ?,?,?,'incoming',observed_on,?,? FROM treasury_receipt_observations WHERE id=?").bind(eid,key,fingerprint,note,who.id,oid));
 for(const [i,x] of delta.entries()){
  statements.push(db.prepare("INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp) SELECT ?,?,'jersey',?,? WHERE EXISTS(SELECT 1 FROM treasury_events WHERE id=?)").bind(eid+":"+i,eid,x.location,x.amount,eid));
 }
 statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) SELECT ?,?,'pusat_keuangan','link_source','treasury_events',?,?,? WHERE EXISTS(SELECT 1 FROM treasury_events WHERE id=?)")
   .bind("audit:"+crypto.randomUUID(),who.id,eid,note,JSON.stringify({requestKey:key,amount:increase,parts:delta,fund:"jersey",auto:true}),eid));
 return statements;
}

function treasuryReceiptObservation(db,kind,id,fund,amount,note){
  if(!Number.isSafeInteger(amount)||amount<=0)return null;
  return db.prepare(`INSERT INTO treasury_receipt_observations
    (id,source_kind,source_id,fund_id,amount_rp,observed_on,note)
    SELECT ?,?,?,?,?,date('now','+7 hours'),?
    WHERE EXISTS(SELECT 1 FROM treasury_config WHERE id=1 AND confirmed_at IS NOT NULL)`)
    .bind("observation:"+crypto.randomUUID(),kind,id,fund,amount,String(note||"Penerimaan baru").slice(0,240));
}
__name(treasuryReceiptObservation,"treasuryReceiptObservation");
// Source references are classified independently; reading them NEVER changes balances.
function treasurySuggestedLocation(method){
 const text=String(method||"").toLowerCase().trim();
 const found=[
  /(?:qris|(?:^|\W)qr(?:\W|$))/.test(text)?"qris":"",
  /mandiri|transfer|rekening/.test(text)?"mandiri":"",
  /cash|tunai|kontan/.test(text)?"cash":""
 ].filter(Boolean);
 // Pembayaran campuran tidak boleh ditebak menjadi satu lokasi.
 if(found.length!==1)return "";
 return found[0]==="cash"?"cash":found[0];
}
__name(treasurySuggestedLocation,"treasurySuggestedLocation");
// Semua transaksi yang memenuhi syarat muncul otomatis untuk diperiksa.
// Deteksi tidak mengubah saldo; hanya pengesahan yang membuat mutasi terpusat.
async function treasurySources(db,confirmedOn){
 if(!confirmedOn)return {pending:[],partial:false,warnings:[]};
 const [cash,bank,contributions,observed,wCash,wBank,wContribution,wObservation]=await Promise.all([
  list(db,`SELECT c.id,c.occurred_on,c.transaction_type,c.category,c.note,c.debit_rp,c.credit_rp
    FROM bookkeeping_cash_transactions_recognized c WHERE c.status='aktif' AND c.occurred_on>=?
      AND (c.debit_rp>0 OR c.credit_rp>0)
      AND LOWER(TRIM(COALESCE(c.category,''))) NOT LIKE 'setoran rt%'
      AND LOWER(TRIM(COALESCE(c.category,''))) NOT LIKE 'iuran rt%'
      AND LOWER(TRIM(COALESCE(c.category,''))) NOT LIKE 'kebersihan%'
      AND LOWER(TRIM(COALESCE(c.category,''))) NOT LIKE 'arisan%'
      AND LOWER(TRIM(COALESCE(c.category,''))) NOT LIKE 'saldo awal%'
      AND LOWER(TRIM(COALESCE(c.transaction_type,''))) NOT IN ('setoran_rt','iuran_rt','kebersihan','arisan','saldo_awal')
      AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:book:'||c.id)
      AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions e WHERE e.source_key='source:book:'||c.id)
    ORDER BY c.occurred_on,c.id LIMIT 101`,[confirmedOn]),
  list(db,`SELECT c.id,c.occurred_on,c.fund_position,c.transaction_type,c.note,c.cash_in_rp,c.cash_out_rp,
      b.confirmed_at AS sale_confirmed_at,
      CASE WHEN c.transaction_type='penjualan_terkonfirmasi' AND b.confirmed_at IS NOT NULL
        THEN substr(b.confirmed_at,1,10) ELSE c.occurred_on END AS treasury_date
    FROM waste_cash_ledger c
    LEFT JOIN waste_sales s ON c.transaction_type='penjualan_terkonfirmasi'
      AND s.id=c.source_transaction_id AND s.status='terkonfirmasi'
    LEFT JOIN waste_batches b ON b.id=s.batch_id AND b.status='disahkan'
    WHERE c.status='aktif'
      AND (c.transaction_type!='penjualan_terkonfirmasi' OR b.confirmed_at IS NOT NULL)
      AND (c.occurred_on>=? OR
        (c.transaction_type='penjualan_terkonfirmasi' AND b.confirmed_at>=
          (SELECT confirmed_at FROM treasury_config WHERE id=1)))
      AND (c.cash_in_rp>0 OR c.cash_out_rp>0)
      AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:bank:'||c.id)
      AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions e WHERE e.source_key='source:bank:'||c.id)
      AND NOT EXISTS(SELECT 1 FROM treasury_bank_source_coverage z WHERE z.source_id=c.id)
    ORDER BY treasury_date,c.id LIMIT 101`,[confirmedOn]),
  list(db,`SELECT c.id,c.project_id,c.contributor,c.amount_rp,c.payment_method,c.contributed_on,c.notes
    FROM portal_project_contributions c JOIN portal_project_cards p ON p.id=c.project_id
    WHERE c.status='aktif' AND p.project_kind='penggalangan' AND c.contributed_on>=? AND c.amount_rp>0
      AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:contribution:'||c.id)
      AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions e WHERE e.source_key='source:contribution:'||c.id)
    ORDER BY c.contributed_on,c.id LIMIT 101`,[confirmedOn]),
  list(db,`SELECT o.id,o.source_kind,o.source_id,o.fund_id,o.amount_rp,o.observed_on,o.note
    FROM treasury_receipt_observations o
    WHERE o.observed_on>=? AND o.created_at>=
       (SELECT confirmed_at FROM treasury_config WHERE id=1)
      AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:receipt:'||o.id)
      AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions e WHERE e.source_key='source:receipt:'||o.id)
    ORDER BY o.created_at,o.id LIMIT 101`,[confirmedOn]),
  list(db,`SELECT e.request_key AS source_key FROM treasury_events e
    LEFT JOIN bookkeeping_cash_transactions_recognized c ON e.request_key='source:book:'||c.id AND c.status='aktif'
    WHERE e.request_key LIKE 'source:book:%' AND
      (c.id IS NULL OR COALESCE(c.debit_rp,0)-COALESCE(c.credit_rp,0) <>
        (SELECT COALESCE(SUM(x.amount_rp),0) FROM treasury_entries x WHERE x.event_id=e.id))
    LIMIT 25`),
  list(db,`SELECT e.request_key AS source_key FROM treasury_events e
    LEFT JOIN waste_cash_ledger c ON e.request_key='source:bank:'||c.id AND c.status='aktif'
    WHERE e.request_key LIKE 'source:bank:%' AND
      (c.id IS NULL OR COALESCE(c.cash_in_rp,0)-COALESCE(c.cash_out_rp,0) <>
        (SELECT COALESCE(SUM(x.amount_rp),0) FROM treasury_entries x WHERE x.event_id=e.id))
    LIMIT 25`),
  list(db,`SELECT e.request_key AS source_key FROM treasury_events e
    LEFT JOIN portal_project_contributions c ON e.request_key='source:contribution:'||c.id AND c.status='aktif'
    WHERE e.request_key LIKE 'source:contribution:%' AND
      (c.id IS NULL OR COALESCE(c.amount_rp,0) <>
        (SELECT COALESCE(SUM(x.amount_rp),0) FROM treasury_entries x WHERE x.event_id=e.id))
    LIMIT 25`),
  list(db,`SELECT e.request_key AS source_key FROM treasury_events e
    LEFT JOIN treasury_receipt_observations o ON e.request_key='source:receipt:'||o.id
    WHERE e.request_key LIKE 'source:receipt:%' AND
      (o.id IS NULL OR COALESCE(o.amount_rp,0) <>
        (SELECT COALESCE(SUM(x.amount_rp),0) FROM treasury_entries x WHERE x.event_id=e.id)
       OR (o.source_kind='project_order' AND NOT EXISTS(
         SELECT 1 FROM portal_project_orders p WHERE p.id=o.source_id AND p.status='aktif'))
       OR (o.source_kind='jersey' AND NOT EXISTS(
         SELECT 1 FROM portal_jersey_orders j WHERE j.id=o.source_id)))
    LIMIT 25`)
 ]);
 const pending=[
  ...cash.filter(treasuryBookCashEligible).slice(0,100).map(x=>({type:"book",id:x.id,date:x.occurred_on,
    fund:"kas_rt",note:[x.category,x.note].filter(Boolean).join(" — ").slice(0,240)||"Kas Lorong",
    category:x.category||"Kas Lorong",amountRp:Number(x.debit_rp||0)-Number(x.credit_rp||0),
    suggestedLocation:"cash:kas_rt",sourceLabel:"Pembukuan Kas Lorong"})),
  ...bank.slice(0,100).map(x=>({type:"bank",id:x.id,date:x.treasury_date||x.occurred_on,
    sourceDate:x.occurred_on,sourceConfirmedAt:x.sale_confirmed_at||"",
    fund:treasuryBankFund(x.fund_position),
    note:x.note||x.transaction_type||"Bank Sampah",category:"Bank Sampah",
    amountRp:Number(x.cash_in_rp||0)-Number(x.cash_out_rp||0),
    suggestedLocation:"",sourceLabel:"Bank Sampah"})),
  ...contributions.slice(0,100).map(x=>({type:"contribution",id:x.id,date:x.contributed_on,
    fund:"project:"+x.project_id,note:"Donasi — "+x.contributor+(x.notes?" · "+x.notes:""),
    category:"Donasi",amountRp:Number(x.amount_rp||0),
    suggestedLocation:treasurySuggestedLocation(x.payment_method)==="cash"?"cash:project:"+x.project_id:treasurySuggestedLocation(x.payment_method),
    sourceLabel:"Penggalangan Dana"})),
  ...observed.slice(0,100).map(x=>({type:"receipt",id:x.id,date:x.observed_on,
    fund:x.fund_id,note:x.note,category:x.source_kind==="jersey"?"Jersey":"Pesanan",
    amountRp:Number(x.amount_rp),suggestedLocation:"",sourceLabel:x.source_kind==="jersey"?"Jersey":"Pesanan Barang"}))
 ].filter(x=>!!x.fund&&Number.isSafeInteger(x.amountRp)&&x.amountRp!==0)
  .sort((a,b)=>b.date.localeCompare(a.date)||a.type.localeCompare(b.type));
 return {pending,partial:[cash,bank,contributions,observed].some(a=>a.length>100),
   warnings:[...wCash,...wBank,...wContribution,...wObservation].map(x=>x.source_key)};
}
__name(treasurySources,"treasurySources");
async function treasurySourceRow(db,type,id){
 if(type==="book"){
  const row=await one(db,`SELECT id,occurred_on,transaction_type,category,note,debit_rp,credit_rp FROM bookkeeping_cash_transactions_recognized
    WHERE id=? AND status='aktif' LIMIT 1`,[id]);
  return row&&treasuryBookCashEligible(row)?{type,id,date:row.occurred_on,fund:"kas_rt",
    note:row.category||row.note||"Kas Lorong",amount:Number(row.debit_rp||0)-Number(row.credit_rp||0)}:null;
 }
 if(type==="bank"){
  const row=await one(db,`SELECT c.id,c.occurred_on,c.fund_position,c.transaction_type,c.note,c.cash_in_rp,c.cash_out_rp,
    b.confirmed_at AS sale_confirmed_at,
    CASE WHEN c.transaction_type='penjualan_terkonfirmasi' AND b.confirmed_at IS NOT NULL
      THEN substr(b.confirmed_at,1,10) ELSE c.occurred_on END AS treasury_date
    FROM waste_cash_ledger c
    LEFT JOIN waste_sales s ON c.transaction_type='penjualan_terkonfirmasi'
      AND s.id=c.source_transaction_id AND s.status='terkonfirmasi'
    LEFT JOIN waste_batches b ON b.id=s.batch_id AND b.status='disahkan'
    WHERE c.id=? AND c.status='aktif'
      AND (c.transaction_type!='penjualan_terkonfirmasi' OR b.confirmed_at IS NOT NULL)
    LIMIT 1`,[id]);
  if(!row||!treasuryBankFund(row.fund_position))return null;
  if(await one(db,"SELECT source_id FROM treasury_bank_source_coverage WHERE source_id=?",[id]))
    return null;
  const date=row.treasury_date||row.occurred_on;
  // Tanggal penjualan lama bukan tanggal dana disahkan; keduanya disimpan untuk audit.
  const note=(row.note||row.transaction_type||"Bank Sampah")+
    (row.sale_confirmed_at&&date!==row.occurred_on?" (jual "+row.occurred_on+")":"");
  return {type,id,date,fund:treasuryBankFund(row.fund_position),
    note:note.slice(0,240),amount:Number(row.cash_in_rp||0)-Number(row.cash_out_rp||0)};
 }
 if(type==="contribution"){
  const row=await one(db,`SELECT c.id,c.project_id,c.contributor,c.amount_rp,c.contributed_on,c.notes
    FROM portal_project_contributions c JOIN portal_project_cards p ON p.id=c.project_id
    WHERE c.id=? AND c.status='aktif' AND p.project_kind='penggalangan' LIMIT 1`,[id]);
  return row&&{type,id,date:row.contributed_on,fund:"project:"+row.project_id,
    note:"Donasi — "+row.contributor+(row.notes?" · "+row.notes:""),amount:Number(row.amount_rp||0)};
 }
 if(type==="receipt"){
  const row=await one(db,`SELECT o.id,o.source_kind,o.source_id,o.fund_id,o.amount_rp,o.observed_on,o.note,
    o.created_at FROM treasury_receipt_observations o WHERE o.id=? LIMIT 1`,[id]);
  if(!row)return null;
  const cfg=await one(db,"SELECT confirmed_at FROM treasury_config WHERE id=1");
  if(!cfg?.confirmed_at||row.created_at<cfg.confirmed_at)return null;
  // Observasi berasal dari kenaikan pembayaran di modul sumber; jika sumber
  // sudah dibatalkan/hilang, wajib diperiksa dulu dan tidak boleh disahkan.
  if(row.source_kind==="project_order"){
    const source=await one(db,"SELECT status,paid_rp FROM portal_project_orders WHERE id=?",[row.source_id]);
    if(!source||source.status!=="aktif"||Number(source.paid_rp)<Number(row.amount_rp))return null;
  }else if(row.source_kind==="jersey"){
    const source=await one(db,"SELECT payment_status,nominal_rp,method FROM portal_jersey_orders WHERE id=?",[row.source_id]);
    if(!source||treasuryJerseyPaid(source)<Number(row.amount_rp))return null;
  }
  return {type,id,date:row.observed_on,fund:row.fund_id,note:row.note,amount:Number(row.amount_rp)};
 }
 return null;
}
__name(treasurySourceRow,"treasurySourceRow");
async function treasurySourceBatch(env,who,rows,locationFor){
 const db=env.DB,statements=[];
 for(const src of rows){
  const location=locationFor(src);
  const amount=src.amount,kind=amount>0?"incoming":"outgoing";
  const requestKey="source:"+src.type+":"+src.id;
  const eventId="treasury:source:"+crypto.randomUUID();
  const fingerprint=await sha(JSON.stringify({requestKey,amount,location,fund:src.fund,date:src.date}));
  const note=(src.note||"Transaksi sumber").slice(0,240)||"Transaksi sumber";
  statements.push(db.prepare("INSERT INTO treasury_events(id,request_key,payload_hash,kind,occurred_on,note,created_by) VALUES(?,?,?,?,?,?,?)")
   .bind(eventId,requestKey,fingerprint,kind,src.date,note,who.id));
  const entryId=eventId+":0";
  if(amount<0)
   statements.push(db.prepare(`INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp)
     VALUES(?,?,?,?,CASE WHEN (SELECT COALESCE(SUM(amount_rp),0) FROM treasury_entries WHERE fund_id=? AND location_id=?)>=? THEN ? ELSE 0 END)`)
    .bind(entryId,eventId,src.fund,location,src.fund,location,-amount,amount));
  else statements.push(db.prepare("INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp) VALUES(?,?,?,?,?)")
    .bind(entryId,eventId,src.fund,location,amount));
  statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan','link_source','treasury_events',?,?,?)")
    .bind("audit:"+crypto.randomUUID(),who.id,eventId,note,JSON.stringify({requestKey,amount,location,fund:src.fund})));
 }
 if(statements.length)await db.batch(statements);
 return rows.length;
}
__name(treasurySourceBatch,"treasurySourceBatch");

// Untuk pengecekan saldo Bank Sampah yang sudah ada di jurnal sumber,
// termasuk penjualan lama yang telah sah sebelum Pusat Keuangan diaktifkan.
function treasuryBankPositions(fundId){
 const map={
  bank_warga:["tabungan_warga"],
  bank_lingkungan:["operasional","lingkungan"],
  bank_kas_lorong:["kas_lorong"],
  bank_cadangan:["cadangan"]
 };
 return map[String(fundId||"")]||[];
}
__name(treasuryBankPositions,"treasuryBankPositions");
async function treasuryApproveBankBalance(db,who,catalog,req){
 const fundId=String(req.fundId||""),location=String(req.location||"");
 const positions=treasuryBankPositions(fundId),fund=catalog.funds.find(x=>x.id===fundId);
 const sourceExpected=req.expectedSourceRp,centralExpected=req.expectedCentralRp,
       availableExpected=req.expectedAvailableRp;
 const key=String(req.requestKey||"");
 if(!fund||fund.active===false||!positions.length||!["qris","mandiri",fund.cash].includes(location)||
    ![sourceExpected,centralExpected,availableExpected].every(Number.isSafeInteger)||
    !/^[a-f0-9-]{36}$/i.test(key)||req.confirmation!=="SUDAH COCOK")
   return err("Pos, tempat, atau nominal tidak valid.",400);
 const fingerprint=await sha(JSON.stringify({fundId,location,sourceExpected,centralExpected,availableExpected}));
 const prior=await one(db,"SELECT id,payload_hash FROM treasury_events WHERE request_key=?",[key]);
 if(prior)return prior.payload_hash===fingerprint?ok({approved:true,duplicate:true}):
   err("Transaksi ini dipakai untuk data berbeda.",409);
 const marks=positions.map(()=>"?").join(",");
 const rows=await list(db,`SELECT id,fund_position,cash_in_rp,cash_out_rp
   FROM waste_cash_ledger WHERE status='aktif' AND fund_position IN (${marks})
   AND (cash_in_rp<>0 OR cash_out_rp<>0) ORDER BY id LIMIT 151`,positions);
 if(rows.length>150)return err("Terlalu banyak transaksi. Periksa satu per satu.",409);
 if(!rows.length)return err("Belum ada dana Bank Sampah.",409);
 const snapshot=rows.map(x=>({id:x.id,position:x.fund_position,
   amount:Number(x.cash_in_rp||0)-Number(x.cash_out_rp||0)}));
 if(snapshot.some(x=>!Number.isSafeInteger(x.amount)))return err("Ada nominal tidak valid.",409);
 const sourceTotal=snapshot.reduce((n,x)=>n+x.amount,0);
 const centralRow=await one(db,"SELECT COALESCE(SUM(amount_rp),0) AS value FROM treasury_entries WHERE fund_id=?",[fundId]);
 const centralTotal=Number(centralRow?.value||0);
 const [coveredRows,linkedRows,excludedRows]=await Promise.all([
  list(db,"SELECT source_id,captured_amount_rp FROM treasury_bank_source_coverage WHERE fund_id=?",[fundId]),
  list(db,"SELECT request_key FROM treasury_events WHERE request_key LIKE 'source:bank:%'"),
  list(db,"SELECT source_key FROM treasury_source_exclusions WHERE source_key LIKE 'source:bank:%'")
 ]);
 const covered=new Map(coveredRows.map(x=>[x.source_id,Number(x.captured_amount_rp)]));
 const linked=new Set(linkedRows.map(x=>String(x.request_key)));
 const excluded=new Set(excludedRows.map(x=>String(x.source_key)));
 if(snapshot.some(x=>covered.has(x.id)&&covered.get(x.id)!==x.amount))
   return err("Data Bank Sampah yang sudah disahkan berubah. Periksa riwayat.",409);
 const fresh=snapshot.filter(x=>!covered.has(x.id)&&
   !linked.has("source:bank:"+x.id)&&!excluded.has("source:bank:"+x.id));
 const available=fresh.reduce((n,x)=>n+x.amount,0);
 // Selisih total bukan bukti dana baru: kas bisa sudah dibelanjakan/dipindahkan.
 // Hanya nominal yang belum pernah diperiksa boleh ditambahkan.
 const gap=sourceTotal-centralTotal;
 if(sourceExpected!==sourceTotal||centralExpected!==centralTotal||availableExpected!==available)
   return err("Nominal berubah. Muat ulang dan periksa lagi.",409);
 if(!Number.isSafeInteger(available)||available<=0||available>10000000000)
   return err("Tidak ada dana baru untuk disahkan.",409);
 if(gap<=0||available>gap)
   return err("Ada dana yang mungkin sudah masuk saldo awal. Periksa transaksi satu per satu.",409);
 const eventId="treasury:bank-review:"+crypto.randomUUID();
 const date=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const eventNote=("Pengesahan Bank Sampah — "+fund.name).slice(0,240);
 const statements=[
   db.prepare("INSERT INTO treasury_events(id,request_key,payload_hash,kind,occurred_on,note,created_by) VALUES(?,?,?,?,?,?,?)")
     .bind(eventId,key,fingerprint,"incoming",date,eventNote,who.id),
   db.prepare(`INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp)
     VALUES(?,?,?,?,CASE WHEN
      (SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) FROM waste_cash_ledger
       WHERE status='aktif' AND fund_position IN (${marks}))=?
      AND (SELECT COALESCE(SUM(amount_rp),0) FROM treasury_entries WHERE fund_id=?)=?
      THEN ? ELSE 0 END)`)
     .bind(eventId+":0",eventId,fundId,location,...positions,sourceTotal,fundId,centralTotal,available)
 ];
 for(const x of fresh){
   const sourceKey="source:bank:"+x.id;
   statements.push(db.prepare(`INSERT INTO treasury_bank_source_coverage
     (source_id,event_id,fund_id,captured_amount_rp)
     VALUES(?,?,?,CASE WHEN
      (SELECT cash_in_rp-cash_out_rp FROM waste_cash_ledger
       WHERE id=? AND status='aktif' AND fund_position=?)=?
      AND NOT EXISTS(SELECT 1 FROM treasury_events WHERE request_key=?)
      AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions WHERE source_key=?)
      THEN ? ELSE NULL END)`)
     .bind(x.id,eventId,fundId,x.id,x.position,x.amount,sourceKey,sourceKey,x.amount));
 }
 statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan','approve_bank_balance','treasury_events',?,?,?)")
  .bind("audit:"+crypto.randomUUID(),who.id,eventId,"Pengesahan Bank Sampah",
     JSON.stringify({fundId,location,sourceTotal,centralTotal,available,sourceIds:fresh.map(x=>x.id)})));
 try{await db.batch(statements)}
 catch{
   const winner=await one(db,"SELECT id,payload_hash FROM treasury_events WHERE request_key=?",[key]);
   if(winner)return winner.payload_hash===fingerprint?ok({approved:true,duplicate:true}):
      err("Transaksi ini dipakai untuk data berbeda.",409);
   return err("Dana berubah atau sudah disahkan. Muat ulang.",409);
 }
 return ok({approved:true,amountRp:available,fundId,location},201);
}
__name(treasuryApproveBankBalance,"treasuryApproveBankBalance");

// Read-only Jersey fund aggregate for authenticated residents. Do not expose
// internal treasury events, actors, locations, other funds or write access.
async function residentJerseyTreasury(db,who){
  if(!who)return err("Silakan login untuk melihat keuangan Jersey.",401);
  if(!["anggota","admin","superadmin"].includes(who.role))return err("Akses khusus warga dan pengelola.",403);
  try{
    const row=await one(db,`SELECT c.confirmed_at,
      COUNT(e.id) AS entryCount,
      COALESCE(SUM(e.amount_rp),0) AS balanceRp,
      COALESCE(SUM(CASE WHEN t.kind='outgoing' AND e.amount_rp<0 THEN -e.amount_rp ELSE 0 END),0) AS outgoingRp
      FROM treasury_config c
      LEFT JOIN treasury_entries e ON e.fund_id='jersey'
      LEFT JOIN treasury_events t ON t.id=e.event_id
      WHERE c.id=1 GROUP BY c.id,c.confirmed_at`);
    if(!row?.confirmed_at)return err("Saldo awal Pusat Keuangan belum disahkan.",409);
    if(!Number.isSafeInteger(row.entryCount)||row.entryCount<0||
       !Number.isSafeInteger(row.balanceRp)||row.balanceRp<0||
       !Number.isSafeInteger(row.outgoingRp)||row.outgoingRp<0)
      return err("Pos Jersey perlu diperiksa.",409);
    return ok({balanceRp:row.balanceRp,outgoingRp:row.outgoingRp,hasEntries:row.entryCount>0,source:"pusat-keuangan"});
  }catch(e){return err("Ringkasan Pusat Keuangan Jersey belum tersedia.",503)}
}
__name(residentJerseyTreasury,"residentJerseyTreasury");
// Reconcile only a uniquely attributable old receipt, using the original save audit.
async function treasuryReconcileLegacyJersey(db,who,config){
 if(!config.confirmed_at)return 0;
 const rows=await list(db,`SELECT o.id,o.source_id,o.amount_rp,o.observed_on,o.note,o.created_at,
 j.method,j.payment_status,j.nominal_rp
 FROM treasury_receipt_observations o JOIN portal_jersey_orders j ON j.id=o.source_id
 WHERE o.source_kind='jersey' AND o.fund_id='jersey' AND julianday(o.created_at)>=julianday(?) AND o.observed_on>=?
 AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:receipt:'||o.id)
 AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions x WHERE x.source_key='source:receipt:'||o.id)
 AND (SELECT COUNT(*) FROM treasury_receipt_observations z WHERE z.source_kind='jersey' AND z.source_id=o.source_id)=1
 ORDER BY o.created_at,o.id LIMIT 50`,[config.confirmed_at,config.confirmed_on]);
 let imported=0;
 for(const o of rows){
  const audits=await list(db,`SELECT id,before_json,after_json FROM audit_log
    WHERE scope='portal_content' AND action IN ('create','edit') AND target_type='portal_jersey_orders' AND target_id=?
    AND ABS(julianday(created_at)-julianday(?))<=1.0/1440 LIMIT 20`,[o.source_id,o.created_at]);
  const candidates=[];
  let conflicting=false;
  // Some old saves recorded a plain channel and an exact Lunas status, without
  // F4BAYAR. Accept that only for an audited transition from zero to full payment.
  const auditedParts=(before,after)=>{
   const direct=treasuryJerseyWalletDelta(before,after);
   if(direct?.length)return direct;
   if(treasuryJerseyPaid(before)!==0||String(after?.payment_status||"").trim().toLowerCase()!=="lunas"||
      /\[F4(?:BAYAR|SPLIT):/.test(String(after?.method||"")))return null;
   const paid=Number(after?.nominal_rp);
   if(!Number.isSafeInteger(paid)||paid<=0)return null;
   return treasuryJerseyWalletDelta(null,{...after,method:String(after.method||"")+" [F4BAYAR:"+paid+"]"});
  };
  for(const a of audits){
   try{
    const before=a.before_json?JSON.parse(a.before_json):null,after=JSON.parse(a.after_json);
    const change=treasuryJerseyPaid(after)-treasuryJerseyPaid(before);
    if(change===0){
     // A nearby metadata-only save must not prevent reconciliation, but a
     // change of payment channel is evidence requiring manual correction.
     if(treasuryJerseyPaid(after)>0&&String(before?.method||"")!==String(after?.method||""))conflicting=true;
     continue;
    }
    if(change!==Number(o.amount_rp)){conflicting=true;continue}
    if(String(after.method||"")!==String(o.method||"")||String(after.payment_status||"")!==String(o.payment_status||"")||Number(after.nominal_rp)!==Number(o.nominal_rp)){conflicting=true;continue}
    const parts=auditedParts(before,after);
    if(parts?.length)candidates.push({audit:a.id,parts});else conflicting=true;
   }catch{conflicting=true}
  }
  if(candidates.length>1||conflicting)continue;
  // One post-opening receipt matching the whole explicitly tagged payment
  // may be reconciled even if unrelated edits were logged in the same minute.
  const full=treasuryJerseyPaid(o)===Number(o.amount_rp)?treasuryJerseyWalletDelta(null,o):null;
  const match=candidates[0]||(full?.length?{audit:null,parts:full}:null);
  if(!match)continue;
  const {audit,parts}=match,key="source:receipt:"+o.id,eid="treasury:source:"+crypto.randomUUID();
  const fingerprint=await sha(JSON.stringify({key,parts,amount:o.amount_rp,audit}));
  const statements=[db.prepare(`INSERT OR IGNORE INTO treasury_events(id,request_key,payload_hash,kind,occurred_on,note,created_by)
    SELECT ?,?,?,'incoming',o.observed_on,o.note,? FROM treasury_receipt_observations o JOIN portal_jersey_orders j ON j.id=o.source_id
    WHERE o.id=? AND o.amount_rp=? AND j.method IS ? AND j.payment_status IS ? AND j.nominal_rp IS ?
    AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions WHERE source_key=?)
    AND (? IS NULL OR EXISTS(SELECT 1 FROM audit_log WHERE id=?))
    AND (SELECT COUNT(*) FROM treasury_receipt_observations z WHERE z.source_kind='jersey' AND z.source_id=o.source_id)=1
    AND EXISTS(SELECT 1 FROM treasury_config WHERE id=1 AND confirmed_at=? AND julianday(o.created_at)>=julianday(confirmed_at) AND o.observed_on>=confirmed_on)`)
    .bind(eid,key,fingerprint,who.id,o.id,o.amount_rp,o.method,o.payment_status,o.nominal_rp,key,audit,audit,config.confirmed_at)];
  for(const [i,p] of parts.entries())statements.push(db.prepare("INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp) SELECT ?,?,'jersey',?,? WHERE EXISTS(SELECT 1 FROM treasury_events WHERE id=?)").bind(eid+":"+i,eid,p.location,p.amount,eid));
  statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) SELECT ?,?,'pusat_keuangan','link_source','treasury_events',?,?,? WHERE EXISTS(SELECT 1 FROM treasury_events WHERE id=?)").bind("audit:"+crypto.randomUUID(),who.id,eid,"Rekonsiliasi otomatis pembayaran Jersey terverifikasi",JSON.stringify({requestKey:key,audit,parts,amount:o.amount_rp}),eid));
  const result=await db.batch(statements);
  imported+=Number(result[0]?.meta?.changes||0);
 }
 return imported;
}
async function treasuryApi(request,env,who,url){
  const denied=superadmin(who);if(denied)return denied;
  const db=env.DB,method=request.method;
  const catalog=await treasuryCatalog(db);
  const config=await one(db,"SELECT confirmed_on,confirmed_at,confirmed_by FROM treasury_config WHERE id=1");
  if(!config)return err("Skema Pusat Keuangan belum tersedia.",503);
  // Ringan untuk notifikasi Superadmin; tidak menarik 800 baris riwayat.
  if(method==="GET"&&url.searchParams.get("view")==="notifications"){
    if(!config.confirmed_at)return ok({confirmed:false,needsOpening:true,pendingCount:0,warningCount:0});
    const [sources,balances,bankSource,unreviewed,coverage]=await Promise.all([
      treasurySources(db,config.confirmed_on),
      list(db,"SELECT fund_id,COALESCE(SUM(amount_rp),0) AS total FROM treasury_entries GROUP BY fund_id"),
      list(db,"SELECT fund_position,COALESCE(SUM(cash_in_rp-cash_out_rp),0) AS total FROM waste_cash_ledger WHERE status='aktif' GROUP BY fund_position"),
      list(db,`SELECT fund_position,COALESCE(SUM(cash_in_rp-cash_out_rp),0) AS total
        FROM waste_cash_ledger c WHERE status='aktif' AND (cash_in_rp<>0 OR cash_out_rp<>0)
        AND NOT EXISTS(SELECT 1 FROM treasury_bank_source_coverage x WHERE x.source_id=c.id)
        AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:bank:'||c.id)
        AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions e WHERE e.source_key='source:bank:'||c.id)
        GROUP BY fund_position`),
      list(db,`SELECT c.source_id FROM treasury_bank_source_coverage c
        LEFT JOIN waste_cash_ledger x ON x.id=c.source_id
        WHERE x.id IS NULL OR x.status!='aktif' OR
          c.captured_amount_rp<>COALESCE(x.cash_in_rp-x.cash_out_rp,0) LIMIT 25`)
    ]);
    const pending=(sources.pending||[]),balanceByFund=new Map(balances.map(x=>[String(x.fund_id),Number(x.total||0)]));
    const bankByFund=new Map(),eligibleByFund=new Map();
    for(const row of bankSource){
      const fund=treasuryBankFund(row.fund_position);
      if(fund)bankByFund.set(fund,(bankByFund.get(fund)||0)+Number(row.total||0));
    }
    for(const row of unreviewed){
      const fund=treasuryBankFund(row.fund_position);
      if(fund)eligibleByFund.set(fund,(eligibleByFund.get(fund)||0)+Number(row.total||0));
    }
    let pendingCount=pending.length;
    for(const [fund,total] of bankByFund){
      const diff=total-(balanceByFund.get(fund)||0),available=eligibleByFund.get(fund)||0;
      if(available>0&&diff>0&&available<=diff)
        pendingCount=pendingCount-pending.filter(x=>x.type==='bank'&&x.fund===fund).length+1;
      else if(diff!==0)pendingCount++;
    }
    return ok({confirmed:true,needsOpening:false,
      pendingCount:Math.max(0,pendingCount),
      warningCount:(sources.warnings||[]).length+coverage.length+(sources.partial?1:0)});
  }
  if(method==="GET"){
    const [balances,history,openings,openingBalances]=await Promise.all([
      list(db,"SELECT fund_id,location_id,COALESCE(SUM(amount_rp),0) AS amount_rp FROM treasury_entries GROUP BY fund_id,location_id"),
      // Linked bookkeeping events retain the original approved ledger; display current source metadata.
      list(db,`SELECT v.id,v.kind,v.occurred_on,
            CASE WHEN c.id IS NOT NULL THEN COALESCE(NULLIF(TRIM(c.category),''),NULLIF(TRIM(c.note),''),'Kas Lorong')
              ELSE v.note END AS note,v.created_at,v.created_by,
            e.fund_id,e.location_id,e.amount_rp
            FROM treasury_events v JOIN treasury_entries e ON e.event_id=v.id
            LEFT JOIN bookkeeping_cash_transactions_recognized c
              ON v.request_key='source:book:'||c.id AND c.status='aktif'
            ORDER BY v.occurred_on DESC,v.created_at DESC,v.id DESC,e.id LIMIT 801`),
      one(db,"SELECT COUNT(*) AS n,MIN(occurred_on) AS date_first,MAX(occurred_on) AS date_last FROM treasury_events WHERE kind='opening'"),
      list(db,`SELECT e.fund_id,e.location_id,COALESCE(SUM(e.amount_rp),0) AS amount_rp
        FROM treasury_entries e JOIN treasury_events t ON t.id=e.event_id
        WHERE t.kind='opening' GROUP BY e.fund_id,e.location_id`)
    ]);
    const total=balances.reduce((n,row)=>n+Number(row.amount_rp||0),0);
    const complete=history.length<=800;
    const [sources,exclusions,bankSourceTotals,bankUnreviewed,bankCoverageWarnings]=await Promise.all([
      treasurySources(db,config.confirmed_on),
      list(db,"SELECT source_key,reason,excluded_at FROM treasury_source_exclusions ORDER BY excluded_at DESC LIMIT 101"),
      list(db,`SELECT fund_position,COALESCE(SUM(cash_in_rp-cash_out_rp),0) AS amount_rp
        FROM waste_cash_ledger WHERE status='aktif' GROUP BY fund_position ORDER BY fund_position`),
      list(db,`SELECT c.fund_position,COUNT(*) AS count,
          COALESCE(SUM(c.cash_in_rp-c.cash_out_rp),0) AS amount_rp
        FROM waste_cash_ledger c WHERE c.status='aktif' AND (c.cash_in_rp<>0 OR c.cash_out_rp<>0)
        AND NOT EXISTS(SELECT 1 FROM treasury_bank_source_coverage x WHERE x.source_id=c.id)
        AND NOT EXISTS(SELECT 1 FROM treasury_events t WHERE t.request_key='source:bank:'||c.id)
        AND NOT EXISTS(SELECT 1 FROM treasury_source_exclusions e WHERE e.source_key='source:bank:'||c.id)
        GROUP BY c.fund_position`),
      list(db,`SELECT c.source_id FROM treasury_bank_source_coverage c
        LEFT JOIN waste_cash_ledger s ON s.id=c.source_id
        WHERE s.id IS NULL OR s.status!='aktif' OR
          c.captured_amount_rp<>COALESCE(s.cash_in_rp-s.cash_out_rp,0) LIMIT 25`)
    ]);
    return ok({catalog,confirmed:!!config.confirmed_at,confirmedOn:config.confirmed_on||null,
      openingCount:Number(openings?.n||0),openingDate:openings?.date_first||null,
      openingDateConsistent:!openings?.date_first||openings.date_first===openings.date_last,totalRp:total,balances,openingBalances,
      history:history.slice(0,800),riwayatLengkap:complete,
      sources:sources.pending,sourcePartial:sources.partial,sourceWarnings:sources.warnings,
      bankSourceBalances:bankSourceTotals.map(x=>({fundId:treasuryBankFund(x.fund_position),sourcePosition:x.fund_position,
        amountRp:Number(x.amount_rp||0)})).filter(x=>x.fundId),
      bankPendingCounts:bankUnreviewed.map(x=>({fundId:treasuryBankFund(x.fund_position),
        count:Number(x.count||0),amountRp:Number(x.amount_rp||0)})).filter(x=>x.fundId),
      bankCoverageWarnings:bankCoverageWarnings.map(x=>x.source_id),
      excludedSources:exclusions.slice(0,100),exclusionPartial:exclusions.length>100,
      sourceIntegration:"reconciliation-required"});
  }
  if(method!=="POST")return err("Metode tidak tersedia.",405);
  if(env.FINANCE_WRITE_ENABLED!=="true")return err("Pencatatan keuangan belum diaktifkan.",503);
  const origin=request.headers.get("origin")||"";
  if(origin&&!["https://flamboyan4.web.id","https://www.flamboyan4.web.id"].includes(origin))
    return err("Asal permintaan tidak diizinkan.",403);
  let p;try{p=await body(request)}catch(e){return err("Isian tidak valid.",400)}
  if(p.action==="reconcile-jersey-receipts")return ok({imported:await treasuryReconcileLegacyJersey(db,who,config)});
  if(p.action==="approve-bank-balance"){
    if(!config.confirmed_at)return err("Sahkan saldo awal terlebih dahulu.",409);
    return treasuryApproveBankBalance(db,who,catalog,p);
  }
  if(p.action==="exclude-source"||p.action==="restore-source"){
    if(!config.confirmed_at)return err("Sahkan saldo awal terlebih dahulu.",409);
    const key=String(p.sourceKey||"");
    if(!/^source:(book|bank|contribution|receipt):.{1,180}$/.test(key))
      return err("Referensi sumber tidak dikenal.",400);
    if(p.action==="exclude-source"){
      const reason=String(p.reason||"").trim();
      if(reason.length<5||reason.length>240)return err("Isi alasan pengecualian minimal 5 karakter.",400);
      const [type,id]=[key.split(":")[1],key.slice("source:".length+key.split(":")[1].length+1)];
      const row=await treasurySourceRow(db,type,id);
      if(!row)return err("Sumber sudah tidak tersedia. Muat ulang.",409);
      if(await one(db,"SELECT id FROM treasury_events WHERE request_key=?",[key]))
        return err("Sumber sudah disahkan. Gunakan koreksi kas, bukan pengecualian.",409);
      try{
        await db.batch([
          db.prepare("INSERT INTO treasury_source_exclusions(source_key,reason,excluded_by) VALUES(?,?,?)")
            .bind(key,reason,who.id),
          db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan','exclude_source','treasury_source_exclusions',?,?,?)")
            .bind("audit:"+crypto.randomUUID(),who.id,key,reason,JSON.stringify({sourceKey:key,reason}))
        ]);
      }catch{return err("Sumber sudah dikecualikan atau terjadi konflik.",409)}
      return ok({excluded:true});
    }
    const existing=await one(db,"SELECT reason FROM treasury_source_exclusions WHERE source_key=?",[key]);
    if(!existing)return err("Pengecualian tidak ditemukan.",404);
    await db.batch([
      db.prepare("DELETE FROM treasury_source_exclusions WHERE source_key=?").bind(key),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan','restore_source','treasury_source_exclusions',?,?,?)")
        .bind("audit:"+crypto.randomUUID(),who.id,key,"Pulihkan pemeriksaan",JSON.stringify({sourceKey:key,previousReason:existing.reason}))
    ]);
    return ok({restored:true});
  }
  if(p.action==="update-fund"){
    if(!config.confirmed_at)return err("Sahkan saldo awal dahulu.",409);
    const id=String(p.fundId||""),name=String(p.name||"").trim(),
      purpose=String(p.purpose||"").trim(),expectedName=String(p.expectedName||"");
    if(!/^fund:[a-f0-9-]{36}$/i.test(id)||name.length<3||name.length>70||
       purpose.length>200||/[\x00-\x1F\x7F]/.test(name+purpose))
      return err("Nama atau catatan tidak valid.",400);
    const existing=await one(db,"SELECT name,purpose FROM treasury_funds WHERE id=?",[id]);
    if(!existing)return err("Pos tidak ditemukan.",404);
    if(existing.name!==expectedName)return err("Pos berubah. Muat ulang.",409);
    if(existing.name!==name&&await one(db,"SELECT 1 AS found FROM treasury_entries WHERE fund_id=? LIMIT 1",[id]))
      return err("Nama pos yang sudah ada transaksi tidak bisa diubah. Catatannya masih bisa.",409);
    if(catalog.funds.some(f=>f.id!==id&&f.name.toLowerCase()===name.toLowerCase()))
      return err("Nama pos sudah digunakan.",409);
    try{
      const results=await db.batch([
        db.prepare("UPDATE treasury_funds SET name=?,purpose=? WHERE id=? AND name=?")
          .bind(name,purpose,id,expectedName),
        db.prepare(`INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json)
          SELECT ?,?,'pusat_keuangan','update_fund','treasury_funds',?,?,?
          WHERE changes()=1`)
          .bind("audit:"+crypto.randomUUID(),who.id,id,JSON.stringify(existing),JSON.stringify({name,purpose}))
      ]);
      if(Number(results[0]?.meta?.changes||0)!==1)return err("Pos berubah. Muat ulang.",409);
    }catch{return err("Nama pos sudah dipakai atau gagal disimpan.",409)}
    return ok({updated:true});
  }
  if(p.action==="remove-fund"||p.action==="restore-fund"){
    if(!config.confirmed_at)return err("Sahkan saldo awal lebih dahulu.",409);
    const id=String(p.fundId||"");
    if(!/^fund:[a-f0-9-]{36}$/i.test(id))return err("Pos dana tidak valid.",400);
    const fund=await one(db,"SELECT id,name,active FROM treasury_funds WHERE id=?",[id]);
    if(!fund)return err("Pos dana sudah tidak ada.",404);
    const balance=await one(db,`SELECT COUNT(*) AS count,MAX(ABS(balance)) AS highest
      FROM (SELECT location_id,SUM(amount_rp) AS balance
        FROM treasury_entries WHERE fund_id=? GROUP BY location_id)`,[id]);
    if(p.action==="remove-fund"){
      if(!Number(fund.active))return err("Pos sudah tidak aktif.",409);
      if(Number(balance?.highest||0)!==0)return err("Masih ada uang. Pindahkan atau selesaikan saldonya dulu.",409);
      const hasHistory=Number(balance?.count||0)>0;
      const stmt=hasHistory?
        db.prepare(`UPDATE treasury_funds SET active=0 WHERE id=? AND active=1 AND NOT EXISTS(
         SELECT 1 FROM treasury_entries WHERE fund_id=? GROUP BY location_id HAVING SUM(amount_rp)<>0)`).bind(id,id):
        db.prepare("DELETE FROM treasury_funds WHERE id=? AND active=1 AND NOT EXISTS(SELECT 1 FROM treasury_entries WHERE fund_id=?)").bind(id,id);
      const results=await db.batch([
        stmt,
        db.prepare(`INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json)
         SELECT ?,?,'pusat_keuangan',?,'treasury_funds',?,?,?
         WHERE changes()=1`)
         .bind("audit:"+crypto.randomUUID(),who.id,hasHistory?"archive_fund":"delete_fund",
           id,fund.name,JSON.stringify({id,name:fund.name,hasHistory}))
      ]);
      if(Number(results[0]?.meta?.changes||0)!==1)return err("Pos berubah. Muat ulang.",409);
      return ok({removed:true,archived:hasHistory});
    }
    if(Number(fund.active))return err("Pos ini sudah aktif.",409);
    const results=await db.batch([
      db.prepare("UPDATE treasury_funds SET active=1 WHERE id=? AND active=0").bind(id),
      db.prepare(`INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json)
       SELECT ?,?,'pusat_keuangan','restore_fund','treasury_funds',?,?,?
       WHERE changes()=1`)
       .bind("audit:"+crypto.randomUUID(),who.id,id,fund.name,JSON.stringify({id,restored:true}))
    ]);
    if(Number(results[0]?.meta?.changes||0)!==1)return err("Gagal mengaktifkan pos.",409);
    return ok({restored:true});
  }
  if(p.action==="create-fund"){
    const name=String(p.name||"").trim(),purpose=String(p.purpose||"").trim();
    if(name.length<3||name.length>70||purpose.length>200||/[\x00-\x1F\x7F]/.test(name+purpose))
      return err("Nama pos harus 3–70 karakter dan catatan maksimal 200 karakter.",400);
    if(catalog.funds.some(f=>f.name.toLowerCase()===name.toLowerCase()))
      return err("Pos dana dengan nama ini sudah tersedia.",409);
    const id="fund:"+crypto.randomUUID(),location="cash:"+id;
    try{
      await db.batch([
        db.prepare("INSERT INTO treasury_funds(id,name,cash_location,purpose,created_by) VALUES(?,?,?,?,?)")
          .bind(id,name,location,purpose,who.id),
        db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan','create_fund','treasury_funds',?,?,?)")
          .bind("audit:"+crypto.randomUUID(),who.id,id,name,JSON.stringify({name,purpose,cash_location:location}))
      ]);
    }catch{return err("Pos dana gagal dibuat atau nama sudah dipakai.",409)}
    return ok({id,name,created:true},201);
  }
  // Periksa satu transaksi sumber, lalu sahkan. Tidak ada impor massal otomatis:
  // pencatatan yang sudah berada di saldo awal tidak boleh dihitung kedua kali.
  if(p.action==="link"||p.action==="sync-book"){
    if(!config.confirmed_at)return err("Sahkan saldo awal sebelum mencocokkan transaksi.",409);
    if(p.action==="sync-book")return err("Gunakan Periksa & Sahkan pada masing-masing transaksi.",409);
    const type=String(p.sourceType||""),id=String(p.sourceId||"");
    const location=String(p.location||"");
    if(!["bank","book","contribution","receipt"].includes(type)||id.length<1||id.length>180)
      return err("Referensi transaksi tidak valid.",400);
    const row=await treasurySourceRow(db,type,id);
    if(!row||!Number.isSafeInteger(row.amount)||row.amount===0)
      return err("Transaksi sumber berubah, dibatalkan, atau tidak valid.",409);
    if(row.date<config.confirmed_on)
      return err("Tanggal sebelum saldo awal, tidak boleh dibukukan ulang.",409);
    if(row.date===config.confirmed_on&&p.sameDayConfirmed!=="SUDAH DIPERIKSA")
      return err("Transaksi bertanggal saldo awal; pastikan uang belum dihitung lalu konfirmasi.",409);
    if(!Number.isSafeInteger(p.expectedAmountRp)||p.expectedAmountRp!==row.amount||
       String(p.expectedFundId||"")!==row.fund)
      return err("Nominal atau pos berubah di sumber. Muat ulang sebelum mengesahkan.",409);
    const fund=catalog.funds.find(f=>f.id===row.fund);
    if(!fund||fund.active===false||!["qris","mandiri",fund.cash].includes(location))
      return err("Pilih tempat uang yang sesuai.",400);
    const key="source:"+type+":"+id;
    if(await one(db,"SELECT source_key FROM treasury_source_exclusions WHERE source_key=?",[key]))
      return err("Sumber ini ditandai sudah tercakup. Pulihkan dahulu bila ingin disahkan.",409);
    if(await one(db,"SELECT id FROM treasury_events WHERE request_key=?",[key]))
      return err("Transaksi ini sudah dicocokkan.",409);
    try{await treasurySourceBatch(env,who,[row],()=>location)}
    catch{return err("Pengesahan ditolak: saldo sumber kurang, data berubah, atau sudah diproses.",409)}
    return ok({imported:1,approved:true});
  }
  // Saldo awal satu formulir: seluruh kombinasi pos/tempat disimpan atomik.
  // Koreksi sebelum disahkan berupa jurnal selisih, bukan UPDATE/DELETE sejarah.
  if(p.action==="opening-grid"){
    if(config.confirmed_at)return err("Saldo awal sudah disahkan dan tidak dapat diubah.",409);
    const date=String(p.date||""),key=String(p.requestKey||"");
    if(!validDate(date)||!/^[a-f0-9-]{36}$/i.test(key)||!Array.isArray(p.positions))
      return err("Tanggal atau format saldo awal tidak valid.",400);
    const allowedPositions=catalog.funds.flatMap(f=>[f.cash,"qris","mandiri"].map(l=>({fundId:f.id,locationId:l})));
    if(p.positions.length!==allowedPositions.length||allowedPositions.length>306)
      return err("Isian saldo awal belum lengkap. Muat ulang.",400);
    const allowedSet=new Set(allowedPositions.map(x=>x.fundId+"|"+x.locationId));
    const unique=new Set(),positions=[];
    for(const x of p.positions){
      const fund=String(x?.fundId||""),location=String(x?.locationId||""),value=x?.amountRp;
      const positionKey=fund+"|"+location;
      if(!allowedSet.has(positionKey)||unique.has(positionKey)||
         !Number.isSafeInteger(value)||value<0||value>10000000000)
        return err("Pos, tempat, atau nominal saldo awal tidak valid.",400);
      unique.add(positionKey);positions.push({fund,location,amount:value});
    }
    positions.sort((a,b)=>(a.fund+"|"+a.location).localeCompare(b.fund+"|"+b.location));
    const fingerprint=await sha(JSON.stringify({date,positions}));
    const previous=await one(db,"SELECT id,payload_hash FROM treasury_events WHERE request_key=?",[key]);
    if(previous)return previous.payload_hash===fingerprint?ok({id:previous.id,duplicate:true}):
      err("Kunci penyimpanan telah digunakan untuk data berbeda.",409);
    const existingDates=await one(db,"SELECT MIN(occurred_on) AS first_date,MAX(occurred_on) AS last_date FROM treasury_events WHERE kind='opening'");
    if(existingDates?.first_date&&(existingDates.first_date!==existingDates.last_date||existingDates.first_date!==date))
      return err("Tanggal saldo awal harus sama dengan tanggal yang sudah tersimpan.",409);
    const currentRows=await list(db,"SELECT fund_id,location_id,COALESCE(SUM(amount_rp),0) AS amount_rp FROM treasury_entries GROUP BY fund_id,location_id");
    const currentMap=new Map(currentRows.map(x=>[x.fund_id+"|"+x.location_id,Number(x.amount_rp)]));
    // Jangan anggap jurnal mutasi sebagai saldo pembuka jika ada transaksi yang tidak sah masuk sebelumnya.
    if(await one(db,"SELECT id FROM treasury_events WHERE kind!='opening' LIMIT 1"))
      return err("Ada transaksi bukan saldo awal. Periksa riwayat sebelum mengubah saldo pembuka.",409);
    const deltas=positions.map(x=>({...x,prior:currentMap.get(x.fund+"|"+x.location)||0}))
      .map(x=>({...x,delta:x.amount-x.prior})).filter(x=>x.delta!==0);
    if(!deltas.length)return ok({unchanged:true});
    const finalTotal=positions.reduce((n,x)=>n+x.amount,0);
    if(!Number.isSafeInteger(finalTotal)||finalTotal<=0)return err("Masukkan minimal satu saldo uang yang benar.",400);
    const eventId="treasury:opening-grid:"+crypto.randomUUID(),note="Saldo awal "+date;
    const statements=[db.prepare(`INSERT INTO treasury_events(id,request_key,payload_hash,kind,occurred_on,note,created_by)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM treasury_config WHERE id=1 AND confirmed_at IS NULL)`)
      .bind(eventId,key,fingerprint,"opening",date,note,who.id)];
    for(const [i,x] of deltas.entries()){
      // Di dalam D1.batch, semua saldo dicek ulang; konflik akan rollback seluruh formulir.
      statements.push(db.prepare(`INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp)
        VALUES(?,?,?,?,CASE WHEN (SELECT COALESCE(SUM(amount_rp),0) FROM treasury_entries
        WHERE fund_id=? AND location_id=?)=? THEN ? ELSE 0 END)`)
        .bind(eventId+":"+i,eventId,x.fund,x.location,x.fund,x.location,x.prior,x.delta));
    }
    statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan','opening_grid','treasury_events',?,?,?)")
      .bind("audit:"+crypto.randomUUID(),who.id,eventId,"Saldo awal per tempat",
        JSON.stringify({date,changes:deltas.map(x=>({fund:x.fund,location:x.location,from:x.prior,to:x.amount}))})));
    try{await db.batch(statements)}catch{
      const winner=await one(db,"SELECT id,payload_hash FROM treasury_events WHERE request_key=?",[key]);
      if(winner)return winner.payload_hash===fingerprint?ok({id:winner.id,duplicate:true}):
        err("Kunci penyimpanan telah digunakan untuk data berbeda.",409);
      return err("Saldo awal tidak tersimpan. Data mungkin berubah; muat ulang dan periksa kembali.",409);
    }
    return ok({saved:true,updatedPositions:deltas.length,totalRp:finalTotal},201);
  }
  if(p.action==="confirm"){
    const date=String(p.date||"");
    if(config.confirmed_at)return err("Saldo awal sudah dikunci.",409);
    if(p.confirmation!=="SALDO COCOK"||!validDate(date))return err("Tanggal atau konfirmasi saldo tidak benar.",400);
    const last=await one(db,"SELECT MAX(occurred_on) AS tanggal FROM treasury_events WHERE kind='opening'");
    if(!last?.tanggal||date<last.tanggal)return err("Isi saldo awal terlebih dahulu dan gunakan tanggal yang sesuai.",409);
    const checked=await one(db,"SELECT COUNT(*) AS n FROM (SELECT SUM(amount_rp) AS balance FROM treasury_entries GROUP BY fund_id,location_id HAVING balance<0)");
    if(Number(checked?.n||0))return err("Saldo awal memiliki posisi negatif.",409);
    const inconsistent=await one(db,"SELECT MIN(occurred_on) AS first_date,MAX(occurred_on) AS last_date FROM treasury_events WHERE kind='opening'");
    if(inconsistent?.first_date!==date||inconsistent?.last_date!==date)
      return err("Tanggal pengesahan harus sama dengan tanggal saldo awal.",409);
    const result=await db.prepare("UPDATE treasury_config SET confirmed_on=?,confirmed_at=CURRENT_TIMESTAMP,confirmed_by=? WHERE id=1 AND confirmed_at IS NULL").bind(date,who.id).run();
    return Number(result.meta?.changes||0)===1?ok({confirmed:true,confirmedOn:date}):err("Saldo awal sudah dikunci dari sesi lain.",409);
  }
  const kind=String(p.action||"");
  if(!["opening","incoming","outgoing","move","allocation"].includes(kind))return err("Jenis transaksi tidak dikenal.",400);
  if(kind==="opening"&&config.confirmed_at)return err("Saldo awal sudah dikunci; gunakan koreksi tercatat.",409);
  if(kind!=="opening"&&!config.confirmed_at)return err("Cocokkan dan sahkan saldo awal lebih dahulu.",409);
  const amount=Number(p.amountRp),date=String(p.date||""),note=String(p.note||"").trim(),key=String(p.requestKey||"");
  const fromFund=String(p.fromFund||""),fromLoc=String(p.fromLocation||"");
  const toFund=String(p.toFund||""),toLoc=String(p.toLocation||"");
  if(!Number.isSafeInteger(amount)||amount<1||amount>10000000000||!validDate(date)||
     note.length<4||note.length>240||!/^[a-f0-9-]{36}$/i.test(key)||
     config.confirmed_on&&date<config.confirmed_on)
    return err("Tanggal, nominal, keterangan, atau kunci transaksi tidak valid.",400);
  const lookup=new Map(catalog.funds.map(f=>[f.id,f]));
  const allowed=(fund,location)=>{
    const info=lookup.get(fund);
    return !!info&&info.active!==false&&["qris","mandiri",info.cash].includes(location);
  };
  let entries=[];
  if(kind==="opening"||kind==="incoming"){
    if(!allowed(toFund,toLoc))return err("Pilih pos dan tempat penerimaan yang sesuai.",400);
    entries=[{fund:toFund,location:toLoc,amount}];
  }else if(kind==="outgoing"){
    if(!allowed(fromFund,fromLoc))return err("Pilih pos dan tempat pengeluaran yang sesuai.",400);
    entries=[{fund:fromFund,location:fromLoc,amount:-amount}];
  }else if(kind==="move"){
    if(!allowed(fromFund,fromLoc)||!allowed(fromFund,toLoc)||fromLoc===toLoc)
      return err("Tempat asal dan tujuan harus berbeda dalam pos yang sama.",400);
    entries=[{fund:fromFund,location:fromLoc,amount:-amount},{fund:fromFund,location:toLoc,amount}];
  }else{
    if(!allowed(fromFund,fromLoc)||!allowed(toFund,toLoc)||fromFund===toFund)
      return err("Pilih dua pos berbeda dengan tempat dana yang sesuai.",400);
    entries=[{fund:fromFund,location:fromLoc,amount:-amount},{fund:toFund,location:toLoc,amount}];
  }
  if(kind==="opening"){
    const has=await one(db,"SELECT e.id FROM treasury_entries e WHERE e.fund_id=? AND e.location_id=? LIMIT 1",[toFund,toLoc]);
    if(has)return err("Saldo awal pos dan tempat ini sudah diisi.",409);
  }
  const fingerprint=await sha(JSON.stringify({kind,amount,date,note,entries}));
  const prev=await one(db,"SELECT id,payload_hash FROM treasury_events WHERE request_key=?",[key]);
  if(prev)return prev.payload_hash===fingerprint?ok({id:prev.id,duplicate:true}):err("Kunci permintaan telah dipakai untuk transaksi lain.",409);
  const eventId="treasury:"+crypto.randomUUID();
  const statements=[db.prepare("INSERT INTO treasury_events(id,request_key,payload_hash,kind,occurred_on,note,created_by) VALUES(?,?,?,?,?,?,?)")
    .bind(eventId,key,fingerprint,kind,date,note,who.id)];
  entries.forEach((line,index)=>{
    // Seluruh debit memeriksa saldo dalam transaksi D1 yang sama; CHECK melarang overdraft.
    // Untuk opening, pastikan rekening/pos ini tetap kosong meskipun ada request paralel.
    const sql=kind==="opening"?
      "INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp) VALUES(?,?,?,?,CASE WHEN NOT EXISTS(SELECT 1 FROM treasury_entries WHERE fund_id=? AND location_id=?) THEN ? ELSE 0 END)":
      line.amount<0?
      "INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp) VALUES(?,?,?,?,CASE WHEN (SELECT COALESCE(SUM(amount_rp),0) FROM treasury_entries WHERE fund_id=? AND location_id=?)>=? THEN ? ELSE 0 END)":
      "INSERT INTO treasury_entries(id,event_id,fund_id,location_id,amount_rp) VALUES(?,?,?,?,?)";
    const id=eventId+":"+index;
    statements.push(kind==="opening"?
      db.prepare(sql).bind(id,eventId,line.fund,line.location,line.fund,line.location,line.amount):
      line.amount<0?
        db.prepare(sql).bind(id,eventId,line.fund,line.location,line.fund,line.location,-line.amount,line.amount):
        db.prepare(sql).bind(id,eventId,line.fund,line.location,line.amount));
  });
  statements.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pusat_keuangan',?,'treasury_events',?,?,?)")
    .bind("audit:"+crypto.randomUUID(),who.id,kind,eventId,note,JSON.stringify({entries,date,amountRp:amount})));
  try{await db.batch(statements)}catch(e){
    const winner=await one(db,"SELECT id,payload_hash FROM treasury_events WHERE request_key=?",[key]);
    if(winner)return winner.payload_hash===fingerprint?ok({id:winner.id,duplicate:true}):err("Kunci permintaan tidak cocok.",409);
    return err("Tidak disimpan. Periksa saldo tersedia, saldo awal ganda, atau perubahan bersamaan.",409);
  }
  return ok({id:eventId,kind,amountRp:amount},201);
}
__name(treasuryApi,"treasuryApi");

// Reusable project data modules. Financial history is never deleted or cross-posted to the cash journal.
// Additive per-project order columns. Core quantities and payments remain in the existing ledger.
async function projectOrderSchema(db){
 await db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS f4_project_order_fields(project_id TEXT PRIMARY KEY, fields_json TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)"),
  db.prepare("CREATE TABLE IF NOT EXISTS f4_project_order_extras(order_id TEXT PRIMARY KEY, project_id TEXT NOT NULL, values_json TEXT NOT NULL)"),
  db.prepare("CREATE INDEX IF NOT EXISTS idx_f4_project_order_extras_project ON f4_project_order_extras(project_id)")
 ]);
}
function normalizeProjectOrderFields(input){
 if(!Array.isArray(input)||input.length>20)throw Error("Maksimal 20 kolom tambahan.");
 const seen=new Set();return input.map(f=>{
  const key=String(f.key||""),label=String(f.label||"").trim(),type=String(f.type||"");
  if(!/^x_[a-z0-9]{8,32}$/.test(key)||seen.has(key)||!label||label.length>60||!["text","number","date","select"].includes(type))throw Error("Kolom tambahan tidak valid.");
  seen.add(key);
  const options=type==="select"?[...new Set((Array.isArray(f.options)?f.options:[]).map(x=>String(x).trim()).filter(Boolean))]:[];
  if(type==="select"&&(!options.length||options.length>30||options.some(x=>x.length>80)))throw Error("Dropdown harus memiliki 1–30 pilihan.");
  return {key,label,type,options,required:f.required===true};
 });
}
function normalizeProjectOrderExtras(fields,input,old={}){
 const value=input??{};if(typeof value!=="object"||Array.isArray(value))throw Error("Data kolom tidak valid.");
 const clean={...old};for(const f of fields){
  const v=String(Object.hasOwn(value,f.key)?value[f.key]??"":old[f.key]??"").trim();
  if(f.required&&!v)throw Error(f.label+" wajib diisi.");
  if(v.length>500)throw Error(f.label+" terlalu panjang.");
  if(v&&f.type==="number"&&(!Number.isFinite(Number(v))||Math.abs(Number(v))>1e12))throw Error(f.label+" harus angka.");
  if(v&&f.type==="date"&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v+"T12:00:00Z"))))throw Error(f.label+" harus tanggal.");
  if(v&&f.type==="select"&&!f.options.includes(v))throw Error(f.label+" tidak sesuai pilihan.");
  clean[f.key]=v;
 }return clean;
}
async function handleProjectModule(request,env,who,url){
  const denied=superadmin(who);if(denied)return denied;
  const mode=url.pathname.endsWith("/orders")?"orders":"contributions";
  const table=mode==="orders"?"portal_project_orders":"portal_project_contributions";
  const projectId=String(url.searchParams.get("projectId")||"").trim();
  if(!projectId||projectId.length>150)return err("Proyek wajib dipilih.",400);
  const db=env.DB;
  const project=await one(db,"SELECT id,title,project_kind FROM portal_project_cards WHERE id=?",[projectId]);
  if(!project)return err("Proyek tidak ditemukan.",404);
  if(project.project_kind!==(mode==="orders"?"pesanan":"penggalangan"))
    return err("Jenis proyek tidak mendukung tabel ini.",409);
  let customFields=[];
  if(mode==="orders"){await projectOrderSchema(db);const schema=await one(db,"SELECT fields_json FROM f4_project_order_fields WHERE project_id=?",[projectId]);customFields=normalizeProjectOrderFields(JSON.parse(schema?.fields_json||"[]"));}
  if(request.method==="GET"){
    const data=await list(db,"SELECT * FROM "+table+" WHERE project_id=? ORDER BY created_at DESC,id DESC LIMIT 501",[projectId]);
    if(data.length>500)return err("Daftar melebihi 500 baris. Tidak menampilkan laporan terpotong.",503);
    if(mode==="orders"){const extras=await list(db,"SELECT order_id,values_json FROM f4_project_order_extras WHERE project_id=?",[projectId]);const byId=new Map(extras.map(x=>[x.order_id,JSON.parse(x.values_json)]));for(const row of data)row.extra=byId.get(row.id)||{};}
    return ok({projectId,projectTitle:project.title,data,fields:customFields});
  }
  if(request.method!=="POST")return err("Metode tidak didukung.",405);
  const origin=request.headers.get("origin")||"";
  if(origin&&!["https://flamboyan4.web.id","https://www.flamboyan4.web.id"].includes(origin))
    return err("Asal permintaan tidak diizinkan.",403);
  let payload;try{payload=await body(request)}catch(e){return err(e.message,400)}
  const action=String(payload.action||"save"),id=String(payload.id||"");
  if(action==="schema"&&mode==="orders"){
   let next;try{next=normalizeProjectOrderFields(payload.fields);
    const count=await one(db,"SELECT COUNT(*) AS n FROM portal_project_orders WHERE project_id=?",[projectId]);
    if(Number(count?.n||0)>0)for(const before of customFields){const after=next.find(f=>f.key===before.key);if(!after||after.type!==before.type||before.options.some(v=>!after.options.includes(v)))throw Error("Kolom yang sudah dipakai tidak boleh dihapus, diganti jenis, atau dikurangi pilihannya. Data lama harus tetap terbaca.")}
   }catch(e){return err(e.message,400)}
   await db.batch([db.prepare("INSERT INTO f4_project_order_fields(project_id,fields_json) VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET fields_json=excluded.fields_json,updated_at=CURRENT_TIMESTAMP").bind(projectId,JSON.stringify(next)),
    db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)").bind("audit:"+crypto.randomUUID(),who.id,"project_module","schema","project_order_fields",projectId,JSON.stringify(customFields),JSON.stringify(next))]);
   return ok({fields:next});
  }
  if(!["save","cancel"].includes(action)||id.length>150)return err("Aksi atau ID tidak valid.",400);
  const old=id?await one(db,"SELECT * FROM "+table+" WHERE id=? AND project_id=?",[id,projectId]):null;
  if(id&&!old)return err("Catatan tidak ditemukan dalam proyek ini.",404);
  if(action==="cancel"){
    if(!old||old.status!=="aktif")return err("Hanya catatan aktif yang dapat dibatalkan.",409);
    await db.batch([
      db.prepare("UPDATE "+table+" SET status='dibatalkan',updated_at=CURRENT_TIMESTAMP WHERE id=? AND project_id=?").bind(id,projectId),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
       .bind("audit:"+crypto.randomUUID(),who.id,"project_module","cancel",table,id,JSON.stringify(old),JSON.stringify({...old,status:"dibatalkan"}))
    ]);
    return ok({id,canceled:true});
  }
  if(old&&old.status!=="aktif")return err("Catatan dibatalkan bersifat arsip dan tidak dapat diedit.",409);
  const val=payload.values;
  if(!val||typeof val!=="object"||Array.isArray(val))return err("Isian proyek tidak valid.",400);
  const limitText=(v,limit)=>String(v??"").trim().slice(0,limit);
  const rupiahField=(v)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<0||n>100000000000)throw Error("Nominal rupiah harus bilangan bulat 0 sampai 100 miliar.");return n};
  const method=limitText(val.payment_method,70);
  if(method.length>70)return err("Metode pembayaran terlalu panjang.",400);
  const notes=limitText(val.notes,500);
  let clean,cols,extra=null,oldExtra={};
  try{
    if(mode==="orders"){
      if(old){const saved=await one(db,"SELECT values_json FROM f4_project_order_extras WHERE order_id=? AND project_id=?",[id,projectId]);oldExtra=JSON.parse(saved?.values_json||"{}")}
      extra=normalizeProjectOrderExtras(customFields,val.extra,oldExtra);
      const resident=limitText(val.resident,160),item=limitText(val.item_name,180);
      const quantity=Number(val.quantity),price=rupiahField(val.unit_price_rp),paid=rupiahField(val.paid_rp);
      if(!resident||!item||!Number.isSafeInteger(quantity)||quantity<1||quantity>10000)
        return err("Nama pemesan, barang, dan jumlah harus valid.",400);
      const due=quantity*price;if(!Number.isSafeInteger(due)||due>100000000000)return err("Total harga melebihi batas.",400);
      clean={resident,item_name:item,quantity,unit_price_rp:price,amount_due_rp:due,paid_rp:paid,payment_method:method,notes};
      cols=["resident","item_name","quantity","unit_price_rp","amount_due_rp","paid_rp","payment_method","notes"];
    }else{
      const contributor=limitText(val.contributor,160),amount=rupiahField(val.amount_rp);
      const date=String(val.contributed_on||"").trim();
      if(!contributor||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+"T12:00:00Z")))
        return err("Nama penyumbang dan tanggal harus valid.",400);
      clean={contributor,amount_rp:amount,payment_method:method,contributed_on:date,notes};
      cols=["contributor","amount_rp","payment_method","contributed_on","notes"];
    }
  }catch(e){return err(e.message||"Isian tidak valid.",400)}
  const extraWrite=orderId=>db.prepare("INSERT INTO f4_project_order_extras(order_id,project_id,values_json) VALUES(?,?,?) ON CONFLICT(order_id) DO UPDATE SET values_json=excluded.values_json").bind(orderId,projectId,JSON.stringify(extra));
  if(old){
    const next={...old,...clean,...(extra?{extra}:{})};
    const increase=mode==="orders"?Number(clean.paid_rp)-Number(old.paid_rp||0):0;
    const observed=increase>0?treasuryReceiptObservation(db,"project_order",id,"project:"+projectId,increase,
      "Pembayaran barang — "+String(clean.resident||"").slice(0,95)):null;
    await db.batch([
      db.prepare("UPDATE "+table+" SET "+cols.map(k=>k+"=?").join(",")+",updated_at=CURRENT_TIMESTAMP WHERE id=? AND project_id=?")
        .bind(...cols.map(k=>clean[k]),id,projectId),
      ...(extra?[extraWrite(id)]:[]),
      ...(observed?[observed]:[]),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
        .bind("audit:"+crypto.randomUUID(),who.id,"project_module","edit",table,id,JSON.stringify({...old,...(extra?{extra:oldExtra}:{})}),JSON.stringify(next))
    ]);
    return ok({id,updated:true});
  }
  const newId=(mode==="orders"?"project-order:":"project-contribution:")+crypto.randomUUID();
  const observed=mode==="orders"&&Number(clean.paid_rp)>0?
    treasuryReceiptObservation(db,"project_order",newId,"project:"+projectId,Number(clean.paid_rp),
      "Pembayaran barang — "+String(clean.resident||"").slice(0,95)):null;
  await db.batch([
    db.prepare("INSERT INTO "+table+"(id,project_id,"+cols.join(",")+") VALUES("+Array(cols.length+2).fill("?").join(",")+")")
      .bind(newId,projectId,...cols.map(k=>clean[k])),
    ...(extra?[extraWrite(newId)]:[]),
    ...(observed?[observed]:[]),
    db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
      .bind("audit:"+crypto.randomUUID(),who.id,"project_module","create",table,newId,null,JSON.stringify({project_id:projectId,...clean,...(extra?{extra}:{})}))
  ]);
  return ok({id:newId,created:true},201);
}
__name(handleProjectModule,"handleProjectModule");
// Scoped deletion for publications, never transactions or account/master records.
async function deleteBankManagedContent(request,env,who,kind){
  const denied=superadmin(who);if(denied)return denied;
  const guard=guardedWrite(who,env);if(guard)return guard;
  const origin=request.headers.get("origin")||"";
  if(origin&&!["https://flamboyan4.web.id","https://www.flamboyan4.web.id"].includes(origin))return err("Asal permintaan tidak diizinkan.",403);
  let p;try{p=await body(request)}catch(e){return err(e.message,400)}
  const id=String(p.id||"");
  if(!id||id.length>150)return err("ID konten tidak valid.",400);
  const db=env.DB,table=kind==="albums"?"albums":kind==="progress"?"progress_entries":"inventory";
  const old=await one(db,"SELECT * FROM "+table+" WHERE id=?",[id]);
  if(!old)return err("Konten tidak ditemukan; muat ulang daftar.",404);
  if(kind==="inventory"&&(old.category!=="bank_sampah"||Number(old.active)!==1))
    return err("Hanya inventaris Bank Sampah aktif yang dapat diarsipkan.",403);
  const audit=db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?)")
    .bind("audit:"+crypto.randomUUID(),who.id,"bank_content",kind==="inventory"?"archive":"delete",table,id,JSON.stringify(old),null);
  let queries;
  if(kind==="albums"){
    queries=[db.prepare("DELETE FROM album_media WHERE album_id=?").bind(id),db.prepare("DELETE FROM albums WHERE id=?").bind(id),audit];
  }else if(kind==="progress"){
    queries=[db.prepare("DELETE FROM bank_progress_photos WHERE progress_id=?").bind(id),db.prepare("DELETE FROM progress_entries WHERE id=?").bind(id),audit];
  }else{
    // Inventory may be referenced by cash purchases; retire it, preserve financial history.
    queries=[db.prepare("UPDATE inventory SET active=0 WHERE id=? AND category='bank_sampah' AND active=1").bind(id),audit];
  }
  try{await db.batch(queries)}catch(e){return err("Konten memiliki referensi atau gagal dihapus; tidak ada perubahan.",409)}
  return ok({id,deleted:true,archived:kind==="inventory"});
}
__name(deleteBankManagedContent,"deleteBankManagedContent");

/* Galeri Warga: tabel terpisah, tidak menyentuh pembukuan atau arsip Bank Sampah. */
let f4GallerySetup=null;
async function f4GallerySchema(db){
 if(!f4GallerySetup){
  f4GallerySetup=(async()=>{
   const statements=[
    "CREATE TABLE IF NOT EXISTS f4_gallery_albums(id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',created_by TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'aktif',drive_folder_id TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    "CREATE TABLE IF NOT EXISTS f4_gallery_photos(id TEXT PRIMARY KEY,album_ref TEXT NOT NULL,drive_file_id TEXT NOT NULL UNIQUE,drive_folder_id TEXT NOT NULL,uploader_id TEXT NOT NULL,filename TEXT NOT NULL,caption TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'baru',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    "CREATE INDEX IF NOT EXISTS idx_f4_gallery_photos_album ON f4_gallery_photos(album_ref,status,created_at)",
    "CREATE TABLE IF NOT EXISTS f4_gallery_upload_groups(photo_ref TEXT PRIMARY KEY, uploader_id TEXT NOT NULL, batch_id TEXT NOT NULL, position INTEGER NOT NULL)",
    "CREATE INDEX IF NOT EXISTS idx_f4_gallery_upload_groups_batch ON f4_gallery_upload_groups(uploader_id,batch_id,position)",
    "CREATE TABLE IF NOT EXISTS f4_gallery_reactions(target_type TEXT NOT NULL,target_id TEXT NOT NULL,account_id TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(target_type,target_id,account_id))",
    "CREATE TABLE IF NOT EXISTS f4_gallery_comments(id TEXT PRIMARY KEY,target_type TEXT NOT NULL,target_id TEXT NOT NULL,account_id TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'aktif',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    "CREATE INDEX IF NOT EXISTS idx_f4_gallery_comments_target ON f4_gallery_comments(target_type,target_id,status,created_at)",
    "CREATE TABLE IF NOT EXISTS f4_gallery_reports(id TEXT PRIMARY KEY,target_type TEXT NOT NULL,target_id TEXT NOT NULL,account_id TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
     "CREATE TABLE IF NOT EXISTS f4_gallery_share_links(code TEXT PRIMARY KEY,album_ref TEXT NOT NULL,photo_ref TEXT NOT NULL DEFAULT '',image_drive_id TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(album_ref,photo_ref))",
    "CREATE TABLE IF NOT EXISTS f4_gallery_tags(target_type TEXT NOT NULL,target_id TEXT NOT NULL,member_id TEXT NOT NULL,position_x REAL,position_y REAL,added_by TEXT NOT NULL,PRIMARY KEY(target_type,target_id,member_id))",
    "CREATE INDEX IF NOT EXISTS idx_f4_gallery_tags_member ON f4_gallery_tags(member_id)",
    "CREATE TABLE IF NOT EXISTS f4_gallery_tag_reads(member_id TEXT NOT NULL,target_id TEXT NOT NULL,read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(member_id,target_id))",
    "CREATE TABLE IF NOT EXISTS f4_gallery_categories(album_ref TEXT PRIMARY KEY,category TEXT NOT NULL DEFAULT '',updated_by TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS f4_gallery_photo_categories(photo_ref TEXT PRIMARY KEY,category TEXT NOT NULL DEFAULT '',updated_by TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS idx_f4_gallery_photo_categories_category ON f4_gallery_photo_categories(category,photo_ref)"
   ];
   await db.batch(statements.map(statement=>db.prepare(statement)));
  })().catch(e=>{f4GallerySetup=null;throw e});
 }
 return f4GallerySetup;
}
__name(f4GallerySchema,"f4GallerySchema");
// Identitas folder bukan secret. OAuth tetap hanya dibaca dari binding server Worker.
const F4_GALLERY_ROOT_FOLDER_ID="1Vfc92ToG71v2QfibvFz4p5s2d-_bMp-3";
const F4_GALLERY_UPLOAD_FOLDER_ID="1WZ1LoNjK0S1hP14vlgGW1IY7tvYfA8_a";
function f4GalleryUploadFolder(env){
 return String(env.GALLERY_UPLOAD_FOLDER_ID||F4_GALLERY_UPLOAD_FOLDER_ID).trim();
}
__name(f4GalleryUploadFolder,"f4GalleryUploadFolder");
function f4GalleryDriveReady(env){
 return Boolean(env.GALLERY_DRIVE_CLIENT_ID&&env.GALLERY_DRIVE_CLIENT_SECRET&&env.GALLERY_DRIVE_REFRESH_TOKEN);
}
__name(f4GalleryDriveReady,"f4GalleryDriveReady");
async function f4GalleryDriveToken(env){
 if(!f4GalleryDriveReady(env))throw Error("Google Drive belum dihubungkan oleh pengelola.");
 const params=new URLSearchParams({client_id:env.GALLERY_DRIVE_CLIENT_ID,client_secret:env.GALLERY_DRIVE_CLIENT_SECRET,
  refresh_token:env.GALLERY_DRIVE_REFRESH_TOKEN,grant_type:"refresh_token"});
 const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:params});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data.access_token){
  const code=String(data.error||"");
  if(code==="invalid_grant")throw Error("Refresh Token Google sudah tidak berlaku. Buat ulang token di OAuth Playground.");
  if(code==="invalid_client")throw Error("Client ID atau Client Secret tidak cocok. Periksa secret Cloudflare.");
  if(code==="invalid_scope")throw Error("Izin Google Drive tidak sesuai. Perbarui scope OAuth Google Drive.");
  throw Error("Google menolak otorisasi Drive (HTTP "+response.status+").");
 }
 return data.access_token;
}
__name(f4GalleryDriveToken,"f4GalleryDriveToken");
async function f4GalleryDriveRequest(token,path,options={}){
 const headers=new Headers(options.headers||{});headers.set("authorization","Bearer "+token);
 const response=await fetch("https://www.googleapis.com/drive/v3/"+path,{...options,headers});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){
  if(response.status===403)throw Error("Akun Google tidak memiliki izin yang diperlukan untuk operasi Google Drive (403).");
  if(response.status===404)throw Error("Folder atau file Google Drive tidak ditemukan oleh akun ini (404).");
  if(response.status===401)throw Error("Otorisasi Google Drive kedaluwarsa atau dicabut (401).");
  throw Error("Google Drive menolak operasi (HTTP "+response.status+").");
 }
 return data;
}
__name(f4GalleryDriveRequest,"f4GalleryDriveRequest");
function f4GalleryR2Id(id){return /^r2:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(String(id||""));}
function f4GalleryR2Key(id){return "gallery/photos/"+String(id).slice(3);}
function f4GalleryImageUrl(id){return f4GalleryR2Id(id)?"https://api.flamboyan4.web.id/api/v2/gallery/image/"+encodeURIComponent(id):"https://lh3.googleusercontent.com/d/"+encodeURIComponent(id);}
async function f4GalleryR2Read(req,env,id){
 if(!["GET","HEAD"].includes(req.method))return err("Metode tidak didukung.",405);
 if(!env.PHOTOS)return err("Penyimpanan foto belum tersedia.",503);
 if(!f4GalleryR2Id(id))return err("Foto tidak ditemukan.",404);
 const photo=await one(env.DB,"SELECT album_ref FROM f4_gallery_photos WHERE drive_file_id=? AND status IN ('baru','ditinjau')",[id]);
 if(!photo||!await f4GalleryAlbum(env.DB,photo.album_ref))return err("Foto tidak ditemukan.",404);
 const key=f4GalleryR2Key(id);
 const object=req.method==="HEAD"?await env.PHOTOS.head(key):await env.PHOTOS.get(key);
 if(!object)return err("Foto tidak ditemukan.",404);
 const type=object.httpMetadata?.contentType||"";
 if(!/^image\/(jpeg|png|webp)$/.test(type))return err("Jenis foto tidak didukung.",415);
 return new Response(req.method==="HEAD"?null:object.body,{headers:{"content-type":type,"content-length":String(object.size),"cache-control":"public, max-age=300","x-content-type-options":"nosniff","cross-origin-resource-policy":"cross-origin"}});
}
__name(f4GalleryImageUrl,"f4GalleryImageUrl");
function f4GalleryFolder(url){
 return String(url||"").match(/(?:\/folders\/|[?&]folderId=)([A-Za-z0-9_-]{12,})/)?.[1]||"";
}
__name(f4GalleryFolder,"f4GalleryFolder");
async function f4GalleryAlbum(db,ref){
 if(!ref||ref.length>180)return null;
 if(/^gfolder:[A-Za-z0-9_-]{12,100}$/.test(ref)){
  const folder=ref.slice(8);
  const doc=await one(db,"SELECT id,title FROM portal_documentation WHERE drive_url LIKE ? AND active=1 AND visibility='publik' LIMIT 1",["%"+folder+"%"]);
  return doc?{id:ref,title:doc.title,folder}:null;
 }
 if(ref.startsWith("galbum:")){
  const item=await one(db,"SELECT id,title,drive_folder_id FROM f4_gallery_albums WHERE id=? AND status='aktif'",[ref]);
  return item?{id:item.id,title:item.title,folder:item.drive_folder_id||""}:null;
 }
 const doc=await one(db,"SELECT id,title,drive_url FROM portal_documentation WHERE id=? AND active=1 AND visibility='publik'",[ref]);
 return doc?{id:doc.id,title:doc.title,folder:f4GalleryFolder(doc.drive_url)}:null;
}
__name(f4GalleryAlbum,"f4GalleryAlbum");
async function f4GalleryCheckTarget(db,type,id){
 if(!["album","photo"].includes(type)||!id||id.length>190)return false;
 if(type==="album")return Boolean(await f4GalleryAlbum(db,id));
 if(/^gdrive:[A-Za-z0-9_-]{12,100}$/.test(id))return true; // Foto arsip Drive; interaksi tulis tetap perlu login.
 const citizenPhoto=await one(db,"SELECT id FROM f4_gallery_photos WHERE id=? AND status IN ('baru','ditinjau')",[id]);
 if(citizenPhoto)return true;
 // Foto pada album publik Bank Sampah menggunakan tabel album_media, bukan f4_gallery_photos.
 // Gunakan ID media asli sebagai target reaksi/komentar; tabel sosial yang sama tetap dipakai.
 const bankPhoto=await one(db,`SELECT m.id FROM album_media m JOIN albums a ON a.id=m.album_id
  WHERE m.id=? AND m.media_type='foto' AND m.status='aktif'
   AND a.visibility='publik' AND a.status='aktif'
   AND (a.id LIKE 'album:api:%' OR a.id LIKE 'album:bank:%'
    OR LOWER(a.category) LIKE 'bank sampah:%' OR LOWER(a.category) LIKE 'bank_sampah:%'
    OR (LOWER(TRIM(a.title))='gorol membersihkan drop point' AND LOWER(TRIM(a.category))='kerja bakti'))
  LIMIT 1`,[id]);
 return Boolean(bankPhoto);
}
__name(f4GalleryCheckTarget,"f4GalleryCheckTarget");
// Public feed grouping: preserve real batch metadata; infer legacy groups only
// for the same account, album and caption within a short upload window.
function f4GalleryGroupPublicUploads(photos){
 const previous=new Map(),groups=new Map(),result=[];
 for(const row of photos){
  const {_uploaderId,...p}=row;
  if(p.batchId){result.push(p);continue;}
  const date=String(p.date||'');
  const time=/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(date)?Date.parse(date.replace(' ','T')+'Z'):Date.parse(date);
  if(!_uploaderId||!p.albumId||!Number.isFinite(time)||!/[T ]\d{2}:\d{2}/.test(date)){result.push(p);continue;}
  const key=JSON.stringify([_uploaderId,p.albumId,p.caption||'']);
  let group=previous.get(key);
  if(!group||Math.abs(group.last-time)>90000||Math.abs(group.first-time)>600000||group.rows.length>=12){group={first:time,last:time,rows:[]};previous.set(key,group);groups.set(p.id,group);}
  group.rows.push(p);group.last=time;result.push(p);
 }
 for(const [id,g] of groups)if(g.rows.length>1){
  g.rows.reverse().forEach((p,i)=>{p.legacyBatchId='legacy:'+id;p.position=i;});
 }
 return result;
}
async function f4GalleryPublic(db,env){
 const [albums,photos,suppressed]=await Promise.all([
  list(db,"SELECT id,title,description,CASE WHEN id LIKE 'galbum:resident:%' THEN '' ELSE drive_folder_id END AS folder,created_at AS date FROM f4_gallery_albums WHERE status='aktif' ORDER BY created_at DESC LIMIT 150"),
  list(db,"SELECT p.id,p.album_ref AS albumId,p.drive_file_id AS driveId,p.caption,p.created_at AS date,p.status,p.uploader_id AS _uploaderId,g.batch_id AS batchId,g.position AS position,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS uploader FROM f4_gallery_photos p LEFT JOIN f4_gallery_upload_groups g ON g.photo_ref=p.id AND g.uploader_id=p.uploader_id LEFT JOIN accounts a ON a.id=p.uploader_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id WHERE p.status IN ('baru','ditinjau') ORDER BY p.created_at DESC,p.id LIMIT 500"),
  list(db,"SELECT drive_file_id AS id FROM f4_gallery_photos WHERE status NOT IN ('baru','ditinjau') LIMIT 3000")
 ]);
 const data=f4GalleryGroupPublicUploads(photos).map(p=>({...p,url:f4GalleryImageUrl(p.driveId)}));
 const highlights=await Promise.all(data.slice(0,8).map(async p=>{
  const count=await one(db,"SELECT COUNT(*) AS n FROM f4_gallery_reactions WHERE target_type='photo' AND target_id=?",[p.id]);
  const comments=await list(db,"SELECT c.message,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS nama FROM f4_gallery_comments c LEFT JOIN accounts a ON a.id=c.account_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id WHERE c.target_type='photo' AND c.target_id=? AND c.status='aktif' ORDER BY c.created_at DESC LIMIT 2",[p.id]);
  return {...p,likes:Number(count?.n||0),comments};
 }));
 const popularRanks=await list(db,"SELECT p.id, (SELECT COUNT(*) FROM f4_gallery_reactions r WHERE r.target_type='photo' AND r.target_id=p.id) AS likes, (SELECT COUNT(*) FROM f4_gallery_comments c WHERE c.target_type='photo' AND c.target_id=p.id AND c.status='aktif') AS commentCount FROM f4_gallery_photos p WHERE p.status IN ('baru','ditinjau') AND p.created_at>=datetime('now','-30 days') ORDER BY (likes*2+commentCount*3) DESC,p.created_at DESC LIMIT 8");
 const popular=(await Promise.all(popularRanks.map(async row=>{
  const p=data.find(x=>x.id===row.id);if(!p)return null;
  const fromLatest=highlights.find(x=>x.id===p.id);
  const comments=fromLatest?.comments||await list(db,"SELECT c.message,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS nama FROM f4_gallery_comments c LEFT JOIN accounts a ON a.id=c.account_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id WHERE c.target_type='photo' AND c.target_id=? AND c.status='aktif' ORDER BY c.created_at DESC LIMIT 2",[p.id]);
  return {...p,likes:Number(row.likes||0),commentCount:Number(row.commentCount||0),comments};
 }))).filter(Boolean);
 const categories=await list(db,"SELECT album_ref AS albumId,category FROM f4_gallery_categories");
 return ok({albums,photos:data,highlights,popular,categories,suppressedDriveIds:suppressed.map(x=>x.id),uploadEnabled:f4GalleryDriveReady(env),uploadStorage:"drive",maxFiles:12,maxFileMb:5});
}
__name(f4GalleryPublic,"f4GalleryPublic");

/* Ranking Cerita Warga: seluruh foto publik, like terbanyak lebih dahulu.
   Arsip Drive diperiksa keanggotaan foldernya sebelum disajikan. */
async function f4GalleryMostLiked(db,env){
 const [uploads,archiveVotes,publicDocs,suppressed]=await Promise.all([
  list(db,"SELECT p.id,p.album_ref AS albumId,p.drive_file_id AS driveId,p.caption,p.created_at AS date,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS uploader,(SELECT COUNT(*) FROM f4_gallery_reactions r WHERE r.target_type='photo' AND r.target_id=p.id) AS likes,(SELECT COUNT(*) FROM f4_gallery_comments c WHERE c.target_type='photo' AND c.target_id=p.id AND c.status='aktif') AS commentCount,(SELECT COUNT(DISTINCT c.account_id) FROM f4_gallery_comments c WHERE c.target_type='photo' AND c.target_id=p.id AND c.status='aktif') AS commenterCount FROM f4_gallery_photos p LEFT JOIN accounts a ON a.id=p.uploader_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id WHERE p.status IN ('baru','ditinjau') ORDER BY likes DESC,commenterCount DESC,p.created_at DESC LIMIT 30"),
  list(db,"SELECT id,(SELECT COUNT(*) FROM f4_gallery_reactions r WHERE r.target_type='photo' AND r.target_id=ids.id) AS likes,(SELECT COUNT(*) FROM f4_gallery_comments c WHERE c.target_type='photo' AND c.target_id=ids.id AND c.status='aktif') AS commentCount,(SELECT COUNT(DISTINCT c.account_id) FROM f4_gallery_comments c WHERE c.target_type='photo' AND c.target_id=ids.id AND c.status='aktif') AS commenterCount FROM (SELECT target_id AS id FROM f4_gallery_reactions WHERE target_type='photo' AND target_id LIKE 'gdrive:%' UNION SELECT target_id AS id FROM f4_gallery_comments WHERE target_type='photo' AND status='aktif' AND target_id LIKE 'gdrive:%') ids ORDER BY likes DESC,commenterCount DESC LIMIT 30"),
  list(db,"SELECT id,title,description,drive_url,event_on FROM portal_documentation WHERE active=1 AND visibility='publik' AND (category IS NULL OR category NOT LIKE 'Bank Sampah:%') LIMIT 300"),
  list(db,"SELECT drive_file_id AS id FROM f4_gallery_photos WHERE status NOT IN ('baru','ditinjau') LIMIT 3000")
 ]);
 const deleted=new Set(suppressed.map(x=>x.id));
 const byFolder=new Map();
 for(const doc of publicDocs){
  const folder=f4GalleryFolder(doc.drive_url);
  if(folder)byFolder.set(folder,doc);
 }
 const photos=uploads.filter(x=>!deleted.has(x.driveId)).map(x=>({...x,url:f4GalleryImageUrl(x.driveId),
  likes:Number(x.likes||0),commentCount:Number(x.commentCount||0),commenterCount:Number(x.commenterCount||0),comments:[]}));
 // Recover historical rankings from the existing reaction/comment tables,
 // using the published public archive to validate file membership instead of
 // the broken Google Drive OAuth listing. No social records are modified.
 if(archiveVotes.length&&byFolder.size){
  let snapshot=null;
  try{
   const response=await fetch("https://flamboyan4.web.id/assets/data/portal-photo-index.json",
     {cf:{cacheTtl:300,cacheEverything:true}});
   if(response.ok)snapshot=await response.json();
  }catch(error){console.warn("Indeks foto arsip tidak terbaca untuk peringkat",String(error?.message||"").slice(0,140))}
  const validArchive=new Map();
  if(snapshot&&snapshot.folders&&typeof snapshot.folders==="object"){
   for(const [folder,media] of Object.entries(snapshot.folders)){
    const doc=byFolder.get(folder);
    if(!doc||!Array.isArray(media))continue;
    for(const file of media){
     if(!file||file.type!=="foto"||!/^[A-Za-z0-9_-]{12,110}$/.test(file.id||""))continue;
     validArchive.set("gdrive:"+file.id,{fileId:file.id,doc});
    }
   }
  }
  const legacy=await Promise.all(archiveVotes.slice(0,30).map(async row=>{
   const match=validArchive.get(String(row.id||""));
   if(!match||deleted.has(match.fileId)||photos.some(x=>x.driveId===match.fileId))return null;
   const comments=await list(db,"SELECT c.message,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS nama FROM f4_gallery_comments c LEFT JOIN accounts a ON a.id=c.account_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id WHERE c.target_type='photo' AND c.target_id=? AND c.status='aktif' ORDER BY c.created_at DESC LIMIT 2",[row.id]);
   return {id:row.id,albumId:match.doc.id,driveId:match.fileId,
    url:f4GalleryImageUrl(match.fileId),title:match.doc.title,
    caption:match.doc.title,date:match.doc.event_on||"",
    uploader:"Dokumentasi Flamboyan 4",likes:Number(row.likes||0),
    commentCount:Number(row.commentCount||0),commenterCount:Number(row.commenterCount||0),comments};
  }));
  photos.push(...legacy.filter(Boolean));
 }
 photos.sort((a,b)=>Number(b.likes||0)-Number(a.likes||0)||
  Number(b.commenterCount||0)-Number(a.commenterCount||0)||
  String(b.date||"").localeCompare(String(a.date||"")));
 // Dua foto dari album sama boleh sama-sama populer.
 return ok({popular:photos.slice(0,30)});
}
__name(f4GalleryMostLiked,"f4GalleryMostLiked");
async function f4GallerySocial(db,who,url){
 const type=url.searchParams.get("type")||"",id=url.searchParams.get("id")||"";
 if(!await f4GalleryCheckTarget(db,type,id))return err("Konten tidak tersedia.",404);
 const [likes,liked,comments]=await Promise.all([
  one(db,"SELECT COUNT(*) AS n FROM f4_gallery_reactions WHERE target_type=? AND target_id=?",[type,id]),
  who?one(db,"SELECT 1 AS yes FROM f4_gallery_reactions WHERE target_type=? AND target_id=? AND account_id=?",[type,id,who.id]):null,
  list(db,"SELECT c.id,c.message,c.created_at AS date,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS author FROM f4_gallery_comments c LEFT JOIN accounts a ON a.id=c.account_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id WHERE c.target_type=? AND c.target_id=? AND c.status='aktif' ORDER BY c.created_at DESC,c.id DESC LIMIT 40",[type,id])
 ]);
 return ok({likes:Number(likes?.n||0),liked:Boolean(liked),comments});
}
__name(f4GallerySocial,"f4GallerySocial");
// One resident album, keyed by the authenticated member, not by a changeable display name.
async function f4GalleryPersonalAlbum(env,who){
 const denied=requireRole(who,["anggota","admin","superadmin"]);if(denied)return denied;
 if(!who.member_id)return err("Akun belum terhubung ke data warga.",403);
 if(!f4GalleryDriveReady(env))return err("Google Drive belum terhubung.",503);
 const db=env.DB,member=await one(db,"SELECT id,display_name FROM members WHERE id=? AND status='aktif'",[who.member_id]);
 if(!member)return err("Data warga tidak ditemukan.",403);
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(member.id)));
 const id="galbum:resident:"+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 const title=String(member.display_name||"Warga").trim().replace(/[<>\\/\u0000-\u001f]/g,"_").slice(0,100)||"Warga";
 await db.prepare("INSERT OR IGNORE INTO f4_gallery_albums(id,title,created_by) VALUES(?,?,?)").bind(id,title,who.id).run();
 let row=await one(db,"SELECT id,title,status,drive_folder_id FROM f4_gallery_albums WHERE id=?",[id]);
 if(!row||row.status!=="aktif")return err("Album warga tidak aktif. Hubungi pengelola.",403);
 try{
  const token=await f4GalleryDriveToken(env),parent=f4GalleryUploadFolder(env);
  // Reserve a Drive-generated ID in D1 before creation. Concurrent requests
  // use the same ID, so a retry or two devices cannot create duplicate folders.
  if(!row.drive_folder_id){
   const generated=await f4GalleryDriveRequest(token,"files/generateIds?count=1&space=drive&type=files");
   const candidate=generated.ids?.[0];
   if(!candidate)throw Error("ID folder Google Drive belum tersedia.");
   await db.prepare("UPDATE f4_gallery_albums SET drive_folder_id=? WHERE id=? AND (drive_folder_id IS NULL OR drive_folder_id='')").bind(candidate,id).run();
   row=await one(db,"SELECT id,title,status,drive_folder_id FROM f4_gallery_albums WHERE id=?",[id]);
  }
  const folderId=row.drive_folder_id;
  const infoPath="files/"+encodeURIComponent(folderId)+"?fields=id,mimeType,parents,trashed,capabilities(canAddChildren)&supportsAllDrives=true";
  let folder;
  try{folder=await f4GalleryDriveRequest(token,infoPath)}
  catch(e){
   if(!String(e.message).includes("(404)"))throw e;
   try{
    await f4GalleryDriveRequest(token,"files?fields=id&supportsAllDrives=true",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:folderId,name:row.title,mimeType:"application/vnd.google-apps.folder",parents:[parent]})});
   }catch(createError){
    // A competing request may already have created the reserved ID.
    try{folder=await f4GalleryDriveRequest(token,infoPath)}catch{throw createError}
   }
   if(!folder)folder=await f4GalleryDriveRequest(token,infoPath);
  }
  if(folder.trashed||folder.mimeType!=="application/vnd.google-apps.folder"||!folder.parents?.includes(parent)||folder.capabilities?.canAddChildren!==true)throw Error("Folder warga tidak tersedia di dalam Upload Warga.");
  return ok({id,title:row.title,created:true});
 }catch(e){return err(String(e?.message||"Album warga belum dapat dibuat.").slice(0,240),502)}
}
async function f4GalleryUpload(req,env,who,url){
 const denied=requireRole(who,["anggota","admin","superadmin"]);if(denied)return denied;
 if(!f4GalleryDriveReady(env))return err("Penyimpanan Google Drive belum diaktifkan.",503);
 const albumId=String(url.searchParams.get("album")||"");
 const album=await f4GalleryAlbum(env.DB,albumId);
 if(!album)return err("Album tidak ditemukan. Muat ulang daftar album.",404);
 const personal=albumId.startsWith("galbum:resident:");
 if(personal){
  if(!who.member_id)return err("Akun belum terhubung ke data warga.",403);
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(who.member_id)));
  const ownId="galbum:resident:"+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  if(albumId!==ownId)return err("Album otomatis hanya dapat diisi pemiliknya.",403);
  if(!album.folder)return err("Folder album warga belum siap.",409);
 }
 const photoCategory=personal?String(url.searchParams.get("photoCategory")||""):"";
 const batchId=String(url.searchParams.get("batchId")||"");
 const position=Number(url.searchParams.get("position")||0);
 if(batchId&&(!/^[a-f0-9-]{36}$/i.test(batchId)||!Number.isInteger(position)||position<0||position>11))return err("ID unggahan tidak valid.",400);
 if(!["","bank_sampah","kerja_bakti","rapat","kegiatan"].includes(photoCategory))return err("Kategori tidak tersedia.",400);
 const targetFolder=personal?album.folder:f4GalleryUploadFolder(env);
 const name=String(url.searchParams.get("name")||"Foto warga").trim().slice(0,120).replace(/[<>\/\\]/g,"_");
 const caption=String(url.searchParams.get("caption")||"").trim().slice(0,350);
 if(!name||/[^\S\r\n]*[\r\n]/.test(name)||/[\u0000-\u001f]/.test(caption))return err("Nama atau keterangan foto tidak valid.",400);
 const size=Number(req.headers.get("content-length")||0);
 if(size>5*1024*1024)return err("Ukuran foto maksimal 5 MB.",413);
 const raw=await req.arrayBuffer();
 if(raw.byteLength<100||raw.byteLength>5*1024*1024)return err("Ukuran foto tidak valid (maksimal 5 MB).",413);
 const bytes=new Uint8Array(raw);
 let mime="";
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)mime="image/jpeg";
 else if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10)mime="image/png";
 else if(String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP")mime="image/webp";
 if(!mime)return err("Foto harus JPG, PNG, atau WebP.",415);
 const recent=await one(env.DB,"SELECT COUNT(*) AS n FROM f4_gallery_photos WHERE uploader_id=? AND created_at>=datetime('now','-1 hour')",[who.id]);
 if(Number(recent?.n||0)>=40)return err("Batas 40 unggahan per jam tercapai. Coba lagi nanti.",429);
 let token;
 try{
  token=await f4GalleryDriveToken(env);
  const folder=await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(targetFolder)+"?fields=id,mimeType,parents,trashed,capabilities(canAddChildren)&supportsAllDrives=true");
  if(folder.trashed||(personal&&!folder.parents?.includes(f4GalleryUploadFolder(env))))return err("Folder warga tidak berada di dalam Upload Warga.",409);
  if(folder.mimeType!=="application/vnd.google-apps.folder")return err("Tujuan unggah bukan folder Google Drive.",502);
  if(folder.capabilities?.canAddChildren!==true)return err("Akun Google tidak punya izin menambahkan foto ke folder Upload Warga.",403);
 }catch(e){return err(String(e?.message||"Koneksi Google Drive gagal.").slice(0,240),502);}
 const boundary="f4_gallery_"+crypto.randomUUID().replace(/-/g,"");
 const metadata={name,parents:[targetFolder],mimeType:mime,description:caption.slice(0,300)};
 const multipart=new Blob([
  "--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n",JSON.stringify(metadata),"\r\n",
  "--"+boundary+"\r\nContent-Type: "+mime+"\r\n\r\n",raw,"\r\n--"+boundary+"--\r\n"
 ]);
 let uploadResponse;
 try{
  uploadResponse=await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,parents",{
   method:"POST",headers:{"authorization":"Bearer "+token,"content-type":"multipart/related; boundary="+boundary},body:multipart
  });
 }catch{return err("Koneksi Google Drive gagal ketika mengunggah foto.",502);}
 const uploaded=await uploadResponse.json().catch(()=>({}));
 if(!uploadResponse.ok||!uploaded.id){
  const code=String(uploaded.error?.errors?.[0]?.reason||uploaded.error?.status||"");
  if(uploadResponse.status===403){
   if(/storageQuotaExceeded/i.test(code))return err("Kuota penyimpanan Google Drive penuh.",507);
   return err("Google Drive menolak upload (403). Periksa izin OAuth dan ruang penyimpanan.",403);
  }
  if(uploadResponse.status===401)return err("Otorisasi Google Drive tidak memiliki akses upload (401).",401);
  if(uploadResponse.status===404)return err("Folder Upload Warga tidak ditemukan oleh akun Google (404).",404);
  return err("Google Drive gagal menyimpan foto (HTTP "+uploadResponse.status+").",502);
 }
 try{
  await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(uploaded.id)+"/permissions?fields=id",{
   method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({type:"anyone",role:"reader"})
  });
  const id="f4photo:"+crypto.randomUUID();
  const insert=env.DB.prepare("INSERT INTO f4_gallery_photos(id,album_ref,drive_file_id,drive_folder_id,uploader_id,filename,caption) VALUES(?,?,?,?,?,?,?)").bind(id,albumId,uploaded.id,targetFolder,who.id,name,caption);
  const statements=[insert];
  if(photoCategory)statements.push(env.DB.prepare("INSERT INTO f4_gallery_photo_categories(photo_ref,category,updated_by) VALUES(?,?,?)").bind(id,photoCategory,who.id));
  if(batchId)statements.push(env.DB.prepare("INSERT INTO f4_gallery_upload_groups(photo_ref,uploader_id,batch_id,position) VALUES(?,?,?,?)").bind(id,who.id,batchId,position));
  await env.DB.batch(statements);
  return ok({id,albumId,url:f4GalleryImageUrl(uploaded.id),created:true},201);
 }catch(e){
  await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(uploaded.id)+"?fields=id",{
   method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({trashed:true})
  }).catch(()=>{});
  return err(e.message||"Foto tidak dapat disimpan.",502);
 }
}
__name(f4GalleryUpload,"f4GalleryUpload");
async function f4GalleryAdmin(req,env,who){
 const denied=superadmin(who);if(denied)return denied;
 const db=env.DB;
 if(req.method==="GET"){
  const queries={
   photos:"SELECT p.id,p.album_ref AS albumId,p.drive_file_id AS driveId,p.filename,p.caption,p.status,p.created_at AS date,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS uploader,COALESCE(pc.category,'') AS category FROM f4_gallery_photos p LEFT JOIN accounts a ON a.id=p.uploader_id LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id LEFT JOIN f4_gallery_photo_categories pc ON pc.photo_ref=p.id ORDER BY p.created_at DESC LIMIT 500",
   albums:"SELECT g.*,COALESCE(c.category,'') AS category,COALESCE(pro.display_name,m.display_name,a.username,'Warga') AS uploader FROM f4_gallery_albums g LEFT JOIN f4_gallery_categories c ON c.album_ref=g.id LEFT JOIN accounts a ON a.id=g.created_by LEFT JOIN members m ON m.id=a.member_id LEFT JOIN member_account_profiles pro ON pro.account_id=a.id ORDER BY g.created_at DESC LIMIT 150",
   comments:"SELECT id,target_type AS type,target_id AS targetId,message,created_at AS date FROM f4_gallery_comments WHERE status='aktif' ORDER BY created_at DESC LIMIT 100",
   reports:"SELECT id,target_type AS type,target_id AS targetId,reason,created_at AS date FROM f4_gallery_reports ORDER BY created_at DESC LIMIT 100",
   bankMedia:"SELECT m.id,m.album_id AS albumId,m.media_type AS type,m.caption,m.external_url AS url,m.status,CASE WHEN m.storage_key IS NULL THEN 0 ELSE 1 END AS hasStoredMedia FROM album_media m JOIN albums a ON a.id=m.album_id WHERE a.status='aktif' AND m.status='aktif' ORDER BY a.event_on DESC,m.sort_order,m.id LIMIT 1000"
  };
  const selected=new URL(req.url).searchParams.get("section");
  if(selected&&!Object.hasOwn(queries,selected))return err("Bagian galeri tidak dikenal.",400);
  // An unrelated archive or moderation query must not erase resident uploads.
  // Each section retains the same Superadmin-only authorization.
  const keys=selected?[selected]:Object.keys(queries),data={},errors={};
  await Promise.all(keys.map(async key=>{
   for(let attempt=0;attempt<2;attempt++){
    try{
     const rows=await list(db,queries[key]);
     data[key]=key==="photos"?rows.map(p=>({...p,url:f4GalleryImageUrl(p.driveId)})):rows;
     return;
    }catch(error){
     if(attempt===1){console.warn("Gallery admin read failed",key,String(error?.message||error).slice(0,160));errors[key]="Bagian belum dapat dimuat."}
    }
   }
  }));
  return ok({...data,errors,partial:Object.keys(errors).length>0});
 }
 let p;try{p=await body(req)}catch{return err("Permintaan tidak valid.",400)}
 const action=String(p.action||""),photoId=String(p.photoId||"");
 if(action==="hide_comment"){
  const res=await db.prepare("UPDATE f4_gallery_comments SET status='disembunyikan' WHERE id=?").bind(String(p.id||"")).run();
  return ok({updated:Number(res.meta?.changes||0)>0});
 }
 if(action==="rename_album"||action==="delete_album"){
  const albumId=String(p.albumId||"");const target=await one(db,"SELECT * FROM f4_gallery_albums WHERE id=?",[albumId]);
  if(!target)return err("Album warga tidak ditemukan; album lama dikelola lewat editor Dokumentasi.",404);
  if(action==="delete_album"){
   await db.batch([
    db.prepare("UPDATE f4_gallery_albums SET status='disembunyikan' WHERE id=?").bind(albumId),
    db.prepare("UPDATE f4_gallery_photos SET status='disembunyikan' WHERE album_ref=?").bind(albumId)
   ]);
   return ok({updated:true});
  }
  const title=String(p.title||"").trim().replace(/\s+/g," ");
  if(title.length<3||title.length>100||/[<>\u0000-\u001f]/.test(title))return err("Judul album harus 3–100 karakter.",400);
  if(target.drive_folder_id&&f4GalleryDriveReady(env)){
   const token=await f4GalleryDriveToken(env);
   await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(target.drive_folder_id)+"?fields=id",
    {method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({name:title})});
  }
  await db.prepare("UPDATE f4_gallery_albums SET title=? WHERE id=?").bind(title,albumId).run();
  return ok({updated:true});
 }
 const photo=await one(db,"SELECT * FROM f4_gallery_photos WHERE id=?",[photoId]);
 if(!photo)return err("Foto tidak ditemukan.",404);
 if(photo.status==="dihapus")return err("Foto sudah dihapus dan tidak dapat ditampilkan kembali.",409);
 if(action==="hide_photo"||action==="review_photo"){
  await db.prepare("UPDATE f4_gallery_photos SET status=? WHERE id=?").bind(action==="hide_photo"?"disembunyikan":"ditinjau",photoId).run();
  return ok({updated:true});
 }
 if(action==="delete_photo"){
  if(f4GalleryR2Id(photo.drive_file_id)){
   if(!env.PHOTOS)return err("Penyimpanan foto belum tersedia.",503);
   await env.PHOTOS.delete(f4GalleryR2Key(photo.drive_file_id));
   await db.prepare("UPDATE f4_gallery_photos SET status='dihapus' WHERE id=?").bind(photoId).run();
   return ok({updated:true});
  }
  if(!f4GalleryDriveReady(env))return err("Google Drive belum terhubung; gunakan Sembunyikan untuk sementara.",503);
  const token=await f4GalleryDriveToken(env);
  await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(photo.drive_file_id)+"?fields=id",
   {method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({trashed:true})});
  await db.prepare("UPDATE f4_gallery_photos SET status='dihapus' WHERE id=?").bind(photoId).run();
  return ok({updated:true});
 }
 if(action==="move_photo"){
  const album=await f4GalleryAlbum(db,String(p.albumId||""));
  if(!album)return err("Album tujuan tidak tersedia.",404);
  if(f4GalleryR2Id(photo.drive_file_id)){
   await db.prepare("UPDATE f4_gallery_photos SET album_ref=? WHERE id=?").bind(album.id,photoId).run();
   return ok({updated:true});
  }
  if(!f4GalleryDriveReady(env))return err("Google Drive perlu dihubungkan dahulu.",503);
  const token=await f4GalleryDriveToken(env);
  let target=album.folder||"";
  if(!target){
   if(!album.id.startsWith("galbum:"))return err("Folder album tujuan tidak tersedia.",400);
   const created=await f4GalleryDriveRequest(token,"files?fields=id",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({name:album.title,mimeType:"application/vnd.google-apps.folder",parents:[F4_GALLERY_ROOT_FOLDER_ID]})
   });
   target=created.id;
   await db.prepare("UPDATE f4_gallery_albums SET drive_folder_id=? WHERE id=?").bind(target,album.id).run();
  }
  if(target!==photo.drive_folder_id){
   const query="files/"+encodeURIComponent(photo.drive_file_id)+"?addParents="+encodeURIComponent(target)+"&removeParents="+encodeURIComponent(photo.drive_folder_id)+"&fields=id,parents";
   await f4GalleryDriveRequest(token,query,{method:"PATCH"});
  }
  await db.prepare("UPDATE f4_gallery_photos SET album_ref=?,drive_folder_id=? WHERE id=?")
   .bind(album.id,target,photoId).run();
  return ok({updated:true});
 }
 return err("Aksi pengelolaan tidak dikenal.",400);
}
__name(f4GalleryAdmin,"f4GalleryAdmin");
/* Verified public archive only: video proxy with byte ranges, independent from
   expired Google OAuth. IDs are publicly shared MP4s in documented public albums.
   Unknown Drive IDs are never proxied; retain original authenticated route. */
const F4_PUBLIC_ARCHIVE_VIDEO_IDS=new Set([
 "1xfukAMXTvLEIdGejCdHN8R4OgHvgZKJR",
 "1aFCJdelBT3KJmvVkJsZN48ZwXO1cXECZ",
 "1-tjDEoNoBbS57S5f_S8lveQeq8lhW8xl",
 "1z_OvFon4dQ_CD8ucIvfR22ZZZp0rYYr9",
 "1GYWfE40Vc58XT1PLrYIOj6vvQZOZ72xp",
 "1g0sdII2uOPhwdFvNeCHkmpclbUuOCbTS"
]);
async function f4PublicArchiveVideoStream(req,url){
 const fileId=url.pathname.split("/").at(-1)||"";
 if(!F4_PUBLIC_ARCHIVE_VIDEO_IDS.has(fileId))return err("Video publik tidak ditemukan.",404);
 if(!["GET","HEAD"].includes(req.method))return err("Metode tidak didukung.",405);
 const range=req.headers.get("range");
 if(range&&(!/^bytes=(?:[0-9]+-[0-9]*|-[0-9]+)$/.test(range)||range.length>80))
  return err("Rentang video tidak valid.",416);
 const source="https://drive.usercontent.google.com/download?id="+encodeURIComponent(fileId)+"&export=download&confirm=t";
 try{
  const upstreamHeaders=new Headers({"accept":"video/mp4,*/*;q=0.8"});
  if(range)upstreamHeaders.set("range",range);
  const response=await fetch(source,{method:req.method,headers:upstreamHeaders,redirect:"follow"});
  if(response.status===416)return new Response(null,{status:416,headers:{"accept-ranges":"bytes","cache-control":"no-store"}});
  if(![200,206].includes(response.status))return err("Video sedang tidak tersedia.",502);
  const receivedType=String(response.headers.get("content-type")||"");
  if(!receivedType.startsWith("video/"))return err("Sumber video tidak mengirim MP4.",502);
  const contentRange=response.headers.get("content-range");
  if(range&&(response.status!==206||!contentRange))return err("Sumber video tidak mendukung rentang.",502);
  const h=new Headers({"content-type":"video/mp4","accept-ranges":"bytes",
    "content-disposition":"inline","cache-control":"public, max-age=600",
    "x-content-type-options":"nosniff","cross-origin-resource-policy":"cross-origin"});
  for(const k of ["content-length","content-range","etag","last-modified"]){
   const value=response.headers.get(k);if(value)h.set(k,value);
  }
  return new Response(req.method==="HEAD"?null:response.body,{status:response.status,headers:h});
 }catch(e){
  console.warn("Gagal mengalirkan video arsip publik",String(e?.message||e).slice(0,180));
  return err("Video sementara belum dapat diputar.",502);
 }
}
/* Video publik: alirkan byte Drive melalui Worker; tidak memuat iframe Google.
   Hanya file video dalam album publik aktif yang boleh diakses. */
async function f4GalleryVideoStream(req,env,url){
 const segments=url.pathname.split("/");
 const fileId=segments.length===6?segments[5]:"";
 if(!/^[A-Za-z0-9_-]{15,110}$/.test(fileId))return err("Video tidak ditemukan.",404);
 if(!["GET","HEAD"].includes(req.method))return err("Metode tidak didukung.",405);
 const range=req.headers.get("range");
 if(range&&(!/^bytes=(?:[0-9]+-[0-9]*|-[0-9]+)$/.test(range)||range.length>80))
  return err("Rentang video tidak valid.",416);
 if(!f4GalleryDriveReady(env))return err("Koneksi video belum tersedia.",503);
 try{
  const token=await f4GalleryDriveToken(env);
  const fields="id,mimeType,parents,size,capabilities(canDownload),trashed";
  const meta=await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(fileId)+"?fields="+encodeURIComponent(fields)+"&supportsAllDrives=true");
  if(meta.trashed||!String(meta.mimeType||"").startsWith("video/")||meta.capabilities?.canDownload===false)
   return err("Video tidak tersedia.",404);
  const parents=Array.isArray(meta.parents)?meta.parents.filter(p=>/^[A-Za-z0-9_-]{12,110}$/.test(p)):[];
  let published=false;
  for(const parent of parents){
   const rows=await list(env.DB,"SELECT drive_url FROM portal_documentation WHERE active=1 AND visibility='publik' AND drive_url LIKE ? LIMIT 20",["%"+parent+"%"]);
   if(rows.some(doc=>f4GalleryFolder(doc.drive_url)===parent)){published=true;break;}
  }
  if(!published)return err("Video tidak tersedia dalam album publik.",404);
  const allowedMime=["video/mp4","video/webm","video/ogg","video/quicktime","video/x-m4v","video/3gpp","video/mpeg"];
  const mime=allowedMime.includes(meta.mimeType)?meta.mimeType:"application/octet-stream";
  const size=Number(meta.size||0);
  const headers=new Headers({
   "content-type":mime,
   "accept-ranges":"bytes",
   "cache-control":"public, max-age=900",
   "x-content-type-options":"nosniff",
   "cross-origin-resource-policy":"cross-origin",
   "content-disposition":"inline"
  });
  if(req.method==="HEAD"){
   if(Number.isSafeInteger(size)&&size>0)headers.set("content-length",String(size));
   return new Response(null,{status:200,headers});
  }
  const upstreamHeaders=new Headers({"authorization":"Bearer "+token});
  if(range)upstreamHeaders.set("range",range);
  const media=await fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?alt=media&supportsAllDrives=true",{
   method:"GET",headers:upstreamHeaders,redirect:"follow"
  });
  if(media.status===416){
   const failureHeaders=new Headers({"cache-control":"no-store","accept-ranges":"bytes"});
   if(size>0)failureHeaders.set("content-range","bytes */"+size);
   return new Response(null,{status:416,headers:failureHeaders});
  }
  if(![200,206].includes(media.status)||!media.body)return err("Video sementara tidak dapat diputar.",502);
  for(const name of ["content-range","content-length","etag"]){
   const value=media.headers.get(name);
   if(value)headers.set(name,value);
  }
  if(media.status===206&&!headers.has("content-range"))return err("Respons sebagian video tidak lengkap.",502);
  // Streaming video besar: tidak pernah buffer semua byte di Worker.
  return new Response(media.body,{status:media.status,headers});
 }catch(_e){return err("Video belum bisa diputar. Coba lagi nanti.",502);}
}
__name(f4GalleryVideoStream,"f4GalleryVideoStream");

/* Public short links: metadata rendered server-side for WhatsApp. */
function f4ShareEscape(v){return String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}
function f4ShareCode(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(6)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"")}
async function f4ShareFolderCover(env,folder){
 if(!f4GalleryDriveReady(env)||!/^[A-Za-z0-9_-]{12,110}$/.test(folder||""))return "";
 try{
  const token=await f4GalleryDriveToken(env);
  const q="'"+folder+"' in parents and mimeType contains 'image/' and trashed = false";
  const result=await f4GalleryDriveRequest(token,"files?fields=files(id,mimeType)&pageSize=10&q="+encodeURIComponent(q));
  return (result.files||[]).find(x=>/^[A-Za-z0-9_-]{12,110}$/.test(x.id||""))?.id||"";
 }catch{return ""}
}
async function f4ShareCreate(req,env){
 let data;try{data=await body(req)}catch{return err("Data bagikan tidak valid.",400)}
 const albumId=String(data.albumId||""),kind=String(data.type||""),photoId=kind==="photo"?String(data.id||""):"";
 if(!["album","photo"].includes(kind)||!albumId||albumId.length>180||photoId.length>190)return err("Referensi galeri tidak valid.",400);
 const album=await f4GalleryAlbum(env.DB,albumId);
 if(!album)return err("Album bukan konten publik.",404);
 let imageId="";
 if(kind==="photo"){
  if(photoId.startsWith("f4photo:")){
   const photo=await one(env.DB,"SELECT drive_file_id AS driveId FROM f4_gallery_photos WHERE id=? AND album_ref=? AND status IN ('baru','ditinjau')",[photoId,albumId]);
   if(!photo)return err("Foto tidak tersedia.",404);
   imageId=photo.driveId;
  }else if(/^gdrive:[A-Za-z0-9_-]{12,110}$/.test(photoId)&&album.folder&&f4GalleryDriveReady(env)){
   try{
    const token=await f4GalleryDriveToken(env);
    const meta=await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(photoId.slice(7))+"?fields=id,parents,mimeType,trashed&supportsAllDrives=true");
    if(meta.trashed||!(meta.parents||[]).includes(album.folder)||!/^(image|video)\//.test(meta.mimeType||""))return err("Foto bukan bagian dari album publik.",404);
    if(meta.mimeType.startsWith("image/"))imageId=meta.id;
   }catch{return err("Akses foto belum dapat diverifikasi.",503)}
  }else return err("Foto bukan konten publik.",404);
 }else{
  const photo=await one(env.DB,"SELECT drive_file_id AS driveId FROM f4_gallery_photos WHERE album_ref=? AND status IN ('baru','ditinjau') ORDER BY created_at DESC LIMIT 1",[albumId]);
  imageId=photo?.driveId||await f4ShareFolderCover(env,album.folder);
 }
 if(imageId&&!f4GalleryR2Id(imageId)&&!/^[A-Za-z0-9_-]{12,110}$/.test(imageId))imageId="";
 let row=await one(env.DB,"SELECT code,image_drive_id AS imageId FROM f4_gallery_share_links WHERE album_ref=? AND photo_ref=?",[albumId,photoId]);
 for(let attempt=0;!row&&attempt<5;attempt++){
  await env.DB.prepare("INSERT OR IGNORE INTO f4_gallery_share_links(code,album_ref,photo_ref,image_drive_id) VALUES(?,?,?,?)")
   .bind(f4ShareCode(),albumId,photoId,imageId).run();
  row=await one(env.DB,"SELECT code,image_drive_id AS imageId FROM f4_gallery_share_links WHERE album_ref=? AND photo_ref=?",[albumId,photoId]);
 }
 if(!row)return err("Gagal membuat tautan.",503);
 if(imageId&&imageId!==row.imageId)await env.DB.prepare("UPDATE f4_gallery_share_links SET image_drive_id=? WHERE code=?").bind(imageId,row.code).run();
 return ok({url:new URL("/s/"+row.code,req.url).href,short:true});
}

/* Public content share: separate namespace from the existing photo codes. */
async function f4ContentCode(id){
 const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(id))));
 return Array.from(bytes.slice(0,8),n=>n.toString(16).padStart(2,"0")).join("");
}
function f4ContentDate(s){
 return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
}
function f4ContentDateLabel(s){
 return f4ContentDate(s)?new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z")):"";
}
async function f4ContentShareData(env,kind,key){
 const db=env.DB,base="https://flamboyan4.web.id";
 if(kind==="r"){
  const rows=await list(db,"SELECT id,title,meeting_on,summary FROM portal_meeting_records WHERE visibility='publik' ORDER BY meeting_on DESC LIMIT 50");
  for(const row of rows)if(await f4ContentCode(row.id)===key){
   const dest=new URL("/rapat/",base);dest.searchParams.set("record",row.id);
   return {type:"HASIL RAPAT",title:String(row.title||"Hasil Rapat Warga"),date:String(row.meeting_on||"").slice(0,10),lines:[String(row.summary||"Buka dokumen hasil rapat di portal.")],dest:dest.href,green:false};
  }
  return null;
 }
 if(kind==="p"){
  const rows=await list(db,"SELECT id,title,description,linked_key FROM portal_project_cards WHERE active=1 ORDER BY sort_order,id LIMIT 60");
  for(const row of rows)if(await f4ContentCode(row.id)===key){
   const dest=new URL("/",base);dest.searchParams.set("halaman","projek");dest.searchParams.set("project",row.id);
   return {type:"PROJEK WARGA",title:String(row.title||"Projek Warga"),date:"",lines:[String(row.description||"Lihat informasi dan perkembangan projek di portal.")],dest:dest.href,green:row.linked_key==="bank-sampah"};
  }
  return null;
 }
 if(kind==="k"){
  const response=await publicPortalCashSummary(db);
  if(!response.ok)return null;
  const data=(await response.json()).data;
  const rp=n=>"Rp "+Number(n).toLocaleString("id-ID");
  return {type:"KEUANGAN LINGKUNGAN",title:"Ringkasan Kas Lorong",date:"",lines:["Saldo: "+rp(data.saldoRp),"Pemasukan: "+rp(data.totalMasukRp),"Pengeluaran: "+rp(data.totalKeluarRp)],dest:base+"/#f4-public-cash",green:false};
 }
 if(kind==="b"){
  const data=await one(db,"SELECT COUNT(*) AS jumlah,COALESCE(SUM(total_grams),0)/1000.0 AS berat FROM waste_deposits WHERE status IN ('estimasi','terkonfirmasi')");
  const members=await one(db,"SELECT COUNT(*) AS n FROM members WHERE status='aktif'");
  return {type:"BANK SAMPAH",title:"Ringkasan Setoran Sampah",date:"",lines:["Berat setoran: "+Number(data.berat).toLocaleString("id-ID")+" kg","Total setoran: "+data.jumlah,"Anggota aktif: "+members.n],dest:base+"/bank-sampah/?bagian=setoran",green:true};
 }
 if(kind==="i"){
  const rows=await list(db,"SELECT name,quantity,unit FROM portal_inventory WHERE visibility='publik' ORDER BY rowid DESC LIMIT 5");
  if(!rows.length)return null;
  return {type:"INVENTARIS WARGA",title:"Inventaris Lingkungan",date:"",lines:rows.map(x=>x.name+" "+x.quantity+" "+(x.unit||"")),dest:base+"/dokumentasi/?halaman=inventaris",green:false};
 }
 if(kind==="g"){
  const rows=await list(db,"SELECT title,happened_on,description,status FROM progress_entries WHERE public_visible=1 ORDER BY happened_on DESC,id DESC LIMIT 3");
  if(!rows.length)return null;
  return {type:"BANK SAMPAH",title:"Perkembangan Bank Sampah",date:String(rows[0].happened_on||"").slice(0,10),lines:rows.map(x=>x.title),dest:base+"/bank-sampah/?bagian=informasi",green:true};
 }
 const date=key.slice(0,4)+"-"+key.slice(4,6)+"-"+key.slice(6,8);
 if(!f4ContentDate(date))return null;
 const rows=await list(db,"SELECT title,description,status,location FROM portal_agenda WHERE visibility='publik' AND substr(starts_on,1,10)=? ORDER BY sort_order,id LIMIT 10",[date]);
 rows.push(...await list(db,"SELECT title,description,'Agenda warga' AS status,location FROM f4_resident_agenda WHERE visibility='publik' AND starts_on=? ORDER BY id LIMIT 10",[date]).catch(()=>[]));
 const rule=await readBankWeighingDay(db).catch(()=>null);
 if(rule?.ok){
  const scheduled=rule.occurrences.includes(date);
  const suppressed=rule.exceptions.some(e=>e.action!=="add"&&e.originalDate===date)&&!scheduled;
  if(suppressed)for(let i=rows.length-1;i>=0;i--)if(/penimbangan.*(?:bank\s*sampah|sampah)|bank\s*sampah.*penimbangan/i.test(rows[i].title||""))rows.splice(i,1);
  if(scheduled&&!rows.some(x=>/penimbangan|bank\s*sampah/i.test(x.title||"")))rows.push({title:"Penimbangan Bank Sampah",description:"Jadwal penimbangan",location:"Bank Sampah A6/08"});
 }
 if(!rows.length)return null;
 const dest=new URL("/",base);dest.searchParams.set("event",date);
 return {type:"AGENDA WARGA",title:rows.length===1?String(rows[0].title||"Agenda Warga"):"Agenda Kegiatan Warga",date,lines:rows.length===1?[rows[0].location,rows[0].description].filter(Boolean):rows.map(x=>x.title),dest:dest.href,green:rows.every(x=>/penimbangan|bank\s*sampah/i.test(x.title||""))};
}
const F4_SHARE_GLYPHS="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:;!?-/()&";
const F4_SHARE_BITS=[
"0E11111F111111","1E11111E11111E","0F10101010100F","1E11111111111E","1F10101E10101F","1F10101E101010","0F10101711110F","1111111F111111","0E04040404040E","0702020202120C","11121418141211","1010101010101F","111B1515111111","11191915131311","0E11111111110E","1E11111E101010","0E11111115120D","1E11111E141211","0F10100E01011E","1F040404040404","1111111111110E","11111111110A04","11111115151B11","11110A040A1111","11110A04040404","1F01020408101F","0E11131519110E","040C040404040E","0E11010204081F","1E01010601011E","02060A121F0202","1F10101E01011E","0E10101E11110E","1F010204080808","0E11110E11110E","0E11110F01010E","00000000000000","00000000000C0C","00000000000C08","000C0C000C0C00","000C0C000C0800","04040404040004","0E110102040004","0000001F000000","01020404081010","02040808080402","08040202020408","0C12140C15120D"];
async function f4ContentPng(data){
 const W=720,H=405,pixels=new Uint8Array(W*H*3);
 const bg=[250,251,253],accent=data.green?[67,160,71]:[36,81,184],ink=[36,44,69],muted=[83,96,117],white=[255,255,255];
 function rect(x,y,w,h,c){for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++){const p=(j*W+i)*3;pixels[p]=c[0];pixels[p+1]=c[1];pixels[p+2]=c[2]}}
 function clean(v){return String(v||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9 .,:;!?()&/-]/g," ").replace(/\s+/g," ").trim().slice(0,500)}
 function draw(v,x,y,s,c){for(const ch of clean(v)){const bits=F4_SHARE_BITS[F4_SHARE_GLYPHS.indexOf(ch)]||F4_SHARE_BITS[36];for(let j=0;j<7;j++){const row=parseInt(bits.slice(j*2,j*2+2),16);for(let i=0;i<5;i++)if(row&(16>>i))rect(x+i*s,y+j*s,s,s,c)}x+=6*s}}
 function wrap(v,max,limit){if(limit<1)return [];let rows=[],line="";for(let word of clean(v).split(" ")){while(word.length>max){if(line){rows.push(line);line=""}rows.push(word.slice(0,max));word=word.slice(max)}if(!word)continue;if(line&&line.length+1+word.length>max){rows.push(line);line=""}line+=(line?" ":"")+word}if(line)rows.push(line);if(rows.length>limit){rows=rows.slice(0,limit);rows[limit-1]=rows[limit-1].slice(0,max-3)+"..."}return rows}
 rect(0,0,W,H,bg);rect(0,0,W,92,accent);rect(32,31,5,32,white);draw("FLAMBOYAN 4",50,24,3,white);draw(data.type,50,54,3,white);
 rect(32,110,656,252,white);rect(32,110,6,252,accent);
 draw(f4ContentDateLabel(data.date),54,130,3,accent);
 const titles=wrap(data.title,25,2);titles.forEach((v,i)=>draw(v,54,166+i*32,4,ink));
 let y=166+titles.length*32+12;
 for(const line of wrap(data.lines.join(" / "),47,Math.min(4,Math.floor((345-y)/21)))){draw(line,54,y,2,muted);y+=21}
 draw("FLAMBOYAN4.WEB.ID",36,376,2,accent);
 const raw=new Uint8Array(H*(1+W*3));for(let j=0;j<H;j++)raw.set(pixels.subarray(j*W*3,(j+1)*W*3),j*(1+W*3)+1);
 const compressed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
 function u32(n){return new Uint8Array([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255])}
 function chunk(type,bytes){const t=new TextEncoder().encode(type),out=new Uint8Array(12+bytes.length);out.set(u32(bytes.length));out.set(t,4);out.set(bytes,8);let crc=0xffffffff;for(const a of [t,bytes])for(const b of a){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}out.set(u32((crc^0xffffffff)>>>0),8+bytes.length);return out}
 const header=new Uint8Array(13);header.set(u32(W));header.set(u32(H),4);header[8]=8;header[9]=2;
 return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",compressed),chunk("IEND",new Uint8Array())],{type:"image/png"});
}
function f4ShareRoute(path){
 const legacy=/^\/s\/([A-Za-z0-9_-]{8}|[rp][0-9a-f]{16}|a[0-9]{8}|[kbig])(\/image)?\/?$/.exec(path);
 if(legacy)return {code:legacy[1],image:!!legacy[2],path:"/s/"+legacy[1]};
 const m=/^\/(foto|rapat|agenda|projek|keuangan|bank-sampah|inventaris)\/([A-Za-z0-9_-]+)(\/image)?\/?$/.exec(path);
 if(!m)return null;
 const [,kind,key,img]=m;
 const rules={foto:/^[A-Za-z0-9_-]{8}$/,rapat:/^r-[0-9a-f]{16}$/,agenda:/^a-[0-9]{8}$/,projek:/^p-[0-9a-f]{16}$/,keuangan:/^ringkasan$/, "bank-sampah":/^(setoran|progres)$/,inventaris:/^ringkasan$/};
 if(!rules[kind].test(key))return null;
 const code=kind==="foto"?key:kind==="keuangan"?"k":kind==="inventaris"?"i":kind==="bank-sampah"?(key==="setoran"?"b":"g"):key.replace("-","");
 return {code,image:!!img,path:"/"+kind+"/"+key};
}
async function f4ContentSharePage(req,env,url){
 const route=f4ShareRoute(url.pathname);
 const m=route&&/^(?:[rp][0-9a-f]{16}|a[0-9]{8}|[kbig])$/.test(route.code)?[null,route.code,route.image]:null;
 if(!m)return new Response("Tautan tidak ditemukan.",{status:404});
 if(!["GET","HEAD"].includes(req.method))return new Response("Metode tidak diizinkan.",{status:405});
 const data=await f4ContentShareData(env,m[1][0],m[1].slice(1));
 if(!data)return new Response("Konten tidak tersedia untuk publik.",{status:404,headers:{"cache-control":"no-store"}});
 const headers={"cache-control":"no-store","x-content-type-options":"nosniff","x-f4-share":"content"};
 if(m[2])return new Response(req.method==="HEAD"?null:await f4ContentPng(data),{headers:{...headers,"content-type":"image/png"}});
 const shareUrl=new URL(route.path,url.origin).href;
 const title=data.title+" · Flamboyan 4",description=[f4ContentDateLabel(data.date),...data.lines].filter(Boolean).join(" · ").slice(0,250);
 const meta=(name,value)=>'<meta property="'+name+'" content="'+f4ShareEscape(value)+'">';
 const html='<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>'+f4ShareEscape(title)+'</title>'+meta("og:type","website")+meta("og:site_name","Flamboyan 4")+meta("og:title",title)+meta("og:description",description)+meta("og:url",shareUrl)+meta("og:image",shareUrl+"/image")+meta("og:image:type","image/png")+meta("og:image:width","720")+meta("og:image:height","405")+'<meta name="twitter:card" content="summary_large_image"></head><body><a href="'+f4ShareEscape(data.dest)+'">Buka konten Flamboyan 4</a><script>location.replace('+JSON.stringify(data.dest).replace(/</g,"\\u003c")+');<\/script></body></html>';
 return new Response(req.method==="HEAD"?null:html,{headers:{...headers,"content-type":"text/html; charset=utf-8","referrer-policy":"no-referrer"}});
}

async function f4SharePage(req,env,url){
 const route=f4ShareRoute(url.pathname);
 const parts=route&&/^[A-Za-z0-9_-]{8}$/.test(route.code)?[null,route.code,route.image]:null;
 if(!parts)return new Response("Tautan tidak ditemukan.",{status:404});
 if(!["GET","HEAD"].includes(req.method))return new Response("Metode tidak diizinkan.",{status:405});
 await f4GallerySchema(env.DB);
 const data=await one(env.DB,"SELECT album_ref AS albumId,photo_ref AS photoId,image_drive_id AS imageId FROM f4_gallery_share_links WHERE code=?",[parts[1]]);
 if(!data)return new Response("Tautan tidak ditemukan.",{status:404});
 const album=await f4GalleryAlbum(env.DB,data.albumId);
 if(!album)return new Response("Album tidak tersedia.",{status:404});
 let caption="";
 if(data.photoId?.startsWith("f4photo:")){
  const photo=await one(env.DB,"SELECT caption FROM f4_gallery_photos WHERE id=? AND album_ref=? AND status IN ('baru','ditinjau')",[data.photoId,data.albumId]);
  if(!photo)return new Response("Foto tidak tersedia.",{status:404});
  caption=String(photo.caption||"");
 }
 const defaultImage="https://flamboyan4.web.id/assets/og-flamboyan4.png";
 if(parts[2]){
  let imageId=data.imageId;
  if(imageId){
   const owned=await one(env.DB,"SELECT status FROM f4_gallery_photos WHERE drive_file_id=? LIMIT 1",[imageId]);
   if(owned&&!["baru","ditinjau"].includes(owned.status))imageId="";
  }
  let picture;
  if(imageId){try{picture=f4GalleryR2Id(imageId)?await f4GalleryR2Read(new Request(req.url,{method:"GET"}),env,imageId):await fetch("https://lh3.googleusercontent.com/d/"+encodeURIComponent(imageId)+"=w720",{headers:{accept:"image/jpeg,image/png"}})}catch{}}
  const size=Number(picture?.headers.get("content-length")||0);
  if(!picture?.ok||!/^image\/(jpeg|png)/i.test(picture.headers.get("content-type")||"")||(size>600000)){
   try{picture=await fetch(defaultImage)}catch{picture=null}
  }
  if(!picture?.ok)return new Response("Gambar tidak tersedia.",{status:404});
  const headers={"content-type":picture.headers.get("content-type")||"image/png","cache-control":"public,max-age=900","x-content-type-options":"nosniff"};
  return new Response(req.method==="HEAD"?null:picture.body,{headers});
 }
 const dest=new URL("/dokumentasi/","https://flamboyan4.web.id");
 dest.searchParams.set("album",data.albumId);
 if(data.photoId)dest.searchParams.set("foto",data.photoId);
 const title=(album.title||"Dokumentasi")+" · Flamboyan 4";
 const description=caption&&!/^(IMG|DSC|PXL|VID|WhatsApp (Image|Video))|\.(jpe?g|png|webp|mp4|mov|webm)$/i.test(caption)?caption:
  "Lihat "+(data.photoId?"foto":"album dokumentasi")+" kegiatan warga Flamboyan 4.";
 const shareUrl=new URL(route.path,url.origin).href;
 const image=data.imageId?shareUrl+"/image":defaultImage;
 const meta=(name,value)=>'<meta property="'+name+'" content="'+f4ShareEscape(value)+'">';
 const html='<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta name="robots" content="noindex,follow"><title>'+f4ShareEscape(title)+'</title>'+
  '<meta name="description" content="'+f4ShareEscape(description)+'">'+
  meta("og:type","website")+meta("og:site_name","Flamboyan 4")+meta("og:title",title)+
  meta("og:description",description)+meta("og:url",shareUrl)+meta("og:image",image)+
  '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+f4ShareEscape(image)+'">'+
  '</head><body><p>Membuka dokumentasi Flamboyan 4…</p><a href="'+f4ShareEscape(dest.href)+'">Buka dokumentasi</a>'+
  '<script>location.replace('+JSON.stringify(dest.href).replace(/</g,"\\u003c")+');<\/script></body></html>';
 const headers={"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","x-f4-share":"photo"};
 return new Response(req.method==="HEAD"?null:html,{headers});
}

/* Public historical documentation: restore Drive folder discovery through the Worker.
   No Apps Script. Every album and file must belong to a published album. */
const F4_PUBLIC_LEGACY_DOCUMENTATION_FOLDERS=new Set([
 "1azMUqjso0ZTVb87ZfO07cGd2beZ5WjWL","1hzTnOA8D1NQTwyIaodyEAyNc6-BEbvah",
 "1QU5ty5W_K6j2JRjaZGpRlGHyBoXyfHuN","16b6TV8BzH1PaUpa93O1WQo-ahWsDasBb",
 "1nqVWaxe8uHqMkTrAYjpIziSNQqxFnF4E","1X3dpY5muogRxcO6ky7Ntg4JAmCrmjr7k",
 "1vdFbmk-GtKvMgbFII0ZWyX-Z43FQXN2K","1ywp2v8rUH-oAGcM91PQyVrO7Wx9iLdCA"
]);
async function f4GalleryPublishedFolder(db,ref){
 // Resident uploads are published via their canonical D1 photo IDs only.
 if(String(ref).startsWith('galbum:resident:'))return null;
 const album=await f4GalleryAlbum(db,ref);
 if(album&&/^[A-Za-z0-9_-]{12,110}$/.test(album.folder||""))return album;
 const match=/^gfolder:([A-Za-z0-9_-]{12,110})$/.exec(ref);
 if(match&&F4_PUBLIC_LEGACY_DOCUMENTATION_FOLDERS.has(match[1]))
  return {id:ref,folder:match[1]};
 return null;
}
async function f4GalleryPublicFolderMedia(req,env,url){
 const albumRef=String(url.searchParams.get("album")||"");
 if(!albumRef||albumRef.length>180)return err("Album dokumentasi tidak valid.",400);
 const album=await f4GalleryPublishedFolder(env.DB,albumRef);
 if(!album)return err("Album dokumentasi tidak ditemukan.",404);
 if(!f4GalleryDriveReady(env))return err("Koneksi Google Drive pada Worker belum tersedia.",503);
 try{
  const token=await f4GalleryDriveToken(env);
  const q="'"+album.folder+"' in parents and trashed = false";
  const all=[];let pageToken="";
  for(let page=0;page<4;page++){
   const params=new URLSearchParams({q,fields:"nextPageToken,files(id,name,mimeType,createdTime)",pageSize:"100",
    orderBy:"createdTime desc",supportsAllDrives:"true",includeItemsFromAllDrives:"true"});
   if(pageToken)params.set("pageToken",pageToken);
   const result=await f4GalleryDriveRequest(token,"files?"+params);
   for(const file of result.files||[]){
    const kind=String(file.mimeType||"");
    if(!/^[A-Za-z0-9_-]{12,110}$/.test(file.id||"")||!(kind.startsWith("image/")||kind.startsWith("video/")))continue;
    const type=kind.startsWith("video/")?"video":"foto";
    const fileRoute=type==="foto"?"image":"video";
    const imageQuery=type==="foto"?"?album="+encodeURIComponent(albumRef):"";
    all.push({id:"gdrive:"+file.id,type,
     url:"https://api.flamboyan4.web.id/api/v2/gallery/"+fileRoute+"/"+encodeURIComponent(file.id)+imageQuery,
     caption:String(file.name||"Dokumentasi").slice(0,200),date:file.createdTime||""});
   }
   pageToken=String(result.nextPageToken||"");
   if(!pageToken)break;
  }
  return ok({albumId:albumRef,media:all});
 }catch(e){
  console.warn("Tidak dapat membaca folder dokumentasi publik",String(e?.message||""));
  return err("Folder dokumentasi belum dapat dibaca. Periksa koneksi dan izin Google Drive.",502);
 }
}
async function f4GalleryPublicImageStream(req,env,url){
 if(!["GET","HEAD"].includes(req.method))return err("Metode tidak didukung.",405);
 const fileId=decodeURIComponent(url.pathname.split("/").at(-1)||""),albumRef=String(url.searchParams.get("album")||"");
 if(f4GalleryR2Id(fileId))return f4GalleryR2Read(req,env,fileId);
 if(!/^[A-Za-z0-9_-]{12,110}$/.test(fileId)||!albumRef||albumRef.length>180)return err("Foto tidak ditemukan.",404);
 const album=await f4GalleryPublishedFolder(env.DB,albumRef);
 if(!album)return err("Foto bukan bagian dokumentasi publik.",404);
 if(!f4GalleryDriveReady(env))return err("Koneksi Google Drive belum tersedia.",503);
 try{
  const token=await f4GalleryDriveToken(env);
  const fields="id,mimeType,parents,size,trashed";
  const meta=await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(fileId)+"?fields="+encodeURIComponent(fields)+"&supportsAllDrives=true");
  if(meta.trashed||!String(meta.mimeType||"").startsWith("image/")||!(meta.parents||[]).includes(album.folder))
   return err("Foto bukan bagian album publik.",404);
  const mime=["image/jpeg","image/png","image/webp","image/gif","image/avif","image/heic","image/heif"].includes(meta.mimeType)?meta.mimeType:"application/octet-stream";
  const headers=new Headers({"content-type":mime,"cache-control":"public, max-age=900",
   "x-content-type-options":"nosniff","cross-origin-resource-policy":"cross-origin"});
  if(req.method==="HEAD")return new Response(null,{status:200,headers});
  const upstream=await fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?alt=media&supportsAllDrives=true",{
   headers:{"authorization":"Bearer "+token},redirect:"follow"
  });
  if(!upstream.ok||!upstream.body)return err("Foto sementara tidak dapat dimuat.",502);
  const length=upstream.headers.get("content-length");
  if(length)headers.set("content-length",length);
  return new Response(upstream.body,{status:200,headers});
 }catch(e){
  console.warn("Foto dokumentasi belum dapat diakses",String(e?.message||""));
  return err("Foto sementara tidak dapat dimuat.",502);
 }
}
async function f4GalleryApi(req,env,who,url){
 await f4GallerySchema(env.DB);
 const path=url.pathname,method=req.method;
 if(path.startsWith("/api/v2/gallery/image/"))return f4GalleryPublicImageStream(req,env,url);
  if(path==="/api/v2/gallery/folder"&&method==="GET")return f4GalleryPublicFolderMedia(req,env,url);
  if(path.startsWith("/api/v2/gallery/public-video/"))return f4PublicArchiveVideoStream(req,url);
  if(path.startsWith("/api/v2/gallery/video/"))return f4GalleryVideoStream(req,env,url);
 if(path==="/api/v2/gallery/uploader-avatar"&&method==="GET"){
  // Avatar storage is private. Only signed-in residents or managers may view
  // the avatar of an actual visible gallery uploader, never arbitrary accounts.
  const denied=requireRole(who,["anggota","admin","superadmin"]);
  if(denied)return denied;
  const id=String(url.searchParams.get("photoId")||"");
  if(!id||id.length>190)return err("Foto tidak ditemukan.",404);
  if(!env.PHOTOS)return err("Penyimpanan foto belum tersedia.",503);
  const row=await one(env.DB,`SELECT pro.avatar_key FROM f4_gallery_photos p
   JOIN accounts a ON a.id=p.uploader_id AND a.status='aktif'
   JOIN member_account_profiles pro ON pro.account_id=a.id
   WHERE p.id=? AND p.status IN ('baru','ditinjau')
    AND pro.avatar_key IS NOT NULL AND pro.avatar_key<>''`,[id]);
  if(!row?.avatar_key)return err("Foto profil belum tersedia.",404);
  const object=await env.PHOTOS.get(row.avatar_key);
  if(!object)return err("Foto profil belum tersedia.",404);
  const type=object.httpMetadata?.contentType||'';
  if(!/^image\/(jpeg|png|webp|gif)$/i.test(type))return err("Foto profil tidak tersedia.",404);
  return new Response(object.body,{headers:{"content-type":type,"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
 }
 if(path==="/api/v2/gallery"&&method==="GET")return f4GalleryPublic(env.DB,env);
 if(path==="/api/v2/gallery/popular"&&method==="GET")return f4GalleryMostLiked(env.DB,env);
 if(path==="/api/v2/gallery/social"&&method==="GET")return f4GallerySocial(env.DB,who,url);
 if(path==="/api/v2/gallery/tags"&&method==="GET"){
  const type=String(url.searchParams.get("type")||""),id=String(url.searchParams.get("id")||"");
  if(!await f4GalleryCheckTarget(env.DB,type,id))return err("Konten tidak ditemukan.",404);
  const tags=await list(env.DB,"SELECT t.member_id AS memberId,m.display_name AS name,t.position_x AS x,t.position_y AS y FROM f4_gallery_tags t JOIN members m ON m.id=t.member_id WHERE t.target_type=? AND t.target_id=? AND m.status='aktif' ORDER BY m.display_name LIMIT 60",[type,id]);
  const author=type==="photo"
   ?await one(env.DB,"SELECT uploader_id AS actor FROM f4_gallery_photos WHERE id=? AND status IN ('baru','ditinjau')",[id])
   :await one(env.DB,"SELECT created_by AS actor FROM f4_gallery_albums WHERE id=? AND status='aktif'",[id]);
  const canEdit=Boolean(who&&(who.role==="superadmin"||author?.actor===who.id));
  return ok({tags,canEdit});
 }
 if(path==="/api/v2/gallery/category"&&method==="GET"){
  if(url.searchParams.get("type")==="photo"){
   const photoId=String(url.searchParams.get("id")||"");
   const photo=await one(env.DB,`SELECT p.id,p.uploader_id AS actor FROM f4_gallery_photos p
     JOIN f4_gallery_albums a ON a.id=p.album_ref
     WHERE p.id=? AND p.status IN ('baru','ditinjau') AND a.status='aktif'`,[photoId]);
   if(!photo)return err("Foto publik tidak ditemukan.",404);
   const record=await one(env.DB,"SELECT category FROM f4_gallery_photo_categories WHERE photo_ref=?",[photoId]);
   return ok({category:record?.category||"",canEdit:Boolean(who&&(who.role==="superadmin"||who.id===photo.actor))});
  }
  const albumId=String(url.searchParams.get("album")||"");
  if(!await f4GalleryAlbum(env.DB,albumId))return err("Album tidak ditemukan.",404);
  const record=await one(env.DB,"SELECT category FROM f4_gallery_categories WHERE album_ref=?",[albumId]);
  return ok({category:record?.category||""});
 }

 // Pemeriksaan Origin berlaku juga untuk aksi superadmin, sebelum jalur admin.
 if(method==="POST"&&!allowedOrigin(req,env))return err("Asal permintaan tidak diizinkan.",403);
 if(path==="/api/v2/gallery/share"&&method==="POST")return f4ShareCreate(req,env);
 if(path==="/api/v2/gallery/admin"&&["GET","POST"].includes(method))return f4GalleryAdmin(req,env,who);
 // Read-only diagnostic, restricted to Superadmin. Never expose tokens or personal Drive files.
 if(path==="/api/v2/gallery/drive-status"&&method==="GET"){
  const denied=superadmin(who);if(denied)return denied;
  if(!f4GalleryDriveReady(env))return ok({connected:false,writable:false,detail:"Kredensial OAuth Google Drive belum lengkap."});
  try{
   const token=await f4GalleryDriveToken(env);
   const folder=await f4GalleryDriveRequest(token,"files/"+encodeURIComponent(f4GalleryUploadFolder(env))+"?fields=id,mimeType,capabilities(canAddChildren)&supportsAllDrives=true");
   const writable=folder.mimeType==="application/vnd.google-apps.folder"&&folder.capabilities?.canAddChildren===true;
   return ok({connected:true,writable,detail:writable?"Google Drive terhubung dan folder Upload Warga dapat ditulis.":"Akun OAuth belum memiliki izin menambahkan file ke folder Upload Warga."});
  }catch(e){return ok({connected:false,writable:false,detail:String(e?.message||"Koneksi Drive gagal.").slice(0,240)});}
 }
 if(!who||!["anggota","admin","superadmin"].includes(who.role))return err("Silakan masuk sebagai warga.",401);
 // Private photo-tag inbox: the member ID comes only from the authenticated session.
 if(path==="/api/v2/gallery/my-profile"&&method==="GET"){
  if(!who?.id||!who.member_id)return err("Silakan login sebagai warga.",401);
  const db=env.DB;
  const [own,tagged,bankTags]=await Promise.all([
   list(db,"SELECT p.id,p.album_ref AS albumId,p.drive_file_id AS driveId,p.caption,p.created_at AS date,g.batch_id AS batchId,g.position AS position FROM f4_gallery_photos p LEFT JOIN f4_gallery_upload_groups g ON g.photo_ref=p.id AND g.uploader_id=p.uploader_id WHERE p.uploader_id=? AND p.status IN ('baru','ditinjau') ORDER BY p.created_at DESC,p.id LIMIT 500",[who.id]),
   list(db,`SELECT t.target_id AS id,p.album_ref AS albumId,p.drive_file_id AS driveId,p.caption,p.created_at AS date,
    COALESCE((SELECT s.album_ref FROM f4_gallery_share_links s WHERE s.photo_ref=t.target_id LIMIT 1),'') AS archiveAlbum
    FROM f4_gallery_tags t LEFT JOIN f4_gallery_photos p ON p.id=t.target_id AND p.status IN ('baru','ditinjau')
    WHERE t.member_id=? AND t.target_type='photo' AND (p.id IS NOT NULL OR t.target_id LIKE 'gdrive:%')
    AND NOT EXISTS (SELECT 1 FROM f4_gallery_photos hidden WHERE hidden.status NOT IN ('baru','ditinjau') AND (hidden.id=t.target_id OR 'gdrive:'||hidden.drive_file_id=t.target_id))
    ORDER BY COALESCE(p.created_at,'') DESC,t.target_id LIMIT 500`,[who.member_id]),
   list(db,`SELECT m.id,m.album_id AS albumId,m.external_url AS externalUrl,m.caption,a.event_on AS date,
    CASE WHEN m.storage_key IS NULL THEN 0 ELSE 1 END AS stored,a.title
    FROM f4_gallery_tags t JOIN album_media m ON m.id=t.target_id JOIN albums a ON a.id=m.album_id
    WHERE t.member_id=? AND t.target_type='photo' AND m.media_type='foto' AND m.status='aktif'
    AND a.visibility='publik' AND a.status='aktif'
    AND (a.id LIKE 'album:api:%' OR a.id LIKE 'album:bank:%' OR LOWER(a.category) LIKE 'bank sampah:%' OR LOWER(a.category) LIKE 'bank_sampah:%'
    OR (LOWER(TRIM(a.title))='gorol membersihkan drop point' AND LOWER(TRIM(a.category))='kerja bakti'))
    ORDER BY a.event_on DESC,m.id LIMIT 500`,[who.member_id])
  ]);
  const albums=new Map();
  async function media(row){
   const ref=row.albumId||row.archiveAlbum||"";
   if(ref&&!albums.has(ref))albums.set(ref,await f4GalleryAlbum(db,ref));
   const album=albums.get(ref);
   if(row.albumId&&!album)return null;
   if(!row.albumId&&!/^gdrive:[A-Za-z0-9_-]{12,100}$/.test(row.id))return null;
   const driveId=row.driveId||row.id.slice(7);
   return {id:row.id,albumId:album?.id||"",title:album?.title||"Dokumentasi Warga",caption:row.caption||"",date:row.date||"",url:f4GalleryImageUrl(driveId),driveId,batchId:row.batchId||"",position:row.position??null};
  }
  const uploads=(await Promise.all(own.map(media))).filter(Boolean);
  const tags=(await Promise.all(tagged.map(media))).filter(Boolean);
  for(const row of bankTags){
   const photoUrl=row.stored?"https://api.flamboyan4.web.id/api/v2/public/bank/media/"+encodeURIComponent(row.id):urlSafe(row.externalUrl);
   if(photoUrl)tags.push({id:row.id,albumId:row.albumId,title:row.title,caption:row.caption||"",date:row.date||"",url:photoUrl});
  }
  const unique=rows=>[...new Map(rows.map(x=>[x.id,x])).values()].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return json({ok:true,uploads:unique(uploads),tagged:unique(tags)},200,{"cache-control":"no-store"});
 }
 if(path==="/api/v2/gallery/tag-notifications"&&method==="GET"){
  if(!who.member_id)return ok({items:[],unread:0});
  const tags=await list(env.DB,`SELECT t.target_id AS id,CASE WHEN r.target_id IS NULL THEN 0 ELSE 1 END AS isRead,
   p.album_ref AS albumId,p.drive_file_id AS driveId,p.caption,p.created_at AS date,
   COALESCE((SELECT s.album_ref FROM f4_gallery_share_links s WHERE s.photo_ref=t.target_id LIMIT 1),'') AS archiveAlbum
   FROM f4_gallery_tags t
   LEFT JOIN f4_gallery_tag_reads r ON r.member_id=t.member_id AND r.target_id=t.target_id
   LEFT JOIN f4_gallery_photos p ON p.id=t.target_id AND p.status IN ('baru','ditinjau')
   WHERE t.member_id=? AND t.target_type='photo'
   AND (p.id IS NOT NULL OR t.target_id LIKE 'gdrive:%')
   ORDER BY isRead ASC,COALESCE(p.created_at,'') DESC,t.target_id LIMIT 200`,[who.member_id]);
  const items=[],albums=new Map();
  for(const tag of tags){
   const ref=tag.albumId||tag.archiveAlbum||"";
   if(ref&&!albums.has(ref))albums.set(ref,await f4GalleryAlbum(env.DB,ref));
   const album=albums.get(ref);
   if(tag.albumId&&!album)continue;
   if(!tag.albumId&&!/^gdrive:[A-Za-z0-9_-]{12,100}$/.test(tag.id))continue;
   const driveId=tag.driveId||tag.id.slice(7);
   items.push({id:tag.id,albumId:album?.id||"",title:album?.title||"Dokumentasi Warga",
    photoUrl:f4GalleryImageUrl(driveId),date:tag.date||"",read:Boolean(tag.isRead)});
  }
  return ok({items,unread:items.filter(x=>!x.read).length});
 }
 if(path==="/api/v2/gallery/tag-notifications/read"&&method==="POST"){
  if(!who.member_id)return err("Akun tidak memiliki ID anggota.",403);
  let p;try{p=await body(req)}catch{return err("Data notifikasi tidak valid.",400)}
  const id=String(p.id||"");
  if(!id||id.length>190)return err("ID foto tidak valid.",400);
  // Do not allow an account to mark another resident's notification.
  if(!await one(env.DB,"SELECT target_id FROM f4_gallery_tags WHERE target_type='photo' AND target_id=? AND member_id=?",[id,who.member_id]))return err("Notifikasi tidak ditemukan.",404);
  await env.DB.prepare("INSERT INTO f4_gallery_tag_reads(member_id,target_id) VALUES(?,?) ON CONFLICT(member_id,target_id) DO UPDATE SET read_at=CURRENT_TIMESTAMP").bind(who.member_id,id).run();
  return ok({read:true});
 }
 if(path==="/api/v2/gallery/people"&&method==="GET"){
  const members=await list(env.DB,"SELECT m.id,m.display_name AS name,COALESCE(h.house_code,'') AS house FROM members m LEFT JOIN households h ON h.id=m.household_id WHERE m.status='aktif' ORDER BY m.display_name LIMIT 250");
  return ok({members});
 }
 if(path==="/api/v2/gallery/tags"&&method==="POST"){
  let p;try{p=await body(req)}catch{return err("Data tag tidak valid.",400)}
  const type=String(p.type||""),id=String(p.id||"");
  if(!await f4GalleryCheckTarget(env.DB,type,id))return err("Konten tidak ditemukan.",404);
  const owner=type==="photo"?await one(env.DB,"SELECT uploader_id AS actor FROM f4_gallery_photos WHERE id=?",[id]):await one(env.DB,"SELECT created_by AS actor FROM f4_gallery_albums WHERE id=?",[id]);
  if(who.role!=="superadmin"&&owner?.actor!==who.id)return err("Hanya pengunggah atau pengelola yang dapat mengubah tag.",403);
  if(!Array.isArray(p.memberIds)||p.memberIds.length>40)return err("Maksimal 40 warga per tag.",400);
  const ids=[...new Set(p.memberIds.map(String))];
  if(ids.some(x=>!/^[-\w:]{1,100}$/.test(x)))return err("ID warga tidak valid.",400);
  for(const memberId of ids)if(!await one(env.DB,"SELECT id FROM members WHERE id=? AND status='aktif'",[memberId]))return err("Warga tidak ditemukan.",400);
  // Keep existing tags/read state when an unrelated tag is edited; a removed
  // tag becomes a new unread notification if the resident is tagged again.
  const old=await list(env.DB,"SELECT member_id FROM f4_gallery_tags WHERE target_type=? AND target_id=?",[type,id]);
  const wanted=new Set(ids),existing=new Set(old.map(x=>x.member_id)),changes=[];
  for(const row of old)if(!wanted.has(row.member_id)){
   changes.push(env.DB.prepare("DELETE FROM f4_gallery_tags WHERE target_type=? AND target_id=? AND member_id=?").bind(type,id,row.member_id));
   if(type==="photo")changes.push(env.DB.prepare("DELETE FROM f4_gallery_tag_reads WHERE member_id=? AND target_id=?").bind(row.member_id,id));
  }
  for(const memberId of ids)if(!existing.has(memberId))changes.push(env.DB.prepare("INSERT OR IGNORE INTO f4_gallery_tags(target_type,target_id,member_id,added_by) VALUES(?,?,?,?)").bind(type,id,memberId,who.id));
  if(changes.length)await env.DB.batch(changes);
  return ok({saved:true,count:ids.length});
 }
 if(path==="/api/v2/gallery/category"&&method==="POST"){
  let p;try{p=await body(req)}catch{return err("Kategori tidak valid.",400)}
  const category=String(p.category||"");
  if(!["","bank_sampah","kerja_bakti","rapat","kegiatan"].includes(category))return err("Kategori tidak tersedia.",400);
  if(p.type==="photo"){
   const photoId=String(p.id||"");
   const owner=await one(env.DB,`SELECT p.uploader_id AS actor FROM f4_gallery_photos p
     JOIN f4_gallery_albums a ON a.id=p.album_ref
     WHERE p.id=? AND p.status IN ('baru','ditinjau') AND a.status='aktif'`,[photoId]);
   if(!owner)return err("Foto publik tidak ditemukan.",404);
   if(who.role!=="superadmin"&&owner.actor!==who.id)
    return err("Hanya pengunggah atau superadmin yang dapat mengubah tag program foto.",403);
   if(category){
    await env.DB.prepare("INSERT INTO f4_gallery_photo_categories(photo_ref,category,updated_by) VALUES(?,?,?) ON CONFLICT(photo_ref) DO UPDATE SET category=excluded.category,updated_by=excluded.updated_by")
     .bind(photoId,category,who.id).run();
   }else await env.DB.prepare("DELETE FROM f4_gallery_photo_categories WHERE photo_ref=?").bind(photoId).run();
   return ok({saved:true,type:"photo",id:photoId,category});
  }
  const albumId=String(p.albumId||"");
  if(!await f4GalleryAlbum(env.DB,albumId))return err("Album tidak ditemukan.",404);
  const owner=await one(env.DB,"SELECT created_by AS actor FROM f4_gallery_albums WHERE id=?",[albumId]);
  if(who.role!=="superadmin"&&owner?.actor!==who.id)
   return err("Hanya pembuat album atau pengelola yang dapat mengubah kategori.",403);
  await env.DB.prepare("INSERT INTO f4_gallery_categories(album_ref,category,updated_by) VALUES(?,?,?) ON CONFLICT(album_ref) DO UPDATE SET category=excluded.category,updated_by=excluded.updated_by").bind(albumId,category,who.id).run();
  return ok({saved:true,category});
 }

 if(path==="/api/v2/gallery/personal-album"&&method==="POST")return f4GalleryPersonalAlbum(env,who);
 if(path==="/api/v2/gallery/upload"&&method==="POST")return f4GalleryUpload(req,env,who,url);
 if(path==="/api/v2/gallery/album"&&method==="POST"){
  let p;try{p=await body(req)}catch{return err("Format album tidak valid.",400)}
  const title=String(p.title||"").trim().replace(/\s+/g," ");
  if(title.length<3||title.length>100||/[<>\u0000-\u001f]/.test(title))return err("Nama album harus 3–100 karakter.",400);
  const recent=await one(env.DB,"SELECT COUNT(*) AS n FROM f4_gallery_albums WHERE created_by=? AND created_at>=datetime('now','-1 day')",[who.id]);
  if(Number(recent?.n||0)>=8)return err("Batas 8 album per hari tercapai.",429);
  const id="galbum:"+crypto.randomUUID();
  await env.DB.prepare("INSERT INTO f4_gallery_albums(id,title,description,created_by) VALUES(?,?,?,?)").bind(id,title,String(p.description||"").slice(0,300),who.id).run();
  return ok({id,title,created:true},201);
 }
 if(path==="/api/v2/gallery/react"&&method==="POST"){
  let p;try{p=await body(req)}catch{return err("Format reaksi tidak valid.",400)}
  const type=String(p.type||""),id=String(p.id||"");
  if(!await f4GalleryCheckTarget(env.DB,type,id))return err("Konten tidak tersedia.",404);
  const existing=await one(env.DB,"SELECT 1 AS yes FROM f4_gallery_reactions WHERE target_type=? AND target_id=? AND account_id=?",[type,id,who.id]);
  if(existing)await env.DB.prepare("DELETE FROM f4_gallery_reactions WHERE target_type=? AND target_id=? AND account_id=?").bind(type,id,who.id).run();
  else await env.DB.prepare("INSERT OR IGNORE INTO f4_gallery_reactions(target_type,target_id,account_id) VALUES(?,?,?)").bind(type,id,who.id).run();
  return f4GallerySocial(env.DB,who,new URL("https://api.flamboyan4.web.id/api/v2/gallery/social?type="+encodeURIComponent(type)+"&id="+encodeURIComponent(id)));
 }
 if(path==="/api/v2/gallery/comment"&&method==="POST"){
  let p;try{p=await body(req)}catch{return err("Format komentar tidak valid.",400)}
  const type=String(p.type||""),id=String(p.id||""),message=String(p.message||"").trim();
  if(!await f4GalleryCheckTarget(env.DB,type,id))return err("Konten tidak tersedia.",404);
  if(message.length<1||message.length>500||/[\u0000-\u0008\u000e-\u001f]/.test(message))return err("Komentar maksimal 500 karakter.",400);
  const recent=await one(env.DB,"SELECT COUNT(*) AS n FROM f4_gallery_comments WHERE account_id=? AND created_at>=datetime('now','-1 minute')",[who.id]);
  if(Number(recent?.n||0)>=5)return err("Terlalu banyak komentar. Coba lagi sebentar.",429);
  const idComment="f4comment:"+crypto.randomUUID();
  await env.DB.prepare("INSERT INTO f4_gallery_comments(id,target_type,target_id,account_id,message) VALUES(?,?,?,?,?)")
   .bind(idComment,type,id,who.id,message).run();
  return ok({id:idComment,created:true},201);
 }
 if(path==="/api/v2/gallery/report"&&method==="POST"){
  let p;try{p=await body(req)}catch{return err("Format laporan tidak valid.",400)}
  const type=String(p.type||""),id=String(p.id||""),reason=String(p.reason||"Perlu ditinjau").trim().slice(0,350);
  if(!await f4GalleryCheckTarget(env.DB,type,id))return err("Konten tidak tersedia.",404);
  await env.DB.prepare("INSERT INTO f4_gallery_reports(id,target_type,target_id,account_id,reason) VALUES(?,?,?,?,?)")
   .bind("f4report:"+crypto.randomUUID(),type,id,who.id,reason).run();
  return ok({created:true},201);
 }
 return err("Fitur galeri tidak tersedia.",404);
}
__name(f4GalleryApi,"f4GalleryApi");

// Resident-created agendas are isolated from official portal records.
async function residentAgendaSchema(db){
 await db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS f4_resident_agenda (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, title TEXT NOT NULL, starts_on TEXT NOT NULL, event_time TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', visibility TEXT NOT NULL DEFAULT 'pribadi' CHECK(visibility IN ('pribadi','publik')), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"),
  db.prepare("CREATE INDEX IF NOT EXISTS idx_f4_resident_agenda_owner_date ON f4_resident_agenda(owner_id,starts_on)"),
  db.prepare("CREATE INDEX IF NOT EXISTS idx_f4_resident_agenda_public_date ON f4_resident_agenda(visibility,starts_on)")
 ]);
}
const residentAgendaFields="id,title,starts_on,event_time,location,description,visibility";
async function residentPublicAgenda(db){
 // Never select owner identifiers or private rows into a public response.
 return list(db,"SELECT "+residentAgendaFields+",'Agenda warga' AS status,'warga' AS source FROM f4_resident_agenda WHERE visibility='publik' ORDER BY starts_on DESC,id LIMIT 500").catch(()=>[]);
}
function normalizeResidentAgenda(p){
 const title=String(p.title??'').trim(),date=String(p.starts_on??'').trim(),time=String(p.event_time??'').trim(),location=String(p.location??'').trim(),description=String(p.description??'').trim(),visibility=String(p.visibility??'pribadi');
 if(!title||title.length>160||!validDate(date)||time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||location.length>160||description.length>1500||!['pribadi','publik'].includes(visibility))throw Error("Judul, tanggal, waktu atau pilihan privasi tidak valid.");
 return {title,date,time,location,description,visibility};
}
async function residentAgendaApi(request,env,who){
 const denied=requireRole(who,['anggota']);if(denied)return denied;
 const db=env.DB,method=request.method;
 if(!['GET','POST'].includes(method))return err("Metode tidak diizinkan.",405);
 if(method==='POST'&&!allowedOrigin(request,env))return err("Origin tidak diizinkan.",403);
 await residentAgendaSchema(db);
 if(method==='GET')return ok({data:await list(db,"SELECT "+residentAgendaFields+" FROM f4_resident_agenda WHERE owner_id=? ORDER BY starts_on DESC,id",[who.id])});
 let p;try{p=await body(request)}catch{return err("Permintaan tidak valid.",400)}
 const action=String(p.action||''),id=String(p.id||'');
 if(!['create','update','delete'].includes(action))return err("Aksi tidak valid.",400);
 if(action!=='create'&&!/^resident-agenda:[a-f0-9-]{36}$/.test(id))return err("Agenda tidak ditemukan.",404);
 if(action==='delete'){
  const result=await db.prepare("DELETE FROM f4_resident_agenda WHERE id=? AND owner_id=?").bind(id,who.id).run();
  return Number(result.meta?.changes||0)>0?ok({id}):err("Agenda tidak ditemukan.",404);
 }
 let data;try{data=normalizeResidentAgenda(p)}catch(e){return err(e.message,400)}
 const values=[data.title,data.date,data.time,data.location,data.description,data.visibility];
 const key=action==='create'?'resident-agenda:'+crypto.randomUUID():id;
 if(action==='create'){
  await db.prepare("INSERT INTO f4_resident_agenda(id,owner_id,title,starts_on,event_time,location,description,visibility) VALUES(?,?,?,?,?,?,?,?)").bind(key,who.id,...values).run();
 }else{
  const result=await db.prepare("UPDATE f4_resident_agenda SET title=?,starts_on=?,event_time=?,location=?,description=?,visibility=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner_id=?").bind(...values,key,who.id).run();
  if(!Number(result.meta?.changes||0))return err("Agenda tidak ditemukan.",404);
 }
 return ok({data:await one(db,"SELECT "+residentAgendaFields+" FROM f4_resident_agenda WHERE id=? AND owner_id=?",[key,who.id])},action==='create'?201:200);
}

async function handleUnifiedApi(request, env, who) {
  const url = new URL(request.url), path = url.pathname, method = request.method, db = env.DB;
  if (!path.startsWith("/api/v2/")) return null;
  if(path==="/api/v2/portal/resident-agenda")return residentAgendaApi(request,env,who);
  if(path==="/api/v2/portal/agenda-photo"&&method==="GET")return f4AgendaPhotoRead(env,who,url);
  if(path==='/api/v2/admin/content/transfer'&&method==='POST')return transferF4Content(request,env,who);
  if(path==="/api/v2/admin/projects/categories"&&method==="GET"){
    const denied=superadmin(who);if(denied)return denied;
    const rows=await list(db,"SELECT DISTINCT category FROM bookkeeping_cash_transactions_recognized WHERE status='aktif' AND category IS NOT NULL AND TRIM(category)<>'' ORDER BY category LIMIT 150");
    return ok({data:rows.map(x=>String(x.category||"")).filter(Boolean)});
  }
  if(path==="/api/v2/admin/projects/orders"||path==="/api/v2/admin/projects/contributions")
    return handleProjectModule(request,env,who,url);
  if (path.startsWith(contentPath)) return handleAdminContent(request, env, who, url);
  if (method === "GET" && path === "/api/v2/system/features") return ok({ api: "v2", frontend: "github-pages", storage: "d1+r2", bankWrites: env.BANK_WRITE_ENABLED === "true", bookkeepingWrites: env.FINANCE_WRITE_ENABLED === "true", bankReconciliationWrites: env.BANK_WRITE_ENABLED === "true" && env.BANK_RECONCILIATION_WRITE_ENABLED === "true", bankCancellationWrites: env.BANK_WRITE_ENABLED === "true" && env.BANK_CANCEL_WRITE_ENABLED === "true", bankExpenseWrites: env.BANK_WRITE_ENABLED === "true" && env.BANK_EXPENSE_WRITE_ENABLED === "true", bankInventoryWrites: env.BANK_WRITE_ENABLED === "true" && env.BANK_INVENTORY_WRITE_ENABLED === "true", bankMediaWrites: env.BANK_WRITE_ENABLED === "true" && env.BANK_MEDIA_WRITE_ENABLED === "true", bankPayoutWrites: env.BANK_WRITE_ENABLED === "true" && env.BANK_PAYOUT_WRITE_ENABLED === "true" });
  if (method === "GET" && path === "/api/v2/auth/session") {
    if (!who) return err("Sesi tidak valid.", 401);
    const accountProfile = await myProfile(db, who);
    const personalAccess=await f4PersonalContext(env,who);
    return ok({ account: { id: who.id, username: who.username, role: who.role, displayName: accountProfile.profile.nama },
      capabilities:{personalFinance:!!personalAccess,...(personalAccess?.delegated?{personalFinanceOwner:personalAccess.owner,personalFinanceName:personalAccess.name}: {})},
      member: who.member_id ? { id: who.member_id, nama: who.display_name, rumah: who.house_code } : null });
  }
  if (method === "GET" && path === "/api/v2/portal/jersey-finance") return residentJerseyTreasury(db,who);
  if (method === "GET" && path === "/api/v2/public/portal") return publicPortal(db);
  if (method === "GET" && path === "/api/v2/public/portal/cash-summary") {
    try { return await publicPortalCashSummary(db); }
    catch (e) { return err("Ringkasan Kas belum tersedia.",503); }
  }
  if (method === "GET" && path === "/api/v2/public/portal/cash") {
    if (!who) return err("Silakan login untuk melihat laporan keuangan.", 401);
    return publicPortalCash(db);
  }
  if (method === "GET" && path === "/api/v2/portal/cash-balance") {
    if (!who || !["anggota","admin","superadmin"].includes(who.role))
      return err("Silakan login untuk melihat saldo kas.",401);
    try { return await authenticatedPortalCashBalance(db); }
    catch (e) { return err("Saldo Kas belum dapat dibaca.",503); }
  }
  if (method === "GET" && path === "/api/v2/public/bank") return publicBank(db);
  if (method === "GET" && path === "/api/v2/bank/finance-summary") {
    if (!who || !["anggota","admin","superadmin"].includes(who.role))
      return err("Silakan login untuk melihat ringkasan keuangan Bank Sampah.",401);
    try { return await authenticatedBankFinanceSummary(db); }
    catch (e) { return err("Ringkasan keuangan belum tersedia.",503); }
  }
  if (method === "GET" && path === "/api/v2/bank/activity-ranking") {
    try { return await bankActivityRanking(db,who); }
    catch (e) { return err("Peringkat aktivitas belum dapat dimuat.",503); }
  }
  if (method === "GET" && path === "/api/v2/public/bank/report") {
    if (!who) return err("Silakan login untuk melihat laporan keuangan.", 401);
    try {
      return await publicBankReport(db, url);
    } catch (e) {
      return err(e.message, 400);
    }
  }
  if (method === "GET" && path.startsWith("/api/v2/public/bank/album/")) return publicAlbum(db, decodeURIComponent(path.split("/").pop()));
  if (method === "GET" && path.startsWith("/api/v2/public/bank/media/")) return publicAlbumMedia(env, decodeURIComponent(path.split("/").pop()));
  if (method === "GET" && path.startsWith("/api/v2/admin/portal/")) {
    const denied = superadmin(who);
    return denied || await adminPortal(db, url) || err("Endpoint admin portal tidak dikenal.", 404);
  }
  if (method === "POST" && path === "/api/v2/admin/portal/agenda") {
    const denied = superadmin(who);
    return denied || (env.PORTAL_WRITE_ENABLED === "true" ? createPortalAgenda(request, env) : err("Penulisan Portal belum diaktifkan.", 503));
  }
  if (method === "GET" && path === "/api/v2/bookkeeping/overview") {
    const denied = superadmin(who);
    return denied || await bookkeepingOverview(db, url).catch((e) => err(e.message, 400));
  }
  if (path.startsWith("/api/v2/admin/bank/")) {
    if(method==="POST"&&["albums","progress","inventory"].some(k=>path==="/api/v2/admin/bank/"+k+"/delete"))
      return deleteBankManagedContent(request,env,who,path.split("/")[5]);
    const denied = admin(who);
    if (denied) return denied;
    if (path === "/api/v2/admin/bank/own-deposits" && (method==="GET"||method==="POST"))
      return bankOwnDeposit(request,env,who);
    if (method === "GET" && path === "/api/v2/admin/bank/member-avatar")
      return getAdminBankMemberAvatar(env,who,url);
    if (method === "GET") {
      if (path === "/api/v2/admin/bank/albums") return ok({data:await list(db,`SELECT
         id,title,category,event_on,description,visibility,status,
         CASE WHEN id LIKE 'album:api:%' OR id LIKE 'album:bank:%'
          OR LOWER(category) LIKE 'bank sampah:%' OR LOWER(category) LIKE 'bank_sampah:%'
          OR (LOWER(TRIM(title))='gorol membersihkan drop point' AND LOWER(TRIM(category))='kerja bakti')
          THEN 'bank-sampah' ELSE 'portal-utama' END AS portal_scope
         FROM albums WHERE status='aktif' ORDER BY event_on DESC,id DESC LIMIT 500`)});
      const detail = await detailBank(db, url);
      if (detail) return detail;
      const result = await adminBank(db, url);
      if (result) return result;
    }
    if (method === "POST" && path === "/api/v2/admin/bank/deposits/edit") { const stop=guardedWrite(who,env);return stop||bankEditDeposit(request,env,who); }
    if (method === "POST" && path === "/api/v2/admin/bank/deposits/cancel") return cancelBankDraft(request,env,who,"deposit");
    if (method === "POST" && path === "/api/v2/admin/bank/sales/cancel") return cancelBankDraft(request,env,who,"sale");
    if (method === "POST" && path === "/api/v2/admin/bank/withdrawals") {
      return bankWithdraw(request,env,who);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/deposits") {
      const stop = guardedWrite(who, env);
      return stop || bankDeposit(request, env);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/catalog") {
      const stop=guardedWrite(who,env);return stop||bankSaveCatalogItem(request,env,who);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/prices") {
      const stop = guardedWrite(who, env);
      return stop || bankPrice(request, env, who);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/batches") {
      const stop = guardedWrite(who, env);
      return stop || createBankBatch(request, env);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/media-link") return createBankMediaLink(request,env,who);
    if (method === "POST" && path === "/api/v2/admin/bank/expenses") return createBankExpense(request,env,who);
    if (method === "POST" && path === "/api/v2/admin/bank/inventory") return createBankInventory(request,env,who);
    if (method === "POST" && path === "/api/v2/admin/bank/albums/edit") {
      const denied=requireRole(who,["admin","superadmin"]);return denied||bankAlbumDetailsUpdate(request,env,who);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/albums/category") {
      const denied=requireRole(who,["admin","superadmin"]);return denied||bankAlbumCategoryUpdate(request,env,who);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/progress/edit") {
      const denied=requireRole(who,["admin","superadmin"]);return denied||bankProgressUpdate(request,env,who);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/albums") {
      const stop = guardedWrite(who, env);
      return stop || createBankAlbum(request, env);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/progress") {
      const stop = guardedWrite(who, env);
      return stop || createBankProgress(request, env);
    }
    if (method === "POST" && path === "/api/v2/admin/bank/upload") {
      const stop = guardedWrite(who, env);
      return stop || addBankMedia(request, env, who);
    }
  }
  return err("Endpoint API v2 tidak ditemukan.", 404);
}
__name(handleUnifiedApi, "handleUnifiedApi");

// src/worker.js
var jsonHeaders = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
var PASSWORD_ITERATIONS = 1e5;
function json(value, status = 200, extra = {}) {
  return new Response(JSON.stringify(value), { status, headers: { ...jsonHeaders, ...extra } });
}
__name(json, "json");
function safeError(message, status = 400) {
  return json({ ok: false, error: message }, status);
}
__name(safeError, "safeError");
function allowedOrigin(request, env) {
  const configured = String(env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || "https://flamboyan4.web.id").split(",").map((x) => x.trim()).filter(Boolean);
  const origin = request.headers.get("origin");
  return origin && (configured.includes(origin) || origin === new URL(request.url).origin) ? origin : null;
}
__name(allowedOrigin, "allowedOrigin");
function cors(origin) {
  return origin ? {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type",
    "access-control-max-age": "300",
    "vary": "Origin"
  } : {};
}
__name(cors, "cors");
async function tokenHash(raw) {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
__name(tokenHash, "tokenHash");
function toHex(bytes) {
  return [...bytes].map((x) => x.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
function fromHex(value) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) throw Error("Invalid encoded hash");
  return Uint8Array.from(value.match(/../g), (x) => parseInt(x, 16));
}
__name(fromHex, "fromHex");
function secureCompare(a, b) {
  const x = new TextEncoder().encode(String(a || "")), y = new TextEncoder().encode(String(b || ""));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}
__name(secureCompare, "secureCompare");
async function passwordDigest(password, salt, rounds) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256);
  return new Uint8Array(derived);
}
__name(passwordDigest, "passwordDigest");
async function passwordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await passwordDigest(password, salt, PASSWORD_ITERATIONS);
  return `pbkdf2-sha256:${PASSWORD_ITERATIONS}:${toHex(salt)}:${toHex(derived)}`;
}
__name(passwordHash, "passwordHash");
async function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const rounds = Number(parts[1]);
  if (!Number.isInteger(rounds) || rounds !== PASSWORD_ITERATIONS) return false;
  const salt = fromHex(parts[2]), expected = fromHex(parts[3]);
  const actual = await passwordDigest(password, salt, rounds);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}
__name(verifyPassword, "verifyPassword");
function randomToken() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}
__name(randomToken, "randomToken");
async function requestJson(request) {
  if ((Number(request.headers.get("content-length")) || 0) > 4096) throw Error("Request too large");
  const body2 = await request.text();
  if (body2.length > 4096) throw Error("Request too large");
  return JSON.parse(body2);
}
__name(requestJson, "requestJson");
function future(minutes) {
  return new Date(Date.now() + minutes * 6e4).toISOString().slice(0, 19).replace("T", " ");
}
__name(future, "future");
// Sliding inactivity window for all authenticated portals. Keep cookie and D1 expiry aligned.
const SESSION_IDLE_MINUTES = 90 * 24 * 60;
const SESSION_COOKIE_SECONDS = SESSION_IDLE_MINUTES * 60;
async function login(request, env) {
  if (env.AUTH_ENABLED !== "true") return safeError("Login baru belum diaktifkan dalam fase migrasi.", 503);
  let payload;
  try { payload = await requestJson(request); }
  catch { return safeError("Format login tidak valid.", 400); }
  const username = String(payload.username || "").trim().toLowerCase();
  const password = String(payload.password || "");
  if (!username || username.length > 100 || !password || password.length > 128)
    return safeError("Akun atau password tidak sesuai.", 401);
  const db=env.DB;
  let account=await db.prepare("SELECT id,password_hash,password_scheme,role,status,failed_attempts,locked_until,must_change_password FROM accounts WHERE username=? LIMIT 1").bind(username).first();
  let isDonor=false;
  // Akun warga tetap dibaca dari accounts. Akun donatur hanya dari tabel kredensial khusus.
  if(!account && await donorReady(db)){
    account=await db.prepare("SELECT id,password_hash,password_scheme,'donatur' AS role,status,failed_attempts,locked_until,0 AS must_change_password FROM donor_accounts WHERE username=? LIMIT 1").bind(username).first();
    isDonor=!!account;
  }
  if (!account || account.status !== "aktif" || !account.password_hash || account.password_scheme !== "pbkdf2-sha256")
    return safeError("Akun atau password tidak sesuai.", 401);
  if (account.locked_until && Date.parse(String(account.locked_until).replace(" ", "T") + "Z") > Date.now())
    return safeError("Percobaan login terlalu banyak. Coba lagi nanti.", 429);
  const good=await verifyPassword(password,account.password_hash);
  const accountTable=isDonor?"donor_accounts":"accounts";
  if(!good){
    const fail=Number(account.failed_attempts||0)+1;
    await db.prepare("UPDATE "+accountTable+" SET failed_attempts=?,locked_until=? WHERE id=?")
      .bind(fail>=8?0:fail,fail>=8?future(15):null,account.id).run();
    return safeError("Akun atau password tidak sesuai.", 401);
  }
  const token=randomToken(),digest=await tokenHash(token),sessionId=crypto.randomUUID();
  const sessionTable=isDonor?"donor_sessions":"sessions";
  await db.batch([
    db.prepare("UPDATE "+accountTable+" SET failed_attempts=0,locked_until=NULL WHERE id=?").bind(account.id),
    db.prepare("INSERT INTO "+sessionTable+"(id,account_id,token_hash,expires_at) VALUES(?,?,?,?)")
      .bind(sessionId,account.id,digest,future(SESSION_IDLE_MINUTES))
  ]);
  return json({ok:true,role:isDonor?"donatur":account.role,expiresInMinutes:SESSION_IDLE_MINUTES},200,
    {"set-cookie":"f4_session="+token+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age="+SESSION_COOKIE_SECONDS});
}
__name(login, "login");
async function changePassword(request, env, who) {
  if (!who) return safeError("Sesi tidak valid.", 401);
  let p;
  try {
    p = await requestJson(request);
  } catch {
    return safeError("Format permintaan tidak valid.", 400);
  }
  const old = String(p.currentPassword || ""), next = String(p.newPassword || "");
  // One minimum for member, admin and superadmin; rate limiting remains enforced at login.
  const min = 4;
  if (next.length < min || next.length > 128) return safeError(`Password minimal ${min} karakter.`, 400);
  if(who.role==="donatur"){
    const current=await env.DB.prepare("SELECT password_hash FROM donor_accounts WHERE id=? AND status='aktif'").bind(who.id).first();
    if(!current||!await verifyPassword(old,current.password_hash))
      return safeError("Password lama tidak sesuai.",401);
    const hash=await passwordHash(next);
    await env.DB.batch([
      env.DB.prepare("UPDATE donor_accounts SET password_hash=?,password_scheme='pbkdf2-sha256',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(hash,who.id),
      env.DB.prepare("UPDATE donor_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE account_id=? AND revoked_at IS NULL").bind(who.id)
    ]);
    return json({ok:true,message:"Password diperbarui. Silakan login ulang."},200,
      {"set-cookie":"f4_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"});
  }
  const current = await env.DB.prepare("SELECT password_hash FROM accounts WHERE id=?").bind(who.id).first();
  if (!current || !await verifyPassword(old, current.password_hash)) return safeError("Password lama tidak sesuai.", 401);
  const hashed = await passwordHash(next);
  await env.DB.batch([
    env.DB.prepare("UPDATE accounts SET password_hash=?,password_scheme='pbkdf2-sha256',must_change_password=0,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(hashed, who.id),
    env.DB.prepare("UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE account_id=? AND revoked_at IS NULL").bind(who.id)
  ]);
  return json({ ok: true, message: "Password diperbarui. Silakan login ulang." }, 200, { "set-cookie": "f4_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" });
}
__name(changePassword, "changePassword");
async function bootstrapSuperadmin(request, env) {
  if (!env.SETUP_SECRET || env.SETUP_SECRET.length < 32) return safeError("Aktivasi belum dikonfigurasi.", 503);
  let data;
  try {
    data = await requestJson(request);
  } catch {
    return safeError("Format tidak valid.", 400);
  }
  const secret = String(data.secret || ""), password = String(data.password || "");
  if (!secureCompare(secret, env.SETUP_SECRET)) return safeError("Kode aktivasi tidak sesuai.", 403);
  if (password.length < 4 || password.length > 128) return safeError("Password superadmin minimal 4 karakter.", 400);
  const hashed = await passwordHash(password);
  const result = await env.DB.prepare("UPDATE accounts SET password_hash=?,password_scheme='pbkdf2-sha256',role='superadmin',status='aktif',must_change_password=0,updated_at=CURRENT_TIMESTAMP WHERE id='account:superadmin' AND role='superadmin' AND status='nonaktif' AND password_hash IS NULL").bind(hashed).run();
  if (result.meta?.changes !== 1) return safeError("Akun sudah diaktivasi atau belum tersedia.", 409);
  return json({ ok: true, message: "Superadmin aktif. Hapus SETUP_SECRET setelah aktivasi." });
}
__name(bootstrapSuperadmin, "bootstrapSuperadmin");
async function identity(request, db) {
  const header=request.headers.get("authorization")||"";
  const bearer=/^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(header);
  const cookie=/\bf4_session=([A-Za-z0-9_-]{32,256})(?:;|$)/.exec(request.headers.get("cookie")||"");
  const token=bearer?.[1]||cookie?.[1];
  if(!token)return null;
  const digest=await tokenHash(token);
  const account=await db.prepare(
    "SELECT a.id,a.member_id,a.username,a.role,a.status,m.display_name,m.household_id,h.house_code "+
    "FROM sessions s JOIN accounts a ON a.id=s.account_id "+
    "LEFT JOIN members m ON m.id=a.member_id LEFT JOIN households h ON h.id=m.household_id "+
    "WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP "+
    "AND a.status='aktif' LIMIT 1").bind(digest).first();
  if(account)return account;
  if(!await donorReady(db))return null;
  return db.prepare(
    "SELECT a.id,NULL AS member_id,a.username,'donatur' AS role,a.status,"+
      "a.donor_name AS display_name,NULL AS household_id,NULL AS house_code "+
    "FROM donor_sessions s JOIN donor_accounts a ON a.id=s.account_id "+
    "WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP "+
      "AND a.status='aktif' LIMIT 1").bind(digest).first();
}
__name(identity, "identity");
function requireRole(who, roles) {
  if (!who) return safeError("Sesi tidak valid atau sudah berakhir.", 401);
  if (!roles.includes(who.role)) return safeError("Akses tidak diizinkan.", 403);
  return null;
}
__name(requireRole, "requireRole");
async function myProfile(db, who) {
  const row = await db.prepare("SELECT display_name,avatar_key FROM member_account_profiles WHERE account_id=?").bind(who.id).first();
  return { ok: true, account: { username: who.username, role: who.role }, profile: {
    nama: row?.display_name || who.display_name || who.username,
    rumah: who.house_code || null,
    hasPhoto: !!row?.avatar_key,
    photoUrl: row?.avatar_key ? "/api/member/avatar" : null
  } };
}
__name(myProfile, "myProfile");
async function updateMyProfile(request, env, who) {
  const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
  if (denied) return denied;
  let data;
  try {
    data = await requestJson(request);
  } catch {
    return safeError("Format profil tidak valid.", 400);
  }
  const name = String(data.nama || "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 100 || /[<>\x00-\x1f]/.test(name)) return safeError("Nama harus 2\u2013100 karakter tanpa karakter khusus.", 400);
  await env.DB.prepare(`INSERT INTO member_account_profiles(account_id,display_name,updated_at)
    VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(account_id) DO UPDATE SET
    display_name=excluded.display_name,updated_at=CURRENT_TIMESTAMP`).bind(who.id, name).run();
  return myProfile(env.DB, who);
}
__name(updateMyProfile, "updateMyProfile");
async function uploadMyAvatar(request, env, who) {
  const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
  if (denied) return denied;
  if (!env.PHOTOS) return safeError("Penyimpanan foto R2 belum dikonfigurasi.", 503);
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 2 * 1024 * 1024) return safeError("Foto maksimal 2 MB.", 413);
  const raw = await request.arrayBuffer();
  if (raw.byteLength < 12 || raw.byteLength > 2 * 1024 * 1024) return safeError("Foto harus berukuran 12 byte\u20132 MB.", 400);
  const v = new Uint8Array(raw);
  let type, ext;
  if (v[0] === 255 && v[1] === 216 && v[2] === 255) {
    type = "image/jpeg";
    ext = "jpg";
  } else if (v[0] === 137 && v[1] === 80 && v[2] === 78 && v[3] === 71 && v[4] === 13 && v[5] === 10) {
    type = "image/png";
    ext = "png";
  } else if (String.fromCharCode(...v.slice(0, 4)) === "RIFF" && String.fromCharCode(...v.slice(8, 12)) === "WEBP") {
    type = "image/webp";
    ext = "webp";
  } else return safeError("Gunakan foto JPG, PNG, atau WebP.", 415);
  const key = `profiles/${who.id.replace(/[^a-zA-Z0-9_-]/g, "_")}/${crypto.randomUUID()}.${ext}`;
  const before = await env.DB.prepare("SELECT avatar_key FROM member_account_profiles WHERE account_id=?").bind(who.id).first();
  await env.PHOTOS.put(key, raw, { httpMetadata: { contentType: type } });
  try {
    await env.DB.prepare(`INSERT INTO member_account_profiles(account_id,avatar_key,updated_at)
    VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(account_id) DO UPDATE SET
    avatar_key=excluded.avatar_key,updated_at=CURRENT_TIMESTAMP`).bind(who.id, key).run();
  } catch (e) {
    await env.PHOTOS.delete(key);
    throw e;
  }
  if (before?.avatar_key && before.avatar_key !== key) await env.PHOTOS.delete(before.avatar_key).catch(() => {
  });
  return json({ ok: true, photoUrl: "/api/member/avatar" });
}
__name(uploadMyAvatar, "uploadMyAvatar");
async function getMyAvatar(env, who) {
  const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
  if (denied) return denied;
  if (!env.PHOTOS) return safeError("Penyimpanan foto belum dikonfigurasi.", 503);
  const row = await env.DB.prepare("SELECT avatar_key FROM member_account_profiles WHERE account_id=?").bind(who.id).first();
  if (!row?.avatar_key) return safeError("Foto belum tersedia.", 404);
  const object = await env.PHOTOS.get(row.avatar_key);
  if (!object) return safeError("Foto tidak ditemukan.", 404);
  const headers = new Headers({ "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-type": object.httpMetadata?.contentType || "application/octet-stream" });
  return new Response(object.body, { headers });
}
__name(getMyAvatar, "getMyAvatar");
async function getAdminBankMemberAvatar(env, who, url) {
  // Foto pribadi hanya boleh dibaca pengurus, dicocokkan lewat ID anggota D1.
  // Endpoint baca-saja: tidak mengubah foto profil, tabungan, maupun data setoran.
  const denied = requireRole(who, ["admin", "superadmin"]);
  if (denied) return denied;
  const id = String(url.searchParams.get("memberId") || "").trim();
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(id)) return safeError("ID anggota tidak valid.", 400);
  if (!env.PHOTOS) return safeError("Penyimpanan foto belum tersedia.", 503);
  const fullId = id.startsWith("member:") ? id : "member:" + id;
  const row = await env.DB.prepare(`SELECT p.avatar_key
    FROM accounts a JOIN member_account_profiles p ON p.account_id=a.id
    WHERE a.member_id IN (?,?) AND a.status='aktif'
      AND p.avatar_key IS NOT NULL AND p.avatar_key<>''
    ORDER BY p.updated_at DESC LIMIT 1`).bind(id, fullId).first();
  if (!row?.avatar_key) return safeError("Foto anggota belum tersedia.", 404);
  const object = await env.PHOTOS.get(row.avatar_key);
  if (!object) return safeError("Foto anggota tidak ditemukan.", 404);
  return new Response(object.body, {headers: {
    "content-type": object.httpMetadata?.contentType || "application/octet-stream",
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff"
  }});
}
__name(getAdminBankMemberAvatar, "getAdminBankMemberAvatar");
/* Authenticated all-time activity award; only active, noncancelled deposits count.
   Residents only see their own badge; managers see the top three member IDs. */
async function bankActivityRanking(db, who) {
  const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
  if (denied) return denied;
  const found = await db.prepare(`SELECT m.id AS member_id,
       m.display_name AS name,
       COUNT(DISTINCT CASE WHEN d.id IS NOT NULL
         THEN COALESCE(NULLIF(d.batch_id,''),SUBSTR(d.deposited_on,1,10)) END) AS active,
       COALESCE(SUM(CASE WHEN d.id IS NOT NULL THEN d.total_grams ELSE 0 END),0) AS weight_grams
     FROM members m LEFT JOIN waste_deposits d
       ON d.member_id=m.id AND d.status IN ('estimasi','terkonfirmasi')
       AND d.deposited_on IS NOT NULL
     WHERE m.status='aktif'
     GROUP BY m.id,m.display_name`).all();
  const ranks = (found.results || []).map(x => ({
    memberId: String(x.member_id||'').replace(/^member:/i,''),
    name: String(x.name||''),
    active: Number(x.active)||0,
    weightGrams: Number(x.weight_grams)||0
  })).filter(x=>x.memberId&&x.active>0)
    .sort((a,b)=>b.active-a.active||b.weightGrams-a.weightGrams||
      a.name.localeCompare(b.name,"id")||a.memberId.localeCompare(b.memberId,"id"));
  const top = ranks.slice(0,3).map((x,i)=>({
    memberId:x.memberId, rank:i+1, active:x.active, weightKg:x.weightGrams/1000
  }));
  if (who.role === "anggota") {
    const id = String(who.member_id||'').replace(/^member:/i,'');
    return ok({badge:top.find(x=>x.memberId===id)||null, mode:"active", period:"all"});
  }
  return ok({top, mode:"active", period:"all"});
}
__name(bankActivityRanking, "bankActivityRanking");
async function publicSummary(db) {
  const [members, albums, progress] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS n FROM members WHERE status='aktif'").first(),
    db.prepare("SELECT COUNT(*) AS n FROM albums WHERE visibility='publik' AND status='aktif'").first(),
    db.prepare("SELECT COUNT(*) AS n FROM progress_entries WHERE public_visible=1").first()
  ]);
  return { ok: true, anggotaAktif: members?.n || 0, albumPublik: albums?.n || 0, perkembanganPublik: progress?.n || 0 };
}
__name(publicSummary, "publicSummary");
async function publicOverview(db) {
  const [agenda, inventory, projects, media] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS n FROM portal_agenda WHERE visibility='publik'").first(),
    db.prepare("SELECT COUNT(*) AS n FROM portal_inventory WHERE visibility='publik'").first(),
    db.prepare("SELECT COUNT(*) AS n FROM portal_project_cards WHERE active=1").first(),
    db.prepare("SELECT COUNT(*) AS n FROM album_media am JOIN albums a ON a.id=am.album_id WHERE a.visibility='publik' AND a.status='aktif' AND am.status='aktif'").first()
  ]);
  return { ok: true, agendaPublik: agenda?.n || 0, inventarisPublik: inventory?.n || 0, proyekAktif: projects?.n || 0, mediaAlbumPublik: media?.n || 0 };
}
__name(publicOverview, "publicOverview");
async function publicAlbums(db) {
  const found = await db.prepare(`SELECT a.title,a.category,a.event_on,a.description,
    (SELECT am.external_url FROM album_media am WHERE am.album_id=a.id
     AND am.status='aktif' AND am.media_type='tautan_album'
     ORDER BY am.sort_order,am.id LIMIT 1) AS album_url
    FROM albums a WHERE a.visibility='publik' AND a.status='aktif'
    ORDER BY a.event_on DESC,a.title LIMIT 30`).all();
  const publicLink = /* @__PURE__ */ __name((raw) => {
    if (typeof raw !== "string") return null;
    const clean = raw.trim().replace(/^\[([^\]]+)\]$/, "$1");
    try {
      const url = new URL(clean);
      return url.protocol === "https:" && ["drive.google.com", "photos.google.com"].includes(url.hostname) ? url.href : null;
    } catch {
      return null;
    }
  }, "publicLink");
  return { ok: true, albums: (found.results || []).map((r) => ({ judul: r.title, kategori: r.category, tanggal: r.event_on, keterangan: r.description, tautanAlbum: publicLink(r.album_url) })) };
}
__name(publicAlbums, "publicAlbums");
async function publicProgress(db) {
  const found = await db.prepare("SELECT title,happened_on,stage,status,description,next_step FROM progress_entries WHERE public_visible=1 ORDER BY happened_on DESC,title LIMIT 30").all();
  return { ok: true, perkembangan: (found.results || []).map((r) => ({ judul: r.title, tanggal: r.happened_on, tahap: r.stage, status: r.status, keterangan: r.description, berikutnya: r.next_step })) };
}
__name(publicProgress, "publicProgress");
async function ownPayments(db, memberId) {
  const payer = await db.prepare("SELECT id,display_name FROM bookkeeping_payers WHERE member_id=? AND payer_type='warga' LIMIT 1").bind(memberId).first();
  if (!payer) return { ok: true, linked: false, pembayaran: [], totalDiterimaRp: 0 };
  const result = await db.prepare(`SELECT p.id,p.paid_on,p.amount_rp,p.payment_method,p.description,p.status,
    a.period_year,a.period_month,a.contribution_type,a.amount_rp AS allocation_rp,a.status AS allocation_status
    FROM bookkeeping_payments p
    LEFT JOIN bookkeeping_payment_allocations a ON a.payment_id=p.id
      WHERE p.payer_id=? ORDER BY p.paid_on DESC,p.id DESC,a.period_year,a.period_month LIMIT 501`).bind(payer.id).all();
  const byId = /* @__PURE__ */ new Map();
  const paymentHistoryTruncated=(result.results||[]).length>500;
  for (const r of (result.results||[]).slice(0,500)) {
    if (!byId.has(r.id)) byId.set(r.id, { id: r.id, tanggal: r.paid_on, jumlahRp: Number(r.amount_rp || 0), metode: r.payment_method || "", keterangan: r.description || "", status: r.status, alokasi: [] });
    if (r.period_year !== null) byId.get(r.id).alokasi.push({ tahun: r.period_year, bulan: r.period_month, jenis: r.contribution_type, jumlahRp: Number(r.allocation_rp || 0), status: r.allocation_status });
  }
  const payments = [...byId.values()];
  return {
    ok: true,
    linked: true,
    namaPembayar: payer.display_name,
    pembayaran: payments,
    totalDiterimaRp: Number((await db.prepare(`SELECT COALESCE(SUM(amount_rp),0) AS total
      FROM bookkeeping_payments WHERE payer_id=? AND status='aktif'`).bind(payer.id).first())?.total || 0),
    riwayatLengkap: !paymentHistoryTruncated
  };
}
__name(ownPayments, "ownPayments");

/* Read-only monthly dues for the signed-in resident. Payments are grouped by
   due month (allocation period), not transaction date or RT cash report cycle. */
async function f4MemberPortalDues(db, memberId, requestedMonth) {
  const period = requestedMonth || f4CurrentIuranMonth().slice(0,7);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return safeError("Bulan tidak valid (YYYY-MM).",400);
  const payers=await db.prepare("SELECT p.id,p.display_name AS nama,h.house_code AS rumah FROM bookkeeping_payers p JOIN households h ON h.id=p.household_id WHERE p.member_id=? AND p.payer_type='warga' AND p.active=1 LIMIT 2").bind(memberId).all();
  if((payers.results||[]).length>1)return safeError("Akun terhubung ke lebih dari satu pembayar. Hubungi pengurus.",409);
  const payer=payers.results?.[0];
  const payerId=payer?.id;
  if(!payerId)return json({ok:true,linked:false,configured:false,period,components:[],readOnly:true});
  const year=Number(period.slice(0,4)),month=Number(period.slice(5,7));
  const obligation=await f4PeriodObligation(db,payerId,year,month);
  if(!obligation)return json({ok:true,linked:true,configured:false,period,components:[],readOnly:true});
  let tariffs;
  try{tariffs=await getIuranTariffs(db)}
  catch{return safeError("Tarif iuran belum tersedia.",503)}
  const due=f4IuranAmounts(obligation,tariffs,period);
  const [posted,recentPayment]=await Promise.all([
    db.prepare("SELECT a.contribution_type AS jenis,COALESCE(SUM(a.amount_rp),0) AS jumlah FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id WHERE a.payer_id=? AND a.period_year=? AND a.period_month=? AND a.status='aktif' AND p.status='aktif' GROUP BY a.contribution_type").bind(payerId,year,month).all(),
    db.prepare(`SELECT p.id,p.paid_on,p.payment_method,COALESCE(SUM(a.amount_rp),0) AS alokasi_rp
       FROM bookkeeping_payment_allocations a
       JOIN bookkeeping_payments p ON p.id=a.payment_id
       WHERE a.payer_id=? AND a.period_year=? AND a.period_month=?
         AND a.status='aktif' AND p.status='aktif' AND a.amount_rp>0
       GROUP BY p.id,p.paid_on,p.payment_method
       ORDER BY p.paid_on DESC,p.id DESC LIMIT 1`).bind(payerId,year,month).first()
  ]);
  const paid=Object.fromEntries((posted.results||[]).map(row=>[row.jenis,Number(row.jumlah)||0]));
  const components=Object.entries(due).map(([jenis,expected])=>{
    const wajibRp=Math.max(0,Number(expected)||0);
    const terbayarRp=Math.max(0,paid[jenis]||0);
    return {jenis,wajibRp,terbayarRp,sisaRp:Math.max(0,wajibRp-terbayarRp)};
  });
  return json({ok:true,linked:true,configured:true,period,components,readOnly:true,
    nama:payer.nama,rumah:payer.rumah,
    pembayaranTerakhir:recentPayment?{
      id:recentPayment.id,tanggal:recentPayment.paid_on,
      metode:recentPayment.payment_method||"",
      alokasiPeriodeRp:Number(recentPayment.alokasi_rp||0)
    }:null,
    totalWajibRp:components.reduce((s,row)=>s+row.wajibRp,0),
    totalTerbayarRp:components.reduce((s,row)=>s+row.terbayarRp,0),
    totalSisaRp:components.reduce((s,row)=>s+row.sisaRp,0)});
}
__name(f4MemberPortalDues,"f4MemberPortalDues");

/* Personal finance: the payer identity is always derived from the authenticated
   session member_id. Never accept payerId from the browser. */
async function f4MemberPortalFinance(db, memberId, kind) {
  if(!["payments","arisan","fines","loans"].includes(kind))return safeError("Jenis data pribadi tidak tersedia.",404);
  // Kolom Keterangan pada master Pembukuan berasal dari profil warga,
  // bukan dari description pada satu pembayaran.
  const payers=await db.prepare("SELECT p.id,COALESCE(pro.keterangan,'') AS keteranganWarga FROM bookkeeping_payers p LEFT JOIN resident_directory_profiles pro ON pro.payer_id=p.id WHERE p.member_id=? AND p.payer_type='warga' AND p.active=1 LIMIT 2").bind(memberId).all();
  if((payers.results||[]).length>1)return safeError("Akun terhubung ke lebih dari satu pembayar. Hubungi pengurus.",409);
  const payerId=payers.results?.[0]?.id;
  if(!payerId)return json({ok:true,rows:[],linked:false,readOnly:true,source:"cloudflare-d1"});
  const keteranganWarga=String(payers.results[0].keteranganWarga||"").trim();
  let records=[];
  if(kind==="payments"){
    const data=await ownPayments(db,memberId);
    if(data.riwayatLengkap===false)return safeError("Riwayat pribadi melebihi batas; jangan menampilkan laporan terpotong.",409);
    // Source of truth: actual D1 allocation rows, not the combined received amount.
    records=(data.pembayaran||[]).flatMap(p=>{
      const alokasi=Array.isArray(p.alokasi)?p.alokasi:[];
      if(!alokasi.length)return [{
        id:p.id,tanggal:p.tanggal,nominalRp:p.jumlahRp,status:p.status,
        jenis:"TANPA_ALOKASI",periode:null,
        keterangan:String(p.keterangan||"").trim()||"Pembayaran historis belum memiliki rincian kategori D1"
      }];
      return alokasi.map((a,index)=>({
        id:p.id+":"+index,paymentId:p.id,tanggal:p.tanggal,
        nominalRp:Number(a.jumlahRp||0),
        status:p.status==="aktif"&&a.status==="aktif"?"aktif":"dibatalkan",
        jenis:a.jenis,periode:a.tahun+"-"+String(a.bulan).padStart(2,"0"),
        keterangan:String(p.keterangan||"").trim()
      }));
    });
  }else if(kind==="arisan"){
    const rows=await db.prepare(`SELECT p.id,p.paid_on AS tanggal,p.status,p.description,a.period_year AS tahun,
       a.period_month AS bulan,a.amount_rp AS nominalRp,a.status AS alokasiStatus
       FROM bookkeeping_payment_allocations a
       JOIN bookkeeping_payments p ON p.id=a.payment_id
       WHERE a.payer_id=? AND a.contribution_type='ARISAN'
       ORDER BY p.paid_on DESC,p.id DESC LIMIT 501`).bind(payerId).all();
    if(rows.results.length>500)return safeError("Riwayat arisan melebihi batas laporan.",409);
    records=rows.results.map(x=>({id:x.id,tanggal:x.tanggal,status:x.status==="aktif"&&x.alokasiStatus==="aktif"?"aktif":"dibatalkan",
      nominalRp:Number(x.nominalRp||0),jenis:"ARISAN",periode:x.tahun+"-"+String(x.bulan).padStart(2,"0"),keterangan:String(x.description||"").trim()}));
  }else if(kind==="fines"){
    const rows=await db.prepare(`SELECT id,event_on,amount_rp,paid_rp,status,note,fine_type
      FROM bookkeeping_fines WHERE payer_id=? ORDER BY event_on DESC,id DESC LIMIT 501`).bind(payerId).all();
    if(rows.results.length>500)return safeError("Riwayat denda melebihi batas laporan.",409);
    records=rows.results.map(x=>{
      // A migration timestamp stored as note is not the Gorol event/payment date.
      const raw=String(x.note||"").trim();
      const note=/^20[0-9]{2}-[0-9]{2}-[0-9]{2}(?:[ T][0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]+)?)?$/.test(raw)?"":raw;
      return {id:x.id,tanggal:x.event_on,status:x.status,nominalRp:Number(x.amount_rp||0),
        dibayarRp:Number(x.paid_rp||0),jenis:x.fine_type||"Denda",keterangan:note};
    });
  }else{
    const rows=await db.prepare(`SELECT l.id,l.loaned_on,l.amount_rp,l.status,l.note,
      COALESCE((SELECT SUM(r.amount_rp) FROM bookkeeping_loan_repayments r
        WHERE r.loan_id=l.id AND r.status='aktif'),0) AS repaidRp
      FROM bookkeeping_loans l WHERE l.payer_id=? ORDER BY l.loaned_on DESC,l.id DESC LIMIT 501`).bind(payerId).all();
    if(rows.results.length>500)return safeError("Riwayat pinjaman melebihi batas laporan.",409);
    records=rows.results.map(x=>({id:x.id,tanggal:x.loaned_on,status:x.status,nominalRp:Number(x.amount_rp||0),
      dibayarRp:Number(x.repaidRp||0),keterangan:x.note||"Pinjaman"}));
  }
  // Terapkan keterangan master pada pos iuran/arisan tanpa mengganti
  // catatan transaksi di kolom keterangan yang tetap tersedia terpisah.
  if(kind==="payments"||kind==="arisan")records=records.map(row=>({...row,keteranganWarga}));
  return json({ok:true,rows:records,linked:true,readOnly:true,source:"cloudflare-d1"});
}
__name(f4MemberPortalFinance,"f4MemberPortalFinance");

// Read-only RT funding projection; never creates a payment or cash journal.
const F4_RT_ADVANCE_KINDS=["IURAN_BULANAN","KEBERSIHAN"];
function f4RtAdvanceParts(amount,due,prior,linked,snapshot){
 const valid=x=>Number.isSafeInteger(x)&&x>=0;
 if(!valid(amount)||!amount)return null;
 const parts=Object.fromEntries(F4_RT_ADVANCE_KINDS.map(k=>[k,snapshot?snapshot[k]:Math.max(0,due[k]-prior[k])]));
 if(F4_RT_ADVANCE_KINDS.some(k=>!valid(parts[k])||!valid(linked[k])||linked[k]>parts[k])||
    F4_RT_ADVANCE_KINDS.reduce((sum,k)=>sum+parts[k],0)!==amount)return null;
 return parts;
}
async function f4RtAdvanceProjection(db,receiptFrom,receiptTo,from,to,monthlyRt){
 const advances=await db.prepare("SELECT a.id,a.payer_id,a.advanced_on,a.description,a.amount_rp,p.display_name,h.house_code,s.setting_value AS snapshot FROM bookkeeping_advances a JOIN bookkeeping_payers p ON p.id=a.payer_id LEFT JOIN households h ON h.id=p.household_id LEFT JOIN app_settings s ON s.setting_key='RT_ADVANCE_PARTS_V1:'||a.id WHERE a.status IN ('aktif','lunas') AND a.description LIKE '[Periode %' AND (?='' OR a.advanced_on<=?) ORDER BY a.advanced_on,a.id").bind(receiptTo,receiptTo).all();
 const replacements=[],excluded=new Set(),seen=new Set(),tariff=await getIuranTariffs(db);
 const inWindow=date=>(!receiptFrom||date>=receiptFrom)&&(!receiptTo||date<=receiptTo);
 for(const a of advances.results||[]){
  const m=String(a.description||"").match(/^\[Periode (20\d\d)-(0[1-9]|1[0-2])\]/);
  if(!m||!validDateOnly(a.advanced_on)){if(inWindow(a.advanced_on))throw Error("Data pendanaan setoran belum lengkap. Periksa riwayat.");continue;}
  const period=m[1]+"-"+m[2],year=Number(m[1]),month=Number(m[2]);
  const paid=await db.prepare("SELECT a.id,a.payment_id,a.contribution_type,a.amount_rp,p.paid_on,EXISTS(SELECT 1 FROM bookkeeping_advance_repayments r WHERE r.advance_id=? AND r.status='aktif' AND r.request_key='iuran_'||p.id) AS linked FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id WHERE a.payer_id=? AND a.period_year=? AND a.period_month=? AND a.contribution_type IN ('IURAN_BULANAN','KEBERSIHAN') AND a.status='aktif' AND p.status='aktif'").bind(a.id,a.payer_id,year,month).all();
  const lines=paid.results||[];
  if(!(inWindow(a.advanced_on)||lines.some(x=>x.linked&&inWindow(x.paid_on))||(monthlyRt&&(!from||period>=from.slice(0,7))&&(!to||period<=to.slice(0,7)))))continue;
  const key=a.payer_id+"|"+period;
  if(seen.has(key))throw Error("Pendanaan setoran bertumpuk untuk satu periode. Periksa riwayat.");
  seen.add(key);
  const totals=filter=>Object.fromEntries(F4_RT_ADVANCE_KINDS.map(k=>[k,lines.filter(x=>x.contribution_type===k&&filter(x)).reduce((n,x)=>n+Number(x.amount_rp),0)]));
  const linked=totals(x=>x.linked),prior=totals(x=>!x.linked&&x.paid_on<=a.advanced_on);
  let snapshot=null;
  if(a.snapshot){try{snapshot=JSON.parse(a.snapshot)}catch{throw Error("Rincian pendanaan setoran tidak valid.");}}
  if(!snapshot&&linked.IURAN_BULANAN+linked.KEBERSIHAN===Number(a.amount_rp))snapshot=linked;
  const obligation=snapshot?null:await f4PeriodObligation(db,a.payer_id,year,month);
  const due=obligation?f4IuranAmounts(obligation,tariff,period+"-01"):{};
  const parts=f4RtAdvanceParts(Number(a.amount_rp),due,prior,linked,snapshot);
  if(!parts)throw Error("Rincian komponen setoran belum dapat dicocokkan. Periksa riwayat.");
  if(lines.some(x=>!x.linked&&x.paid_on>a.advanced_on&&Number(x.amount_rp)>0&&parts[x.contribution_type]>0))
   throw Error("Ada pembayaran tambahan pada komponen yang telah didanai. Periksa riwayat agar setoran tidak ganda.");
  for(const x of lines)if(x.linked)excluded.add(x.id);
  for(const kind of F4_RT_ADVANCE_KINDS)if(parts[kind]>0)replacements.push({id:"rt-funding:"+a.id+":"+kind,payment_id:a.id,payer_id:a.payer_id,display_name:a.display_name,house_code:a.house_code,payment_method:"",period_year:year,period_month:month,contribution_type:kind,line_rp:parts[kind],amount_rp:parts[kind],paid_on:a.advanced_on});
 }
 return {replacements,excluded};
}

async function f4ContributionReport(db, request) {
  const params = new URL(request.url).searchParams, kind = params.get("kind") || "", level = params.get("level") || "month";
  if (!["rt", "arisan"].includes(kind)) return safeError("Jenis laporan tidak tersedia.", 400);
  const from = params.get("from") || "", to = params.get("to") || "";
  if (from && !validDateOnly(from) || to && !validDateOnly(to) || from && to && from > to) return safeError("Periode tidak valid.", 400);
  const where = ["a.status='aktif'", "p.status='aktif'"], bind = [];
  // Siklus laporan RT: tanggal 21 bulan sebelumnya sampai tanggal 20
  // bulan laporan. Bukan bulan kewajiban, dan bukan tahapan kas lorong.
  const monthlyRt = kind === "rt" && level !== "date";
  const rtReportMonth = paidOn => {
    const date = String(paidOn || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
    if (Number(date.slice(8, 10)) <= 20) return date.slice(0, 7);
    const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7));
    return month === 12 ? (year + 1) + "-01" : year + "-" + String(month + 1).padStart(2, "0");
  };
  const rtPeriodStart = date => {
    const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7));
    return (month === 1 ? (year - 1) + "-12" : year + "-" + String(month - 1).padStart(2, "0")) + "-21";
  };
  const receiptFrom = monthlyRt && from ? rtPeriodStart(from) : from;
  const receiptTo = monthlyRt && to ? to.slice(0, 7) + "-20" : to;
  // Arisan dan laporan tanggal spesifik tidak berubah.
  const byReceiptDate = kind === "rt" || level === "date";
  if (from) {
    where.push(byReceiptDate ? "p.paid_on>=?" : "printf('%04d-%02d',a.period_year,a.period_month)>=?");
    bind.push(byReceiptDate ? receiptFrom : from.slice(0, 7));
  }
  if (to) {
    where.push(byReceiptDate ? "p.paid_on<=?" : "printf('%04d-%02d',a.period_year,a.period_month)<=?");
    bind.push(byReceiptDate ? receiptTo : to.slice(0, 7));
  }
  // Bookkeeping uses one active allocation per contribution category.
  // The legacy bookkeeping_allocation_details rows duplicate historical amounts
  // and are absent for newer Worker payments; joining them causes missing November
  // RT/Arisan results and can double-count older months.
  const found = await db.prepare(`SELECT a.id,p.id AS payment_id,bp.id AS payer_id,bp.display_name,
  h.house_code,p.payment_method,p.paid_on,a.period_year,a.period_month,a.contribution_type,a.amount_rp AS line_rp
  FROM bookkeeping_payment_allocations a
  JOIN bookkeeping_payments p ON p.id=a.payment_id
  JOIN bookkeeping_payers bp ON bp.id=p.payer_id
  LEFT JOIN households h ON h.id=COALESCE(bp.household_id,p.household_id)
  WHERE ${where.join(" AND ")}
  ORDER BY h.house_code,bp.display_name,a.period_year,a.period_month,a.id`).bind(...bind).all();
  let rtFunding=null;
  if(kind==="rt"){
    try{rtFunding=await f4RtAdvanceProjection(db,receiptFrom,receiptTo,from,to,monthlyRt);}
    catch(error){return safeError(error.message||"Rincian setoran belum dapat diverifikasi.",409);}
  }
  const receiptRows=(found.results||[]).filter(x=>!rtFunding?.excluded.has(x.id));
  if(rtFunding)receiptRows.push(...rtFunding.replacements.filter(x=>(!receiptFrom||x.paid_on>=receiptFrom)&&(!receiptTo||x.paid_on<=receiptTo)));
  const byPayer = /* @__PURE__ */ new Map();
  for (const x of receiptRows) {
    const payer = x.payer_id;
    if (!byPayer.has(payer)) {
      const split = String(x.house_code || "").split("/");
      byPayer.set(payer, {
        idWarga: payer,
        nama: x.display_name || "",
        blok: split[0] || "",
        noRumah: split.slice(1).join("/") || "",
        nominalBulanan: 0,
        nominalKebersihan: 0,
        nominalBayar: 0,
        rincianBulanan: [],
        rincianKebersihan: [],
        metode: x.payment_method || "",
        keterangan: ""
      });
    }
    const entry = byPayer.get(payer), amount = Number(x.line_rp || 0);
    const category = String(x.contribution_type || "").trim().toUpperCase();
    const period = String(x.period_year).padStart(4, "0") + "-" + String(x.period_month).padStart(2, "0");
    if (category === "IURAN_BULANAN") {
      entry.nominalBulanan += amount;
      if (amount > 0) entry.rincianBulanan.push({ periode: period, nominalRp: amount });
    }
    if (category === "KEBERSIHAN") {
      // Semua penerimaan kebersihan dilaporkan; tujuan penyerahan dibedakan menurut periode kewajiban.
      entry.nominalKebersihan += amount;
      if (amount > 0) entry.rincianKebersihan.push({ periode: period, nominalRp: amount });
    }
    if (category === "ARISAN") entry.nominalBayar += amount;
  }
  const year = Number((from || to || "").slice(0, 4)) || (/* @__PURE__ */ new Date()).getUTCFullYear();
  const month = Number((from || to || "").slice(5, 7)) || (/* @__PURE__ */ new Date()).getUTCMonth() + 1;
  const monthNames = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const entries = [...byPayer.values()];
  if (kind === "rt") {
    // Date-filter reports are receipts for a date window, not statements of
    // monthly obligations. Only month/year range reports check unpaid dues.
    const reportMonths = [];
    const firstKey = from.slice(0, 7), lastKey = to.slice(0, 7);
    const keyValid = value => /^20\d\d-(0[1-9]|1[0-2])$/.test(value);
    if (level !== "date" && from && to && keyValid(firstKey) && keyValid(lastKey) && firstKey <= lastKey) {
      let y = Number(firstKey.slice(0, 4)), m = Number(firstKey.slice(5, 7));
      const ey = Number(lastKey.slice(0, 4)), em = Number(lastKey.slice(5, 7));
      while (y < ey || y === ey && m <= em) {
        reportMonths.push(String(y) + "-" + String(m).padStart(2, "0"));
        if (++m > 12) { m = 1; y++; }
        if (reportMonths.length > 1200) return safeError("Rentang laporan terlalu panjang.", 400);
      }
    }
    // Laporan boleh memuat pembayaran di muka, tetapi belum jatuh tempo
    // tidak boleh ditulis sebagai tunggakan. WIB tidak memakai DST.
    const asOfMonth = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 7);
    const dueMonths = reportMonths.filter(period => period <= asOfMonth);
    const tariff = await getIuranTariffs(db);
    const versionMap = new Map();
    if (reportMonths.length) {
      const statement = "SELECT o.payer_id,o.effective_from,o.qty_iuran_bulanan,o.qty_kebersihan," +
        "p.display_name,h.house_code FROM bookkeeping_payer_obligation_periods o " +
        "JOIN bookkeeping_payers p ON p.id=o.payer_id " +
        "LEFT JOIN households h ON h.id=p.household_id " +
        "WHERE p.active=1 AND p.payer_type='warga' AND o.effective_from<=? " +
        "ORDER BY o.payer_id,o.effective_from";
      const activeVersions = await db.prepare(statement).bind(reportMonths.at(-1) + "-01").all();
      for (const item of activeVersions.results || []) {
        const id = String(item.payer_id);
        if (!versionMap.has(id)) versionMap.set(id, []);
        versionMap.get(id).push(item);
      }
    }
    // Status kewajiban MUST look at every active allocation for each due month,
    // regardless of when cash was received. Otherwise a December prepayment
    // (received in November) would incorrectly become "Belum bayar" in December.
    const allocationsByPayer = new Map();
    if (dueMonths.length) {
      const paid = await db.prepare(
        "SELECT a.id,p.payer_id,a.period_year,a.period_month,a.contribution_type," +
        "a.amount_rp,p.paid_on FROM bookkeeping_payment_allocations a " +
        "JOIN bookkeeping_payments p ON p.id=a.payment_id " +
        "WHERE a.status='aktif' AND p.status='aktif' " +
        "AND printf('%04d-%02d',a.period_year,a.period_month)>=? " +
        "AND printf('%04d-%02d',a.period_year,a.period_month)<=?" +
        (monthlyRt && receiptTo ? " AND p.paid_on<=?" : "")
      ).bind(...(monthlyRt && receiptTo ?
        [dueMonths[0], dueMonths.at(-1), receiptTo] :
        [dueMonths[0], dueMonths.at(-1)])).all();
      const covered=(paid.results||[]).filter(a=>!rtFunding.excluded.has(a.id));
      covered.push(...rtFunding.replacements.filter(a=>{const key=f4IuranMonth(a.period_year,a.period_month).slice(0,7);return key>=dueMonths[0]&&key<=dueMonths.at(-1)&&(!monthlyRt||!receiptTo||a.paid_on<=receiptTo)}));
      for (const a of covered) {
        const id = String(a.payer_id),category = String(a.contribution_type || "").toUpperCase();
        if (category !== "IURAN_BULANAN" && category !== "KEBERSIHAN") continue;
        const monthKey = String(a.period_year).padStart(4, "0") + "-" + String(a.period_month).padStart(2, "0");
        const amount = Number(a.amount_rp || 0);
        if (!Number.isSafeInteger(amount) || amount <= 0) continue;
        if (!allocationsByPayer.has(id)) allocationsByPayer.set(id, new Map());
        const byPeriod = allocationsByPayer.get(id), key = category + "|" + monthKey;
        const existing = byPeriod.get(key) || { dibayarRp: 0, tanggalBayar: [], penerimaanPerSiklus: new Map() };
        existing.dibayarRp += amount;
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(a.paid_on || ""))) {
          existing.tanggalBayar.push(a.paid_on);
          const receiptMonth=rtReportMonth(a.paid_on);
          if(receiptMonth)existing.penerimaanPerSiklus.set(receiptMonth,(existing.penerimaanPerSiklus.get(receiptMonth)||0)+amount);
        }
        byPeriod.set(key, existing);
      }
    }
    const rateBulanan = Number(tariff.TARIF_BULANAN || 0);
    for (const [id, versions] of versionMap) {
      const wajibBulanan = [], wajibKebersihan = [];
      for (const period of dueMonths) {
        let active = null;
        for (const v of versions) {
          if (String(v.effective_from) <= period + "-01") active = v;
          else break;
        }
        if (!active) continue;
        const bulanan = Number(active.qty_iuran_bulanan || 0) * rateBulanan;
        const kebersihan = Number(active.qty_kebersihan || 0) * f4CleaningRate(period);
        if (Number.isSafeInteger(bulanan) && bulanan > 0)
          wajibBulanan.push({ periode: period, wajibRp: bulanan });
        if (Number.isSafeInteger(kebersihan) && kebersihan > 0)
          wajibKebersihan.push({ periode: period, wajibRp: kebersihan });
      }
      let entry = byPayer.get(id);
      if (!entry && !wajibBulanan.length && !wajibKebersihan.length) continue;
      if (!entry) {
        const latest = versions.at(-1), house = String(latest.house_code || "").split("/");
        entry = { idWarga: id, nama: latest.display_name || "",
          blok: house[0] || "", noRumah: house.slice(1).join("/") || "",
          nominalBulanan: 0, nominalKebersihan: 0, nominalBayar: 0,
          rincianBulanan: [], rincianKebersihan: [], metode: "", keterangan: "" };
        byPayer.set(id, entry);
      }
      const paidPeriods = allocationsByPayer.get(id) || new Map();
      const statusFor = (kind, obligation) => {
        const data = paidPeriods.get(kind + "|" + obligation.periode);
        return { ...obligation, dibayarRp: Number(data?.dibayarRp || 0) };
      };
      entry.wajibBulananPeriode = wajibBulanan.map(v => statusFor("IURAN_BULANAN", v));
      entry.wajibKebersihanPeriode = wajibKebersihan.map(v => statusFor("KEBERSIHAN", v));
      // Informational only, never added to the cash totals or receipt detail:
      // a settled obligation paid in an earlier receipt month is marked clearly.
      const advanceLabels = new Set(), priorReceipts = [];
      for (const kind of ["IURAN_BULANAN", "KEBERSIHAN"]) {
        const due = kind === "IURAN_BULANAN" ? wajibBulanan : wajibKebersihan;
        for (const item of due) {
          const paid = paidPeriods.get(kind + "|" + item.periode);
          if (!paid) continue;
          // Label bulan sebelumnya hanya jika uangnya memang telah masuk
          // siklus laporan RT yang lebih awal; tanggal 21-akhir bulan
          // dihitung pada siklus laporan berikutnya.
          const prior=[...(paid.penerimaanPerSiklus||new Map())].filter(([cycle])=>cycle<firstKey&&cycle<item.periode);
          const priorTotal=prior.reduce((sum,[,amount])=>sum+amount,0);
          if(priorTotal<=0)continue;
          priorReceipts.push({jenis:kind,periode:item.periode,penerimaan:prior.map(([dibayarPada,nominalRp])=>({dibayarPada,nominalRp})),terbayarSebelumnyaRp:priorTotal,wajibRp:item.wajibRp,sisaRp:Math.max(0,item.wajibRp-Number(paid.dibayarRp||0))});
          if(priorTotal>=item.wajibRp)for(const [reportedMonth] of prior)advanceLabels.add(kind+"|"+item.periode+"|"+reportedMonth);
        }
      }
      entry.pembayaranSebelumnya=priorReceipts;
      entry.pelunasanDiMuka = [...advanceLabels].map(key => {
        const [jenis, periode, dibayarPada] = key.split("|");
        return { jenis, periode, dibayarPada };
      });
    }
    const rows2 = [...byPayer.values()].filter(row =>
      row.nominalBulanan > 0 || row.nominalKebersihan > 0 ||
      (row.wajibBulananPeriode || []).length > 0 || (row.wajibKebersihanPeriode || []).length > 0);
    const profiles = await db.prepare("SELECT payer_id,keterangan FROM resident_directory_profiles").all();
    const remarks = new Map((profiles.results || []).map(p=>[String(p.payer_id),String(p.keterangan??"")]));
    for(const row of rows2){
      row.keteranganMaster=remarks.get(String(row.idWarga))??"";
      row.keterangan=row.keteranganMaster;
      row.nominalKebersihanRt=row.rincianKebersihan.filter(x=>x.periode<"2026-12").reduce((sum,x)=>sum+x.nominalRp,0);
      row.nominalKebersihanVendor=row.rincianKebersihan.filter(x=>x.periode>="2026-12").reduce((sum,x)=>sum+x.nominalRp,0);
    }
    const totalBulanan = rows2.reduce((sum, row) => sum + row.nominalBulanan, 0);
    const totalKebersihan = rows2.reduce((sum, row) => sum + row.nominalKebersihan, 0);
    // Unit setoran is separate from distinct payer count.
    const countUnits = (amount, rate) => rate > 0 ? amount / rate : null;
    let labelPeriode = "";
    if (reportMonths.length) {
      const first = reportMonths[0], last = reportMonths.at(-1);
      const sy = Number(first.slice(0, 4)), sm = Number(first.slice(5, 7));
      const ey = Number(last.slice(0, 4)), em = Number(last.slice(5, 7));
      labelPeriode = first === last ? monthNames[sm] + " " + sy :
        sy === ey ? monthNames[sm] + "–" + monthNames[em] + " " + sy :
        monthNames[sm] + " " + sy + " – " + monthNames[em] + " " + ey;
    } else labelPeriode = from && to ? from + " s.d. " + to : monthNames[month] + " " + year;
    return json({ ok: true, data: {
      namaBulan: monthNames[month], tahun: year, labelPeriode,
      cekKewajibanPeriode: reportMonths.length > 0,
      ringkasan: {
        totalBulanan, totalKebersihan, totalSetoran: totalBulanan + totalKebersihan,
        totalKebersihanRt:rows2.reduce((sum,row)=>sum+row.nominalKebersihanRt,0),
        totalKebersihanVendor:rows2.reduce((sum,row)=>sum+row.nominalKebersihanVendor,0),
        kebersihanLengkap:true,
        jumlahSetoranBulanan: countUnits(totalBulanan, rateBulanan),
        jumlahSetoranKebersihan: rows2.reduce((sum,row)=>sum+row.rincianKebersihan.reduce((n,x)=>n+x.nominalRp/f4CleaningRate(x.periode),0),0),
        talanganCount: 0
      },
      rows: rows2,
      catatan: "Setoran RT dihitung satu kali per siklus tanggal 21 bulan sebelumnya sampai tanggal 20 bulan laporan. Bulan kewajiban tidak menentukan bulan setoran."
    } });
  }
  const tariff = await db.prepare("SELECT amount_rp FROM bookkeeping_contribution_tariffs WHERE contribution_type='ARISAN'").first();
  const value = Number(tariff?.amount_rp || 0);
  const targetMonth=f4IuranMonth(year,month);
  const obligations = await db.prepare(`SELECT o.payer_id,o.qty_arisan FROM bookkeeping_payer_obligation_periods o
    WHERE o.effective_from=(SELECT MAX(v.effective_from) FROM bookkeeping_payer_obligation_periods v
      WHERE v.payer_id=o.payer_id AND v.effective_from<=?)`).bind(targetMonth).all();
  const qty = new Map((obligations.results || []).map(x=>[x.payer_id,Number(x.qty_arisan||0)]));
  const rows = entries.filter((x) => x.nominalBayar > 0).map((x) => {
    const periodQty=qty.has(x.idWarga)?qty.get(x.idWarga):0;
    const expected=value*periodQty;
    return {...x,qtyArisan:periodQty,nominalWajib:expected,status:expected>0&&x.nominalBayar>=expected?"LUNAS":"PERIKSA"};
  });
  return json({ ok: true, data: {
    namaBulan: monthNames[month],
    tahun: year,
    rows,
    ringkasan: { totalBayar: rows.reduce((a, x) => a + x.nominalBayar, 0) },
    catatan: "Arisan dari alokasi D1; status belum bayar dilengkapi master warga di frontend."
  } });
}
__name(f4ContributionReport, "f4ContributionReport");
async function f4CorrectPaymentDate(env, request, who) {
  let input;
  try {
    input = await requestJson(request);
  } catch {
    return safeError("Data koreksi tidak valid.", 400);
  }
  const paymentId = String(input.idPembayaran || "").trim();
  const newDate = String(input.tanggalBaru || "").trim();
  const reason = String(input.alasan || "Koreksi tanggal transaksi hasil migrasi").trim();
  if (!paymentId || paymentId.length > 128 || !validDateOnly(newDate) || reason.length < 10 || reason.length > 500)
    return safeError("ID, tanggal, atau alasan koreksi tidak valid.", 400);
  // Endpoint ini khusus koreksi tanggal riwayat migrasi terkunci.
  // Pembayaran D1 baru mengikuti aturan edit/cancel dan proteksi batch sendiri.
  if (/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(paymentId))
    return safeError("Hanya tanggal pembayaran hasil migrasi terkunci yang bisa dikoreksi di sini.", 409);
  const old = await env.DB.prepare("SELECT id,paid_on,status,amount_rp,payer_id FROM bookkeeping_payments WHERE id=?").bind(paymentId).first();
  if (!old) return safeError("Pembayaran tidak ditemukan.", 404);
  if (String(old.status).toLowerCase() !== "aktif") return safeError("Hanya pembayaran aktif dapat dikoreksi.", 409);
  if (old.paid_on === newDate) return json({ ok: true, unchanged: true, tanggal: newDate });
  const years = [.../* @__PURE__ */ new Set([Number(String(old.paid_on).slice(0, 4)), Number(newDate.slice(0, 4))])];
  for (const year of years) {
    const closed = await env.DB.prepare("SELECT id FROM bookkeeping_year_archives WHERE fiscal_year=? AND status IN ('ditutup','terkunci','final') LIMIT 1").bind(year).first();
    if (closed) return safeError("Koreksi ditolak: tahun pembukuan sudah ditutup.", 409);
  }
  const linked = await env.DB.prepare("SELECT id,occurred_on,status FROM bookkeeping_cash_transactions WHERE source_payment_id=?").bind(paymentId).all();
  const cashRows = linked.results || [];
  if (cashRows.some((x) => String(x.status).toLowerCase() !== "aktif")) return safeError("Jurnal Kas terkait tidak aktif; perlu pemeriksaan manual.", 409);
  const actor = who?.id || null;
  try {
    const statements = [
      env.DB.prepare("UPDATE bookkeeping_payments SET paid_on=? WHERE id=? AND paid_on=?").bind(newDate, paymentId, old.paid_on),
      ...cashRows.map((x) => env.DB.prepare("UPDATE bookkeeping_cash_transactions SET occurred_on=? WHERE id=? AND occurred_on=?").bind(newDate, x.id, x.occurred_on)),
      env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json) VALUES(?,?,?,?,?,?,?,?,?)").bind(
        crypto.randomUUID(),
        actor,
        "pembukuan",
        "correct_migrated_payment_date",
        "bookkeeping_payments",
        paymentId,
        reason,
        JSON.stringify({ paid_on: old.paid_on, linked_cash: cashRows.map((x) => ({ id: x.id, occurred_on: x.occurred_on })) }),
        JSON.stringify({ paid_on: newDate, linked_cash_count: cashRows.length })
      )
    ];
    await env.DB.batch(statements);
    return json({ ok: true, message: "Tanggal pembayaran dan jurnal terkait berhasil dikoreksi. Audit tersimpan.", tanggalBaru: newDate });
  } catch {
    return safeError("Koreksi gagal; tidak ada nominal yang boleh berubah.", 409);
  }
}
__name(f4CorrectPaymentDate, "f4CorrectPaymentDate");
async function f4QuickIuranSummary(db, request) {
  const q = new URL(request.url).searchParams, from = q.get("from") || "", to = q.get("to") || "", level = q.get("level") || "month";
  if (from && !validDateOnly(from) || to && !validDateOnly(to) || from && to && from > to) return safeError("Rentang tanggal tidak valid.", 400);
  const conditions = ["p.status='aktif'", "a.status='aktif'"], bind = [];
  if (from) {
    conditions.push(level === "date" ? "p.paid_on>=?" : "printf('%04d-%02d',a.period_year,a.period_month)>=?");
    bind.push(level === "date" ? from : from.slice(0, 7));
  }
  if (to) {
    conditions.push(level === "date" ? "p.paid_on<=?" : "printf('%04d-%02d',a.period_year,a.period_month)<=?");
    bind.push(level === "date" ? to : to.slice(0, 7));
  }
  // Pembagian iuran berasal dari alokasi pembayaran yang sah di D1.
  // Pemeriksaan audit: kategori RT, Kas Lorong, dan Arisan tidak boleh berasal dari posting batch saja.
  // bookkeeping_allocation_details adalah tahap pembukuan batch SETOR RT; transaksi
  // baru belum tentu memiliki detail tersebut. Jangan menghitung pembagian dari
  // tabel posting karena seluruh iuran baru akan tampak sebagai "Selisih".
  // Allocation totals are independent of the receipt-wallet settlement.
  const found = await db.prepare(`SELECT a.id,a.payment_id,p.payer_id,bp.household_id,a.amount_rp,p.payment_method,
    a.contribution_type
    FROM bookkeeping_payment_allocations a
    JOIN bookkeeping_payments p ON p.id=a.payment_id
    JOIN bookkeeping_payers bp ON bp.id=p.payer_id
    WHERE ${conditions.join(" AND ")} ORDER BY a.period_year,a.period_month,a.id`).bind(...bind).all();
  const allocations = /* @__PURE__ */ new Map();
  const payerHouse = new Map();
  // Read full receipts, including additional payments without Kas Lorong or
  // without any active allocation. Use the same receipt-date period as the recap.
  // An active Kas Lorong batch closes the wallet collection up to its cutoff.
  const bookedReceipts=[];
  if(level==="date"){
    const cols=await db.prepare("PRAGMA table_info(bookkeeping_payments)").all();
    const hasCreatedAt=(cols.results||[]).some(c=>c.name==="created_at");
    const sameDayFallback="p.rowid <= COALESCE((SELECT MAX(bp2.rowid) FROM bookkeeping_kas_batch_items bi2 JOIN bookkeeping_payment_allocations a2 ON a2.id=bi2.source_id JOIN bookkeeping_payments bp2 ON bp2.id=a2.payment_id WHERE bi2.batch_id=kb.id AND bi2.category='kas_lorong' AND bi2.status='aktif'),0)";
    const sameDayBefore=hasCreatedAt
      ? `CASE WHEN julianday(p.created_at) IS NOT NULL THEN julianday(p.created_at)<=julianday(kb.created_at) ELSE (${sameDayFallback}) END`
      : sameDayFallback;
    const receiptWhere=["p.status='aktif'"],receiptBind=[];
    if(from){receiptWhere.push("p.paid_on>=?");receiptBind.push(from)}
    if(to){receiptWhere.push("p.paid_on<=?");receiptBind.push(to)}
    const settled=await db.prepare(`SELECT p.id,p.amount_rp,p.payment_method
      FROM bookkeeping_payments p
      WHERE ${receiptWhere.join(" AND ")}
      AND EXISTS (
        SELECT 1 FROM bookkeeping_kas_batches kb
        WHERE kb.status='aktif' AND kb.category='kas_lorong'
          AND kb.booked_on<=date('now','+7 hours')
          AND (p.paid_on<kb.booked_on OR (p.paid_on=kb.booked_on AND ((${sameDayBefore})
            OR EXISTS (SELECT 1 FROM bookkeeping_kas_batch_items bi
              JOIN bookkeeping_payment_allocations source ON source.id=bi.source_id
              WHERE bi.batch_id=kb.id AND bi.category='kas_lorong' AND bi.status='aktif'
                AND source.payment_id=p.id AND source.status='aktif' AND source.contribution_type='KAS_LORONG'
                AND bi.amount_rp=source.amount_rp))))
      ) ORDER BY p.paid_on,p.rowid`).bind(...receiptBind).all();
    for(const row of settled.results||[])bookedReceipts.push({id:String(row.id),amount:Number(row.amount_rp),method:String(row.payment_method||'')});
  }
  for (const x of found.results || []) {
    const kind = String(x.contribution_type || "").trim().toUpperCase();
    payerHouse.set(String(x.payer_id), String(x.household_id || ""));
    allocations.set(x.id, {
      payer: x.payer_id, amount: Number(x.amount_rp || 0),
      method: String(x.payment_method || "").toLowerCase(),
      detail: {
        bulanan: kind === "IURAN_BULANAN" ? Number(x.amount_rp || 0) : 0,
        kebersihan: kind === "KEBERSIHAN" ? Number(x.amount_rp || 0) : 0,
        kas_lorong: kind === "KAS_LORONG" ? Number(x.amount_rp || 0) : 0,
        arisan: kind === "ARISAN" ? Number(x.amount_rp || 0) : 0
      }
    });
  }
  const t = { totalMasuk: 0, setoranRT: 0, kasLorong: 0, arisan: 0, cash: 0, qris: 0, mandiri: 0, selisih: 0 };
  const grouped = { total: /* @__PURE__ */ new Set(), rt: /* @__PURE__ */ new Set(), kas: /* @__PURE__ */ new Set(), arisan: /* @__PURE__ */ new Set() };
  for (const p of allocations.values()) {
    t.totalMasuk += p.amount;
    if (p.amount > 0) grouped.total.add(p.payer);
    const rt = (p.detail.bulanan || 0) + (p.detail.kebersihan || 0), kas = p.detail.kas_lorong || 0, arisan = p.detail.arisan || 0;
    t.setoranRT += rt;
    t.kasLorong += kas;
    t.arisan += arisan;
    if (rt) grouped.rt.add(p.payer);
    if (kas) grouped.kas.add(p.payer);
    if (arisan) grouped.arisan.add(p.payer);
    if (p.method.includes("cash") || p.method.includes("tunai")) t.cash += p.amount;
    else if (p.method.includes("qris") || p.method === "qr") t.qris += p.amount;
    else if (p.method.includes("mandiri")) t.mandiri += p.amount;
  }
  t.selisih = t.totalMasuk - t.setoranRT - t.kasLorong - t.arisan;
  const summaryMonth=/^\d{4}-\d{2}/.test(to||from||"")?(to||from).slice(0,7)+"-01":f4CurrentIuranMonth();
  const obligationRows=await db.prepare(`SELECT o.payer_id,p.household_id,o.qty_iuran_bulanan,o.qty_kebersihan,o.qty_kas_lorong,o.qty_arisan
    FROM bookkeeping_payer_obligation_periods o JOIN bookkeeping_payers p ON p.id=o.payer_id
    WHERE p.active=1 AND p.payer_type='warga'
      AND o.effective_from=(SELECT MAX(v.effective_from) FROM bookkeeping_payer_obligation_periods v
    WHERE v.payer_id=o.payer_id AND v.effective_from<=?)`).bind(summaryMonth).all();
  const required = { total: /* @__PURE__ */ new Set(), rt: /* @__PURE__ */ new Set(), kas: /* @__PURE__ */ new Set(), arisan: /* @__PURE__ */ new Set() };
  for (const o of obligationRows.results || []) {
    payerHouse.set(String(o.payer_id), String(o.household_id || ""));
    const rt = Number(o.qty_iuran_bulanan || 0) + Number(o.qty_kebersihan || 0), kas = Number(o.qty_kas_lorong || 0), arisan = Number(o.qty_arisan || 0);
    if (rt + kas + arisan > 0) required.total.add(o.payer_id);
    if (rt) required.rt.add(o.payer_id);
    if (kas) required.kas.add(o.payer_id);
    if (arisan) required.arisan.add(o.payer_id);
  }
  // Riwayat menghitung orang sesuai kewajiban. Data Oktober pernah memiliki
  // dua ID pembayar AKTIF pada satu rumah: ID yang membayar Oktober tidak
  // lagi memiliki kewajiban, sedangkan ID pengganti punya kewajiban Oktober
  // tetapi baru menerima alokasi November. Jangan mengubah transaksi lama.
  // Kreditkan pembayaran HISTORIS hanya untuk hitungan bila tepat satu
  // pasangan pembayar tanpa-kewajiban dan wajib-belum-bayar di rumah sama.
  // Tidak berlaku lintas rumah, tidak berlaku untuk dua pembayar yang sama-sama
  // berkewajiban, dan tidak menghitung satu pembayaran untuk dua orang.
  const sameMonth = !!from && !!to && from.slice(0, 7) === to.slice(0, 7);
  const counts = Object.fromEntries(Object.entries(grouped).map(([kind, paidIds]) => {
    const directPaid = new Set([...required[kind]].filter((id) => paidIds.has(id)));
    if (sameMonth) {
      const dueByHouse = new Map(), extraByHouse = new Map();
      for (const id of required[kind]) {
        if (directPaid.has(id)) continue;
        const house = payerHouse.get(String(id));
        if (!house) continue;
        if (!dueByHouse.has(house)) dueByHouse.set(house, []);
        dueByHouse.get(house).push(id);
      }
      for (const id of paidIds) {
        if (required.total.has(id)) continue;
        const house = payerHouse.get(String(id));
        if (!house) continue;
        if (!extraByHouse.has(house)) extraByHouse.set(house, []);
        extraByHouse.get(house).push(id);
      }
      for (const [house, due] of dueByHouse) {
        const extra = extraByHouse.get(house) || [];
        if (due.length === 1 && extra.length === 1) directPaid.add(due[0]);
      }
    }
    return [kind, {lunas: directPaid.size, sebagian: 0,
      belum: required[kind].size - directPaid.size}];
  }));
  return json({ ok: true, data: { totals: t, bookedReceiptPayments: bookedReceipts, counts, labelPeriode: from && to ? `${from.slice(0, 7)} s.d. ${to.slice(0, 7)}` : "Semua periode", source: "cloudflare-d1-periode-alokasi" } });
}
__name(f4QuickIuranSummary, "f4QuickIuranSummary");
async function f4CashReport(db, request) {
  const q = new URL(request.url).searchParams, from = q.get("from") || "", to = q.get("to") || "";
  if (from && !validDateOnly(from) || to && !validDateOnly(to) || from && to && from > to) return safeError("Rentang tanggal tidak valid.", 400);
  const clauses = ["status='aktif'"], args = [];
  if (from) {
    clauses.push("occurred_on>=?");
    args.push(from);
  }
  if (to) {
    clauses.push("occurred_on<=?");
    args.push(to);
  }
  const found = await db.prepare(`SELECT c.id,c.occurred_on,c.transaction_type,c.category,c.debit_rp,c.credit_rp,c.note,c.payment_method,
    COALESCE(p.display_name,'') AS payer_name
  FROM bookkeeping_cash_transactions_recognized c LEFT JOIN bookkeeping_payers p ON p.id=c.payer_id
  WHERE ${clauses.join(" AND ")} ORDER BY c.occurred_on,c.id`).bind(...args).all();
  const before = from ? await db.prepare("SELECT COALESCE(SUM(debit_rp-credit_rp),0) AS amount FROM bookkeeping_cash_transactions_recognized WHERE status='aktif' AND occurred_on<?").bind(from).first() : { amount: 0 };
  const labels=await f4CashDisplayLabels(db,found.results||[]);
  const rows = (found.results || []).map((x) => ({
    idTransaksi: x.id,
    tanggal: x.occurred_on,
    jenis: x.transaction_type,
    kategori: x.category || "",
    keterangan: f4CashDisplayNote(x,labels),
    namaWarga: x.payer_name || "",
    debit: Number(x.debit_rp || 0),
    kredit: Number(x.credit_rp || 0),
    sumber: "D1"
  }));
  const debit = rows.reduce((n, x) => n + x.debit, 0), kredit = rows.reduce((n, x) => n + x.kredit, 0), saldoAwal = Number(before?.amount || 0);
  return json({ ok: true, data: {
    labelPeriode: from && to ? `${from} s.d. ${to}` : "Seluruh periode",
    ringkasan: { saldoAwal, debit, kredit, saldoPeriode: debit - kredit, saldoAkhir: saldoAwal + debit - kredit },
    rows,
    catatan: "Kas tercatat pada Cloudflare D1; bukan pengesahan Tutup Buku."
  } });
}
__name(f4CashReport, "f4CashReport");

// Read-only year-end summary for the original Pembukuan report tab.
// Aggregates the cash journal once; RT/arisan amounts are memo details, NOT extra cash inflows.
async function f4YearlyReadOnlyReport(db, request) {
  const raw = new URL(request.url).searchParams.get('year') || '';
  if (!/^\d{4}$/.test(raw) || Number(raw)<2020 || Number(raw)>2100)
    return safeError('Tahun laporan tidak valid.',400);
  const year=Number(raw), begin=raw+'-01-01', end=raw+'-12-31';
  const names=['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const [opening,journal,allocation,loans,advances,unpostedPayments,archived] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(debit_rp-credit_rp),0) AS amount FROM bookkeeping_cash_transactions_recognized WHERE status='aktif' AND occurred_on<?`).bind(begin).first(),
    db.prepare(`SELECT substr(occurred_on,6,2) AS mon,
       COALESCE(SUM(debit_rp),0) AS debit,
       COALESCE(SUM(credit_rp),0) AS credit,
       -- KAS0011: uang saldo awal serah-terima pengurus, BUKAN pemasukan operasional.
       -- Tetap simpan jurnal aslinya; klasifikasi baca-saja dalam laporan tahunan.
       COALESCE(SUM(CASE WHEN id='cash:KAS0011'
         AND occurred_on='2026-08-31' AND category='Saldo Awal'
         AND note='Saldo Awal Serah Terima'
         AND debit_rp=794000 AND credit_rp=0
         THEN debit_rp ELSE 0 END),0) AS handover_opening,
       COALESCE(SUM(CASE WHEN lower(category) LIKE '%denda%' THEN debit_rp ELSE 0 END),0) AS denda
       FROM bookkeeping_cash_transactions_recognized
       WHERE status='aktif' AND occurred_on>=? AND occurred_on<=?
       GROUP BY substr(occurred_on,6,2)`).bind(begin,end).all(),
    db.prepare(`SELECT substr(p.paid_on,6,2) AS mon,
       COALESCE(SUM(CASE WHEN a.contribution_type IN ('IURAN_BULANAN','KEBERSIHAN') THEN a.amount_rp ELSE 0 END),0) AS rt,
       COALESCE(SUM(CASE WHEN a.contribution_type='ARISAN' THEN a.amount_rp ELSE 0 END),0) AS arisan
       FROM bookkeeping_payment_allocations a
       JOIN bookkeeping_payments p ON p.id=a.payment_id
       WHERE p.status='aktif' AND a.status='aktif' AND p.paid_on>=? AND p.paid_on<=?
       GROUP BY substr(p.paid_on,6,2)`).bind(begin,end).all(),
    db.prepare(`SELECT COALESCE(SUM(max(0,l.amount_rp-COALESCE((SELECT SUM(r.amount_rp) FROM bookkeeping_loan_repayments r
       WHERE r.loan_id=l.id AND r.status='aktif' AND r.repaid_on<=?),0))),0) AS due
       FROM bookkeeping_loans l WHERE l.status!='dibatalkan' AND l.loaned_on<=?`).bind(end,end).first(),
    db.prepare(`SELECT COALESCE(SUM(max(0,a.amount_rp-COALESCE((SELECT SUM(r.amount_rp) FROM bookkeeping_advance_repayments r
       WHERE r.advance_id=a.id AND r.status='aktif' AND r.repaid_on<=?),a.reimbursed_rp,0))),0) AS due
       FROM bookkeeping_advances a WHERE a.status!='dibatalkan' AND a.advanced_on<=?`).bind(end,end).first(),
    db.prepare(`SELECT COUNT(*) AS jumlah,COALESCE(SUM(p.amount_rp),0) AS nominal_rp
       FROM bookkeeping_payments p
       WHERE p.status='aktif' AND p.paid_on>=? AND p.paid_on<=?
       AND NOT EXISTS (SELECT 1 FROM bookkeeping_cash_transactions c
          WHERE c.source_payment_id=p.id AND c.status='aktif')`).bind(begin,end).first(),
    db.prepare(`SELECT id,status,created_at FROM bookkeeping_year_archives WHERE fiscal_year=? LIMIT 1`).bind(year).first()
  ]);
  const cashByMonth=new Map((journal.results||[]).map(row=>[String(row.mon),row]));
  const allocByMonth=new Map((allocation.results||[]).map(row=>[String(row.mon),row]));
  const asNumber=v=>Number(v||0);
  const bulanan=Array.from({length:12},(_,index)=>{
    const m=String(index+1).padStart(2,'0'),c=cashByMonth.get(m)||{},a=allocByMonth.get(m)||{};
    const pemasukan=asNumber(c.debit)-asNumber(c.handover_opening),pengeluaran=asNumber(c.credit);
    return {bulan:index+1,namaBulan:names[index+1],pemasukan,pengeluaran,saldoPeriode:pemasukan-pengeluaran,
      setoranRT:asNumber(a.rt),arisan:asNumber(a.arisan),dendaMasuk:asNumber(c.denda)};
  });
  const sum=key=>bulanan.reduce((total,row)=>total+row[key],0);
  const sumOpening=(journal.results||[]).reduce((n,row)=>n+asNumber(row.handover_opening),0);
  const saldoBawaan=sumOpening, saldoAwal=asNumber(opening?.amount)+saldoBawaan,pemasukan=sum('pemasukan'),pengeluaran=sum('pengeluaran');
  const locked=archived&&['ditutup','terkunci','final'].includes(String(archived.status).toLowerCase());
  return json({ok:true,data:{tahun:year,bulanan,
    ringkasan:{saldoAwal,pemasukan,pengeluaran,saldoPeriode:pemasukan-pengeluaran,
      saldoAkhir:saldoAwal+pemasukan-pengeluaran,saldoBawaanSerahTerima:saldoBawaan,
      totalSetoranRT:sum('setoranRT'),totalArisan:sum('arisan'),
      totalDendaMasuk:sum('dendaMasuk'),sisaPinjaman:asNumber(loans?.due),sisaTalangan:asNumber(advances?.due)},
    sudahDitutup:!!locked,bisaDitutup:false,
    laporanSementara:true,
    belumRekonsiliasi:Number(unpostedPayments?.jumlah||0)>0,
    pembayaranTanpaRelasiJurnal:{jumlah:Number(unpostedPayments?.jumlah||0),nominalRp:Number(unpostedPayments?.nominal_rp||0)},
    tutupBuku:locked?{tanggalTutup:archived.created_at}:null,
    saldoAwalTahunBerikutnya:saldoAwal+pemasukan-pengeluaran,
    catatan:'REKAP SEMENTARA jurnal kas D1, belum menjadi saldo final atau Tutup Buku. Saldo serah-terima Rp794.000 adalah saldo pembuka, bukan pemasukan baru. Pembayaran iuran tanpa tautan otomatis ke jurnal kas memerlukan pencocokan, bukan berarti pasti belum dibukukan. Setoran RT dan Arisan hanya rincian alokasi, bukan tambahan kas.'}});
}

async function bookkeepingIuranHistory(db, request) {
  const url = new URL(request.url);
  const limit = Math.min(1e3, Math.max(1, Number(url.searchParams.get("limit")) || 500));
  const out = await db.prepare(`SELECT p.id,p.payer_id,p.paid_on,p.amount_rp,p.payment_method,p.description,p.status,p.payment_seq,
    bp.display_name,bp.member_id,m.household_id,h.house_code,
    a.period_year,a.period_month,a.contribution_type,a.amount_rp AS allocation_rp,a.status AS allocation_status
    FROM (SELECT rowid AS payment_seq,* FROM bookkeeping_payments ORDER BY paid_on DESC,rowid DESC LIMIT ?) p
    JOIN bookkeeping_payers bp ON bp.id=p.payer_id
    LEFT JOIN members m ON m.id=bp.member_id
    LEFT JOIN households h ON h.id=COALESCE(p.household_id,m.household_id)
    LEFT JOIN bookkeeping_payment_allocations a ON a.payment_id=p.id
    ORDER BY p.paid_on DESC,p.payment_seq DESC,a.period_year,a.period_month`).bind(limit).all();
  const byId = /* @__PURE__ */ new Map();
  for (const r of out.results || []) {
    if (!byId.has(r.id)) byId.set(r.id, {
      idPembayaran: r.id,
      // Pembukuan selalu memakai payer_id, sama dengan tabel kewajiban.
      // member_id (Bank Sampah) berbeda dan tidak boleh dipakai untuk hitung iuran.
      idWarga: r.payer_id,
      memberId: r.member_id || null,
      nama: r.display_name || "",
      tanggal: r.paid_on,
      urutanInput: Number(r.payment_seq || 0),
      totalDiterima: Number(r.amount_rp || 0),
      metode: r.payment_method || "",
      catatan: r.description || "",
      status: String(r.status || "").toLowerCase() === "aktif" ? "AKTIF" : "BATAL",
      blok: (r.house_code || "").split("/")[0] || "",
      noRumah: (r.house_code || "").split("/").slice(1).join("/") || "",
      periode: [],
      alokasi: [],
      // Migrated history stays immutable. New pay-UUID can cancel but not edit/delete.
      canEdit: false,
      canCancel: /^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id) && r.status === "aktif",
      locked: !(/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id) && r.status === "aktif"),
      canCorrectMigrationDate: !/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id) && r.status === "aktif"
    });
    if (r.period_year !== null) {
      const item = byId.get(r.id);
      item.alokasi.push({
        tahun: Number(r.period_year),
        bulan: Number(r.period_month),
        jenis: r.contribution_type,
        nominal: Number(r.allocation_rp || 0),
        status: r.allocation_status
      });
      const month = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"][Number(r.period_month)];
      if (month) {
        const label = month + " " + r.period_year;
        if (!item.periode.includes(label)) item.periode.push(label);
      }
    }
  }
  return json({ ok: true, data: [...byId.values()], source: "cloudflare-d1", limit });
}
__name(bookkeepingIuranHistory, "bookkeepingIuranHistory");
async function auditIuranCash(db) {
  const checks = {
    tanpaJurnal: `SELECT p.id AS payment_id,p.amount_rp AS nilai,
      (SELECT COUNT(*) FROM bookkeeping_cash_transactions c WHERE c.source_payment_id=p.id AND c.status='aktif') AS jumlah_jurnal
      FROM bookkeeping_payments p WHERE p.status='aktif'
        AND NOT EXISTS (SELECT 1 FROM bookkeeping_cash_transactions c WHERE c.source_payment_id=p.id AND c.status='aktif')
      ORDER BY p.paid_on DESC LIMIT 100`,
    jurnalGanda: `SELECT p.id AS payment_id,p.amount_rp AS nilai,COUNT(c.id) AS jumlah_jurnal
      FROM bookkeeping_payments p JOIN bookkeeping_cash_transactions c ON c.source_payment_id=p.id AND c.status='aktif'
      WHERE p.status='aktif' GROUP BY p.id HAVING COUNT(c.id)>1 LIMIT 100`,
    selisihJurnal: `SELECT p.id AS payment_id,p.amount_rp AS nilai,
      COALESCE(SUM(c.debit_rp-c.credit_rp),0) AS nilai_jurnal
      FROM bookkeeping_payments p JOIN bookkeeping_cash_transactions c ON c.source_payment_id=p.id AND c.status='aktif'
      WHERE p.status='aktif' GROUP BY p.id HAVING SUM(c.debit_rp-c.credit_rp)<>p.amount_rp LIMIT 100`,
    selisihAlokasi: `SELECT p.id AS payment_id,p.amount_rp AS nilai,
      COALESCE(SUM(CASE WHEN a.status='aktif' THEN a.amount_rp ELSE 0 END),0) AS nilai_alokasi
      FROM bookkeeping_payments p LEFT JOIN bookkeeping_payment_allocations a ON a.payment_id=p.id
      WHERE p.status='aktif' GROUP BY p.id HAVING nilai_alokasi<>p.amount_rp LIMIT 100`
  };
  const result = {};
  for (const [name, sql] of Object.entries(checks)) {
    const rows = await db.prepare(sql).all();
    result[name] = rows.results || [];
  }
  return json({
    ok: true,
    scope: "audit-iuran-jurnal",
    readOnly: true,
    catatan: "Maksimum 100 temuan per jenis. Data impor lama bisa belum memiliki hubungan jurnal; verifikasi sebelum perubahan.",
    jumlahTerlihat: Object.fromEntries(Object.entries(result).map(([k, v]) => [k, v.length])),
    temuan: result
  });
}
__name(auditIuranCash, "auditIuranCash");
async function auditTalangan(db) {
  const queries = {
    angsuranTanpaTalangan: `SELECT r.id,r.advance_id,r.amount_rp FROM bookkeeping_advance_repayments r
      LEFT JOIN bookkeeping_advances a ON a.id=r.advance_id WHERE a.id IS NULL LIMIT 100`,
    jumlahTidakValid: `SELECT a.id,a.amount_rp,a.reimbursed_rp,a.status FROM bookkeeping_advances a
      WHERE a.amount_rp<0 OR a.reimbursed_rp<0 OR a.reimbursed_rp>a.amount_rp LIMIT 100`,
    angsuranMelebihiPokok: `SELECT a.id,a.amount_rp,a.reimbursed_rp,
      COALESCE(SUM(CASE WHEN r.status='aktif' THEN r.amount_rp ELSE 0 END),0) AS total_angsuran
      FROM bookkeeping_advances a LEFT JOIN bookkeeping_advance_repayments r ON r.advance_id=a.id
      WHERE a.status='aktif' GROUP BY a.id
      HAVING total_angsuran>a.amount_rp LIMIT 100`,
    perbedaanRingkasan: `SELECT a.id,a.amount_rp,a.reimbursed_rp,
      COALESCE(SUM(CASE WHEN r.status='aktif' THEN r.amount_rp ELSE 0 END),0) AS total_angsuran
      FROM bookkeeping_advances a LEFT JOIN bookkeeping_advance_repayments r ON r.advance_id=a.id
      WHERE a.status='aktif' GROUP BY a.id
      HAVING total_angsuran<>a.reimbursed_rp LIMIT 100`
  };
  const temuan = {};
  for (const [jenis, sql] of Object.entries(queries)) {
    const rows = await db.prepare(sql).all();
    temuan[jenis] = rows.results || [];
  }
  return json({
    ok: true,
    scope: "audit-talangan",
    readOnly: true,
    catatan: "Perbedaan ringkasan belum tentu kesalahan: pada impor lama reimbursed_rp bisa merepresentasikan saldo historis tanpa rincian angsuran. Tidak ada perubahan jurnal otomatis.",
    jumlahTerlihat: Object.fromEntries(Object.entries(temuan).map(([k, v]) => [k, v.length])),
    temuan
  });
}
__name(auditTalangan, "auditTalangan");
async function listTalanganD1(db, request) {
  const url = new URL(request.url);
  const limitValue = Number(url.searchParams.get("limit") || 100);
  if (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 200) return safeError("Batas daftar 1\u2013200.", 400);
  const advances = await db.prepare(`SELECT a.id,a.advanced_on,a.payer_id,a.due_on,a.description,
      a.amount_rp,a.reimbursed_rp,a.status,
      p.display_name AS payer_name,h.house_code AS rumah,
      COALESCE(r.jumlah,0) AS jumlah_angsuran,
      COALESCE(r.total,0) AS total_angsuran,
      r.last_repaid_on,COALESCE(r.posted_total,0) AS posted_total,COALESCE(r.held_total,0) AS held_total,COALESCE(due_entry.credit_rp,0) AS expense_total,
      (SELECT p2.id FROM bookkeeping_advance_repayments r2 JOIN bookkeeping_payments p2 ON r2.request_key='iuran_'||p2.id AND p2.status='aktif' WHERE r2.advance_id=a.id AND r2.status='aktif' ORDER BY r2.repaid_on DESC,r2.id DESC LIMIT 1) AS linked_payment_id
    FROM bookkeeping_advances a
    LEFT JOIN bookkeeping_payers p ON p.id=a.payer_id
    LEFT JOIN households h ON h.id=p.household_id
    LEFT JOIN (
      SELECT rp.advance_id,COUNT(*) AS jumlah,SUM(rp.amount_rp) AS total,
        MAX(rp.repaid_on) AS last_repaid_on,
        SUM(CASE WHEN e.status='aktif' AND ((e.transaction_type='pelunasan_talangan' AND e.credit_rp=rp.amount_rp) OR (e.transaction_type='penggantian_talangan' AND e.debit_rp=rp.amount_rp)) THEN rp.amount_rp ELSE 0 END) AS posted_total,
        SUM(CASE WHEN c.status='aktif' AND c.transaction_type='pelunasan_talangan' AND c.debit_rp=0 AND c.credit_rp=rp.amount_rp AND c.occurred_on=rp.repaid_on AND e.id IS NULL THEN rp.amount_rp ELSE 0 END) AS held_total
      FROM bookkeeping_advance_repayments rp
      LEFT JOIN bookkeeping_cash_transactions_posted c ON c.id=rp.cash_transaction_id
      LEFT JOIN bookkeeping_cash_transactions_recognized e ON e.id=rp.cash_transaction_id
      WHERE rp.status='aktif' GROUP BY rp.advance_id
    ) r ON r.advance_id=a.id
    LEFT JOIN bookkeeping_cash_transactions_recognized due_entry ON due_entry.id='advance-due:'||a.id AND due_entry.status='aktif'
    ORDER BY a.id DESC LIMIT ?`).bind(limitValue).all();
  const rows = (advances.results || []).map((advance) => {
    const pokok = Number(advance.amount_rp), ringkasan = Number(advance.reimbursed_rp), angsuran = Number(advance.total_angsuran || 0);
    const canceled=['batal','dibatalkan'].includes(String(advance.status).toLowerCase());
    const settled=!canceled&&pokok>0&&ringkasan===pokok;
    const posted=Number(advance.posted_total||0),held=Number(advance.held_total||0);
    const bookStatus=canceled?'BATAL':ringkasan!==angsuran||posted+held!==ringkasan?'PERLU VERIFIKASI':Number(advance.expense_total)>0?'DIBUKUKAN':ringkasan===0?'DITAHAN':held===ringkasan?(settled?'TIDAK DIBUKUKAN':'DITAHAN'):posted===ringkasan?'DIBUKUKAN':'SEBAGIAN DIBUKUKAN';
    return {
      id: advance.id,
      tanggal: advance.advanced_on,
      payerId: advance.payer_id,
      nama: advance.payer_name || "",
      rumah: advance.rumah || "",
      tanggalJatuhTempo: advance.due_on,
      keterangan: advance.description || "",
      status: advance.status,
      statusPelunasan: canceled?'BATAL':settled?'LUNAS':'AKTIF',
      statusPembukuan: bookStatus,
      nominalPengeluaranTalanganRp: Number(advance.expense_total||0),
      tanggalLunas: settled?(advance.last_repaid_on||null):null,
      idPembayaranPelunasan: settled&&ringkasan===angsuran&&Number(advance.jumlah_angsuran)===1?(advance.linked_payment_id||null):null,
      pokokRp: pokok,
      pelunasanRingkasanRp: ringkasan,
      angsuranTercatatRp: angsuran,
      jumlahAngsuran: Number(advance.jumlah_angsuran || 0),
      sisaMenurutRingkasanRp: pokok - ringkasan,
      perluRekonsiliasi: ringkasan !== angsuran
    };
  });
  return json({
    ok: true,
    source: "cloudflare-d1",
    readOnly: true,
    data: rows,
    catatan: "Selisih ringkasan dan angsuran bisa berasal dari impor historis. Jangan membuat jurnal otomatis berdasarkan selisih."
  });
}
__name(listTalanganD1, "listTalanganD1");
async function detailTalanganD1(db, request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id") || "";
  if (!id || id.length > 150 || !/^[A-Za-z0-9_-]+$/.test(id))
    return safeError("ID talangan tidak valid.", 400);
  const a = await db.prepare(`SELECT id,advanced_on,payer_id,advanced_by,description,
    amount_rp,reimbursed_rp,status,created_at FROM bookkeeping_advances WHERE id=?`).bind(id).first();
  if (!a) return safeError("Talangan tidak ditemukan.", 404);
  const result = await db.prepare(`SELECT id,repaid_on,amount_rp,status,note
    FROM bookkeeping_advance_repayments WHERE advance_id=?
    ORDER BY repaid_on ASC,id ASC LIMIT 501`).bind(id).all();
  const repayments = result.results || [];
  if (repayments.length > 500) return safeError("Riwayat terlalu panjang; perlu paginasi sebelum ditampilkan.", 409);
  const active = repayments.filter((r) => r.status === "aktif");
  const total = active.reduce((n, r) => n + Number(r.amount_rp), 0);
  const pokok = Number(a.amount_rp), ringkasan = Number(a.reimbursed_rp);
  if (![total, pokok, ringkasan].every(Number.isSafeInteger))
    return safeError("Angka historis tidak valid; perlu pemeriksaan data.", 409);
  return json({
    ok: true,
    source: "cloudflare-d1",
    readOnly: true,
    talangan: {
      id: a.id,
      tanggal: a.advanced_on,
      payerId: a.payer_id,
      ditanggungOleh: a.advanced_by,
      keterangan: a.description,
      pokokRp: pokok,
      pelunasanRingkasanRp: ringkasan,
      status: a.status
    },
    angsuran: repayments.map((r) => ({
      id: r.id,
      tanggal: r.repaid_on,
      jumlahRp: Number(r.amount_rp),
      status: r.status,
      catatan: r.note
    })),
    jumlahAngsuranAktif: active.length,
    angsuranAktifRp: total,
    sisaMenurutRingkasanRp: pokok - ringkasan,
    selisihRingkasanRp: ringkasan - total,
    perluRekonsiliasi: ringkasan !== total,
    catatan: "Angsuran nonaktif ditampilkan sebagai audit, tidak ikut total. Selisih historis tidak membuat kas atau jurnal otomatis."
  });
}
__name(detailTalanganD1, "detailTalanganD1");
function auditLimit(request) {
  const raw = new URL(request.url).searchParams.get("limit") || "100";
  if (!/^[0-9]{1,3}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= 200 ? n : null;
}
__name(auditLimit, "auditLimit");
async function listDendaD1(db, request) {
  const limit = auditLimit(request);
  if (!limit) return safeError("Batas daftar harus 1\u2013200.", 400);
  const result = await db.prepare(`SELECT f.id,f.payer_id,f.household_id,f.event_on,
     f.fine_type,f.amount_rp,f.paid_rp,f.paid_on,f.status,f.note,
     p.display_name AS payer_name,h.house_code AS rumah
     FROM bookkeeping_fines f LEFT JOIN bookkeeping_payers p ON p.id=f.payer_id
     LEFT JOIN households h ON h.id=COALESCE(f.household_id,p.household_id)
     ORDER BY f.event_on DESC,f.id DESC LIMIT ?`).bind(limit).all();
  const rows = [];
  for (const r of result.results || []) {
    const amount = Number(r.amount_rp), paid = Number(r.paid_rp);
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(paid)) return safeError("Nominal denda historis perlu diperiksa.", 409);
    rows.push({
      id: r.id,
      payerId: r.payer_id,
      nama: r.payer_name,
      rumah: r.rumah || "",
      householdId: r.household_id,
      tanggal: r.event_on,
      jenis: r.fine_type,
      nominalRp: amount,
      terbayarRp: paid,
      sisaRp: amount - paid,
      tanggalBayar: r.paid_on,
      status: r.status,
      catatan: r.note,
      perluRekonsiliasi: paid < 0 || paid > amount || r.status === "lunas" && paid !== amount || r.status === "belum" && paid >= amount
    });
  }
  return json({
    ok: true,
    readOnly: true,
    source: "cloudflare-d1",
    data: rows,
    catatan: "Status dan total denda historis diperiksa saja; belum ada penulisan kas atau perubahan denda."
  });
}
__name(listDendaD1, "listDendaD1");
async function listPinjamanD1(db, request) {
  const limit = auditLimit(request);
  if (!limit) return safeError("Batas daftar harus 1\u2013200.", 400);
  const result = await db.prepare(`SELECT l.id,l.payer_id,l.loaned_on,l.amount_rp,l.status,l.note,
    p.display_name AS payer_name,COALESCE(r.total,0) AS paid_rp,
    COALESCE(r.cnt,0) AS payment_count
    FROM bookkeeping_loans l LEFT JOIN bookkeeping_payers p ON p.id=l.payer_id
    LEFT JOIN (SELECT loan_id,SUM(amount_rp) AS total,COUNT(*) AS cnt
      FROM bookkeeping_loan_repayments WHERE status='aktif' GROUP BY loan_id) r ON r.loan_id=l.id
    ORDER BY l.loaned_on DESC,l.id DESC LIMIT ?`).bind(limit).all();
  const rows = [];
  for (const r of result.results || []) {
    const amount = Number(r.amount_rp), paid = Number(r.paid_rp);
    if (![amount, paid].every(Number.isSafeInteger)) return safeError("Nominal pinjaman historis perlu diperiksa.", 409);
    rows.push({
      id: r.id,
      payerId: r.payer_id,
      nama: r.payer_name,
      tanggal: r.loaned_on,
      pokokRp: amount,
      angsuranAktifRp: paid,
      jumlahAngsuran: Number(r.payment_count),
      sisaRp: amount - paid,
      status: r.status,
      catatan: r.note,
      perluRekonsiliasi: paid < 0 || paid > amount || r.status === "lunas" && paid !== amount
    });
  }
  return json({
    ok: true,
    readOnly: true,
    source: "cloudflare-d1",
    data: rows,
    catatan: "Total hanya menjumlah angsuran aktif. Tidak ada penulisan atau jurnal otomatis."
  });
}
__name(listPinjamanD1, "listPinjamanD1");
async function detailPinjamanD1(db, request) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) return safeError("ID pinjaman tidak valid.", 400);
  const loan = await db.prepare(`SELECT l.id,l.payer_id,l.loaned_on,l.amount_rp,l.status,l.note,
    p.display_name AS payer_name FROM bookkeeping_loans l
    LEFT JOIN bookkeeping_payers p ON p.id=l.payer_id WHERE l.id=?`).bind(id).first();
  if (!loan) return safeError("Pinjaman tidak ditemukan.", 404);
  const res = await db.prepare(`SELECT id,repaid_on,amount_rp,status,note FROM bookkeeping_loan_repayments
    WHERE loan_id=? ORDER BY repaid_on ASC,id ASC LIMIT 501`).bind(id).all();
  if ((res.results || []).length > 500) return safeError("Riwayat melebihi 500; butuh paginasi.", 409);
  const items = (res.results || []).map((r) => ({
    id: r.id,
    tanggal: r.repaid_on,
    jumlahRp: Number(r.amount_rp),
    status: r.status,
    catatan: r.note
  }));
  if (!items.every((r) => Number.isSafeInteger(r.jumlahRp) && r.jumlahRp > 0)) return safeError("Nominal angsuran historis tidak valid.", 409);
  const paid = items.filter((r) => r.status === "aktif").reduce((n, r) => n + r.jumlahRp, 0);
  const principal = Number(loan.amount_rp);
  if (!Number.isSafeInteger(paid) || !Number.isSafeInteger(principal)) return safeError("Nominal pinjaman historis tidak valid.", 409);
  return json({
    ok: true,
    readOnly: true,
    source: "cloudflare-d1",
    pinjaman: {
      id: loan.id,
      payerId: loan.payer_id,
      nama: loan.payer_name,
      tanggal: loan.loaned_on,
      pokokRp: principal,
      status: loan.status,
      catatan: loan.note
    },
    angsuran: items,
    angsuranAktifRp: paid,
    sisaRp: principal - paid,
    perluRekonsiliasi: paid > principal || loan.status === "lunas" && paid !== principal
  });
}
__name(detailPinjamanD1, "detailPinjamanD1");
async function auditDendaPinjamanExceptions(db, request) {
  const limit = auditLimit(request);
  if (!limit) return safeError("Batas daftar harus 1\u2013200.", 400);
  const [fines, loans, orphans] = await Promise.all([
    db.prepare(`SELECT f.id,f.event_on,f.amount_rp,f.paid_rp,f.status,f.payer_id,
      p.display_name AS payer_name FROM bookkeeping_fines f
      LEFT JOIN bookkeeping_payers p ON p.id=f.payer_id
      WHERE f.amount_rp<0 OR f.paid_rp<0 OR f.paid_rp>f.amount_rp
        OR (f.status='lunas' AND f.paid_rp<>f.amount_rp)
        OR (f.status='belum' AND f.paid_rp>=f.amount_rp)
      ORDER BY f.event_on DESC,f.id DESC LIMIT ?`).bind(limit + 1).all(),
    db.prepare(`SELECT l.id,l.loaned_on,l.amount_rp,l.status,l.payer_id,
      p.display_name AS payer_name,COALESCE(r.total,0) AS paid_rp,
      COALESCE(r.invalid_count,0) AS invalid_count
      FROM bookkeeping_loans l LEFT JOIN bookkeeping_payers p ON p.id=l.payer_id
      LEFT JOIN (SELECT loan_id,SUM(CASE WHEN status='aktif' THEN amount_rp ELSE 0 END) AS total,
        SUM(CASE WHEN status='aktif' AND amount_rp<=0 THEN 1 ELSE 0 END) AS invalid_count
        FROM bookkeeping_loan_repayments GROUP BY loan_id) r ON r.loan_id=l.id
      WHERE l.amount_rp<=0 OR COALESCE(r.total,0)>l.amount_rp
        OR (l.status='lunas' AND COALESCE(r.total,0)<>l.amount_rp)
        OR COALESCE(r.invalid_count,0)>0
      ORDER BY l.loaned_on DESC,l.id DESC LIMIT ?`).bind(limit + 1).all(),
    db.prepare(`SELECT r.id,r.loan_id,r.repaid_on,r.amount_rp FROM bookkeeping_loan_repayments r
      LEFT JOIN bookkeeping_loans l ON l.id=r.loan_id WHERE l.id IS NULL
      ORDER BY r.repaid_on DESC,r.id DESC LIMIT ?`).bind(limit + 1).all()
  ]);
  const validNum = /* @__PURE__ */ __name((x) => Number.isSafeInteger(Number(x)), "validNum");
  const fd = fines.results || [], ld = loans.results || [], od = orphans.results || [];
  if ([...fd, ...ld, ...od].some((r) => !validNum(r.amount_rp) || r.paid_rp !== void 0 && !validNum(r.paid_rp))) return safeError("Nominal historis di luar rentang angka aman.", 409);
  const f = fd.slice(0, limit).map((r) => {
    const a = Number(r.amount_rp), b = Number(r.paid_rp), alasan = [];
    if (a < 0 || b < 0) alasan.push("nominal_negatif");
    if (b > a) alasan.push("kelebihan_bayar");
    if (r.status === "lunas" && b !== a) alasan.push("lunas_tidak_sesuai");
    if (r.status === "belum" && b >= a) alasan.push("status_belum_tidak_sesuai");
    return {
      id: r.id,
      tanggal: r.event_on,
      payerId: r.payer_id,
      nama: r.payer_name,
      nominalRp: a,
      terbayarRp: b,
      status: r.status,
      alasan
    };
  });
  const l = ld.slice(0, limit).map((r) => {
    const a = Number(r.amount_rp), b = Number(r.paid_rp), alasan = [];
    if (a <= 0) alasan.push("pokok_tidak_positif");
    if (b > a) alasan.push("kelebihan_angsuran");
    if (r.status === "lunas" && b !== a) alasan.push("lunas_tidak_sesuai");
    if (Number(r.invalid_count) > 0) alasan.push("angsuran_tidak_positif");
    return {
      id: r.id,
      tanggal: r.loaned_on,
      payerId: r.payer_id,
      nama: r.payer_name,
      pokokRp: a,
      angsuranAktifRp: b,
      status: r.status,
      alasan
    };
  });
  const o = od.slice(0, limit).map((r) => ({
    id: r.id,
    pinjamanId: r.loan_id,
    tanggal: r.repaid_on,
    jumlahRp: Number(r.amount_rp),
    alasan: ["induk_tidak_ditemukan"]
  }));
  return json({
    ok: true,
    readOnly: true,
    source: "cloudflare-d1",
    siapAktivasi: false,
    batasPerKategori: limit,
    terpotong: {
      denda: fd.length > limit,
      pinjaman: ld.length > limit,
      angsuranTanpaInduk: od.length > limit
    },
    denda: f,
    pinjaman: l,
    angsuranTanpaInduk: o,
    catatan: "Temuan bersifat audit; belum dibandingkan dengan jurnal kas, sumber lama, dan tutup buku."
  });
}
__name(auditDendaPinjamanExceptions, "auditDendaPinjamanExceptions");
async function auditDendaPinjamanCashCandidates(db, request) {
  const limit = auditLimit(request);
  if (!limit) return safeError("Batas daftar harus 1\u2013200.", 400);
  const params = new URL(request.url).searchParams;
  const kind = params.get("jenis") || "denda";
  if (!["denda", "angsuran_pinjaman"].includes(kind)) return safeError("Jenis audit tidak valid.", 400);
  const source = kind === "denda" ? `SELECT f.id AS source_id,f.payer_id,f.paid_on AS event_date,f.paid_rp AS amount_rp,
      f.status AS source_status FROM bookkeeping_fines f WHERE f.paid_rp>0 AND f.paid_on IS NOT NULL` : `SELECT r.id AS source_id,l.payer_id,r.repaid_on AS event_date,r.amount_rp,
      r.status AS source_status FROM bookkeeping_loan_repayments r
      JOIN bookkeeping_loans l ON l.id=r.loan_id WHERE r.status='aktif'`;
  const query = `WITH source_rows AS (${source})
    SELECT s.source_id,s.event_date,s.amount_rp,s.source_status,
      s.payer_id,COUNT(c.id) AS candidate_count,
      GROUP_CONCAT(c.id,',') AS candidate_ids
    FROM source_rows s LEFT JOIN bookkeeping_cash_transactions c
      ON c.payer_id=s.payer_id AND c.occurred_on=s.event_date
      AND c.debit_rp=s.amount_rp AND c.credit_rp=0 AND c.status='aktif'
      AND c.source_payment_id IS NULL
    GROUP BY s.source_id,s.event_date,s.amount_rp,s.source_status,s.payer_id
    ORDER BY s.event_date DESC,s.source_id DESC LIMIT ?`;
  const result = await db.prepare(query).bind(limit + 1).all();
  const rows = result.results || [];
  const data = rows.slice(0, limit).map((r) => ({
    id: r.source_id,
    payerId: r.payer_id,
    tanggal: r.event_date,
    nominalRp: Number(r.amount_rp),
    statusSumber: r.source_status,
    kandidatJurnal: Number(r.candidate_count),
    jurnalId: r.candidate_ids ? String(r.candidate_ids).split(",") : [],
    kesimpulan: Number(r.candidate_count) === 0 ? "tidak_ada_kandidat" : Number(r.candidate_count) === 1 ? "satu_kandidat_belum_terverifikasi" : "ambigu_banyak_kandidat"
  }));
  if (data.some((r) => !Number.isSafeInteger(r.nominalRp) || r.nominalRp <= 0))
    return safeError("Nilai historis tidak valid.", 409);
  return json({
    ok: true,
    readOnly: true,
    source: "cloudflare-d1",
    jenis: kind,
    siapAktivasi: false,
    terpotong: rows.length > limit,
    data,
    catatan: "Kandidat berdasarkan ID warga, tanggal dan nominal sama. Ini BUKAN bukti posting: verifikasi jurnal asli, transaksi impor, transaksi agregat, dan tutup buku tetap wajib. Tidak ada perubahan data."
  });
}
__name(auditDendaPinjamanCashCandidates, "auditDendaPinjamanCashCandidates");
async function auditDendaPinjamanReadiness(db) {
  const [fine, loan, repayment] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN amount_rp<0 OR paid_rp<0 OR paid_rp>amount_rp
        OR (status='lunas' AND paid_rp<>amount_rp)
        OR (status='belum' AND paid_rp>=amount_rp) THEN 1 ELSE 0 END),0) AS conflicts,
      COALESCE(SUM(CASE WHEN paid_rp>0 THEN 1 ELSE 0 END),0) AS paid_without_detail
      FROM bookkeeping_fines`).first(),
    db.prepare(`SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN l.amount_rp<=0 OR
      COALESCE(r.paid,0)>l.amount_rp OR (l.status='lunas' AND COALESCE(r.paid,0)<>l.amount_rp)
      THEN 1 ELSE 0 END),0) AS conflicts FROM bookkeeping_loans l
      LEFT JOIN (SELECT loan_id,SUM(amount_rp) AS paid FROM bookkeeping_loan_repayments
        WHERE status='aktif' GROUP BY loan_id) r ON r.loan_id=l.id`).first(),
    db.prepare(`SELECT COUNT(*) AS orphan_count FROM bookkeeping_loan_repayments r
      LEFT JOIN bookkeeping_loans l ON l.id=r.loan_id WHERE l.id IS NULL`).first()
  ]);
  const n = /* @__PURE__ */ __name((x) => Number(x || 0), "n");
  return json({
    ok: true,
    readOnly: true,
    source: "cloudflare-d1",
    denda: {
      jumlah: n(fine?.total),
      perluRekonsiliasi: n(fine?.conflicts),
      pembayaranTanpaRincianTerpisah: n(fine?.paid_without_detail)
    },
    pinjaman: {
      jumlah: n(loan?.total),
      perluRekonsiliasi: n(loan?.conflicts),
      angsuranTanpaInduk: n(repayment?.orphan_count)
    },
    siapAktivasi: false,
    alasan: "Audit agregat tidak membuktikan kesesuaian jurnal kas, tutup buku, dan data sumber. Penulisan Denda dan Pinjaman belum diimplementasikan."
  });
}
__name(auditDendaPinjamanReadiness, "auditDendaPinjamanReadiness");
function validRp(x) {
  return Number.isSafeInteger(x) && x > 0 && x <= 1e9;
}
__name(validRp, "validRp");
function validDate2(x) {
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = /* @__PURE__ */ new Date(x + "T00:00:00Z");
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === x;
}
__name(validDate2, "validDate");
function dueAfter14Days(x) {
  const d = /* @__PURE__ */ new Date(x + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 14);
  return d.toISOString().slice(0, 10);
}
__name(dueAfter14Days, "dueAfter14Days");
function validRequestKey(x) {
  return typeof x === "string" && /^[A-Za-z0-9_-]{16,100}$/.test(x);
}
__name(validRequestKey, "validRequestKey");
async function talanganReplay(db, key, kind, hash) {
  const old = await db.prepare("SELECT operation,payload_hash,result_id,cash_transaction_id FROM bookkeeping_advance_request_ledger WHERE request_key=?").bind(key).first();
  if (!old) return null;
  if (old.operation !== kind || old.payload_hash !== hash) return safeError("requestKey sudah digunakan untuk data berbeda.", 409);
  return json({ ok: true, id: old.result_id, kasId: old.cash_transaction_id || null, duplikat: true });
}
__name(talanganReplay, "talanganReplay");
async function talanganHash(kind, p) {
  return tokenHash(JSON.stringify(kind === "advance-create" ? { kind, tanggal: p.tanggal, payerId: p.payerId || null, ditanggungOleh: p.ditanggungOleh.trim(), keterangan: p.keterangan.trim(), jumlahRp: p.jumlahRp } : { kind, advanceId: p.advanceId, tanggal: p.tanggal, jumlahRp: p.jumlahRp, catatan: p.catatan.trim() }));
}
__name(talanganHash, "talanganHash");
async function newAdvanceD1(request, env, who) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.TALANGAN_WRITE_ENABLED !== "true") return safeError("Penulisan Talangan D1 belum diaktifkan.", 503);
  let p;
  try {
    p = await request.json();
  } catch {
    return safeError("JSON tidak valid.", 400);
  }
  const { requestKey, tanggal, payerId, ditanggungOleh, keterangan, jumlahRp } = p || {};
  if (!validRequestKey(requestKey) || !validDate2(tanggal) || !validRp(jumlahRp) || typeof ditanggungOleh !== "string" || !ditanggungOleh.trim() || ditanggungOleh.length > 150 || typeof keterangan !== "string" || keterangan.length > 500 || payerId !== null && payerId !== void 0 && (typeof payerId !== "string" || payerId.length > 100))
    return safeError("Data talangan tidak valid.", 400);
  if (tanggal > new Date(Date.now()+7*60*60*1000).toISOString().slice(0,10)) return safeError("Tanggal talangan tidak boleh di masa depan.", 400);
  if (payerId) {
    const exists = await env.DB.prepare("SELECT id FROM bookkeeping_payers WHERE id=? AND active=1").bind(payerId).first();
    if (!exists) return safeError("Pembayar tidak aktif atau tidak ditemukan.", 400);
  }
  const hash = await talanganHash("advance-create", p);
  const replay = await talanganReplay(env.DB, requestKey, "advance-create", hash);
  if (replay) return replay;
  const id = "adv_" + crypto.randomUUID();
  const periodMatch=keterangan.match(/^\[Periode (20\d\d)-(0[1-9]|1[0-2])\]/);
  const funding=[];
  if(periodMatch&&payerId){
    const year=Number(periodMatch[1]),month=Number(periodMatch[2]);
    const obligation=await f4PeriodObligation(env.DB,payerId,year,month);
    if(!obligation)return safeError("Kewajiban periode tidak tersedia.",409);
    const due=f4IuranAmounts(obligation,await getIuranTariffs(env.DB),f4IuranMonth(year,month));
    const paid=await env.DB.prepare("SELECT a.contribution_type,SUM(a.amount_rp) AS total FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id WHERE a.payer_id=? AND a.period_year=? AND a.period_month=? AND a.status='aktif' AND p.status='aktif' GROUP BY a.contribution_type").bind(payerId,year,month).all();
    const prior=Object.fromEntries(F4_RT_ADVANCE_KINDS.map(k=>[k,Number((paid.results||[]).find(x=>x.contribution_type===k)?.total||0)]));
    const zero={IURAN_BULANAN:0,KEBERSIHAN:0};
    const parts=f4RtAdvanceParts(jumlahRp,due,prior,zero,null);
    if(!parts)return safeError("Nominal tidak cocok dengan sisa komponen iuran.",409);
    funding.push(env.DB.prepare("INSERT INTO app_settings(setting_key,setting_value,description,updated_at,updated_by) VALUES(?,?,?,CURRENT_TIMESTAMP,?)").bind("RT_ADVANCE_PARTS_V1:"+id,JSON.stringify(parts),"Rincian komponen pendanaan setoran",who.id));
  }
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO bookkeeping_advance_request_ledger(request_key,operation,payload_hash,result_id) VALUES(?,?,?,?)`).bind(requestKey, "advance-create", hash, id),
      env.DB.prepare(`INSERT INTO bookkeeping_advances
       (id,advanced_on,payer_id,advanced_by,description,amount_rp,reimbursed_rp,status,request_key,due_on)
       VALUES(?,?,?,?,?,?,0,'aktif',?,?)`).bind(id, tanggal, payerId || null, ditanggungOleh.trim(), keterangan.trim(), jumlahRp, requestKey, dueAfter14Days(tanggal)),
      ...funding
    ]);
  } catch (_) {
    const winner = await talanganReplay(env.DB, requestKey, "advance-create", hash);
    if (winner) return winner;
    return safeError("Talangan tidak tersimpan. Periksa validasi dan migrasi skema.", 409);
  }
  return json({ ok: true, id, jatuhTempo: dueAfter14Days(tanggal), catatan: "Talangan iuran ditahan selama 14 hari; pelunasan sebelum jatuh tempo bukan pengeluaran kas." }, 201);
}
__name(newAdvanceD1, "newAdvanceD1");
async function repayAdvanceD1(request, env) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.TALANGAN_WRITE_ENABLED !== "true") return safeError("Penulisan Talangan D1 belum diaktifkan.", 503);
  let p;
  try {
    p = await request.json();
  } catch {
    return safeError("JSON tidak valid.", 400);
  }
  const { requestKey, advanceId, tanggal, jumlahRp, catatan } = p || {};
  if (!validRequestKey(requestKey) || typeof advanceId !== "string" || !/^[A-Za-z0-9_-]{1,150}$/.test(advanceId) || !validDate2(tanggal) || !validRp(jumlahRp) || typeof catatan !== "string" || catatan.length > 500)
    return safeError("Data pelunasan tidak valid.", 400);
  if (tanggal > new Date(Date.now()+7*60*60*1000).toISOString().slice(0,10)) return safeError("Tanggal pelunasan tidak boleh di masa depan.", 400);
  const hash = await talanganHash("advance-repay", p);
  const replay = await talanganReplay(env.DB, requestKey, "advance-repay", hash);
  if (replay) return replay;
  const a = await env.DB.prepare(`SELECT id,advanced_on,amount_rp,reimbursed_rp,status,payer_id,
    (SELECT COALESCE(SUM(amount_rp),0) FROM bookkeeping_advance_repayments WHERE advance_id=? AND status='aktif') AS total
    FROM bookkeeping_advances WHERE id=?`).bind(advanceId, advanceId).first();
  if (!a || a.status !== "aktif") return safeError("Talangan tidak tersedia/aktif.", 404);
  if (tanggal < a.advanced_on) return safeError("Tanggal pelunasan mendahului talangan.", 400);
  if (a.reimbursed_rp !== a.total) return safeError("Data historis perlu rekonsiliasi sebelum pelunasan.", 409);
  if (jumlahRp > a.amount_rp - a.reimbursed_rp) return safeError("Pelunasan melebihi sisa talangan.", 409);
  const repayId = "ar_" + crypto.randomUUID(), cashId = "ac_" + crypto.randomUUID();
  try {
    // The real D1 schema has an immediate FK from advance_repayments.cash_transaction_id
    // to cash.id. Insert the cash journal BEFORE the repayment in the same atomic batch.
    await env.DB.batch([
      env.DB.prepare("INSERT INTO bookkeeping_advance_request_ledger(request_key,operation,payload_hash,result_id,cash_transaction_id) VALUES(?,?,?,?,?)").bind(requestKey, "advance-repay", hash, repayId, cashId),
      env.DB.prepare(`INSERT INTO bookkeeping_cash_transactions
        (id,occurred_on,payer_id,transaction_type,category,debit_rp,credit_rp,status,note,payment_method)
        VALUES(?,?,?,'pelunasan_talangan','Pelunasan Talangan',0,?,'aktif',?,'Cash')`).bind(cashId, tanggal, a.payer_id || null, jumlahRp, "Pelunasan talangan " + advanceId + " " + catatan.trim()),
      env.DB.prepare(`INSERT INTO bookkeeping_advance_repayments
        (id,advance_id,repaid_on,amount_rp,status,note,request_key,cash_transaction_id)
        VALUES(?,?,?,?,'aktif',?,?,?)`).bind(repayId, advanceId, tanggal, jumlahRp, catatan.trim(), requestKey, cashId)
    ]);
  } catch (_) {
    const winner = await talanganReplay(env.DB, requestKey, "advance-repay", hash);
    if (winner) return winner;
    return safeError("Pelunasan ditolak; periksa sisa dan migrasi skema.", 409);
  }
  return json({ ok: true, id: repayId, kasId: cashId, catatan: "Pelunasan dan pengeluaran kas dicatat secara atomik." }, 201);
}
__name(repayAdvanceD1, "repayAdvanceD1");
async function dpPayloadHash(kind, a) {
  const canonical = JSON.stringify({
    kind,
    tanggal: a.tanggal,
    jumlahRp: a.jumlahRp,
    payerId: kind === "fine-create" || kind === "loan-create" ? a.payerId : null,
    referenceId: kind === "fine-pay" || kind === "loan-pay" ? a.referenceId : null,
    catatan: a.catatan.trim(),
    // Maintain hashes for existing Cash keys: only non-Cash adds a discriminator.
    ...(kind !== "fine-create" && a.metode !== "Cash" ? { metode: a.metode } : {})
  });
  return tokenHash(canonical);
}
__name(dpPayloadHash, "dpPayloadHash");
async function writeDendaPinjaman(request, env, kind, who) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.DENDA_PINJAMAN_WRITE_ENABLED !== "true")
    return safeError("Transaksi Denda/Pinjaman D1 belum diaktifkan.", 503);
  let a;
  try {
    a = await requestJson(request);
  } catch {
    return safeError("JSON tidak valid.", 400);
  }
  const key = a?.requestKey, date = a?.tanggal, amount = a?.jumlahRp, reference = a?.referenceId;
  const method = a?.metode === undefined ? "Cash" : a.metode;
  if (kind !== "fine-create" && !["Cash", "QRIS", "Transfer Mandiri"].includes(method))
    return safeError("Metode pembayaran tidak valid.", 400);
  if (kind === "fine-create" && a.metode !== undefined)
    return safeError("Denda baru belum menerima pembayaran; metode tidak boleh diisi.", 400);
  if (kind !== "fine-create") a.metode = method;
  if (!validRequestKey(key) || !validDate2(date) || !validRp(amount) || date > new Date(Date.now()+7*60*60*1000).toISOString().slice(0,10))
    return safeError("Tanggal, nominal, atau kunci permintaan tidak valid.", 400);
  const closedYear = await env.DB.prepare("SELECT fiscal_year FROM bookkeeping_year_archives WHERE fiscal_year=? AND status IN ('ditutup','terkunci','final') LIMIT 1").bind(Number(date.slice(0, 4))).first();
  if (closedYear) return safeError("Tahun pembukuan sudah ditutup; transaksi ditolak.", 409);
  if (typeof a.catatan !== "string" || a.catatan.length > 500) return safeError("Catatan tidak valid.", 400);
  const payerId = a.payerId;
  const payloadHash = await dpPayloadHash(kind, a);
  const prior = await env.DB.prepare("SELECT operation,payload_hash,result_id,cash_transaction_id FROM bookkeeping_dp_request_ledger WHERE request_key=?").bind(key).first();
  if (prior) {
    if (prior.operation !== kind || prior.payload_hash !== payloadHash) return safeError("requestKey sudah digunakan untuk transaksi berbeda.", 409);
    return json({ ok: true, id: prior.result_id, kasId: prior.cash_transaction_id || null, mode: "staging", replayed: true }, 200);
  }
  if (kind === "fine-create" || kind === "loan-create") {
    if (typeof payerId !== "string" || payerId.length > 100 || !payerId) return safeError("Pembayar wajib dipilih.", 400);
    const active = await env.DB.prepare("SELECT id FROM bookkeeping_payers WHERE id=? AND active=1").bind(payerId).first();
    if (!active) return safeError("Pembayar tidak ditemukan/aktif.", 400);
  }
  const id = crypto.randomUUID(), cashId = "dp_cash_" + crypto.randomUUID();
  const note = a.catatan.trim();
  let q = [];
  if (kind === "fine-create") {
    q = [env.DB.prepare(`INSERT INTO bookkeeping_fines(id,payer_id,event_on,fine_type,amount_rp,paid_rp,status,note,request_key)
      VALUES(?,?,?,'gorol',?,0,'belum',?,?)`).bind("fine_" + id, payerId, date, amount, note, key)];
  } else if (kind === "loan-create") {
    q = [
      env.DB.prepare(`INSERT INTO bookkeeping_loans(id,payer_id,loaned_on,amount_rp,status,note,request_key)
      VALUES(?,?,?,?,'aktif',?,?)`).bind("loan_" + id, payerId, date, amount, note, key),
      env.DB.prepare(`INSERT INTO bookkeeping_cash_transactions(id,occurred_on,payer_id,transaction_type,category,debit_rp,credit_rp,status,note,payment_method)
      VALUES(?,?,?,'pinjaman_keluar','Pinjaman',0,?,'aktif',?,?)`).bind(cashId, date, payerId, amount, "Pencairan pinjaman loan_" + id + " " + note, method),
      env.DB.prepare("INSERT INTO bookkeeping_dp_cash_links(request_key,source_type,source_id,cash_transaction_id) VALUES(?,?,?,?)").bind(key, "loan-create", "loan_" + id, cashId)
    ];
  } else if (kind === "fine-pay" || kind === "loan-pay") {
    // D1 may contain migrated fine/loan IDs with separators like ':' or '.'.
    // The ID comes from the trusted list and is only used via SQL parameter binding;
    // validate length and control characters, not an invented ID naming convention.
    if (typeof reference !== "string" || !reference.length || reference.length > 150 ||
        reference.trim() !== reference || /[\x00-\x1f\x7f]/.test(reference))
      return safeError("Referensi transaksi tidak valid.", 400);
    const target = kind === "fine-pay" ? await env.DB.prepare("SELECT id,payer_id,event_on,amount_rp,paid_rp,status FROM bookkeeping_fines WHERE id=?").bind(reference).first() : await env.DB.prepare("SELECT id,payer_id,loaned_on,amount_rp,status FROM bookkeeping_loans WHERE id=?").bind(reference).first();
    if (!target) return safeError("Transaksi induk tidak ditemukan.", 404);
    if (date < (kind === "fine-pay" ? target.event_on : target.loaned_on)) return safeError("Tanggal mendahului transaksi induk.", 400);
    if (kind === "fine-pay") {
      if (target.status === "dibatalkan" || target.paid_rp > target.amount_rp) return safeError("Data denda perlu rekonsiliasi.", 409);
      q = [env.DB.prepare(`INSERT INTO bookkeeping_fine_payments(id,fine_id,paid_on,amount_rp,status,note,request_key,cash_transaction_id)
        VALUES(?,?,?,?,'aktif',?,?,?)`).bind("fp_" + id, reference, date, amount, note, key, cashId)];
    } else {
      if (target.status !== "aktif") return safeError("Pinjaman tidak aktif.", 409);
      q = [env.DB.prepare(`INSERT INTO bookkeeping_loan_repayments(id,loan_id,repaid_on,amount_rp,status,note,request_key,cash_transaction_id)
        VALUES(?,?,?,?,'aktif',?,?,?)`).bind("lr_" + id, reference, date, amount, note, key, cashId)];
    }
    q.push(env.DB.prepare(`INSERT INTO bookkeeping_cash_transactions(id,occurred_on,payer_id,transaction_type,category,debit_rp,credit_rp,status,note,payment_method)
       VALUES(?,?,?,? ,?, ?,0,'aktif',?,?)`).bind(cashId, date, target.payer_id, kind === "fine-pay" ? "denda_menunggu_buku" : "angsuran_pinjaman", kind === "fine-pay" ? "Denda Gorol" : "Angsuran Pinjaman", amount, note, method));
    // Payments reference the cash transaction via an immediate D1 foreign key.
    // Create cash first for both fine and loan repayments in the same atomic batch.
    q = [q[1], q[0]];
    q.push(env.DB.prepare("INSERT INTO bookkeeping_dp_cash_links(request_key,source_type,source_id,cash_transaction_id) VALUES(?,?,?,?)").bind(key, kind, kind === "fine-pay" ? "fp_" + id : "lr_" + id, cashId));
  } else return safeError("Operasi tidak tersedia.", 404);
  const resultId = kind === "fine-create" ? "fine_" + id : kind === "loan-create" ? "loan_" + id : kind === "fine-pay" ? "fp_" + id : "lr_" + id;
  q.unshift(env.DB.prepare(`INSERT INTO bookkeeping_dp_request_ledger(request_key,operation,payload_hash,result_id,cash_transaction_id)
    VALUES(?,?,?,?,?)`).bind(key, kind, payloadHash, resultId, kind === "fine-create" ? null : cashId));
  q.push(env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(), who.id, "pembukuan", kind, kind.startsWith("fine") ? "denda" : "pinjaman", reference || (kind === "fine-create" ? "fine_" : "loan_") + id, note || "Transaksi staging"));
  try {
    await env.DB.batch(q);
  } catch {
    const winner = await env.DB.prepare("SELECT operation,payload_hash,result_id,cash_transaction_id FROM bookkeeping_dp_request_ledger WHERE request_key=?").bind(key).first();
    if (winner) {
      if (winner.operation !== kind || winner.payload_hash !== payloadHash) return safeError("requestKey sudah digunakan untuk transaksi berbeda.", 409);
      return json({ ok: true, id: winner.result_id, kasId: winner.cash_transaction_id || null, mode: "staging", replayed: true }, 200);
    }
    return safeError("Transaksi ditolak: batas saldo, tahun tertutup, atau skema staging belum siap.", 409);
  }
  return json({ ok: true, id: resultId, kasId: kind === "fine-create" ? null : cashId, mode: "staging", replayed: false }, 201);
}
__name(writeDendaPinjaman, "writeDendaPinjaman");
var F4_RATE_MAP = { IURAN_BULANAN: "TARIF_BULANAN", KEBERSIHAN: "TARIF_KEBERSIHAN", KAS_LORONG: "TARIF_KAS_LORONG", ARISAN: "TARIF_ARISAN" };
async function getIuranTariffs(db) {
  const out = await db.prepare("SELECT contribution_type,amount_rp FROM bookkeeping_contribution_tariffs WHERE active=1").all();
  const rows = out.results || [], result = {};
  for (const r of rows) {
    if (!Object.hasOwn(F4_RATE_MAP, r.contribution_type) || !Number.isSafeInteger(r.amount_rp) || r.amount_rp < 0) continue;
    result[F4_RATE_MAP[r.contribution_type]] = r.amount_rp;
  }
  if (Object.keys(result).length !== 4) throw Error("Tarif D1 belum lengkap: perlu empat tarif resmi sebelum pembayaran diaktifkan.");
  return result;
}
__name(getIuranTariffs, "getIuranTariffs");
// Historical, period-effective obligations. Past months resolve to their
// original version, never to the current editing form values.
function f4IuranMonth(year, month) {
  return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-01";
}
function f4CurrentIuranMonth() {
  return new Date(Date.now()+7*3600*1000).toISOString().slice(0,7)+"-01";
}
function f4NextIuranMonth() {
  const current=f4CurrentIuranMonth();
  const dt=new Date(current+"T00:00:00Z");
  dt.setUTCMonth(dt.getUTCMonth()+1);
  return dt.toISOString().slice(0,10);
}
async function f4PeriodObligation(db,payerId,year,month) {
  const period=f4IuranMonth(year,month);
  const [historical,latest,posted]=await Promise.all([
    one(db,"SELECT qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan,effective_from FROM bookkeeping_payer_obligation_periods WHERE payer_id=? AND effective_from<=? ORDER BY effective_from DESC LIMIT 1",[payerId,period]),
    one(db,"SELECT qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan,effective_from FROM bookkeeping_payer_obligation_periods WHERE payer_id=? ORDER BY effective_from DESC LIMIT 1",[payerId]),
    one(db,`SELECT 1 AS recorded FROM bookkeeping_payment_allocations a
       JOIN bookkeeping_payments p ON p.id=a.payment_id
       WHERE a.payer_id=? AND a.period_year=? AND a.period_month=?
         AND a.status='aktif' AND p.status='aktif' LIMIT 1`,[payerId,year,month])
  ]);
  // Pembayaran lama tidak dinilai ulang. Periode tanpa catatan memakai
  // kewajiban terbaru, walaupun bulan tagihannya mendahului tanggal perubahan.
  return f4EffectiveObligation(historical,latest,posted,period);
}
// Tarif Kebersihan mengikuti bulan kewajiban, bukan tanggal pembayaran.
function f4CleaningRate(period) {
  return String(period).slice(0,7) >= "2026-12" ? 25000 : 20000;
}
function f4IuranAmounts(obligation,tariff,period) {
  return {
    IURAN_BULANAN:Number(obligation.qty_iuran_bulanan)*tariff.TARIF_BULANAN,
    KEBERSIHAN:Number(obligation.qty_kebersihan)*f4CleaningRate(period),
    KAS_LORONG:Number(obligation.qty_kas_lorong)*tariff.TARIF_KAS_LORONG,
    ARISAN:Number(obligation.qty_arisan)*tariff.TARIF_ARISAN
  };
}

// Use the same obligation revision as the payment form. A posted period keeps its historical rates.
function f4EffectiveObligation(historical, latest, posted, period) {
  if (posted || !historical || !latest) return historical;
  const changed = ["qty_iuran_bulanan", "qty_kebersihan", "qty_kas_lorong", "qty_arisan"]
    .some(key => Number(historical[key]) !== Number(latest[key]));
  return {...latest, _freezeForPayment: changed && period < latest.effective_from};
}

async function f4PaymentMonitor(db, period, yearView = false) {
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(period)) return safeError("Bulan iuran tidak valid.", 400);
  const end = f4PeriodIndex(Number(period.slice(0, 4)), Number(period.slice(5)));
  const count = yearView ? 12 : 6;
  const start = yearView ? f4PeriodIndex(Number(period.slice(0,4)),1) : end - 5;
  const months = Array.from({length: count}, (_, i) => {
    const {year, month} = f4IndexPeriod(start + i);
    return f4IuranMonth(year, month).slice(0, 7);
  });
  const periodDate = period + "-01";
  const tariff = await getIuranTariffs(db);
  const [payers, allocations, baseline] = await db.batch([
    db.prepare(`SELECT p.id,p.display_name AS nama,p.active,h.house_code AS rumah,
      o.effective_from,o.qty_iuran_bulanan,o.qty_kebersihan,o.qty_kas_lorong,o.qty_arisan
      FROM bookkeeping_payers p LEFT JOIN households h ON h.id=p.household_id
      LEFT JOIN bookkeeping_payer_obligation_periods o ON o.payer_id=p.id
      WHERE p.payer_type='warga' ORDER BY h.house_code,p.display_name,p.id,o.effective_from`),
    db.prepare(`SELECT a.payer_id,a.period_year,a.period_month,a.contribution_type,
      SUM(a.amount_rp) AS amount,MAX(CASE WHEN a.amount_rp>0 THEN p.paid_on END) AS last_paid
      FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id
      WHERE a.status='aktif' AND p.status='aktif'
        AND (a.period_year*12+a.period_month-1) BETWEEN ? AND ?
      GROUP BY a.payer_id,a.period_year,a.period_month,a.contribution_type`).bind(start,end),
    db.prepare(`SELECT MIN(printf('%04d-%02d',a.period_year,a.period_month)) AS first_month
      FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id
      WHERE a.status='aktif' AND p.status='aktif' AND a.amount_rp>0`)
  ]);
  const members = new Map();
  for (const row of payers.results) {
    if (!members.has(row.id)) members.set(row.id, {
      id:row.id, nama:row.nama, rumah:row.rumah, active:!!row.active,
      paid:{}, paidMonths:months.map(() => ({})), trend:months.map(() => 0), lastPaid:""
    });
    if (!row.effective_from) continue;
    const member = members.get(row.id);
    member.latest = row;
    if (row.effective_from <= periodDate) member.historical = row;
  }
  for (const row of allocations.results) {
    const member = members.get(row.payer_id);
    if (!member) continue;
    const index = f4PeriodIndex(row.period_year,row.period_month) - start;
    member.trend[index] += row.amount;
    member.paidMonths[index][row.contribution_type] = row.amount;
    if (index !== count - 1) continue;
    member.paid[row.contribution_type] = row.amount;
    if (row.last_paid > member.lastPaid) member.lastPaid = row.last_paid;
  }
  const today = f4CurrentIuranMonth().slice(0,7);
  const firstMonth = baseline.results[0]?.first_month || today;
  const records = Array.from(members.values(), ({historical,latest,...member}) => {
    const years = yearView ? months.map((month, index) => {
      const date = month + "-01";
      const versions = payers.results.filter(row => row.id === member.id && row.effective_from);
      const current = versions.filter(row => row.effective_from <= date).at(-1);
      const version = f4EffectiveObligation(current,latest,Object.keys(member.paidMonths[index]).length > 0,date);
      const due = version && (member.active || member.trend[index]) && month >= firstMonth
        ? f4IuranAmounts(version,tariff,month) : {};
      return {period:month,due,paid:member.paidMonths[index]};
    }) : undefined;
    const posted = Object.keys(member.paid).length > 0;
    const version = f4EffectiveObligation(historical,latest,posted,periodDate);
    const due = version && (member.active || posted) && period >= firstMonth ? f4IuranAmounts(version,tariff,period) : {};
    return {...member,due,...(yearView ? {years} : {})};
  });
  // Migrated payers can share a house. Keep each receipt with its original
  // payer, and flag ambiguous arrears before the manager follows up.
  const historicalHouses = new Set(records.filter(r => r.rumah && r.trend[count-1]>0 &&
    !Object.values(r.due).some(Boolean)).map(r => r.rumah));
  for (const record of records) {
    record.review = historicalHouses.has(record.rumah) && !record.trend[count-1] && Object.values(record.due).some(Boolean);
  }
  return json({ok:true,period,months,today,firstMonth,records,yearView});
}

async function f4ResidentStatement(db, payerId) {
  if (!payerId || payerId.length > 150) return safeError("Pilih satu warga.",400);
  const result = await db.batch([
    db.prepare(`SELECT p.id AS statement_payer_id,p.display_name AS nama,h.house_code AS rumah,p.active,m.status AS status_anggota,r.*
      FROM bookkeeping_payers p LEFT JOIN households h ON h.id=p.household_id
      LEFT JOIN resident_directory_profiles r ON r.payer_id=p.id LEFT JOIN members m ON m.id=p.member_id
      WHERE p.payer_type='warga' AND p.id=?`).bind(payerId),
    db.prepare(`SELECT id,paid_on,payment_method,amount_rp,status,description FROM bookkeeping_payments
      WHERE payer_id=? ORDER BY paid_on,rowid`).bind(payerId),
    db.prepare(`SELECT a.payment_id,p.paid_on,a.period_year,a.period_month,a.contribution_type,
      a.amount_rp,p.status AS payment_status,a.status AS allocation_status
      FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id
      WHERE p.payer_id=? AND a.payer_id=p.payer_id ORDER BY p.paid_on,p.rowid,a.period_year,a.period_month,a.contribution_type`).bind(payerId)
  ]);
  const [profile] = result[0].results;
  if (!profile) return safeError("Warga tidak ditemukan.",404);
  profile.id = profile.statement_payer_id;
  const fields = ["id","nama","rumah","active","status_tinggal","nomor_hp","keterangan","status_anggota",
    "agama","tanggal_lahir","status_perkawinan","kategori_sosial"];
  const personal = Object.fromEntries(fields.filter(key => Object.hasOwn(profile,key)).map(key => [key,profile[key]]));
  return json({ok:true,profile:personal,payments:result[1].results,allocations:result[2].results});
}

async function getIuranOutstanding(db, request) {
  const q = new URL(request.url).searchParams;
  const payerId = q.get("payerId") || "";
  const year = Number(q.get("year")), month = Number(q.get("month"));
  if (!payerId || payerId.length > 150 || !Number.isInteger(year) || year < 2e3 || year > 2200 || !Number.isInteger(month) || month < 1 || month > 12)
    return safeError("Pembayar, tahun, atau bulan tidak valid.", 400);
  const payer = await db.prepare("SELECT id,display_name,active FROM bookkeeping_payers WHERE id=?").bind(payerId).first();
  if (!payer) return safeError("Pembayar tidak ditemukan.", 404);
  // Historical outstanding remains readable even after a resident is inactive.
  const obligation = await f4PeriodObligation(db,payerId,year,month);
  if (!obligation) return safeError("Belum ada kewajiban untuk pembayar pada periode ini.",404);
  let tariff;
  try {
    tariff = await getIuranTariffs(db);
  } catch {
    return safeError("Tarif D1 belum dikonfigurasi.", 503);
  }
  const nominal=f4IuranAmounts(obligation,tariff,f4IuranMonth(year,month));
  const paid = await db.prepare(`SELECT a.contribution_type AS jenis,COALESCE(SUM(a.amount_rp),0) AS jumlah
    FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id
    WHERE a.payer_id=? AND a.period_year=? AND a.period_month=?
      AND a.status='aktif' AND p.status='aktif'
    GROUP BY a.contribution_type`).bind(payerId, year, month).all();
  const totals = Object.fromEntries((paid.results || []).map((r) => [r.jenis, Number(r.jumlah)]));
  const components = Object.entries(nominal).map(([jenis, wajibRp]) => {
    const terbayarRp = totals[jenis] || 0;
    return { jenis, wajibRp, terbayarRp, sisaRp: Math.max(0, wajibRp - terbayarRp), kelebihanRp: Math.max(0, terbayarRp - wajibRp) };
  });
  return json({
    ok: true,
    payerId,
    nama: payer.display_name,
    tahun: year,
    bulan: month,
    komponen: components,
    totalSisaRp: components.reduce((s, c) => s + c.sisaRp, 0),
    catatan: "Sisa kewajiban dihitung dari alokasi aktif. Belum otomatis menjadi talangan."
  });
}
__name(getIuranOutstanding, "getIuranOutstanding");

function f4PeriodIndex(year,month){return Number(year)*12+Number(month)-1;}
function f4IndexPeriod(index){return {year:Math.floor(index/12),month:index%12+1};}
function f4SuggestIuranPeriod({current,versions,allocations,tariff,globalStartIndex}){
  // The 2000 migration baseline is not an actual start of billing.
  const today=f4PeriodIndex(current.year,current.month),oldest=today-47;
  const relevant=allocations.filter(x=>Number.isInteger(x.period_year)&&Number.isInteger(x.period_month)
    &&x.period_month>=1&&x.period_month<=12&&f4PeriodIndex(x.period_year,x.period_month)>=oldest);
  const indexes=relevant.map(x=>f4PeriodIndex(x.period_year,x.period_month));
  const versionsAsc=[...versions].sort((a,b)=>String(a.effective_from).localeCompare(String(b.effective_from)));
  const first=versionsAsc[0]?.effective_from;
  const firstIndex=first?f4PeriodIndex(Number(first.slice(0,4)),Number(first.slice(5,7))):today;
  // Start of the program comes from the first active recorded iuran
  // allocation anywhere, not from a fictitious year-2000 migration baseline.
  // This detects a missing September even when a payer only paid October.
  const knownStart=Number.isInteger(globalStartIndex)?globalStartIndex:today;
  const start=Math.max(oldest,firstIndex,Math.min(today,knownStart,...indexes));
  const stop=Math.max(today+1,indexes.length?Math.max(...indexes)+1:today+1,firstIndex);
  const paid=new Map(),recordedPeriods=new Set();
  for(const item of relevant){
    const periodIndex=f4PeriodIndex(item.period_year,item.period_month);
    const key=periodIndex+':'+String(item.contribution_type);
    paid.set(key,(paid.get(key)||0)+Number(item.amount_rp||0));
    recordedPeriods.add(periodIndex);
  }
  let lastLunas=null,previousPaid=false;
  for(let index=start;index<=stop&&index<start+62;index++){
    const date=f4IndexPeriod(index),period=f4IuranMonth(date.year,date.month);
    const historical=versionsAsc.filter(x=>String(x.effective_from)<=period).at(-1);
    if(!historical)continue;
    const version=recordedPeriods.has(index)?historical:versionsAsc.at(-1);
    const entries=Object.entries(f4IuranAmounts(version,tariff,period));
    if(!entries.some(([,due])=>due>0))continue;
    const paidHere=entries.reduce((sum,[kind])=>sum+(paid.get(index+':'+kind)||0),0);
    const remainingRp=entries.reduce((sum,[kind,due])=>sum+Math.max(0,due-(paid.get(index+':'+kind)||0)),0);
    if(remainingRp>0)return {...date,period,remainingRp,previousPaid,lastLunas,
      reason:paidHere>0?'sebagian':index<today?'tunggakan':index>today?'berikutnya':'bulan_ini'};
    if(paidHere>0){previousPaid=true;lastLunas=period;}
  }
  return {period:null,reason:'tanpa_kewajiban'};
}
async function getIuranSuggestedPeriod(db,request){
  const payerId=new URL(request.url).searchParams.get('payerId')||'';
  if(!payerId||payerId.length>150)return safeError('Pembayar tidak valid.',400);
  const payer=await db.prepare('SELECT id,active FROM bookkeeping_payers WHERE id=?').bind(payerId).first();
  if(!payer||Number(payer.active)!==1)return safeError('Pembayar tidak ditemukan atau tidak aktif.',404);
  const now=f4CurrentIuranMonth(),current={year:Number(now.slice(0,4)),month:Number(now.slice(5,7))};
  const [history,versions,tariff,firstActivity]=await Promise.all([
    db.prepare(`SELECT a.period_year,a.period_month,a.contribution_type,COALESCE(SUM(a.amount_rp),0) AS amount_rp
      FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id
      WHERE a.payer_id=? AND a.status='aktif' AND p.status='aktif'
        AND a.period_year BETWEEN ? AND ?
      GROUP BY a.period_year,a.period_month,a.contribution_type`)
      .bind(payerId,current.year-4,current.year+5).all(),
    db.prepare(`SELECT effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan
      FROM bookkeeping_payer_obligation_periods WHERE payer_id=? ORDER BY effective_from`).bind(payerId).all(),
    getIuranTariffs(db),
    db.prepare(`SELECT MIN(a.period_year*12+a.period_month-1) AS first_month
      FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id
      WHERE a.status='aktif' AND p.status='aktif'
      AND a.period_year BETWEEN ? AND ?
      AND (a.period_year*12+a.period_month-1)<=?`)
      .bind(current.year-2,current.year,f4PeriodIndex(current.year,current.month)).first()
  ]);
  const entries=versions.results||[];
  if(!entries.length)return safeError('Belum ada kewajiban pembayar.',404);
  const selection=f4SuggestIuranPeriod({current,versions:entries,
    allocations:(history.results||[]).map(x=>({...x,period_year:Number(x.period_year),period_month:Number(x.period_month)})),
    globalStartIndex:firstActivity?.first_month==null?null:Number(firstActivity.first_month),tariff});
  return json({ok:true,source:'cloudflare-d1',payerId,...selection});
}
__name(getIuranSuggestedPeriod,"getIuranSuggestedPeriod");

async function f4IuranFineDue(db,payerId,date){
 const result=await db.prepare(`SELECT id,event_on,fine_type,amount_rp,paid_rp,status
  FROM bookkeeping_fines WHERE payer_id=? AND event_on<=?
  AND status NOT IN ('dibatalkan','batal') ORDER BY event_on,id LIMIT 101`).bind(payerId,date).all();
 const rows=result.results||[];
 if(rows.length>100)throw Error("Denda terlalu banyak; periksa secara manual.");
 const open=[];
 for(const row of rows){
  const amount=Number(row.amount_rp),paid=Number(row.paid_rp),status=String(row.status||"");
  if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(paid)||paid<0||paid>amount||
     (status==="lunas"&&paid!==amount)||(status==="belum"&&paid>=amount)||
     !["belum","lunas","sebagian"].includes(status))
    throw Error("Denda belum konsisten; periksa riwayat denda sebelum menyimpan iuran.");
  if(paid<amount)open.push({id:row.id,tanggal:row.event_on,jenis:row.fine_type,
    sisaRp:amount-paid,paidRp:paid,amountRp:amount});
 }
 return open;
}
__name(f4IuranFineDue,"f4IuranFineDue");
async function getIuranFineDue(db,request){
 const q=new URL(request.url).searchParams,payerId=q.get("payerId")||"",date=q.get("tanggal")||"";
 if(!payerId||payerId.length>150||!validDateOnly(date))return safeError("Pembayar dan tanggal diperlukan.",400);
 try{
  const data=await f4IuranFineDue(db,payerId,date);
  return json({ok:true,data,totalDendaRp:data.reduce((n,row)=>n+row.sisaRp,0)});
 }catch(e){return safeError(e.message||"Denda perlu direkonsiliasi.",409)}
}
__name(getIuranFineDue,"getIuranFineDue");
async function createIuranPayment(request, env, who) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.IURAN_WRITE_ENABLED !== "true") return safeError("Pencatatan iuran D1 belum diaktifkan.", 503);
  let d;
  try {
    d = await requestJson(request);
  } catch {
    return safeError("Format pembayaran tidak valid.", 400);
  }
  const key = String(d.requestKey || ""), payerId = String(d.payerId || ""), date = String(d.tanggal || ""), method = String(d.metode || ""), note = String(d.catatan || "").trim();
  const sum = Number(d.jumlahRp), items = d.alokasi;
  const deferredCleaning=d.kebersihanSusulan===true;
  const fineItems=Array.isArray(d.denda)?d.denda:[];
  if(fineItems.length>100||fineItems.some(x=>!x||typeof x.id!=="string"||x.id.length>150||!Number.isSafeInteger(x.nominal)||x.nominal<=0))
    return safeError("Rincian denda otomatis tidak valid.",400);
  const totalFineRp=fineItems.reduce((n,x)=>n+x.nominal,0);
  if(!Number.isSafeInteger(totalFineRp))return safeError("Jumlah alokasi denda tidak valid.",400);
  const settleAdvanceId = String(d.settleAdvanceId||"");
  if(settleAdvanceId&&!/^adv_[a-f0-9-]{36}$/i.test(settleAdvanceId))return safeError("Referensi Talangan tidak valid.",400);
  if (!/^[a-f0-9-]{36}$/i.test(key) || payerId.length < 1 || payerId.length > 150 || !validDateOnly(date) || !validRupiah(sum) || !["Cash", "QRIS", "Transfer Mandiri"].includes(method) || note.length > 500 || !Array.isArray(items) || items.length < 1 || items.length > 60) return safeError("Data pembayaran tidak valid.", 400);
  const allowed = ["IURAN_BULANAN", "KEBERSIHAN", "KAS_LORONG", "ARISAN"];
  const deferredKinds=d.komponenSusulan===undefined?[]:d.komponenSusulan;
  if(!Array.isArray(deferredKinds)||deferredKinds.length>=allowed.length||new Set(deferredKinds).size!==deferredKinds.length||deferredKinds.some(k=>!allowed.includes(k))||(deferredKinds.length&&deferredCleaning))
    return safeError("Pilihan komponen susulan tidak valid.",400);
  const explicitDeferred=deferredKinds.length>0;
  const types = /* @__PURE__ */ new Set(), periods = /* @__PURE__ */ new Set();
  let total = 0;
  for (const a of items) {
    if (!a || !Number.isInteger(a.tahun) || a.tahun < 2e3 || a.tahun > 2200 || !Number.isInteger(a.bulan) || a.bulan < 1 || a.bulan > 12 || !allowed.includes(a.jenis) || !Number.isSafeInteger(a.nominal) || a.nominal < 0) return safeError("Rincian alokasi iuran tidak valid.", 400);
    const k = a.tahun + ":" + a.bulan + ":" + a.jenis;
    if (types.has(k)) return safeError("Rincian bulan dan komponen ganda.", 400);
    types.add(k);
    periods.add(a.tahun + ":" + a.bulan);
    total += a.nominal;
    if (!Number.isSafeInteger(total)) return safeError("Jumlah terlalu besar.", 400);
  }
  if (total+totalFineRp !== sum) return safeError("Total alokasi Iuran dan Denda tidak sama dengan uang diterima.", 400);
  const iuranHash = await tokenHash(JSON.stringify({ payerId, date, method, note, sum, ...(deferredCleaning?{kebersihanSusulan:true}:{}), ...(explicitDeferred?{komponenSusulan:deferredKinds.slice().sort()}:{}), ...(settleAdvanceId?{settleAdvanceId}:{}), alokasi: items.map((a) => ({ tahun: a.tahun, bulan: a.bulan, jenis: a.jenis, nominal: a.nominal })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), ...(fineItems.length?{denda:fineItems.map(x=>({id:x.id,nominal:x.nominal})).sort((a,b)=>a.id.localeCompare(b.id))}:{}) }));
  const old = await env.DB.prepare("SELECT payment_id,payload_hash FROM bookkeeping_payment_request_keys WHERE request_key=?").bind(key).first();
  if (old) {
    if (!old.payload_hash || old.payload_hash !== iuranHash) return safeError("requestKey iuran sudah digunakan atau berasal dari data lama tanpa fingerprint.", 409);
    const existing = await env.DB.prepare("SELECT status FROM bookkeeping_payments WHERE id=?").bind(old.payment_id).first();
    if (existing?.status !== "aktif") return safeError("RequestKey sudah dibatalkan. Buat pembayaran baru sesudah pemeriksaan.", 409);
    return json({ ok: true, idPembayaran: old.payment_id, duplikat: true });
  }
  // Explicit Talangan reference is verified server-side; never silently settle
  // an unrelated advance, never allow >1 active advance in one payment.
  const activeAdvances=await env.DB.prepare(`SELECT a.id,a.advanced_on,a.description,a.amount_rp,a.reimbursed_rp,
   (SELECT COALESCE(SUM(r.amount_rp),0) FROM bookkeeping_advance_repayments r
     WHERE r.advance_id=a.id AND r.status='aktif') AS repaid
   FROM bookkeeping_advances a WHERE a.payer_id=? AND a.status='aktif'
     AND a.amount_rp>COALESCE(a.reimbursed_rp,0) LIMIT 3`).bind(payerId).all();
  const advancing=activeAdvances.results||[];
  if(advancing.length>1)return safeError("Terdapat lebih dari satu Talangan aktif. Periksa rekonsiliasi dahulu.",409);
  if(advancing.length&&!settleAdvanceId)return safeError("Talangan aktif: pembayaran Iuran harus menyertakan referensi Talangan yang cocok.",409);
  if(!advancing.length&&settleAdvanceId)return safeError("Referensi Talangan sudah dilunasi atau tidak aktif.",409);
  const activeAdvance=advancing[0]||null;
  if(activeAdvance&&(activeAdvance.id!==settleAdvanceId||
      Number(activeAdvance.reimbursed_rp)!==Number(activeAdvance.repaid)||
      !/^\[Periode (20\d\d)-(0[1-9]|1[0-2])\]/.test(String(activeAdvance.description||""))||
      date<activeAdvance.advanced_on))
    return safeError("Talangan belum dapat dipasangkan otomatis: identitas, periode, tanggal atau jurnal tidak cocok.",409);

  try {
    await getIuranTariffs(env.DB);
  } catch {
    return safeError("Tarif iuran D1 belum dikonfigurasi dengan lengkap.", 503);
  }
  const tariff = await getIuranTariffs(env.DB);
  const requiredByPeriod=new Map(),unrecordedVersions=new Map();
  for(const period of periods){
    const [yr,mo]=period.split(":").map(Number);
    const version=await f4PeriodObligation(env.DB,payerId,yr,mo);
    if(!version)return safeError("Pembayar belum memiliki kewajiban pada "+mo+"/"+yr+".",409);
    const amounts=f4IuranAmounts(version,tariff,f4IuranMonth(yr,mo));
    if(Object.values(amounts).some(v=>!Number.isSafeInteger(v)||v<0))
      return safeError("Kewajiban periode "+mo+"/"+yr+" tidak valid.",503);
    requiredByPeriod.set(period,amounts);
    if(version._freezeForPayment)unrecordedVersions.set(period,version);
  }
  const submitted = new Map(items.map((a) => [a.tahun + ":" + a.bulan + ":" + a.jenis, a.nominal]));
  const years = [...new Set(items.map((a) => a.tahun))];
  const paidRows = await env.DB.prepare(`SELECT a.period_year,a.period_month,a.contribution_type,
       COALESCE(SUM(a.amount_rp),0) AS paid_rp
    FROM bookkeeping_payment_allocations a
    JOIN bookkeeping_payments p ON p.id=a.payment_id
    WHERE a.payer_id=? AND a.status='aktif' AND p.status='aktif'
      AND a.period_year IN (${years.map(() => "?").join(",")})
    GROUP BY a.period_year,a.period_month,a.contribution_type`).bind(payerId, ...years).all();
  const paidByKey = new Map((paidRows.results || []).map((r) => [
    r.period_year + ":" + r.period_month + ":" + r.contribution_type,
    Number(r.paid_rp)
  ]));
  const orderedPeriods=[...periods].sort((a,b)=>{
    const [ay,am]=a.split(":").map(Number),[by,bm]=b.split(":").map(Number);
    return ay*12+am-(by*12+bm);
  });
  let availableCleanRp=0;
  for(const period of orderedPeriods){
    const required=requiredByPeriod.get(period);
    for(const kind of allowed){
      const prior=paidByKey.get(period+":"+kind)??0,due=required[kind]-prior;
      if(!Number.isSafeInteger(prior)||prior<0||due<0)
        return safeError("Riwayat kewajiban tidak konsisten.",409);
      if(kind==="KEBERSIHAN")availableCleanRp+=due;
    }
  }
  let availableFines;
  try{availableFines=await f4IuranFineDue(env.DB,payerId,date)}
  catch(e){return safeError(e.message||"Denda belum dapat dihitung.",409)}
  const fineTarget=Math.min(availableCleanRp,availableFines.reduce((sum,x)=>sum+x.sisaRp,0));
  if(explicitDeferred&&(activeAdvance||availableFines.some(x=>Number(x.sisaRp)>0)))
    return safeError("Komponen susulan tidak tersedia selama ada Denda atau Talangan aktif.",409);
  if(deferredCleaning&&(orderedPeriods.length!==1||orderedPeriods[0]!=="2026:12"||availableCleanRp<=0||fineTarget>0||activeAdvance))
    return safeError("Kebersihan susulan hanya untuk Desember 2026 tanpa Denda atau Talangan aktif.",409);
  const expectedFines=[];
  let fineRemaining=fineTarget;
  for(const fine of availableFines){
    if(!fineRemaining)break;
    const nominal=Math.min(fine.sisaRp,fineRemaining);
    expectedFines.push({...fine,nominal});fineRemaining-=nominal;
  }
  if(fineTarget!==totalFineRp||expectedFines.length!==fineItems.length||
     expectedFines.some((x,i)=>x.id!==fineItems[i].id||x.nominal!==fineItems[i].nominal))
    return safeError("Rincian denda berubah. Muat ulang tagihan sebelum menyimpan.",409);
  let cleanRedirect=fineTarget;
  for(const period of orderedPeriods){
    const [year,month]=period.split(":").map(Number),required=requiredByPeriod.get(period);
    for(const kind of allowed){
      const key2=year+":"+month+":"+kind,amount=submitted.get(key2)??0,prior=paidByKey.get(key2)??0,due=required[kind]-prior;
      if(explicitDeferred){
        if(amount!==(deferredKinds.includes(kind)?0:due))
          return safeError("Alokasi tidak sesuai pilihan komponen yang dibayar atau ditunda.",409);
        continue;
      }
      if(kind==="KEBERSIHAN"){
        const moved=Math.min(due,cleanRedirect);cleanRedirect-=moved;
        if(deferredCleaning){
          if(amount!==0)return safeError("Kebersihan susulan belum boleh dialokasikan.",409);
        }else if(amount!==due-moved)return safeError("Porsi Kebersihan harus dialihkan ke Denda lebih dahulu.",409);
      }else if(kind==="KAS_LORONG"){
        if(deferredCleaning&&amount!==due)return safeError("Kas Lorong harus lunas saat Kebersihan dibayar menyusul.",409);
        if(amount>due)return safeError("Pembayaran Kas Lorong melebihi sisa kewajiban.",409);
      }else if(amount!==due){
        return safeError("Iuran Bulanan dan Arisan wajib dibayar sesuai sisa periode.",409);
      }
    }
  }
  if(cleanRedirect!==0)return safeError("Pengalihan Denda belum seimbang.",409);
  if(totalFineRp>0&&env.DENDA_PINJAMAN_WRITE_ENABLED!=="true")
    return safeError("Pembayaran denda otomatis belum diaktifkan; Iuran belum disimpan.",503);
  if(sum-totalFineRp<=0)return safeError("Pembayaran hanya untuk Denda harus melalui menu Denda.",409);
  let talanganRepayRp=0;
  if(activeAdvance){
    const match=String(activeAdvance.description||"").match(/^\[Periode (20\d\d)-(0[1-9]|1[0-2])\]/);
    const periodYear=Number(match[1]),periodMonth=Number(match[2]);
    const forPeriod=items.filter(x=>x.tahun===periodYear&&x.bulan===periodMonth);
    const iuranCovered=forPeriod.filter(x=>["IURAN_BULANAN","KEBERSIHAN"].includes(x.jenis))
      .reduce((v,x)=>v+x.nominal,0);
    talanganRepayRp=Number(activeAdvance.amount_rp)-Number(activeAdvance.reimbursed_rp);
    const required=requiredByPeriod.get(periodYear+":"+periodMonth);
    // Only the full outstanding RT/Kebersihan portion for this exact month
    // can settle the matching advance; never use Arisan or Kas Lorong funds.
    if(!Number.isSafeInteger(talanganRepayRp)||talanganRepayRp<=0||
       iuranCovered!==talanganRepayRp||!required)
      return safeError("Periode atau nilai pelunasan Talangan tidak cocok dengan Iuran/Kebersihan. Transaksi ditolak.",409);
    if(env.TALANGAN_WRITE_ENABLED!=="true")return safeError("Pelunasan Talangan belum aktif.",503);
  }
  const payer = await env.DB.prepare("SELECT id,household_id,active FROM bookkeeping_payers WHERE id=?").bind(payerId).first();
  if (!payer || payer.active !== 1) return safeError("Pembayar tidak aktif atau tidak ditemukan.", 404);
  const periodYears = [.../* @__PURE__ */ new Set([Number(date.slice(0, 4)), ...items.map((x) => x.tahun)])];
  const locks = await env.DB.prepare(`SELECT fiscal_year FROM bookkeeping_year_archives WHERE fiscal_year IN (${periodYears.map(() => "?").join(",")}) AND status IN ('ditutup','terkunci','final') LIMIT 1`).bind(...periodYears).first();
  if (locks) return safeError("Tahun transaksi atau periode iuran sudah ditutup.", 409);
  const id = "pay-" + crypto.randomUUID(), cashId = "cash-" + crypto.randomUUID();
  const q = [
    env.DB.prepare("INSERT INTO bookkeeping_payments(id,payer_id,household_id,paid_on,received_on,amount_rp,payment_method,description,status) VALUES(?,?,?,?,?,?,?,?,'aktif')").bind(id, payer.id, payer.household_id, date, date, sum-totalFineRp, method, (totalFineRp?((note?note+" • ":"")+"Denda "+totalFineRp+" dialihkan dari Kebersihan; diterima "+sum):note)),
    env.DB.prepare("INSERT INTO bookkeeping_payment_request_keys(request_key,payment_id,payload_hash) VALUES(?,?,?)").bind(key, id, iuranHash)
  ];
  // Saat periode tanpa pembayaran memakai aturan terbaru yang lebih baru dari
  // periode tagihannya, bekukan versi kewajiban pada bulan transaksi pertama.
  // Masukkan dalam batch pembayaran yang sama: tidak ada snapshot yatim.
  const newPeriodSnapshots=[];
  for(const period of orderedPeriods){
    const version=unrecordedVersions.get(period);
    if(!version||allowed.some(kind=>paidByKey.has(period+":"+kind)))continue;
    const [year,month]=period.split(":").map(Number);
    newPeriodSnapshots.push({year,month,period:f4IuranMonth(year,month),values:version});
  }
  if(newPeriodSnapshots.length){
    const earliest=newPeriodSnapshots.map(x=>x.period).sort()[0];
    const latestDate=(await one(env.DB,
      "SELECT MAX(effective_from) AS effective_from FROM bookkeeping_payer_obligation_periods WHERE payer_id=?",[payerId]))?.effective_from;
    // Jaga periode SUDAH tercatat yang berada di antara bulan snapshot baru
    // dan versi aturan terkini agar perubahan terdahulu tidak merembet.
    const paidPeriods=await list(env.DB,`SELECT DISTINCT a.period_year AS year,a.period_month AS month
      FROM bookkeeping_payment_allocations a
      JOIN bookkeeping_payments p ON p.id=a.payment_id
      WHERE a.payer_id=? AND a.status='aktif' AND p.status='aktif'
        AND (a.period_year*12+a.period_month-1)>?
        AND (a.period_year*12+a.period_month-1)<?
      ORDER BY a.period_year,a.period_month LIMIT 500`,[
        payerId,f4PeriodIndex(Number(earliest.slice(0,4)),Number(earliest.slice(5,7))),
        f4PeriodIndex(Number(latestDate.slice(0,4)),Number(latestDate.slice(5,7)))
      ]);
    if(paidPeriods.length===500)return safeError("Terlalu banyak periode berbayar untuk direkonsiliasi otomatis.",409);
    for(const paidPeriod of paidPeriods){
      const monthText=f4IuranMonth(paidPeriod.year,paidPeriod.month);
      const historical=await one(env.DB,
        "SELECT qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan FROM bookkeeping_payer_obligation_periods WHERE payer_id=? AND effective_from<=? ORDER BY effective_from DESC LIMIT 1",
        [payerId,monthText]);
      if(historical)q.push(env.DB.prepare(`INSERT OR IGNORE INTO bookkeeping_payer_obligation_periods
         (payer_id,effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan,created_by)
         VALUES(?,?,?,?,?,?,?)`).bind(payerId,monthText,
           historical.qty_iuran_bulanan,historical.qty_kebersihan,historical.qty_kas_lorong,historical.qty_arisan,who.id));
    }
    for(const snapshot of newPeriodSnapshots){
      const value=snapshot.values;
      q.push(env.DB.prepare(`INSERT INTO bookkeeping_payer_obligation_periods
        (payer_id,effective_from,qty_iuran_bulanan,qty_kebersihan,qty_kas_lorong,qty_arisan,created_by)
        VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(payer_id,effective_from) DO UPDATE SET
        qty_iuran_bulanan=excluded.qty_iuran_bulanan,qty_kebersihan=excluded.qty_kebersihan,
        qty_kas_lorong=excluded.qty_kas_lorong,qty_arisan=excluded.qty_arisan,
        created_by=excluded.created_by`).bind(payerId,snapshot.period,
          value.qty_iuran_bulanan,value.qty_kebersihan,value.qty_kas_lorong,value.qty_arisan,who.id));
    }
  }
  for (const a of items) q.push(env.DB.prepare("INSERT INTO bookkeeping_payment_allocations(id,payment_id,payer_id,period_year,period_month,contribution_type,amount_rp,status) VALUES(?,?,?,?,?,?,?,'aktif')").bind("alloc-" + crypto.randomUUID(), id, payer.id, a.tahun, a.bulan, a.jenis, a.nominal));
  // Saldo Kas Warga hanya mencatat porsi KAS_LORONG. Komponen Iuran Bulanan,
  // Kebersihan, dan Arisan dicatat dalam alokasi administrasi, bukan debit Kas Warga.
  // Jangan mencatat Rp keseluruhan sebagai Kas karena akan menggandakan dana RT/Arisan.
  const kasLorongRp = items.filter((a) => a.jenis === "KAS_LORONG").reduce((total, a) => total + a.nominal, 0);
  if (kasLorongRp > 0) {
    q.push(env.DB.prepare("INSERT INTO bookkeeping_cash_transactions(id,occurred_on,payer_id,household_id,transaction_type,category,debit_rp,credit_rp,status,note,source_payment_id,payment_method) VALUES(?,?,?,?,?,'Kas Lorong',?,0,'aktif',?,?,?)").bind(cashId, date, payer.id, payer.household_id, "iuran", kasLorongRp, note, id, method));
  }
  // Pembayaran Denda diambil dari porsi Kebersihan dan disimpan satu batch dengan Iuran.
  for(const fine of expectedFines){
    const fpId="fp_"+crypto.randomUUID(),fineCashId="cash-"+crypto.randomUUID(),fineKey=crypto.randomUUID();
    const fineNote="[IURAN_AUTO:"+id+":"+fine.paidRp+"] Dari Kebersihan";
    const fineHash=await tokenHash(JSON.stringify({kind:"fine-pay",paymentId:id,fineId:fine.id,nominal:fine.nominal}));
    q.push(env.DB.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM bookkeeping_fines WHERE id=? AND payer_id=? AND paid_rp=? AND status NOT IN ('dibatalkan','batal')) THEN 1 ELSE json_extract('invalid-fine-state','$') END AS checked").bind(fine.id,payerId,fine.paidRp));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_dp_request_ledger(request_key,operation,payload_hash,result_id,cash_transaction_id) VALUES(?,'fine-pay',?,?,?)").bind(fineKey,fineHash,fpId,fineCashId));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_cash_transactions(id,occurred_on,payer_id,transaction_type,category,debit_rp,credit_rp,status,note,payment_method) VALUES(?,?,?,'denda_menunggu_buku','Denda Gorol',?,0,'aktif',?,?)").bind(fineCashId,date,payerId,fine.nominal,fineNote,method));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_fine_payments(id,fine_id,paid_on,amount_rp,status,note,request_key,cash_transaction_id) VALUES(?,?,?,?,'aktif',?,?,?)").bind(fpId,fine.id,date,fine.nominal,fineNote,fineKey,fineCashId));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_dp_cash_links(request_key,source_type,source_id,cash_transaction_id) VALUES(?,'fine-pay',?,?)").bind(fineKey,fpId,fineCashId));
    q.push(env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,after_json) VALUES(?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),who.id,"pembukuan","fine_via_iuran","bookkeeping_fine_payments",fpId,JSON.stringify({paymentId:id,amountRp:fine.nominal,source:"kebersihan"})));
  }
  // Keep the repayment journal link for audit/FK integrity; the effective cash view
  // excludes verified advance repayments made before the 14-day cutoff.
  if(activeAdvance){
    const repayId="ar_"+crypto.randomUUID(),cashRepay="ac_"+crypto.randomUUID(),repayKey="iuran_"+id;
    const noteRepay="Penggantian Talangan "+activeAdvance.id+" melalui Iuran "+id;
    const repayHash=await tokenHash(JSON.stringify({advanceId:activeAdvance.id,paymentId:id,amount:talanganRepayRp}));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_advance_request_ledger(request_key,operation,payload_hash,result_id,cash_transaction_id) VALUES(?,'advance-repay',?,?,?)")
      .bind(repayKey,repayHash,repayId,cashRepay));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_cash_transactions(id,occurred_on,payer_id,transaction_type,category,debit_rp,credit_rp,status,note,payment_method) VALUES(?,?,?,'pelunasan_talangan','Pelunasan Talangan',0,?,'aktif',?,?)")
      .bind(cashRepay,date,payerId,talanganRepayRp,noteRepay,method));
    q.push(env.DB.prepare("INSERT INTO bookkeeping_advance_repayments(id,advance_id,repaid_on,amount_rp,status,note,request_key,cash_transaction_id) VALUES(?,?,?,?,'aktif',?,?,?)")
      .bind(repayId,activeAdvance.id,date,talanganRepayRp,noteRepay,repayKey,cashRepay));
  }
  q.push(env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,after_json) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(), who.id, "pembukuan", "create_iuran", "bookkeeping_payments", id, JSON.stringify({ tanggal: date, jumlahRp: sum, alokasi: items.length, ...(deferredCleaning?{kebersihanSusulan:true,sisaKebersihanRp:availableCleanRp}:{}), ...(explicitDeferred?{komponenSusulan:deferredKinds.slice().sort()}: {}) })));
  try {
    await env.DB.batch(q);
  } catch (e) {
    const existing = await env.DB.prepare("SELECT payment_id,payload_hash FROM bookkeeping_payment_request_keys WHERE request_key=?").bind(key).first();
    if (existing) {
      if (!existing.payload_hash || existing.payload_hash !== iuranHash) return safeError("requestKey iuran sudah digunakan untuk data berbeda.", 409);
      const paid = await env.DB.prepare("SELECT status FROM bookkeeping_payments WHERE id=?").bind(existing.payment_id).first();
      if (paid?.status !== "aktif") return safeError("Pembayaran sudah dibatalkan.", 409);
      return json({ ok: true, idPembayaran: existing.payment_id, duplikat: true });
    }
    return safeError("Gagal mencatat iuran secara utuh. Tidak ada transaksi parsial yang disimpan.", 409);
  }
  return json({ ok: true, idPembayaran: id, totalDiterima: sum, iuranRp:sum-totalFineRp, dendaDibayarRp:totalFineRp, periode: [...periods].sort(), alokasi: items.length }, 201);
}
__name(createIuranPayment, "createIuranPayment");

function f4BatchType(x){return ['kas_lorong','denda_gorol'].includes(x)?x:null}
function f4BatchStage(x){return ['setoran_rt','arisan','susulan'].includes(x)?x:null}
async function f4BatchSources(db,type,year,month,ids,queue=false,asOf=''){
 const params=[], placeholders=ids&&ids.length?' AND S.id IN ('+ids.map(()=>'?').join(',')+')':'';
 let sql;
 if(type==='kas_lorong'){
  sql="SELECT a.id AS id,a.amount_rp AS amount,p.id AS payment_id,p.paid_on AS date,p.payment_method AS method,a.period_year AS source_year,a.period_month AS source_month,"+
  " COALESCE(bp.display_name,'') AS name,COALESCE(h.house_code,'') AS house,"+
  " (SELECT COUNT(*) FROM bookkeeping_kas_batch_items bi WHERE bi.category='kas_lorong' AND bi.source_id=a.id AND bi.status='aktif') AS posted,"+
  " (SELECT COUNT(*) FROM bookkeeping_allocation_details old WHERE old.allocation_id=a.id) AS previousPosting"+
  " FROM bookkeeping_payment_allocations a JOIN bookkeeping_payments p ON p.id=a.payment_id"+
  " LEFT JOIN bookkeeping_payers bp ON bp.id=p.payer_id LEFT JOIN households h ON h.id=COALESCE(p.household_id,bp.household_id)"+
  " WHERE a.status='aktif' AND p.status='aktif' AND a.contribution_type='KAS_LORONG' AND a.amount_rp>0"+
  (queue?" AND p.paid_on<=?":" AND a.period_year=? AND a.period_month=?")+
  (queue&&!ids?" AND NOT EXISTS (SELECT 1 FROM bookkeeping_kas_batch_items bi WHERE bi.category='kas_lorong' AND bi.source_id=a.id AND bi.status='aktif')":"")+
  " AND p.id LIKE 'pay-%' AND NOT EXISTS (SELECT 1 FROM bookkeeping_allocation_details old WHERE old.allocation_id=a.id)"+
  (ids&&ids.length?' AND a.id IN ('+ids.map(()=>'?').join(',')+')':'')+" ORDER BY p.paid_on,a.id LIMIT 500";
  params.push(...(queue?[asOf]:[year,month]),...(ids||[]));
 }else{
  sql="SELECT c.id AS id,c.debit_rp AS amount,c.occurred_on AS date,c.payment_method AS method,"+
  " COALESCE(bp.display_name,'') AS name,COALESCE(h.house_code,'') AS house,"+
  " (SELECT COUNT(*) FROM bookkeeping_kas_batch_items bi WHERE bi.category='denda_gorol' AND bi.source_id=c.id AND bi.status='aktif') AS posted"+
  " FROM bookkeeping_cash_transactions c LEFT JOIN bookkeeping_payers bp ON bp.id=c.payer_id LEFT JOIN households h ON h.id=bp.household_id"+
  " WHERE c.status='aktif' AND c.debit_rp>0 AND c.credit_rp=0 AND"+
  " c.transaction_type='denda_menunggu_buku'"+
  (queue?" AND c.occurred_on<=?":" AND substr(c.occurred_on,1,7)=?")+
  (queue&&!ids?" AND NOT EXISTS (SELECT 1 FROM bookkeeping_kas_batch_items bi WHERE bi.category='denda_gorol' AND bi.source_id=c.id AND bi.status='aktif')":"")+
  (ids&&ids.length?' AND c.id IN ('+ids.map(()=>'?').join(',')+')':'')+" ORDER BY c.occurred_on,c.id LIMIT 500";
  params.push(queue?asOf:String(year)+'-'+String(month).padStart(2,'0'),...(ids||[]));
 }
 return (await db.prepare(sql).bind(...params).all()).results||[];
}
async function f4BatchRead(db,request){
 const q=new URL(request.url).searchParams,type=f4BatchType(q.get('category')||'kas_lorong');
 const year=Number(q.get('year')),month=Number(q.get('month')),scope=q.get('scope')||'';
 if(!type||!Number.isInteger(year)||year<2020||year>2100||!Number.isInteger(month)||month<1||month>12)return safeError('Pilih jenis dan bulan yang valid.',400);
 const period=String(year)+'-'+String(month).padStart(2,'0');
 const groupMap=(x,labels)=>({idBatch:x.id,category:x.category,tanggalPembukuan:x.booked_on,keterangan:f4CashDisplayNote({id:x.cash_transaction_id,transaction_type:x.category==='denda_gorol'?'batch_denda_gorol':'batch_kas_lorong',note:x.description},labels),jumlahPembayaran:x.item_count,nominal:x.amount_rp,tahap:x.stage,status:x.status});
 const groupLabels=groups=>f4CashDisplayLabels(db,groups.map(x=>({id:x.cash_transaction_id,transaction_type:x.category==='denda_gorol'?'batch_denda_gorol':'batch_kas_lorong'})));
 if(scope==='history'){
  const groups=await db.prepare("SELECT id,category,stage,booked_on,description,amount_rp,item_count,status,cash_transaction_id FROM bookkeeping_kas_batches WHERE substr(booked_on,1,7)=? ORDER BY booked_on DESC,created_at DESC LIMIT 500").bind(period).all();
  if((groups.results||[]).length>=500)return safeError('Riwayat batch mencapai batas 500.',409);
  const labels=await groupLabels(groups.results||[]);
  return json({ok:true,data:{scope:'history',batches:(groups.results||[]).map(x=>groupMap(x,labels))}});
 }
 if(scope==='queue'){
  const asOf=String(q.get('asOf')||'');
  if(!validDateOnly(asOf)||asOf.slice(0,7)!==period)return safeError('Tanggal penerimaan tidak valid.',400);
  const [data,done]=await Promise.all([f4BatchSources(db,type,year,month,null,true,asOf),
   db.prepare("SELECT COALESCE(SUM(item_count),0) AS qty,COALESCE(SUM(amount_rp),0) AS amount FROM bookkeeping_kas_batches WHERE category=? AND status='aktif' AND substr(booked_on,1,7)=? AND booked_on<=?").bind(type,period,asOf).first()]);
  if(data.length>=500)return safeError('Antrean mencapai batas 500 pembayaran. Hubungi pengelola untuk audit.',409);
  const pending=data.filter(x=>!x.posted&&(type!=='kas_lorong'||(/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(String(x.payment_id||''))&&Number(x.previousPosting||0)===0)));
  const map=x=>{const house=String(x.house||'').split('/');return {idAlokasi:x.id,nama:x.name||'Nama belum terhubung',blok:house[0]||'',noRumah:house.slice(1).join('/'),tanggalBayar:x.date,bulanIuran:x.source_month||null,tahunIuran:x.source_year||null,qtyKasLorong:1,nominalKasLorong:Number(x.amount),metode:x.method||'—'}};
  return json({ok:true,data:{scope:'queue',belum:pending.map(map),sudah:[],batches:[],ringkasan:{qtyBelum:pending.length,nominalBelum:pending.reduce((n,x)=>n+Number(x.amount||0),0),qtySudah:Number(done?.qty||0),nominalSudah:Number(done?.amount||0)}}});
 }
 const [data,groups]=await Promise.all([f4BatchSources(db,type,year,month),
  db.prepare("SELECT id,category,stage,booked_on,description,amount_rp,item_count,status,cash_transaction_id FROM bookkeeping_kas_batches WHERE category=? AND period_year=? AND period_month=? ORDER BY booked_on DESC,created_at DESC LIMIT 120").bind(type,year,month).all()]);
 if(data.length>=500)return safeError('Batas 500 pembayaran tercapai, pisahkan bulan atau audit data.',409);
 // Riwayat bulk CSV sudah dibukukan dan dikunci sejak migrasi. Jangan ikutkan
 // sebagai antrean batch atau hitung di ringkasan batch, tetapi tetap simpan
 // seluruh transaksi aslinya agar riwayat serta koreksi tanggal tetap tersedia.
 const visible=data.filter(x=>type!=='kas_lorong'||(
   /^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(String(x.payment_id||''))&&
   Number(x.previousPosting||0)===0));
 const map=x=>{const house=String(x.house||'').split('/');return {idAlokasi:x.id,nama:x.name||'Nama belum terhubung',blok:house[0]||'',noRumah:house.slice(1).join('/'),tanggalBayar:x.date,qtyKasLorong:1,nominalKasLorong:Number(x.amount),metode:x.method||'—'}};
 const pending=visible.filter(x=>!x.posted),posted=visible.filter(x=>x.posted);
 const sum=a=>a.reduce((v,x)=>v+Number(x.amount||0),0);
 const labels=await groupLabels(groups.results||[]);
 return json({ok:true,data:{belum:pending.map(map),sudah:posted.map(map),
  batches:(groups.results||[]).map(x=>groupMap(x,labels)),
  ringkasan:{qtyBelum:pending.length,nominalBelum:sum(pending),qtySudah:posted.length,nominalSudah:sum(posted)}}});
}
async function f4BatchCreate(request,env,who){
 if(env.FINANCE_WRITE_ENABLED!=='true')return safeError('Pembukuan belum aktif.',503);
 let p;try{p=await requestJson(request)}catch{return safeError('Permintaan tidak valid.',400)}
 const type=f4BatchType(p?.category),stage=f4BatchStage(p?.stage),year=Number(p?.year),month=Number(p?.month);
 const date=String(p?.bookedOn||''),description=String(p?.description||'').trim(),ids=p?.sourceIds,key=String(p?.requestKey||''),queue=p?.scope==='queue';
 if(!type||!stage||!Number.isInteger(year)||year<2020||year>2100||!Number.isInteger(month)||month<1||month>12||
  !validDateOnly(date)||description.length<4||description.length>250||!Array.isArray(ids)||!ids.length||ids.length>200||
  !validRequestKey(key)||ids.some(x=>typeof x!=='string'||!x||x.length>200)||new Set(ids).size!==ids.length)
  return safeError('Periksa periode, tanggal, tahapan, keterangan dan transaksi terpilih.',400);
 if((type==='kas_lorong'&&env.IURAN_WRITE_ENABLED!=='true')||(type==='denda_gorol'&&env.DENDA_PINJAMAN_WRITE_ENABLED!=='true'))
  return safeError('Modul keuangan belum diaktifkan.',503);
 if(queue&&(year!==Number(date.slice(0,4))||month!==Number(date.slice(5,7))))return safeError('Periode batch harus sesuai tanggal pembukuan.',400);
 const hash=await tokenHash(JSON.stringify({type,stage,year,month,date,description,ids:[...ids].sort(),...(queue?{scope:'queue'}:{})})),db=env.DB;
 const previous=await db.prepare('SELECT id,payload_hash,amount_rp,status FROM bookkeeping_kas_batches WHERE request_key=?').bind(key).first();
 if(previous)return previous.payload_hash===hash?json({ok:true,idBatch:previous.id,nominal:previous.amount_rp,status:previous.status,duplikat:true}):safeError('Kunci transaksi telah digunakan untuk data berbeda.',409);
 const years=[...new Set([year,Number(date.slice(0,4))])],slots=years.map(()=>'?').join(',');
 const [archived,closed]=await Promise.all([
  db.prepare('SELECT id FROM bookkeeping_year_archives WHERE fiscal_year IN ('+slots+") AND status IN ('closed','ditutup','terkunci','final') LIMIT 1").bind(...years).first(),
  db.prepare('SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year IN ('+slots+') LIMIT 1').bind(...years).first()]);
 if(archived||closed)return safeError('Periode atau tahun buku sudah ditutup.',409);
 const sources=await f4BatchSources(db,type,year,month,ids,queue,date);
 if(sources.length!==ids.length||sources.some(x=>x.posted||Number(x.amount)<=0||!Number.isSafeInteger(Number(x.amount))||x.date>date))
  return safeError('Pembayaran sudah dibukukan atau tanggal pembukuan lebih awal dari penerimaan.',409);
 if(type==='kas_lorong'&&sources.some(x=>
    !/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(String(x.payment_id||''))||
    Number(x.previousPosting||0)>0))
  return safeError('Pembayaran CSV lama sudah terkunci dalam riwayat dan tidak dapat dimasukkan ke batch baru.',409);
 const amount=sources.reduce((sum,x)=>sum+Number(x.amount),0);
 if(!Number.isSafeInteger(amount)||amount<=0)return safeError('Jumlah batch tidak valid.',409);
 const id='kasbatch:'+crypto.randomUUID(),cashId='cashbatch:'+crypto.randomUUID();
 const statements=[
  db.prepare("INSERT INTO bookkeeping_kas_batches(id,request_key,payload_hash,category,period_year,period_month,stage,booked_on,description,amount_rp,item_count,status,cash_transaction_id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,'aktif',?,?)").bind(id,key,hash,type,year,month,stage,date,description,amount,sources.length,cashId,who.id),
  ...sources.map(x=>db.prepare("INSERT INTO bookkeeping_kas_batch_items(id,batch_id,category,source_id,amount_rp,status) VALUES(?,?,?,?,?,'aktif')").bind('kbi:'+crypto.randomUUID(),id,type,x.id,Number(x.amount))),
  db.prepare("INSERT INTO bookkeeping_cash_transactions(id,occurred_on,transaction_type,category,debit_rp,credit_rp,status,note,payment_method) VALUES(?,?,?,?,?,0,'aktif',?,'Gabungan')").bind(cashId,date,type==='kas_lorong'?'batch_kas_lorong':'batch_denda_gorol',type==='kas_lorong'?'Kas Lorong':'Denda Gorol',amount,description),
  db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'pembukuan','post_cash_batch','bookkeeping_kas_batches',?,?,?)").bind(crypto.randomUUID(),who.id,id,description,JSON.stringify({type,stage,year,month,amount,sourceIds:ids}))
 ];
 try{await db.batch(statements)}catch{
  const saved=await db.prepare('SELECT id,payload_hash,amount_rp FROM bookkeeping_kas_batches WHERE request_key=?').bind(key).first();
  return saved&&saved.payload_hash===hash?json({ok:true,idBatch:saved.id,nominal:saved.amount_rp,duplikat:true}):safeError('Batch tidak dibuat; sumber sudah diproses atau terjadi konflik. Tidak ada transaksi parsial.',409);
 }
 return json({ok:true,idBatch:id,nominal:amount,jumlahPembayaran:sources.length});
}
async function f4BatchCancel(request,env,who){
 if(env.FINANCE_WRITE_ENABLED!=='true')return safeError('Pembukuan belum aktif.',503);
 let p;try{p=await requestJson(request)}catch{return safeError('Permintaan tidak valid.',400)}
 const id=String(p?.idBatch||''),reason=String(p?.alasan||'').trim();
 if(!/^kasbatch:[a-f0-9-]{36}$/.test(id)||reason.length<5||reason.length>250)return safeError('Kode batch atau alasan tidak valid.',400);
 const db=env.DB,b=await db.prepare('SELECT status,cash_transaction_id,period_year,booked_on FROM bookkeeping_kas_batches WHERE id=?').bind(id).first();
 if(!b)return safeError('Batch tidak ditemukan.',404);
 if(b.status==='dibatalkan')return json({ok:true,idBatch:id,duplikat:true});
 const years=[...new Set([Number(b.period_year),Number(b.booked_on.slice(0,4))])],slots=years.map(()=>'?').join(',');
 const [archived,closed]=await Promise.all([
  db.prepare('SELECT id FROM bookkeeping_year_archives WHERE fiscal_year IN ('+slots+") AND status IN ('closed','ditutup','terkunci','final') LIMIT 1").bind(...years).first(),
  db.prepare('SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year IN ('+slots+') LIMIT 1').bind(...years).first()]);
 if(archived||closed)return safeError('Tahun telah ditutup, batch tidak dapat dibatalkan.',409);
 try{
  const out=await db.batch([
   db.prepare("UPDATE bookkeeping_kas_batches SET status='dibatalkan' WHERE id=? AND status='aktif'").bind(id),
   db.prepare("UPDATE bookkeeping_kas_batch_items SET status='dibatalkan' WHERE batch_id=? AND status='aktif'").bind(id),
   db.prepare("UPDATE bookkeeping_cash_transactions SET status='dibatalkan' WHERE id=? AND status='aktif' AND transaction_type IN ('batch_kas_lorong','batch_denda_gorol')").bind(b.cash_transaction_id),
   db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason) VALUES(?,?,'pembukuan','cancel_cash_batch','bookkeeping_kas_batches',?,?)").bind(crypto.randomUUID(),who.id,id,reason)
  ]);
  if(Number(out[0]?.meta?.changes)!==1||Number(out[2]?.meta?.changes)!==1)return safeError('Data batch perlu diperiksa.',409);
 }catch{return safeError('Pembatalan tidak disimpan; periksa data dahulu.',409)}
 return json({ok:true,idBatch:id,status:'dibatalkan'});
}

// Non-destructive cancellation: only newly created D1 pay-UUID, never historical records.
async function cancelNewIuranPayment(request,env,who){
  if(env.FINANCE_WRITE_ENABLED!=="true"||env.IURAN_WRITE_ENABLED!=="true")return safeError("Penulisan Iuran belum diaktifkan.",503);
  let input;try{input=await requestJson(request)}catch{return safeError("JSON tidak valid.",400)}
  const id=String(input?.idPembayaran||""),reason=String(input?.alasan||"").trim(),db=env.DB;
  if(!/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||reason.length<5||reason.length>300)
    return safeError("Hanya Iuran D1 baru dengan alasan pembatalan 5–300 karakter.",400);
  const payment=await db.prepare("SELECT id,payer_id,paid_on,status FROM bookkeeping_payments WHERE id=?").bind(id).first();
  if(!payment)return safeError("Pembayaran tidak ditemukan.",404);
  if(payment.status==="dibatalkan")return json({ok:true,idPembayaran:id,status:"dibatalkan",duplikat:true});
  if(payment.status!=="aktif")return safeError("Status pembayaran tidak dapat dibatalkan.",409);
  if(await db.prepare("SELECT id FROM bookkeeping_fine_payments WHERE instr(note,?)=1 LIMIT 1").bind("[IURAN_AUTO:"+id+":").first())
    return safeError("Iuran ini telah melunasi Denda otomatis. Pembatalan harus melalui koreksi gabungan terverifikasi; tidak boleh membatalkan Iuran saja.",409);
  const found=await db.prepare("SELECT id,period_year,contribution_type,amount_rp,status FROM bookkeeping_payment_allocations WHERE payment_id=?").bind(id).all();
  const items=found.results||[];
  if(!items.length||items.some(x=>x.status!=="aktif"))return safeError("Alokasi tidak utuh; periksa sebelum pembatalan.",409);
  const years=[...new Set([Number(payment.paid_on.slice(0,4)),...items.map(x=>Number(x.period_year))])];
  const qs=years.map(()=>"?").join(",");
  const archive=await db.prepare(`SELECT fiscal_year FROM bookkeeping_year_archives WHERE fiscal_year IN (${qs}) AND status IN ('closed','ditutup','terkunci','final') LIMIT 1`).bind(...years).first();
  const closing=await db.prepare(`SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year IN (${qs}) LIMIT 1`).bind(...years).first();
  if(archive||closing)return safeError("Tahun pembukuan atau alokasi sudah dikunci.",409);
  const posted=await db.prepare("SELECT COUNT(*) AS n FROM bookkeeping_allocation_details WHERE allocation_id IN (SELECT id FROM bookkeeping_payment_allocations WHERE payment_id=?)").bind(id).first();
  const kasPosted=await db.prepare("SELECT COUNT(*) AS n FROM bookkeeping_kas_batch_items WHERE category='kas_lorong' AND status='aktif' AND source_id IN (SELECT id FROM bookkeeping_payment_allocations WHERE payment_id=?)").bind(id).first();
  if(Number(posted?.n||0)||Number(kasPosted?.n||0))return safeError("Iuran sudah dibukukan. Batalkan batch dahulu sebelum membatalkan pembayaran.",409);
  if(await db.prepare("SELECT id FROM bookkeeping_advance_repayments WHERE instr(note,?)>0 AND status='aktif' LIMIT 1").bind(" melalui Iuran "+id).first())
    return safeError("Pembayaran telah melunasi Talangan; pembatalan memerlukan jurnal pembalik terpisah.",409);
  const talangan=await db.prepare("SELECT id FROM bookkeeping_advances WHERE payer_id=? AND status='aktif' AND amount_rp>COALESCE(reimbursed_rp,0) LIMIT 1").bind(payment.payer_id).first();
  if(talangan)return safeError("Talangan masih aktif; pembatalan otomatis tidak aman.",409);
  const ledger=await db.prepare("SELECT id,status,transaction_type,debit_rp,credit_rp FROM bookkeeping_cash_transactions WHERE source_payment_id=?").bind(id).all();
  const cash=ledger.results||[],kas=items.filter(x=>x.contribution_type==="KAS_LORONG").reduce((s,x)=>s+Number(x.amount_rp),0);
  if(!Number.isSafeInteger(kas)||kas<0||cash.length!==(kas?1:0)||cash.some(c=>c.status!=="aktif"||c.transaction_type!=="iuran"||Number(c.debit_rp)!==kas||Number(c.credit_rp)!==0))
    return safeError("Jurnal kas tidak sama dengan alokasi Kas Lorong; pembatalan diblokir.",409);
  try{
    const out=await db.batch([
      db.prepare("UPDATE bookkeeping_payments SET status='dibatalkan' WHERE id=? AND status='aktif'").bind(id),
      db.prepare("UPDATE bookkeeping_payment_allocations SET status='dibatalkan' WHERE payment_id=? AND status='aktif'").bind(id),
      db.prepare("UPDATE bookkeeping_cash_transactions SET status='dibatalkan' WHERE source_payment_id=? AND transaction_type='iuran' AND status='aktif'").bind(id),
      db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason) VALUES(?,?,'pembukuan','cancel_new_iuran','bookkeeping_payments',?,?)").bind("audit:iuran-cancel:"+id,who.id,id,reason)
    ]);
    if(Number(out[0]?.meta?.changes)!==1)return safeError("Status pembayaran berubah; muat ulang.",409);
  }catch{
    const latest=await db.prepare("SELECT status FROM bookkeeping_payments WHERE id=?").bind(id).first();
    if(latest?.status==="dibatalkan")return json({ok:true,idPembayaran:id,status:"dibatalkan",duplikat:true});
    return safeError("Pembatalan gagal tanpa mengubah jurnal.",409);
  }
  return json({ok:true,idPembayaran:id,status:"dibatalkan",duplikat:false});
}
__name(cancelNewIuranPayment,"cancelNewIuranPayment");

/* Editing an unposted D1 iuran is deliberately metadata-only. Payer, amount,
   period and allocations remain immutable: changing those requires a formally
   cancelled/new transaction to avoid ever drifting RT/Arisan/Cash journals. */
async function f4EditNewIuran(request,env,who){
 try{
 if(env.FINANCE_WRITE_ENABLED!=="true"||env.IURAN_WRITE_ENABLED!=="true")return safeError("Penulisan Iuran D1 belum aktif.",503);
 let p;try{p=await requestJson(request)}catch{return safeError("Permintaan edit tidak valid.",400)}
 const id=String(p.idPembayaran||""),date=String(p.tanggal||""),method=String(p.metode||""),desc=String(p.catatan||"").trim();
 if(!/^pay-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||!validDateOnly(date)||!["Cash","QRIS","Transfer Mandiri"].includes(method)||desc.length>500)
   return safeError("Hanya Iuran baru dengan tanggal, metode dan catatan valid boleh diedit.",400);
 const db=env.DB;
 const prev=await db.prepare("SELECT id,payer_id,paid_on,amount_rp,payment_method,description,status FROM bookkeeping_payments WHERE id=?").bind(id).first();
 if(!prev)return safeError("Pembayaran tidak ditemukan.",404);
 if(prev.status!=="aktif")return safeError("Pembayaran tidak aktif.",409);
 if(await db.prepare("SELECT id FROM bookkeeping_fine_payments WHERE instr(note,?)=1 LIMIT 1").bind("[IURAN_AUTO:"+id+":").first())
   return safeError("Pembayaran terhubung ke pelunasan Denda. Edit tanggal/metode gabungan memerlukan koreksi terverifikasi.",409);
 const a=await db.prepare("SELECT id,period_year,status,contribution_type,amount_rp FROM bookkeeping_payment_allocations WHERE payment_id=?").bind(id).all();
 const rows=a.results||[];
 if(!rows.length||rows.some(x=>x.status!=="aktif"))return safeError("Alokasi tidak utuh.",409);
 const years=[...new Set([Number(prev.paid_on.slice(0,4)),Number(date.slice(0,4)),...rows.map(x=>Number(x.period_year))])];
 const flags=years.map(()=>"?").join(",");
 if(await db.prepare(`SELECT fiscal_year FROM bookkeeping_year_archives WHERE fiscal_year IN (${flags}) AND status IN ('ditutup','terkunci','final','closed') LIMIT 1`).bind(...years).first()||
    await db.prepare(`SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year IN (${flags}) LIMIT 1`).bind(...years).first())
   return safeError("Tahun buku sudah dikunci.",409);
 if(await db.prepare("SELECT id FROM bookkeeping_allocation_details WHERE allocation_id IN (SELECT id FROM bookkeeping_payment_allocations WHERE payment_id=?) LIMIT 1").bind(id).first()||
    await db.prepare("SELECT id FROM bookkeeping_kas_batch_items WHERE category='kas_lorong' AND status='aktif' AND source_id IN (SELECT id FROM bookkeeping_payment_allocations WHERE payment_id=?) LIMIT 1").bind(id).first())
   return safeError("Iuran sudah dibukukan. Batalkan batch sebelum mengedit tanggal atau metode.",409);
 const cash=(await db.prepare("SELECT id,occurred_on,status,transaction_type,debit_rp,credit_rp FROM bookkeeping_cash_transactions WHERE source_payment_id=?").bind(id).all()).results||[];
 const kas=rows.filter(x=>x.contribution_type==="KAS_LORONG").reduce((n,x)=>n+Number(x.amount_rp),0);
 if(cash.length!==(kas?1:0)||cash.some(x=>x.status!=="aktif"||x.transaction_type!=="iuran"||Number(x.debit_rp)!==kas||Number(x.credit_rp)!==0))
   return safeError("Jurnal Kas terkait belum cocok; pembaruan ditolak.",409);
 if(await db.prepare("SELECT id FROM bookkeeping_advance_repayments WHERE instr(note,?)>0 AND status='aktif' LIMIT 1").bind(" melalui Iuran "+id).first())
   return safeError("Iuran terkait pelunasan Talangan tidak dapat diedit tanpa jurnal pembalik.",409);
 const linked=await db.prepare("SELECT id FROM bookkeeping_advances WHERE payer_id=? AND status='aktif' AND amount_rp>COALESCE(reimbursed_rp,0) LIMIT 1").bind(prev.payer_id).first();
 if(linked)return safeError("Talangan aktif; selesaikan rekonsiliasi sebelum mengedit Iuran.",409);
 if(prev.paid_on===date&&prev.payment_method===method&&String(prev.description||"")===desc)return json({ok:true,unchanged:true});
 try{
  const batch=[
   db.prepare("UPDATE bookkeeping_payments SET paid_on=?,received_on=?,payment_method=?,description=? WHERE id=? AND paid_on=? AND status='aktif'").bind(date,date,method,desc,id,prev.paid_on),
   ...cash.map(c=>db.prepare("UPDATE bookkeeping_cash_transactions SET occurred_on=?,payment_method=?,note=? WHERE id=? AND occurred_on=? AND status='aktif'").bind(date,method,desc,c.id,c.occurred_on)),
   db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,'pembukuan','edit_iuran_metadata','bookkeeping_payments',?, ?, ?)").bind(crypto.randomUUID(),who.id,id,
    JSON.stringify({date:prev.paid_on,method:prev.payment_method,note:prev.description}),
    JSON.stringify({date,method,note:desc}))
  ];
  const out=await db.batch(batch);
  if(Number(out[0]?.meta?.changes)!==1)return safeError("Pembayaran berubah saat diedit; muat ulang.",409);
 }catch{return safeError("Perubahan Iuran gagal; tidak ada perubahan parsial.",409)}
 return json({ok:true,idPembayaran:id,status:"success",message:"Tanggal, metode dan catatan berhasil diperbarui; nominal dan alokasi tetap."});
 }catch(e){return safeError("Pemeriksaan edit Iuran gagal.",500)}
}
__name(f4EditNewIuran,"f4EditNewIuran");


// Bagikan hak warga dari jurnal penjualan sah ke setoran-setoran miliknya pada
// batch yang sama. Pembulatan largest-remainder menjamin jumlah persis sama
// dengan kredit tabungan member (bukan tarif estimasi per barang).
function f4ShareConfirmedSavings(rows, creditedRp) {
  if(!Number.isSafeInteger(creditedRp)||creditedRp<0||!rows.length)return null;
  const sorted=rows.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  const weights=sorted.map(x=>Number(x.estimated_total_rp));
  if(weights.some(n=>!Number.isSafeInteger(n)||n<0))return null;
  const total=weights.reduce((acc,n)=>acc+BigInt(n),0n);
  if(total<=0n)return null;
  const cash=BigInt(creditedRp);
  const portions=sorted.map((row,i)=>{
    const numerator=cash*BigInt(weights[i]);
    return {id:row.id,base:Number(numerator/total),remainder:numerator%total};
  });
  const missing=creditedRp-portions.reduce((acc,row)=>acc+row.base,0);
  const ranked=portions.slice().sort((a,b)=>
    a.remainder===b.remainder?String(a.id).localeCompare(String(b.id)):
    a.remainder>b.remainder?-1:1);
  if(missing<0||missing>ranked.length)return null;
  for(let i=0;i<missing;i++)ranked[i].base+=1;
  return portions.map(({id,base})=>({id,nilaiSahRp:base}));
}
__name(f4ShareConfirmedSavings,"f4ShareConfirmedSavings");

// Berat final berbeda dari berat timbang. Bagi berat JUAL yang terkonfirmasi
// menurut jenis barang, lalu menurut gram timbang setoran. Gram tidak dikarang.
function f4DivideGrams(entries,totalGrams){
  if(!Number.isSafeInteger(totalGrams)||totalGrams<0||!entries.length)return null;
  const sorted=entries.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  if(sorted.some(x=>!Number.isSafeInteger(x.grams)||x.grams<0))return null;
  const total=sorted.reduce((n,x)=>n+BigInt(x.grams),0n);
  if(total<=0n)return totalGrams===0?sorted.map(x=>({id:x.id,grams:0})):null;
  const rows=sorted.map(x=>({
    id:x.id,
    grams:Number(BigInt(totalGrams)*BigInt(x.grams)/total),
    mod:BigInt(totalGrams)*BigInt(x.grams)%total
  }));
  const leftover=totalGrams-rows.reduce((n,x)=>n+x.grams,0);
  if(leftover<0||leftover>rows.length)return null;
  const ranked=rows.slice().sort((a,b)=>a.mod===b.mod?String(a.id).localeCompare(String(b.id)):a.mod>b.mod?-1:1);
  for(let i=0;i<leftover;i++)ranked[i].grams++;
  return rows.map(x=>({id:x.id,grams:x.grams}));
}
__name(f4DivideGrams,"f4DivideGrams");
async function f4ConfirmedDepositGrams(db,batchIds){
  const ids=[...new Set(batchIds.filter(Boolean).map(String))];
  const byDeposit=new Map(),byLine=new Map();
  if(!ids.length)return {byDeposit,byLine};
  const qs=ids.map(()=>'?').join(',');
  const [taken,sold]=await Promise.all([
    list(db,`SELECT d.id AS depositId,d.batch_id AS batchId,
      l.id AS lineId,l.waste_item_id AS itemId,l.grams AS grams
      FROM waste_deposits d JOIN waste_batches b ON b.id=d.batch_id
      JOIN waste_deposit_lines l ON l.deposit_id=d.id
      WHERE d.status='terkonfirmasi' AND b.status='disahkan'
        AND d.batch_id IN (${qs})
      ORDER BY d.batch_id,l.waste_item_id,d.id,l.id`,ids),
    list(db,`SELECT s.batch_id AS batchId,l.waste_item_id AS itemId,
      COALESCE(SUM(l.grams),0) AS grams
      FROM waste_sales s JOIN waste_batches b ON b.id=s.batch_id
      JOIN waste_allocations a ON a.batch_id=s.batch_id
      JOIN waste_sale_lines l ON l.sale_id=s.id
      WHERE s.status='terkonfirmasi' AND b.status='disahkan' AND s.batch_id IN (${qs})
      GROUP BY s.batch_id,l.waste_item_id`,ids)
  ]);
  const grouped=new Map(),soldByKey=new Map(),invalid=new Set();
  const batchDeposits=new Map(),batchTotals=new Map(),batchSales=new Map(),batchLines=new Map();
  for(const row of taken){
    const id=String(row.depositId),batch=String(row.batchId),lineId=String(row.lineId);
    const key=batch+'|'+row.itemId,grams=Number(row.grams);
    if(!lineId||!Number.isSafeInteger(grams)||grams<0){invalid.add(batch);continue}
    if(!grouped.has(key))grouped.set(key,new Map());
    const deposits=grouped.get(key);
    if(!deposits.has(id))deposits.set(id,[]);
    deposits.get(id).push({id:lineId,grams});
    if(!batchDeposits.has(batch))batchDeposits.set(batch,new Set());
    batchDeposits.get(batch).add(id);
  }
  for(const row of sold){
    const batch=String(row.batchId),key=batch+'|'+row.itemId,grams=Number(row.grams);
    if(!Number.isSafeInteger(grams)||grams<0||soldByKey.has(key)){invalid.add(batch);continue}
    soldByKey.set(key,grams);
    batchSales.set(batch,(batchSales.get(batch)||0)+grams);
    if(!grouped.has(key)&&grams>0)invalid.add(batch);
  }
  for(const [key,deposits] of grouped){
    const batch=key.slice(0,key.indexOf('|'));
    if(invalid.has(batch))continue;
    // First distribute confirmed sale grams among deposits of the same material.
    // Then distribute each deposit's share among its exact original lines.
    // This preserves the existing confirmed weight for every deposit.
    const entries=[...deposits].map(([id,lines])=>({
      id,grams:lines.reduce((sum,line)=>sum+line.grams,0)
    }));
    const portion=f4DivideGrams(entries,soldByKey.get(key)||0);
    if(!portion){invalid.add(batch);continue}
    if(!batchTotals.has(batch))batchTotals.set(batch,new Map());
    if(!batchLines.has(batch))batchLines.set(batch,new Map());
    const totals=batchTotals.get(batch),linesById=batchLines.get(batch);
    for(const x of portion){
      const lines=f4DivideGrams(deposits.get(x.id),x.grams);
      if(!lines){invalid.add(batch);break}
      totals.set(x.id,(totals.get(x.id)||0)+x.grams);
      for(const line of lines)linesById.set(line.id,line.grams);
    }
  }
  for(const [batch,deposits] of batchDeposits){
    if(invalid.has(batch)||!batchSales.has(batch))continue;
    const totals=batchTotals.get(batch)||new Map();
    const sum=[...totals.values()].reduce((n,v)=>n+v,0);
    if(sum!==batchSales.get(batch))continue;
    for(const id of deposits)byDeposit.set(id,totals.get(id)||0);
    for(const [lineId,grams] of batchLines.get(batch)||[])byLine.set(lineId,grams);
  }
  // V3: timbang sah dipakai dari alokasi stok riil per baris sumber,
  // bukan berat campuran di lapak yang dibagi ke semua setoran warga.
  const v3Ids=[...new Set(taken.map(x=>String(x.depositId)))];
  if(v3Ids.length){
    const marks=v3Ids.map(()=>'?').join(',');
    const v3=await list(db,"SELECT l.source_deposit_id AS depositId,l.source_line_id AS lineId,COALESCE(SUM(m.sold_grams),0) AS soldGrams FROM bank_v3_inventory_lots l JOIN bank_v3_inventory_movements m ON m.lot_id=l.id JOIN waste_sales s ON s.id=m.sale_id WHERE l.owner_kind='member' AND l.source_deposit_id IN ("+marks+") AND s.status='terkonfirmasi' GROUP BY l.source_deposit_id,l.source_line_id",v3Ids);
    const grouped=new Map();
    for(const r of v3){
      byLine.set(r.lineId,Number(r.soldGrams));
      grouped.set(r.depositId,(grouped.get(r.depositId)||0)+Number(r.soldGrams));
    }
    for(const [id,grams] of grouped)byDeposit.set(id,grams);
  }
  return {byDeposit,byLine};
}
__name(f4ConfirmedDepositGrams,"f4ConfirmedDepositGrams");

// Resident prices are independent of lapak proceeds. Only unprocessed stock
// floats with the catalogue. The original weighing and settled journal are immutable.
const BANK_RESIDENT_PRICE_START="2026-12-22";
function bankPriceAmount(grams,rate){
 const value=Number((BigInt(grams)*BigInt(rate)+500n)/1000n);
 if(!Number.isSafeInteger(value)||value<0)throw Error("Nilai tarif warga tidak valid.");
 return value;
}
function bankStockSplit(source,actual,unsold){
 const sold=bankV3Distribute(actual,source.map(x=>({id:x.id,weight:Number(x.remaining_grams)})),"weight");
 const residual=source.map(x=>({id:x.id,weight:Number(x.remaining_grams)-sold.get(x.id)}));
 return {sold,stock:bankV3Distribute(unsold,residual,"weight")};
}
async function bankPendingValuation(db,memberId=null){
 const rows=await list(db,`SELECT dl.id AS lineId,d.id AS depositId,d.member_id AS memberId,d.status,d.deposited_on,
   dl.waste_item_id AS itemId,dl.grams AS originalGrams,dl.citizen_rate_rp_per_kg AS initialRate,
   CASE WHEN d.status='estimasi' THEN dl.grams ELSE COALESCE(l.remaining_grams,0) END AS grams,
   l.id AS lotId,l.reserved_batch_id,
   s.id AS legacySaleId,s.sold_on AS legacySaleOn,
   COALESCE((SELECT p.citizen_rate_rp_per_kg FROM waste_prices p WHERE p.waste_item_id=dl.waste_item_id
     AND p.effective_from<=date('now','+7 hours') ORDER BY p.effective_from DESC,p.id DESC LIMIT 1),dl.citizen_rate_rp_per_kg) AS rate,
   COALESCE((SELECT p.citizen_rate_rp_per_kg FROM waste_prices p WHERE p.waste_item_id=dl.waste_item_id
     AND p.effective_from<=s.sold_on ORDER BY p.effective_from DESC,p.id DESC LIMIT 1),dl.citizen_rate_rp_per_kg) AS legacyRate
  FROM waste_deposit_lines dl JOIN waste_deposits d ON d.id=dl.deposit_id JOIN waste_batches b ON b.id=d.batch_id
  LEFT JOIN bank_v3_inventory_lots l ON l.source_line_id=dl.id
  LEFT JOIN waste_sales s ON s.batch_id=d.batch_id AND s.status='draft'
    AND NOT EXISTS(SELECT 1 FROM bank_v3_batches vb WHERE vb.batch_id=s.batch_id)
  WHERE b.status!='dibatalkan' AND (d.status='estimasi' OR (d.status='terkonfirmasi' AND l.remaining_grams>0))
    ${memberId===null?"":" AND d.member_id=?"}`,memberId===null?[]:[memberId]);
 // A draft may contain bank-owned lots and lots belonging to OTHER members.
 // Allocate its residual grams over the entire reserved pool before filtering.
 const drafts=await list(db,`SELECT l.id,l.waste_item_id,l.remaining_grams,s.id AS saleId,s.sold_on,
   sl.grams AS actual,COALESCE(u.unsold_grams,0) AS unsold,
   COALESCE(u.price_snapshot_rp_per_kg,(SELECT p.citizen_rate_rp_per_kg FROM waste_prices p
        WHERE p.waste_item_id=l.waste_item_id AND p.effective_from<=s.sold_on ORDER BY p.effective_from DESC,p.id DESC LIMIT 1)) AS rate
   FROM bank_v3_inventory_lots l JOIN bank_v3_batches vb ON vb.batch_id=l.reserved_batch_id
   JOIN waste_sales s ON s.id=vb.sale_id AND s.status='draft'
   LEFT JOIN waste_sale_lines sl ON sl.sale_id=s.id AND sl.waste_item_id=l.waste_item_id
   LEFT JOIN bank_v3_sale_unsold u ON u.sale_id=s.id AND u.waste_item_id=l.waste_item_id
   WHERE l.remaining_grams>0`,[]);
 const groups=new Map(),frozen=new Map();
 for(const row of drafts){const key=row.saleId+"|"+row.waste_item_id;const g=groups.get(key)||[];g.push(row);groups.set(key,g)}
 for(const g of groups.values()){
  const line=g[0];if(line.actual==null)continue;
  const {stock}=bankStockSplit(g,Number(line.actual),Number(line.unsold));
  for(const lot of g)frozen.set(lot.id,{grams:Number(lot.remaining_grams)-stock.get(lot.id),
   on:line.sold_on,rate:line.rate,stock:stock.get(lot.id)});
 }
 const byDeposit=new Map(),byMember=new Map(),byLine=new Map();
 for(const row of rows){
  const grams=Number(row.grams),draft=frozen.get(row.lotId)||
   (row.legacySaleId?{grams,on:row.legacySaleOn,rate:row.legacyRate,stock:0}:null);
  const rate=Number(row.rate);
  const held=draft?bankPriceAmount(grams,Number(draft.rate??row.initialRate))-bankPriceAmount(draft.stock,Number(draft.rate??row.initialRate))
     +bankPriceAmount(draft.stock,rate):bankPriceAmount(grams,rate);
  byDeposit.set(row.depositId,(byDeposit.get(row.depositId)||0)+held);
  byMember.set(row.memberId,(byMember.get(row.memberId)||0)+held);
  byLine.set(row.lineId,{...row,held,draft});
 }
 return {byDeposit,byMember,byLine};
}
// Build the booked balance history from actual effective-dated price changes
// and inventory releases. Old completed sales retain original proof and credit.
async function bankResidentTimeline(db,lines,depositRows,pending){
 const ids=depositRows.map(d=>d.id),byDeposit=new Map(),changes=new Map();
 if(!ids.length)return {byDeposit,changes};
 const marks=ids.map(()=>"?").join(",");
 const [prices,movements,legacyNew]=await Promise.all([
  list(db,"SELECT waste_item_id,effective_from,citizen_rate_rp_per_kg FROM waste_prices WHERE effective_from<=date('now','+7 hours') ORDER BY effective_from,id",[]),
  list(db,`SELECT l.source_line_id AS lineId,l.source_deposit_id AS depositId,s.id AS saleId,s.sold_on AS tanggal,
    m.allocated_grams,m.stock_grams,m.member_right_rp,u.price_snapshot_rp_per_kg AS snapshot,sett.method,sett.settled_at
    FROM bank_v3_inventory_lots l JOIN bank_v3_inventory_movements m ON m.lot_id=l.id
    JOIN waste_sales s ON s.id=m.sale_id AND s.status='terkonfirmasi'
    LEFT JOIN bank_v3_sale_unsold u ON u.sale_id=s.id AND u.waste_item_id=l.waste_item_id
    LEFT JOIN bank_v3_settlements sett ON sett.sale_id=s.id
    WHERE l.source_deposit_id IN (${marks}) ORDER BY s.sold_on,s.id`,ids),
  list(db,`SELECT DISTINCT d.id FROM waste_deposits d JOIN waste_savings_ledger k ON k.batch_id=d.batch_id AND k.member_id=d.member_id
    WHERE d.id IN (${marks}) AND k.kind='kredit' AND k.note='Pelepasan tabungan berdasarkan daftar harga warga'`,ids)
 ]);
 const catalog=new Map(),history=new Map(),deposits=new Map(depositRows.map(d=>[d.id,d])),legacyFixed=new Set(legacyNew.map(x=>x.id));
 for(const row of prices){const g=catalog.get(row.waste_item_id)||[];g.push(row);catalog.set(row.waste_item_id,g)}
 for(const row of movements){const g=history.get(row.lineId)||[];g.push(row);history.set(row.lineId,g)}
 const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const addChange=(id,date,amount)=>{
  if(!amount)return;
  const g=changes.get(id)||new Map();g.set(date,(g.get(date)||0)+amount);changes.set(id,g);
 };
 const addRelease=(id,date,saleId,batchId,amount)=>{
  const g=byDeposit.get(id)||new Map(),key=saleId||batchId;
  const row=g.get(key)||{tanggal:date,...(saleId?{saleId}:{batchId}),amountRp:0};
  row.amountRp+=amount;g.set(key,row);byDeposit.set(id,g);
 };
 for(const l of lines){
  const d=deposits.get(l.deposit_id);if(!d)continue;
  const pendingLine=pending.byLine.get(l.line_id),moves=history.get(l.line_id)||[];
  // Legacy confirmed deposits without inventory movements: original journal is
  // already final and contains any old percentage-based difference.
  if(d.status==="terkonfirmasi"&&!moves.length&&!pendingLine&&!legacyFixed.has(d.id)){
   if(d.sold_on)addRelease(d.id,d.sold_on,null,d.batch_id,Number(l.estimated_rp));
   continue;
  }
  let grams=Number(l.grams),rate=Number(l.citizen_rate_rp_per_kg),held=Number(l.estimated_rp);
  const events=[],rows=catalog.get(l.waste_item_id)||[],start=d.deposited_on>BANK_RESIDENT_PRICE_START?d.deposited_on:BANK_RESIDENT_PRICE_START;
  const initial=rows.filter(x=>x.effective_from<=start).at(-1);
  if(initial&&start<=today)events.push({on:start,kind:"price",rate:Number(initial.citizen_rate_rp_per_kg)});
  for(const price of rows.filter(x=>x.effective_from>start))events.push({on:price.effective_from,kind:"price",rate:Number(price.citizen_rate_rp_per_kg)});
  for(const move of moves)events.push({on:move.tanggal,kind:"sold",move});
  if(legacyFixed.has(d.id)&&!moves.length&&!pendingLine&&d.sold_on){
   const price=rows.filter(x=>x.effective_from<=d.sold_on).at(-1);
   events.push({on:d.sold_on,kind:"sold",move:{stock_grams:0,snapshot:price?.citizen_rate_rp_per_kg??rate,settled_at:BANK_RESIDENT_PRICE_START,batchId:d.batch_id}});
  }
  if(pendingLine?.draft)events.push({on:pendingLine.draft.on,kind:"draft",draft:pendingLine.draft});
  // Price events precede sales on the same effective date. A draft event
  // removes frozen quantities from subsequent repricing but not from balance.
  events.sort((a,b)=>a.on.localeCompare(b.on)||(a.kind==="price"?-1:0)-(b.kind==="price"?-1:0));
  let frozen=0;
  for(const event of events){
   if(event.kind==="price"){
    const newHeld=bankPriceAmount(grams,event.rate);
    addChange(d.id,event.on,newHeld-held);held=newHeld;rate=event.rate;
   }else{
    const move=event.move,draft=event.draft;
    const stock=Number(move?move.stock_grams:draft.stock);
    if(stock>grams)throw Error("Sisa stok tidak konsisten.");
    // Historical settlements before the new rule keep their original basis.
    const snapshot=move?(String(move.settled_at||"").slice(0,10)>=BANK_RESIDENT_PRICE_START?move.snapshot:null):draft.rate;
    const left=bankPriceAmount(stock,rate);
    let released=held-left;
    if(snapshot!=null&&Number(snapshot)!==rate){
     const frozenValue=bankPriceAmount(grams,Number(snapshot))-bankPriceAmount(stock,Number(snapshot));
     addChange(d.id,event.on,frozenValue-released);released=frozenValue;
    }
    if(move)addRelease(d.id,event.on,move.saleId,move.batchId||null,released);
    else frozen+=released;
    grams=stock;held=left;
   }
  }
  // depositReleases verifies the timeline against the shared live balance.

 }
 return {byDeposit,changes};
}

async function ownSavings(db, memberId) {
  const [balance, deposits, details, ledger] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN kind IN ('kredit','koreksi_kredit')
      THEN amount_rp ELSE -amount_rp END),0) AS available_rp,
      COALESCE(SUM(CASE
        WHEN kind IN ('kredit','koreksi_kredit') THEN amount_rp
        WHEN kind='koreksi_debit' THEN -amount_rp
        ELSE 0 END),0) AS credit_total_rp,
      COALESCE(SUM(CASE WHEN kind='pencairan' THEN amount_rp ELSE 0 END),0) AS payout_total_rp
      FROM waste_savings_ledger WHERE member_id=?`).bind(memberId).first(),
    db.prepare(`SELECT d.id,d.batch_id,d.deposited_on,d.status,d.total_grams,d.estimated_total_rp,b.confirmed_at AS batch_confirmed_at,
        (SELECT sold_on FROM waste_sales s WHERE s.batch_id=d.batch_id AND s.status='terkonfirmasi'
          ORDER BY s.sold_on DESC LIMIT 1) AS sold_on
      FROM waste_deposits d JOIN waste_batches b ON b.id=d.batch_id
      WHERE d.member_id=? AND d.status!='dibatalkan' AND b.status!='dibatalkan'
      ORDER BY d.deposited_on DESC,d.id DESC LIMIT 61`).bind(memberId).all(),
    db.prepare(`SELECT l.id AS line_id,l.deposit_id,l.waste_item_id,i.name AS item_name,l.grams,l.citizen_rate_rp_per_kg,l.estimated_rp
      FROM waste_deposit_lines l JOIN waste_deposits d ON d.id=l.deposit_id
      JOIN waste_batches b ON b.id=d.batch_id JOIN waste_items i ON i.id=l.waste_item_id
      WHERE d.member_id=? AND d.status!='dibatalkan' AND b.status!='dibatalkan'
      ORDER BY d.deposited_on DESC,l.deposit_id LIMIT 301`).bind(memberId).all(),
    db.prepare(`SELECT id,transaction_on,kind,amount_rp,note,batch_id,reference_id
      FROM waste_savings_ledger WHERE member_id=?
      ORDER BY transaction_on DESC,id DESC LIMIT 101`).bind(memberId).all()
  ]);
  // Kredit sah berasal dari waste_savings_ledger, bukan estimated_total_rp.
  // Hitung SEMUA setoran dalam batch terkait (meski sebagian lebih lama dari
  // batas 60 riwayat) agar alokasi per setoran tidak berubah saat data bertambah.
  const shownDeposits=(deposits.results||[]).slice(0,60);
  const confirmedBatchIds=[...new Set(shownDeposits.filter(d=>d.status==='terkonfirmasi')
    .map(d=>String(d.batch_id||'')).filter(Boolean))];
  const actualByDeposit=new Map();
  const confirmedGrams=await f4ConfirmedDepositGrams(db,confirmedBatchIds);
  if(confirmedBatchIds.length){
    const markers=confirmedBatchIds.map(()=>'?').join(',');
    const confirmedRows=await list(db,`SELECT d.id,d.batch_id,d.estimated_total_rp,
      (SELECT COUNT(*) FROM waste_savings_ledger l
         WHERE l.member_id=d.member_id AND l.batch_id=d.batch_id AND l.kind='kredit') AS credit_count,
      (SELECT COALESCE(SUM(l.amount_rp),0) FROM waste_savings_ledger l
         WHERE l.member_id=d.member_id AND l.batch_id=d.batch_id AND l.kind='kredit') AS credit_rp
      FROM waste_deposits d
      JOIN waste_batches b ON b.id=d.batch_id
      WHERE d.member_id=? AND d.status='terkonfirmasi' AND b.status='disahkan'
        AND d.batch_id IN (${markers})
        AND EXISTS(SELECT 1 FROM waste_allocations a WHERE a.batch_id=d.batch_id)
        AND EXISTS(SELECT 1 FROM waste_sales s
          WHERE s.batch_id=d.batch_id AND s.status='terkonfirmasi')
      ORDER BY d.batch_id,d.id`,[memberId,...confirmedBatchIds]);
    const perBatch=new Map();
    for(const row of confirmedRows){
      const group=perBatch.get(row.batch_id)||[];
      group.push(row);perBatch.set(row.batch_id,group);
    }
    for(const rows of perBatch.values()){
      // Tanpa jurnal kredit, nominal sah tidak boleh ditebak dari estimasi.
      if(!rows.length||Number(rows[0].credit_count)<1)continue;
      const shared=f4ShareConfirmedSavings(rows,Number(rows[0].credit_rp));
      if(shared)for(const amount of shared)actualByDeposit.set(amount.id,amount.nilaiSahRp);
    }
  }
  // Nilai hak v3 dirunut ke setoran asal, termasuk sisa stok yang dijual
  // pada kelompok berikutnya. Tidak memaparkan harga jual/margin lapak.
  const v3Ids=shownDeposits.filter(x=>x.status==='terkonfirmasi').map(x=>x.id);
  const v3Remaining=new Map();
  if(v3Ids.length){
   const marks=v3Ids.map(()=>'?').join(',');
   const memberLines=await list(db,"SELECT l.source_deposit_id AS depositId,COALESCE(SUM(l.remaining_grams),0) AS stockGrams FROM bank_v3_inventory_lots l WHERE l.owner_kind='member' AND l.source_deposit_id IN ("+marks+") GROUP BY l.source_deposit_id",v3Ids);
   memberLines.forEach(x=>v3Remaining.set(x.depositId,Number(x.stockGrams)));
   const values=await list(db,"SELECT l.source_deposit_id AS depositId,COALESCE(SUM(m.member_right_rp),0) AS amountRp FROM bank_v3_inventory_lots l JOIN bank_v3_inventory_movements m ON m.lot_id=l.id JOIN waste_sales s ON s.id=m.sale_id WHERE l.owner_kind='member' AND s.status='terkonfirmasi' AND l.source_deposit_id IN ("+marks+") GROUP BY l.source_deposit_id",v3Ids);
   values.forEach(x=>actualByDeposit.set(x.depositId,Number(x.amountRp)));
  }
  // Tabungan warga is booked on weighing; only money backed by sales is
  // withdrawable. Keep both balances independent of the cash journal.
  const pending=await bankPendingValuation(db,memberId);
  const pendingByDeposit=pending.byDeposit;
  const locked=pending.byMember.get(memberId)||0;
  const cashBalance=Number(balance?.available_rp||0);
  const timeline=await bankResidentTimeline(db,(details.results||[]).slice(0,300),shownDeposits,pending);
  function priceChanges(d){return [...(timeline.changes.get(d.id)||new Map())].filter(([,amount])=>amount).map(([tanggal,amountRp])=>({tanggal,amountRp}));}
  function depositReleases(d){
   const rows=[...(timeline.byDeposit.get(d.id)||new Map()).values()];
   const adjusted=Number(d.estimated_total_rp)+priceChanges(d).reduce((n,x)=>n+x.amountRp,0);
   const left=pendingByDeposit.get(d.id)||0;
   return rows.every(r=>Number.isSafeInteger(r.amountRp)&&r.amountRp>=0&&r.tanggal>=d.deposited_on)
    &&rows.reduce((n,r)=>n+r.amountRp,0)===adjusted-left?rows:null;
  }
  const hasMoreDeposits=(deposits.results||[]).length>60;
  const hasMoreDetails=(details.results||[]).length>300;
  const hasMoreLedger=(ledger.results||[]).length>100;
  const limitedDetails=(details.results||[]).slice(0,300);
  const ownDeposits = (deposits.results || []).slice(0,60).map((d) => ({
    id: d.id,
    batchId:d.batch_id||null,
    tanggalPengesahan:d.batch_confirmed_at||null,
    tanggal: d.deposited_on,
    tanggalJual:d.sold_on||null,
    status: d.status,
    beratGram: d.total_grams,
    stokSisaGram:v3Remaining.has(d.id)?v3Remaining.get(d.id):0,
    beratSahGram:confirmedGrams.byDeposit.has(d.id)?confirmedGrams.byDeposit.get(d.id):null,
    estimasiRp: d.estimated_total_rp,
    saldoTertahanRp: pendingByDeposit.get(d.id)||0,
    pelepasanSaldo:depositReleases(d),
    penyesuaianHarga:priceChanges(d),
    saldoSetoranRp: d.status==="estimasi"?(pendingByDeposit.get(d.id)||0):actualByDeposit.has(d.id)?actualByDeposit.get(d.id)+(pendingByDeposit.get(d.id)||0):null,
    // Null berarti belum ada nominal jual sah yang bisa dibuktikan dari jurnal.
    nilaiSahRp: actualByDeposit.has(d.id)?actualByDeposit.get(d.id):null,
    rincian: limitedDetails.filter((l) => l.deposit_id === d.id).map((l) => ({
      barang: l.item_name,
      beratGram: l.grams,
      beratSahGram:confirmedGrams.byLine.has(l.line_id)?confirmedGrams.byLine.get(l.line_id):null,
      tarifWargaRpPerKg: l.citizen_rate_rp_per_kg,
      estimasiRp: l.estimated_rp
    }))
  }));
  const member=await one(db,`SELECT m.id,m.display_name AS nama,h.house_code AS rumah FROM members m
    LEFT JOIN households h ON h.id=m.household_id WHERE m.id=?`,[memberId]);
  return {
    ok: true,
    anggota:{id:member?.id||memberId,nama:member?.nama||'',rumah:member?.rumah||''},
    saldoTersediaRp: Number(balance?.available_rp || 0),
    // "Masuk" adalah kredit bersih; koreksi pembatalan tidak boleh tetap tercatat
    // sebagai pemasukan aktif. Mutasi asli tetap dipertahankan untuk audit.
    totalMasukRp: Number(balance?.credit_total_rp || 0),
    totalCairRp: Number(balance?.payout_total_rp || 0),
    saldoTabunganRp: cashBalance+locked,
    saldoMenungguPenjualanRp: locked,
    estimasiMenungguRp: locked, // Older portal clients.
    riwayatLengkap: !(hasMoreDeposits||hasMoreDetails||hasMoreLedger),
    riwayatTerpotong: { setoran: hasMoreDeposits, rincian: hasMoreDetails, mutasi: hasMoreLedger },
    setoran: ownDeposits,
    mutasi: (ledger.results || []).slice(0,100).map((l) => ({ id: l.id, tanggal: l.transaction_on, jenis: l.kind, jumlahRp: l.amount_rp, keterangan: l.note,batchId:l.batch_id,referenceId:l.reference_id }))
  };
}
__name(ownSavings, "ownSavings");
async function accountActivationPreview(db) {
  const result = await db.prepare(`SELECT a.id,a.member_id,a.username,a.role,a.status,a.password_scheme,
    h.house_code,m.display_name
    FROM accounts a LEFT JOIN members m ON m.id=a.member_id
    LEFT JOIN households h ON h.id=m.household_id
    WHERE a.role IN ('anggota','admin')
    ORDER BY a.role,a.username LIMIT 100`).all();
  const accounts = (result.results || []).map((a) => ({
    id: a.id,
    member_id: a.member_id || null,
    username: a.username,
    role: a.role,
    status: a.status,
    nama: a.display_name || null,
    rumah: a.house_code || null,
    perluAktivasi: a.status === "nonaktif" && a.password_scheme === "pending"
  }));
  return { ok: true, jumlah: accounts.length, akun: accounts };
}
__name(accountActivationPreview, "accountActivationPreview");

async function manageMemberIdentity(request,env,who){
 if(who?.role!=='superadmin')return safeError('Hanya Superadmin yang dapat mengubah identitas.',403);
 const origin=request.headers.get('origin')||'';
 if(origin&&!['https://flamboyan4.web.id','https://www.flamboyan4.web.id'].includes(origin))return safeError('Asal permintaan ditolak.',403);
 let p;try{p=await requestJson(request)}catch{return safeError('JSON tidak valid.',400)}
 const action=String(p.action||''),accountId=String(p.accountId||'');
 if(!['edit','deactivate','handover'].includes(action)||!/^account:[A-Za-z0-9_-]{1,100}$/.test(accountId))return safeError('Aksi/ID akun tidak valid.',400);
 const db=env.DB;
 const current=await db.prepare('SELECT a.id,a.username,a.member_id,a.role,a.status,m.household_id,m.display_name AS name,m.status AS member_status,h.house_code FROM accounts a JOIN members m ON m.id=a.member_id JOIN households h ON h.id=m.household_id WHERE a.id=? LIMIT 1').bind(accountId).first();
 if(!current||current.role!=='anggota')return safeError('Hanya akun anggota yang dapat diubah.',404);
 const name=String(p.name||'').trim();
 if(action!=='deactivate'&&(name.length<2||name.length>160))return safeError('Nama harus 2–160 karakter.',400);
 const audit=(type,target,before,after)=>db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) VALUES(?,?,'accounts',?,'accounts',?,?,?)").bind('audit:'+crypto.randomUUID(),who.id,type,target,JSON.stringify(before),JSON.stringify(after));
 if(action==='edit'){
  if(current.status!=='aktif'||current.member_status!=='aktif')return safeError('Identitas lama sudah nonaktif.',409);
  if(name===current.name)return json({ok:true,unchanged:true});
  try{await db.batch([
   db.prepare('UPDATE members SET display_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(name,current.member_id),
   db.prepare('UPDATE member_account_profiles SET display_name=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?').bind(name,accountId),
   db.prepare('UPDATE bookkeeping_payers SET display_name=? WHERE member_id=?').bind(name,current.member_id),
   audit('edit_member_name',accountId,{name:current.name},{name})
  ])}catch{return safeError('Nama tidak tersimpan; database tetap utuh.',409)}
  return json({ok:true,updated:true});
 }
 if(current.status!=='aktif'||current.member_status!=='aktif')return safeError('Akun sudah nonaktif. Muat ulang.',409);
 if(action==='deactivate'){
  if(p.confirmation!=='NONAKTIFKAN AKUN')return safeError('Konfirmasi salah.',400);
  try{await db.batch([
   db.prepare("UPDATE accounts SET status='nonaktif',updated_at=CURRENT_TIMESTAMP WHERE id=? AND role='anggota' AND status='aktif'").bind(accountId),
   db.prepare("UPDATE members SET status='nonaktif',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(current.member_id),
   db.prepare('UPDATE bookkeeping_payers SET active=0 WHERE member_id=?').bind(current.member_id),
   db.prepare('UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE account_id=? AND revoked_at IS NULL').bind(accountId),
   audit('deactivate_member',accountId,current,{status:'nonaktif'})
  ])}catch{return safeError('Penonaktifan gagal, semua perubahan dibatalkan.',409)}
  return json({ok:true,deactivated:true,historyPreserved:true});
 }
 if(p.confirmation!=='GANTI PENGHUNI')return safeError('Konfirmasi ganti penghuni salah.',400);
 const username=String(p.username||'').trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9-]{3,39}$/.test(username)||username===current.username)return safeError('Username baru wajib berbeda, 4–40 karakter huruf kecil/angka/tanda hubung.',400);
 if(await db.prepare('SELECT id FROM accounts WHERE username=? LIMIT 1').bind(username).first())return safeError('Username sudah dipakai.',409);
 const memberId='member:api:'+crypto.randomUUID(),payerId='payer:'+crypto.randomUUID(),newAccountId='account:'+crypto.randomUUID(),occupancyId='occupancy:api:'+crypto.randomUUID(),hash=await passwordHash('1234');
 const before={accountId,memberId:current.member_id,name:current.name,house:current.house_code};
 // Older staging databases may lack the optional occupancy end-date column.
 const occupancyColumns=await db.prepare('PRAGMA table_info(household_occupancy_history)').all();
 const hasEndDate=(occupancyColumns.results||[]).some(c=>c.name==='ended_on');
 const endOccupancy=hasEndDate?
   db.prepare("UPDATE household_occupancy_history SET status='selesai',ended_on=date('now') WHERE member_id=? AND status='aktif'").bind(current.member_id):
   db.prepare("UPDATE household_occupancy_history SET status='selesai' WHERE member_id=? AND status='aktif'").bind(current.member_id);
 try{await db.batch([
  db.prepare("UPDATE accounts SET status='nonaktif',updated_at=CURRENT_TIMESTAMP WHERE id=? AND role='anggota' AND status='aktif'").bind(accountId),
  db.prepare("UPDATE members SET status='nonaktif',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(current.member_id),
  db.prepare('UPDATE bookkeeping_payers SET active=0 WHERE member_id=?').bind(current.member_id),
  db.prepare('UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE account_id=? AND revoked_at IS NULL').bind(accountId),
  endOccupancy,
  db.prepare("INSERT INTO members(id,household_id,display_name,status,joined_at) VALUES(?,?,?,'aktif',date('now'))").bind(memberId,current.household_id,name),
  db.prepare("INSERT INTO bookkeeping_payers(id,household_id,member_id,display_name,payer_type,active) VALUES(?,?,?,?,'warga',1)").bind(payerId,current.household_id,memberId,name),
  db.prepare("INSERT INTO household_occupancy_history(id,household_id,member_id,started_on,status) VALUES(?,?,?,date('now'),'aktif')").bind(occupancyId,current.household_id,memberId),
  db.prepare("INSERT INTO accounts(id,member_id,username,role,status,password_hash,password_scheme,must_change_password) VALUES(?,?,?,'anggota','aktif',?,'pbkdf2-sha256',0)").bind(newAccountId,memberId,username,hash),
  audit('handover_member',accountId,before,{newAccountId,newMemberId:memberId,name,username,house:current.house_code})
 ])}catch{return safeError('Ganti penghuni belum tersimpan. Seluruh perubahan database dibatalkan.',409)}
 return json({ok:true,transferred:true,historyPreserved:true,memberId,newAccountId,username,passwordAwal:'1234'});
}
__name(manageMemberIdentity,'manageMemberIdentity');
async function activateMemberAccount(request, env, who) {
  let payload;
  try {
    payload = await requestJson(request);
  } catch {
    return safeError("Format permintaan tidak valid.", 400);
  }
  if (payload?.confirmation !== "AKTIFKAN AKUN WARGA") return safeError("Konfirmasi aktivasi diperlukan.", 400);
  const id = String(payload.accountId || "");
  if (!/^account:[A-Za-z0-9_-]{1,100}$/.test(id)) return safeError("ID akun tidak valid.", 400);
  const account = await env.DB.prepare(`SELECT a.id,a.username,a.status,a.password_hash,a.password_scheme,
    a.role,m.status AS member_status,h.house_code
    FROM accounts a JOIN members m ON m.id=a.member_id
    JOIN households h ON h.id=m.household_id
    WHERE a.id=? LIMIT 1`).bind(id).first();
  if (!account || account.role !== "anggota" || account.member_status !== "aktif") return safeError("Akun warga tidak ditemukan atau tidak aktif.", 404);
  if (account.status !== "nonaktif" || account.password_hash || account.password_scheme !== "pending") return safeError("Akun sudah diaktifkan atau membutuhkan pemeriksaan.", 409);
  const normalHouse = String(account.house_code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const normalUsername = String(account.username || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!normalHouse || normalHouse !== normalUsername) return safeError("Nomor rumah dan username perlu diperiksa dahulu.", 409);
  const hashed = await passwordHash("1234");
  const updated = await env.DB.prepare(`UPDATE accounts SET password_hash=?,password_scheme='pbkdf2-sha256',
    status='aktif',must_change_password=0,failed_attempts=0,locked_until=NULL,
    updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND role='anggota' AND status='nonaktif' AND password_hash IS NULL
    AND password_scheme='pending'`).bind(hashed, id).run();
  if (updated.meta?.changes !== 1) return safeError("Aktivasi sudah diproses. Muat ulang daftar akun.", 409);
  await env.DB.prepare(`INSERT INTO audit_log
    (id,actor_account_id,scope,action,target_type,target_id,reason)
    VALUES (?,?,?,?,?,?,?)`).bind(
    crypto.randomUUID(),
    who.id,
    "accounts",
    "activate_member",
    "accounts",
    id,
    "Aktivasi awal akun warga melalui superadmin staging"
  ).run();
  return json({ ok: true, message: "Akun warga berhasil diaktifkan.", username: account.username, passwordAwal: "1234" });
}
__name(activateMemberAccount, "activateMemberAccount");
async function resetMemberPassword(request,env,who) {
  let payload;
  try { payload=await requestJson(request) } catch { return safeError("Format permintaan tidak valid.",400) }
  if(payload?.confirmation!=="RESET PASSWORD WARGA") return safeError("Konfirmasi reset diperlukan.",400);
  const id=String(payload.accountId||"");
  if(!/^account:[A-Za-z0-9_-]{1,100}$/.test(id))return safeError("ID akun tidak valid.",400);
  const account=await env.DB.prepare(`SELECT a.id,a.username,a.role,a.status,a.password_scheme,
    m.status AS member_status FROM accounts a JOIN members m ON m.id=a.member_id
    WHERE a.id=? LIMIT 1`).bind(id).first();
  if(!account||account.role!=="anggota"||account.status!=="aktif"||account.member_status!=="aktif")
    return safeError("Akun anggota aktif tidak ditemukan.",404);
  if(account.password_scheme!=="pbkdf2-sha256")return safeError("Akun memerlukan pemeriksaan sebelum reset.",409);
  const hashed=await passwordHash("1234");
  await env.DB.batch([
    env.DB.prepare(`UPDATE accounts SET password_hash=?,password_scheme='pbkdf2-sha256',must_change_password=0,
      failed_attempts=0,locked_until=NULL,updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND role='anggota' AND status='aktif'`).bind(hashed,id),
    env.DB.prepare("UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE account_id=? AND revoked_at IS NULL").bind(id),
    env.DB.prepare(`INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason)
      VALUES(?,?,'accounts','reset_member_password','accounts',?,'Reset password awal oleh pengelola')`).bind(crypto.randomUUID(),who.id,id)
  ]);
  return json({ok:true,username:account.username,passwordAwal:"1234",message:"Password anggota direset dan semua sesi lamanya berakhir."});
}
__name(resetMemberPassword,"resetMemberPassword");
async function activateBankAdmin(request, env, who) {
  let payload;
  try {
    payload = await requestJson(request);
  } catch {
    return safeError("Format permintaan tidak valid.", 400);
  }
  const password = String(payload.password || "");
  if (payload.confirmation !== "AKTIFKAN ADMIN" || password.length < 4 || password.length > 128)
    return safeError("Konfirmasi dan password admin minimal 4 karakter diperlukan.", 400);
  const account = await env.DB.prepare("SELECT id,role,status,password_hash,password_scheme FROM accounts WHERE username=? LIMIT 1").bind("admin").first();
  if (!account || account.role !== "admin" || account.status !== "nonaktif" || account.password_hash || account.password_scheme !== "pending")
    return safeError("Akun admin tidak tersedia untuk aktivasi.", 409);
  const hashed = await passwordHash(password);
  const result = await env.DB.prepare(`UPDATE accounts SET password_hash=?,password_scheme='pbkdf2-sha256',
    status='aktif',must_change_password=0,failed_attempts=0,locked_until=NULL,
    updated_at=CURRENT_TIMESTAMP WHERE id=? AND role='admin' AND status='nonaktif'
    AND password_hash IS NULL AND password_scheme='pending'`).bind(hashed, account.id).run();
  if (result.meta?.changes !== 1) return safeError("Akun admin sudah diproses.", 409);
  await env.DB.prepare(`INSERT INTO audit_log
    (id,actor_account_id,scope,action,target_type,target_id,reason)
    VALUES (?,?,?,?,?,?,?)`).bind(
    crypto.randomUUID(),
    who.id,
    "accounts",
    "activate_admin",
    "accounts",
    account.id,
    "Aktivasi awal admin Bank Sampah melalui superadmin staging"
  ).run();
  return json({ ok: true, message: "Akun admin Bank Sampah berhasil diaktifkan." });
}
__name(activateBankAdmin, "activateBankAdmin");
function rupiahSaleLine(grams, rate) {
  if (!Number.isSafeInteger(grams) || grams <= 0 || grams > 1e9 || !Number.isSafeInteger(rate) || rate < 0 || rate > 1e7) throw new Error("Berat atau harga tidak valid");
  const raw = grams * rate;
  if (!Number.isSafeInteger(raw)) throw new Error("Nominal terlalu besar");
  return Math.round(raw / 1e3);
}
__name(rupiahSaleLine, "rupiahSaleLine");
function validatedSalePayload(input) {
  if (!input || typeof input !== "object") throw Error("Input tidak valid");
  if (typeof input.requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(input.requestId)) throw Error("ID permintaan wajib berupa UUID");
  if (typeof input.batchId !== "string" || input.batchId.length > 100 || !input.batchId.trim()) throw Error("Batch tidak valid");
  if (!validDateOnly(input.soldOn)||input.soldOn>new Date(Date.now()+7*3600000).toISOString().slice(0,10)) throw Error("Tanggal jual tidak valid atau masih mendatang");
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 30) throw Error("Masukkan 1\u201330 jenis barang");
  const seen = /* @__PURE__ */ new Set(), lines = [];
  for (const line of input.lines) {
    const item = String(line.itemId || "").trim();
    if (!item || item.length > 100 || seen.has(item)) throw Error("Jenis barang kosong atau ganda");
    seen.add(item);
    const grams = Number(line.grams), rate = Number(line.priceRpPerKg);
    const unsoldGrams=Number(line.unsoldGrams??0);
    if(!Number.isSafeInteger(unsoldGrams)||unsoldGrams<0||unsoldGrams>10000000)throw Error("Sisa stok (gram) tidak valid");
    lines.push({ item, grams, rate, unsoldGrams, total: rupiahSaleLine(grams, rate) });
  }
  const gross = lines.reduce((sum, l) => sum + l.total, 0);
  const received = Number(input.receivedRp);
  if (!Number.isSafeInteger(received) || received < 0 || received > gross) throw Error("Uang diterima di luar batas");
  const adjustment = String(input.adjustmentNote || "").trim();
  if (received !== gross && (!adjustment || adjustment.length > 300)) throw Error("Selisih uang wajib ada keterangan");
  const buyer = String(input.buyerName || "").trim();
  const receiptNo = String(input.receiptNo || "").trim();
  const evidenceUrl = String(input.evidenceUrl || "").trim();
  if (buyer.length > 100 || adjustment.length > 300) throw Error("Keterangan terlalu panjang");
  if (receiptNo.length > 80 || /[\x00-\x1F\x7F]/.test(receiptNo)) throw Error("Nomor nota maksimal 80 karakter tanpa baris baru");
  if (evidenceUrl && (evidenceUrl.length > 500 || !/^https:\/\//i.test(evidenceUrl))) throw Error("Link bukti harus HTTPS (maks. 500 karakter)");
  return { requestId: input.requestId, batchId: input.batchId, soldOn: input.soldOn, buyer, lines, gross, received, adjustment, receiptNo, evidenceUrl };
}
__name(validatedSalePayload, "validatedSalePayload");
async function salePreview(request, env, who) {
  const denied = requireRole(who, ["admin", "superadmin"]);
  if (denied) return denied;
  let input;
  try {
    input = validatedSalePayload(await requestJson(request));
  } catch (e) {
    return safeError(e.message, 400);
  }
  const batch = await env.DB.prepare("SELECT status FROM waste_batches WHERE id=?").bind(input.batchId).first();
  if (!batch || !["draft", "siap"].includes(batch.status)) return safeError("Batch tidak bisa digunakan untuk penjualan.", 409);
  const validItems = await env.DB.prepare("SELECT id FROM waste_items WHERE active=1").all();
  const itemIds = new Set((validItems.results || []).map((r) => r.id));
  if (input.lines.some((l) => !itemIds.has(l.item))) return safeError("Ada jenis barang tidak aktif.", 400);
  const prior = await env.DB.prepare("SELECT id FROM waste_sales WHERE batch_id=? AND status != 'dibatalkan' LIMIT 1").bind(input.batchId).first();
  if (prior) return safeError("Batch memiliki penjualan yang belum dibatalkan.", 409);
  return json({ ok: true, mode: "preview", batchId: input.batchId, lines: input.lines, grossRp: input.gross, receivedRp: input.received, differenceRp: input.gross - input.received, adjustmentNote: input.adjustment, status: "draft", note: "Pratinjau, tidak mengubah saldo." });
}
__name(salePreview, "salePreview");
async function saleCreateDraft(request, env, who) {
  const denied = requireRole(who, ["admin", "superadmin"]);
  if (denied) return denied;
  if (env.BANK_WRITE_ENABLED !== "true" || env.SALE_DRAFT_ENABLED !== "true") return safeError("Pencatatan draft penjualan Bank Sampah masih terkunci.", 503);
  let input;
  try {
    input = validatedSalePayload(await requestJson(request));
  } catch (e) {
    return safeError(e.message, 400);
  }
  const prepared=await one(env.DB,"SELECT * FROM bank_v3_batches WHERE batch_id=?",[input.batchId]);
  if(prepared)return bankV3SaleDraft(request,env,who,input,prepared);
  return safeError("Siapkan lembar timbang terlebih dahulu agar stok dan tarif warga dapat dikunci.",409);
}
__name(saleCreateDraft, "saleCreateDraft");

// BANK_V3_DRAFT_START
async function bankV3SaleDraft(request,env,who,input,prepared){
 const db=env.DB;
 if(prepared.sale_id)return safeError("Kelompok ini sudah digunakan untuk penjualan.",409);
 const lots=await bankV3EligibleLots(db,input.batchId,true);
 if(!lots.length)return safeError("Stok yang dikunci untuk penjualan tidak ditemukan.",409);
 const available=new Map();
 for(const l of lots)available.set(l.waste_item_id,(available.get(l.waste_item_id)||0)+Number(l.remaining_grams));
 for(const l of input.lines){
  const stock=available.get(l.item)||0;
  if(l.grams>stock||l.grams+l.unsoldGrams>stock)
   return safeError("Berat jual dan stok tersisa untuk "+l.item+" melebihi persiapan lembar timbang.",409);
 }
 const prices=new Map();
 {
  for(const l of input.lines){
   const price=await one(db,"SELECT citizen_rate_rp_per_kg AS rate FROM waste_prices WHERE waste_item_id=? AND effective_from<=? ORDER BY effective_from DESC,id DESC LIMIT 1",[l.item,input.soldOn]);
   if(!price||!Number.isSafeInteger(price.rate)||price.rate<1)
    return safeError("Harga beli warga belum tersedia untuk jenis "+l.item+" pada tanggal penjualan.",409);
   prices.set(l.item,price.rate);
  }
 }
 const stmts=[
  db.prepare("INSERT INTO waste_sales(id,batch_id,sold_on,buyer_name,amount_gross_rp,amount_received_rp,status,created_by) VALUES(?,?,?,?,?,?,'draft',?)")
   .bind(input.requestId,input.batchId,input.soldOn,input.buyer||null,input.gross,input.received,who.id)
 ];
 for(const l of input.lines){
  stmts.push(db.prepare("INSERT INTO waste_sale_lines(id,sale_id,waste_item_id,grams,actual_rate_rp_per_kg,total_rp) VALUES(?,?,?,?,?,?)")
   .bind(crypto.randomUUID(),input.requestId,l.item,l.grams,l.rate,l.total));
  stmts.push(db.prepare("INSERT INTO bank_v3_sale_unsold(sale_id,waste_item_id,unsold_grams,price_snapshot_rp_per_kg) VALUES(?,?,?,?)")
   .bind(input.requestId,l.item,l.unsoldGrams,prices.get(l.item)??null));
 }
 if(input.receiptNo||input.evidenceUrl)stmts.push(db.prepare("INSERT INTO waste_sale_receipts(sale_id,receipt_no,evidence_url,updated_by) VALUES(?,?,?,?)")
  .bind(input.requestId,input.receiptNo,input.evidenceUrl,who.id));
 stmts.push(db.prepare("UPDATE bank_v3_batches SET method='fixed_buy_price',citizen_percent=100,sale_id=CASE WHEN sale_id IS NULL THEN ? ELSE '__SALE_DUPLICATE__' END WHERE batch_id=?")
  .bind(input.requestId,input.batchId));
 stmts.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','v3_sale_draft','waste_sales',?,?,?)")
  .bind("audit:bank-v3-draft:"+input.requestId,who.id,input.requestId,input.adjustment||"Hasil lapak dari lembar timbang asli",JSON.stringify({gross:input.gross,received:input.received,unsold:input.lines.map(x=>[x.item,x.unsoldGrams]),policyId:prepared.policy_id,method:"fixed_buy_price"})));
 try{await db.batch(stmts)}catch{return safeError("Gagal mencatat hasil lapak; kelompok atau stok mungkin sudah berubah. Tidak ada saldo yang disahkan.",409)}
 return json({ok:true,id:input.requestId,status:"draft",grossRp:input.gross,receivedRp:input.received,confirmed:false},201);
}
__name(bankV3SaleDraft,"bankV3SaleDraft");
// BANK_V3_DRAFT_END

// Penjualan kolektif: satu nomor dari kelompok, rekap jenis terisi otomatis.
// Status "siap" membekukan setoran agar lembar yang dibawa ke lapak tidak berubah.
// BANK_V3_SHEET_START
// Fresh member deposits are projected until preparation, then immutable member
// lots are created. Previously unsold member lots and physical Bank lots carry on.
async function bankV3EligibleLots(db,batchId,ready){
 if(ready)return list(db,"SELECT l.* FROM bank_v3_inventory_lots l WHERE l.reserved_batch_id=? AND l.remaining_grams>0 ORDER BY l.waste_item_id,l.id",[batchId]);
 const owned=await list(db,"SELECT l.* FROM bank_v3_inventory_lots l WHERE l.remaining_grams>0 AND l.reserved_batch_id IS NULL AND (l.owner_kind='bank' OR l.source_deposit_id IN (SELECT d.id FROM waste_deposits d JOIN waste_batches b ON b.id=d.batch_id WHERE (d.batch_id=? AND d.status='estimasi') OR (b.status='disahkan' AND EXISTS(SELECT 1 FROM bank_v3_inventory_movements m WHERE m.lot_id=l.id)))) ORDER BY l.waste_item_id,l.id",[batchId]);
 const fresh=await list(db,"SELECT dl.id AS source_line_id,dl.deposit_id AS source_deposit_id,d.member_id,dl.waste_item_id,dl.grams AS initial_grams,dl.grams AS remaining_grams,d.deposited_on FROM waste_deposit_lines dl JOIN waste_deposits d ON d.id=dl.deposit_id LEFT JOIN bank_v3_inventory_lots l ON l.source_line_id=dl.id WHERE d.batch_id=? AND d.status='estimasi' AND l.id IS NULL ORDER BY dl.id",[batchId]);
 return owned.concat(fresh.map(x=>({id:"stock:member:"+x.source_line_id,owner_kind:"member",...x,reserved_batch_id:null})));
}
__name(bankV3EligibleLots,"bankV3EligibleLots");
async function bankSaleSheet(request,env,who,url){
 const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
 const write=request.method==="POST",db=env.DB;
 if(write&&env.BANK_WRITE_ENABLED!=="true")return safeError("Persiapan belum diaktifkan.",503);
 let input={};
 if(write){try{input=await requestJson(request)}catch{return safeError("Input tidak valid.",400)}}
 const batchId=String(write?input.batchId:url.searchParams.get("batchId")||"").trim();
 if(!batchId||batchId.length>120)return safeError("Pilih kelompok setoran.",400);
 const batch=await one(db,"SELECT id,label,status FROM waste_batches WHERE id=?",[batchId]);
 if(!batch||!["draft","siap"].includes(batch.status))return safeError("Kelompok tidak tersedia untuk penjualan.",409);
 const active=await one(db,"SELECT id FROM waste_sales WHERE batch_id=? AND status!='dibatalkan' LIMIT 1",[batchId]);
 if(active)return safeError("Kelompok sudah memiliki penjualan aktif.",409);
 let reserved=await one(db,"SELECT batch_id,method,citizen_percent,policy_id FROM bank_v3_batches WHERE batch_id=?",[batchId]);
 if(write&&input.action==="reopen"){
  if(batch.status==="siap"){
   if(reserved){
    try{await db.batch([
     db.prepare("UPDATE bank_v3_inventory_lots SET reserved_batch_id=NULL WHERE reserved_batch_id=?").bind(batchId),
     db.prepare("DELETE FROM bank_v3_batches WHERE batch_id=? AND sale_id IS NULL").bind(batchId),
     db.prepare("UPDATE waste_batches SET status='draft' WHERE id=? AND status='siap'").bind(batchId),
     db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason) VALUES(?,?,'banksampah','reopen_v3_sheet','waste_batches',?,?)").bind(crypto.randomUUID(),who.id,batchId,"Buka kembali persiapan sebelum penjualan")
    ])}catch{return safeError("Tidak dapat membuka kembali persiapan.",409)}
   }else{
    const result=await db.prepare("UPDATE waste_batches SET status='draft' WHERE id=? AND status='siap' AND NOT EXISTS(SELECT 1 FROM waste_sales WHERE batch_id=? AND status!='dibatalkan')").bind(batchId,batchId).run();
    if(result.meta?.changes!==1)return safeError("Kelompok sudah berubah.",409);
   }
  }
  return json({ok:true,batchId,status:"draft"});
 }
 if(write&&input.action!=="prepare")return safeError("Aksi persiapan tidak dikenal.",400);
 if(write&&!reserved){
  const lots=await bankV3EligibleLots(db,batchId,false);
  if(!lots.length)return safeError("Tidak ada stok tersedia untuk kelompok penjualan.",409);
  const policy=await bankV3CurrentPolicy(db);
  const stmts=[];
  for(const lot of lots.filter(x=>x.source_line_id&&!x.created_by)){
   stmts.push(db.prepare("INSERT OR IGNORE INTO bank_v3_inventory_lots(id,owner_kind,member_id,source_deposit_id,source_line_id,request_key,waste_item_id,deposited_on,initial_grams,remaining_grams,created_by) VALUES(?,'member',?,?,?,?,?,?,?,?,?)")
    .bind(lot.id,lot.member_id,lot.source_deposit_id,lot.source_line_id,null,lot.waste_item_id,lot.deposited_on,lot.initial_grams,lot.remaining_grams,who.id));
  }
  stmts.push(db.prepare("INSERT INTO bank_v3_batches(batch_id,policy_id,method,citizen_percent,prepared_by) VALUES(?,?,?,?,?)").bind(batchId,policy.policyId,policy.method,policy.wargaPercent,who.id));
  stmts.push(db.prepare("UPDATE waste_batches SET status='siap' WHERE id=? AND status IN ('draft','siap') AND NOT EXISTS(SELECT 1 FROM waste_sales WHERE batch_id=? AND status!='dibatalkan')").bind(batchId,batchId));
  for(const lot of lots)stmts.push(db.prepare("UPDATE bank_v3_inventory_lots SET reserved_batch_id=CASE WHEN remaining_grams=? AND reserved_batch_id IS NULL THEN ? ELSE '__LOCK_FAILURE__' END WHERE id=?")
   .bind(lot.remaining_grams,batchId,lot.id));
  stmts.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','prepare_v3_sale_sheet','waste_batches',?,?,?)")
   .bind("audit:bank-v3-sheet:"+batchId,who.id,batchId,"Mengunci stok penjualan kolektif",JSON.stringify({policy,lotIds:lots.map(x=>x.id)})));
  try{await db.batch(stmts)}catch{return safeError("Stok berubah atau sudah disiapkan transaksi lain. Muat ulang lembar.",409)}
  reserved=await one(db,"SELECT batch_id,method,citizen_percent,policy_id FROM bank_v3_batches WHERE batch_id=?",[batchId]);
 }
 const ready=!!reserved;
 const lots=await bankV3EligibleLots(db,batchId,ready);
 const sums=new Map();
 for(const l of lots){
  let x=sums.get(l.waste_item_id);if(!x){x={itemId:l.waste_item_id,grams:0,bankGrams:0,memberGrams:0};sums.set(l.waste_item_id,x)}
  const n=Number(l.remaining_grams);x.grams+=n;
  if(l.owner_kind==="bank")x.bankGrams+=n;else x.memberGrams+=n;
 }
 const items=await list(db,"SELECT id,name,category FROM waste_items WHERE active=1",[]);
 const catalog=new Map(items.map(i=>[i.id,i]));
 const lines=await Promise.all([...sums.values()].map(async x=>{
  const item=catalog.get(x.itemId);
  const last=await one(db,"SELECT sl.actual_rate_rp_per_kg AS price FROM waste_sale_lines sl JOIN waste_sales s ON s.id=sl.sale_id WHERE sl.waste_item_id=? AND s.status='terkonfirmasi' ORDER BY s.sold_on DESC,sl.id DESC LIMIT 1",[x.itemId]);
  return {...x,name:item?.name||x.itemId,category:item?.category||"",lastPrice:Number(last?.price||0)};
 }));
 lines.sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
 const count=await one(db,"SELECT COUNT(*) AS n FROM waste_deposits WHERE batch_id=? AND status='estimasi'",[batchId]);
 const saleNumber="BSF4-J-"+String(batch.label||batch.id).replace(/[^A-Za-z0-9-]/g,"").slice(0,48).toUpperCase();
 return json({ok:true,batchId,saleNumber,status:ready?"siap":batch.status,depositCount:Number(count?.n||0),
  totalGrams:lines.reduce((n,x)=>n+x.grams,0),bankGrams:lines.reduce((n,x)=>n+x.bankGrams,0),
  memberGrams:lines.reduce((n,x)=>n+x.memberGrams,0),policyMethod:reserved?.method||null,
  lines});
}
__name(bankSaleSheet,"bankSaleSheet");
// BANK_V3_SHEET_END

// Catat pelunasan pada draft penjualan; tidak pernah mengubah transaksi yang telah sah.
async function bankSalePayment(request,env,who){
 const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
 if(env.BANK_WRITE_ENABLED!=="true")return safeError("Pencatatan pembayaran belum diaktifkan.",503);
 let data;try{data=await requestJson(request)}catch{return safeError("Input pembayaran tidak valid.",400)}
 const saleId=String(data.saleId||"").trim();
 if(!saleId||saleId.length>128)return safeError("Nomor penjualan tidak valid.",400);
 const sale=await one(env.DB,"SELECT s.id,s.status,s.batch_id,s.amount_gross_rp,s.amount_received_rp,b.status AS batch_status FROM waste_sales s JOIN waste_batches b ON b.id=s.batch_id WHERE s.id=?",[saleId]);
 if(!sale||sale.status!=="draft"||!["draft","siap"].includes(sale.batch_status))return safeError("Hanya draft penjualan yang dapat dilunasi.",409);
 if(await one(env.DB,"SELECT id FROM waste_allocations WHERE batch_id=?",[sale.batch_id]))return safeError("Penjualan telah disahkan.",409);
 const received=Number(data.receivedRp);
 if(!Number.isSafeInteger(received)||received<Number(sale.amount_received_rp)||received>Number(sale.amount_gross_rp))
   return safeError("Jumlah diterima harus mencakup pembayaran sebelumnya dan tidak melebihi total jual.",400);
 if(received===Number(sale.amount_received_rp))return json({ok:true,id:saleId,receivedRp:received,unchanged:true});
 const note=String(data.note||"").trim();
 if(note.length<5||note.length>250)return safeError("Catatan pelunasan minimal 5 karakter.",400);
 const sql=[env.DB.prepare("UPDATE waste_sales SET amount_received_rp=? WHERE id=? AND status='draft' AND amount_received_rp=? AND NOT EXISTS(SELECT 1 FROM waste_allocations WHERE batch_id=?)")
  .bind(received,saleId,sale.amount_received_rp,sale.batch_id),
  env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json) SELECT ?,?,'banksampah','payment_sale_draft','waste_sales',?,?,?,? WHERE changes()=1")
   .bind(crypto.randomUUID(),who.id,saleId,note,JSON.stringify({receivedRp:sale.amount_received_rp}),JSON.stringify({receivedRp:received}))];
 const result=await env.DB.batch(sql);
 if(result[0]?.meta?.changes!==1)return safeError("Pembayaran berubah. Muat ulang transaksi.",409);
 return json({ok:true,id:saleId,receivedRp:received,status:"draft"});
}
__name(bankSalePayment,"bankSalePayment");

// Harga warga selalu dari tarif warga. Harga jual lapak tidak dikirim ke akun anggota.
async function bankMemberPriceList(db,who){
  const denied=requireRole(who,["anggota","admin","superadmin"]);if(denied)return denied;
  const rows=await list(db,"SELECT i.id,i.name,CASE WHEN LOWER(i.name) LIKE '%duplex%' OR LOWER(i.name) LIKE '%duplek%' THEN 'Kertas' ELSE i.category END AS category,p.citizen_rate_rp_per_kg AS priceRpPerKg,p.effective_from AS effectiveFrom FROM waste_items i LEFT JOIN waste_prices p ON p.id=(SELECT p2.id FROM waste_prices p2 WHERE p2.waste_item_id=i.id AND p2.effective_from<=date('now','+7 hours') ORDER BY p2.effective_from DESC,p2.id DESC LIMIT 1) WHERE i.active=1 ORDER BY i.category,CASE WHEN p.citizen_rate_rp_per_kg IS NULL THEN 1 ELSE 0 END,p.citizen_rate_rp_per_kg ASC,i.name LIMIT 250",[]);
  const policy=await bankV3CurrentPolicy(db);
  return json({ok:true,items:rows,method:policy.method,estimated:policy.method==="percentage",effectiveFrom:policy.effectiveFrom});
}
__name(bankMemberPriceList,"bankMemberPriceList");

// Metadata bukti fisik dapat dilengkapi setelah penjualan tercatat, termasuk
// sesudah rekonsiliasi. Tidak mengubah nominal, status, tanggal, atau barang.
async function bankUpdateSaleReceipt(request,env,who) {
  const denied=requireRole(who,["admin","superadmin"]);
  if(denied)return denied;
  if(env.BANK_WRITE_ENABLED!=="true")return safeError("Pengelolaan nota penjualan belum diaktifkan.",503);
  let data;
  try{data=await requestJson(request)}catch(e){return safeError("Input nota tidak valid.",400)}
  const saleId=String(data?.saleId||"").trim();
  const receiptNo=String(data?.receiptNo||"").trim();
  const evidenceUrl=String(data?.evidenceUrl||"").trim();
  if(!saleId||saleId.length>128||/[\x00-\x1F\x7F]/.test(saleId))return safeError("Referensi penjualan tidak valid.",400);
  if(receiptNo.length>80||/[\x00-\x1F\x7F]/.test(receiptNo))return safeError("Nomor nota terlalu panjang atau tidak valid.",400);
  if(evidenceUrl&&(evidenceUrl.length>500||!/^https:\/\//i.test(evidenceUrl)))return safeError("Link bukti harus HTTPS, maksimal 500 karakter.",400);
  const prev=await env.DB.prepare(`SELECT s.status,COALESCE(r.receipt_no,'') AS receipt_no,COALESCE(r.evidence_url,'') AS evidence_url
    FROM waste_sales s LEFT JOIN waste_sale_receipts r ON r.sale_id=s.id WHERE s.id=?`).bind(saleId).first();
  if(!prev)return safeError("Penjualan tidak ditemukan.",404);
  if(prev.status==="dibatalkan")return safeError("Nomor nota transaksi batal tidak boleh diubah.",409);
  if(prev.receipt_no===receiptNo&&prev.evidence_url===evidenceUrl)
    return json({ok:true,id:saleId,receiptNo,evidenceUrl,unchanged:true});
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO waste_sale_receipts(sale_id,receipt_no,evidence_url,updated_by)
      VALUES(?,?,?,?) ON CONFLICT(sale_id) DO UPDATE SET receipt_no=excluded.receipt_no,
      evidence_url=excluded.evidence_url,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP`)
      .bind(saleId,receiptNo,evidenceUrl,who.id),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,before_json,after_json) VALUES(?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),who.id,"banksampah","update_sale_receipt","waste_sales",saleId,
        "Koreksi nomor nota / bukti fisik",
        JSON.stringify({receiptNo:prev.receipt_no,evidenceUrl:prev.evidence_url}),
        JSON.stringify({receiptNo,evidenceUrl}))
  ]);
  return json({ok:true,id:saleId,receiptNo,evidenceUrl,message:"Nomor nota dan bukti penjualan diperbarui tanpa mengubah transaksi."});
}
__name(bankUpdateSaleReceipt, "bankUpdateSaleReceipt");
var rupiah = /* @__PURE__ */ __name((v) => Number.isSafeInteger(v) && v >= 0 && v <= 1e12, "rupiah");
// Satu aturan D1 untuk semua pengesahan baru. Transaksi yang sudah sah tetap utuh.
// BANK_WEEKLY_WEIGHING_START
// Recurrence policy is stored in app_settings: no new table or financial data changes.
const BANK_WEIGHING_DAY_KEY="BANK_WEIGHING_WEEKDAY";
const BANK_WEIGHING_RULE_KEY="BANK_WEIGHING_RULE_V2";
const BANK_WEIGHING_EXCEPTION_PREFIX="BANK_WEIGHING_EXCEPTION_V1:";
const BANK_WEEKDAYS=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
function bankScheduleDate(value){
 if(typeof value!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value))return null;
 const date=new Date(value+"T00:00:00Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date:null;
}
__name(bankScheduleDate,"bankScheduleDate");
function bankScheduleToday(){
 return new Date(Date.now()+7*3600000).toISOString().slice(0,10);
}
__name(bankScheduleToday,"bankScheduleToday");
function bankScheduleOccurrence(rule,on){
 const now=bankScheduleDate(on||bankScheduleToday());
 if(!now)return null;
 let date=new Date(now);
 if(rule.frequency==="biweekly"){
  const start=bankScheduleDate(rule.anchorDate);
  if(!start)return null;
  const elapsed=Math.ceil((now.getTime()-start.getTime())/86400000);
  const intervals=Math.max(0,Math.ceil(elapsed/14));
  date=new Date(start.getTime()+intervals*14*86400000);
 }else if(rule.frequency==="monthly"){
  const ordinal=rule.weekOfMonth,desired=Number(rule.dayOfMonth);
  if(![1,2,3,4,-1].includes(ordinal)&&(!Number.isSafeInteger(desired)||desired<1||desired>31))return null;
  const occurrence=(year,month)=>{
   if([1,2,3,4,-1].includes(ordinal)){
    const first=new Date(Date.UTC(year,month,1)),last=new Date(Date.UTC(year,month+1,0));
    const weekday=rule.weekday;
    return ordinal===-1?new Date(Date.UTC(year,month,last.getUTCDate()-(last.getUTCDay()-weekday+7)%7)):new Date(Date.UTC(year,month,1+(weekday-first.getUTCDay()+7)%7+7*(ordinal-1)));
   }
   return new Date(Date.UTC(year,month,Math.min(desired,new Date(Date.UTC(year,month+1,0)).getUTCDate())));
  };
  date=occurrence(now.getUTCFullYear(),now.getUTCMonth());
  if(date<now)date=occurrence(now.getUTCFullYear(),now.getUTCMonth()+1);
 }else{
  date.setUTCDate(date.getUTCDate()+(rule.weekday-date.getUTCDay()+7)%7);
 }
 return date.toISOString().slice(0,10);
}
__name(bankScheduleOccurrence,"bankScheduleOccurrence");
function bankScheduleAdd(value,days){const d=bankScheduleDate(value);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
function bankScheduleActual(rule,exceptions,from,until){
 const regular=[];let date=bankScheduleOccurrence(rule,from);
 for(let i=0;date&&date<=until&&i<400;i++){regular.push(date);date=bankScheduleOccurrence(rule,bankScheduleAdd(date,1))}
 const changes=new Map(exceptions.filter(e=>e.action!=="add").map(e=>[e.originalDate,e]));
 const dates=new Set(regular.filter(d=>!changes.has(d)));
 for(const e of exceptions)if(e.action!=="cancel"&&e.date>=from&&e.date<=until)dates.add(e.date);
 return {regular,actual:[...dates].sort()};
}
async function readBankWeighingDay(db){
 const [legacy,stored,exceptionRows]=await Promise.all([
  one(db,"SELECT setting_value FROM app_settings WHERE setting_key=?",[BANK_WEIGHING_DAY_KEY]),
  one(db,"SELECT setting_value FROM app_settings WHERE setting_key=?",[BANK_WEIGHING_RULE_KEY]),
  list(db,"SELECT setting_key,setting_value FROM app_settings WHERE substr(setting_key,1,?)=?",[BANK_WEIGHING_EXCEPTION_PREFIX.length,BANK_WEIGHING_EXCEPTION_PREFIX])
 ]);
 const day=Number(legacy?.setting_value??0);
 const oldWeekday=Number.isInteger(day)&&day>=0&&day<=6?day:0;
 let rule={frequency:"weekly",weekday:oldWeekday};
 if(stored?.setting_value){
  try{
   const value=JSON.parse(stored.setting_value);
   if(value&&["weekly","biweekly","monthly"].includes(value.frequency)){
    const weekday=Number(value.weekday);
    if(Number.isInteger(weekday)&&weekday>=0&&weekday<=6){
     const next={frequency:value.frequency,weekday};
     if(next.frequency==="biweekly"&&bankScheduleDate(value.anchorDate))
      next.anchorDate=value.anchorDate;
     else if(next.frequency==="monthly"&&[1,2,3,4,-1].includes(value.weekOfMonth)&&weekday===0)
      next.weekOfMonth=value.weekOfMonth;
     else if(next.frequency==="monthly"&&Number.isInteger(value.dayOfMonth)&&value.dayOfMonth>=1&&value.dayOfMonth<=31)
      next.dayOfMonth=value.dayOfMonth;
     if(next.frequency==="weekly"||next.anchorDate||next.dayOfMonth||next.weekOfMonth)rule=next;
    }
   }
  }catch{}
 }
 const today=bankScheduleToday(),until=bankScheduleAdd(today,366);
 const exceptions=[];
 for(const row of exceptionRows){try{const e=JSON.parse(row.setting_value);if(["move","cancel","add"].includes(e.action)&&bankScheduleDate(e.originalDate)&&(e.action==="cancel"||bankScheduleDate(e.date))&&(e.originalDate>=today||e.date>=today))exceptions.push({action:e.action,originalDate:e.originalDate,date:e.action==="cancel"?null:e.date});}catch{}}
 exceptions.sort((a,b)=>a.originalDate.localeCompare(b.originalDate)||a.action.localeCompare(b.action));
 const {regular,actual}=bankScheduleActual(rule,exceptions,today,until);
 return {ok:true,schemaVersion:4,supportsRecurrence:true,supportsExceptions:true,supportsMonthlyWeekday:true,...rule,
  dayName:BANK_WEEKDAYS[rule.weekday],timezone:"Asia/Jakarta",
  nextRoutineOccurrence:regular[0]||null,nextOccurrence:actual[0]||null,occurrences:actual,routineOccurrences:regular,exceptions,scheduleThrough:until};
}
__name(readBankWeighingDay,"readBankWeighingDay");
async function bankWeighingDayUpdate(request,env,who){
 const denied=requireRole(who,["superadmin"]);if(denied)return denied;
 if(request.method!=="POST")return safeError("Metode tidak diizinkan.",405);
 let body;try{body=await requestJson(request)}catch{return safeError("Jadwal penimbangan tidak valid.",400)}
 if(body.action!==undefined)return bankWeighingExceptionUpdate(body,env,who);
 const frequency=body.frequency??"weekly";
 if(!["weekly","biweekly","monthly"].includes(frequency))return safeError("Frekuensi jadwal tidak valid.",400);
 const weekday=Number(body.weekday);
 if(!Number.isSafeInteger(weekday)||weekday<0||weekday>6||!(/^[0-6]$/).test(String(body.weekday)))
  return safeError("Pilih hari Minggu sampai Sabtu.",400);
 const rule={frequency,weekday};
 if(frequency==="biweekly"){
  if(!bankScheduleDate(body.anchorDate))return safeError("Tanggal penimbangan pertama tidak valid.",400);
  rule.anchorDate=body.anchorDate;
  if(bankScheduleDate(body.anchorDate).getUTCDay()!==weekday)
   return safeError("Hari penimbangan dan tanggal pertama harus sama.",400);
 }else if(frequency==="monthly"){
  if(body.weekOfMonth!==undefined){
   if(weekday!==0||![1,2,3,4,-1].includes(body.weekOfMonth))return safeError("Pilih Minggu pertama, kedua, ketiga, keempat, atau terakhir.",400);
   rule.weekOfMonth=body.weekOfMonth;
  }else{
   if(!Number.isSafeInteger(body.dayOfMonth)||body.dayOfMonth<1||body.dayOfMonth>31)return safeError("Pilih urutan Minggu dalam bulan.",400);
   rule.dayOfMonth=body.dayOfMonth;
  }
 }
 const current=await readBankWeighingDay(env.DB);
 const unchanged=current.frequency===rule.frequency&&current.weekday===rule.weekday&&
  (rule.frequency!=="biweekly"||current.anchorDate===rule.anchorDate)&&
  (rule.frequency!=="monthly"||(current.dayOfMonth===rule.dayOfMonth&&current.weekOfMonth===rule.weekOfMonth));
 if(unchanged)return json({...current,unchanged:true});
 const id="bank-weighing:"+crypto.randomUUID();
 const statement=(key,value,description)=>env.DB.prepare(
  "INSERT INTO app_settings(setting_key,setting_value,description,updated_at,updated_by) VALUES(?,?,?,CURRENT_TIMESTAMP,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,description=excluded.description,updated_at=CURRENT_TIMESTAMP,updated_by=excluded.updated_by"
 ).bind(key,value,description,who.id);
 try{
  await env.DB.batch([
   statement(BANK_WEIGHING_DAY_KEY,String(weekday),"Hari acuan penimbangan Bank Sampah"),
   statement(BANK_WEIGHING_RULE_KEY,JSON.stringify(rule),"Frekuensi dan tanggal penimbangan Bank Sampah"),
   env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','ubah_jadwal_penimbangan','app_settings',?,?,?)")
    .bind("audit:"+id,who.id,BANK_WEIGHING_RULE_KEY,"Perubahan jadwal rutin penimbangan",JSON.stringify({previous:current,rule}))
  ]);
 }catch{return safeError("Gagal menyimpan jadwal penimbangan.",500)}
 return json(await readBankWeighingDay(env.DB));
}
__name(bankWeighingDayUpdate,"bankWeighingDayUpdate");
async function bankWeighingExceptionUpdate(body,env,who){
 const action=body.action;if(!["move","cancel","add","restore"].includes(action))return safeError("Tindakan jadwal tidak valid.",400);
 const current=await readBankWeighingDay(env.DB),today=bankScheduleToday(),until=current.scheduleThrough;
 const original=body.originalDate,date=body.date;
 const extra=action==="add"||(action==="restore"&&body.kind==="add");
 const source=extra?(action==="add"?date:original):original;
 if(!bankScheduleDate(source)||source>until)return safeError("Tanggal jadwal tidak valid.",400);
 const existing=current.exceptions.find(e=>e.originalDate===source&&(e.action==="add")===extra);
 if(action==="restore"&&!existing)return safeError("Perubahan jadwal tidak ditemukan.",404);
 if(action!=="restore"&&source<today&&!existing)return safeError("Jadwal yang telah lewat tidak dapat diubah.",400);
 if(action!=="restore"&&!extra&&!existing&&!current.routineOccurrences.includes(source))return safeError("Pilih tanggal dari jadwal rutin.",400);
 if(action==="move"||action==="add"){
  if(!bankScheduleDate(date)||date<today||date>until||(action==="move"&&date===source))return safeError("Pilih tanggal baru yang valid dan berbeda.",400);
  const others=current.exceptions.filter(e=>e!==existing);
  if(action==="move")others.push({action:"cancel",originalDate:source,date:null});
  const occupied=bankScheduleActual(current,others,today,until).actual;
  if(occupied.includes(date))return safeError("Sudah ada jadwal penimbangan pada tanggal tersebut.",409);
 }
 const key=BANK_WEIGHING_EXCEPTION_PREFIX+(extra?"add:":"routine:")+source;
 const value=action==="restore"?null:{action,originalDate:source,date:action==="cancel"?null:date};
 const write=value?env.DB.prepare("INSERT INTO app_settings(setting_key,setting_value,description,updated_at,updated_by) VALUES(?,?,?,CURRENT_TIMESTAMP,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,description=excluded.description,updated_at=CURRENT_TIMESTAMP,updated_by=excluded.updated_by").bind(key,JSON.stringify(value),"Pengecualian jadwal penimbangan Bank Sampah",who.id):env.DB.prepare("DELETE FROM app_settings WHERE setting_key=?").bind(key);
 try{await env.DB.batch([write,env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','ubah_jadwal_penimbangan','app_settings',?,?,?)").bind("audit:"+crypto.randomUUID(),who.id,key,"Perubahan satu kegiatan penimbangan",JSON.stringify({previous:existing||null,value}))]);}catch{return safeError("Gagal menyimpan perubahan jadwal.",500)}
 return json(await readBankWeighingDay(env.DB));
}
// BANK_WEEKLY_WEIGHING_END

// BANK_V3_POLICY_START
// Aturan metode pembagian bersifat append-only; harga beli per jenis memakai
// waste_prices.effective_from (juga append-only), dibekukan per penjualan.
async function bankV3CurrentPolicy(db,on){
 // The old policy versions are retained solely as historical audit data.
 return {policyId:null,effectiveFrom:BANK_RESIDENT_PRICE_START,method:"fixed_buy_price",wargaPercent:100,lingkunganPercent:0};
}
__name(bankV3CurrentPolicy,"bankV3CurrentPolicy");
async function bankV3PolicyAPI(request,env,who){
 const denied=requireRole(who,request.method==="POST"?["superadmin"]:["admin","superadmin"]);if(denied)return denied;
 const db=env.DB,today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 if(request.method==="GET"){
  const [current,versions]=await Promise.all([bankV3CurrentPolicy(db,today),list(db,"SELECT id,effective_from AS effectiveFrom,method,citizen_percent AS wargaPercent,created_at AS createdAt FROM bank_v3_policy_versions ORDER BY effective_from DESC LIMIT 40",[])]);
  return json({ok:true,current,versions,versionedPrices:true,canEdit:who.role==="superadmin"});
 }
 return safeError("Atur tarif warga langsung di daftar harga barang. Pembagian hasil tidak berlaku lagi.",409);
}
__name(bankV3PolicyAPI,"bankV3PolicyAPI");
// BANK_V3_POLICY_END

async function saveBankSplitPolicy(request,env,who){
 const denied=requireRole(who,["superadmin"]);if(denied)return denied;
 return safeError("Pembagian hasil tidak berlaku lagi. Gunakan daftar harga warga.",409);
}
__name(saveBankSplitPolicy,"saveBankSplitPolicy");
// BANK_V3_RECONCILE_START
function bankV3Distribute(total,rows,weightKey){
 if(!Number.isSafeInteger(total)||total<0)throw Error("Jumlah pembagian tidak valid.");
 const sorted=rows.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 const weights=sorted.map(x=>BigInt(x[weightKey]||0));
 const sum=weights.reduce((n,x)=>n+x,0n),result=new Map(sorted.map(x=>[x.id,0]));
 if(total===0)return result;
 if(sum<=0n)throw Error("Bobot stok atau pembagian tidak tersedia.");
 const units=BigInt(total),ranks=[];
 for(let i=0;i<sorted.length;i++){
  const value=units*weights[i],whole=Number(value/sum),rem=value%sum;
  result.set(sorted[i].id,whole);ranks.push({id:sorted[i].id,rem});
 }
 let left=total-[...result.values()].reduce((n,x)=>n+x,0);
 ranks.sort((a,b)=>a.rem===b.rem?a.id.localeCompare(b.id):(a.rem>b.rem?-1:1));
 for(let i=0;i<left;i++)result.set(ranks[i].id,result.get(ranks[i].id)+1);
 return result;
}
__name(bankV3Distribute,"bankV3Distribute");

async function bankLossCoverage(db,loss){
 if(loss<=0)return {lossRp:0,operationCoverRp:0,reserveCoverRp:0,unfundedRp:0};
 const rows=await list(db,"SELECT fund_position,COALESCE(SUM(cash_in_rp-cash_out_rp),0) AS balance FROM waste_cash_ledger WHERE status='aktif' AND fund_position IN ('operasional','cadangan') GROUP BY fund_position",[]);
 const balances=new Map(rows.map(x=>[x.fund_position,Math.max(0,Number(x.balance))]));
 const operationCoverRp=Math.min(loss,balances.get("operasional")||0),reserveCoverRp=Math.min(loss-operationCoverRp,balances.get("cadangan")||0);
 return {lossRp:loss,operationCoverRp,reserveCoverRp,unfundedRp:loss-operationCoverRp-reserveCoverRp};
}
function bankLossCashStatements(db,saleId,date,coverage){
 // Allocation records the actual cash received. The settlement and resident
 // savings journal record full rights; fund transfers cover the difference.
 const statements=[];
 for(const [fund,amount] of [["operasional",coverage.operationCoverRp],["cadangan",coverage.reserveCoverRp]]){
  if(!amount)continue;
  statements.push(db.prepare("SELECT CASE WHEN (SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) FROM waste_cash_ledger WHERE status='aktif' AND fund_position=?)>=? THEN 1 ELSE json_extract('insufficient-bank-funds','$') END").bind(fund,amount));
  statements.push(db.prepare(`INSERT INTO waste_cash_ledger(id,occurred_on,source_transaction_id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note)
    VALUES(?,?,?,'penjualan_terkonfirmasi',?,0,CASE WHEN (SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) FROM waste_cash_ledger WHERE status='aktif' AND fund_position=?)>=? THEN ? ELSE 0 END,'aktif',?)`)
    .bind("bank-loss:"+saleId+":"+fund,date,saleId,fund,fund,amount,amount,"Penutup selisih tabungan warga dari kas Bank Sampah"));
  statements.push(db.prepare("INSERT INTO waste_cash_ledger(id,occurred_on,source_transaction_id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note) VALUES(?,?,?,'penjualan_terkonfirmasi','tabungan_warga',?,0,'aktif',?)")
    .bind("bank-loss:"+saleId+":warga:"+fund,date,saleId,amount,"Transfer penutup selisih dari "+fund));
 }
 return statements;
}

async function bankV3Preview(db,batchId,prepared){
 const sales=await list(db,"SELECT id,status,sold_on,amount_received_rp,amount_gross_rp FROM waste_sales WHERE batch_id=? AND status!='dibatalkan'",[batchId]);
 if(sales.length!==1||sales[0].status!=="draft"||prepared.sale_id!==sales[0].id)
  throw Error("Penjualan harus tepat satu draft pada kelompok yang disiapkan.");
 const sale=sales[0];
 if(await one(db,"SELECT id FROM waste_allocations WHERE batch_id=?",[batchId]))throw Error("Penjualan sudah disahkan.");
 if(await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(sale.sold_on.slice(0,4))]))throw Error("Tahun penjualan sudah ditutup.");
 if(Number(sale.amount_received_rp)!==Number(sale.amount_gross_rp))
  throw Error("Penjualan belum lunas. Catat pelunasan lapak sebelum mengesahkan hak warga.");
 const lines=await list(db,"SELECT sl.waste_item_id AS itemId,sl.grams,sl.total_rp AS total,COALESCE(u.unsold_grams,0) AS unsold, COALESCE(u.price_snapshot_rp_per_kg,(SELECT p.citizen_rate_rp_per_kg FROM waste_prices p WHERE p.waste_item_id=sl.waste_item_id AND p.effective_from<=(SELECT sold_on FROM waste_sales WHERE id=sl.sale_id) ORDER BY p.effective_from DESC,p.id DESC LIMIT 1)) AS citizenRate FROM waste_sale_lines sl LEFT JOIN bank_v3_sale_unsold u ON u.sale_id=sl.sale_id AND u.waste_item_id=sl.waste_item_id WHERE sl.sale_id=?",[sale.id]);
 if(!lines.length||lines.reduce((n,x)=>n+Number(x.total),0)!==Number(sale.amount_gross_rp))
  throw Error("Rincian hasil lapak tidak sesuai total.");
 const lots=await bankV3EligibleLots(db,batchId,true);
 if(!lots.length)throw Error("Alokasi stok persiapan tidak tersedia.");
 const linesMap=new Map(lines.map(x=>[x.itemId,x]));
 const group=new Map();
 for(const lot of lots){let arr=group.get(lot.waste_item_id);if(!arr){arr=[];group.set(lot.waste_item_id,arr)}arr.push(lot)}
 if(lines.some(x=>!group.has(x.itemId)))throw Error("Jenis yang dijual tidak ada di lembar persiapan.");
 const movements=[],rights=new Map();
 let lossGrams=0,leftoverGrams=0,totalRevenue=0;
 for(const [itemId,source] of group){
  const line=linesMap.get(itemId),planned=source.reduce((n,x)=>n+Number(x.remaining_grams),0);
  const actual=line?Number(line.grams):0,unsold=line?Number(line.unsold):planned;
  if(!Number.isSafeInteger(actual)||!Number.isSafeInteger(unsold)||actual<0||unsold<0||actual+unsold>planned)
   throw Error("Hasil timbang dan sisa stok tidak cocok untuk barang "+itemId);
  const lost=planned-actual-unsold;lossGrams+=lost;leftoverGrams+=unsold;
  const {sold:soldMap,stock:unsoldMap}=bankStockSplit(source,actual,unsold);
  const gross=line?Number(line.total):0;
  const revenueMap=bankV3Distribute(gross,source.map(x=>({id:x.id,weight:soldMap.get(x.id)})),"weight");
  totalRevenue+=gross;
  for(const lot of source){
   const sold=soldMap.get(lot.id),stock=unsoldMap.get(lot.id),variance=Number(lot.remaining_grams)-sold-stock;
   const revenue=revenueMap.get(lot.id),member=lot.owner_kind==="member";
   const rate=Number(line?.citizenRate||0);
   if(member&&(sold+variance)>0&&(!Number.isSafeInteger(rate)||rate<1))
    throw Error("Snapshot harga beli belum tersedia untuk "+itemId);
   const amount=member&&(sold+variance)>0?bankPriceAmount(Number(lot.remaining_grams),rate)-bankPriceAmount(stock,rate):0;
   if(!Number.isSafeInteger(amount)||amount<0)throw Error("Harga beli melebihi batas hitung.");
   movements.push({lotId:lot.id,itemId,memberId:member?lot.member_id:null,
    ownerKind:lot.owner_kind,plannedGrams:Number(lot.remaining_grams),soldGrams:sold,
    stockGrams:stock,lossGrams:variance,revenueRp:revenue,rightRp:amount});
   if(member&&amount>0)rights.set(lot.member_id,(rights.get(lot.member_id)||0)+amount);
  }
 }
 if(totalRevenue!==Number(sale.amount_gross_rp))throw Error("Alokasi hasil lapak tidak seimbang.");
 const citizenRightsRp=[...rights.values()].reduce((n,x)=>n+x,0),bankRightsRp=Number(sale.amount_gross_rp)-citizenRightsRp;
 if(!Number.isSafeInteger(bankRightsRp))throw Error("Kalkulasi kas Bank tidak valid.");
 const coverage=await bankLossCoverage(db,Math.max(0,-bankRightsRp));
 const distributable=Math.max(0,bankRightsRp);
 const batchDeposits=await list(db,"SELECT id FROM waste_deposits WHERE batch_id=? AND status='estimasi' ORDER BY id",[batchId]);
 return {ok:true,v3:true,batchId,saleId:sale.id,receivedRp:Number(sale.amount_received_rp),grossRp:Number(sale.amount_gross_rp),
  estimatedRp:citizenRightsRp,estimatedAvailable:true,citizenRightsRp,environmentRp:distributable,bankRightsRp,...coverage,canConfirm:coverage.unfundedRp===0,
  wargaPercent:100,lingkunganPercent:0,
  policyId:prepared.policy_id,method:"fixed_buy_price",remainingRp:distributable,
  hasWeightDifference:lossGrams>0,weightDifferenceGrams:lossGrams,remainingStockGrams:leftoverGrams,
  rights:[...rights].sort(([a],[b])=>a.localeCompare(b)).map(([memberId,amountRp])=>({memberId,amountRp})),
  depositIds:batchDeposits.map(x=>x.id),movements,
  warning:"Sisa stok "+(leftoverGrams/1000).toLocaleString("id-ID")+" kg disimpan terpisah dari selisih "+(lossGrams/1000).toLocaleString("id-ID")+" kg. Hak warga berdasarkan daftar harga saat penjualan, termasuk selisih timbang."};
}
__name(bankV3Preview,"bankV3Preview");
// BANK_V3_RECONCILE_END

async function reconcilePreview(db, batchId) {
  if (!batchId || typeof batchId!=="string" || batchId.length>120) throw Error("ID batch tidak valid");
  const v3=await one(db,"SELECT * FROM bank_v3_batches WHERE batch_id=?",[batchId]);
  if(v3)return bankV3Preview(db,batchId,v3);
  const batch = await one(db,"SELECT id,status FROM waste_batches WHERE id=?",[batchId]);
  if (!batch || !["draft","siap"].includes(batch.status)) throw Error("Batch tidak dapat direkonsiliasi");
  if (await one(db,"SELECT id FROM waste_allocations WHERE batch_id=?",[batchId])) throw Error("Batch sudah direkonsiliasi");
  const sales = await list(db,"SELECT id,status,sold_on,amount_received_rp,amount_gross_rp FROM waste_sales WHERE batch_id=? AND status!='dibatalkan'",[batchId]);
  if (sales.length!==1 || sales[0].status!=="draft") throw Error("Diperlukan tepat satu draft penjualan");
  const sale=sales[0];
  const lock = await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(sale.sold_on?.slice(0,4))]);
  if (lock) throw Error("Tahun penjualan sudah ditutup");
  const lineStats=await one(db,"SELECT COUNT(*) n,COALESCE(SUM(total_rp),0) amount,COALESCE(SUM(grams),0) grams FROM waste_sale_lines WHERE sale_id=?",[sale.id]);
  if (!lineStats?.n || Number(lineStats.amount)!==Number(sale.amount_gross_rp) || !Number.isSafeInteger(sale.amount_received_rp) || sale.amount_received_rp>sale.amount_gross_rp) throw Error("Total rincian penjualan tidak konsisten");
   if(Number(sale.amount_received_rp)!==Number(sale.amount_gross_rp))throw Error("Penjualan belum lunas. Catat pelunasan lapak sebelum mengesahkan hak warga.");
  const deposits=await list(db,"SELECT id,member_id,estimated_total_rp,total_grams,deposited_on FROM waste_deposits WHERE batch_id=? AND status='estimasi' ORDER BY id",[batchId]);
  if (!deposits.length) throw Error("Setoran estimasi tidak ditemukan");
  const confirmed=await one(db,"SELECT COUNT(*) n FROM waste_deposits WHERE batch_id=? AND status='terkonfirmasi'",[batchId]);
  if (Number(confirmed?.n)) throw Error("Batch sudah memuat setoran terkonfirmasi");
  const details=await list(db,"SELECT d.id,COALESCE(SUM(l.grams),0) grams,COALESCE(SUM(l.estimated_rp),0) amount FROM waste_deposits d LEFT JOIN waste_deposit_lines l ON l.deposit_id=d.id WHERE d.batch_id=? AND d.status='estimasi' GROUP BY d.id",[batchId]);
  const byDeposit=new Map(details.map(x=>[x.id,x]));
  const weights=new Map();
  for(const d of deposits){
    if(await one(db,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(d.deposited_on.slice(0,4))])) throw Error("Tahun setoran sudah ditutup");
    const row=byDeposit.get(d.id);
    if(!row || row.grams!==d.total_grams || row.amount!==d.estimated_total_rp || !Number.isSafeInteger(d.total_grams) || d.total_grams<=0 || !rupiah(d.estimated_total_rp)) throw Error("Rincian setoran dan total tidak sesuai");
    weights.set(d.member_id,(weights.get(d.member_id)||0)+d.estimated_total_rp);
  }
  // Berat yang dijual setiap kategori tidak boleh melampaui kategori dari setoran batch.
  const excess=await list(db,`SELECT sl.waste_item_id, SUM(sl.grams) sale_grams,COALESCE((
    SELECT SUM(dl.grams) FROM waste_deposit_lines dl JOIN waste_deposits d ON d.id=dl.deposit_id
    WHERE d.batch_id=? AND d.status='estimasi' AND dl.waste_item_id=sl.waste_item_id),0) deposit_grams
    FROM waste_sale_lines sl WHERE sl.sale_id=? GROUP BY sl.waste_item_id`,[batchId,sale.id]);
  if(excess.some(x=>x.sale_grams>x.deposit_grams || x.sale_grams<=0)) throw Error("Berat penjualan melebihi atau tidak sesuai setoran per kategori");
  // Setiap jenis setoran harus tercakup dalam penjualan. Jika ada yang sama sekali belum
  // dijual, sisanya merupakan stok, bukan selisih penimbangan.
  const allItems=await list(db,"SELECT dl.waste_item_id,SUM(dl.grams) AS deposit_grams,COALESCE((SELECT SUM(sl.grams) FROM waste_sale_lines sl WHERE sl.sale_id=? AND sl.waste_item_id=dl.waste_item_id),0) AS sale_grams FROM waste_deposit_lines dl JOIN waste_deposits d ON d.id=dl.deposit_id WHERE d.batch_id=? AND d.status='estimasi' GROUP BY dl.waste_item_id",[sale.id,batchId]);
  if(allItems.some(x=>Number(x.sale_grams)<=0))throw Error("Masih ada jenis sampah yang belum dijual. Pengesahan stok sebagian belum tersedia.");
  const hasWeightDifference=allItems.some(x=>Number(x.deposit_grams)!==Number(x.sale_grams));
  const weightDifferenceGrams=allItems.reduce((sum,x)=>sum+Number(x.deposit_grams)-Number(x.sale_grams),0);
  const amounts=await list(db,`SELECT d.member_id AS memberId,SUM(CAST((dl.grams*COALESCE(
      (SELECT p.citizen_rate_rp_per_kg FROM waste_prices p WHERE p.waste_item_id=dl.waste_item_id AND p.effective_from<=? ORDER BY p.effective_from DESC,p.id DESC LIMIT 1),dl.citizen_rate_rp_per_kg)+500)/1000 AS INTEGER)) AS amountRp
      FROM waste_deposit_lines dl JOIN waste_deposits d ON d.id=dl.deposit_id WHERE d.batch_id=? AND d.status='estimasi' GROUP BY d.member_id`,[sale.sold_on,batchId]);
  const citizenRightsRp=amounts.reduce((sum,x)=>sum+Number(x.amountRp),0);
  const bankRightsRp=sale.amount_received_rp-citizenRightsRp;
  const coverage=await bankLossCoverage(db,Math.max(0,-bankRightsRp));
  const split={citizenRightsRp,environmentRp:Math.max(0,bankRightsRp),rights:amounts};
  const policy=await bankV3CurrentPolicy(db);
  return {batchId,saleId:sale.id,receivedRp:sale.amount_received_rp,grossRp:sale.amount_gross_rp,
    estimatedRp:[...weights.values()].reduce((a,b)=>a+b,0),
    citizenRightsRp:split.citizenRightsRp,environmentRp:split.environmentRp,method:"fixed_buy_price",bankRightsRp,...coverage,canConfirm:coverage.unfundedRp===0,
    wargaPercent:policy.wargaPercent,lingkunganPercent:policy.lingkunganPercent,
    hasWeightDifference,weightDifferenceGrams,
    remainingRp:split.environmentRp,rights:split.rights,depositIds:deposits.map(x=>x.id),
    warning:"Hak warga berdasarkan daftar harga pada tanggal jual. Selisih timbang menjadi tanggungan Bank Sampah."};
}
__name(reconcilePreview,"reconcilePreview");

// Badge tugas pengurus dihitung dari saldo stok D1 dan status pengajuan aktif.
// Setoran warga dihitung sekali meski mempunyai beberapa jenis barang;
// setoran milik Bank dihitung per kegiatan yang masih punya sisa berat.
async function bankActionCounts(env,who){
 const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
 const counts=await env.DB.prepare(`SELECT
   (SELECT COUNT(*) FROM waste_deposits d
     JOIN waste_batches b ON b.id=d.batch_id
     WHERE d.status!='dibatalkan' AND b.status!='dibatalkan'
       AND ((d.status='estimasi' AND NOT EXISTS (
              SELECT 1 FROM waste_sales s
              WHERE s.batch_id=d.batch_id AND s.status!='dibatalkan'))
         OR EXISTS (SELECT 1 FROM bank_v3_inventory_lots l
              WHERE l.owner_kind='member' AND l.source_deposit_id=d.id
                AND l.remaining_grams>0))) AS unsold_members,
   (SELECT COUNT(DISTINCT request_key) FROM bank_v3_inventory_lots
      WHERE owner_kind='bank' AND remaining_grams>0
        AND request_key IS NOT NULL) AS unsold_bank,
   (SELECT COUNT(*) FROM waste_payout_requests
      WHERE status IN ('diajukan','disetujui')) AS active_payouts,
   (SELECT COUNT(*) FROM waste_payout_requests
      WHERE status='diajukan') AS new_payouts,
   (SELECT COUNT(DISTINCT s.batch_id) FROM waste_sales s
      JOIN waste_batches b ON b.id=s.batch_id
      WHERE s.status='draft'
        AND b.status NOT IN ('disahkan','dibatalkan')) AS pending_approvals`).first();
 const member=Number(counts?.unsold_members||0),bank=Number(counts?.unsold_bank||0);
 return json({ok:true,unsoldDeposits:member+bank,unsoldMemberDeposits:member,
   unsoldBankDeposits:bank,pendingPayouts:Number(counts?.active_payouts||0),
   newPayouts:Number(counts?.new_payouts||0),
   pendingApprovals:Number(counts?.pending_approvals||0)});
}
__name(bankActionCounts,"bankActionCounts");

// Permintaan pencairan warga: tidak mengurangi saldo sebelum dibayar.
async function bankPayoutRequests(request,env,who,url){
  const path=url.pathname.replace(/\/+$/,"");
  const manager=path.startsWith("/api/admin/");
  const denied=requireRole(who,manager?["admin","superadmin"]:["anggota"]);
  if(denied)return denied;
  if(!manager&&!who.member_id)return safeError("Akun belum terhubung ke anggota.",403);
  const db=env.DB;
  if(request.method==="GET"){
    const result=manager?
      await db.prepare("SELECT p.id,p.member_id,m.display_name AS nama,h.house_code AS rumah,p.amount_rp,p.method,p.note,p.status,p.requested_at,p.reviewed_at,p.admin_note,p.paid_at,p.ledger_id,COALESCE((SELECT SUM(CASE WHEN l.kind IN ('kredit','koreksi_kredit') THEN l.amount_rp ELSE -l.amount_rp END) FROM waste_savings_ledger l WHERE l.member_id=p.member_id),0) AS balance_rp FROM waste_payout_requests p JOIN members m ON m.id=p.member_id LEFT JOIN households h ON h.id=m.household_id ORDER BY CASE p.status WHEN 'diajukan' THEN 0 WHEN 'disetujui' THEN 1 ELSE 2 END,p.requested_at DESC LIMIT 150").all():
      await db.prepare("SELECT id,amount_rp,method,note,status,requested_at,reviewed_at,admin_note,paid_at FROM waste_payout_requests WHERE member_id=? ORDER BY requested_at DESC LIMIT 100").bind(who.member_id).all();
    return json({ok:true,items:result.results||[]});
  }
  if(request.method!=="POST")return safeError("Metode tidak diizinkan.",405);
  if(env.BANK_WRITE_ENABLED!=="true"||env.BANK_PAYOUT_WRITE_ENABLED!=="true")
    return safeError("Pengajuan pencairan belum diaktifkan.",503);
  let p;try{p=await requestJson(request)}catch{return safeError("Formulir tidak valid.",400)}
  if(!manager){
    const key=String(p.requestKey||""),amount=Number(p.amountRp),note=String(p.note||"").trim();
    if(!/^[A-Za-z0-9_-]{24,100}$/.test(key)||!Number.isSafeInteger(amount)||amount<=0||amount>100000000||note.length>180||p.method!=="tunai")
      return safeError("Nominal atau data pengajuan tidak valid.",400);
    const existing=await one(db,"SELECT id,member_id,amount_rp,status FROM waste_payout_requests WHERE request_key=?",[key]);
    if(existing){
      if(existing.member_id!==who.member_id||Number(existing.amount_rp)!==amount)return safeError("Kode permintaan telah digunakan.",409);
      return json({ok:true,id:existing.id,status:existing.status,duplicate:true});
    }
    if(!await one(db,"SELECT id FROM members WHERE id=? AND status='aktif'",[who.member_id]))
      return safeError("Anggota tidak aktif.",403);
    const id="request:bank:"+crypto.randomUUID();
    // INSERT bersyarat dan UNIQUE key mencegah pengajuan ganda/kelebihan saldo.
    const sql="INSERT INTO waste_payout_requests(id,request_key,member_id,amount_rp,method,note,status) SELECT ?,?,?,?,?,?,'diajukan' WHERE ? <= COALESCE((SELECT SUM(CASE WHEN kind IN ('kredit','koreksi_kredit') THEN amount_rp ELSE -amount_rp END) FROM waste_savings_ledger WHERE member_id=?),0)-COALESCE((SELECT SUM(amount_rp) FROM waste_payout_requests WHERE member_id=? AND status IN ('diajukan','disetujui')),0)";
    const inserted=await db.prepare(sql).bind(id,key,who.member_id,amount,"tunai",note,amount,who.member_id,who.member_id).run().catch(async e=>{
      const prior=await one(db,"SELECT id,member_id,amount_rp,status FROM waste_payout_requests WHERE request_key=?",[key]);
      if(prior&&prior.member_id===who.member_id&&Number(prior.amount_rp)===amount)return {meta:{changes:0},duplicate:prior};
      throw e;
    });
    if(inserted.duplicate)return json({ok:true,id:inserted.duplicate.id,status:inserted.duplicate.status,duplicate:true});
    if(!inserted.meta?.changes)return safeError("Saldo tidak cukup atau masih ada pengajuan aktif.",409);
    await db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','request_withdrawal','waste_payout_requests',?,?,?)")
      .bind(crypto.randomUUID(),who.id,id,note||"Pengajuan pencairan",JSON.stringify({amountRp:amount})).run();
    return json({ok:true,id,status:"diajukan"},201);
  }
  const id=String(p.id||""),note=String(p.note||"").trim();
  if(!/^request:bank:[a-f0-9-]{36}$/i.test(id)||note.length>250)return safeError("Pengajuan tidak dikenal.",400);
  const current=await one(db,"SELECT * FROM waste_payout_requests WHERE id=?",[id]);
  if(!current)return safeError("Pengajuan tidak ditemukan.",404);
  if(path.endsWith("/review")){
    const action=String(p.action||"");
    if(!["setujui","tolak"].includes(action))return safeError("Pilih setujui atau tolak.",400);
    if(action==="tolak"&&note.length<5)return safeError("Alasan penolakan minimal 5 karakter.",400);
    const status=action==="setujui"?"disetujui":"ditolak";
    const changed=await db.prepare("UPDATE waste_payout_requests SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,admin_note=? WHERE id=? AND status='diajukan'")
      .bind(status,who.id,note,id).run();
    if(!changed.meta?.changes)return safeError("Status sudah berubah. Muat ulang daftar.",409);
    return json({ok:true,id,status});
  }
  if(path.endsWith("/paid")){
    if(current.status==="dibayar")return json({ok:true,id,status:"dibayar",duplicate:true});
    if(current.status!=="disetujui")return safeError("Setujui pengajuan sebelum mencatat pembayaran.",409);
    const on=String(p.paidOn||"");
    if(!validDateOnly(on))return safeError("Tanggal pembayaran tidak valid.",400);
    // Gunakan pencairan ledger resmi yang bersifat idempoten.
    const withdrawalRequest=new Request(request.url,{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({requestKey:"payout_"+id.replace(/[^A-Za-z0-9]/g,""),memberId:current.member_id,
        withdrawnOn:on,amountRp:Number(current.amount_rp),note:"Pengajuan "+id+(current.note?" • "+current.note:"")})});
    const receipt=await bankWithdraw(withdrawalRequest,env,who);
    if(!receipt.ok)return receipt;
    const result=await receipt.json();
    const changed=await db.prepare("UPDATE waste_payout_requests SET status='dibayar',paid_by=?,paid_at=CURRENT_TIMESTAMP,ledger_id=? WHERE id=? AND status='disetujui'")
      .bind(who.id,result.id,id).run();
    if(!changed.meta?.changes)return safeError("Pembayaran tercatat; status perlu diperiksa.",409);
    return json({ok:true,id,status:"dibayar",ledgerId:result.id});
  }
  return safeError("Aksi pencairan tidak dikenal.",404);
}
__name(bankPayoutRequests,"bankPayoutRequests");

// Pencairan tabungan hanya dari hak warga yang telah terkonfirmasi.
async function bankWithdraw(request,env,who){
  const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
  if(env.BANK_WRITE_ENABLED!=="true" || env.BANK_PAYOUT_WRITE_ENABLED!=="true") return safeError("Pencairan tabungan masih terkunci.",503);
  let p;try{p=await requestJson(request)}catch(e){return safeError("JSON tidak valid.",400)}
  const key=String(p.requestKey||""),memberId=String(p.memberId||""),on=String(p.withdrawnOn||""),amount=p.amountRp;
  if(!/^[A-Za-z0-9_-]{16,100}$/.test(key)||!memberId||memberId.length>128||!validDateOnly(on)||!validRupiah(amount)) return safeError("requestKey, anggota, tanggal atau nominal pencairan tidak valid.",400);
  const hash=await sha(JSON.stringify({memberId,on,amount}));
  const previous=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_withdrawal' AND source_row_key=? AND target_table='waste_savings_ledger'",[key]);
  if(previous){if(previous.source_fingerprint!==hash)return safeError("requestKey digunakan untuk transaksi berbeda.",409);return json({ok:true,id:previous.target_id,duplicate:true})}
  // Pencairan manual tidak boleh melewati pengajuan aktif; pembayaran pengajuan
  // harus menunjuk permintaan yang sudah disetujui dan nominal yang sama.
  const pending=await one(env.DB,"SELECT id,status,amount_rp FROM waste_payout_requests WHERE member_id=? AND status IN ('diajukan','disetujui') ORDER BY requested_at DESC LIMIT 1",[memberId]);
  if(pending){
    const expected="payout_"+String(pending.id).replace(/[^A-Za-z0-9]/g,"");
    if(key!==expected)return safeError("Ada pengajuan pencairan aktif. Proses melalui menu Pengajuan, bukan pencairan manual.",409);
    if(pending.status!=="disetujui"||Number(pending.amount_rp)!==Number(amount))
      return safeError("Pengajuan belum disetujui atau nominal pembayaran berbeda.",409);
  }else if(key.startsWith("payout_requestbank")){
    return safeError("Pengajuan tidak ditemukan atau sudah diproses. Muat ulang riwayat.",409);
  }
  if(await one(env.DB,"SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year=?",[Number(on.slice(0,4))])) return safeError("Tahun sudah ditutup.",409);
  if(!await one(env.DB,"SELECT id FROM members WHERE id=? AND status='aktif'",[memberId])) return safeError("Anggota tidak aktif atau tidak ditemukan.",404);
  const id="withdraw:bank:"+crypto.randomUUID(),note=String(p.note||"").trim().slice(0,250);
  const stmts=[
    env.DB.prepare("INSERT INTO migration_source_map(source_system,source_sheet,source_row_key,target_table,target_id,source_fingerprint) VALUES('api_v2','bank_withdrawal',?,'waste_savings_ledger',?,?)").bind(key,id,hash),
    // CASE returns zero if insufficient; CHECK(amount_rp>0) aborts entire D1.batch transaction.
    env.DB.prepare(`INSERT INTO waste_savings_ledger(id,member_id,transaction_on,kind,amount_rp,reference_id,note,created_by)
      VALUES(?,?,?,'pencairan',CASE WHEN (SELECT COALESCE(SUM(CASE WHEN kind IN ('kredit','koreksi_kredit') THEN amount_rp ELSE -amount_rp END),0) FROM waste_savings_ledger WHERE member_id=?)>=? THEN ? ELSE 0 END,?,?,?)`).bind(id,memberId,on,memberId,amount,amount,key,note||"Pencairan tabungan warga",who.id),
    env.DB.prepare(`INSERT INTO waste_cash_ledger(id,occurred_on,source_transaction_id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note)
      VALUES(?,?,?,'pencairan_tabungan','tabungan_warga',0,
      CASE WHEN (SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) FROM waste_cash_ledger WHERE status='aktif' AND fund_position='tabungan_warga')>=? THEN ? ELSE 0 END,
      'aktif',?)`).bind("cash:"+id,on,id,amount,amount,note||"Pencairan tabungan warga"),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','withdraw_savings','waste_savings_ledger',?,?,?)").bind("audit:"+id,who.id,id,note||"Pencairan tabungan",JSON.stringify({memberId,amountRp:amount,withdrawnOn:on}))
  ];
  try{await env.DB.batch(stmts)}catch(e){
    const latest=await one(env.DB,"SELECT target_id,source_fingerprint FROM migration_source_map WHERE source_system='api_v2' AND source_sheet='bank_withdrawal' AND source_row_key=? AND target_table='waste_savings_ledger'",[key]);
    if(latest){if(latest.source_fingerprint===hash)return json({ok:true,id:latest.target_id,duplicate:true});return safeError("requestKey digunakan untuk transaksi berbeda.",409)}
    return safeError("Pencairan ditolak: saldo terkonfirmasi tidak cukup atau transaksi tidak valid.",409);
  }
  return json({ok:true,id,memberId,amountRp:amount,withdrawnOn:on,duplicate:false},201);
}
__name(bankWithdraw,"bankWithdraw");
// BANK_V3_CONFIRM_START
async function bankV3Confirm(env,who,p,prepared){
 const db=env.DB,batchId=String(p.batchId||""),saleId=String(p.saleId||"");
 const operationRp=p.operationRp,neighborhoodRp=p.neighborhoodRp,reserveRp=p.reserveRp??0;
 if(!batchId||!saleId||batchId.length>120||saleId.length>128||
   ![operationRp,neighborhoodRp,reserveRp].every(x=>Number.isSafeInteger(x)&&x>=0))
  return safeError("Nomor transaksi dan pembagian dana tidak valid.",400);
 const settled=await one(db,"SELECT * FROM bank_v3_settlements WHERE batch_id=?",[batchId]);
 if(settled){
  const alloc=await one(db,"SELECT operation_rp,neighborhood_rp,reserve_rp FROM waste_allocations WHERE batch_id=?",[batchId]);
  if(settled.sale_id===saleId&&Number(alloc?.operation_rp)===operationRp&&
     Number(alloc?.neighborhood_rp)===neighborhoodRp&&Number(alloc?.reserve_rp)===reserveRp)
   return json({ok:true,batchId,saleId,status:"disahkan",duplicate:true,citizenRightsRp:settled.citizen_rights_rp});
  return safeError("Penjualan sudah sah dengan alokasi yang berbeda.",409);
 }
 let preview;try{preview=await bankV3Preview(db,batchId,prepared)}
 catch(e){return safeError(String(e.message||"Pemeriksaan gagal"),409)}
 if(preview.saleId!==saleId||operationRp+neighborhoodRp+reserveRp!==preview.environmentRp)
  return safeError("Periksa kembali pembagian kas Bank dan nomor penjualan.",409);
 if(!preview.canConfirm)return safeError("Kas operasional dan cadangan belum cukup untuk menutup Rp "+preview.unfundedRp+". Tabungan warga tetap utuh.",409);
 const note=String(p.note||"").trim();
 if(preview.hasWeightDifference&&(note.length<5||note.length>300))
  return safeError("Ada selisih timbang di luar stok tersisa. Isi alasan 5–300 karakter.",400);
 if(p.expectedCitizenRightsRp!==undefined&&p.expectedCitizenRightsRp!==preview.citizenRightsRp)
  return safeError("Nilai hak warga berubah. Muat ulang sebelum konfirmasi.",409);
 const date=(await one(db,"SELECT sold_on FROM waste_sales WHERE id=?",[saleId]))?.sold_on;
 if(!date)return safeError("Tanggal penjualan tidak ditemukan.",409);
 const cashCitizen=Math.min(preview.citizenRightsRp,preview.receivedRp);
 const stmts=[
  // Insersi bersyarat mencegah konfirmasi ketika status berubah; CHECK negatif
  // membatalkan seluruh D1.batch, bukan memberi saldo sebagian.
  db.prepare("INSERT INTO waste_allocations(id,batch_id,received_rp,citizen_rights_rp,reserve_rp,neighborhood_rp,operation_rp,adjustment_rp) VALUES(?,?,?,CASE WHEN EXISTS(SELECT 1 FROM waste_batches WHERE id=? AND status='siap') AND EXISTS(SELECT 1 FROM waste_sales WHERE id=? AND batch_id=? AND status='draft') AND EXISTS(SELECT 1 FROM bank_v3_batches WHERE batch_id=? AND sale_id=?) THEN ? ELSE -1 END,?,?,?,0)")
   .bind("alloc:bank:"+batchId,batchId,preview.receivedRp,batchId,saleId,batchId,batchId,saleId,cashCitizen,reserveRp,neighborhoodRp,operationRp),
  db.prepare("INSERT INTO bank_v3_settlements(sale_id,batch_id,policy_id,method,citizen_percent,gross_rp,citizen_rights_rp,bank_rights_rp,weight_loss_grams,leftover_grams,note) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
   .bind(saleId,batchId,prepared.policy_id,preview.method,preview.wargaPercent,preview.grossRp,preview.citizenRightsRp,preview.bankRightsRp,preview.weightDifferenceGrams,preview.remainingStockGrams,note),
  db.prepare(`UPDATE bank_v3_sale_unsold SET price_snapshot_rp_per_kg=COALESCE(price_snapshot_rp_per_kg,
    (SELECT p.citizen_rate_rp_per_kg FROM waste_prices p WHERE p.waste_item_id=bank_v3_sale_unsold.waste_item_id
    AND p.effective_from<=? ORDER BY p.effective_from DESC,p.id DESC LIMIT 1)) WHERE sale_id=?`).bind(date,saleId),
  db.prepare("UPDATE waste_sales SET status='terkonfirmasi' WHERE id=? AND batch_id=? AND status='draft'").bind(saleId,batchId),
  db.prepare("UPDATE waste_batches SET status='disahkan',confirmed_at=CURRENT_TIMESTAMP,confirmed_by=? WHERE id=? AND status='siap'").bind(who.id,batchId),
  ...preview.depositIds.map(id=>db.prepare("UPDATE waste_deposits SET status='terkonfirmasi' WHERE id=? AND batch_id=? AND status='estimasi'").bind(id,batchId))
 ];
 for(const m of preview.movements){
  const consumed=m.soldGrams+m.lossGrams;
  stmts.push(db.prepare("UPDATE bank_v3_inventory_lots SET remaining_grams=CASE WHEN remaining_grams=? AND reserved_batch_id=? THEN ? ELSE -1 END,reserved_batch_id=NULL WHERE id=?")
   .bind(m.plannedGrams,batchId,m.stockGrams,m.lotId));
  stmts.push(db.prepare("INSERT INTO bank_v3_inventory_movements(sale_id,lot_id,waste_item_id,owner_kind,member_id,allocated_grams,sold_grams,stock_grams,loss_grams,sale_revenue_rp,member_right_rp) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
   .bind(saleId,m.lotId,m.itemId,m.ownerKind,m.memberId,m.plannedGrams,m.soldGrams,m.stockGrams,m.lossGrams,m.revenueRp,m.rightRp));
 }
 for(const r of preview.rights.filter(x=>x.amountRp>0)){
  stmts.push(db.prepare("INSERT INTO waste_savings_ledger(id,member_id,transaction_on,kind,amount_rp,batch_id,reference_id,note,created_by) VALUES(?,?,?,'kredit',?,?,?,?,?)")
   .bind("bank-right:"+saleId+":"+r.memberId,r.memberId,date,r.amountRp,batchId,saleId+":"+r.memberId,
    "Pelepasan tabungan berdasarkan daftar harga warga",who.id));
 }
 for(const [fund,amount] of [["tabungan_warga",cashCitizen],["operasional",operationRp],["kas_lorong",neighborhoodRp],["cadangan",reserveRp]]){
  if(amount>0)stmts.push(db.prepare("INSERT INTO waste_cash_ledger(id,occurred_on,source_transaction_id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note) VALUES(?,?,?,'penjualan_terkonfirmasi',?,?,0,'aktif',?)")
   .bind("bank-sale-cash:"+saleId+":"+fund,date,saleId,fund,amount,"Hasil jual kolektif, alur stok v3 "+batchId));
 }
 stmts.push(...bankLossCashStatements(db,saleId,date,preview));
 stmts.push(db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','confirm_v3_reconciliation','waste_batches',?,?,?)")
  .bind("audit:bank-confirm:"+saleId,who.id,batchId,note||"Pengesahan sesuai lembar timbang asli",JSON.stringify({
   saleId,policyId:prepared.policy_id,method:preview.method,lossRp:preview.lossRp,operationCoverRp:preview.operationCoverRp,reserveCoverRp:preview.reserveCoverRp,
   citizenRightsRp:preview.citizenRightsRp,bankRightsRp:preview.bankRightsRp,
   operationRp,neighborhoodRp,reserveRp,lossGrams:preview.weightDifferenceGrams,
   remainingStockGrams:preview.remainingStockGrams,rights:preview.rights})));
 try{await db.batch(stmts)}catch(e){
  const done=await one(db,"SELECT sale_id,citizen_rights_rp FROM bank_v3_settlements WHERE batch_id=?",[batchId]);
  if(done?.sale_id===saleId)return json({ok:true,batchId,saleId,status:"disahkan",duplicate:true,citizenRightsRp:done.citizen_rights_rp});
  return safeError("Pengesahan gagal; seluruh mutasi stok dan saldo ditolak. Muat ulang dan periksa kembali.",409);
 }
 return json({ok:true,batchId,saleId,status:"disahkan",receivedRp:preview.receivedRp,
  citizenRightsRp:preview.citizenRightsRp,environmentRp:preview.environmentRp,bankRightsRp:preview.bankRightsRp,lossRp:preview.lossRp,
  wargaPercent:preview.wargaPercent,lingkunganPercent:preview.lingkunganPercent,
  operationRp,neighborhoodRp,reserveRp,rights:preview.rights,method:preview.method,
  weightDifferenceGrams:preview.weightDifferenceGrams,remainingStockGrams:preview.remainingStockGrams},201);
}
__name(bankV3Confirm,"bankV3Confirm");
// BANK_V3_CONFIRM_END

async function bankReconcileConfirm(request,env,who){
  const denied=requireRole(who,["admin","superadmin"]);
  if(denied)return denied;
  if(env.BANK_WRITE_ENABLED!=="true" || env.BANK_RECONCILIATION_WRITE_ENABLED!=="true") return safeError("Pengesahan Bank Sampah masih terkunci.",503);
  let p;try{p=await requestJson(request)}catch(e){return safeError("JSON tidak valid.",400)}
  const v3Prepared=await one(env.DB,"SELECT * FROM bank_v3_batches WHERE batch_id=?",[String(p.batchId||"")]);
  if(v3Prepared)return bankV3Confirm(env,who,p,v3Prepared);
  const batchId=String(p.batchId||""),expectedSaleId=String(p.saleId||"");
  const operationRp=p.operationRp, neighborhoodRp=p.neighborhoodRp, reserveRp=p.reserveRp ?? 0;
  if(!batchId || batchId.length>120 || !expectedSaleId || expectedSaleId.length>120 || !Number.isSafeInteger(operationRp) || operationRp<0 || !Number.isSafeInteger(neighborhoodRp) || neighborhoodRp<0 || !Number.isSafeInteger(reserveRp) || reserveRp<0) return safeError("Wajib mengirim batchId, saleId, operationRp dan neighborhoodRp yang valid.",400);
  const existing=await one(env.DB,"SELECT a.*,s.id sale_id FROM waste_allocations a JOIN waste_sales s ON s.batch_id=a.batch_id AND s.status='terkonfirmasi' WHERE a.batch_id=?",[batchId]);
  if(existing){
    if(existing.sale_id===expectedSaleId && existing.operation_rp===operationRp && existing.neighborhood_rp===neighborhoodRp && existing.reserve_rp===reserveRp) return json({ok:true,batchId,status:"disahkan",duplicate:true,receivedRp:existing.received_rp,citizenRightsRp:existing.citizen_rights_rp});
    return safeError("Batch sudah pernah disahkan dengan alokasi lain.",409);
  }
  let preview;try{preview=await reconcilePreview(env.DB,batchId)}catch(e){return safeError(String(e.message||"Rekonsiliasi gagal"),409)}
  if(preview.saleId!==expectedSaleId || operationRp+neighborhoodRp+reserveRp!==preview.environmentRp) return safeError("ID penjualan atau pembagian lingkungan berbeda dari pratinjau.",409);
  if(!preview.canConfirm)return safeError("Kas Bank belum cukup untuk menutup selisih. Tabungan warga tetap utuh.",409);
  const cashCitizen=Math.min(preview.citizenRightsRp,preview.receivedRp);
  const weightNote=String(p.note||"").trim();
  if(preview.hasWeightDifference && (weightNote.length<5||weightNote.length>300))
    return safeError("Ada selisih timbangan. Isi alasan selisih 5–300 karakter sebelum pengesahan.",400);
  if(p.expectedCitizenRightsRp!==undefined&&p.expectedCitizenRightsRp!==preview.citizenRightsRp)
    return safeError("Nilai hak warga berubah. Muat ulang sebelum konfirmasi.",409);
  const auditId="audit:bank-confirm:"+expectedSaleId;
  const allocId="alloc:bank:"+batchId;
  const date=String((await one(env.DB,"SELECT sold_on FROM waste_sales WHERE id=?",[expectedSaleId])).sold_on);
  const stmts=[
    // Check statuses inside the same transaction; otherwise the CHECK constraint aborts the batch.
    env.DB.prepare("INSERT INTO waste_allocations(id,batch_id,received_rp,citizen_rights_rp,reserve_rp,neighborhood_rp,operation_rp,adjustment_rp) VALUES(?,?,?,CASE WHEN EXISTS(SELECT 1 FROM waste_batches WHERE id=? AND status IN ('draft','siap')) AND EXISTS(SELECT 1 FROM waste_sales WHERE id=? AND batch_id=? AND status='draft') THEN ? ELSE -1 END,?,?,?,0)").bind(allocId,batchId,preview.receivedRp,batchId,expectedSaleId,batchId,cashCitizen,reserveRp,neighborhoodRp,operationRp),
    env.DB.prepare("UPDATE waste_sales SET status='terkonfirmasi' WHERE id=? AND batch_id=? AND status='draft'").bind(expectedSaleId,batchId),
    env.DB.prepare("UPDATE waste_batches SET status='disahkan',confirmed_at=CURRENT_TIMESTAMP,confirmed_by=? WHERE id=? AND status IN ('draft','siap')").bind(who.id,batchId),
    ...preview.depositIds.map(id=>env.DB.prepare("UPDATE waste_deposits SET status='terkonfirmasi' WHERE id=? AND batch_id=? AND status='estimasi'").bind(id,batchId)),
    ...preview.rights.filter(r=>r.amountRp>0).map(r=>env.DB.prepare("INSERT INTO waste_savings_ledger(id,member_id,transaction_on,kind,amount_rp,batch_id,reference_id,note,created_by) VALUES(?,?,?,'kredit',?,?,?,?,?)").bind("bank-right:"+expectedSaleId+":"+r.memberId,r.memberId,date,r.amountRp,batchId,expectedSaleId+":"+r.memberId,"Pelepasan tabungan berdasarkan daftar harga warga",who.id)),
    ...[["tabungan_warga",cashCitizen],["operasional",operationRp],["kas_lorong",neighborhoodRp],["cadangan",reserveRp]].filter(([_,amount])=>amount>0).map(([fund,amount])=>env.DB.prepare("INSERT INTO waste_cash_ledger(id,occurred_on,source_transaction_id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status,note) VALUES(?,?,?,'penjualan_terkonfirmasi',?,?,0,'aktif',?)").bind("bank-sale-cash:"+expectedSaleId+":"+fund,date,expectedSaleId,fund,amount,"Pembagian hasil penjualan batch "+batchId)),
    ...bankLossCashStatements(env.DB,expectedSaleId,date,preview),
    env.DB.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?, 'banksampah','confirm_reconciliation','waste_batches',?,?,?)").bind(auditId,who.id,batchId,"Pelepasan saldo berdasarkan tarif warga",JSON.stringify({wargaPercent:preview.wargaPercent,lingkunganPercent:preview.lingkunganPercent,saleId:expectedSaleId,receivedRp:preview.receivedRp,citizenRightsRp:preview.citizenRightsRp,operationRp,neighborhoodRp,reserveRp,weightDifferenceGrams:preview.weightDifferenceGrams,weightNote,rights:preview.rights}))
  ];
  try{
    const r=await env.DB.batch(stmts); // Cloudflare D1.batch: satu transaksi, gagal => seluruh perubahan rollback
    const checks=r.slice(1,3+preview.depositIds.length);
    if(checks.some(x=>Number(x?.meta?.changes||0)!==1)){
      // This indicates a concurrent/manual mutation; do not falsely claim success.
      return safeError("Hasil pembaruan perlu diverifikasi ulang sebelum digunakan.",409);
    }
  }catch(e){
    const latest=await one(env.DB,"SELECT id,received_rp,citizen_rights_rp,operation_rp,neighborhood_rp FROM waste_allocations WHERE batch_id=?",[batchId]);
    if(latest && latest.received_rp===preview.receivedRp && latest.operation_rp===operationRp && latest.neighborhood_rp===neighborhoodRp && latest.reserve_rp===reserveRp) return json({ok:true,batchId,status:"disahkan",duplicate:true});
    return safeError("Rekonsiliasi gagal; seluruh perubahan transaksi ditolak.",409);
  }
  return json({ok:true,batchId,saleId:expectedSaleId,status:"disahkan",receivedRp:preview.receivedRp,citizenRightsRp:preview.citizenRightsRp,wargaPercent:preview.wargaPercent,lingkunganPercent:preview.lingkunganPercent,operationRp,neighborhoodRp,reserveRp,rights:preview.rights},201);
}
__name(bankReconcileConfirm,"bankReconcileConfirm");

// Koreksi pengesahan hanya untuk batch API D1 baru, sebelum ada pencairan atau
// arus kas keluar. Hak warga dibalik melalui jurnal koreksi; histori asli tetap utuh.
// Satu DB.batch atomik: kegagalan pada jurnal koreksi membatalkan SEMUA perintah.
async function bankReverseConfirmed(request,env,who){
  const denied=requireRole(who,["admin","superadmin"]);if(denied)return denied;
  if(env.BANK_WRITE_ENABLED!=="true"||env.BANK_CANCEL_WRITE_ENABLED!=="true"||env.BANK_RECONCILIATION_WRITE_ENABLED!=="true")
    return safeError("Pembatalan pengesahan belum diaktifkan.",503);
  let input;try{input=await requestJson(request)}catch{return safeError("JSON pembatalan tidak valid.",400)}
  const batchId=String(input?.batch||""),confirmation=String(input?.konfirmasi||""),reason=String(input?.alasan||"").trim(),db=env.DB;
  if(!batchId||batchId.length>120||confirmation!==batchId||reason.length<10||reason.length>300)
    return safeError("Ketik ID batch dan alasan pembatalan 10–300 karakter.",400);
  if(await one(db,"SELECT sale_id FROM bank_v3_settlements WHERE batch_id=?",[batchId])||await one(db,"SELECT c.id FROM waste_cash_ledger c JOIN waste_sales s ON s.id=c.source_transaction_id WHERE s.batch_id=? AND c.id LIKE 'bank-loss:%' LIMIT 1",[batchId]))
    return safeError("Transaksi dengan pencatatan stok v3 memerlukan jurnal koreksi terpisah. Pembatalan langsung ditolak.",409);
  const batch=await one(db,"SELECT id,status FROM waste_batches WHERE id=?",[batchId]);
  if(!batch)return safeError("Batch tidak ditemukan.",404);
  const auditKey="audit:bank-reverse:"+batchId;
  if(batch.status==="dibatalkan"){
    const done=await one(db,"SELECT id FROM audit_log WHERE id=?",[auditKey]);
    return done?json({ok:true,batch:batchId,status:"dibatalkan",duplicate:true}):
      safeError("Batch sudah dibatalkan di luar alur koreksi terverifikasi.",409);
  }
  if(batch.status!=="disahkan")return safeError("Hanya batch yang telah disahkan dapat dibalik.",409);
  const [sale,allocation,deposits]=await Promise.all([
    one(db,"SELECT id,sold_on,status,amount_received_rp FROM waste_sales WHERE batch_id=? AND status='terkonfirmasi' LIMIT 1",[batchId]),
    one(db,"SELECT * FROM waste_allocations WHERE id=? AND batch_id=?",["alloc:bank:"+batchId,batchId]),
    list(db,"SELECT id,deposited_on,status FROM waste_deposits WHERE batch_id=? ORDER BY id",[batchId])
  ]);
  // Historical batches may contain old already-cancelled rows. Only the active
  // confirmed deposits/sale are reversed; original cancelled history is kept.
  const confirmedDeposits=deposits.filter(x=>x.status==="terkonfirmasi");
  if(!sale||!allocation||!confirmedDeposits.length||
     deposits.some(x=>!["terkonfirmasi","dibatalkan"].includes(x.status)))
    return safeError("Setoran batch tidak lengkap atau memiliki status yang perlu diaudit.",409);
  const saleHistory=await list(db,"SELECT id,status FROM waste_sales WHERE batch_id=?",[batchId]);
  if(saleHistory.filter(x=>x.status==="terkonfirmasi").length!==1||
     saleHistory.some(x=>!["terkonfirmasi","dibatalkan"].includes(x.status)))
    return safeError("Status riwayat penjualan tidak cocok untuk koreksi otomatis.",409);
  if(Number(allocation.received_rp)!==Number(sale.amount_received_rp) || !Number.isSafeInteger(allocation.citizen_rights_rp) || allocation.citizen_rights_rp<=0)
    return safeError("Nominal alokasi tidak sesuai dengan penjualan; pembatalan ditolak.",409);
  const amounts={
    tabungan_warga:Number(allocation.citizen_rights_rp),
    operasional:Number(allocation.operation_rp),
    kas_lorong:Number(allocation.neighborhood_rp),
    cadangan:Number(allocation.reserve_rp)
  };
  if(Object.values(amounts).some(n=>!Number.isSafeInteger(n)||n<0)||
     Object.values(amounts).reduce((a,b)=>a+b,0)!==Number(allocation.received_rp))
    return safeError("Pos kas pengesahan tidak seimbang.",409);
  const years=[...new Set([sale.sold_on,...deposits.map(x=>x.deposited_on)].map(d=>Number(String(d).slice(0,4))))];
  const locks=await db.prepare(`SELECT fiscal_year FROM fiscal_closings WHERE fiscal_year IN (${years.map(()=>"?").join(",")}) LIMIT 1`).bind(...years).first();
  if(locks)return safeError("Tahun transaksi sudah ditutup.",409);
  const credits=await list(db,"SELECT id,member_id,amount_rp FROM waste_savings_ledger WHERE batch_id=? AND kind='kredit' ORDER BY id",[batchId]);
  if(!credits.length||credits.some(x=>x.id!=="bank-right:"+sale.id+":"+x.member_id||!Number.isSafeInteger(x.amount_rp)||x.amount_rp<=0)||
     credits.reduce((n,x)=>n+x.amount_rp,0)!==amounts.tabungan_warga)
    return safeError("Hak tabungan pengesahan tidak cocok dengan alokasi.",409);
  const cash=await list(db,"SELECT id,transaction_type,fund_position,cash_in_rp,cash_out_rp,status FROM waste_cash_ledger WHERE source_transaction_id=? ORDER BY id",[sale.id]);
  const expectedCash=Object.entries(amounts).filter(([,value])=>value>0);
  if(cash.length!==expectedCash.length||cash.some(x=>x.id!=="bank-sale-cash:"+sale.id+":"+x.fund_position||
     x.transaction_type!=="penjualan_terkonfirmasi"||x.status!=="aktif"||Number(x.cash_out_rp)!==0||
     Number(x.cash_in_rp)!==amounts[x.fund_position]))
    return safeError("Jurnal kas pengesahan tidak utuh atau telah berubah.",409);
  const memberIds=credits.map(x=>x.member_id);
  const payoutQuery=`SELECT id FROM waste_savings_ledger WHERE member_id IN (${memberIds.map(()=>"?").join(",")}) AND kind='pencairan' LIMIT 1`;
  if(await db.prepare(payoutQuery).bind(...memberIds).first())
    return safeError("Pembatalan ditolak: salah satu warga sudah melakukan pencairan tabungan; perlukan audit manual.",409);
  const pendingPayout=await db.prepare(`SELECT id FROM waste_payout_requests WHERE member_id IN (${memberIds.map(()=>"?").join(",")}) AND status NOT IN ('dibatalkan','ditolak','dibayar') LIMIT 1`).bind(...memberIds).first();
  if(pendingPayout)return safeError("Pembatalan ditolak: masih ada pengajuan pencairan tabungan warga.",409);
  const outgoing=await one(db,"SELECT id FROM waste_cash_ledger WHERE status='aktif' AND cash_out_rp>0 AND occurred_on>=? LIMIT 1",[sale.sold_on]);
  if(outgoing)return safeError("Pembatalan ditolak: terdapat arus kas keluar setelah tanggal penjualan.",409);
  for(const [fund,originalAmount] of expectedCash){
    const cashBalance=await one(db,"SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) AS balance FROM waste_cash_ledger WHERE status='aktif' AND fund_position=?",[fund]);
    if(Number(cashBalance?.balance)<originalAmount)return safeError("Dana pos "+fund+" tidak mencukupi untuk pembalikan pengesahan.",409);
  }
  for(const credit of credits){
    const current=await one(db,`SELECT COALESCE(SUM(CASE WHEN kind IN ('kredit','koreksi_kredit') THEN amount_rp ELSE -amount_rp END),0) AS balance
      FROM waste_savings_ledger WHERE member_id=?`,[credit.member_id]);
    if(Number(current?.balance)<credit.amount_rp)return safeError("Saldo tabungan warga tidak cukup untuk koreksi.",409);
  }
  // Semua invariant kritis diulang di dalam INSERT transaksional melalui CHECK(amount_rp>0).
  // Seluruh koreksi dibatalkan bila status/arus kas berubah sejak pratinjau.
  const fundGuards=expectedCash.map(([fund,value])=>
    "(SELECT COALESCE(SUM(cash_in_rp-cash_out_rp),0) FROM waste_cash_ledger WHERE status='aktif' AND fund_position='"+fund+"')>="+value).join(" AND ");
  const guard=`(SELECT status FROM waste_batches WHERE id=?)='disahkan'
       AND (SELECT status FROM waste_sales WHERE id=?)='terkonfirmasi'
       AND (SELECT COUNT(*) FROM waste_sales WHERE batch_id=? AND status='terkonfirmasi')=1
       AND NOT EXISTS(SELECT 1 FROM waste_sales WHERE batch_id=? AND status NOT IN ('terkonfirmasi','dibatalkan'))
       AND (SELECT COUNT(*) FROM waste_deposits WHERE batch_id=? AND status='terkonfirmasi')=?
       AND NOT EXISTS(SELECT 1 FROM waste_deposits WHERE batch_id=? AND status NOT IN ('terkonfirmasi','dibatalkan'))
       AND NOT EXISTS(SELECT 1 FROM waste_cash_ledger WHERE status='aktif' AND cash_out_rp>0 AND occurred_on>=?)
       AND NOT EXISTS(SELECT 1 FROM waste_savings_ledger WHERE kind='pencairan' AND member_id IN (${memberIds.map(()=>"?").join(",")}))
       AND NOT EXISTS(SELECT 1 FROM waste_payout_requests WHERE status NOT IN ('dibatalkan','ditolak','dibayar') AND member_id IN (${memberIds.map(()=>"?").join(",")}))
       AND ${fundGuards}`;
  const reversalDate=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const stmts=credits.map(credit=>
    db.prepare(`INSERT INTO waste_savings_ledger(id,member_id,transaction_on,kind,amount_rp,batch_id,reference_id,note,created_by)
      VALUES(?,?,?,'koreksi_debit',
       CASE WHEN ${guard} AND (SELECT COALESCE(SUM(CASE WHEN kind IN ('kredit','koreksi_kredit') THEN amount_rp ELSE -amount_rp END),0)
         FROM waste_savings_ledger WHERE member_id=?)>=? THEN ? ELSE 0 END,?,?,?,?)`)
      .bind("bank-reverse:"+sale.id+":"+credit.member_id,credit.member_id,reversalDate,
        batchId,sale.id,batchId,batchId,batchId,confirmedDeposits.length,batchId,sale.sold_on,...memberIds,...memberIds,credit.member_id,credit.amount_rp,credit.amount_rp,
        batchId,sale.id+":"+credit.member_id,"Koreksi hak tabungan pengesahan dibatalkan: "+reason,who.id));
  stmts.push(
    db.prepare("UPDATE waste_cash_ledger SET status='dibatalkan' WHERE source_transaction_id=? AND transaction_type='penjualan_terkonfirmasi' AND status='aktif'").bind(sale.id),
    db.prepare("UPDATE waste_deposits SET status='dibatalkan' WHERE batch_id=? AND status='terkonfirmasi'").bind(batchId),
    db.prepare("UPDATE waste_sales SET status='dibatalkan' WHERE id=? AND batch_id=? AND status='terkonfirmasi'").bind(sale.id,batchId),
    db.prepare("UPDATE waste_batches SET status='dibatalkan' WHERE id=? AND status='disahkan'").bind(batchId),
    db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,reason,after_json) VALUES(?,?,'banksampah','reverse_confirmed_batch','waste_batches',?,?,?)")
      .bind(auditKey,who.id,batchId,reason,JSON.stringify({saleId:sale.id,creditRp:amounts.tabungan_warga,cashReversed:amounts,memberCount:credits.length}))
  );
  try{
    const results=await db.batch(stmts);
    const cashUpdate=results[credits.length],depositUpdate=results[credits.length+1],saleUpdate=results[credits.length+2],batchUpdate=results[credits.length+3];
    if(Number(cashUpdate?.meta?.changes)!==cash.length||Number(depositUpdate?.meta?.changes)!==confirmedDeposits.length||
       Number(saleUpdate?.meta?.changes)!==1||Number(batchUpdate?.meta?.changes)!==1)
      return safeError("Pembatalan tercatat, tetapi status akhir perlu diverifikasi sebelum transaksi lanjutan.",409);
  }catch{
    const latest=await one(db,"SELECT status FROM waste_batches WHERE id=?",[batchId]);
    if(latest?.status==="dibatalkan"&&await one(db,"SELECT id FROM audit_log WHERE id=?",[auditKey]))
      return json({ok:true,batch:batchId,status:"dibatalkan",duplicate:true});
    return safeError("Pembatalan ditolak, tidak ada koreksi parsial yang disimpan.",409);
  }
  return json({ok:true,batch:batchId,status:"dibatalkan",rightsReversedRp:amounts.tabungan_warga,
    cashReversedRp:Number(allocation.received_rp),duplicate:false},200);
}
__name(bankReverseConfirmed,"bankReverseConfirmed");

function validDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = /* @__PURE__ */ new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
__name(validDateOnly, "validDateOnly");
function validRupiah(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 1e12;
}
__name(validRupiah, "validRupiah");
async function listCashTransactions(db, request) {
  const params = new URL(request.url).searchParams;
  const from = params.get("from"), to = params.get("to");
  if (from && !validDateOnly(from) || to && !validDateOnly(to) || from && to && from > to) return safeError("Rentang tanggal tidak valid.", 400);
  const limit = Math.min(Math.max(Number(params.get("limit") || 100) || 100, 1), 500);
  const clauses = ["1=1"], values = [];
  if (from) {
    clauses.push("occurred_on >= ?");
    values.push(from);
  }
  if (to) {
    clauses.push("occurred_on <= ?");
    values.push(to);
  }
  const data = await db.prepare(`SELECT c.id,c.occurred_on,c.transaction_type,c.category,c.debit_rp,c.credit_rp,c.status,
    c.note,c.payment_method,c.extra_note,c.source_payment_id,c.created_at,
    COALESCE(p.display_name,'') AS payer_name
    FROM bookkeeping_cash_transactions_recognized c LEFT JOIN bookkeeping_payers p ON p.id=c.payer_id
    WHERE ${clauses.join(" AND ")} ORDER BY c.occurred_on DESC,c.created_at DESC,c.id DESC LIMIT ?`).bind(...values, limit).all();
  const rows=data.results||[],labels=await f4CashDisplayLabels(db,rows);
  return json({ ok: true, transaksi: rows.map(x=>({...x,display_note:f4CashDisplayNote(x,labels)})) });
}
__name(listCashTransactions, "listCashTransactions");
async function addCashTransaction(request, env) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.MANUAL_CASH_WRITE_ENABLED !== "true") return safeError("Pencatatan kas manual masih dikunci.", 503);
  let data;
  try {
    data = await requestJson(request);
  } catch {
    return safeError("Format transaksi tidak valid.", 400);
  }
  const date = data.tanggal, kind = data.jenis, amount = data.jumlahRp, category = String(data.kategori || "").trim(), note = String(data.keterangan || "").trim();
  const method = String(data.metode || "Cash").trim(), extra = String(data.catatan || "").trim(), key = String(data.requestKey || "");
  if (!validRequestKey(key) || !validDateOnly(date) || !["debit", "kredit"].includes(kind) || !validRupiah(amount) || category.length > 120 || note.length > 500 || !["Cash", "QRIS", "Transfer Mandiri"].includes(method) || extra.length > 500 || kind === "kredit" && method !== "Cash")
    return safeError("Kunci permintaan, tanggal, jenis, atau nominal transaksi tidak valid.", 400);
  const fingerprint = await tokenHash(JSON.stringify({ date, kind, amount, category, note, method, extra }));
  async function previous() {
    const row = await env.DB.prepare("SELECT payload_hash,cash_transaction_id FROM bookkeeping_manual_cash_request_keys WHERE request_key=?").bind(key).first();
    if (!row) return null;
    if (row.payload_hash !== fingerprint) return safeError("requestKey sudah digunakan untuk transaksi Kas berbeda.", 409);
    return json({ ok: true, id: row.cash_transaction_id, tanggal: date, jenis: kind, jumlahRp: amount, duplikat: true });
  }
  __name(previous, "previous");
  const replay = await previous();
  if (replay) return replay;
  const year = Number(date.slice(0, 4));
  const closed = await env.DB.prepare("SELECT status FROM bookkeeping_year_archives WHERE fiscal_year=? AND status IN ('ditutup','terkunci','final') LIMIT 1").bind(year).first();
  if (closed) return safeError("Tahun pembukuan sudah ditutup.", 409);
  const id = "cash-" + crypto.randomUUID();
  const debit = kind === "debit" ? amount : 0, credit = kind === "kredit" ? amount : 0;
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO bookkeeping_manual_cash_request_keys(request_key,payload_hash,cash_transaction_id) VALUES(?,?,?)").bind(key, fingerprint, id),
      env.DB.prepare(`INSERT INTO bookkeeping_cash_transactions
        (id,occurred_on,transaction_type,category,debit_rp,credit_rp,status,note,payment_method,extra_note)
        VALUES (?,?,?,?,?,?,'aktif',?,?,?)`).bind(id, date, "manual", category, debit, credit, note, method, extra)
    ]);
  } catch (_) {
    const winner = await previous();
    if (winner) return winner;
    return safeError("Transaksi Kas tidak tersimpan. Periksa migrasi SQL dan ulangi dengan requestKey yang sama.", 409);
  }
  return json({ ok: true, id, tanggal: date, jenis: kind, jumlahRp: amount }, 201);
}
__name(addCashTransaction, "addCashTransaction");
async function editCashTransaction(request, env) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.MANUAL_CASH_WRITE_ENABLED !== "true") return safeError("Perubahan kas manual masih dikunci.", 503);
  let data;
  try {
    data = await requestJson(request);
  } catch {
    return safeError("Format perubahan tidak valid.", 400);
  }
  const id = String(data.id || "").trim(), date = data.tanggal, kind = data.jenis, amount = data.jumlahRp;
  const category = String(data.kategori || "").trim(), note = String(data.keterangan || "").trim();
  const method = String(data.metode || "Cash").trim(), extra = String(data.catatan || "").trim();
  if (!/^cash-[0-9a-f-]{36}$/.test(id) || !validDateOnly(date) || !["debit", "kredit"].includes(kind) || !validRupiah(amount) || category.length > 120 || note.length > 500 || !["Cash", "QRIS", "Transfer Mandiri"].includes(method) || extra.length > 500 || kind === "kredit" && method !== "Cash")
    return safeError("ID, tanggal, jenis, kategori atau nominal tidak valid.", 400);
  const row = await env.DB.prepare("SELECT occurred_on,status,transaction_type,source_payment_id FROM bookkeeping_cash_transactions WHERE id=?").bind(id).first();
  if (!row || row.status !== "aktif" || row.transaction_type !== "manual" || row.source_payment_id) return safeError("Hanya kas manual aktif yang dapat diedit.", 409);
  const years = [Number(row.occurred_on.slice(0, 4)), Number(date.slice(0, 4))];
  const closed = await env.DB.prepare("SELECT fiscal_year FROM bookkeeping_year_archives WHERE fiscal_year IN (?,?) AND status IN ('ditutup','terkunci','final') LIMIT 1").bind(...years).first();
  if (closed) return safeError("Tahun pembukuan asal atau tujuan sudah ditutup.", 409);
  const debit = kind === "debit" ? amount : 0, credit = kind === "kredit" ? amount : 0;
  const result = await env.DB.prepare("UPDATE bookkeeping_cash_transactions SET occurred_on=?,category=?,debit_rp=?,credit_rp=?,note=?,payment_method=?,extra_note=? WHERE id=? AND status='aktif' AND transaction_type='manual' AND source_payment_id IS NULL").bind(date, category, debit, credit, note, method, extra, id).run();
  if (result.meta?.changes !== 1) return safeError("Transaksi tidak dapat diperbarui.", 409);
  return json({ ok: true, id, updated: true });
}
__name(editCashTransaction, "editCashTransaction");
async function cancelCashTransaction(request, env) {
  if (env.FINANCE_WRITE_ENABLED !== "true" || env.MANUAL_CASH_WRITE_ENABLED !== "true") return safeError("Pembatalan kas manual masih dikunci.", 503);
  let data;
  try {
    data = await requestJson(request);
  } catch {
    return safeError("Format pembatalan tidak valid.", 400);
  }
  const id = String(data.id || "").trim();
  if (!/^cash-[0-9a-f-]{36}$/.test(id)) return safeError("Hanya transaksi kas manual baru yang dapat dibatalkan melalui endpoint ini.", 400);
  const row = await env.DB.prepare("SELECT occurred_on,status,transaction_type,source_payment_id FROM bookkeeping_cash_transactions WHERE id=?").bind(id).first();
  if (!row || row.status !== "aktif" || row.transaction_type !== "manual" || row.source_payment_id) return safeError("Hanya transaksi kas manual aktif yang bisa dibatalkan.", 409);
  const year = Number(row.occurred_on.slice(0, 4));
  const closed = await env.DB.prepare("SELECT status FROM bookkeeping_year_archives WHERE fiscal_year=? AND status IN ('ditutup','terkunci','final') LIMIT 1").bind(year).first();
  if (closed) return safeError("Tahun pembukuan sudah ditutup.", 409);
  const result = await env.DB.prepare("UPDATE bookkeeping_cash_transactions SET status='dibatalkan' WHERE id=? AND status='aktif' AND transaction_type='manual' AND source_payment_id IS NULL").bind(id).run();
  if (result.meta?.changes !== 1) return safeError("Transaksi sudah berubah.", 409);
  return json({ ok: true, id, status: "dibatalkan" });
}
__name(cancelCashTransaction, "cancelCashTransaction");
function parseArchiveSnapshot(row){
  try{
    const value=JSON.parse(String(row.snapshot_json||""));
    if(!value||Array.isArray(value)||typeof value!=="object")return null;
    return value;
  }catch{return null}
}
__name(parseArchiveSnapshot,"parseArchiveSnapshot");
function archiveMoney(snapshot,field){
  const r=snapshot?.ringkasan||snapshot||{};
  const n=Number(r[field]??r[field+"Rp"]);
  return Number.isSafeInteger(n)?n:null;
}
__name(archiveMoney,"archiveMoney");
async function readYearStatus(db,request){
  const raw=new URL(request.url).searchParams.get("year")||"";
  if(!/^(19|20)[0-9]{2}$/.test(raw))return safeError("Tahun harus berupa empat angka.",400);
  const year=Number(raw);
  const [archive,closing]=await Promise.all([
    db.prepare("SELECT id,status,created_at FROM bookkeeping_year_archives WHERE fiscal_year=?").bind(year).first(),
    db.prepare("SELECT id,closed_at FROM fiscal_closings WHERE fiscal_year=?").bind(year).first()
  ]);
  const archived=archive&&["closed","ditutup","terkunci","final"].includes(String(archive.status||"").toLowerCase());
  return json({ok:true,data:{tahun:year,ditutup:!!closing||!!archived,
    status:archive?.status||(closing?"closed":"open"),arsipTersedia:!!archive,
    tahunDitutup:closing?.closed_at||null}});
}
__name(readYearStatus,"readYearStatus");
async function readYearArchiveList(db){
  const data=await db.prepare("SELECT id,fiscal_year,status,snapshot_json,created_at FROM bookkeeping_year_archives ORDER BY fiscal_year DESC LIMIT 80").all();
  const result=[];
  for(const row of data.results||[]){
    const snapshot=parseArchiveSnapshot(row);
    if(!snapshot)return safeError("Ada snapshot arsip tahun "+row.fiscal_year+" yang tidak valid; periksa D1.",409);
    result.push({tahun:Number(row.fiscal_year),idArsip:row.id,status:row.status,
      saldoAkhir:archiveMoney(snapshot,"saldoAkhir"),tanggalTutup:row.created_at});
  }
  return json({ok:true,data:result});
}
__name(readYearArchiveList,"readYearArchiveList");
async function readYearArchiveDetail(db,request){
  const raw=new URL(request.url).searchParams.get("year")||"";
  if(!/^(19|20)[0-9]{2}$/.test(raw))return safeError("Tahun harus berupa empat angka.",400);
  const row=await db.prepare("SELECT * FROM bookkeeping_year_archives WHERE fiscal_year=?").bind(Number(raw)).first();
  if(!row)return safeError("Arsip tahun tersebut belum tersedia.",404);
  const snapshot=parseArchiveSnapshot(row);
  if(!snapshot)return safeError("Snapshot arsip tersimpan tidak valid.",409);
  const s=snapshot.ringkasan||snapshot;
  const record={idArsip:row.id,tahun:Number(row.fiscal_year),tanggalTutup:row.created_at,
    saldoAwal:archiveMoney(snapshot,"saldoAwal"),pemasukan:archiveMoney(snapshot,"pemasukan"),
    pengeluaran:archiveMoney(snapshot,"pengeluaran"),saldoAkhir:archiveMoney(snapshot,"saldoAkhir")};
  return json({ok:true,data:{record,modul:snapshot.modul||snapshot.modules||{},status:row.status},readOnly:true});
}
__name(readYearArchiveDetail,"readYearArchiveDetail");
async function yearEndPreflight(db, request) {
  const raw = new URL(request.url).searchParams.get("year") || "";
  if (!/^(20|19)\d{2}$/.test(raw)) return safeError("Parameter year harus berupa tahun empat digit.", 400);
  const year = Number(raw), from = `${raw}-01-01`, to = `${year + 1}-01-01`;
  const lock = await db.prepare("SELECT status FROM bookkeeping_year_archives WHERE fiscal_year=? LIMIT 1").bind(year).first();
  const totals = await db.prepare(`SELECT COUNT(*) AS jumlah,
    COALESCE(SUM(debit_rp),0) AS debit,COALESCE(SUM(credit_rp),0) AS kredit
    FROM bookkeeping_cash_transactions_recognized WHERE status='aktif' AND occurred_on>=? AND occurred_on<?`).bind(from, to).first();
  const sources = await db.prepare(`SELECT transaction_type,COUNT(*) AS jumlah,
    COALESCE(SUM(debit_rp),0) AS debit,COALESCE(SUM(credit_rp),0) AS kredit
    FROM bookkeeping_cash_transactions_recognized WHERE status='aktif' AND occurred_on>=? AND occurred_on<?
    GROUP BY transaction_type ORDER BY transaction_type`).bind(from, to).all();
  const invalid = await db.prepare(`SELECT COUNT(*) AS jumlah FROM bookkeeping_cash_transactions
    WHERE status='aktif' AND occurred_on>=? AND occurred_on<?
    AND (debit_rp IS NULL OR credit_rp IS NULL OR debit_rp<0 OR credit_rp<0 OR
      (debit_rp>0 AND credit_rp>0) OR (debit_rp=0 AND credit_rp=0))`).bind(from, to).first();
  const orphan = await db.prepare(`SELECT COUNT(*) AS jumlah FROM bookkeeping_cash_transactions c
    LEFT JOIN bookkeeping_payments p ON p.id=c.source_payment_id
    LEFT JOIN (SELECT payment_id,COALESCE(SUM(amount_rp),0) AS kas_lorong_rp
      FROM bookkeeping_payment_allocations WHERE status='aktif' AND contribution_type='KAS_LORONG'
      GROUP BY payment_id) al ON al.payment_id=p.id
    WHERE c.status='aktif' AND c.transaction_type='iuran' AND c.occurred_on>=? AND c.occurred_on<?
    AND (c.source_payment_id IS NULL OR p.id IS NULL OR p.status<>'aktif' OR
      c.debit_rp<>COALESCE(al.kas_lorong_rp,0) OR c.credit_rp<>0)`).bind(from, to).first();
  const financeTables = ["bookkeeping_dp_cash_links", "bookkeeping_fine_payments"];
  const presentTables = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('bookkeeping_dp_cash_links','bookkeeping_fine_payments')").all();
  const presentNames = new Set((presentTables.results || []).map((r) => r.name));
  const missingTables = financeTables.filter((name) => !presentNames.has(name));
  if (missingTables.length) {
    return json({
      ok: true,
      readOnly: true,
      year,
      locked: !!lock,
      lockStatus: lock?.status || null,
      status: "BLOKIR_SKEMA",
      journal: {
        jumlah: Number(totals?.jumlah || 0),
        debitRp: Number(totals?.debit || 0),
        kreditRp: Number(totals?.kredit || 0),
        saldoPeriodeRp: Number(totals?.debit || 0) - Number(totals?.kredit || 0)
      },
      sources: sources.results || [],
      checks: {
        invalidCashRows: Number(invalid?.jumlah || 0),
        invalidLinkedIuranRows: Number(orphan?.jumlah || 0),
        missingFinanceTables: missingTables.length
      },
      missingTables,
      balanceArchive: { status: "BELUM_TERVERIFIKASI", openingBalanceVerified: false, archiveSnapshotVerified: false },
      warning: "Tutup buku DIBLOKIR. Skema Denda/Pinjaman masih belum lengkap (" + missingTables.join(", ") + "). Angka yang ditampilkan hanya jurnal transaksi; belum membuktikan saldo awal, arsip, atau rekonsiliasi kas."
    });
  }
  const dpInvalidLinks = await db.prepare(`SELECT COUNT(*) AS jumlah
    FROM bookkeeping_dp_cash_links l
    LEFT JOIN bookkeeping_cash_transactions c ON c.id=l.cash_transaction_id
    WHERE (c.occurred_on>=? AND c.occurred_on<?)
      AND (c.status<>'aktif' OR
        (l.source_type='fine-pay' AND (c.transaction_type<>'pembayaran_denda' OR c.credit_rp<>0)) OR
        (l.source_type='loan-pay' AND (c.transaction_type<>'angsuran_pinjaman' OR c.credit_rp<>0)) OR
        (l.source_type='loan-create' AND (c.transaction_type<>'pinjaman_keluar' OR c.debit_rp<>0)))`).bind(from, to).first();
  const dpUnlinkedCash = await db.prepare(`SELECT COUNT(*) AS jumlah
    FROM bookkeeping_cash_transactions c
    LEFT JOIN bookkeeping_dp_cash_links l ON l.cash_transaction_id=c.id
    WHERE c.occurred_on>=? AND c.occurred_on<? AND c.status='aktif'
      AND c.transaction_type IN ('pembayaran_denda','angsuran_pinjaman','pinjaman_keluar')
      AND l.cash_transaction_id IS NULL`).bind(from, to).first();
  const dpPaymentProblems = await db.prepare(`SELECT COUNT(*) AS jumlah FROM (
    SELECT fp.id FROM bookkeeping_fine_payments fp
      LEFT JOIN bookkeeping_dp_cash_links l ON l.source_id=fp.id AND l.source_type='fine-pay'
      LEFT JOIN bookkeeping_cash_transactions c ON c.id=l.cash_transaction_id
      WHERE fp.status='aktif' AND fp.paid_on>=? AND fp.paid_on<?
        AND (l.cash_transaction_id IS NULL OR c.status<>'aktif' OR c.debit_rp<>fp.amount_rp OR c.credit_rp<>0)
    UNION ALL
    SELECT lr.id FROM bookkeeping_loan_repayments lr
      LEFT JOIN bookkeeping_dp_cash_links l ON l.source_id=lr.id AND l.source_type='loan-pay'
      LEFT JOIN bookkeeping_cash_transactions c ON c.id=l.cash_transaction_id
      WHERE lr.status='aktif' AND lr.repaid_on>=? AND lr.repaid_on<?
        AND (l.cash_transaction_id IS NULL OR c.status<>'aktif' OR c.debit_rp<>lr.amount_rp OR c.credit_rp<>0)
  )`).bind(from, to, from, to).first();
  const advanceAudit = await db.prepare(`SELECT
    COALESCE(SUM(CASE WHEN r.cash_transaction_id IS NULL OR TRIM(r.cash_transaction_id)='' THEN 1 ELSE 0 END),0) AS unlinked,
    COALESCE(SUM(CASE WHEN r.cash_transaction_id IS NOT NULL AND TRIM(r.cash_transaction_id)<>''
      AND (c.id IS NULL OR c.status<>'aktif' OR c.transaction_type<>'pelunasan_talangan'
      OR c.debit_rp<>0 OR c.credit_rp<>r.amount_rp OR c.occurred_on<>r.repaid_on)
      THEN 1 ELSE 0 END),0) AS mismatched,
    COALESCE(SUM(CASE WHEN r.cash_transaction_id IS NOT NULL AND TRIM(r.cash_transaction_id)<>''
      AND c.id IS NOT NULL AND c.status='aktif' AND c.transaction_type='pelunasan_talangan'
      AND c.debit_rp=0 AND c.credit_rp=r.amount_rp AND c.occurred_on=r.repaid_on
      THEN 1 ELSE 0 END),0) AS matched
    FROM bookkeeping_advance_repayments r
    LEFT JOIN bookkeeping_cash_transactions c ON c.id=r.cash_transaction_id
    WHERE r.status='aktif' AND r.repaid_on>=? AND r.repaid_on<?`).bind(from, to).first();
  const advanceOrphanCash = await db.prepare(`SELECT COUNT(*) AS jumlah
    FROM bookkeeping_cash_transactions c
    LEFT JOIN bookkeeping_advance_repayments r ON r.cash_transaction_id=c.id AND r.status='aktif'
    WHERE c.status='aktif' AND c.transaction_type='pelunasan_talangan'
      AND c.occurred_on>=? AND c.occurred_on<? AND r.id IS NULL`).bind(from, to).first();
  const archiveRows = await db.prepare(`SELECT fiscal_year,status,snapshot_json,source_closing_id
    FROM bookkeeping_year_archives WHERE fiscal_year IN (?,?) ORDER BY fiscal_year`).bind(year - 1, year).all();
  const archiveByYear = new Map((archiveRows.results || []).map((r) => [Number(r.fiscal_year), r]));
  function inspectArchive(fiscalYear) {
    const row = archiveByYear.get(fiscalYear);
    if (!row) return { year: fiscalYear, exists: false, validJson: false, status: null, snapshotKeys: [], hasSourceClosingId: false };
    let validJson = false, keys = [];
    try {
      const parsed = JSON.parse(row.snapshot_json);
      validJson = parsed !== null && typeof parsed === "object" && !Array.isArray(parsed);
      if (validJson) keys = Object.keys(parsed).slice(0, 30);
    } catch (_ignored) {
    }
    return {
      year: fiscalYear,
      exists: true,
      validJson,
      status: row.status,
      snapshotKeys: keys,
      hasSourceClosingId: !!row.source_closing_id
    };
  }
  __name(inspectArchive, "inspectArchive");
  const priorArchive = inspectArchive(year - 1), currentArchive = inspectArchive(year);
  const archiveStructuralIssues = [priorArchive, currentArchive].filter((a) => a.exists && !a.validJson).length;
  const archiveChecks = {
    previousYearMissing: !priorArchive.exists,
    currentYearMissing: !currentArchive.exists,
    previousYearInvalidJson: priorArchive.exists && !priorArchive.validJson,
    currentYearInvalidJson: currentArchive.exists && !currentArchive.validJson,
    previousYearMissingClosingRef: priorArchive.exists && priorArchive.status === "closed" && !priorArchive.hasSourceClosingId,
    currentYearMissingClosingRef: currentArchive.exists && currentArchive.status === "closed" && !currentArchive.hasSourceClosingId
  };
  const archiveIssueCount = Object.values(archiveChecks).filter(Boolean).length;
  const unlinkedAdvances = Number(advanceAudit?.unlinked || 0);
  const mismatchedAdvances = Number(advanceAudit?.mismatched || 0);
  const orphanAdvanceCash = Number(advanceOrphanCash?.jumlah || 0);
  const anomalies = Number(invalid?.jumlah || 0) + Number(orphan?.jumlah || 0) + Number(dpInvalidLinks?.jumlah || 0) + Number(dpUnlinkedCash?.jumlah || 0) + Number(dpPaymentProblems?.jumlah || 0) + mismatchedAdvances + orphanAdvanceCash;
  const requiresReview = anomalies > 0 || unlinkedAdvances > 0 || archiveIssueCount > 0;
  return json({
    ok: true,
    readOnly: true,
    year,
    locked: !!lock,
    lockStatus: lock?.status || null,
    journal: {
      jumlah: Number(totals?.jumlah || 0),
      debitRp: Number(totals?.debit || 0),
      kreditRp: Number(totals?.kredit || 0),
      saldoPeriodeRp: Number(totals?.debit || 0) - Number(totals?.kredit || 0)
    },
    sources: sources.results || [],
    checks: {
      invalidCashRows: Number(invalid?.jumlah || 0),
      invalidLinkedIuranRows: Number(orphan?.jumlah || 0),
      invalidDpCashLinks: Number(dpInvalidLinks?.jumlah || 0),
      unlinkedDpCashRows: Number(dpUnlinkedCash?.jumlah || 0),
      unmatchedDpPayments: Number(dpPaymentProblems?.jumlah || 0),
      unverifiedAdvanceRepayments: unlinkedAdvances,
      matchedAdvanceRepayments: Number(advanceAudit?.matched || 0),
      mismatchedAdvanceRepayments: mismatchedAdvances,
      orphanAdvanceCashRows: orphanAdvanceCash
    },
    balanceArchive: {
      status: "BELUM_TERVERIFIKASI",
      openingBalanceVerified: false,
      archiveSnapshotVerified: false,
      previousYear: priorArchive,
      currentYear: currentArchive,
      invalidSnapshotCount: archiveStructuralIssues,
      archiveChecks,
      archiveIssueCount
    },
    status: requiresReview ? "PERLU_REKONSILIASI" : "PEMERIKSAAN_TERBATAS_LOLOS",
    warning: "Belum menjadi izin tutup buku. Talangan tanpa tautan jurnal harus direkonsiliasi; audit lain masih terbatas pada catatan yang tersedia. Metadata arsip diperiksa, tetapi saldo awal dan angka snapshot tahunan BELUM diverifikasi."
  });
}
__name(yearEndPreflight, "yearEndPreflight");

// Read-only contact fallback for the existing superadmin directory. Never bind accounts or move balances.
function residentDirectoryFamilyContacts(rows,families){
 const key=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('id');
 const map=new Map(),counts=new Map();
 for(const r of rows){if(!r.payer_id||!r.household_id||!key(r.nama))continue;const k=JSON.stringify([r.household_id,key(r.nama)]);counts.set(k,(counts.get(k)||0)+1)}
 for(const r of families){
  try{const p=JSON.parse(r.profile_json);
   if(!p||p.inhabited===false||p.status==='Rumah kosong'||p.purpose==='Rumah kosong')continue;
   const people=[p.husband,p.wife,...(Array.isArray(p.children)?p.children:[]),...(Array.isArray(p.others)?p.others:[])].filter(v=>v&&key(v.name));
   map.set(r.household_id,people);
  }catch{}
 }
 return rows.map(r=>{
  if(!r.payer_id||!r.household_id||!(r.active===1||r.active===true)||String(r.nomor_hp||'').trim()||!key(r.nama))return r;
  if(counts.get(JSON.stringify([r.household_id,key(r.nama)]))!==1)return r;
  const matches=(map.get(r.household_id)||[]).filter(v=>key(v.name)===key(r.nama));
  if(matches.length!==1)return r;
  const phone=String(matches[0].phone||'').trim(),digits=phone.replace(/[^0-9]/g,'');
  if(!/^\+?[0-9][0-9 ().-]*$/.test(phone)||digits.length<8||digits.length>15)return r;
  return {...r,nomor_hp:phone};
 });
}

async function residentFamilyApi(request,env,who) {
 const denied=requireRole(who,["superadmin"]);if(denied)return denied;
 const db=env.DB;
 const reply=(data,status=200)=>json(data,status,{"cache-control":"no-store"});
 if(!await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='resident_family_profiles'").first())return safeError("Database profil keluarga belum siap.",503);
 if(request.method==="GET"){
  const result=await db.prepare("SELECT household_id,profile_json,revision,updated_at FROM resident_family_profiles").all();
  return reply({ok:true,version:1,property_usage:true,property_education:true,employment_fields:true,employment_extended:true,profiles:(result.results||[]).map(r=>({household_id:r.household_id,revision:r.revision,updated_at:r.updated_at,profile:JSON.parse(r.profile_json)}))});
 }
 if(request.method!=="POST")return safeError("Metode tidak didukung.",405);
 let data;try{data=await requestJson(request)}catch{return safeError("Data tidak valid.",400)}
 const validObject=v=>v&&typeof v==="object"&&!Array.isArray(v);
 const clean=(v,max)=>{if(v===undefined||v===null)return "";if(typeof v!=="string"||v.length>max)throw Error("Panjang atau jenis kolom tidak valid.");return v.trim()};
 const employmentStatuses=["PNS / ASN","Honorer / Non-ASN","TNI / Polri","Karyawan BUMN / BUMD","Karyawan swasta","Wiraswasta","Freelance","Pekerja harian","Relawan","Ibu rumah tangga","Pelajar / Mahasiswa","Pensiunan","Tidak bekerja","Pegawai (belum spesifik)","Lainnya","Tidak ingin menyebutkan"];
 const person=(v,child=false)=>{
  if(!validObject(v))throw Error("Data anggota keluarga tidak valid.");
  const name=clean(v.name,160),dob=clean(v.dob,10),gender=clean(v.gender,1);
  if(dob&&(!/^\d{4}-\d{2}-\d{2}$/.test(dob)||!Number.isFinite(Date.parse(dob))||new Date(dob).toISOString().slice(0,10)!==dob||dob<"1900-01-01"||dob>new Date().toISOString().slice(0,10)))throw Error("Tanggal lahir tidak valid.");
  if(gender&&!["L","P"].includes(gender))throw Error("Jenis kelamin tidak valid.");
  const jobStatus=clean(v.job_status,60);if(jobStatus&&!employmentStatuses.includes(jobStatus))throw Error('Status pekerjaan tidak valid.');
  const out={name,dob,gender,job:clean(v.job,120),job_status:jobStatus,phone:clean(v.phone,40),education:clean(v.education,120)};
  if(!name&&Object.values(out).some(Boolean))throw Error("Nama anggota keluarga wajib diisi.");
  if(child&&!name)throw Error("Nama anak/anggota wajib diisi.");
  return out;
 };
 let id,profile,rev;
 try{
  if(!validObject(data)||!validObject(data.profile))throw Error("Profil tidak valid.");
  id=clean(data.household_id,120);rev=data.revision;
  if(!id||!Number.isSafeInteger(rev)||rev<0)throw Error("Identitas atau versi profil tidak valid.");
  const p=data.profile,hasPurpose=Object.prototype.hasOwnProperty.call(p,"purpose");
  const status=clean(p.status,30);
  const purpose=hasPurpose?clean(p.purpose,40):status==="Rumah kosong"?"Rumah kosong":"Tempat tinggal";
  if(!["Tempat tinggal","Fasilitas pendidikan","Fasilitas lingkungan","Tempat usaha","Rumah kosong","Lainnya"].includes(purpose))throw Error("Pilih peruntukan rumah.");
  if(hasPurpose&&typeof p.inhabited!=="boolean")throw Error("Tentukan apakah rumah dihuni.");
  const inhabited=hasPurpose?p.inhabited:status!=="Rumah kosong";
  if((purpose==="Tempat tinggal"&&!inhabited)||(purpose==="Rumah kosong"&&inhabited))throw Error("Peruntukan dan hunian tidak sesuai.");
  if(inhabited?!["Pemilik rumah","Penyewa / Kontrak","Penghuni lainnya"].includes(status):status!==(purpose==="Rumah kosong"?"Rumah kosong":""))throw Error("Pilih status hunian yang sesuai.");
  const purposeName=clean(p.purpose_name,160),responsibleName=clean(p.responsible_name,160),responsiblePhone=clean(p.responsible_phone,40);
  const special=purpose!=="Tempat tinggal"&&purpose!=="Rumah kosong";
  if(special&&!purposeName)throw Error("Isi nama fasilitas atau peruntukan.");
  const hasEmployment=p.employment_version===1;
  if(!hasEmployment&&rev>0){const prior=await db.prepare('SELECT profile_json FROM resident_family_profiles WHERE household_id=?').bind(id).first();if(prior&&JSON.parse(prior.profile_json).employment_version===1)return safeError('Muat ulang halaman agar status pekerjaan tidak tertimpa.',409);}
  if(!hasPurpose&&rev>0){
   const prior=await db.prepare("SELECT profile_json FROM resident_family_profiles WHERE household_id=?").bind(id).first();
   if(prior&&Object.prototype.hasOwnProperty.call(JSON.parse(prior.profile_json),"purpose"))return safeError("Muat ulang halaman agar data peruntukan rumah tidak tertimpa.",409);
  }
  if(!Array.isArray(p.children)||p.children.length>40||!Array.isArray(p.others)||p.others.length>40)throw Error("Daftar anggota tidak valid (maksimal 40 per kelompok).");
  profile={status,...(hasEmployment?{employment_version:1}:{}),...(hasPurpose?{purpose,inhabited,purpose_name:special?purposeName:"",responsible_name:special?responsibleName:"",responsible_phone:special?responsiblePhone:""}:{}),husband:person(p.husband),wife:person(p.wife),children:p.children.map(v=>person(v,true)),others:p.others.map(v=>({...person(v,true),relation:clean(v.relation,80)})),owner_name:clean(p.owner_name,160),owner_phone:clean(p.owner_phone,40),emergency:clean(p.emergency,160),note:clean(p.note,1000)};
  const hasPeople=profile.husband.name||profile.wife.name||profile.children.length||profile.others.length;
  if(!inhabited&&hasPeople)throw Error("Rumah tidak dihuni tidak boleh memiliki anggota penghuni.");
  if(inhabited&&!hasPeople)throw Error("Isi minimal satu nama penghuni.");
 }catch(e){return safeError(e.message,400)}
 if(!await db.prepare("SELECT id FROM households WHERE id=?").bind(id).first())return safeError("Rumah tidak ditemukan.",404);
 const payload=JSON.stringify(profile);
 const update=rev===0?await db.prepare("INSERT INTO resident_family_profiles(household_id,profile_json,revision) VALUES(?,?,1) ON CONFLICT(household_id) DO NOTHING").bind(id,payload).run():await db.prepare("UPDATE resident_family_profiles SET profile_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE household_id=? AND revision=?").bind(payload,id,rev).run();
 if(!Number(update.meta?.changes))return safeError("Profil telah berubah. Tutup dan buka ulang sebelum menyimpan.",409);
 return reply({ok:true,revision:rev+1});
}

async function residentsApi(request, env, who) {
  const denied = requireRole(who, ["superadmin"]);
  if (denied) return denied;
  const db = env.DB, method = request.method;
  if (method === "GET") {
    const result = await db.prepare(`SELECT h.id AS household_id,h.house_code AS rumah,h.description AS deskripsi_rumah,
      d.status_rumah,d.tipe_unit,d.nama_pemilik,d.kontak_pemilik,d.keterangan AS keterangan_rumah,
      p.id AS payer_id,p.display_name AS nama,p.payer_type,p.active,
      rp.source_warga_id,rp.status_tinggal,rp.status_aktif,rp.nomor_hp,rp.keterangan AS keterangan_warga,
      rp.qty_iuran_bulanan,rp.qty_kebersihan,rp.qty_kas_lorong,rp.qty_arisan,
      m.id AS member_id,m.status AS status_anggota
      FROM households h LEFT JOIN household_details d ON d.household_id=h.id
      LEFT JOIN bookkeeping_payers p ON p.household_id=h.id AND p.payer_type='warga'
      LEFT JOIN resident_directory_profiles rp ON rp.payer_id=p.id
      LEFT JOIN members m ON m.id=p.member_id
      ORDER BY h.house_code COLLATE NOCASE,p.display_name COLLATE NOCASE`).all();
    const rows=result.results||[];
    const hasFamily=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='resident_family_profiles'").first();
    if(!hasFamily)return json({ok:true,rows},200,{"cache-control":"no-store"});
    const family=await db.prepare("SELECT household_id,profile_json FROM resident_family_profiles").all();
    return json({ok:true,rows:residentDirectoryFamilyContacts(rows,family.results||[])},200,{"cache-control":"no-store"});
  }
  if (method !== "POST") return safeError("Metode tidak didukung.", 405);
  let data;
  try {
    data = await requestJson(request);
  } catch {
    return safeError("JSON tidak valid atau terlalu besar.", 400);
  }
  const action = String(data.action || "");
  const str = /* @__PURE__ */ __name((name, max = 150) => {
    if (data[name] === undefined || data[name] === null || data[name] === "") return null;
    if (typeof data[name] !== "string" || data[name].length > max) throw Error("Kolom " + name + " tidak valid.");
    return data[name].trim() || null;
  }, "str");
  try {
    if (action === "edit_house") {
      const id = str("household_id", 120);
      if (!id) return safeError("ID rumah wajib.", 400);
      const code = str("rumah", 25);
      if (!code) return safeError("Nomor rumah wajib.", 400);
      const exists = await db.prepare("SELECT id,description FROM households WHERE id=?").bind(id).first();
      if (!exists) return safeError("Rumah tidak ditemukan.", 404);
      const description=data.deskripsi_rumah===undefined?exists.description:str("deskripsi_rumah",500);
      await db.batch([
        db.prepare("UPDATE households SET house_code=?,description=? WHERE id=?").bind(code, description, id),
        db.prepare(`INSERT INTO household_details(household_id,status_rumah,tipe_unit,nama_pemilik,kontak_pemilik,keterangan)
          VALUES(?,?,?,?,?,?) ON CONFLICT(household_id) DO UPDATE SET status_rumah=excluded.status_rumah,tipe_unit=excluded.tipe_unit,nama_pemilik=excluded.nama_pemilik,kontak_pemilik=excluded.kontak_pemilik,keterangan=excluded.keterangan`).bind(id, str("status_rumah", 40), str("tipe_unit", 80), str("nama_pemilik"), str("kontak_pemilik", 80), str("keterangan_rumah", 500))
      ]);
      return json({ ok: true, id });
    }
    if (action === "edit_resident") {
      const id = str("payer_id", 120);
      if (!id) return safeError("ID warga wajib.", 400);
      const name = str("nama", 160);
      if (!name) return safeError("Nama wajib.", 400);
      const old = await db.prepare("SELECT id,display_name FROM bookkeeping_payers WHERE id=? AND payer_type='warga'").bind(id).first();
      if (!old) return safeError("Warga tidak ditemukan.", 404);
      if(name!==old.display_name){
        const financial=await db.prepare(`SELECT
          EXISTS(SELECT 1 FROM bookkeeping_payments WHERE payer_id=? LIMIT 1) AS payments,
          EXISTS(SELECT 1 FROM bookkeeping_cash_transactions WHERE payer_id=? LIMIT 1) AS cash,
          EXISTS(SELECT 1 FROM bookkeeping_fines WHERE payer_id=? LIMIT 1) AS fines,
          EXISTS(SELECT 1 FROM bookkeeping_loans WHERE payer_id=? LIMIT 1) AS loans,
          EXISTS(SELECT 1 FROM bookkeeping_advances WHERE payer_id=? LIMIT 1) AS advances`).bind(id,id,id,id,id).first();
        if(financial&&Object.values(financial).some(Boolean))
          return safeError("Nama pembayar sudah tercatat dalam transaksi. Jangan mengganti penghuni lama; tambahkan warga baru pada nomor rumah yang sama.",409);
      }
      const cols = ["status_tinggal", "status_aktif", "nomor_hp", "keterangan_warga"];
      const vals = cols.map((x) => str(x, x === "keterangan_warga" ? 500 : 80));
      const active = data.active === false ? 0 : 1;
      const payer = await db.prepare("SELECT member_id FROM bookkeeping_payers WHERE id=?").bind(id).first();
      const updates = [
        db.prepare("UPDATE bookkeeping_payers SET display_name=?,active=? WHERE id=?").bind(name, active, id),
        db.prepare(`INSERT INTO resident_directory_profiles(payer_id,status_tinggal,status_aktif,nomor_hp,keterangan)
          VALUES(?,?,?,?,?) ON CONFLICT(payer_id) DO UPDATE SET status_tinggal=excluded.status_tinggal,status_aktif=excluded.status_aktif,nomor_hp=excluded.nomor_hp,keterangan=excluded.keterangan`).bind(id, ...vals)
      ];
      if (payer?.member_id) {
        updates.push(db.prepare("UPDATE members SET display_name=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(name, active ? "aktif" : "nonaktif", payer.member_id));
      }
      await db.batch(updates);
      return json({ ok: true, id, linkedMemberId: payer?.member_id || null });
    }
    if (action === "add_house") {
      const house = str("rumah", 25);
      if (!house || !/^[A-Za-z0-9][A-Za-z0-9/ -]{1,24}$/.test(house)) return safeError("Nomor rumah tidak valid.", 400);
      const id = "house:" + crypto.randomUUID();
      await db.batch([
        db.prepare("INSERT INTO households(id,house_code,description) VALUES(?,?,?)").bind(id, house, str("deskripsi_rumah", 500)),
        db.prepare("INSERT INTO household_details(household_id,status_rumah,tipe_unit,nama_pemilik,kontak_pemilik,keterangan) VALUES(?,?,?,?,?,?)").bind(id, str("status_rumah", 40), str("tipe_unit", 80), str("nama_pemilik"), str("kontak_pemilik", 80), str("keterangan_rumah", 500))
      ]);
      return json({ ok: true, id }, 201);
    }
    if (action === "add_resident") {
      const house = str("household_id", 120), name = str("nama", 160);
      if (!house || !name) return safeError("Rumah dan nama wajib.", 400);
      if (!await db.prepare("SELECT id FROM households WHERE id=?").bind(house).first()) return safeError("Rumah tidak ditemukan.", 404);
      const id = "payer:" + crypto.randomUUID(), memberId = "member:api:" + crypto.randomUUID();
      const occupancyId = "occupancy:api:" + crypto.randomUUID();
      await db.batch([
        // Tambah identitas anggota lebih dulu, kemudian pembayar iuran terkait.
        // Tidak membuat akun/password otomatis: akun baru disiapkan oleh Admin/Superadmin.
        db.prepare("INSERT INTO members(id,household_id,display_name,status,joined_at) VALUES(?,?,?,'aktif',date('now'))").bind(memberId, house, name),
        db.prepare("INSERT INTO bookkeeping_payers(id,household_id,member_id,display_name,payer_type,active) VALUES(?,?,?,?,'warga',1)").bind(id, house, memberId, name),
        db.prepare("INSERT INTO resident_directory_profiles(payer_id,status_tinggal,status_aktif,nomor_hp,keterangan) VALUES(?,?,?,?,?)").bind(id, str("status_tinggal", 80), str("status_aktif", 80), str("nomor_hp", 80), str("keterangan_warga", 500)),
        db.prepare("INSERT INTO household_occupancy_history(id,household_id,member_id,started_on,status) VALUES(?,?,?,date('now'),'aktif')").bind(occupancyId, house, memberId)
      ]);
      return json({ ok: true, id, memberId, accountCreated: false }, 201);
    }
    return safeError("Aksi tidak dikenal.", 400);
  } catch (e) {
    if (/UNIQUE constraint failed/i.test(String(e.message))) return safeError("Nomor rumah atau data tersebut sudah digunakan.", 409);
    throw e;
  }
}
__name(residentsApi, "residentsApi");


// Modul Donatur Eksternal — ledger referensi (tidak menulis saldo atau treasury_entries).
async function donorReady(db) {
  return !!await one(db,"SELECT 1 AS present FROM sqlite_master WHERE type='table' AND name='donor_accounts'");
}
__name(donorReady,"donorReady");
async function donorDashboardApi(env,who) {
  const denied=requireRole(who,["donatur"]);if(denied)return denied;
  const db=env.DB;
  if(!await donorReady(db))return safeError("Modul Donatur belum diaktifkan pada database.",503);
  const donor=await one(db,
    "SELECT id,donor_name AS name FROM donor_accounts WHERE id=? AND status='aktif' LIMIT 1",
    [who.id]);
  if(!donor)return safeError("Profil akun donatur tidak ditemukan.",403);
  const [programs,history,updates]=await Promise.all([
    list(db,"SELECT p.id AS programId,c.title AS title,c.description AS description, p.fund_id AS fundId,COALESCE(SUM(CASE WHEN l.kind='incoming' THEN l.amount_rp ELSE 0 END),0) AS receivedRp,COALESCE(SUM(CASE WHEN l.kind='outgoing' THEN l.amount_rp ELSE 0 END),0) AS spentRp FROM donor_finance_links l JOIN donor_programs p ON p.id=l.program_id JOIN portal_project_cards c ON c.id=p.project_id WHERE l.donor_account_id=? GROUP BY p.id,c.title,c.description,p.fund_id ORDER BY c.title LIMIT 100",[donor.id]),
    list(db,"SELECT l.id,l.program_id AS programId,l.kind,l.amount_rp AS amountRp,l.note,l.proof_url AS proofUrl,e.occurred_on AS occurredOn,e.note AS treasuryNote,c.title AS programTitle FROM donor_finance_links l JOIN treasury_events e ON e.id=l.treasury_event_id JOIN donor_programs p ON p.id=l.program_id JOIN portal_project_cards c ON c.id=p.project_id WHERE l.donor_account_id=? ORDER BY e.occurred_on DESC,l.created_at DESC LIMIT 501",[donor.id]),
    list(db,"SELECT u.id,u.program_id AS programId,u.title,u.summary,u.occurred_on AS occurredOn,u.progress_percent AS progressPercent,u.photo_url AS photoUrl FROM donor_program_updates u WHERE u.status='terbit' AND EXISTS(SELECT 1 FROM donor_finance_links l WHERE l.donor_account_id=? AND l.program_id=u.program_id AND l.kind='incoming') ORDER BY u.occurred_on DESC,u.created_at DESC LIMIT 100",[donor.id])
  ]);
  const receivedRp=programs.reduce((sum,p)=>sum+Number(p.receivedRp||0),0);
  const spentRp=programs.reduce((sum,p)=>sum+Number(p.spentRp||0),0);
  return json({ok:true,donor,summary:{receivedRp,spentRp,remainingRp:receivedRp-spentRp,programCount:programs.length},
    programs,transactions:history.slice(0,500),historyPartial:history.length>500,updates,source:"cloudflare-d1"});
}
__name(donorDashboardApi,"donorDashboardApi");
async function donorAdminApi(request,env,who) {
  const denied=superadmin(who);if(denied)return denied;
  const db=env.DB;
  if(!await donorReady(db))return safeError("Terapkan migrasi donatur pada D1 terlebih dahulu.",503);
  if(request.method==="GET"){
    const [accounts,programs,projects,links,updates,events,catalog]=await Promise.all([
      list(db,"SELECT id AS accountId,donor_name AS name,contact_name AS contactName,contact_email AS contactEmail,username,'donatur' AS role,status FROM donor_accounts ORDER BY donor_name LIMIT 200"),
      list(db,"SELECT p.id,p.project_id AS projectId,p.fund_id AS fundId,p.status,c.title FROM donor_programs p JOIN portal_project_cards c ON c.id=p.project_id ORDER BY c.title LIMIT 200"),
      list(db,"SELECT id,title,project_kind AS kind,active FROM portal_project_cards WHERE active=1 ORDER BY title LIMIT 200"),
      list(db,"SELECT l.id,l.donor_account_id AS donorAccountId,l.program_id AS programId,l.treasury_event_id AS treasuryEventId,l.kind,l.amount_rp AS amountRp,l.proof_url AS proofUrl,l.note,e.occurred_on AS occurredOn FROM donor_finance_links l JOIN treasury_events e ON e.id=l.treasury_event_id ORDER BY e.occurred_on DESC LIMIT 500"),
      list(db,"SELECT id,program_id AS programId,title,summary,occurred_on AS occurredOn,progress_percent AS progressPercent,photo_url AS photoUrl,status FROM donor_program_updates ORDER BY occurred_on DESC LIMIT 150"),
      list(db,"SELECT e.id,e.kind,e.occurred_on AS occurredOn,e.note,t.fund_id AS fundId, SUM(CASE WHEN e.kind='incoming' AND t.amount_rp>0 THEN t.amount_rp WHEN e.kind='outgoing' AND t.amount_rp<0 THEN -t.amount_rp ELSE 0 END) AS amountRp FROM treasury_events e JOIN treasury_entries t ON t.event_id=e.id WHERE e.kind IN ('incoming','outgoing') GROUP BY e.id,e.kind,e.occurred_on,e.note,t.fund_id HAVING amountRp>0 ORDER BY e.occurred_on DESC LIMIT 300"),
      treasuryCatalog(db)
    ]);
    return json({ok:true,accounts,programs,projects,links,updates,events,catalog,source:"cloudflare-d1"});
  }
  if(request.method!=="POST")return safeError("Metode tidak tersedia.",405);
  const origin=request.headers.get("origin");
  if(!origin||!allowedOrigin(request,env))return safeError("Asal permintaan tidak diizinkan.",403);
  let p;try{p=await body(request)}catch{return safeError("Format isian tidak valid.",400)}
  const action=String(p.action||"");
  const audit=(actionName,target,payload)=>db.prepare("INSERT INTO donor_audit(id,actor_account_id,action,target_id,summary_json) VALUES(?,?,?,?,?)")
    .bind("donor:audit:"+crypto.randomUUID(),who.id,actionName,target,JSON.stringify(payload));
  if(action==="create-account"){
    const name=String(p.name||"").trim().replace(/\s+/g," ");
    const contactName=String(p.contactName||"").trim();
    const contactEmail=String(p.contactEmail||"").trim().toLowerCase();
    const username=String(p.username||"").trim().toLowerCase();
    const password=String(p.password||"");
    if(name.length<3||name.length>120||contactName.length>100||contactEmail.length>150||
      (contactEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))||
      /[<>\x00-\x1f]/.test(name+contactName+contactEmail)||
      !/^[a-z0-9._-]{4,60}$/.test(username)||password.length<8||password.length>128)
      return safeError("Isi nama donatur, username minimal 4 karakter dan password minimal 8 karakter.",400);
    // Username tidak boleh sama dengan akun warga / pengurus yang sudah ada.
    const collision=await one(db,"SELECT id FROM accounts WHERE lower(username)=? LIMIT 1",[username]);
    if(collision)return safeError("Username sudah digunakan akun lain.",409);
    const hash=await passwordHash(password),accountId="donor:account:"+crypto.randomUUID();
    try{await db.batch([
      db.prepare("INSERT INTO donor_accounts(id,username,donor_name,contact_name,contact_email,password_hash) VALUES(?,?,?,?,?,?)").bind(accountId,username,name,contactName,contactEmail,hash),
      audit("create-account",accountId,{name,username,contactName,contactEmail})
    ])}catch{return safeError("Akun donatur tidak dapat dibuat. Periksa username dan struktur tabel donatur D1.",409)}
    return json({ok:true,accountId,username},201);
  }
  if(action==="create-program"){
    const projectId=String(p.projectId||""),fundId=String(p.fundId||"");
    if(!projectId||projectId.length>150||!fundId||fundId.length>160)return safeError("Pilih projek dan pos dana.",400);
    const project=await one(db,"SELECT id,title FROM portal_project_cards WHERE id=? AND active=1",[projectId]);
    const catalog=await treasuryCatalog(db);
    if(!project||!catalog.funds.some(x=>x.id===fundId&&x.active!==false))
      return safeError("Projek atau pos dana belum tersedia.",404);
    const id="donor:program:"+crypto.randomUUID();
    try{await db.batch([
      db.prepare("INSERT INTO donor_programs(id,project_id,fund_id,created_by) VALUES(?,?,?,?)").bind(id,projectId,fundId,who.id),
      audit("create-program",id,{projectId,fundId})
    ])}catch{return safeError("Projek sudah dihubungkan atau tidak dapat disimpan.",409)}
    return json({ok:true,id},201);
  }
  if(action==="link-transaction"){
    if(env.FINANCE_WRITE_ENABLED!=="true")return safeError("Pencatatan keuangan belum diaktifkan.",503);
    const donorAccountId=String(p.donorAccountId||""),programId=String(p.programId||"");
    const treasuryEventId=String(p.treasuryEventId||""),kind=String(p.kind||"");
    const amountRp=Number(p.amountRp),proofUrl=String(p.proofUrl||"").trim(),note=String(p.note||"").trim();
    if(!donorAccountId||!programId||!treasuryEventId||!["incoming","outgoing"].includes(kind)||
       !Number.isSafeInteger(amountRp)||amountRp<=0||amountRp>100000000000||
       proofUrl.length>1200||(proofUrl&&!urlSafe(proofUrl))||note.length>350||
       /[\x00-\x1f<>]/.test(note))return safeError("Data referensi transaksi tidak valid.",400);
    const donor=await one(db,"SELECT id FROM donor_accounts WHERE id=? AND status='aktif'",[donorAccountId]);
    const pr=await one(db,"SELECT id FROM donor_programs WHERE id=? AND status='aktif'",[programId]);
    if(!donor||!pr)return safeError("Donatur atau program tidak aktif.",404);
    const id="donor:link:"+crypto.randomUUID();
    try{await db.batch([
      db.prepare("INSERT INTO donor_finance_links(id,donor_account_id,program_id,treasury_event_id,kind,amount_rp,proof_url,note,linked_by) VALUES(?,?,?,?,?,?,?,?,?)")
        .bind(id,donorAccountId,programId,treasuryEventId,kind,amountRp,proofUrl,note,who.id),
      audit("link-transaction",id,{donorAccountId,programId,treasuryEventId,kind,amountRp})
    ])}catch{return safeError("Transaksi tidak cocok, sudah ditautkan, melebihi dana yang disahkan, atau sisa donasi tidak cukup.",409)}
    return json({ok:true,id},201);
  }
  if(action==="publish-update"){
    const programId=String(p.programId||""),occurredOn=String(p.occurredOn||"");
    const title=String(p.title||"").trim(),summary=String(p.summary||"").trim();
    const photoUrl=String(p.photoUrl||"").trim();
    const pct=p.progressPercent===""||p.progressPercent==null?null:Number(p.progressPercent);
    if(!programId||!validDate(occurredOn)||title.length<3||title.length>160||summary.length>2500||
      photoUrl.length>1200||(photoUrl&&!urlSafe(photoUrl))||
      (pct!==null&&(!Number.isInteger(pct)||pct<0||pct>100))||
      /[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(title+summary))
      return safeError("Isi perkembangan program belum valid.",400);
    const exists=await one(db,"SELECT id FROM donor_programs WHERE id=? AND status='aktif'",[programId]);
    if(!exists)return safeError("Program tidak aktif.",404);
    const id="donor:update:"+crypto.randomUUID();
    try{await db.batch([
      db.prepare("INSERT INTO donor_program_updates(id,program_id,occurred_on,title,summary,progress_percent,photo_url,created_by) VALUES(?,?,?,?,?,?,?,?)")
        .bind(id,programId,occurredOn,title,summary,pct,photoUrl,who.id),
      audit("publish-update",id,{programId,occurredOn,title,progressPercent:pct})
    ])}catch{return safeError("Perkembangan belum dapat disimpan.",409)}
    return json({ok:true,id},201);
  }
  return safeError("Tindakan Donatur tidak dikenal.",400);
}
__name(donorAdminApi,"donorAdminApi");


// Website Studio: presentation-only storage. Never edit operational records here.
const F4_CMS_SITE='site';
const F4_CMS_NAV=['beranda','keuangan','kalender','projek','komentar','dokumentasi','inventaris'];
let f4CmsReady;
async function f4CmsSchema(db){
 if(!f4CmsReady)f4CmsReady=db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS f4_cms_entries(id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('page','site')),draft_json TEXT NOT NULL,published_json TEXT,revision INTEGER NOT NULL,change_token TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"),
  db.prepare("CREATE TABLE IF NOT EXISTS f4_cms_versions(entry_id TEXT NOT NULL,revision INTEGER NOT NULL,draft_json TEXT NOT NULL,published_json TEXT,action TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(entry_id,revision))")
 ]).catch(e=>{f4CmsReady=null;throw e});
 return f4CmsReady;
}
function f4CmsDefaultSite(){return {title:'Flamboyan 4 | Portal Warga',description:'Portal Warga Flamboyan 4: informasi lingkungan, agenda, kegiatan, dokumentasi, kas lorong, dan Bank Sampah.',nav:F4_CMS_NAV.map(key=>({key,label:'',visible:true}))}}
function f4CmsText(value,max,required=false){
 if(typeof value!=='string')throw Error('Isian teks tidak valid.');
 const text=value.trim();
 if(text.length>max||required&&!text||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))throw Error('Panjang atau isi teks tidak valid.');
 return text;
}
function f4CmsUrl(value,externalOnly=false){
 const t=f4CmsText(value,1200,true);
 if(!externalOnly&&/^\/(?!\/)[a-zA-Z0-9_/?=&%#.-]*$/.test(t))return t;
 let url;try{url=new URL(t)}catch{throw Error('Tautan harus HTTPS atau path website.')}
 if(url.protocol!=='https:'||url.username||url.password)throw Error('Tautan harus HTTPS.');
 return url.href;
}
const F4_STUDIO_FIELDS={primary:['color'],tint:['color'],line:['color'],contentWidth:[760,1440],gutter:[8,40],controlRadius:[4,24],controlHeight:[36,56],inputFont:[13,18],panelRadius:[4,28],sideIcon:[16,26],sideRow:[36,56],gridGap:[8,32]};
function f4CmsDesign(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Desain tidak valid.');
 const output={};
 for(const [scope,tokens] of Object.entries(value)){
  if(!['global','portal','bank','book','superadmin'].includes(scope)||!tokens||typeof tokens!=='object'||Array.isArray(tokens))throw Error('Lingkup desain tidak valid.');
  const clean={};
  for(const [key,val] of Object.entries(tokens)){
   if(!Object.hasOwn(F4_STUDIO_FIELDS,key))throw Error('Token desain tidak didukung.');
   const bounds=F4_STUDIO_FIELDS[key];
   if(bounds[0]==='color'){if(typeof val!=='string'||!/^#[0-9a-f]{6}$/i.test(val))throw Error('Warna desain harus HEX.');clean[key]=val.toUpperCase()}
   else{if(!Number.isInteger(val)||val<bounds[0]||val>bounds[1])throw Error('Ukuran desain di luar batas.');clean[key]=val}
  }
  if(Object.keys(clean).length)output[scope]=clean;
 }
 return output;
}
const F4_STUDIO_MENUS={"bankPublic":[["dashboard","setoran","kegiatan","informasi"]],"bankMember":[["home","saving","withdrawal","statement","memberreport"],["memberinfo","memberdocs"]],"bankAdmin":[["home","rekonsiliasi","bank-admin-history","bank-admin-cash","bank-payout-admin"],["master","admin","tabungan","laporan","bank-admin-docs","deposit","sale"]],"book":[["home","monitor","inputdata","bookcash","laporan"],["riwayat","dataacuan"]],"superadmin":[["overview","website","treasury","accounts","content","bank","masters","audit"]],"navbar":[["portal","bank","book","superadmin","donor"]],"dockPublic":[["home","bank"]],"dockWarga":[["home","bank","finance","agenda","profile"]],"dockAdmin":[["home","bank","deposit","sale","report"]],"dockSuperadmin":[["home","bank","input","book","superadmin"]]};
const F4_STUDIO_HOME=["banner","cash","agenda","arisan","projects","stories","chat"];

const F4_STUDIO_ICONS=["home","bank","book","cash","cash-out","calendar","clock","image","inventory","project","message","meeting","pay","user","superadmin","donor"];
function f4CmsIcon(value){
 if(value===undefined||value==='')return '';
 if(typeof value!=='string'||!F4_STUDIO_ICONS.includes(value))throw Error('Ikon tidak tersedia.');
 return value;
}
const F4_STUDIO_EXTRA_COMPONENTS=["cash-private","cash-private-summary","cash-private-activity","bank-public-banner","bank-public-schedule","bank-public-metrics","bank-public-waste","bank-public-guide","bank-public-trend","bank-public-types","bank-member-card","bank-member-balance","bank-admin-balance","bank-admin-chart","bank-admin-schedule","bank-admin-operations","bank-admin-shortcuts","bank-saving-balance","bank-saving-chart","bank-saving-history","bank-deposit-form","bank-sale-form","bank-report-overview","bank-report-controls","bank-report-results","book-balance","book-actions","book-payments","book-recent","book-attention","book-monitor-panel","book-input-panel","book-cash-panel","book-report-panel","book-history-panel","sa-overview-metrics","sa-overview-menu","sa-accounts-panel","sa-accounts-filters"];
function f4CmsComponents(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Komponen tidak valid.');
 const out={};
 for(const [key,config] of Object.entries(value)){
  if(!F4_STUDIO_HOME.includes(key)&&!F4_STUDIO_EXTRA_COMPONENTS.includes(key)||!config||typeof config!=='object'||Array.isArray(config))throw Error('Komponen tidak tersedia.');
  const result={};
  for(const [name,v] of Object.entries(config)){
   if(name==='background'){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Warna tidak valid.');result[name]=v.toUpperCase()}
   else if(name==='padding'||name==='radius'){if(!Number.isInteger(v)||v<0||v>32)throw Error('Ukuran komponen di luar batas.');result[name]=v}
   else if((name==='columns'||name==='gap')&&['sa-overview-metrics','book-actions','bank-admin-operations','stories'].includes(key)){if(!Number.isInteger(v)||v<(name==='columns'?1:0)||v>(name==='columns'?(key==='bank-admin-operations'?2:3):32))throw Error('Ukuran grid di luar batas.');result[name]=v}
   else if(name==='gap'&&['agenda','projects','sa-overview-menu'].includes(key)){if(!Number.isInteger(v)||v<0||v>32)throw Error('Jarak konten di luar batas.');result[name]=v}
   else if(name==='titleFont'&&['agenda','projects','book-payments','book-recent','book-attention','sa-overview-menu'].includes(key)){if(!Number.isInteger(v)||v<14||v>24)throw Error('Ukuran judul di luar batas.');result[name]=v}
   else if(name==='workColumns'&&key==='sa-overview-menu'){if(!Number.isInteger(v)||v<1||v>3)throw Error('Jumlah kolom di luar batas.');result[name]=v}
   else if(name==='projectColumns'&&key==='projects'){if(!Number.isInteger(v)||v<1||v>3)throw Error('Jumlah card di luar batas.');result[name]=v}
   else if(name==='metricFont'&&['bank-member-balance','bank-saving-balance'].includes(key)){if(!Number.isInteger(v)||v<24||v>44)throw Error('Ukuran angka di luar batas.');result[name]=v}
   else if(name==='metricFont'&&key==='book-payments'){if(!Number.isInteger(v)||v<16||v>32)throw Error('Ukuran angka di luar batas.');result[name]=v}
   else if(name==='metricFont'&&['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(key)){if(!Number.isInteger(v)||v<(['sa-overview-metrics','arisan'].includes(key)?16:24)||v>(key==='arisan'?32:key==='sa-overview-metrics'?36:44))throw Error('Ukuran angka di luar batas.');result[name]=v}
   else if(name==='metricAlign'&&['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(key)){if(!['left','center','right'].includes(v))throw Error('Perataan angka tidak valid.');result[name]=v}
   else if(name==='hidden'&&['banner','stories'].includes(key)){if(typeof v!=='boolean')throw Error('Visibilitas tidak valid.');if(v)result.hidden=true}
   else if(name==='responsive'){
    if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Desain perangkat tidak valid.');
    const responsive={};
    for(const [device,styles] of Object.entries(v)){
     if(!['phone','tablet','desktop'].includes(device)||!styles||typeof styles!=='object'||Array.isArray(styles))throw Error('Perangkat tidak valid.');
     if(Object.keys(styles).some(k=>!['background','padding','radius',...(['agenda','projects','sa-overview-menu'].includes(key)?['gap']:[]),...(key==='sa-overview-menu'&&device!=='phone'?['workColumns']:[]),...(['agenda','projects','book-payments','book-recent','book-attention','sa-overview-menu'].includes(key)?['titleFont']:[]),...(['book-payments','bank-member-balance','bank-saving-balance'].includes(key)?['metricFont']:[]),...(key==='projects'&&device!=='phone'?['projectColumns']:[]),...(['sa-overview-metrics','book-actions','bank-admin-operations','stories'].includes(key)?['columns','gap']:[]),...(['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(key)?['metricFont','metricAlign']:[])].includes(k)))throw Error('Properti perangkat tidak tersedia.');
     const normalized=f4CmsComponents({[key]:styles})[key];
     if(normalized)responsive[device]=normalized;
    }
    if(Object.keys(responsive).length)result.responsive=responsive;
   }
   else throw Error('Properti komponen tidak tersedia.');
  }
  if(Object.keys(result).length)out[key]=result;
 }
 return out;
}
function f4CmsReport(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Pengaturan PDF tidak valid.');
 const out={};
 for(const [key,v] of Object.entries(value)){
  if(key==='margin'){if(!Number.isInteger(v)||v<24||v>32)throw Error('Margin laporan harus 24–32 mm.');out[key]=v}
  else if(key==='accent'){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Warna kop tidak valid.');out[key]=v.toUpperCase()}
  else if(key==='brand'||key==='address'||key==='approval'){const max={brand:48,address:70,approval:32}[key];const val=f4CmsText(v,max);if(val){if(/[\r\n]/.test(val))throw Error('Isian kop harus satu baris.');out[key]=val}}
  else throw Error('Pengaturan PDF tidak didukung.');
 }
 return out;
}
function f4CmsMenus(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Navigasi tidak valid.');
 const output={};
 for(const [scope,rows] of Object.entries(value)){
  if(!Object.hasOwn(F4_STUDIO_MENUS,scope)||!Array.isArray(rows))throw Error('Kelompok navigasi tidak valid.');
  const groups=F4_STUDIO_MENUS[scope],keys=groups.flat();
  if(rows.length!==keys.length||new Set(rows.map(x=>x?.key)).size!==keys.length)throw Error('Daftar navigasi harus lengkap.');
  let offset=0;
  for(const group of groups){
   const part=rows.slice(offset,offset+group.length);
   if(part.some(x=>!group.includes(x?.key)))throw Error('Menu tidak boleh pindah kelompok.');
   if(scope.startsWith('dock')&&part.some((x,i)=>x.key!==group[i]))throw Error('Posisi menu bawah tetap.');
   offset+=group.length;
  }
  output[scope]=rows.map(x=>({key:x.key,label:f4CmsText(x.label||'',40),...(x.icon?{icon:f4CmsIcon(x.icon)}:{})}));
 }
 return output;
}
function f4CmsHomeOrder(value){
 if(value===undefined||value===null)return null;
 if(!Array.isArray(value)||value.length!==F4_STUDIO_HOME.length||new Set(value).size!==F4_STUDIO_HOME.length||value.some(x=>!F4_STUDIO_HOME.includes(x)))throw Error('Susunan beranda tidak valid.');
 return value.slice();
}
function f4CmsSiteOptions(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Pengaturan website tidak valid.');
 const output={};
 for(const [key,val] of Object.entries(value)){
  if(['logo','favicon'].includes(key)){const raw=f4CmsText(val,1200);if(raw)output[key]=f4CmsUrl(raw)}
  else if(key==='entrance'){if(typeof val!=='boolean')throw Error('Animasi tidak valid.');output[key]=val}
  else throw Error('Pengaturan website tidak didukung.');
 }
 return output;
}
const F4_CMS_PAGE_STYLE={background:['color'],text:['color'],accent:['color'],radius:[0,32],padding:[0,48],align:['choice','left','center','right'],titleSize:[22,48]};
function f4CmsPageStyle(value,block=false){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Gaya tidak valid.');
 const output={};
 for(const [key,val] of Object.entries(value)){
  if(!Object.hasOwn(F4_CMS_PAGE_STYLE,key)||block&&['accent','titleSize'].includes(key))throw Error('Gaya tidak didukung.');
  const rule=F4_CMS_PAGE_STYLE[key];
  if(rule[0]==='color'){if(typeof val!=='string'||!/^#[0-9a-f]{6}$/i.test(val))throw Error('Warna harus HEX.');output[key]=val.toUpperCase()}
  else if(rule[0]==='choice'){if(!rule.slice(1).includes(val))throw Error('Perataan tidak valid.');output[key]=val}
  else{if(!Number.isInteger(val)||val<rule[0]||val>rule[1])throw Error('Ukuran di luar batas.');output[key]=val}
 }
 return output;
}
function f4CmsBinding(value,module){
 if(value===undefined)return undefined;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Binding modul tidak valid.');
 const out={},allowed={agenda:['date','description','location','status'],projects:['description'],documentation:['date','description','category'],'bank-progress':['date','description','stage','status','nextStep']}[module];
 for(const [key,v] of Object.entries(value)){
  if(key==='limit'&&Number.isInteger(v)&&v>=1&&v<=12)out.limit=v;
  else if(key==='layout'&&['list','grid'].includes(v))out.layout=v;
  else if(key==='fields'&&Array.isArray(v)&&v.length<=allowed.length&&new Set(v).size===v.length&&v.every(x=>allowed.includes(x)))out.fields=v;
  else throw Error('Pengaturan binding tidak didukung.');
 }
 return Object.keys(out).length?out:undefined;
}
function f4CmsNormalize(kind,value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Isi tidak valid.');
 if(kind==='site'){
  if(!Array.isArray(value.nav)||value.nav.length!==F4_CMS_NAV.length||new Set(value.nav.map(x=>x?.key)).size!==F4_CMS_NAV.length)throw Error('Menu bawaan tidak lengkap.');
  return {title:f4CmsText(value.title,100,true),description:f4CmsText(value.description,300),design:f4CmsDesign(value.design),menus:f4CmsMenus(value.menus),homeOrder:f4CmsHomeOrder(value.homeOrder),components:f4CmsComponents(value.components),report:f4CmsReport(value.report),options:f4CmsSiteOptions(value.options),nav:value.nav.map(x=>{
   if(!F4_CMS_NAV.includes(x.key)||typeof x.visible!=='boolean')throw Error('Menu tidak valid.');
   return {key:x.key,label:f4CmsText(x.label||'',40),visible:x.key==='beranda'||x.visible,...(x.icon?{icon:f4CmsIcon(x.icon)}:{})};
  })};
 }
 if(!Array.isArray(value.blocks)||value.blocks.length>30)throw Error('Maksimal 30 blok per laman.');
 const result={title:f4CmsText(value.title,120,true),description:f4CmsText(value.description||'',300),
  layout:value.layout==='wide'?'wide':'article',style:f4CmsPageStyle(value.style),menu:!!value.menu,menuLabel:f4CmsText(value.menuLabel||'',40),
  menuOrder:Number(value.menuOrder??100),blocks:value.blocks.map(b=>{
   if(!b||typeof b!=='object')throw Error('Blok tidak valid.');
   const style=f4CmsPageStyle(b.style,true);
   if(b.type==='heading')return {type:b.type,style,text:f4CmsText(b.text,120,true)};
   if(b.type==='text')return {type:b.type,style,text:f4CmsText(b.text,4000,true)};
   if(b.type==='image')return {type:b.type,style,url:f4CmsUrl(b.url,true),text:f4CmsText(b.text||'',180)};
   if(b.type==='button')return {type:b.type,style,text:f4CmsText(b.text,80,true),url:f4CmsUrl(b.url)};
   if(b.type==='module'&&['agenda','projects','documentation','bank-progress'].includes(b.module)){const binding=f4CmsBinding(b.binding,b.module);return {type:b.type,style,module:b.module,text:f4CmsText(b.text||'',120),...(binding?{binding}:{})}}
   throw Error('Jenis blok tidak tersedia.');
  })};
 if(!Number.isInteger(result.menuOrder)||result.menuOrder<0||result.menuOrder>10000)throw Error('Urutan menu tidak valid.');
 if(new TextEncoder().encode(JSON.stringify(result)).length>16000)throw Error('Isi laman terlalu panjang.');
 return result;
}
function f4CmsEntry(row){
 return {id:row.id,kind:row.kind,revision:Number(row.revision),draft:JSON.parse(row.draft_json),published:row.published_json?JSON.parse(row.published_json):null,updatedAt:row.updated_at};
}
async function f4CmsPublic(db,url){
 // No schema writes on an ordinary visitor's request. Missing table = untouched website.
 const exists=await one(db,"SELECT name FROM sqlite_master WHERE type='table' AND name='f4_cms_entries'");
 if(!exists)return url.searchParams.has('slug')?err('Laman tidak ditemukan.',404):ok({site:null,menu:[]});
 const slug=url.searchParams.get('slug');
 if(slug!==null){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>70)return err('Laman tidak ditemukan.',404);
  const row=await one(db,"SELECT published_json FROM f4_cms_entries WHERE id=? AND kind='page' AND published_json IS NOT NULL",[slug]);
  return row?ok({page:JSON.parse(row.published_json),slug}):err('Laman tidak ditemukan.',404);
 }
 const rows=await list(db,"SELECT id,kind,published_json FROM f4_cms_entries WHERE published_json IS NOT NULL LIMIT 101");
 const site=rows.find(r=>r.kind==='site');
 const menu=rows.filter(r=>r.kind==='page').map(r=>({id:r.id,...JSON.parse(r.published_json)})).filter(p=>p.menu)
  .map(p=>({slug:p.id,label:p.menuLabel||p.title,order:p.menuOrder})).sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label));
 return ok({site:site?JSON.parse(site.published_json):null,menu});
}
async function f4CmsArchiveDispatch(request,env,who){
 const denied=superadmin(who);if(denied)return denied;
 if(request.method!=='POST')return err('Metode tidak didukung.',405);
 if(request.headers.get('origin')!=='https://flamboyan4.web.id')return err('Asal permintaan tidak diizinkan.',403);
 let p;try{p=await body(request)}catch(e){return err(e.message,400)}
 const hash=String(p?.sha256||'').trim().toLowerCase();
 if(!/^[a-f0-9]{64}$/.test(hash))return err('SHA-256 tidak valid.',400);
 const exists=await one(env.DB,"SELECT name FROM sqlite_master WHERE type='table' AND name='f4_cms_entries'");
 const row=exists?await one(env.DB,"SELECT published_json FROM f4_cms_entries WHERE id='site' AND kind='site'"):null;
 if(!row?.published_json)return err('Belum ada desain yang diterbitkan.',409);
 const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(JSON.parse(row.published_json)))))),n=>n.toString(16).padStart(2,'0')).join('');
 if(actual!==hash)return err('Desain publik berubah. Verifikasi ulang sebelum mengarsipkan.',409);
 const secret=String(env.F4_GITHUB_ARCHIVE_TOKEN||'').trim();
 if(!secret)return err('Integrasi GitHub belum dikonfigurasi. Gunakan Run workflow manual.',503);
 try{
  const response=await fetch('https://api.github.com/repos/Flamboyan4/flamboyan4.github.io/actions/workflows/website-design-archive.yml/dispatches',{
   method:'POST',headers:{Authorization:'Bearer '+secret,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'F4-Website-Archive'},
   body:JSON.stringify({ref:'main',inputs:{expected_sha256:hash}}),redirect:'error',signal:AbortSignal.timeout(12000)
  });
  if(![200,204].includes(response.status))return err('GitHub menolak permintaan arsip (HTTP '+response.status+').',502);
  return ok({status:'requested',sha256:hash});
 }catch{return err('Permintaan arsip GitHub tidak dapat dikonfirmasi. Periksa Actions sebelum mencoba ulang.',502)}
}
async function f4CmsAdmin(request,env,who,url){
 const denied=superadmin(who);if(denied)return denied;
 const db=env.DB;
 if(request.method==='GET'){
  const exists=await one(db,"SELECT name FROM sqlite_master WHERE type='table' AND name='f4_cms_entries'");
  if(!exists)return ok({entries:[],siteDefault:f4CmsDefaultSite(),versions:[]});
  const id=url.searchParams.get('id');
  if(id){
   const row=await one(db,"SELECT * FROM f4_cms_entries WHERE id=?",[id]);
   if(!row)return err('Laman tidak ditemukan.',404);
   const versions=await list(db,"SELECT revision,action,created_at FROM f4_cms_versions WHERE entry_id=? ORDER BY revision DESC LIMIT 50",[id]);
   return ok({entry:f4CmsEntry(row),versions});
  }
  return ok({entries:(await list(db,"SELECT * FROM f4_cms_entries ORDER BY kind,id LIMIT 101")).map(f4CmsEntry),siteDefault:f4CmsDefaultSite()});
 }
 if(request.method!=='POST')return err('Metode tidak didukung.',405);
 if(request.headers.get('origin')!=='https://flamboyan4.web.id')return err('Asal permintaan tidak diizinkan.',403);
 let p;try{p=await body(request)}catch(e){return err(e.message,400)}
 const id=String(p.id||''),kind=id===F4_CMS_SITE?'site':'page',action=String(p.action||''),expected=Number(p.revision);
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||id.length>70||!Number.isInteger(expected)||expected<0||!['save','publish','unpublish','restore','import'].includes(action))return err('Permintaan tidak valid.',400);
 await f4CmsSchema(db);
 const old=await one(db,"SELECT * FROM f4_cms_entries WHERE id=?",[id]);
 if(Number(old?.revision||0)!==expected)return err('Versi sudah berubah. Muat ulang sebelum menyimpan.',409);
 if(action==='import'&&kind!=='site')return err('Arsip hanya berlaku untuk desain website.',400);
 if(!old&&action!=='save'&&action!=='publish'&&action!=='import')return err('Laman belum tersimpan.',404);
 if(!old&&kind==='page'){
  const count=await one(db,"SELECT COUNT(*) AS n FROM f4_cms_entries WHERE kind='page'");
  if(Number(count?.n)>=100)return err('Batas 100 laman tercapai.',409);
 }
 let draft,published=old?.published_json||null;
 try{
  if(action==='restore'){
   const previous=await one(db,"SELECT draft_json FROM f4_cms_versions WHERE entry_id=? AND revision=?",[id,Number(p.restoreRevision)]);
   if(!previous)return err('Versi tidak ditemukan.',404);
   draft=JSON.stringify(f4CmsNormalize(kind,JSON.parse(previous.draft_json)));
  }else if(action==='import'){
   const expectedDigest=String(p.archiveDigest||'').trim().toLowerCase();
   if(!/^[a-f0-9]{64}$/.test(expectedDigest))throw Error('SHA-256 arsip tidak valid.');
   const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
   const normalized=f4CmsNormalize(kind,p.value),bytes=JSON.stringify(canonical(p.value));
   if(JSON.stringify(canonical(normalized))!==bytes)throw Error('Arsip tidak sesuai skema desain aktif.');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bytes))),n=>n.toString(16).padStart(2,'0')).join('');
   if(digest!==expectedDigest)throw Error('SHA-256 arsip tidak cocok.');
   draft=JSON.stringify(normalized);
  }else if(action==='unpublish'){draft=old.draft_json;published=null}
  else{
   draft=JSON.stringify(f4CmsNormalize(kind,p.value));
   if(action==='publish')published=draft;
  }
 }catch(e){return err(e.message,400)}
 const token=crypto.randomUUID(),next=expected+1;
 const statements=[
  db.prepare("INSERT INTO f4_cms_entries(id,kind,draft_json,published_json,revision,change_token) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET draft_json=excluded.draft_json,published_json=excluded.published_json,revision=excluded.revision,change_token=excluded.change_token,updated_at=CURRENT_TIMESTAMP WHERE f4_cms_entries.revision=?").bind(id,kind,draft,published,next,token,expected),
  db.prepare("INSERT INTO f4_cms_versions(entry_id,revision,draft_json,published_json,action) SELECT id,revision,draft_json,published_json,? FROM f4_cms_entries WHERE id=? AND change_token=?").bind(action,id,token),
  db.prepare("INSERT INTO audit_log(id,actor_account_id,scope,action,target_type,target_id,before_json,after_json) SELECT ?,?,'website_cms',?,'f4_cms_entries',?,?,? FROM f4_cms_entries WHERE id=? AND change_token=?").bind('audit:'+crypto.randomUUID(),who.id,action,id,old?JSON.stringify(f4CmsEntry(old)):null,JSON.stringify({revision:next,draft:JSON.parse(draft),published:published?JSON.parse(published):null}),id,token)
 ];
 try{const result=await db.batch(statements);if(Number(result[0]?.meta?.changes)!==1)return err('Versi sudah berubah. Muat ulang.',409)}catch(e){console.warn('CMS save',String(e.message||e).slice(0,160));return err('Perubahan tidak tersimpan. Versi lama tetap utuh.',409)}
 return ok({entry:f4CmsEntry(await one(db,"SELECT * FROM f4_cms_entries WHERE id=?",[id]))});
}

async function handle(request, env) {
  if (!env.DB) return safeError("Database belum dikonfigurasi.", 503);
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "") || "/";
  const share=f4ShareRoute(path);
  if(share)return /^(?:[rp][0-9a-f]{16}|a[0-9]{8}|[kbig])$/.test(share.code)?f4ContentSharePage(request,env,url):f4SharePage(request,env,url);
  if(path.startsWith("/s/"))return f4SharePage(request,env,url);
  if (path === "/api/health" && request.method === "GET") return json({ ok: true, service: "flamboyan4-api", mode: "migration-preview" });
  if (path === "/api/public/bank-split" && request.method === "GET") {
    try{return json({ok:true,...await bankV3CurrentPolicy(env.DB)})}
    catch{return safeError("Aturan harga belum tersedia.",503)}
  }
  if (path === "/api/public/bank/weighing-schedule" && request.method === "GET"){
    try{return json(await readBankWeighingDay(env.DB),200,{"cache-control":"no-store"})}
    catch{return safeError("Jadwal penimbangan tidak tersedia.",503)}
  }
  if (path === "/api/public/summary" && request.method === "GET") return json(await publicSummary(env.DB));
  if (path === "/api/public/overview" && request.method === "GET") return json(await publicOverview(env.DB));
  if (path === "/api/public/albums" && request.method === "GET") return json(await publicAlbums(env.DB));
  if (path === "/api/v2/public/bank/progress" && request.method === "GET"){
    try{return json({ok:true,progress:await publicBankProgressRows(env.DB)},200,{"cache-control":"no-store"})}
    catch{return safeError("Perkembangan Bank Sampah belum tersedia.",503)}
  }
  if (path === "/api/public/progress" && request.method === "GET") return json(await publicProgress(env.DB));
  if (path === "/api/auth/bootstrap-superadmin" && request.method === "POST") return bootstrapSuperadmin(request, env);
  if (path === "/api/auth/login" && request.method === "POST") return login(request, env);
  if(path==="/api/v2/public/website"&&request.method==="GET")return f4CmsPublic(env.DB,url);
  const who = await identity(request, env.DB);
  if(path==="/api/v2/personal/vault")return f4PersonalVault(request,env,who);
  if(path==="/api/v2/admin/infrastructure")return f4Infrastructure(request,env,who);
  if(path==="/api/v2/admin/website")return f4CmsAdmin(request,env,who,url);
  if(path==="/api/v2/admin/website/archive")return f4CmsArchiveDispatch(request,env,who);
  // Donatur bukan warga: batasi juga endpoint lama yang hanya memeriksa "sudah login".
  // Ini mencegah akses laporan warga/bank milik anggota melalui URL API langsung.
  const donorAllowedRoutes=new Set(["/api/donor/dashboard","/api/v2/auth/session","/api/v2/auth/renew",
    "/api/auth/logout","/api/auth/change-password","/api/v2/public/portal","/api/v2/public/bank","/api/v2/portal/agenda-photo"]);
  if(who?.role==="donatur"&&!donorAllowedRoutes.has(path))
    return safeError("Akun donatur hanya dapat membuka data donasi perusahaan.",403);
  if (path === "/api/donor/dashboard" && request.method === "GET") return donorDashboardApi(env,who);
  if (path === "/api/admin/donors") return donorAdminApi(request,env,who);
  // Only explicit foreground activity renews the current browser's session.
  // Never revoke other devices and never renew an expired/revoked session.
  if (path === "/api/v2/auth/renew" && request.method === "POST") {
    const requestOrigin = request.headers.get("origin");
    if (!requestOrigin || !allowedOrigin(request, env)) return safeError("Origin tidak diizinkan.", 403);
    if (!who) return safeError("Sesi tidak valid atau sudah berakhir.", 401);
    const cookie = /\bf4_session=([A-Za-z0-9_-]{32,256})(?:;|$)/.exec(request.headers.get("cookie") || "");
    const token = cookie?.[1];
    if (!token) return safeError("Sesi cookie tidak tersedia.", 401);
    const digest = await tokenHash(token);
    const authTable=who.role==="donatur"?"donor_sessions":"sessions";
    const update = await env.DB.prepare(
      "UPDATE "+authTable+" SET expires_at=? WHERE token_hash=? AND account_id=? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP"
    ).bind(future(SESSION_IDLE_MINUTES), digest, who.id).run();
    if (!Number(update.meta?.changes || 0)) return safeError("Sesi tidak valid atau sudah berakhir.", 401);
    return json({ok:true,expiresInMinutes:SESSION_IDLE_MINUTES},200,{
      "set-cookie": `f4_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_COOKIE_SECONDS}`,
      "cache-control": "no-store"
    });
  }
  if (path === "/api/superadmin/bank-split" && request.method === "POST") return saveBankSplitPolicy(request,env,who);
  if (path === "/api/superadmin/bank/weighing-schedule" && request.method === "POST")
    return bankWeighingDayUpdate(request,env,who);
  if (path === "/api/admin/bank/policy" && ["GET","POST"].includes(request.method)) return bankV3PolicyAPI(request,env,who);
  if (path === "/api/member/bank/prices" && request.method === "GET") return bankMemberPriceList(env.DB,who);
  if (path === "/api/admin/bank/sale-sheet" && ["GET","POST"].includes(request.method))
    return bankSaleSheet(request,env,who,url);
  if (path === "/api/admin/bank/sales/payment" && request.method === "POST") return bankSalePayment(request,env,who);
  if (path === "/api/v2/admin/residents") return residentsApi(request, env, who);
  if (path === "/api/v2/admin/resident-families") return residentFamilyApi(request,env,who);
  // Rute nota spesifik harus ditangani sebelum fallback umum /api/v2/.
  if (path === "/api/v2/admin/bank/sale-receipt" && request.method === "POST") return bankUpdateSaleReceipt(request,env,who);
  if (path === "/api/admin/bank/action-counts" && request.method === "GET")
    return bankActionCounts(env,who);
  if (path === "/api/member/bank/payout-requests" && ["GET","POST"].includes(request.method))
    return bankPayoutRequests(request,env,who,url);
  if ((path === "/api/admin/bank/payout-requests" && request.method === "GET")
    || (["/api/admin/bank/payout-requests/review","/api/admin/bank/payout-requests/paid"].includes(path)
      && request.method === "POST"))
    return bankPayoutRequests(request,env,who,url);
  if (path === "/api/v2/admin/treasury") return treasuryApi(request,env,who,url);
  if (path.startsWith("/api/v2/gallery")) return f4GalleryApi(request, env, who, url);
  if (path.startsWith("/api/v2/")) return handleUnifiedApi(request, env, who);
  if (path === "/api/auth/change-password" && request.method === "POST") return changePassword(request, env, who);
  if (path === "/api/auth/logout" && request.method === "POST") {
    if (!who) return safeError("Sesi tidak valid.", 401);
    const bearer = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(request.headers.get("authorization") || "");
    const cookie = /\bf4_session=([A-Za-z0-9_-]{32,256})(?:;|$)/.exec(request.headers.get("cookie") || "");
    const token = bearer?.[1] || cookie?.[1];
    const authTable=who.role==="donatur"?"donor_sessions":"sessions";
    await env.DB.prepare("UPDATE "+authTable+" SET revoked_at=CURRENT_TIMESTAMP WHERE token_hash=?")
      .bind(await tokenHash(token)).run();
    return json({ ok: true }, 200, { "set-cookie": "f4_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" });
  }
  if (path === "/api/member/profile" && request.method === "GET") {
    const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
    if (denied) return denied;
    return json(await myProfile(env.DB, who));
  }
  if (path === "/api/member/profile" && request.method === "POST") return updateMyProfile(request, env, who);
  if (path === "/api/member/avatar" && request.method === "POST") return uploadMyAvatar(request, env, who);
  if (path === "/api/member/avatar" && request.method === "GET") return getMyAvatar(env, who);
  if (path === "/api/member/me" && request.method === "GET") {
    const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
    if (denied) return denied;
    return json({
      ok: true,
      account: { id: who.id, username: who.username, role: who.role,
        displayName: (await myProfile(env.DB, who)).profile.nama },
      member: who.member_id ? { id: who.member_id, nama: who.display_name, rumah: who.house_code } : null
    });
  }
  if (path === "/api/member/finance-report" && request.method === "GET") {
    // Detailed bookkeeping cash notes belong to superadmin. Other roles use
    // the public aggregate overview, or their own payment/savings reports.
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    const month = url.searchParams.get("month") || "";
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return safeError("Periode tidak valid (YYYY-MM).", 400);
    // Aggregate from all matching D1 transactions, not only the bounded history list.
    const [aggregate,rows] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS total_rows,
        COALESCE(SUM(debit_rp),0) AS total_debit_rp,
        COALESCE(SUM(credit_rp),0) AS total_credit_rp
        FROM bookkeeping_cash_transactions_recognized
        WHERE status='aktif' AND (?='' OR substr(occurred_on,1,7)=?)`).bind(month,month).first(),
      env.DB.prepare(`SELECT id,occurred_on,transaction_type,category,
        debit_rp,credit_rp,status,note
        FROM bookkeeping_cash_transactions_recognized
        WHERE status='aktif' AND (?='' OR substr(occurred_on,1,7)=?)
        ORDER BY occurred_on DESC,id DESC LIMIT 1501`).bind(month,month).all()
    ]);
    const fullRows = rows.results || [];
    const isTruncated = fullRows.length > 1500;
    const labels=await f4CashDisplayLabels(env.DB,fullRows.slice(0,1500));
    const items = fullRows.slice(0,1500).map((row) => ({
      tanggal: row.occurred_on,
      jenis: row.transaction_type,
      kategori: row.category,
      debitRp: Number(row.debit_rp || 0),
      kreditRp: Number(row.credit_rp || 0),
      keterangan: f4CashDisplayNote(row,labels)
    }));
    const totalDebitRp = Number(aggregate?.total_debit_rp || 0);
    const totalKreditRp = Number(aggregate?.total_credit_rp || 0);
    return json({
      ok: true,
      periode: month || "semua",
      transaksi: items,
      jumlahTransaksi: Number(aggregate?.total_rows || 0),
      riwayatLengkap: !isTruncated,
      totalDebitRp,
      totalKreditRp,
      selisihRp: totalDebitRp - totalKreditRp,
      catatan: isTruncated
        ? "Total dari seluruh D1, tetapi rincian dibatasi 1500 baris. Cetak rincian harus menggunakan paginasi."
        : "Laporan arus transaksi kas yang tercatat, bukan saldo keseluruhan atau laporan tutup buku."
    });
  }
  if (path === "/api/member/dues" && request.method === "GET") {
    const denied=requireRole(who,["anggota","admin","superadmin"]);if(denied)return denied;
    if(!who.member_id)return safeError("Akun belum terhubung ke data warga.",403);
    return f4MemberPortalDues(env.DB,who.member_id,url.searchParams.get("month")||"");
  }
  if (request.method === "GET" && ["/api/member/payments","/api/member/arisan","/api/member/fines","/api/member/loans"].includes(path)) {
    const denied=requireRole(who,["anggota","admin","superadmin"]);if(denied)return denied;
    if(!who.member_id)return safeError("Akun belum terhubung ke data warga.",403);
    return f4MemberPortalFinance(env.DB,who.member_id,path.split("/").pop());
  }
  if (path === "/api/member/savings" && request.method === "GET") {
    const denied = requireRole(who, ["anggota", "admin", "superadmin"]);
    if (denied) return denied;
    if (!who.member_id) return safeError("Akun belum ditautkan ke data anggota.", 403);
    return json(await ownSavings(env.DB, who.member_id));
  }
  if (path === "/api/bookkeeping/reports/payment-monitor" && request.method === "GET") {
    return requireRole(who, ["superadmin"]) || f4PaymentMonitor(env.DB, url.searchParams.get("period") || "", url.searchParams.get("year") === "1");
  }
  if (path === "/api/bookkeeping/reports/resident-statement" && request.method === "GET") {
    return requireRole(who, ["superadmin"]) || f4ResidentStatement(env.DB, url.searchParams.get("payerId") || "");
  }
  if (path === "/api/bookkeeping/iuran/suggested-period" && request.method === "GET") {
    const denied=requireRole(who,["superadmin"]);
    if(denied)return denied;
    return getIuranSuggestedPeriod(env.DB,request);
  }
  if (path === "/api/bookkeeping/iuran/fines" && request.method === "GET") {
    const denied=requireRole(who,["superadmin"]);if(denied)return denied;
    return getIuranFineDue(env.DB,request);
  }
  if (path === "/api/bookkeeping/iuran/outstanding" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return getIuranOutstanding(env.DB, request);
  }
  if (path === "/api/bookkeeping/iuran/tariffs" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    try {
      return json({ ok: true, config: {...await getIuranTariffs(env.DB), TARIF_KEBERSIHAN:f4CleaningRate(f4CurrentIuranMonth())}, source: "cloudflare-d1" });
    } catch {
      return safeError("Tarif iuran D1 belum tersedia/lengkap.", 503);
    }
  }
  if (path === "/api/bookkeeping/iuran/payers" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    const out = await env.DB.prepare(`SELECT bp.id AS payerId,bp.display_name AS nama,bp.member_id AS memberId,
      CASE WHEN instr(h.house_code,'/')>0 THEN substr(h.house_code,1,instr(h.house_code,'/')-1) ELSE h.house_code END AS blok,
      CASE WHEN instr(h.house_code,'/')>0 THEN substr(h.house_code,instr(h.house_code,'/')+1) ELSE '' END AS noRumah
      FROM bookkeeping_payers bp
      LEFT JOIN members m ON m.id=bp.member_id
      LEFT JOIN households h ON h.id=COALESCE(bp.household_id,m.household_id)
      WHERE bp.active=1 AND bp.payer_type IN ('warga','lembaga') ORDER BY bp.display_name`).all();
    return json({ ok: true, data: out.results || [] });
  }
  if (path === "/api/bookkeeping/iuran" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return createIuranPayment(request, env, who);
  }
  if(path==="/api/bookkeeping/iuran/edit"&&request.method==="POST"){
    const denied=requireRole(who,["superadmin"]);if(denied)return denied;
    return f4EditNewIuran(request,env,who);
  }
  if(path==="/api/bookkeeping/iuran/cancel"&&request.method==="POST"){
    const denied=requireRole(who,["superadmin"]);if(denied)return denied;
    return cancelNewIuranPayment(request,env,who);
  }
  const dpWrites = {
    "/api/bookkeeping/denda": "fine-create",
    "/api/bookkeeping/denda/bayar": "fine-pay",
    "/api/bookkeeping/pinjaman": "loan-create",
    "/api/bookkeeping/pinjaman/bayar": "loan-pay"
  };
  if (request.method === "POST" && Object.hasOwn(dpWrites, path)) {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return writeDendaPinjaman(request, env, dpWrites[path], who);
  }
  if (path === "/api/bookkeeping/denda-pinjaman/exceptions" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return auditDendaPinjamanExceptions(env.DB, request);
  }
  if (path === "/api/bookkeeping/denda-pinjaman/cash-candidates" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return auditDendaPinjamanCashCandidates(env.DB, request);
  }
  if (path === "/api/bookkeeping/denda-pinjaman/readiness" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return auditDendaPinjamanReadiness(env.DB);
  }
  if (path === "/api/bookkeeping/denda" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return listDendaD1(env.DB, request);
  }
  if (path === "/api/bookkeeping/pinjaman" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return listPinjamanD1(env.DB, request);
  }
  if (path === "/api/bookkeeping/pinjaman/detail" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return detailPinjamanD1(env.DB, request);
  }
  if (path === "/api/bookkeeping/talangan" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return newAdvanceD1(request, env, who);
  }
  if (path === "/api/bookkeeping/talangan/repay" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return repayAdvanceD1(request, env);
  }
  if (path === "/api/bookkeeping/talangan" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return listTalanganD1(env.DB, request);
  }
  if (path === "/api/bookkeeping/talangan/detail" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return detailTalanganD1(env.DB, request);
  }
  if (path === "/api/bookkeeping/talangan/audit" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return auditTalangan(env.DB);
  }
  if (request.method==="GET" && path==="/api/bookkeeping/year-status"){
    const denied=requireRole(who,["superadmin"]);if(denied)return denied;
    return readYearStatus(env.DB,request);
  }
  if (request.method==="GET" && path==="/api/bookkeeping/year-archives"){
    const denied=requireRole(who,["superadmin"]);if(denied)return denied;
    return readYearArchiveList(env.DB);
  }
  if (request.method==="GET" && path==="/api/bookkeeping/year-archive"){
    const denied=requireRole(who,["superadmin"]);if(denied)return denied;
    return readYearArchiveDetail(env.DB,request);
  }
  if (path === "/api/bookkeeping/year-end/preflight" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return yearEndPreflight(env.DB, request);
  }
  if (path === "/api/bookkeeping/iuran/audit" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return auditIuranCash(env.DB);
  }
  if (path === "/api/bookkeeping/iuran/correct-date" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return f4CorrectPaymentDate(env, request, who);
  }
  if (path === "/api/bookkeeping/iuran/quick-summary" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return f4QuickIuranSummary(env.DB, request);
  }
  if (path === "/api/bookkeeping/reports/contributions" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return f4ContributionReport(env.DB, request);
  }
  if (path === "/api/bookkeeping/reports/yearly" && request.method === "GET") {
    const denied=requireRole(who,["superadmin"]);
    if (denied) return denied;
    return f4YearlyReadOnlyReport(env.DB,request);
  }
  if (path === "/api/bookkeeping/reports/cash" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return f4CashReport(env.DB, request);
  }
  if(path==='/api/bookkeeping/kas-batches'&&request.method==='GET'){
    const denied=requireRole(who,['superadmin']);if(denied)return denied;return f4BatchRead(env.DB,request);
  }
  if(path==='/api/bookkeeping/kas-batches'&&request.method==='POST'){
    const denied=requireRole(who,['superadmin']);if(denied)return denied;return f4BatchCreate(request,env,who);
  }
  if(path==='/api/bookkeeping/kas-batches/cancel'&&request.method==='POST'){
    const denied=requireRole(who,['superadmin']);if(denied)return denied;return f4BatchCancel(request,env,who);
  }
  if (path === "/api/bookkeeping/iuran/history" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return bookkeepingIuranHistory(env.DB, request);
  }
  if (path === "/api/bookkeeping/cash" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return listCashTransactions(env.DB, request);
  }
  if (path === "/api/bookkeeping/cash" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return addCashTransaction(request, env);
  }
  if (path === "/api/bookkeeping/cash/edit" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return editCashTransaction(request, env);
  }
  if (path === "/api/bookkeeping/cash/cancel" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return cancelCashTransaction(request, env);
  }
  if (path === "/api/admin/sales/preview" && request.method === "POST") return salePreview(request, env, who);
  if (path === "/api/admin/sales/draft" && request.method === "POST") return saleCreateDraft(request, env, who);
  if (path === "/api/admin/reconciliation/preview" && request.method === "POST") {
    const denied = requireRole(who, ["admin", "superadmin"]);
    if (denied) return denied;
    try {
      const payload = await requestJson(request);
      return json({ ok: true, ...await reconcilePreview(env.DB, String(payload.batchId || "")) });
    } catch (_error) {
      const message=String(_error?.message||"");
      // Hanya error bisnis yang sudah terkontrol yang boleh tampil ke pengurus.
      if (/Penjualan belum lunas|Harga beli warga lebih tinggi|Sisa stok|Hasil timbang dan sisa stok|Snapshot harga beli|Gagal alokasi/i.test(message))
        return safeError(message.slice(0,250),409);
      return safeError("Pratinjau gagal. Periksa data batch dan transaksi.",409);
    }
  }
  if (path === "/api/admin/reconciliation/confirm" && request.method === "POST") {
    return bankReconcileConfirm(request,env,who);
  }
  if (path === "/api/admin/reconciliation/cancel" && request.method === "POST") {
    return bankReverseConfirmed(request,env,who);
  }
  if (path === "/api/admin/status" && request.method === "GET") {
    const denied = requireRole(who, ["admin", "superadmin"]);
    if (denied) return denied;
    return json({ ok: true, scope: "banksampah-admin" });
  }
  if (path === "/api/bookkeeping/status" && request.method === "GET") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return json({ ok: true, scope: "pembukuan-superadmin" });
  }
  if (path === "/api/superadmin/accounts/preview" && request.method === "GET") {
    const denied = requireRole(who, ["admin","superadmin"]);
    if (denied) return denied;
    const preview=await accountActivationPreview(env.DB);
    if(who.role==="admin")preview.akun=preview.akun.filter(a=>a.role==="anggota");
    preview.jumlah=preview.akun.length;
    return json(preview);
  }
  if (path === "/api/superadmin/accounts/activate-member" && request.method === "POST") {
    const denied = requireRole(who, ["admin","superadmin"]);
    if (denied) return denied;
    return activateMemberAccount(request, env, who);
  }
  if (path === "/api/superadmin/accounts/manage-member" && request.method === "POST") {
    const denied=requireRole(who,["superadmin"]);
    return denied||manageMemberIdentity(request,env,who);
  }
  if (path === "/api/superadmin/accounts/reset-member" && request.method === "POST") {
    const denied = requireRole(who, ["admin","superadmin"]);
    if (denied) return denied;
    return resetMemberPassword(request,env,who);
  }
  if (path === "/api/superadmin/accounts/activate-admin" && request.method === "POST") {
    const denied = requireRole(who, ["superadmin"]);
    if (denied) return denied;
    return activateBankAdmin(request, env, who);
  }
  return safeError("Endpoint belum tersedia.", 404);
}
__name(handle, "handle");
var worker_default = {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    const pathname = requestUrl.pathname;
    const retiredWebHost = ["api.flamboyan4.web.id", "foto.flamboyan4.web.id", "s.flamboyan4.web.id"].includes(requestUrl.hostname);
    // The API host is not a second website. Keep API/media and previously shared
    // URLs working, but never serve the old static portal from a retired host.
    if (retiredWebHost && !pathname.startsWith("/api/") && !pathname.startsWith("/s/") && !f4ShareRoute(pathname)) {
      if (pathname === "/robots.txt") return new Response("User-agent: *\nAllow: /\n", {headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
      if (!["GET","HEAD"].includes(request.method)) return new Response("Tidak tersedia.", {status:405,headers:{"allow":"GET, HEAD","x-robots-tag":"noindex","cache-control":"no-store"}});
      const destination = new URL("https://flamboyan4.web.id");
      destination.pathname = pathname === "/index.html" ? "/" : pathname;
      destination.search = requestUrl.search;
      return new Response(null, {status:301,headers:{"location":destination.href,"cache-control":"no-store"}});
    }
    if(["/login-staging","/activate-members-staging","/activate-admin-staging","/member-savings-staging","/setup-superadmin"].includes(pathname.replace(/\/+$/,"")))return new Response("Tidak tersedia.",{status:404,headers:{"cache-control":"no-store"}});
    if (!pathname.startsWith("/api/") && !pathname.startsWith("/s/") && !f4ShareRoute(pathname)) {
      // The production frontend is served exclusively by GitHub Pages.
      // Do not attach or fall back to a second static website in this Worker.
      return new Response("Tidak tersedia.", {status:404,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","x-robots-tag":"noindex"}});

    }
    const origin = allowedOrigin(request, env), requestedOrigin = request.headers.get("origin");
    if (requestedOrigin && !origin) return safeError("Origin tidak diizinkan.", 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    try {
      const result = await handle(request, env);
      const headers = new Headers(result.headers);
      Object.entries(cors(origin)).forEach(([k, v]) => headers.set(k, v));
      headers.set("referrer-policy", "no-referrer");
      if (retiredWebHost) headers.set("x-robots-tag", "noindex");
      return new Response(result.body, { status: result.status, headers });
    } catch (_error) {
      console.error("flamboyan4-api failure", {
        path: new URL(request.url).pathname,
        type: String(_error?.name || "Error"),
        detail: String(_error?.message || "No message").slice(0, 300)
      });
      return json({ ok: false, error: "Terjadi kesalahan server." }, 500, cors(origin));
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map


/* Personal finance: separate D1, encrypted monthly parts, no admin override.
   Metadata only: owner, part, revision. No plaintext or user-supplied owner selector. */
// Shared internal budget, not Cloudflare usage. Reserved key cannot be an account owner.
const F4_PRIVATE_BUDGET=6000,F4_PRIVATE_PILOT_MAX=3,F4_PRIVATE_QUOTA_ROW="system:private-quota:v1";
const f4PrivateDay=()=>Math.floor(Date.now()/86400000);
function f4PrivateOwners(env){return [...new Set(String(env.PERSONAL_FINANCE_ALLOWED_OWNERS||"").split(",").map(x=>x.trim()).filter(Boolean))]}
function f4PrivateWeight(request,url){
 if(request.method==="GET")return url.searchParams.get("check")==="1"?1:url.searchParams.has("parts")?4:16;
 const action=url.searchParams.get("action")||"save";return action==="delete"?1250:action==="restore"?40:6;
}
async function f4PrivateSpend(db,units){
 const day=f4PrivateDay();
 const result=await db.prepare("INSERT INTO private_vault_state(owner,generation,version) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET generation=excluded.generation,version=CASE WHEN generation=excluded.generation THEN version+excluded.version ELSE excluded.version END WHERE generation<excluded.generation OR (generation=excluded.generation AND version+excluded.version<=?)").bind(F4_PRIVATE_QUOTA_ROW,day,units,F4_PRIVATE_BUDGET).run();
 return Number(result.meta?.changes)===1;
}
function f4PrivateExhausted(headers){
 return json({ok:false,error:"Batas penggunaan harian Keuangan Pribadi tercapai. Coba lagi setelah pukul 07.00 WIB.",code:"private_budget_exhausted"},429,{...headers,"retry-after":String(Math.max(1,Math.ceil(((f4PrivateDay()+1)*86400000-Date.now())/1000)))});
}
async function f4PrivateBudgetStatus(db){
 const day=f4PrivateDay(),resetAt=new Date((day+1)*86400000).toISOString();
 if(!db)return {status:"unbound",limit:F4_PRIVATE_BUDGET,resetAt};
 try{
  const rows=(await db.prepare("SELECT generation,version FROM private_vault_state WHERE owner=?").bind(F4_PRIVATE_QUOTA_ROW).all()).results||[];
  const used=rows[0]?.generation===day?rows[0].version:0;
  if(!Number.isSafeInteger(used)||used<0||used>F4_PRIVATE_BUDGET||rows[0]?.generation>day)throw Error("Invalid quota state");
  return {status:used>=F4_PRIVATE_BUDGET?"exhausted":"ready",used,limit:F4_PRIVATE_BUDGET,resetAt};
 }catch{return {status:"unavailable",limit:F4_PRIVATE_BUDGET,resetAt}}
}
function f4PersonalOwner(who){return (who.role==="donatur"?"donor:":"account:")+who.id}
function f4PersonalAccess(env,who){
 if(!who||env.PERSONAL_FINANCE_ENABLED!=="true"||!env.PERSONAL_DB)return false;
 const owners=f4PrivateOwners(env);
 if(owners.length===1&&owners[0]==="@warga")return who.status==="aktif"&&["anggota","admin","superadmin"].includes(who.role);
 return owners.length<=F4_PRIVATE_PILOT_MAX&&owners.includes(f4PersonalOwner(who));
}
// Explicit server-side household delegation; never use a request-controlled owner.
async function f4PersonalContext(env,who){
 if(!f4PersonalAccess(env,who))return null;
 const own=f4PersonalOwner(who);
 if(who.id!=="account:superadmin"||!env.PERSONAL_FINANCE_SHARED_OWNER)return {owner:own,delegated:false};
 if(who.role!=="superadmin"||who.status!=="aktif")return null;
 try{
  const link=JSON.parse(env.PERSONAL_FINANCE_SHARED_OWNER);
  if(!link||link.actor!==who.id||typeof link.target!=="string"||!link.target||link.target===who.id||typeof link.member!=="string"||!link.member)return null;
  const target=await env.DB.prepare("SELECT a.id,a.member_id,a.role,a.status,m.display_name FROM accounts a JOIN members m ON m.id=a.member_id WHERE a.id=? AND a.member_id=? AND a.status='aktif' AND m.status='aktif' AND a.role IN ('anggota','admin')").bind(link.target,link.member).first();
  if(!target||target.id!==link.target||target.member_id!==link.member||!f4PersonalAccess(env,target))return null;
  return {owner:f4PersonalOwner(target),delegated:true,name:target.display_name};
 }catch{return null}
}
// Operator diagnostics: no vault row, owner, token or financial contents are queried or returned.
// Read-only account analytics; never use the deploy token or return raw upstream data.
// Compatibility dates before 2026-12-22 can reject redirect:"error" before network I/O.
// manual + non-2xx rejection keeps credentials on the fixed API origin without changing runtime flags.
const F4_ANALYTICS_ENDPOINT="https://api.cloudflare.com/client/v4/graphql";
function f4AnalyticsFailure(status,errors=[]){
 if(status>=300&&status<400)return "redirect_blocked";
 if(status===401)return "authentication";
 if(status===403)return "permission";
 if(status===429)return "rate_limit";
 if(status>=500)return "service";
 const messages=Array.isArray(errors)?errors.map(e=>String(e?.message||"").toLowerCase()).join(" "):"";
 if(/does not have access to the path|dataset.*(not available|not enabled)|not available.*plan/.test(messages))return "dataset_access";
 if(/unauthorized|invalid.*token|authentication|not authenticated/.test(messages))return "authentication";
 if(/not authorized|forbidden|permission|access denied/.test(messages))return "permission";
 if(/rate limit|budget depleted|too many queries/.test(messages))return "rate_limit";
 if(/query time range|cannot request data older|limit must|number of fields/.test(messages))return "dataset_limit";
 if(/unknown field|parsing|query contains error|variable|syntax|validation/.test(messages)||status===400)return "query";
 return "upstream";
}
async function f4VerifyAnalyticsToken(token,account){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),3500);
 try{
  const res=await fetch("https://api.cloudflare.com/client/v4/accounts/"+account+"/tokens/verify",{method:"GET",redirect:"manual",headers:{"Authorization":"Bearer "+token,"Accept":"application/json"},signal:abort.signal});
  if(!res.ok)return res.status===401||res.status===403?"rejected":"unverified";
  const data=await res.json(),status=data?.result?.status;
  return data?.success===true&&["active","disabled","expired"].includes(status)?status:"unverified";
 }catch{return "unverified"}finally{clearTimeout(timer)}
}
let f4AnalyticsCache=null,f4AnalyticsPending=null;
async function f4CloudflareUsage(env){
 const token=typeof env.CF_ANALYTICS_TOKEN==='string'?env.CF_ANALYTICS_TOKEN.trim():env.CF_ANALYTICS_TOKEN,account=typeof env.CF_ANALYTICS_ACCOUNT_ID==='string'?env.CF_ANALYTICS_ACCOUNT_ID.trim():env.CF_ANALYTICS_ACCOUNT_ID;
 if(typeof token!=="string"||!token.trim()||typeof account!=="string"||! /^[a-f0-9]{32}$/i.test(account))return {status:"not_connected",source:"Cloudflare Dashboard"};
 const now=new Date(),day=now.toISOString().slice(0,10),start=day+"T00:00:00Z",end=now.toISOString();
 if(f4AnalyticsCache?.account===account&&f4AnalyticsCache.day===day&&f4AnalyticsCache.token===token&&Date.now()-f4AnalyticsCache.time<120000)return f4AnalyticsCache.value;
 if(f4AnalyticsPending?.account===account&&f4AnalyticsPending.token===token)return f4AnalyticsPending.promise;
 async function query(query,variables,key,fields){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6500);
  try{
   const res=await fetch(F4_ANALYTICS_ENDPOINT,{method:"POST",redirect:"manual",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query,variables}),signal:abort.signal});
   if(!res.ok)return {status:"unavailable",reason:f4AnalyticsFailure(res.status)};
   const data=await res.json(),accounts=data?.data?.viewer?.accounts;
   if(data.errors?.length)return {status:"unavailable",reason:f4AnalyticsFailure(res.status,data.errors)};
   if(!Array.isArray(accounts)||accounts.length!==1)return {status:"unavailable",reason:"account_response"};
   const rows=accounts[0][key];
   if(!Array.isArray(rows)||rows.length>1)return {status:"unavailable",reason:"response_shape"};
   if(!rows.length)return {status:"no_data"};
   const sum=rows[0]?.sum,values={};
   for(const field of fields){const v=sum?.[field];if(typeof v!=="number"||!Number.isFinite(v)||v<0||v>Number.MAX_SAFE_INTEGER)return {status:"unavailable",reason:"response_shape"};values[field]=Math.round(v)}
   return {status:"ready",...values};
  }catch(e){return {status:"unavailable",reason:abort.signal.aborted?"timeout":"connection"}}finally{clearTimeout(timer)}
 }
 const promise=(async()=>{
  const [workers,d1]=await Promise.all([
   query("query F4Workers($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter:{accountTag:$accountTag}) { workersInvocationsAdaptive(limit:1,filter:{datetime_geq:$start,datetime_leq:$end}) { sum { requests errors } } } } }",{accountTag:account,start,end},"workersInvocationsAdaptive",["requests","errors"]),
   query("query F4D1($accountTag: string!, $start: Date, $end: Date) { viewer { accounts(filter:{accountTag:$accountTag}) { d1AnalyticsAdaptiveGroups(limit:1,filter:{date_geq:$start,date_leq:$end}) { sum { rowsRead rowsWritten } } } } }",{accountTag:account,start:day,end:day},"d1AnalyticsAdaptiveGroups",["rowsRead","rowsWritten"])
  ]);
  const status=workers.status==="ready"&&d1.status==="ready"?"ready":workers.status==="ready"||d1.status==="ready"?"partial":"unavailable";
  const tokenStatus=status==="unavailable"&&[workers,d1].some(x=>x.status==="unavailable")?await f4VerifyAnalyticsToken(token,account):status==="unavailable"?"unverified":"active";
  const value={status,source:"Cloudflare GraphQL Analytics",scope:"account",day,checkedAt:end,workers,d1,tokenStatus,estimated:true};
  f4AnalyticsCache={account,token,day,time:Date.now(),value};return value;
 })();
 f4AnalyticsPending={account,token,promise};
 try{return await promise}finally{if(f4AnalyticsPending?.promise===promise)f4AnalyticsPending=null}
}
async function f4Infrastructure(request,env,who){
 if(!who)return err("Silakan login.",401);
 if(who.role!=="superadmin")return err("Akses Superadmin diperlukan.",403);
 if(request.method!=="GET")return err("Metode tidak diizinkan.",405);
 const probe=async(db,sql)=>{
  if(!db)return "unbound";
  try{const row=await db.prepare(sql).first();return row?.ready===1?"ready":"schema_missing"}catch{return "unavailable"}
 };
 const [main,personal]=await Promise.all([probe(env.DB,"SELECT 1 AS ready"),probe(env.PERSONAL_DB,"SELECT 1 AS ready WHERE (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('private_vault_parts','private_vault_state'))=2")]);
 const [budget,usage]=await Promise.all([f4PrivateBudgetStatus(env.PERSONAL_DB),f4CloudflareUsage(env)]),ownerCount=f4PrivateOwners(env).length;
 return json({ok:true,checkedAt:new Date().toISOString(),services:{worker:"ready",mainDatabase:main,personalDatabase:personal},personalFinance:{enabled:env.PERSONAL_FINANCE_ENABLED==="true",rolloutConfigured:ownerCount>0&&ownerCount<=F4_PRIVATE_PILOT_MAX,rolloutMode:f4PrivateOwners(env).join(",")==="@warga"?"residents":"pilot",pilotLimit:F4_PRIVATE_PILOT_MAX,budget},usage},200,{"cache-control":"no-store"});
}
// The master secret never leaves the Worker. Account identity comes from the session.
const f4KeyB64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const f4KeyBytes=v=>Uint8Array.from(atob(v),x=>x.charCodeAt(0));
const f4KeyAAD=(owner,g)=>new TextEncoder().encode(JSON.stringify(["f4-account-key-v1",owner,g]));
async function f4KeyMaster(env){
 const secret=env.PERSONAL_KEY_MASTER;
 if(typeof secret!=="string"||secret.length<43)throw Error("Managed key service unavailable");
 return crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret)),{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function f4KeyRow(db,owner,g){
 return (await db.prepare("SELECT iv,wrapped FROM private_vault_keys WHERE owner=? AND generation=?").bind(owner,g).all()).results?.[0]||null;
}
async function f4KeyUnwrap(env,owner,g,row){
 return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:f4KeyBytes(row.iv),additionalData:f4KeyAAD(owner,g)},await f4KeyMaster(env),f4KeyBytes(row.wrapped)));
}
async function f4KeyVerify(raw,owner,record,revision){
 const k=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 await crypto.subtle.decrypt({name:"AES-GCM",iv:f4KeyBytes(record.iv),additionalData:new TextEncoder().encode(JSON.stringify(["f4-personal-v2",owner,record.part,revision]))},k,f4KeyBytes(record.ciphertext));
}
async function f4KeyEnroll(env,db,owner,g,v,data,out,stateSQL){
 if(!env.PERSONAL_KEY_MASTER)return err("Akses akun otomatis belum tersedia.",503);
 const state=(await db.prepare(stateSQL).bind(owner).all()).results?.[0]||{generation:0,version:0};
 if(state.generation!==g||state.version!==v)return err("Data berubah. Buka kembali halaman.",409);
 const existing=await f4KeyRow(db,owner,g);
 if(existing){const raw=await f4KeyUnwrap(env,owner,g,existing);try{return out(state,{managedKey:f4KeyB64(raw)})}finally{raw.fill(0)}}
 const root=(await db.prepare("SELECT part,revision,iv,ciphertext FROM private_vault_parts WHERE owner=? AND part='wallets'").bind(owner).all()).results?.[0];
 let raw;
 if(root){
  if(typeof data.legacyKey!=="string"||!/^[A-Za-z0-9+/]{43}=$/.test(data.legacyKey))return err("Catatan lama perlu dibuka sekali dari perangkat sebelumnya.",409);
  raw=f4KeyBytes(data.legacyKey);
  try{await f4KeyVerify(raw,owner,root,root.revision)}catch{raw.fill(0);return err("Catatan lama tidak cocok dengan perangkat ini.",403)}
 }else{if(data.legacyKey!==null)return err("Ruang baru tidak memerlukan kunci lama.",400);raw=crypto.getRandomValues(new Uint8Array(32))}
 try{
  const iv=crypto.getRandomValues(new Uint8Array(12)),wrapped=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:f4KeyAAD(owner,g)},await f4KeyMaster(env),raw);
  const guard=root?" AND EXISTS(SELECT 1 FROM private_vault_parts WHERE owner=? AND part='wallets' AND revision=?)":" AND NOT EXISTS(SELECT 1 FROM private_vault_parts WHERE owner=?)";
  const insert=db.prepare("INSERT OR IGNORE INTO private_vault_keys(owner,generation,iv,wrapped) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM private_vault_state WHERE owner=? AND generation=? AND version=?)"+guard).bind(owner,g,f4KeyB64(iv),f4KeyB64(wrapped),owner,g,v,owner,...(root?[root.revision]:[]));
  const [,written]=await db.batch([db.prepare("INSERT OR IGNORE INTO private_vault_state(owner) VALUES(?)").bind(owner),insert]);
  if(Number(written.meta?.changes)!==1)return err("Data berubah. Buka kembali halaman.",409);
  return out(state,{managedKey:f4KeyB64(raw)});
 }finally{raw.fill(0)}
}
async function f4PersonalVault(request,env,who){
  if(!who)return err("Silakan login.",401);
  if(env.PERSONAL_FINANCE_ENABLED!=="true"||!env.PERSONAL_DB)return err("Keuangan pribadi belum diaktifkan.",503);
  const access=await f4PersonalContext(env,who);
  if(!access)return err("Fitur pribadi belum tersedia untuk akun ini.",403);
  const {owner,delegated}=access;
  const db=env.PERSONAL_DB,url=new URL(request.url),headers={"cache-control":"no-store","x-robots-tag":"noindex"};
  const stateSQL="SELECT generation,version FROM private_vault_state WHERE owner=?";
  const stateOf=rows=>rows?.[0]||{generation:0,version:0};
  const out=(state,extra={})=>json({ok:true,owner,generation:state.generation,version:state.version,...(delegated?{delegated:true}:{}),...extra},200,headers);
  const validPart=p=>typeof p==="string"&&(p==="wallets"||/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(p));
  const validNumber=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER-2;
  const b64=/^[A-Za-z0-9+/]+={0,2}$/;
  const envelope=p=>{
    if(!p||!validPart(p.part)||typeof p.iv!=="string"||p.iv.length!==16||!b64.test(p.iv)||typeof p.ciphertext!=="string"||p.ciphertext.length<24||p.ciphertext.length>256000||p.ciphertext.length%4||!b64.test(p.ciphertext))return false;
    try{return atob(p.iv).length===12&&atob(p.ciphertext).length>=16}catch{return false}
  };
  if(request.method==="GET"){
    if(!await f4PrivateSpend(db,f4PrivateWeight(request,url)))return f4PrivateExhausted(headers);
    if(url.searchParams.get("check")==="1"){
      const state=stateOf((await db.prepare(stateSQL).bind(owner).all()).results);return out(state);
    }
    const parts=url.searchParams.get("parts");
    let q;
    if(parts===null)q=db.prepare("SELECT part,revision FROM private_vault_parts WHERE owner=? ORDER BY part").bind(owner);
    else{
      const ids=parts.split(",");
      if(!ids.length||ids.length>12||new Set(ids).size!==ids.length||ids.some(p=>!validPart(p)))return err("Bagian data tidak valid.",400);
      q=db.prepare("SELECT part,revision,iv,ciphertext FROM private_vault_parts WHERE owner=? AND part IN ("+ids.map(()=>"?").join(",")+") ORDER BY part").bind(owner,...ids);
    }
    const [s,rows]=await db.batch([db.prepare(stateSQL).bind(owner),q]);
    const state=stateOf(s.results);
    if(delegated&&parts===null&&!env.PERSONAL_KEY_MASTER)return err("Akses pemilik belum siap.",403);
    if(parts===null&&env.PERSONAL_KEY_MASTER){
      const managed=await f4KeyRow(db,owner,state.generation);
      if(managed){const raw=await f4KeyUnwrap(env,owner,state.generation,managed);try{return out(state,{parts:rows.results||[],keyMode:"managed",managedKey:f4KeyB64(raw)})}finally{raw.fill(0)}}
      if(delegated)return err("Buka Keuanganku melalui akun pemilik terlebih dahulu.",403);
      return out(state,{parts:rows.results||[],keyMode:(rows.results||[]).length?"legacy":"empty"});
    }
    return out(state,parts===null?{parts:rows.results||[]}:{records:rows.results||[]});
  }
  if(request.method!=="POST")return err("Metode tidak diizinkan.",405);
  if(!request.headers.get("origin")||!allowedOrigin(request,env))return err("Origin tidak diizinkan.",403);
  if(!/^application\/json\b/i.test(request.headers.get("content-type")||""))return err("Format tidak valid.",400);
  const action=url.searchParams.get("action")||"save",max=action==="restore"?3300000:["delete","key"].includes(action)?4096:270000;
  if(!["save","delete","restore","key"].includes(action))return err("Aksi tidak valid.",400);
  if(delegated&&action!=="save")return err("Tindakan ini hanya tersedia melalui akun pemilik Keuanganku.",403);
  if(Number(request.headers.get("content-length")||0)>max)return err("Data terlalu besar.",413);
  let data;try{
    const reader=request.body?.getReader();if(!reader)return err("Data kosong.",400);
    let n=0,chunks=[];for(;;){const p=await reader.read();if(p.done)break;n+=p.value.byteLength;if(n>max){await reader.cancel();return err("Data terlalu besar.",413)}chunks.push(p.value)}
    const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
    data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  }catch{return err("Format tidak valid.",400)}
  if(!data||typeof data!=="object"||Array.isArray(data))return err("Format tidak valid.",400);
  const fields=Object.keys(data).sort().join(",");
  const required=action==="key"?"expectedGeneration,expectedOwner,expectedVersion,legacyKey":action==="save"?"ciphertext,expectedGeneration,expectedOwner,expectedRevision,expectedVersion,iv,part":action==="delete"?"confirmation,expectedGeneration,expectedOwner,expectedVersion,password":"expectedGeneration,expectedOwner,expectedVersion,password,records";
  if(fields!==required)return err("Format tidak valid.",400);
  if(data.expectedOwner!==owner)return err("Sesi akun berubah.",409);
  const {expectedGeneration:g,expectedVersion:v}=data;
  if(!validNumber(g)||!validNumber(v))return err("Versi data tidak valid.",400);
  if(!await f4PrivateSpend(db,f4PrivateWeight(request,url)))return f4PrivateExhausted(headers);
  if(action==="key")return f4KeyEnroll(env,db,owner,g,v,data,out,stateSQL);
  const managed=env.PERSONAL_KEY_MASTER?await f4KeyRow(db,owner,g):null;
  if(delegated&&!managed)return err("Akses pemilik belum siap.",403);
  const keyGuard=env.PERSONAL_KEY_MASTER&&!managed?" AND NOT EXISTS(SELECT 1 FROM private_vault_keys WHERE owner=? AND generation=?)":"";
  const keyGuardArgs=keyGuard?[owner,g]:[];
  if(managed&&(action==="save"||action==="restore")){
    const raw=await f4KeyUnwrap(env,owner,g,managed);
    try{
      if(action==="save"){if(!envelope(data)||!validNumber(data.expectedRevision))return err("Data tidak valid.",400);await f4KeyVerify(raw,owner,data,data.expectedRevision+1)}
      else{if(!Array.isArray(data.records)||data.records.length>12||data.records.some(p=>!envelope(p)))return err("Cadangan tidak valid.",400);for(const record of data.records)await f4KeyVerify(raw,owner,record,1)}
    }catch{return err("Sesi data lama. Buka kembali halaman.",409)}finally{raw.fill(0)}
  }
  const init=db.prepare("INSERT OR IGNORE INTO private_vault_state(owner) VALUES(?)").bind(owner);
  const op=crypto.randomUUID();
  const guard="owner=? AND generation=? AND version=?";
  const ownOp="EXISTS(SELECT 1 FROM private_vault_state WHERE owner=? AND operation=?)";
  const conflict=()=>err("Data berubah di perangkat lain. Muat ulang sebelum menyimpan.",409);
  if(action==="save"){
    const {part,expectedRevision:rev,iv,ciphertext}=data;
    if(!envelope(data)||!validNumber(rev))return err("Amplop enkripsi tidak valid atau kapasitas bagian penuh.",400);
    // The version claim and the encrypted write are one D1 batch transaction.
    // A failed claim leaves the mutation guard false, including after deletion.
    const root=part==="wallets"?"":" AND EXISTS(SELECT 1 FROM private_vault_parts WHERE owner=? AND part='wallets')";
    const claim=db.prepare("UPDATE private_vault_state SET version=version+1,operation=? WHERE "+guard+" AND COALESCE((SELECT revision FROM private_vault_parts WHERE owner=? AND part=?),0)=?"+root+keyGuard).bind(op,owner,g,v,owner,part,rev,...(root?[owner]:[]),...keyGuardArgs);
    const write=db.prepare("INSERT INTO private_vault_parts(owner,part,revision,iv,ciphertext) SELECT ?,?,?,?,? WHERE "+ownOp+" ON CONFLICT(owner,part) DO UPDATE SET revision=excluded.revision,iv=excluded.iv,ciphertext=excluded.ciphertext,updated_at=CURRENT_TIMESTAMP").bind(owner,part,rev+1,iv,ciphertext,owner,op);
    const [,claimed,written]=await db.batch([init,claim,write]);
    if(Number(claimed.meta?.changes)!==1||Number(written.meta?.changes)!==1)return conflict();
    return out({generation:g,version:v+1},{part,revision:rev+1});
  }
  // Destructive/recovery operations require the current account password, not a second PIN.
  if(typeof data.password!=="string"||!data.password||data.password.length>128)return err("Password diperlukan.",400);
  if(action==="delete"&&data.confirmation!=="HAPUS DATA")return err("Konfirmasi penghapusan tidak valid.",400);
  if(action==="restore"&&(!Array.isArray(data.records)||data.records.length<1||data.records.length>12||new Set(data.records.map(p=>p?.part)).size!==data.records.length||!data.records.some(p=>p?.part==="wallets")||data.records.some(p=>!envelope(p)||Object.keys(p).sort().join(",")!=="ciphertext,iv,part")))return err("Cadangan pemulihan tidak valid atau melebihi 12 bagian.",400);
  // Per-owner throttle, no password in database or logs. No modification of community login counters.
  const now=Math.floor(Date.now()/1000);
  const [,attempt]=await db.batch([init,db.prepare("UPDATE private_vault_state SET reauth_after=? WHERE "+guard+" AND reauth_after<=?").bind(now+30,owner,g,v,now)]);
  if(Number(attempt.meta?.changes)!==1)return err("Data berubah atau pemeriksaan password dibatasi. Coba lagi setelah 30 detik.",429);
  const table=who.role==="donatur"?"donor_accounts":"accounts";
  const account=await env.DB.prepare("SELECT password_hash,password_scheme FROM "+table+" WHERE id=? AND status='aktif'").bind(who.id).first();
  if(!account||account.password_scheme!=="pbkdf2-sha256"||!await verifyPassword(data.password,account.password_hash))return err("Password akun tidak sesuai.",403);
  if(action==="delete"){
    const claim=db.prepare("UPDATE private_vault_state SET generation=generation+1,version=version+1,operation=? WHERE "+guard).bind(op,owner,g,v);
    const del=db.prepare("DELETE FROM private_vault_parts WHERE owner=? AND "+ownOp).bind(owner,owner,op);
    const keyDelete=env.PERSONAL_KEY_MASTER?[db.prepare("DELETE FROM private_vault_keys WHERE owner=? AND "+ownOp).bind(owner,owner,op)]:[];
    const [claimed]=await db.batch([claim,del,...keyDelete]);
    if(Number(claimed.meta?.changes)!==1)return conflict();
    return out({generation:g+1,version:v+1},{deleted:true});
  }
  // Restore only into an empty vault; all parts are inserted together or none are.
  const claim=db.prepare("UPDATE private_vault_state SET version=version+1,operation=? WHERE "+guard+" AND NOT EXISTS(SELECT 1 FROM private_vault_parts WHERE owner=?)"+keyGuard).bind(op,owner,g,v,owner,...keyGuardArgs);
  const writes=data.records.map(p=>db.prepare("INSERT INTO private_vault_parts(owner,part,revision,iv,ciphertext) SELECT ?,?,1,?,? WHERE "+ownOp).bind(owner,p.part,p.iv,p.ciphertext,owner,op));
  const results=await db.batch([claim,...writes]);
  if(Number(results[0].meta?.changes)!==1||results.slice(1).some(x=>Number(x.meta?.changes)!==1))return conflict();
  return out({generation:g,version:v+1},{restored:true});
}

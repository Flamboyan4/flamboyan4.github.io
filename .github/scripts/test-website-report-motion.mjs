import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';

const executablePath=['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox']});
const reportHTML=`<!doctype html><html lang="id"><head><title>Laporan Kas Uji</title><style>
@page{size:A4 portrait;margin:12mm}
body{font:12px/1.35 Arial,sans-serif;color:#172033}
table{border-collapse:collapse;width:100%}th,td{border:3px solid #000;padding:5px}
td:last-child{text-align:right}
</style></head><body><h1>Laporan Kas Uji</h1><p>Desember 2026</p>
<table><thead><tr><th>No</th><th>Keterangan</th><th>Nominal</th></tr></thead><tbody>${Array.from({length:68},(_,i)=>'<tr><td>'+(i+1)+'</td><td>Transaksi '+(i+1)+'</td><td>Rp 60.000</td></tr>').join('')}</tbody><tfoot><tr><td colspan="2">TOTAL</td><td>Rp 4.080.000</td></tr></tfoot></table></body></html>`;
try{
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true,reducedMotion:'reduce'});
 await page.route('**/*',r=>r.request().url().includes('/assets/logo-flamboyan.svg')?r.fulfill({status:200,contentType:'image/svg+xml',body:readFileSync('assets/logo-flamboyan.svg')}):r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head></head><body></body></html>'}));
 await page.goto('https://f4-fixture.invalid/');
 await page.addScriptTag({path:'portal-live/pdf-export.js'});
 await page.evaluate(html=>window.F4PdfEngine.openHTML(html),reportHTML);
 const status=await page.locator('.f4-pdf-info').textContent();
 assert.match(status,/\d+ halaman.*PDF teks/);
 assert.ok(await page.locator('.f4-pdf-page').count()>1);
 const downloadPromise=page.waitForEvent('download');
 await page.locator('.f4-pdf-download').click();
 const download=await downloadPromise;
 const path=await download.path(),raw=readFileSync(path).toString('latin1');
 assert.match(raw,/%F4LayoutVector/);
 assert.match(raw,/\/BaseFont \/Helvetica/);
 assert.match(raw,/\(Rp 4\.080\.000\)/);
 assert.match(raw,/0\.35 w/);
 assert.doesNotMatch(raw,/%F4PDF\n/);
 if(existsSync('/usr/bin/pdftotext')){
  const text=execFileSync('/usr/bin/pdftotext',['-layout',path,'-'],{encoding:'utf8'});
  assert.match(text,/Transaksi 68/);assert.match(text,/Rp 4\.080\.000/);
  assert.match(text,/Mengetahui/);
 }
 console.log('PDF engine: multi-page real text/total, native vector rule and preview.');
 await page.close();
 const motion=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 await motion.setContent('<style>body{font-family:Arial}#sisa-saldo{font-size:28px;line-height:1.2}</style><main><p id="sisa-saldo">—</p><button type="button">Tekan</button></main>');
 await motion.addScriptTag({path:'portal-live/shared-motion.js'});
 await motion.locator('#sisa-saldo').evaluate(n=>{n.textContent='Rp 1.414.500'});
 await motion.waitForFunction(()=>document.querySelector('#sisa-saldo').hasAttribute('data-f4-count-visual'));
 assert.equal(await motion.locator('#sisa-saldo').textContent(),'Rp 1.414.500');
 await motion.locator('#sisa-saldo').evaluate(n=>{n.textContent='Rp ••••••'});
 await motion.waitForFunction(()=>!document.querySelector('#sisa-saldo').hasAttribute('data-f4-count-visual'));
 await motion.locator('#sisa-saldo').evaluate(n=>{n.textContent='Rp 1.500.000'});
 await motion.waitForTimeout(100);
 assert.equal(await motion.locator('#sisa-saldo').getAttribute('data-f4-count-visual'),null);
 await motion.locator('button').hover();await motion.mouse.down();
 assert.ok(await motion.locator('button').evaluate(n=>n.getAnimations().length)>0);
 await motion.mouse.up();
 const stagger=await motion.evaluate(async()=>{
  const host=document.createElement('div');document.querySelector('main').append(host);
  for(let i=0;i<3;i++){const card=document.createElement('div');card.className='f4g-feed-card';card.style.height='40px';card.textContent='Konten '+i;host.append(card)}
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  return Array.from(host.children,n=>n.getAnimations().map(a=>({delay:a.effect.getTiming().delay,frames:a.effect.getKeyframes()})));
 });
 assert.deepEqual(stagger.map(a=>a[0]?.delay),[0,95,190]);
 for(const a of stagger){assert.equal(a.length,1);assert.deepEqual(a[0].frames.map(k=>Number(k.opacity)),[0,1]);assert.notEqual(a[0].frames[0].translate,a[0].frames[1].translate)}
 // A clipped item should wait for the nested scrolling viewport, then enter once.
 await motion.evaluate(()=>{
  const clip=document.createElement('section');clip.id='clip';clip.style.cssText='overflow:auto;height:100px';
  const gap=document.createElement('div');gap.style.height='260px';
  const late=document.createElement('article');late.className='f4g-home-card';late.id='late';late.style.height='60px';
  clip.append(gap,late);document.querySelector('main').append(clip);
 });
 await motion.waitForSelector('#late[data-f4-await-view]',{state:'attached'});
 const late=motion.locator('#late');
 assert.equal(await late.evaluate(n=>n.getAnimations().length),0);
 await motion.locator('#clip').evaluate(n=>n.scrollTop=240);
 await motion.waitForFunction(()=>document.querySelector('#late').getAnimations().length===1);
 await late.evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
 for(const y of [0,240]){
  await motion.locator('#clip').evaluate((n,y)=>n.scrollTop=y,y);
  await motion.waitForTimeout(80);
 }
 assert.equal(await late.evaluate(n=>n.getAnimations().length),0);
 assert.equal(await late.evaluate(n=>getComputedStyle(n).opacity),'1');
 await motion.emulateMedia({reducedMotion:'reduce'});
 await motion.evaluate(()=>{const n=document.createElement('p');n.id='saldo-bulan';n.textContent='Rp 30.000';document.body.append(n)});
 await motion.waitForTimeout(100);
 assert.equal(await motion.locator('#saldo-bulan').getAttribute('data-f4-count-visual'),null);
 console.log('Motion: count-up preserves actual text, mask cancels, no repeat, press and reduced-motion.');
 await motion.close();
 const sheet=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 await sheet.setContent('<style>#modal-cetak-kas{position:fixed;inset:0;display:flex;align-items:flex-end;background:rgba(21,29,43,.54)}#modal-cetak-kas[hidden]{display:none}#modal-cetak-kas>div{height:300px;width:100%;background:white}</style><div id="modal-cetak-kas" hidden><div><button aria-label="Tutup">Tutup</button><p>Laporan kas</p></div></div>');
 await sheet.addStyleTag({path:'portal-live/mobile-bottom-sheets.css'});
 await sheet.addScriptTag({path:'portal-live/mobile-bottom-sheets.js'});
 await sheet.addScriptTag({path:'portal-live/shared-motion.js'});
 const positions=await sheet.evaluate(async()=>{
  const root=document.querySelector('#modal-cetak-kas'),panel=root.firstElementChild;
  root.hidden=false;
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  const animations=panel.getAnimations(),a=animations.find(x=>x.animationName==='f4-sheet-up');
  if(!a)return {names:animations.map(x=>x.animationName)};
  a.pause();
  const sample=t=>{a.currentTime=t;return {y:panel.getBoundingClientRect().top,opacity:getComputedStyle(panel).opacity}};
  const start=sample(0),middle=sample(100),end=sample(380);
  const frames=a.effect.getKeyframes(),timing=a.effect.getTiming();
  a.finish();
  return {start,middle,end,frames,timing,count:animations.length};
 });
 assert.equal(positions.count,1,JSON.stringify(positions));
 assert.ok(positions.start.y-positions.end.y>200,JSON.stringify(positions));
 assert.ok(positions.start.y>positions.middle.y&&positions.middle.y>positions.end.y,JSON.stringify(positions));
 assert.equal(positions.start.opacity,'1');assert.equal(positions.middle.opacity,'1');assert.equal(positions.end.opacity,'1');
 assert.ok(positions.frames.every(k=>k.opacity===undefined));
 assert.equal(positions.timing.duration,380);
 console.log('Bottom sheet: one 380ms full-height slide, monotonic movement, no opacity flash.');
 await sheet.close();
 const loading=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 const entryList=['index.html','agenda/index.html','bank-sampah/index.html','dokumentasi/index.html','keuangan/index.html','laman/index.html','pembukuan/index.html','profil/index.html','rapat/index.html','superadmin/index.html'];
 for(const path of entryList){const html=readFileSync(path,'utf8');assert.match(html,/f4-startup-skeleton/);assert.doesNotMatch(html,/flamboyan-loader\.svg/);assert.match(html,/20261220-motion-skeleton-v2/);}
 await loading.setContent('<body></body>');
 await loading.evaluate(html=>{const doc=new DOMParser().parseFromString(html,'text/html');document.body.replaceChildren(document.importNode(doc.querySelector('.f4-startup-skeleton'),true))},readFileSync('index.html','utf8'));
 await loading.addStyleTag({path:'portal-live/loading-state.css'});
 const skeleton=await loading.evaluate(()=>{const n=document.querySelector('.f4-startup-skeleton'),fill=n.querySelector('.f4-sk-fill');return {width:n.getBoundingClientRect().width,count:n.querySelectorAll('.f4-sk-fill').length,animation:getComputedStyle(fill).animationName,background:getComputedStyle(fill).backgroundImage}});
 assert.ok(skeleton.width>300&&skeleton.count>=10,JSON.stringify(skeleton));
 assert.equal(skeleton.animation,'f4-skeleton-sweep');assert.match(skeleton.background,/linear-gradient/);
 await loading.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await loading.locator('.f4-sk-fill').first().evaluate(n=>getComputedStyle(n).animationName),'none');
 console.log('Skeleton: all 10 shell entries, responsive shimmer, reduced-motion fallback.');
 await loading.close();
 // Read the actual Pembukuan markup and stylesheet, not a substitute UI.
 const reports=await browser.newPage({viewport:{width:390,height:844}});
 const bookHTML=readFileSync('pembukuan/index.html','utf8');
 const bookCSS=readFileSync('portal-live/bookkeeping-grid.css','utf8');
 const bookCode=readFileSync('portal-live/book-content.js','utf8');
 await reports.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:12px;font:14px system-ui}.hidden{display:none}.grid{display:grid}.w-full{width:100%}.text-right{text-align:right}.text-center{text-align:center}button{cursor:pointer}p,h2,h3{margin:0}</style><main></main>');
 await reports.evaluate(html=>{
  const doc=new DOMParser().parseFromString(html,'text/html');
  for(const style of doc.querySelectorAll('style'))if(!style.closest('noscript'))document.head.append(document.importNode(style,true));
  const main=document.querySelector('main'),panel=document.importNode(doc.querySelector('#tab-laporan'),true);
  panel.classList.remove('hidden');main.append(panel);
  const history=document.createElement('div');history.id='tab-riwayat';history.className='hidden';
  const cash=document.importNode(doc.querySelector('#history-kasumum-panel'),true);cash.classList.remove('hidden');history.append(cash);main.append(history);
 },bookHTML);
 await reports.addStyleTag({content:bookCSS});
 await reports.evaluate(src=>{
  const __f4={globals:{document,Number,String,Boolean}};
  const rupiah=n=>'Rp '+Number(n).toLocaleString('id-ID'),esc=s=>String(s??''),histDate=s=>s==='2026-12-01'?'1 Des 2026':s==='2026-12-31'?'31 Des 2026':s;
  const f4CashHumanTitle=x=>x.keterangan,f4SystemIdDetails=()=>'<details class="f4-trans-ref"><summary>Detail pencatatan</summary></details>',f4KasRefreshMonthlyRecap=()=>{};
  const BULAN=['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  eval(src+'\nrenderLaporanKas({labelPeriode:"2026-12-01 s.d. 2026-12-31",ringkasan:{saldoAwal:1481500,debit:350000,kredit:160000,saldoPeriode:190000,saldoAkhir:1671500},rows:[{tanggal:"2026-12-01",keterangan:"Iuran Kas Warga dengan uraian sangat panjang yang harus dipotong secara visual",debit:300000,kredit:0},{tanggal:"2026-12-31",keterangan:"Bantuan warga",debit:0,kredit:150000},{tanggal:"2026-12-31",keterangan:"Koreksi jurnal",debit:50000,kredit:10000},{tanggal:"2026-12-31",keterangan:"Catatan tanpa nominal",debit:0,kredit:0}]});\nf4KasPaintMonthly([]);');
  if(!document.querySelector('#report-kas-tahunan .kas-monthly-empty'))throw Error('Missing monthly empty state');
  eval(src+'\nf4KasPaintMonthly([{namaBulan:"September",tahun:2026,debit:347000,kredit:90000},{bulan:10,tahun:2026,pemasukan:229500,pengeluaran:593000},{bulan:11,tahun:2026,pemasukan:100000,pengeluaran:100000},{bulan:12,tahun:2026,debit:350000,kredit:160000}]);');
 },bookCode.slice(bookCode.indexOf('function f4KasSignedNet'),bookCode.indexOf('/* Rekap per bulan dari jurnal'))+'\n'+bookCode.slice(bookCode.indexOf('function f4KasPaintMonthly'),bookCode.indexOf('function f4KasRefreshMonthlyRecap')));
 assert.match(await reports.locator('#report-kas-subtitle').textContent(),/1 Des 2026 s.d. 31 Des 2026/);
 const titleCheck=await reports.evaluate(()=>{const n=document.querySelector('.report-mobile-title'),chain=[];for(let x=n;x;x=x.parentElement)chain.push([x.tagName,x.id,x.className,getComputedStyle(x).display,getComputedStyle(x).visibility,x.getBoundingClientRect().width,x.getBoundingClientRect().height]);return {width:innerWidth,media:matchMedia('screen and (max-width:767px)').matches,chain}});
 assert.equal(await reports.locator('.report-mobile-title').isVisible(),true,JSON.stringify(titleCheck));
 assert.equal(await reports.locator('#report-kas-title').isVisible(),false);
 assert.equal(await reports.locator('#rep-kas-akhir').textContent(),'Rp 1.671.500');
 assert.equal(await reports.locator('#report-kas-tbody tr').count(),4);
 assert.deepEqual(await reports.locator('#report-kas-tahunan tr').first().locator('th,td').allTextContents(),['Sep 2026','347.000','90.000','+257.000']);
 assert.deepEqual(await reports.locator('#report-kas-tahunan tr').nth(1).locator('th,td').allTextContents(),['Okt 2026','229.500','593.000','-363.500']);
 assert.equal(await reports.locator('#report-kas-tahunan tr').nth(2).locator('.kas-monthly-net').textContent(),'0');
 assert.equal(await reports.locator('#report-kas-tbody .f4-trans-ref').count(),0);
 assert.equal(await reports.locator('#report-kas-tbody tr').first().locator('td').count(),6);
 for(const width of [320,360,390,430]){
  await reports.setViewportSize({width,height:844});
  const layouts=await reports.evaluate(()=>{
   const area=document.querySelector('#report-print-area'),table=document.querySelector('.kas-report-table');
   const cards=[...document.querySelectorAll('.kas-summary-card')].map(n=>n.getBoundingClientRect().toJSON());
   const rows=[...document.querySelectorAll('#report-kas-tbody tr')],row=rows[0],cells=Array.from(row.cells,c=>c.getBoundingClientRect().toJSON());
   const metrics=rows.slice(0,2).map(r=>{
    const description=r.querySelector('.kas-ledger-description'),amount=r.querySelector('.kas-ledger-value'),date=r.cells[1],value=amount.getBoundingClientRect(),desc=description.getBoundingClientRect(),day=date.getBoundingClientRect();
    return {name:desc.toJSON(),amount:value.toJSON(),date:day.toJSON(),row:r.getBoundingClientRect().toJSON(),nameScroll:description.scrollWidth,nameWidth:description.clientWidth,ellipsis:getComputedStyle(description).textOverflow,label:getComputedStyle(amount.parentElement,'::after').content,zeroHidden:getComputedStyle(r.cells[0]).display==='none',balanceHidden:getComputedStyle(r.cells[5]).display==='none'};
   });
   const both=[...rows[2].querySelectorAll('.kas-ledger-value')].map(n=>n.getBoundingClientRect().toJSON());
   const monthly=document.querySelector('.kas-monthly-wrap'),monthTable=monthly.querySelector('table'),total=table.tFoot.rows[0].getBoundingClientRect();
   return {area:area.getBoundingClientRect().width,table:table.getBoundingClientRect().width,scroll:table.scrollWidth,cards,cells,display:getComputedStyle(row).display,metrics,both,monthly:{width:monthly.clientWidth,scroll:monthly.scrollWidth,table:monthTable.getBoundingClientRect().width},totalHeight:total.height};
  });
  assert.ok(layouts.table<=layouts.area+1&&layouts.scroll<=layouts.table+1,JSON.stringify(layouts));
  assert.equal(layouts.display,'grid');
  assert.ok(layouts.cards[2].top<layouts.cards[0].top&&layouts.cards[2].width>layouts.cards[0].width);
  assert.equal(layouts.cards[0].top,layouts.cards[1].top);
  assert.ok(layouts.metrics.every(m=>m.zeroHidden&&m.balanceHidden&&Math.abs((m.name.top+m.name.bottom)/2-(m.amount.top+m.amount.bottom)/2)<=1&&m.date.top>=m.name.bottom-1&&m.amount.left>=m.name.right&&m.row.height<=60),JSON.stringify(layouts.metrics));
  assert.equal(layouts.metrics[0].label,'"Debit"');assert.equal(layouts.metrics[1].label,'"Kredit"');
  assert.equal(layouts.metrics[0].ellipsis,'ellipsis');assert.ok(layouts.metrics[0].nameScroll>layouts.metrics[0].nameWidth);
  assert.equal(layouts.both.length,2);assert.ok(layouts.both[1].top>layouts.both[0].bottom);
  assert.ok(layouts.monthly.scroll<=layouts.monthly.width+1&&layouts.monthly.table<=layouts.monthly.width+1,JSON.stringify(layouts.monthly));
  assert.ok(layouts.totalHeight<=60,JSON.stringify(layouts));
 }
 for(const mode of ['rt','arisan','denda','pinjaman','talangan','tahunan']){
  await reports.evaluate(mode=>{for(const n of document.querySelectorAll('#report-print-area>div'))n.classList.toggle('hidden',n.id!=='report-'+mode+'-panel')},mode);
  const measures=await reports.locator('#report-'+mode+'-panel .report-table-wrap:not(.print-only)').first().evaluate(n=>({width:n.clientWidth,scroll:n.scrollWidth,overflow:getComputedStyle(n).overflowX,heading:getComputedStyle(n.closest('[id$="-panel"]').querySelector('h2')).fontSize}));
  assert.ok(measures.width<=430&&measures.scroll>measures.width&&measures.overflow==='auto',JSON.stringify([mode,measures]));
  assert.equal(measures.heading,'17px');
 }
 await reports.evaluate(()=>{document.querySelector('#tab-laporan').classList.add('hidden');document.querySelector('#tab-riwayat').classList.remove('hidden')});
 assert.equal(await reports.locator('#history-kasumum-panel .book-primary').isVisible(),false);
 assert.equal(await reports.locator('#history-kasumum-panel .book-cash-filters').isVisible(),true);
 await reports.setViewportSize({width:1366,height:844});
 assert.equal(await reports.locator('#history-kasumum-panel .book-primary').isVisible(),true);
 await reports.evaluate(()=>{document.querySelector('#tab-laporan').classList.remove('hidden');document.querySelector('#tab-riwayat').classList.add('hidden');for(const n of document.querySelectorAll('#report-print-area>div'))n.classList.toggle('hidden',n.id!=='report-kas-panel')});
 assert.equal(await reports.locator('#report-kas-title').isVisible(),true);
 assert.equal(await reports.locator('.report-mobile-title').isVisible(),false);
 assert.equal(await reports.locator('#report-kas-tbody tr').first().locator('td').first().isVisible(),true);
 assert.equal(await reports.locator('#report-kas-tbody tr').first().locator('td').last().textContent(),'Rp 1.781.500');
 assert.equal(await reports.locator('#report-kas-tbody tr').first().locator('td').last().isVisible(),true);
 await reports.emulateMedia({media:'print'});
 assert.equal(await reports.locator('#report-kas-title').isVisible(),true);
 assert.equal(await reports.locator('.report-mobile-title').isVisible(),false);
 assert.equal(await reports.locator('#report-kas-tbody tr').first().locator('td').last().isVisible(),true);
 assert.equal(await reports.locator('.kas-monthly-recap').isVisible(),false);
 console.log('Pembukuan reports: two-line mobile ledger aligned at 320–430px, description ellipsis, actual debit/credit values and labels, hidden mobile number/balance, compact period totals and monthly table, desktop/print columns retained, six other tables scroll.');
 await reports.emulateMedia({media:'screen'});
 await reports.setViewportSize({width:390,height:844});
 const inlineCode=readFileSync('portal-live/book-inline.js','utf8');
 const inlineStart=inlineCode.indexOf('window.F4PortalRuntime.define("/pembukuan/index.html#inline-11"');
 const inlineEnd=inlineCode.indexOf('/* Original portal source',inlineStart);
 await reports.evaluate(({html,renderer,action,inline,sheet})=>{
  const doc=new DOMParser().parseFromString(html,'text/html');
  document.querySelector('#tab-laporan').classList.add('hidden');
  const historyPanel=document.querySelector('#tab-riwayat');historyPanel.classList.remove('hidden');
  historyPanel.querySelector('#history-kasumum-panel').classList.add('hidden');
  const iuran=document.importNode(doc.querySelector('#history-iuran-panel'),true);historyPanel.append(iuran);
  const filter=iuran.querySelector('#filter-riwayat');filter.value='SEMUA';
  const __f4={globals:{document,Number,String,Boolean,encodeURIComponent,Set,MutationObserver,requestAnimationFrame,setTimeout,history,Object},window};
  window.receivedActions=[];
  window.F4BookExtras={receipt:id=>window.receivedActions.push(['resi',id])};
  window.bukaEdit=id=>window.receivedActions.push(['edit',id]);
  window.batalkanPembayaran=id=>window.receivedActions.push(['batal',id]);
  window.hapusPembayaran=id=>window.receivedActions.push(['hapus',id]);
  window.bukaKoreksiMigrasi=id=>window.receivedActions.push(['koreksi',id]);
  const IURAN_QUICK_DATA={};
  const DATA={riwayat:[
   {idPembayaran:'test-1',nama:'Pak A',rumah:'A5/41',tanggal:'2 Des 2026',metode:'QRIS',totalDiterima:120000,status:'AKTIF',canEdit:true,canCancel:true,urutanInput:4},
   {idPembayaran:'test-2',nama:'Nama Warga Sangat Panjang untuk Lebar HP',rumah:'A6/05',tanggal:'2 Des 2026',metode:'Cash',totalDiterima:60000,status:'AKTIF',locked:true,canCorrectMigrationDate:true,urutanInput:3},
   {idPembayaran:'test-3',nama:'Pak C',rumah:'A5/32',tanggal:'2 Des 2026',metode:'Mandiri',totalDiterima:20000,status:'AKTIF',jenisPembayaran:'PELUNASAN_KAS',canEdit:true,canCancel:true,urutanInput:2},
   {idPembayaran:'test-4',nama:'Pak D',rumah:'A5/33',tanggal:'2 Des 2026',metode:'Cash',totalDiterima:25000,status:'BATAL',urutanInput:1}
  ]};
  const normRiwayatSearch=s=>s,riwayatResidentInfo=x=>({rumah:x.rumah}),matchRiwayatPeriod=()=>true,historyDateTs=()=>0,histDate=s=>s,rupiah=n=>'Rp '+n.toLocaleString('id-ID'),refreshHistoryIcons=()=>{};
  eval(action+'\n'+renderer+'\nrenderRiwayat()');
  window.F4PortalRuntime={define:(_id,fn)=>fn(__f4)};
  eval(sheet);eval(inline);
 },{html:bookHTML,renderer:bookCode.slice(bookCode.indexOf('function renderRiwayat(){'),bookCode.indexOf('let KOREKSI_MIGRASI_ID')),action:bookCode.slice(bookCode.indexOf('function actionIcon('),bookCode.indexOf('function initRiwayatPeriodFilter(')),inline:inlineCode.slice(inlineStart,inlineEnd),sheet:readFileSync('portal-live/bookkeeping-kas-mobile.js','utf8')});
 const iuranRows=reports.locator('.f4-iuran-history-row');
 assert.equal(await iuranRows.count(),4);
 assert.equal(await reports.locator('#history-iuran-panel .mhistory-cards details').count(),0);
 assert.equal(await iuranRows.first().locator('.f4-iuran-history-meta').textContent(),'A5/41 - 2 Des 2026 - Qris');
 assert.equal(await iuranRows.first().locator('button').count(),3);
 assert.equal(await iuranRows.nth(1).locator('button').count(),2);
 assert.equal(await iuranRows.nth(3).locator('button').count(),1);
 for(const width of [320,360,390,430]){
  await reports.setViewportSize({width,height:844});
  const sizes=await iuranRows.first().evaluate(n=>{
   const rect=sel=>n.querySelector(sel).getBoundingClientRect();
   const name=rect('.f4-iuran-history-name'),amount=rect('.f4-iuran-history-amount'),actions=rect('.f4-iuran-history-actions'),meta=rect('.f4-iuran-history-meta');
   const middle=r=>(r.top+r.bottom)/2;
   return {width:n.clientWidth,scroll:n.scrollWidth,aligned:Math.abs(middle(name)-middle(amount))<=1&&Math.abs(middle(name)-middle(actions))<=1,ordered:name.right<=amount.left&&amount.right<=actions.left,below:meta.top>=actions.bottom-1,metaFull:Math.abs(meta.left-name.left)<=1&&meta.right>=actions.right-1,height:n.getBoundingClientRect().height};
  });
  assert.ok(sizes.scroll<=sizes.width+1&&sizes.aligned&&sizes.ordered&&sizes.below&&sizes.metaFull&&sizes.height<=65,JSON.stringify(sizes));
  const longName=await iuranRows.nth(1).locator('.f4-iuran-history-name').evaluate(n=>({full:n.title,nowrap:getComputedStyle(n).whiteSpace,overflow:getComputedStyle(n).textOverflow}));
  assert.deepEqual(longName,{full:'Nama Warga Sangat Panjang untuk Lebar HP',nowrap:'nowrap',overflow:'ellipsis'});
  const dots=await iuranRows.first().getByRole('button',{name:'Aksi lainnya Pak A'}).locator('circle').evaluateAll(nodes=>nodes.map(c=>[c.getAttribute('cx'),c.getAttribute('cy')]));
  assert.deepEqual(dots,[['12','5'],['12','12'],['12','19']]);
 }
 await iuranRows.first().getByRole('button',{name:'Resi JPG Pak A'}).click();
 await iuranRows.first().getByRole('button',{name:'Edit Pak A'}).click();
 await iuranRows.first().getByRole('button',{name:'Aksi lainnya Pak A'}).click();
 const options=reports.locator('#f4-kas-action-sheet .f4-kas-sheet-option');
 assert.deepEqual(await options.allTextContents(),['Batalkan transaksi','Hapus transaksi']);
 await options.last().click();
 assert.deepEqual(await reports.evaluate(()=>window.receivedActions),[['resi','test-1'],['edit','test-1'],['hapus','test-1']]);
 await reports.waitForTimeout(200);
 await iuranRows.nth(2).getByRole('button',{name:'Aksi lainnya Pak C'}).click();
 assert.deepEqual(await options.allTextContents(),['Batalkan transaksi']);
 await reports.locator('#f4-kas-action-sheet .f4-kas-sheet-close').click();
 await reports.waitForTimeout(200);
 await reports.setViewportSize({width:1366,height:844});
 assert.equal(await iuranRows.first().isVisible(),false);
 const desktopMore=reports.locator('#tbody-riwayat tr').first().locator('[data-iuran-more]');
 assert.deepEqual(await desktopMore.locator('circle').evaluateAll(nodes=>nodes.map(c=>[c.getAttribute('cx'),c.getAttribute('cy')])),[['12','5'],['12','12'],['12','19']]);
 await desktopMore.click();
 assert.deepEqual(await options.allTextContents(),['Batalkan transaksi','Hapus transaksi']);
 await reports.locator('#f4-kas-action-sheet .f4-kas-sheet-close').click();
 console.log('Riwayat iuran: one aligned name/amount/actions row, full-width metadata and vertical dots at 320–430px, real methods, receipt/edit, permission-aware overflow on desktop and mobile; fixture-only deletion dispatch.');
 await reports.close();

 // Report actions, receipt fullscreen and edit form: live source, fake data.
 const controls=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true,reducedMotion:'reduce'});
 await controls.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:12px;font:14px system-ui}.hidden{display:none}.fixed{position:fixed}.inset-0{inset:0}.flex{display:flex}.items-center{align-items:center}.justify-between{justify-content:space-between}.w-full{width:100%}.bg-white{background:white}button{cursor:pointer}h1,p{margin:0}</style><main></main>');
 await controls.evaluate(html=>{
  const doc=new DOMParser().parseFromString(html,'text/html');
  for(const style of doc.querySelectorAll('style'))if(!style.closest('noscript'))document.head.append(document.importNode(style,true));
  document.body.className='f4-direct-book';
  document.querySelector('main').append(document.importNode(doc.querySelector('#page-heading'),true));
  document.body.append(document.importNode(doc.querySelector('#modal-edit'),true));
  document.querySelector('#page-title').textContent='Laporan & Rekap';
  window.testReportActions=[];
  window.loadLaporan=()=>testReportActions.push('load');
  window.printLaporan=()=>testReportActions.push('download');
  window.pilihMenu=()=>testReportActions.push('history');
 },bookHTML);
 for(const css of ['bookkeeping-grid.css','bookkeeping-simple.css','bookkeeping-extras.css','mobile-bottom-sheets.css'])await controls.addStyleTag({path:'portal-live/'+css});
 await controls.evaluate(src=>{
  const __f4={globals:{document},window},bhNode=id=>document.getElementById(id),bookView=n=>n,REPORT_MODE='kas';
  let bookInputRoute='';
  eval(src+'\nwindow.syncReportContext=bookSyncContext;bookSyncContext("laporan")');
 },bookCode.slice(bookCode.indexOf('function bookSyncContext('),bookCode.indexOf('function f4BookInputHistory(')));
 const actionGroup=controls.locator('#book-report-heading-actions');
 for(const width of [320,360,390,430]){
  await controls.setViewportSize({width,height:844});
  const geometry=await controls.locator('#page-heading').evaluate(n=>{
   const a=n.querySelector('#page-title').getBoundingClientRect(),b=n.querySelector('#book-report-heading-actions').getBoundingClientRect(),c=n.querySelector('#book-all-history-shortcut').getBoundingClientRect();
   return {ordered:a.right<=b.left+1&&b.right<=c.left+1,inside:c.right<=window.innerWidth&&a.left>=0,aligned:Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<=2&&Math.abs((b.top+b.bottom-c.top-c.bottom)/2)<=2};
  });
  assert.ok(geometry.ordered&&geometry.inside&&geometry.aligned,JSON.stringify(geometry));
 }
 await actionGroup.getByRole('button',{name:'Muat laporan'}).click();
 await actionGroup.getByRole('button',{name:'Unduh PDF laporan'}).click();
 await controls.locator('#book-all-history-shortcut').click();
 assert.deepEqual(await controls.evaluate(()=>testReportActions),['load','download','history']);
 await controls.evaluate(()=>syncReportContext('home'));
 assert.equal(await actionGroup.isVisible(),false);
 await controls.evaluate(()=>syncReportContext('laporan'));
 await controls.setViewportSize({width:1366,height:844});
 assert.equal(await actionGroup.isVisible(),true);
 await controls.setViewportSize({width:390,height:844});
 await controls.addScriptTag({path:'portal-live/mobile-bottom-sheets.js'});
 const extras=readFileSync('portal-live/bookkeeping-extras.js','utf8');
 await controls.evaluate(({modal,show})=>{
  const __f4={globals:window,window};
  let receiptBlob=null,receiptUrl='',receiptName='';
  eval(modal+'\n'+show+'\nwindow.testIuranReceipt=showReceipt;');
 },{modal:extras.slice(extras.indexOf('function prepareModal('),extras.indexOf('function line(')),show:extras.slice(extras.indexOf('function showReceipt('),extras.indexOf('async function receipt('))});
 await controls.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1600;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,900,1600);
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
  Object.defineProperty(navigator,'share',{configurable:true,value:async x=>{window.sharedFile=x.files[0].name}});
  testIuranReceipt({blob:await new Promise(r=>canvas.toBlob(r,'image/jpeg')),name:'fixture-iuran.jpg',width:900,height:1600});
 });
 const receipt=controls.locator('#f4-book-receipt-modal');
 async function checkFullscreen(panel,actions){
  for(const width of [320,390,430]){
   await controls.setViewportSize({width,height:844});
   const bounds=await panel.boundingBox();
   assert.ok(bounds&&bounds.x===0&&bounds.y===0&&Math.abs(bounds.width-width)<=1&&Math.abs(bounds.height-844)<=1,JSON.stringify(bounds));
   assert.equal(await panel.locator('.f4-sheet-grab,.f4-sheet-handle').count(),0);
   assert.equal(await panel.evaluate(n=>n.classList.contains('f4-sheet-draggable')),false);
   assert.equal(await actions.locator('button').count(),2);
   assert.equal(await actions.getByText('PDF',{exact:true}).count(),0);
  }
 }
 await checkFullscreen(receipt.locator('.f4-book-receipt-panel'),receipt.locator('.f4-book-receipt-actions'));
 await receipt.getByRole('button',{name:'Bagikan Resi'}).click();
 assert.equal(await controls.evaluate(()=>sharedFile),'fixture-iuran.jpg');
 const iuranDownload=controls.waitForEvent('download');
 await receipt.getByRole('button',{name:'Unduh resi JPG'}).click();
 assert.equal((await iuranDownload).suggestedFilename(),'fixture-iuran.jpg');
 await receipt.getByRole('button',{name:'Tutup resi'}).click();
 assert.equal(await receipt.isVisible(),false);
 await controls.evaluate(()=>{window.F4PortalRuntime={define:(_id,fn)=>fn({globals:window,window})}});
 await controls.addScriptTag({path:'portal-live/transaction-receipts.js'});
 await controls.evaluate(()=>F4TransactionReceipt.open({scope:'book',id:'fixture-kas',amount:150000,title:'Bukti transaksi',status:'TERCATAT'}));
 const txn=controls.locator('#f4-book-tx-receipt-dialog');
 await checkFullscreen(txn.locator('.f4-tx-card'),txn.locator('.f4-tx-actions'));
 await txn.getByRole('button',{name:'Bagikan Resi'}).click();
 assert.equal(await controls.evaluate(()=>sharedFile),'Resi-Pembukuan-fixture-kas.jpg');
 const txnDownload=controls.waitForEvent('download');
 await txn.getByRole('button',{name:'Unduh resi JPG'}).click();
 assert.equal((await txnDownload).suggestedFilename(),'Resi-Pembukuan-fixture-kas.jpg');
 await controls.keyboard.press('Escape');
 assert.equal(await txn.isVisible(),false);
 await controls.evaluate(()=>F4TransactionReceipt.open({scope:'bank',id:'fixture-bank',amount:10000,title:'Bukti transaksi',status:'TERCATAT'}));
 const bankReceipt=controls.locator('#f4-tx-receipt-dialog');
 await checkFullscreen(bankReceipt.locator('.f4-tx-card'),bankReceipt.locator('.f4-tx-actions'));
 await bankReceipt.getByRole('button',{name:'Bagikan Resi'}).click();
 assert.equal(await controls.evaluate(()=>sharedFile),'Resi-BankSampah-fixture-bank.jpg');
 const bankDownload=controls.waitForEvent('download');
 await bankReceipt.getByRole('button',{name:'Unduh resi JPG'}).click();
 assert.equal((await bankDownload).suggestedFilename(),'Resi-BankSampah-fixture-bank.jpg');
 await bankReceipt.getByRole('button',{name:'Tutup',exact:true}).click();
 await controls.evaluate(()=>{
  document.querySelector('#modal-edit').classList.remove('hidden');
  document.querySelector('#edit-tanggal').value='2026-12-02';
  window.savedEdits=0;window.simpanEdit=e=>{e.preventDefault();window.savedEdits++};
  window.tutupEdit=()=>document.querySelector('#modal-edit').classList.add('hidden');
 });
 const edit=controls.locator('#modal-edit'),save=edit.locator('#btn-edit-save');
 assert.equal(await edit.getByText('Batal',{exact:true}).count(),0);
 assert.equal(await edit.locator('#f4-book-edit-form #btn-edit-save').count(),1);
 const saveGeometry=await save.evaluate(n=>{
  const b=n.getBoundingClientRect(),f=n.form.getBoundingClientRect(),note=n.form.querySelector('.f4-book-edit-note').getBoundingClientRect();
  return {centered:Math.abs((b.left+b.right-f.left-f.right)/2)<2,nearNote:b.top-note.bottom<55&&b.top>=note.bottom};
 });
 assert.ok(saveGeometry.centered&&saveGeometry.nearNote,JSON.stringify(saveGeometry));
 await save.click();
 assert.equal(await controls.evaluate(()=>savedEdits),1);
 await edit.getByRole('button',{name:'Tutup',exact:true}).click();
 await edit.waitFor({state:'hidden',timeout:2000});
 assert.equal(await edit.isVisible(),false);
 await controls.close();
 console.log('Report header: icon actions and history aligned at 320–430px; actual receipt JPG share/download and fullscreen for both book types; bank retains PDF; edit save centered inside form.');

 // Only the Portal Utama action rail may expose QRIS and suggestions.
 // Use the real shared component and access policy with synthetic sessions.
 const rail=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await rail.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><main id="rail-test-target" style="height:1200px;padding:24px">Konten portal</main>');
 await rail.addStyleTag({path:'portal-live/direct-shell.css'});
 const shell=readFileSync('portal-live/direct-shell.js','utf8');
 await rail.evaluate(({component,access})=>{
  const el=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n};
  const mobileFrame=matchMedia('(max-width:1023px)'),shellScroll={y:120,element:()=>document.scrollingElement,scrollTo:()=>{}};
  const residentKeys=['finance','agenda','profile'];
  let activePortalKey='portal',role='public',session=null,sessionCheckCompleted=true;
  window.F4Pdf={close(){}};
  eval(access+'\n'+component+'\nwindow.setRailRoute=(key,next)=>{activePortalKey=key;role=next;session=next==="public"?null:{account:{id:"fixture-"+next}};residentTools.syncRole(next);document.dispatchEvent(new CustomEvent("f4:portal-changed",{detail:{key}}));};');
 },{component:shell.slice(shell.indexOf('const residentTools=(()=>{'),shell.indexOf('// The persistent navbar owns its own menu state')),access:shell.slice(shell.indexOf('function canAccessPortal('),shell.indexOf('function updatePortalChrome('))});
 const railState=()=>rail.evaluate(()=>{
  const root=document.querySelector('#f4-resident-tools'),edge=document.querySelector('#f4-resident-edge'),saran=document.querySelector('#f4-resident-saran-tab'),panel=document.querySelector('#f4-resident-pay-panel'),dialog=document.querySelector('#f4-resident-feedback'),top=document.querySelector('#f4-resident-top');
  return {edge:edge.hidden,saran:saran.hidden,edgeDisplay:getComputedStyle(edge).display,saranDisplay:getComputedStyle(saran).display,panel:panel.hidden,dialog:dialog.open,top:top.hidden,root:root.hidden,saranTab:saran.tabIndex,paymentTab:edge.querySelector('button').tabIndex};
 });
 for(const role of ['public','warga','admin','superadmin','donatur']){
  await rail.evaluate(role=>setRailRoute('portal',role),role);
  assert.equal(await rail.evaluate(()=>F4ResidentTools.openPayment()),true,role);
  let state=await railState();
  assert.equal(state.edge,false,role);assert.equal(state.saran,false,role);assert.equal(state.panel,false,role);
  for(const key of ['bank','book','superadmin','finance','agenda','profile','rapat','dokumentasi','cms','donor']){
   await rail.evaluate(({key,role})=>setRailRoute(key,role),{key,role});
   state=await railState();
   assert.ok(state.edge&&state.saran&&state.edgeDisplay==='none'&&state.saranDisplay==='none'&&state.panel&&!state.dialog&&state.saranTab===-1&&state.paymentTab===-1,JSON.stringify({role,key,state}));
   assert.equal(await rail.evaluate(()=>F4ResidentTools.openPayment()),false,key);
  }
  await rail.evaluate(role=>setRailRoute('portal',role),role);
  assert.equal(await rail.evaluate(()=>F4ResidentTools.openPayment()),true);
 }
 await rail.evaluate(()=>{setRailRoute('portal','superadmin');F4ResidentTools.openPayment()});
 await rail.locator('#f4-resident-saran-tab').click();
 assert.equal((await railState()).dialog,true);
 await rail.evaluate(()=>setRailRoute('book','superadmin'));
 assert.equal((await railState()).dialog,false);
 assert.equal((await railState()).top,true);
 await rail.setViewportSize({width:1366,height:844});
 await rail.locator('#rail-test-target').click({position:{x:100,y:40}});
 let desk=await railState();
 assert.ok(desk.edge&&desk.saran&&!desk.top);
 assert.equal(await rail.locator('#f4-resident-top').getAttribute('tabindex'),'0');
 await rail.evaluate(()=>setRailRoute('portal','superadmin'));
 assert.equal(await rail.evaluate(()=>F4ResidentTools.openPayment()),true);
 await rail.close();
 console.log('Floating QRIS and Saran: Portal Utama only for five role fixtures, all other routes hidden, payment/suggestion close on SPA switch, desktop scroll-to-top retained.');

 // Native navigation bar follows the platform default, while page theme and splash remain white.
 const manifest=JSON.parse(readFileSync('manifest.webmanifest','utf8'));
 assert.equal(Object.hasOwn(manifest,'theme_color'),false);assert.equal(manifest.background_color,'#FFFFFF');assert.equal(manifest.display,'standalone');
 for(const entry of [...entryList,'donatur/index.html','pribadi/index.html']){
  const html=readFileSync(entry,'utf8');
  assert.deepEqual(html.match(/<meta name="theme-color" content="[^"]+">/g),['<meta name="theme-color" content="#FFFFFF">'],entry);
 }
 const home=await browser.newPage({viewport:{width:390,height:844}});
 await home.route('**/*',r=>r.abort());
 await home.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}.hidden,[hidden]{display:none!important}.w-full{width:100%}</style>');
 await home.evaluate(html=>{
  const doc=new DOMParser().parseFromString(html,'text/html');
  const main=doc.getElementById('f4-portal-home-main');
  main.querySelectorAll('script,iframe,video,audio').forEach(n=>n.remove());
  main.querySelectorAll('img,source').forEach(n=>{n.removeAttribute('src');n.removeAttribute('srcset')});
  document.body.append(document.importNode(main,true));
 },readFileSync('index.html','utf8'));
 await home.addStyleTag({path:'portal-live/home-base.css'});
 await home.addStyleTag({path:'portal-live/resident-finance-ui.css'});
 await home.evaluate(source=>{
  const init=new Function('document',source+'return (site)=>{cmsActiveSite=site;cmsHomeLayout(site)}');
  window.syncHome=init(document);
  window.syncHome(null);
 },shell.slice(shell.indexOf('const cmsMenuRegistry='),shell.indexOf('function cmsSchedulePresentation()')));
 const homeLayout=()=>home.evaluate(()=>{
  const banner=document.getElementById('f4-home-banner'),cash=document.getElementById('keuangan'),pub=document.getElementById('f4-public-cash'),main=document.getElementById('f4-portal-home-main');
  const card=document.getElementById('f4-cash-summary-slides'),activity=document.getElementById('f4-private-transactions'),slider=document.getElementById('banner-slider-container');
  const b=slider.getBoundingClientRect();
  return {unique:document.querySelectorAll('#f4-home-banner').length,first:main.firstElementChild.id,parent:banner.parentElement.id,privateParent:banner.parentElement===cash.querySelector('.f4-cash-overview'),previous:banner.previousElementSibling?.className,next:banner.nextElementSibling?.id,pubFirst:pub.compareDocumentPosition(banner)&Node.DOCUMENT_POSITION_FOLLOWING,cardBottom:card.getBoundingClientRect().bottom,bannerTop:b.top,bannerBottom:b.bottom,activityTop:activity.getBoundingClientRect().top,ratio:b.width/b.height,left:b.left,right:b.right,width:innerWidth};
 });
 for(const width of [320,390,430]){
  await home.setViewportSize({width,height:844});
  await home.evaluate(()=>{const cash=document.getElementById('keuangan');cash.hidden=false;cash.classList.remove('hidden');document.getElementById('f4-public-cash').hidden=true;syncHome(null)});
  let l=await homeLayout();
  assert.ok(l.unique===1&&l.privateParent&&l.next==='f4-private-transactions'&&l.previous.includes('f4-home-slide-nav'),JSON.stringify(l));
  assert.ok(l.cardBottom<=l.bannerTop+1&&l.bannerBottom<=l.activityTop+1,JSON.stringify(l));
  assert.ok(Math.abs(l.ratio-3.2)<.05&&l.left>=-1&&l.right<=l.width+1,JSON.stringify(l));
  await home.evaluate(()=>{const cash=document.getElementById('keuangan');cash.hidden=true;cash.classList.add('hidden');document.getElementById('f4-public-cash').hidden=false;syncHome(null)});
  l=await homeLayout();
  assert.ok(l.unique===1&&l.parent==='f4-portal-home-main'&&l.first==='f4-public-cash'&&l.pubFirst,JSON.stringify(l));
 }
 await home.evaluate(()=>{const cash=document.getElementById('keuangan');cash.hidden=false;cash.classList.remove('hidden');document.getElementById('f4-public-cash').hidden=true;syncHome(null)});
 await home.setViewportSize({width:1366,height:844});
 await home.evaluate(()=>syncHome(null));
 assert.equal((await homeLayout()).first,'f4-home-banner');
 assert.equal((await homeLayout()).parent,'f4-portal-home-main');
 await home.evaluate(()=>syncHome({homeOrder:['agenda','banner','cash','arisan','projects','stories','chat']}));
 assert.equal((await homeLayout()).first,'rencana');
 await home.close();
 console.log('PWA: neutral native theme, white page chrome on all entry pages; phone cash summary > banner > transactions, public and signed-in layouts, desktop Studio order preserved.');
}finally{await browser.close()}

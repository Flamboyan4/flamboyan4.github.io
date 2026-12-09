import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const read=p=>readFileSync(p,'utf8');
const html=read('pembukuan/index.html');
const code=read('portal-live/book-content.js');
const css=read('portal-live/bookkeeping-grid.css');
const dock=read('portal-live/shared-mobile-dock.js');
const shell=read('portal-live/direct-shell.js');
const start=html.indexOf('    <div id="tab-home"');
const end=html.indexOf('    <div id="tab-monitor"',start);
assert.ok(start>=0&&end>start);
const markup=html.slice(start,end).replace('tab-panel hidden','tab-panel');
const a=code.indexOf('let bhSequence=0'),b=code.indexOf('let f4BookRouteInitialized',a);
assert.ok(a>=0&&b>a);
const homeCode=code.slice(a,b);
const executablePath=['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:800}});
 await page.setContent('<style>*{box-sizing:border-box}body{margin:0;padding:12px;font:14px system-ui}button{font:inherit;background:transparent;border:0;padding:0;cursor:pointer}h2,p{margin:0}'+css.slice(css.indexOf('/* Beranda Pembukuan — owner khusus'))+'</style><main>'+markup+'</main>');
 await page.evaluate(({homeCode})=>{
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const __f4={globals:{document,Date,fetch:async url=>({ok:true,json:async()=>url.includes('treasury')?{confirmed:true,balances:[{fund_id:'kas_rt',amount_rp:100000},{fund_id:'kas_rt',amount_rp:25000},{fund_id:'other',amount_rp:999}]}:{firstMonth:'2026-01',records:[{due:{IURAN_BULANAN:100,ARISAN:60},paid:{IURAN_BULANAN:100}},{id:'p1',nama:'Warga Sebagian',rumah:'A5/1',due:{IURAN_BULANAN:100,ARISAN:60},paid:{IURAN_BULANAN:30,ARISAN:60}},{id:'p2',nama:'Warga Belum',rumah:'A5/2',due:{IURAN_BULANAN:100},paid:{}},{due:{A:0},paid:{}},{due:{A:100},paid:{},review:true}]}}),lucide:{createIcons(){}}},window};
  const DATA={config:{TANGGAL_SETOR_RT:10}},BULAN=['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'],BATCH_SCRIPT_URL='test';
  const rupiah=n=>'Rp '+Number(n).toLocaleString('id-ID'),historyDateTs=d=>Date.parse(d),histDate=d=>d,f4CashHumanTitle=x=>x.keterangan;
  const jsonp=async (_,p)=>({status:'success',data:p.action==='laporankas'?{ringkasan:{debit:15000,kredit:3000}}:p.action==='datatransaksikas'?[{status:'AKTIF',debit:15000,kredit:0,tanggal:today,idTransaksi:'test-1',keterangan:'Kas Lorong'},{status:'BATAL',debit:20000,kredit:0,tanggal:today,idTransaksi:'cancelled',keterangan:'Batal'}]:{ringkasan:{nominalBelum:20000,totalSisa:0}}});
  function pilihMenu(route,options){window.clicked={route,options}}
  function pilihWargaIuran(){window.selectedPayer=document.getElementById('inp-warga').value}
  const select=document.createElement('select');select.id='inp-warga';select.hidden=true;select.add(new Option('Warga Sebagian','p1'));select.add(new Option('Warga Belum','p2'));document.body.append(select);
  eval(homeCode+'\nwindow.homeReady=()=>{bhInit();return bhLoad()};');
 },{homeCode});
 await page.evaluate(()=>window.homeReady());
 assert.equal(await page.locator('#bh-balance').textContent(),'Rp •••••••');
 await page.locator('#bh-eye').click();
 assert.equal(await page.locator('#bh-balance').textContent(),'Rp 125.000');
 assert.equal(await page.locator('#bh-in').textContent(),'Rp 15.000');
 assert.equal(await page.locator('#bh-out').textContent(),'Rp 3.000');
 for(const k of ['settled','partial','unpaid'])assert.equal(await page.locator('#bh-'+k).textContent(),'1');
 assert.equal(await page.locator('.bh-due-row').count(),2);
 assert.equal(await page.locator('#bh-due-total').textContent(),'Rp 170');
 assert.equal(await page.locator('.bh-due-row').first().locator('strong').first().textContent(),'Warga Sebagian');
 assert.equal(await page.locator('#bh-due-more').isVisible(),false);
 await page.locator('.bh-due-pay').nth(1).click();
 assert.equal(await page.evaluate(()=>window.selectedPayer),'p2');
 assert.equal(await page.evaluate(()=>window.clicked.route),'input');
 assert.equal(await page.locator('.bh-recent-row').count(),1);
 await page.locator('.bh-recent-row').click();
 assert.deepEqual(await page.evaluate(()=>window.clicked),{route:'riwayat',options:{historyType:'kasumum',scope:'all',all:true,search:'test-1'}});
 assert.equal(await page.locator('#bh-arisan-settled').textContent(),'1');
 assert.equal(await page.locator('#bh-arisan-unpaid').textContent(),'1');
 for(const width of [320,360,390,430,1366]){
  await page.setViewportSize({width,height:800});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
 }
 await page.evaluate(()=>document.documentElement.dataset.f4Shell='book');
 await page.addScriptTag({content:dock});
 await page.evaluate(()=>{window.F4MobileDock.setPortal('book');window.F4MobileDock.update('superadmin');window.F4MobileDock.bind(key=>window.dockClick=key)});
 const keys=()=>page.locator('#f4-direct-dock>[data-dock-key]').evaluateAll(items=>items.map(x=>x.dataset.dockKey));
 const expected=['home','bank','input','book','superadmin'];
 assert.deepEqual(await keys(),expected);
 assert.equal(await page.locator('[data-dock-key="book"] .f4-direct-dock-label').textContent(),'Buku Kas');
 assert.equal(await page.locator('[data-dock-key="book"] svg').count(),1);
 await page.evaluate(()=>{window.savedDockButtons=[...document.querySelectorAll('#f4-direct-dock>[data-dock-key]')]});
 for(const portal of ['portal','bank','superadmin','book']){
  await page.evaluate(p=>window.F4MobileDock.setPortal(p),portal);
  assert.deepEqual(await keys(),expected);
  assert.ok(await page.evaluate(()=>window.savedDockButtons.every((b,i)=>b===document.querySelectorAll('#f4-direct-dock>[data-dock-key]')[i])));
 }
 await page.locator('[data-dock-key="book"]').click();
 assert.equal(await page.evaluate(()=>window.dockClick),'book');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('f4-shared-book-route',{detail:'home'})));
 assert.equal(await page.locator('[data-dock-key="book"]').getAttribute('aria-current'),'page');
 assert.ok(shell.includes("if(key==='book'){openBookRoute('home');return;}"));
 assert.ok(shell.includes("if(portal==='book'){openBookRoute('input');return;}"));
 assert.ok(shell.includes("void navigatePortal(paths.portal);return;"));

 const routeStart=code.indexOf('let f4BookRouteInitialized'),routeEnd=code.indexOf('function initHistoryBatchFilters',routeStart);
 assert.ok(routeStart>=0&&routeEnd>routeStart);
 const navStart=html.indexOf('<div id="book-context-nav"'),navEnd=html.indexOf('<div id="group-nav-dataacuan"',navStart);
 const pickerStart=html.indexOf('<select id="f4-history-type"'),pickerEnd=html.indexOf('</select>',pickerStart)+9;
 const simple=read('portal-live/bookkeeping-simple.css');
 const routePage=await browser.newPage({viewport:{width:390,height:800}});
 const navMarkup=html.slice(navStart,navEnd);
 const headingMarkup=html.slice(html.indexOf('<section id="page-heading"'),html.indexOf('<div id="status-box"'));
 const viewPanels=['home','monitor','input','transaksi','kas','pinjaman','talangan','denda','laporan','dashboard','rumah','warga','config','importbulk'].map(id=>'<div id="tab-'+id+'" class="tab-panel hidden"></div>').join('');
 const historyPanels=['iuran','kasumum','batch','pinjaman','talangan','denda'].map(id=>'<section id="history-'+id+'-panel" class="hidden"></section>').join('');
 await routePage.setContent('<style>.hidden{display:none}.tab-panel:not(.hidden){min-height:1px}'+simple+css+'</style><main>'+headingMarkup+'<section class="f4-book-workspace">'+navMarkup+'<div id="group-nav-dataacuan" class="hidden"></div>'+viewPanels+'<div id="tab-riwayat" class="tab-panel hidden"><div class="mb-4"><div id="book-history-picker" class="f4-book-filter-picker">'+html.slice(pickerStart,pickerEnd)+'</div></div>'+historyPanels+'</div><input id="trx-jenis"><input id="cari-trx-kas"><select id="filter-trx-kas"><option>AKTIF</option></select><div id="iuran-confirmation" hidden></div></section></main>');
 await routePage.evaluate(()=>document.body.classList.add('f4-direct-book'));
 await routePage.evaluate(({routeCode})=>{
  let url=new URL('https://flamboyan4.web.id/pembukuan/');
  const fakeLoc={get href(){return url.href},get search(){return url.search}};
  const hist={state:{},pushState(_,__,path){url=new URL(path,url)},replaceState(_,__,path){url=new URL(path,url)}};
  window.fullPortalLoads=0;
  const __f4={globals:{document,URL,location:fakeLoc,history:hist,CustomEvent,F4PortalNavigation:{beginView(){window.fullPortalLoads++;return 1},endView(){window.fullPortalLoads++}}},window:{dispatchEvent:e=>window.dispatchEvent(e),scrollTo(){},F4PaymentMonitor:{open(){}}},expose(){}};
  const bhNode=id=>document.getElementById(id),bhText=(id,v)=>{if(bhNode(id))bhNode(id).textContent=v};
  function f4IuranPeriodNotice(){} function f4CloseIuranConfirmation(){} function f4ClearInputNotices(){} function bhLoad(){} function tutupMenu(){}
  let bhVisible=false,KAS_LOADED=true,REPORT_MODE='kas';
  function initTransaksiKasUi(){setJenisKas('Pemasukan')} function setJenisKas(v){bhNode('trx-jenis').value=v}
  function renderPembukuanKas(){} function initPinjamanUi(){} function initTalanganUi(){} function initDendaUi(){}
  function bookSetCashFilter(){} function loadPinjaman(){} function loadTalangan(){} function loadDenda(){} function loadRiwayat(){} function loadRiwayatKas(){} function muatRiwayatBatch(){} function initLaporanUi(){} function loadLaporan(){}
  eval(routeCode+'\nwindow.route=(...args)=>pilihMenu(...args);window.inputHistory=()=>f4BookInputHistory();window.pilihMenu=pilihMenu;window.f4BookInputHistory=f4BookInputHistory;');
 },{routeCode:code.slice(routeStart,routeEnd)});
 const visible=async id=>routePage.locator('#'+id).isVisible();
 await routePage.evaluate(()=>window.route('inputdata'));
 assert.ok(await visible('tab-input'),'legacy input resolves to iuran form');assert.ok(await visible('book-head-input'),'input tabs visible');assert.ok(await visible('book-input-history'));assert.ok(!(await visible('book-all-history-shortcut')));assert.ok(!(await visible('book-context-nav')));assert.ok(!(await visible('book-cash-nav')),'cash tabs hidden in input');
 await routePage.evaluate(()=>window.route('transaksi',{cashKind:'Pengeluaran'}));
 assert.ok(await visible('tab-transaksi'));assert.equal(await routePage.locator('#book-head-input [data-head-key="transaksi"]').getAttribute('aria-current'),'page');
 for(const kind of ['denda','pinjaman','talangan']){await routePage.evaluate(kind=>window.route(kind),kind);assert.ok(await visible('book-head-input'));assert.equal(await routePage.locator('#book-input-more-label').textContent(),kind[0].toUpperCase()+kind.slice(1));assert.equal(await routePage.locator('[data-input-extra="'+kind+'"]').getAttribute('aria-current'),'page');}
 await routePage.evaluate(()=>window.route('transaksi',{cashKind:'Pengeluaran'}));
 await routePage.locator('#book-input-history').click();
 assert.ok(!(await visible('book-cash-nav')));assert.ok(await visible('book-history-picker'));
 await routePage.evaluate(()=>window.route('kas'));assert.ok(await visible('tab-kas'));assert.ok(await visible('book-cash-nav'));
 await routePage.locator('[data-book-view="riwayat:batch"]').click();assert.ok(await visible('tab-riwayat'));assert.ok(!(await visible('book-history-picker')));
 await routePage.evaluate(()=>window.route('monitor'));
 assert.ok(await visible('book-iuran-nav'));await routePage.locator('[data-book-view="riwayat:iuran"]').click();assert.ok(await visible('book-iuran-nav'));
 for(const kind of ['iuran','kasumum','batch','pinjaman','talangan','denda']){
  await routePage.evaluate(kind=>window.route('riwayat',{scope:'all',historyType:kind}),kind);
  assert.ok(await visible('book-history-picker'));assert.equal(await routePage.locator('#f4-history-type').inputValue(),kind);
 }
 await routePage.setViewportSize({width:1366,height:800});await routePage.evaluate(()=>window.route('riwayat',{historyType:'batch',scope:'cash'}));assert.ok(!(await visible('book-history-picker')));
 await routePage.evaluate(()=>window.route('input'));
 assert.ok(await visible('book-head-input'));assert.ok(!(await visible('book-context-nav')));
 assert.equal(await routePage.locator('[data-head-key="input"]').getAttribute('aria-current'),'page');
 await routePage.locator('#book-head-input [data-head-key="denda"]').click();
 assert.ok(await visible('tab-denda'));assert.equal(await routePage.locator('#book-head-input [data-head-key="denda"]').getAttribute('aria-current'),'page');
 await routePage.evaluate(()=>window.route('riwayat',{scope:'all',historyType:'kasumum'}));
 assert.ok(await visible('book-head-history'));assert.ok(!(await visible('book-history-picker')));assert.ok(!(await visible('book-head-cash')));
 await routePage.evaluate(()=>window.route('kas'));
 assert.ok(await visible('book-head-cash'));assert.equal(await routePage.locator('#book-head-cash button').count(),2);
 await routePage.evaluate(()=>window.route('laporan'));
 assert.ok(await visible('book-head-report'));assert.equal(await routePage.locator('#book-head-report button').count(),7);
 assert.equal(await routePage.evaluate(()=>window.fullPortalLoads),0,'Internal tabs must never activate the global portal loader');
 await routePage.close();

 const filterStart=code.indexOf("let bookCashFilter='all'"),filterEnd=code.indexOf('async function batalkanTransaksiKas',filterStart);
 assert.ok(filterStart>=0&&filterEnd>filterStart);
 const filterPage=await browser.newPage();
 await filterPage.setContent('<div><button data-cash-filter="all">Semua</button><button data-cash-filter="in">Pemasukan</button><button data-cash-filter="out">Pengeluaran</button></div><input id="cari-trx-kas"><select id="filter-trx-kas"><option>AKTIF</option></select><div id="history-kas-period-info"></div><table><tbody id="tbody-riwayat-kas"></tbody></table>');
 await filterPage.evaluate(source=>{
  const __f4={globals:{document,Array,Number},window:{f4KasAllPeriods:true}},RIWAYAT_KAS=[{idTransaksi:'in-1',tanggal:'2026-12-01',kategori:'Kas',keterangan:'Penerimaan',debit:10000,kredit:0,status:'AKTIF'},{idTransaksi:'out-1',tanggal:'2026-12-02',kategori:'Sosial',keterangan:'Pengeluaran',debit:0,kredit:5000,status:'AKTIF'}];
  const rupiah=n=>'Rp '+n,historyDateTs=Date.parse,histDate=x=>x,esc=x=>x,f4CashHumanTitle=x=>x.keterangan,f4SystemIdDetails=()=>'',f4ResiAction=()=>'',refreshHistoryIcons=()=>{};
  eval(source+'\nwindow.applyCashFilter=v=>{bookSetCashFilter(v);renderRiwayatKas()}');
 },code.slice(filterStart,filterEnd));
 for(const [kind,expected] of [['all',2],['in',1],['out',1]]){await filterPage.evaluate(v=>window.applyCashFilter(v),kind);assert.equal(await filterPage.locator('#tbody-riwayat-kas tr').count(),expected);assert.equal(await filterPage.locator('[data-cash-filter="'+kind+'"]').getAttribute('aria-pressed'),'true');if(kind!=='all')assert.ok((await filterPage.locator('#tbody-riwayat-kas').textContent()).includes(kind==='in'?'Penerimaan':'Pengeluaran'))}
 await filterPage.close();

 const modePage=await browser.newPage({viewport:{width:1366,height:800}});
 const modeCssStart=html.indexOf('@media(min-width:1024px){\n    main{padding-top:1.15rem}');
 const modeCssEnd=html.indexOf('</style>',modeCssStart);
 assert.ok(modeCssStart>=0&&modeCssEnd>modeCssStart);
 const modeCss=html.slice(modeCssStart,modeCssEnd);
 const loanMarkup=html.slice(html.indexOf('<div id="tab-pinjaman"'),html.indexOf('<div id="tab-talangan"')).replace('tab-panel hidden','tab-panel');
 const fineMarkup=html.slice(html.indexOf('<div id="tab-denda"'),html.indexOf('<div id="tab-laporan"')).replace('tab-panel hidden','tab-panel');
 await modePage.setContent('<style>*{box-sizing:border-box}.hidden{display:none}'+modeCss+css+'</style>'+loanMarkup+fineMarkup);
 await modePage.evaluate(src=>{
  const __f4={globals:{document},window:{}};
  const DENDA_LOADED=true;
  function previewPinjaman(){} function renderDendaBayarOptions(){} function previewBayarDenda(){}
  eval(src+'\nwindow.loanMode=setLoanMode;window.fineMode=setModeDenda;');
 },code.slice(code.indexOf('const f4InputStatusIds='),code.indexOf('function f4InputReceiptParty('))+'\n'+code.slice(code.indexOf('function setLoanMode('),code.indexOf('function initPinjamanUi('))+'\n'+code.slice(code.indexOf('function setModeDenda('),code.indexOf('async function loadDenda(')));
 for(const [a,b,method,firstMode] of [['loan-form-buat','loan-form-bayar','loanMode','buat'],['denda-panel-catat','denda-panel-bayar','fineMode','catat']]){
   const left=modePage.locator('#'+a),right=modePage.locator('#'+b);
   await modePage.evaluate(({method,firstMode})=>window[method](firstMode),{method,firstMode});
   assert.ok(await left.isVisible());assert.ok(await right.isVisible());
   assert.equal(await right.evaluate(e=>e.inert),true);
   assert.ok((await right.boundingBox()).x>(await left.boundingBox()).x);
   await modePage.evaluate(method=>window[method]('bayar'),method);
   assert.equal(await left.evaluate(e=>e.inert),true);
   assert.equal(await right.evaluate(e=>e.inert),false);
   const prefix=method==='loanMode'?'#tab-pinjaman':'#tab-denda';
   const modes=modePage.locator(prefix+' .trx-mode button');
   assert.equal(await modes.nth(0).getAttribute('aria-pressed'),'false');
   assert.equal(await modes.nth(1).getAttribute('aria-pressed'),'true');
   const l=await modes.nth(0).boundingBox(),r=await modes.nth(1).boundingBox();
   assert.ok(l&&r&&Math.abs(l.y-r.y)<1&&Math.abs(l.height-r.height)<1&&l.height===40);
   await modePage.setViewportSize({width:390,height:800});
   assert.ok(!(await left.isVisible()));assert.ok(await right.isVisible());
   await modePage.setViewportSize({width:1366,height:800});
 }
 await modePage.close();

 // Allocation summary: reconcile exact amounts and keep four funds on one row.
 const allocationPage=await browser.newPage({viewport:{width:390,height:800}});
 const allocationStart=html.indexOf('<section id="iuran-quick-summary"'),allocationEnd=html.indexOf('</section>',allocationStart)+10;
 assert.ok(allocationStart>=0&&allocationEnd>allocationStart);
 await allocationPage.setContent('<style>*{box-sizing:border-box}body{margin:0;padding:12px;font:14px system-ui}'+css+'</style><main id="tab-riwayat">'+html.slice(allocationStart,allocationEnd)+'</main>');
 await allocationPage.evaluate(source=>{
   const __f4={globals:{document},window:{UPR:{state:()=>({level:'month',from:'2026-12',to:'2026-12'})}}};
   const DATA={riwayat:[
    {status:'AKTIF',alokasi:[{jenis:'IURAN_BULANAN',tahun:2026,bulan:12,nominal:25000},{jenis:'KEBERSIHAN',tahun:2026,bulan:12,nominal:25000},{jenis:'KAS_LORONG',tahun:2026,bulan:12,nominal:10000},{jenis:'ARISAN',tahun:2026,bulan:12,nominal:60000},{jenis:'ARISAN',tahun:2026,bulan:11,nominal:60000}]},
    {status:'BATAL',alokasi:[{jenis:'KEBERSIHAN',tahun:2026,bulan:12,nominal:25000}]}
   ]};
   const rupiah=n=>'Rp '+Number(n).toLocaleString('id-ID'),f4IuranPeriodDisplay=s=>s,iuranQuickPeriodLabel=()=>'',matchRiwayatPeriod=()=>true;
   let IURAN_QUICK_DATA=null;
   eval(source+'\nwindow.renderSummary=renderIuranQuickSummary;');
 },code.slice(code.indexOf('function f4RebuildQuickSummaryFromPaymentAllocations('),code.indexOf('async function loadIuranQuickSummary(')));
 const totals={totalMasuk:120000,setoranRT:50000,kasLorong:10000,arisan:60000,cash:60000,qris:60000,mandiri:0,selisih:0};
 await allocationPage.evaluate(totals=>window.renderSummary({totals,labelPeriode:'Desember 2026'}),totals);
 assert.equal(await allocationPage.locator('#iq-rt').textContent(),'Rp 25.000');
 assert.equal(await allocationPage.locator('#iq-cleaning').textContent(),'Rp 25.000');
 assert.equal(await allocationPage.locator('#iq-kas').textContent(),'Rp 10.000');
 assert.equal(await allocationPage.locator('#iq-arisan').textContent(),'Rp 60.000');
 assert.ok(!(await allocationPage.locator('#iq-selisih-card').isVisible()));
 assert.ok(!(await allocationPage.locator('#iq-data-note').isVisible()));
 for(const width of [320,390,1366]){
   await allocationPage.setViewportSize({width,height:800});
   const rects=await allocationPage.locator('.iq-allocation-row>div').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().top));
   assert.ok(rects.every(y=>Math.abs(y-rects[0])<1),'four allocation columns at '+width);
   assert.ok(await allocationPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await allocationPage.evaluate(totals=>window.renderSummary({totals:{...totals,totalMasuk:125000,selisih:5000}}),totals);
 assert.equal(await allocationPage.locator('#iq-cleaning').textContent(),'—');
 assert.equal(await allocationPage.locator('#iq-rt').textContent(),'—');
 assert.ok(await allocationPage.locator('#iq-data-note').isVisible());
 assert.ok(await allocationPage.locator('#iq-selisih-card').isVisible());
 await allocationPage.close();

 // Cash input: separate forms, equal segmented-control geometry and isolated payloads.
 const cashPage=await browser.newPage({viewport:{width:1366,height:800}});
 const cashMarkup=html.slice(html.indexOf('<div id="tab-transaksi"'),html.indexOf('<div id="tab-kas"')).replace('tab-panel hidden','tab-panel');
 await cashPage.setContent('<style>*{box-sizing:border-box}.hidden{display:none}body{margin:0;padding:16px;font:14px system-ui}button,input,select{font:inherit}.field{width:100%}.field+label{display:none}'+css+'</style>'+cashMarkup);
 await cashPage.evaluate(src=>{
   const __f4={globals:{document,Date,Number,String,Error,Event},window};
   const BULAN=['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'],BATCH_SCRIPT_URL='fixture';
   window.cashWrites=[];
   const jsonp=async(_url,payload)=>{window.cashWrites.push(payload);return {status:'success'}};
   const loadRiwayatKas=async()=>{};
   eval(src+'\nwindow.initCash=initTransaksiKasUi;window.setJenisKas=setJenisKas;window.simpanTransaksiKas=simpanTransaksiKas;window.formatNominalInput=formatNominalInput;');
   window.initCash();
 },code.slice(code.indexOf('const KATEGORI_PEMASUKAN='),code.indexOf('function histKasMsg(')));
 const inForm=cashPage.locator('#form-transaksi-kas'),outForm=cashPage.locator('#form-transaksi-kas-out');
 assert.ok(await inForm.isVisible()&&await outForm.isVisible());
 assert.equal(await inForm.evaluate(e=>e.inert),false);
 assert.equal(await outForm.evaluate(e=>e.inert),true);
 const inRect=await inForm.boundingBox(),outRect=await outForm.boundingBox();
 assert.ok(outRect.x>=inRect.x+inRect.width);
 assert.equal(await cashPage.locator('#trx-metode-out').inputValue(),'');
 assert.ok(await cashPage.locator('#btn-trx-simpan').isDisabled());
 assert.deepEqual(await cashPage.locator('#trx-kategori option').evaluateAll(es=>es.map(e=>e.value)),['','Donasi','Dana Kebersihan RT','Dana CSR','Dana RT']);
 await cashPage.evaluate(()=>{for(const [id,value] of Object.entries({'trx-nominal':'12.000','trx-keterangan':'Dana CSR','trx-kategori':'Dana CSR','trx-tanggal':'2026-11-29','trx-nominal-out':'5.000','trx-keterangan-out':'Beli alat','trx-kategori-out':'Operasional'})){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change',{bubbles:true}))}});
 assert.ok(await cashPage.locator('#btn-trx-simpan').isDisabled(),'method is mandatory');
 await cashPage.evaluate(()=>window.simpanTransaksiKas({target:document.getElementById('btn-trx-simpan-out'),preventDefault(){}}));
 assert.equal(await cashPage.evaluate(()=>window.cashWrites.length),0,'inactive form must not save');
 await cashPage.locator('#btn-jenis-pengeluaran').click();
 assert.equal(await inForm.evaluate(e=>e.inert),true);
 assert.equal(await outForm.evaluate(e=>e.inert),false);
 assert.ok(await cashPage.locator('#btn-trx-simpan-out').isDisabled());
 await outForm.locator('[data-trx-method="Cash"]').click();
 assert.ok(await cashPage.locator('#btn-trx-simpan-out').isEnabled());
 await cashPage.evaluate(()=>window.simpanTransaksiKas({target:document.getElementById('btn-trx-simpan-out'),preventDefault(){}}));
 assert.equal(await cashPage.locator('#trx-nominal').inputValue(),'12.000');
 await cashPage.locator('#btn-jenis-pemasukan').click();
 await inForm.locator('[data-trx-method="QRIS"]').click();
 assert.ok(await cashPage.locator('#btn-trx-simpan').isEnabled());
 await cashPage.evaluate(()=>window.simpanTransaksiKas({target:document.getElementById('btn-trx-simpan'),preventDefault(){}}));
 assert.deepEqual(await cashPage.evaluate(()=>window.cashWrites.map(({jenis,nominal,metode})=>({jenis,nominal,metode}))),[{jenis:'Pengeluaran',nominal:'5000',metode:'Cash'},{jenis:'Pemasukan',nominal:'12000',metode:'QRIS'}]);
 assert.equal(await cashPage.evaluate(()=>window.cashWrites[1].periode),'Nov 2026');
 assert.equal(await cashPage.evaluate(()=>window.cashWrites[1].kategori),'Dana CSR');
 assert.ok(await cashPage.locator('#btn-trx-simpan').isDisabled());
 await cashPage.setViewportSize({width:390,height:800});
 assert.ok(await inForm.isVisible()&&!(await outForm.isVisible()));
 const inMode=cashPage.locator('#btn-jenis-pemasukan'),outMode=cashPage.locator('#btn-jenis-pengeluaran');
 await outMode.click();
 assert.ok(!(await inForm.isVisible())&&await outForm.isVisible());
 const m1=await inMode.boundingBox(),m2=await outMode.boundingBox();
 assert.ok(Math.abs(m1.y-m2.y)<1&&Math.abs(m1.height-m2.height)<1,'mode buttons must align');
 assert.equal(await outMode.getAttribute('aria-pressed'),'true');
 await cashPage.close();

 // Exercise actual shared dropdown UI with touch viewport and real browser history.
 const pickerPage=await browser.newPage({viewport:{width:390,height:800},isMobile:true,hasTouch:true});
 await pickerPage.route('https://book-fixture.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+read('portal-live/portal-native-controls.css')+'</style><body class="f4-direct-book"><main><select class="field" id="book-input-kind" data-f4-route-picker="1" aria-label="Jenis input"><option value="input">Iuran warga</option><option value="denda">Denda</option></select><select class="field" id="f4-history-type" data-f4-route-picker="1" aria-label="Jenis riwayat"><option value="iuran">Iuran</option><option value="kasumum">Transaksi Kas</option></select><select id="inp-bulan" hidden data-no-custom="1"><option>Desember</option></select></main></body>'}));
 await pickerPage.goto('https://book-fixture.test/pembukuan/?halaman=input');
 await pickerPage.evaluate(()=>{window.F4PortalRuntime={define(_id,factory){factory({window,globals:window,cleanup(){}})}};for(const field of document.querySelectorAll('[data-f4-route-picker]'))field.addEventListener('change',()=>{const u=new URL(location.href);u.searchParams.set('halaman',field.id==='book-input-kind'?field.value:'riwayat');if(field.id==='f4-history-type')u.searchParams.set('jenis',field.value);history.pushState({route:true},'',u);});});
 await pickerPage.addScriptTag({content:read('portal-live/native-controls.js')});
 assert.equal(await pickerPage.locator('#book-input-kind.f4-modern-native-hidden').count(),1);
 assert.equal(await pickerPage.locator('#f4-history-type.f4-modern-native-hidden').count(),1);
 assert.equal(await pickerPage.locator('#inp-bulan.f4-modern-native-hidden').count(),0);
 const inputTrigger=pickerPage.locator('#book-input-kind + .f4-control-trigger');
 await inputTrigger.click();
 assert.ok(await pickerPage.locator('.f4-book-select-popover').isVisible());
 assert.equal(await inputTrigger.locator('svg').count(),1);
 await pickerPage.getByRole('listbox').getByRole('option',{name:'Denda',exact:true}).click();
 await pickerPage.waitForURL('**/pembukuan/?halaman=denda');
 assert.equal(await pickerPage.locator('.f4-control-overlay').count(),0);
 assert.equal(await inputTrigger.locator('.f4-control-value').textContent(),'Denda');
 assert.equal(await pickerPage.evaluate(()=>!!history.state?.f4PickerEntry),false);
 await pickerPage.locator('#f4-history-type + .f4-control-trigger').click();
 await pickerPage.getByRole('listbox').getByRole('option',{name:'Transaksi Kas',exact:true}).click();
 await pickerPage.waitForURL('**/pembukuan/?halaman=riwayat&jenis=kasumum');
 assert.equal(await pickerPage.locator('.f4-control-overlay').count(),0);
 await pickerPage.goBack();
 assert.ok(pickerPage.url().endsWith('?halaman=denda'));
 await pickerPage.close();
 // Regression: long resident list must never cover its own anchor, including near the bottom.
 for(const [width,height] of [[1366,728],[390,800],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  await page.route('https://picker-anchor.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+read('portal-live/portal-native-controls.css')+' body{margin:0} #fixture{position:absolute;left:20px;right:20px;top:120px;max-width:470px} #f4-direct-dock{position:fixed;bottom:0;left:0;right:0;height:64px;background:white}</style><body><div id="fixture"><select id="pm-payer" aria-label="Nama warga"><option value="">Semua warga</option>'+Array.from({length:34},(_,i)=>'<option value="'+i+'">Warga '+i+' • A5/'+(i+1)+'</option>').join('')+'</select></div><div id="f4-direct-dock"></div></body>'}));
  await page.goto('https://picker-anchor.test/');
  await page.evaluate(()=>{window.F4PortalRuntime={define(_id,factory){factory({window,globals:window,cleanup(){}})}}});
  await page.addScriptTag({content:read('portal-live/native-controls.js')});
  const trigger=page.locator('#pm-payer + .f4-control-trigger');
  for(const nearBottom of [false,true]){
   await page.locator('#fixture').evaluate((el,bottom)=>{el.style.top=bottom?'calc(100vh - 125px)':'120px'},nearBottom);
   await trigger.click();
   const panel=page.locator('.f4-book-select-popover');
   await panel.waitFor({state:'visible'});
   const t=await trigger.boundingBox(),p=await panel.boundingBox();
   assert.ok(t&&p);
   assert.ok(p.width>=t.width-1,'dropdown at least field width');
   assert.ok(Math.abs(p.x-t.x)<=1,'left edge aligned');
   assert.equal(await panel.getAttribute('data-placement'),'below','dropdown always opens downward');
   assert.ok(Math.abs(p.y-(t.y+t.height)-3)<=1,'dropdown stays 3px below field, even near bottom');
   assert.ok(p.height>0,'dropdown has visible space');
   assert.ok(p.y>=0&&p.y+p.height<=height-64+1,'dropdown stays above dock');
   assert.equal(await trigger.getAttribute('aria-expanded'),'true');
   await page.keyboard.press('Escape');
   await panel.waitFor({state:'detached'});
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
  }
  await page.close();
 }
 console.log('BOOK_HOME_BROWSER_FIXTURE_OK');
}finally{await browser.close()}

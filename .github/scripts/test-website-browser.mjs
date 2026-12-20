import {chromium} from 'playwright-core';
import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1366,height:800}});
const files=['website-studio.js','website-renderer.js','website-studio.css','website-live-editor.js'];
let data=[],lastPayload=null;
const defaults={title:'Flamboyan 4',description:'',nav:['beranda','keuangan','kalender','projek','komentar','dokumentasi','inventaris'].map(key=>({key,label:'',visible:true}))};
try{
 await page.route('https://flamboyan4.web.id/**',route=>{
  const name=new URL(route.request().url()).pathname.split('/').at(-1);
  if(files.includes(name))return route.fulfill({contentType:name.endsWith('.css')?'text/css':'application/javascript',body:readFileSync('portal-live/'+name,'utf8')});
  if(name==='site-dialog.js')return route.fulfill({contentType:'application/javascript',body:'export const confirmDialog=async()=>true;'});
  if(new URL(route.request().url()).searchParams.get('f4studio')==='preview')return route.fulfill({contentType:'text/html',body:'<body><script>window.previewRoutes=[];window.F4StudioPreview={ready:()=>true,navigate:async path=>{window.previewRoutes.push(path);return true}};window.parent.postMessage({type:"f4:studio-ready"},location.origin)</script></body>'});
  return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/portal-live/website-studio.css"><main id="studio" class="f4-cms"></main>'});
 });
 await page.goto('https://flamboyan4.web.id/');
 await page.evaluate(async defaults=>{
  window.cmsEntries=[];window.cmsWrites=[];
  const {mountStudio}=await import('/portal-live/website-studio.js');
  await mountStudio(document.querySelector('#studio'),{send:async(url,options={})=>{
   if(url.endsWith('/api/v2/gallery')){
    window.galleryReads=(window.galleryReads||0)+1;
    if(window.galleryReads===1)throw Error('temporary network');
    return {ok:true,albums:[{id:'a',title:'Kerja bakti'},{id:'b',title:'Kegiatan warga'}],suppressedDriveIds:['suppressed'],photos:[
     {id:'p1',albumId:'a',driveId:'photo123',url:'https://lh3.googleusercontent.com/d/photo123',status:'ditinjau',caption:'Foto gapura'},
     {id:'p2',albumId:'b',driveId:'photo456',url:'https://lh3.googleusercontent.com/d/photo456',status:'baru',caption:'Foto taman'},
     {id:'p3',albumId:'a',driveId:'suppressed',url:'https://lh3.googleusercontent.com/d/suppressed',status:'baru',caption:'Foto tersembunyi'},
     {id:'p4',albumId:'a',driveId:'private',url:'https://lh3.googleusercontent.com/d/private',status:'ditolak',caption:'Foto ditolak'},
     {id:'p5',albumId:'a',driveId:'unsafe',url:'https://example.invalid/d/unsafe',status:'baru',caption:'Foto asing'},
     {id:'p6',albumId:'a',driveId:'r2:00000000-0000-0000-0000-000000000001',url:'https://api.flamboyan4.web.id/api/v2/gallery/image/r2%3A00000000-0000-0000-0000-000000000001',status:'baru',caption:'Foto R2'}
    ]};
   }
   if(url.includes('/public/'))return {ok:true,agenda:[{title:'Agenda dinamis',starts_on:'2026-12-05',description:'Deskripsi agenda',location:'Balai warga',status:'terjadwal',saldoRp:987654321},{title:'Agenda kedua'}]};
   if(options.method==='POST'){
    const p=JSON.parse(options.body);window.cmsWrites.push(p);
    const previous=window.cmsEntries.find(x=>x.id===p.id);
    const entry={id:p.id,kind:p.id==='site'?'site':'page',revision:(previous?.revision||0)+1,draft:p.value,published:p.action==='publish'?p.value:p.action==='unpublish'?null:previous?.published||null,updatedAt:'2026-12-03'};
    window.cmsEntries=window.cmsEntries.filter(x=>x.id!==p.id).concat(entry);return {entry};
   }
   if(url.includes('?id='))return {entry:window.cmsEntries.find(x=>x.id===new URL(url).searchParams.get('id')),versions:[]};
   return {entries:window.cmsEntries,siteDefault:defaults};
  }});
 },defaults);
 await page.getByRole('button',{name:'Laman baru'}).click();
 await page.getByRole('textbox',{name:'Judul laman',exact:true}).fill('Informasi Lingkungan');
 await page.getByRole('button',{name:'Tambah Teks',exact:true}).click();
 await page.getByRole('textbox',{name:'Isi teks'}).fill('<img src=x onerror=alert(1)>Konten uji');
 assert.equal(await page.locator('.f4-cms-preview-frame img').count(),0);
 assert.ok((await page.locator('.f4-cms-preview-frame').textContent()).includes('Konten uji'));
 await page.getByText('Gaya blok',{exact:true}).click();
 await page.getByRole('spinbutton',{name:'Padding (px)'}).fill('12');
 assert.equal(await page.locator('.f4-cms-preview-frame [data-cms-block="0"]').evaluate(n=>n.style.getPropertyValue('--cms-style-padding')),'12px');
 await page.getByText('Tambah blok dari library',{exact:true}).click();
 await page.getByRole('button',{name:'Tambah Agenda kegiatan',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.f4-cms-preview-frame')?.textContent.includes('Agenda dinamis'));
 const binding=page.locator('.f4-cms-binding').first();
 await binding.getByRole('combobox',{name:'Jumlah data'}).selectOption('1');
 await binding.getByRole('combobox',{name:'Tampilan data'}).selectOption('grid');
 await binding.getByRole('checkbox',{name:'Deskripsi',exact:true}).uncheck();
 await binding.getByRole('checkbox',{name:'Lokasi',exact:true}).check();
 const modulePreview=page.locator('.f4-cms-preview-frame .f4-cms-module-list').first();
 await modulePreview.getByText('Lokasi: Balai warga',{exact:true}).waitFor();
 assert.equal(await modulePreview.getAttribute('data-layout'),'grid');
 assert.equal(await modulePreview.locator('article').count(),1);
 assert.ok(!(await modulePreview.textContent()).includes('Deskripsi agenda'));
 assert.ok(!(await modulePreview.textContent()).includes('987654321'));

 await page.getByText('Tambah blok dari library',{exact:true}).click();
 await page.getByRole('button',{name:'Tambah Perkembangan Bank Sampah',exact:true}).click();
 assert.equal(await page.getByRole('combobox',{name:'Sumber data'}).last().inputValue(),'bank-progress');
 await page.getByRole('button',{name:'Hapus blok',exact:true}).last().click();
 await page.getByText('Tambah blok dari library',{exact:true}).click();
 await page.getByRole('button',{name:'Tambah Gambar',exact:true}).click();
 await page.getByText('Pilih dari galeri publik',{exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.f4-cms-assets')?.textContent.includes('Galeri gagal dimuat'));
 await page.getByRole('button',{name:'Muat ulang galeri'}).click();
 await page.getByRole('button',{name:'Pilih Foto gapura',exact:true}).waitFor();
 assert.equal(await page.locator('.f4-cms-asset').count(),3);
 await page.getByRole('combobox',{name:'Filter album'}).selectOption('b');
 assert.equal(await page.locator('.f4-cms-asset').count(),1);
 await page.getByRole('combobox',{name:'Filter album'}).selectOption('');
 await page.getByRole('textbox',{name:'Cari foto atau album'}).fill('gapura');
 assert.equal(await page.locator('.f4-cms-asset').count(),1);
 await page.getByRole('button',{name:'Pilih Foto gapura',exact:true}).click();
 assert.equal(await page.getByRole('textbox',{name:'Tautan gambar HTTPS'}).inputValue(),'https://lh3.googleusercontent.com/d/photo123');
 assert.equal(await page.locator('.f4-cms-preview-frame figure img').getAttribute('src'),'https://lh3.googleusercontent.com/d/photo123');
 await page.getByRole('textbox',{name:'Keterangan gambar'}).fill('Gapura lingkungan');
 assert.equal(await page.locator('.f4-cms-preview-frame figure img').getAttribute('alt'),'Gapura lingkungan');
 assert.equal(await page.evaluate(()=>window.cmsWrites.length),0);
 await page.getByRole('checkbox',{name:'Tampilkan pada menu Portal Utama'}).check();
 await page.getByRole('button',{name:'Simpan draf'}).click();
 await page.waitForFunction(()=>window.cmsEntries[0]?.revision===1);
 assert.equal(await page.evaluate(()=>window.cmsEntries[0].published),null);
 assert.deepEqual(await page.evaluate(()=>window.cmsEntries[0].draft.blocks.map(b=>[b.type,b.module??null])),[['text',null],['module','agenda'],['image',null]]);
 assert.deepEqual(await page.evaluate(()=>window.cmsEntries[0].draft.blocks[1].binding),{limit:1,layout:'grid',fields:['date','location']});
 assert.equal(await page.evaluate(()=>window.cmsEntries[0].draft.blocks[2].url),'https://lh3.googleusercontent.com/d/photo123');
 await page.getByRole('button',{name:'Publikasikan'}).click();
 await page.waitForFunction(()=>window.cmsEntries[0]?.published?.title==='Informasi Lingkungan');
 await page.getByRole('button',{name:'Semua laman'}).click();
 await page.getByRole('tab',{name:'Menu',exact:true}).click();
 // Site menu entry now launches the shared native workspace.
 await page.getByRole('tab',{name:'Editor visual'}).click();
 assert.equal(await page.locator('iframe').count(),0);
 await page.evaluate(()=>{
  window.F4LiveStudio={open:async({site,revision,mode})=>{
   const fixture=document.createElement('section');fixture.id='live-original';fixture.dataset.f4StudioComponent='cash-private';fixture.innerHTML='<button id="live-action">Transaksi</button><section data-f4-studio-component="cash">Kas publik</section><section data-f4-studio-component="book-payments">Pembayaran</section><section data-f4-studio-component="bank-admin-balance">Saldo pengelola</section><section data-f4-studio-component="sa-accounts-panel">Akun</section>';document.body.append(fixture);
   window.liveClicks=0;fixture.querySelector('button').onclick=()=>window.liveClicks++;
   const {mountLiveEditor}=await import('/portal-live/website-live-editor.js');
   const editor=mountLiveEditor({site,revision,initialMode:mode,bridge:{allowed:()=>true,current:()=> 'portal',menus:()=>({book:{label:'Pembukuan',groups:[{label:'Menu',items:[['home','Beranda'],['monitor','Iuran'],['inputdata','Input Data'],['bookcash','Batch Kas'],['laporan','Laporan & Rekap']]},{label:'Lainnya',items:[['riwayat','Semua riwayat'],['dataacuan','Data Acuan']]}]}}),navigate:async path=>{window.liveRoute=path;return true},apply:next=>{window.liveDraft=structuredClone(next);return true},persist:async(action,value,rev)=>{window.liveSaved=structuredClone(value);return {draft:structuredClone(value),revision:rev+1}},finish:async()=>fixture.remove()}});
   await editor.start();
  }};
 });
 await page.getByRole('button',{name:'Mulai edit langsung'}).click();
 await page.waitForFunction(()=>window.liveRoute==='/');
 await page.getByRole('combobox',{name:'Portal yang diedit'}).selectOption('bank');
 await page.waitForFunction(()=>window.liveRoute==='/bank-sampah/');
 await page.getByRole('slider',{name:'Lebar konten PC'}).fill('1040');
 assert.equal(await page.evaluate(()=>window.liveDraft.design.bank.contentWidth),1040);
 await page.getByRole('checkbox',{name:'Terapkan ke semua portal'}).check();
 await page.getByRole('slider',{name:'Lebar konten PC'}).fill('1100');
 assert.equal(await page.evaluate(()=>window.liveDraft.design.global.contentWidth),1100);
 await page.evaluate(()=>document.querySelector('#live-action').click());
 assert.equal(await page.evaluate(()=>window.liveClicks),0);
 await page.getByRole('slider',{name:'Padding',exact:true}).fill('12');
 assert.equal(await page.evaluate(()=>window.liveDraft.components['cash-private'].padding),12);
 await page.getByRole('button',{name:'Simpan draf',exact:true}).last().click();
 await page.getByRole('button',{name:'Tutup',exact:true}).click();
 assert.equal(await page.locator('.f4-live-studio').count(),0);
 console.log('CMS_LIVE_EDITOR_NATIVE_DOM_SCOPE_NO_IFRAME_OK');
 await page.getByRole('tab',{name:'Susunan'}).click();
 await page.getByRole('button',{name:'Mulai edit langsung'}).click();
 await page.waitForFunction(()=>document.querySelector('.f4-live-order'));
 const layoutEditor=page.locator('.f4-live-studio');
 await layoutEditor.getByRole('button',{name:'Naik Ringkasan kas publik'}).click();
 assert.equal(await page.evaluate(()=>window.liveDraft.homeOrder[0]),'cash');
 await layoutEditor.getByRole('button',{name:'Urungkan',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.liveDraft.homeOrder??null),null);
 await layoutEditor.getByRole('button',{name:'Ulangi',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.liveDraft.homeOrder[0]),'cash');
 await layoutEditor.getByRole('button',{name:'Simpan draf'}).click();
 await layoutEditor.getByRole('button',{name:'Tutup'}).click();
 await page.getByRole('tab',{name:'Menu',exact:true}).click();
 await page.getByRole('button',{name:'Mulai edit langsung'}).click();
 const menuEditor=page.locator('.f4-live-studio');
 await menuEditor.getByRole('combobox',{name:'Area navigasi'}).selectOption('book');
 await menuEditor.getByRole('textbox',{name:'Nama Iuran',exact:true}).fill('Pantau Iuran');
 await menuEditor.getByRole('button',{name:'Naik Iuran'}).click();
 await menuEditor.getByRole('combobox',{name:'Ikon Iuran'}).selectOption('cash');
 await menuEditor.getByRole('button',{name:'Simpan draf'}).click();
 await menuEditor.getByRole('button',{name:'Tutup'}).click();
 assert.equal(await page.evaluate(()=>window.liveSaved.menus.book[0].key),'monitor');
 assert.equal(await page.evaluate(()=>window.liveSaved.menus.book[0].label),'Pantau Iuran');
 await page.getByRole('tab',{name:'Komponen',exact:true}).click();
 await page.getByRole('button',{name:'Mulai edit langsung'}).click();
 const componentEditor=page.locator('.f4-live-studio');
 await componentEditor.getByRole('combobox',{name:'Komponen halaman'}).selectOption('cash');
 await componentEditor.getByRole('slider',{name:'Padding',exact:true}).fill('12');
 await componentEditor.getByRole('combobox',{name:'Portal yang diedit'}).selectOption('book');
 await componentEditor.getByRole('combobox',{name:'Komponen halaman'}).selectOption('book-payments');
 await componentEditor.getByRole('slider',{name:'Padding',exact:true}).fill('16');
 await componentEditor.getByRole('combobox',{name:'Portal yang diedit'}).selectOption('bank');
 await componentEditor.getByRole('combobox',{name:'Komponen halaman'}).selectOption('bank-admin-balance');
 await componentEditor.getByRole('slider',{name:'Sudut',exact:true}).fill('12');
 await componentEditor.getByRole('combobox',{name:'Portal yang diedit'}).selectOption('superadmin');
 await componentEditor.getByRole('combobox',{name:'Komponen halaman'}).selectOption('sa-accounts-panel');
 await componentEditor.getByRole('slider',{name:'Padding',exact:true}).fill('10');
 await componentEditor.getByRole('button',{name:'Simpan draf'}).click();
 await componentEditor.getByRole('button',{name:'Tutup'}).click();
 assert.equal(await page.evaluate(()=>window.liveSaved.components.cash.padding),12);
 assert.deepEqual(await page.evaluate(()=>{const c=window.liveSaved.components;return [c['book-payments'].padding,c['bank-admin-balance'].radius,c['sa-accounts-panel'].padding]}),[16,12,10]);
 await page.getByRole('tab',{name:'PDF',exact:true}).click();
 await page.getByRole('combobox',{name:'Margin laporan'}).selectOption('26');
 await page.evaluate(()=>{window.F4Pdf={openHTML:(html,options)=>window.testReport=options}});
 await page.getByRole('button',{name:'Buat contoh PDF'}).click();
 assert.equal(await page.evaluate(()=>window.testReport.reportDesign.margin),26);
 await page.getByRole('button',{name:'Simpan draf'}).click();
 await page.waitForFunction(()=>window.cmsEntries.find(x=>x.id==='site')?.draft?.report?.margin===26);
 // Native workspace's component persistence is covered above and by the actual-shell browser test.

 await page.setViewportSize({width:390,height:780});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const shell=readFileSync('portal-live/direct-shell.js','utf8');
 const fields=shell.slice(shell.indexOf('const cmsDesignFields='),shell.indexOf('const cmsPreviewMode='));
 const apply=shell.slice(shell.indexOf('function applyCmsDesign('),shell.indexOf('async function refreshCmsDesign('));
 const result=await page.evaluate(({fields,apply})=>{
  const test=new Function('document',fields+'let activePortalKey="bank";'+apply+'return {apply:applyCmsDesign,scope:k=>activePortalKey=k}');
  const engine=test(document);const count=document.querySelectorAll('style,link[rel=stylesheet]').length;
  engine.apply({global:{contentWidth:1100},bank:{primary:'#43A047'}});
  const style=document.documentElement.style;
  if(style.getPropertyValue('--f4-studio-primary')!=='#43A047')return false;
  engine.scope('book');engine.apply({global:{contentWidth:1120},bank:{primary:'#43A047'}});
  if(style.getPropertyValue('--f4-studio-primary')!==''||style.getPropertyValue('--f4-studio-content-width')!=='1120px')return false;
  for(let i=0;i<20;i++)engine.apply({global:{controlRadius:10+i%10}});
  engine.apply({});
  return document.querySelectorAll('style,link[rel=stylesheet]').length===count&&[...style].every(k=>!k.startsWith('--f4-studio-'));
 },{fields,apply});
 assert.equal(result,true);
 const presentation=shell.slice(shell.indexOf('const cmsMenuRegistry='),shell.indexOf('function cmsSchedulePresentation()'));
 const navigationResult=await page.evaluate(source=>{
  const d=document.createElement('div');d.innerHTML='<div id="side-drawer"><div class="f4-book-menu-list"><button data-menu-group="home"><span>Beranda</span></button><button data-menu-group="monitor"><i></i><span>Iuran</span></button><div>Lainnya</div><button data-menu-group="riwayat"><span>Riwayat</span></button></div></div><main id="f4-portal-home-main"><section><div id="banner-slider-container"></div></section><section id="f4-public-cash"></section><section id="keuangan"></section><section id="rencana"></section><section id="arisan"></section><section id="projek"></section><section id="cerita-warga"></section><section id="komentar-warga"></section></main>';
  document.body.append(d);
  const apply=new Function('document',source+'return cmsApplyPresentation')(document);
  const nav=d.querySelector('.f4-book-menu-list'),main=d.querySelector('main'),original=nav.querySelector('[data-menu-group="monitor"]');let clicked=0;original.onclick=()=>clicked++;
  apply({menus:{book:[{key:'monitor',label:'Pantau Iuran',icon:'cash'},{key:'home',label:''}]},components:{cash:{padding:12,background:'#ffffff'},'cash-private':{radius:12}},homeOrder:['cash','banner','agenda','arisan','projects','stories','chat']});
  const ok=nav.firstElementChild===original&&original.textContent==='Pantau Iuran'&&main.firstElementChild.id==='f4-public-cash'&&main.children[1].id==='keuangan'&&main.children[2].querySelector('#banner-slider-container')&&original.querySelector('.f4-svg-cash')&&main.firstElementChild.style.getPropertyValue('--f4-component-padding')==='12px'&&main.querySelector('#keuangan').style.getPropertyValue('--f4-component-radius')==='12px';
  for(let i=0;i<20;i++)apply({menus:{book:[{key:'monitor',label:'Pantau Iuran',icon:i%2?'cash':'calendar'},{key:'home',label:''}]},components:{cash:{padding:12}},homeOrder:['cash','banner','agenda','arisan','projects','stories','chat']});
  const repeated=original.querySelectorAll('.f4-studio-menu-icon').length===1&&original.textContent==='Pantau Iuran';
  original.click();apply(null);
  const reset=nav.firstElementChild.dataset.menuGroup==='home'&&original.textContent==='Iuran'&&main.firstElementChild.id==='f4-public-cash'&&main.children[2].querySelector('#banner-slider-container')&&clicked===1&&original.querySelector('i')&&!main.querySelector('#f4-public-cash').style.getPropertyValue('--f4-component-padding')&&!main.querySelector('#keuangan').style.getPropertyValue('--f4-component-radius');
  const details={ok:!!ok,reset:!!reset,repeated};d.remove();return details;
 },presentation);
 assert.deepEqual(navigationResult,{ok:true,reset:true,repeated:true});
 const crossPortal=await page.evaluate(source=>{
  const fixture=document.createElement('div');fixture.innerHTML='<div id="tab-home"><section class="bh-pay"><button>Rincian</button></section></div><section id="f4BankAppAdminHero"><strong>Rp100</strong></section><div id="f4-account-page"><section class="sa-accounts-shell"></section></div>';
  document.body.append(fixture);const apply=new Function('document',source+'return cmsApplyPresentation')(document);
  const [book,bank,sa]=[fixture.querySelector('.bh-pay'),fixture.querySelector('#f4BankAppAdminHero'),fixture.querySelector('.sa-accounts-shell')];
  const button=book.querySelector('button');let clicks=0;button.onclick=()=>clicks++;
  const styles=document.querySelectorAll('style,link[rel=stylesheet]').length;
  for(let i=0;i<20;i++)apply({components:{'book-payments':{padding:16},'bank-admin-balance':{radius:12},'sa-accounts-panel':{background:'#FFFFFF'}}});
  const correct=book.style.getPropertyValue('--f4-component-padding')==='16px'&&bank.style.getPropertyValue('--f4-component-radius')==='12px'&&sa.style.getPropertyValue('--f4-component-background')==='#FFFFFF';
  button.click();apply(null);
  const reset=[book,bank,sa].every(n=>[...n.style].every(k=>!k.startsWith('--f4-component-')));
  const intact=clicks===1&&book.querySelector('button')===button&&bank.textContent==='Rp100'&&document.querySelectorAll('style,link[rel=stylesheet]').length===styles;
  fixture.remove();return {correct,reset,intact};
 },presentation);
 assert.deepEqual(crossPortal,{correct:true,reset:true,intact:true});
 console.log('CMS_BROWSER_CROSS_PORTAL_COMPONENTS_RESET_OK');
 const pdfSource=readFileSync('portal-live/pdf-export.js','utf8');
 const configSource=pdfSource.slice(pdfSource.indexOf('const reportPaper='),pdfSource.indexOf('function isStandardReport'));
 const checkReport=new Function(configSource+'return normalizeReportPaper')();
 assert.equal(checkReport({margin:26,accent:'#123456'}).margin,26);
 assert.equal(checkReport({margin:1,accent:'bad'}).margin,25.4);
 assert.equal(checkReport({margin:1,accent:'bad'}).accent,'#5b21b6');
 console.log('CMS_BROWSER_NATIVE_COMPONENT_ICON_PDF_OK');
 console.log('CMS_BROWSER_NATIVE_MENU_LAYOUT_RESET_OK');
 console.log('CMS_BROWSER_TOKEN_REPLACE_NO_STYLESHEET_GROWTH_OK');
 console.log('CMS_BROWSER_EDITOR_PREVIEW_MENU_OK');
}finally{await browser.close()}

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
  await Promise.resolve();await Promise.resolve();
  return Array.from(host.children,n=>n.getAnimations().map(a=>({delay:a.effect.getTiming().delay,frames:a.effect.getKeyframes()})));
 });
 assert.deepEqual(stagger.map(a=>a[0]?.delay),[0,45,90]);
 for(const a of stagger){assert.equal(a.length,1);assert.ok(a[0].frames.every(k=>k.opacity===undefined));assert.notEqual(a[0].frames[0].translate,a[0].frames[1].translate)}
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
  const start=sample(0),middle=sample(100),end=sample(290);
  const frames=a.effect.getKeyframes(),timing=a.effect.getTiming();
  a.finish();
  return {start,middle,end,frames,timing,count:animations.length};
 });
 assert.equal(positions.count,1,JSON.stringify(positions));
 assert.ok(positions.start.y-positions.end.y>200,JSON.stringify(positions));
 assert.ok(positions.start.y>positions.middle.y&&positions.middle.y>positions.end.y,JSON.stringify(positions));
 assert.equal(positions.start.opacity,'1');assert.equal(positions.middle.opacity,'1');assert.equal(positions.end.opacity,'1');
 assert.ok(positions.frames.every(k=>k.opacity===undefined));
 assert.equal(positions.timing.duration,300);
 console.log('Bottom sheet: one 300ms full-height slide, monotonic movement, no opacity flash.');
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
}finally{await browser.close()}

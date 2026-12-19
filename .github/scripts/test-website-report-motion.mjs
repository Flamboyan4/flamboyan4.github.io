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
 await motion.emulateMedia({reducedMotion:'reduce'});
 await motion.evaluate(()=>{const n=document.createElement('p');n.id='saldo-bulan';n.textContent='Rp 30.000';document.body.append(n)});
 await motion.waitForTimeout(100);
 assert.equal(await motion.locator('#saldo-bulan').getAttribute('data-f4-count-visual'),null);
 console.log('Motion: count-up preserves actual text, mask cancels, no repeat, press and reduced-motion.');
 await motion.close();
}finally{await browser.close()}

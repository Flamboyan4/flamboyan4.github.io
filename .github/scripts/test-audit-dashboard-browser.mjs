import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
const src=readFileSync('portal-live/superadmin-content.js','utf8'),html=readFileSync('superadmin/index.html','utf8');
const start=src.indexOf('function auditPage(){'),end=src.indexOf('__f4.window.openWarga=',start);
assert.ok(start>=0&&end>start);
const activeHtml=html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi,'');
const css=[...activeHtml.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(x=>x[1]).join('\n');
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
const fixture={services:{worker:'ready',mainDatabase:'ready',personalDatabase:'ready'},personalFinance:{enabled:false,rolloutConfigured:false,budget:{status:'ready',used:120,limit:6000}},usage:{status:'ready',day:'2026-12-05',workers:{status:'ready',requests:6830,errors:0},d1:{status:'ready',rowsRead:825065,rowsWritten:154}},checkedAt:'2026-12-05T23:15:18Z'};
try{
 for(const width of [360,390,768,1366]){
 const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<style>'+css+'</style><div id="f4-account-page" style="display:block"><main style="padding:16px"></main></div>');
 await page.evaluate(({source,fixture})=>{
  const __f4={globals:window,window},main=document.querySelector('main');
  const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e};
  const button=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
  const title=(name)=>{main.replaceChildren(el('h2',name))};
  window.fixture=fixture;window.calls=[];window.fail=false;
  const get=async url=>{window.calls.push(url);if(url.endsWith('/infrastructure')){if(window.fail)throw Error('fixture failure');return window.fixture}return {ok:true}};
  eval(source+'\nauditPage();');
 },{source:src.slice(start,end),fixture});
 await page.waitForFunction(()=>document.querySelector('.sa-audit-overall')?.textContent.includes('Infrastruktur terhubung'));
 assert.equal(await page.locator('.sa-audit-meter').count(),4);
 assert.equal(await page.getByRole('progressbar').count(),4);
 assert.match(await page.locator('.sa-audit-metrics').first().innerText(),/825\.065/);
 assert.match(await page.locator('.sa-audit-metrics').first().innerText(),/16,5%/);
 assert.equal(await page.locator('.sa-audit-error-number').innerText(),'0');
 const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,root:document.querySelector('.sa-audit').getBoundingClientRect().right,overflow:[...document.querySelectorAll('.sa-audit-panel,.sa-audit-status,.sa-audit-meter')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className),cols:getComputedStyle(document.querySelector('.sa-audit-layout')).gridTemplateColumns.split(' ').length}));
 assert.ok(geometry.scroll<=width+1&&geometry.root<=width+1&&geometry.overflow.length===0,JSON.stringify(geometry));
 assert.equal(geometry.cols,width===1366?2:1);
 assert.equal(await page.evaluate(()=>calls.length),4);
 if(process.env.F4_SCREENSHOTS){mkdirSync(process.env.F4_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.F4_SCREENSHOTS+'/audit-'+width+'.png',fullPage:true,animations:'disabled'})}
 await page.evaluate(()=>{window.fixture={...window.fixture,usage:{status:'partial',day:'2026-12-05',workers:{status:'unavailable',reason:'connection'},d1:{status:'ready',rowsRead:5100000,rowsWritten:0}}}});
 await page.getByRole('button',{name:'Cek infrastruktur'}).click();
 await page.waitForFunction(()=>document.querySelector('.sa-audit-metrics')?.textContent.includes('Koneksi gagal'));
 assert.equal(await page.getByRole('progressbar').count(),3);
 assert.equal(await page.locator('.sa-audit-meter').nth(0).locator('.sa-audit-number').innerText(),'—');
 assert.equal(await page.locator('.sa-audit-meter').nth(1).locator('.sa-audit-percent').innerText(),'102%');
 assert.equal(await page.locator('.sa-audit-meter').nth(1).locator('.sa-audit-fill').evaluate(e=>e.style.width),'100%');
 await page.evaluate(()=>window.fail=true);
 await page.getByRole('button',{name:'Cek infrastruktur'}).click();
 await page.waitForFunction(()=>document.querySelector('.sa-audit-intro')?.textContent.includes('data terakhir'));
 assert.equal(await page.locator('.sa-audit-meter').nth(1).locator('.sa-audit-number').innerText(),'5.100.000');
 assert.deepEqual(errors,[]);await page.close();console.log('AUDIT_DASHBOARD_OK',width);
 }
}finally{await browser.close()}

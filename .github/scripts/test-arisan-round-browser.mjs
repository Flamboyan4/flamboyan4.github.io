import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const src=readFileSync('portal-live/superadmin-editor.js','utf8'),start=src.indexOf('let arisanRoundSelection=null;'),end=src.indexOf('function viewList(){',start);
assert.ok(start>=0&&end>start);
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:800}});
 await page.setContent('<main></main>');
 await page.evaluate(source=>{
  const __f4={globals:window,window},main=document.querySelector('main'),base='/api/v2/admin/content/';
  let requestSerial=1,active='arisan',editing=false,records=[{id:'a',period_on:'2026-11-01',host_name:'Warga A A5/01',status:'Sudah'},{id:'b',period_on:'2026-12-01',host_name:'Warga B A5/02',status:'Belum'}];
  let arisanInlineSerial=1;const arisanInlineDrafts=new Map();
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
  const btn=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b};const btnIcon=(label,icon,fn,cls)=>btn(label,fn,cls);
  const header=()=>main.replaceChildren(),inContext=()=>true,viewList=()=>{},f4ContentDialog=async()=>true;
  window.payloads=[];window.openSuperadminEditor=async()=>{};
  const send=async(url,options)=>{window.payloads.push(JSON.parse(options.body));return {round:2}};
  eval(source+'\nwindow.roundBuilder=openArisanRoundBuilder;');
 },src.slice(start,end));
 await page.evaluate(()=>window.roundBuilder());
 const startMonth=page.locator('input[type=month]');
 assert.equal(await startMonth.inputValue(),'2027-01');
 assert.equal(await page.locator('tbody tr').count(),2);
 await page.getByRole('button',{name:'Keluarkan peserta'}).first().click();
 await page.getByRole('textbox',{name:'Nama peserta dan nomor rumah'}).fill('Warga C A5/03');
 await page.getByRole('button',{name:'Tambah peserta'}).click();
 await page.getByRole('button',{name:'Pindah ke atas'}).last().click();
 assert.equal(await page.locator('tbody tr input').first().inputValue(),'Warga C A5/03');
 assert.equal(await page.evaluate(()=>window.payloads.length),0);
 await page.getByRole('button',{name:'Buat putaran',exact:true}).click();
 await page.waitForFunction(()=>window.payloads.length===1);
 assert.deepEqual(await page.evaluate(()=>window.payloads[0]),{action:'create_round',startMonth:'2027-01',participants:['Warga C A5/03','Warga B A5/02'],previousRound:1,previousLastMonth:'2026-12'});
 console.log('ARISAN_ROUND_EDITOR_ADD_REMOVE_REORDER_OK');
}finally{await browser.close()}

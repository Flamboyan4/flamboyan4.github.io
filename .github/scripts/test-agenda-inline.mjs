import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('portal-live/superadmin-editor.js','utf8'),start=source.indexOf('const agendaStatuses='),end=source.indexOf('function populate(){',start);
assert.ok(start>=0&&end>start);
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:800}});
 const admin=readFileSync('superadmin/index.html','utf8'),styles=[...admin.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 const modern=readFileSync('portal-live/modern-portals.css','utf8'),native=readFileSync('portal-live/portal-native-controls.css','utf8');
 await page.setContent('<style>'+styles+'\n'+modern+'\n'+native+'</style><main id="f4-account-page"><div style="width:1008px;max-width:100%"><p class="f4-admin-note">2 data</p><div class="f4-obligation-scroll"><table class="f4-obligation-grid" data-module="agenda"><thead><tr>'+['No','Nama kegiatan','Mulai','Selesai','Jam (WIB)','Lokasi','Status','Aksi'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody></tbody></table></div></div></main>');
 await page.locator('#f4-account-page').evaluate(e=>{e.style.display='block';e.style.width='1008px';e.style.minHeight='0'});
 await page.evaluate(source=>{
  const __f4={globals:window},main=document.querySelector('main'),base='/api/v2/admin/content/';
  let requestSerial=1,active='agenda',records=[{id:'a',title:'Uji A',starts_on:'2026-12-03',ends_on:null,location:'Lorong',status:'Direncanakan',description:'Tetap'},{id:'b',title:'Uji B',starts_on:'2026-12-01',status:'Selesai'}];
  let server=structuredClone(records);window.writes=[];window.fail=false;window.detail=null;
  const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
  const btn=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b};
  const inContext=()=>true,removeContentRecord=()=>{},showForm=r=>window.detail=r.id,fetchData=async()=>structuredClone(server);
  const send=async(url,opts)=>{if(window.fail)throw Error('Koneksi uji');const p=JSON.parse(opts.body);window.writes.push(p);server=server.map(r=>r.id===p.id?{...r,...p.values}:r);return {ok:true}};
  eval(source+'\nfunction populate(){const body=document.querySelector("tbody");body.replaceChildren();for(const r of records){const tr=node("tr");for(let i=0;i<8;i++)tr.append(node("td"));tr.cells[1].textContent=r.title;mountAgendaInline(tr,r,tr.cells[7]);body.append(tr)}};window.redraw=populate;populate();');
 },source.slice(start,end));
 const row=page.locator('tbody tr').first(),dates=row.locator('input[type=date]'),location=row.locator('input[type=text]'),status=row.locator('select'),save=row.getByRole('button',{name:'Simpan perubahan kegiatan'});
 assert.equal(await row.locator('.f4-arisan-action:visible').count(),2);
 const geometry=await row.evaluate(tr=>{const cells=[...tr.cells],wrap=tr.closest('.f4-obligation-scroll'),actions=tr.querySelector('.f4-arisan-actions');return {width:wrap.clientWidth,scroll:wrap.scrollWidth,time:cells[4].getBoundingClientRect().width,date:cells[2].getBoundingClientRect().width,actionRight:actions.getBoundingClientRect().right,wrapRight:wrap.getBoundingClientRect().right}});
 assert.ok(geometry.scroll<=geometry.width+2,'desktop table should fit its frame');
 assert.ok(geometry.time<geometry.date&&geometry.time<=90,'time column should be compact');
 assert.ok(geometry.actionRight<=geometry.wrapRight,'actions should not be clipped');
 await row.getByRole('button',{name:'Edit detail kegiatan'}).click();assert.equal(await page.evaluate(()=>window.detail),'a');
 await dates.nth(1).fill('2026-12-02');assert.equal(await save.isDisabled(),true);await row.getByText('Tanggal selesai sebelum tanggal mulai.').waitFor();
 await dates.nth(1).fill('2026-12-04');await location.fill('Balai warga');await status.selectOption('Selesai');
 assert.equal(await page.evaluate(()=>window.writes.length),0);
 await page.evaluate(()=>window.redraw());assert.equal(await location.inputValue(),'Balai warga');
 await row.getByRole('button',{name:'Batalkan perubahan kegiatan'}).click();assert.equal(await location.inputValue(),'Lorong');assert.equal(await dates.nth(1).inputValue(),'');
 await location.fill('Balai warga');await row.locator('input[type=time]').fill('12:30');await status.selectOption('Selesai');assert.equal(await row.locator('.f4-arisan-action:visible').count(),2);await page.evaluate(()=>window.fail=true);await save.click();await row.getByText('Gagal menyimpan: Koneksi uji').waitFor();
 await page.evaluate(()=>window.fail=false);await save.click();await page.waitForFunction(()=>document.querySelector('.f4-admin-note').textContent.includes('Kegiatan tersimpan'));
 assert.deepEqual(await page.evaluate(()=>window.writes),[{action:'save',id:'a',values:{event_time:'12:30',location:'Balai warga',status:'Selesai'}}]);
 assert.equal(await dates.nth(1).inputValue(),'');assert.equal(await save.isVisible(),false);
 // Verify the add/detail form gives explicit in-field labels, including dates exempted by the global compact-label scanner.
 assert.ok(source.includes("else if(active==='agenda')field.dataset.agendaField=key;"));
 assert.ok(source.includes("input.dataset.f4FieldLabel=label;input.dataset.f4FormControl='1'"));
 console.log('AGENDA_INLINE_DATE_LOCATION_STATUS_CANCEL_PARTIAL_SAVE_OK');
}finally{await browser.close()}

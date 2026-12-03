import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('portal-live/superadmin-editor.js','utf8');
const content=readFileSync('portal-live/superadmin-content.js','utf8');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const code=[
 section(source,'function arrangeAdminFields(','const OBLIGATION_KEYS='),
 section(source,'let adminFormPopup=null;','// Meeting results are short forms:'),
 section(source,'function bankField(','async function openBankAdminEditor('),
 section(source,'function showBankForm(','async function openUnifiedDocumentation('),
 section(source,'function showForm(record){','const bankModules=')
].join('\n');
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 const html=readFileSync('superadmin/index.html','utf8'),styles=[...html.replace(/<noscript>[\s\S]*?<\/noscript>/g,'').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 await page.setContent('<style>'+styles+'</style><div id="f4-account-page"><main><div class="f4-admin-controls"><input id="search" value="timbang"></div><button id="add">Tambah</button><button id="edit">Edit</button><button id="arisan">Arisan</button><div id="list">Daftar kegiatan</div></main></div>');
 await page.evaluate(code=>{
  const __f4={globals:window,window},main=document.querySelector('main'),bankApi='/api/v2/admin/bank/',base='/api/v2/admin/content/';
  let active='bank_progress',requestSerial=1,meetingPopupClose=null,editing=false,records=[],filter='';
  const bankModules={bank_progress:{label:'Kegiatan Bank Sampah'}},types={arisan:{label:'Jadwal Arisan',section:'portal',columns:[['period_on','Tanggal pelaksanaan','date',true],['host_name','Tuan rumah dan nomor rumah','text',true],['status','Status','text']]}};
  const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
  const btn=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b};
  const inContext=()=>true,bankCategory=v=>v,bankCategoryLabel=v=>v,arisanRoundSelection=1,arisanRowsFor=()=>[],arisanMonthAfter=()=>'',viewList=()=>{};
  window.writes=[];window.reloads=[];window.fail=false;window.pending=false;
  const send=async(url,opts)=>{if(window.fail)throw Error('Koneksi uji');window.writes.push({url,data:JSON.parse(opts.body)});if(window.pending)await new Promise(resolve=>window.finishWrite=resolve);return {id:'saved'}};
  const openBankAdminEditor=(kind,search)=>window.reloads.push({kind,search});
  const record={id:'old',title:'Penimbangan',happened_on:'2026-12-03',stage:'Tahap A',description:'Isi lama',status:'Selesai',next_step:'Lanjutan',photoUrl:'https://example.com/photo.jpg',public_visible:0};
  eval(code+'\ndocument.querySelector("#add").onclick=()=>{active="bank_progress";showBankForm(active,null)};document.querySelector("#edit").onclick=()=>{active="bank_progress";showBankForm(active,record)};document.querySelector("#arisan").onclick=()=>{active="arisan";showForm(null)};');
 },code);
 const dialog=page.getByRole('dialog');
 await page.locator('#add').click();await dialog.waitFor();
 assert.equal(await page.locator('#list').textContent(),'Daftar kegiatan');
 assert.equal(await page.locator('#list').evaluate(e=>e.inert),true);
 assert.ok((await dialog.boundingBox()).width<=620);
 await dialog.getByRole('textbox',{name:'Judul kegiatan'}).fill('Penimbangan baru');
 await dialog.getByRole('button',{name:'Batal'}).click();await dialog.waitFor({state:'detached'});
 assert.equal(await page.locator('#search').inputValue(),'timbang');assert.equal(await page.locator('#list').evaluate(e=>e.inert),false);
 assert.equal(await page.evaluate(()=>window.writes.length),0);
 await page.locator('#edit').click();
 assert.equal(await dialog.getByRole('textbox',{name:'Judul kegiatan'}).inputValue(),'Penimbangan');
 assert.equal(await dialog.locator('input[type=checkbox]').isChecked(),false);
 await dialog.getByRole('textbox',{name:'Uraian perkembangan'}).fill('Isi baru');
 await page.evaluate(()=>window.fail=true);await dialog.getByRole('button',{name:'Simpan Perubahan'}).click();
 await dialog.getByText('Gagal menyimpan: Koneksi uji').waitFor();
 await page.evaluate(()=>{window.fail=false;window.pending=true});
 await dialog.getByRole('button',{name:'Simpan Perubahan'}).click();await page.waitForFunction(()=>typeof window.finishWrite==='function');
 await dialog.getByRole('button',{name:'Batal'}).click();assert.equal(await dialog.count(),1);
 await page.keyboard.press('Escape');assert.equal(await dialog.count(),1);
 await page.evaluate(()=>window.finishWrite());await dialog.waitFor({state:'detached'});
 assert.deepEqual(await page.evaluate(()=>window.writes),[{url:'/api/v2/admin/bank/progress/edit',data:{date:'2026-12-03',title:'Penimbangan',stage:'Tahap A',description:'Isi baru',status:'Selesai',nextStep:'Lanjutan',photoUrl:'https://example.com/photo.jpg',publicVisible:false,id:'old'}}]);
 assert.deepEqual(await page.evaluate(()=>window.reloads),[{kind:'bank_progress',search:'timbang'}]);
 await page.setViewportSize({width:390,height:650});await page.locator('#add').click();await dialog.waitFor();
 const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=390&&bounds.y>=0&&bounds.y+bounds.height<=650);
 await dialog.getByRole('button',{name:'Tutup'}).click();await dialog.waitFor({state:'detached'});
 // Existing simple master form is routed into the same modal (not a replacement page).
 await page.locator('#arisan').click();await dialog.waitFor();assert.equal(await dialog.locator('[name=host_name]').count(),1);
 await dialog.getByRole('button',{name:'Batal'}).click();await dialog.waitFor({state:'detached'});
 assert.ok(source.includes("mountAdminFormPopup(form,'Tambah Pembayar'"));
 assert.ok(source.includes("mountAdminFormPopup(form,(record?'Edit ':'Tambah ')+label"));
 assert.ok(source.includes("usePopup=active!=='projects'"));
 assert.ok(content.includes('f4MountAdminFormPopup?.(form,'));
 console.log('SHARED_ADMIN_POPUP_BANK_MASTER_CANCEL_SAVE_MOBILE_OK');
}finally{await browser.close()}

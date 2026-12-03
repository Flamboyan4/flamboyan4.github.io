import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('portal-live/superadmin-editor.js','utf8'),start=source.indexOf('let meetingPopupClose=null;'),end=source.indexOf('function showForm(record){',start);
assert.ok(start>=0&&end>start);
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 const html=readFileSync('superadmin/index.html','utf8'),styles=[...html.replace(/<noscript>[\s\S]*?<\/noscript>/g,'').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 await page.setContent('<style>'+styles+'</style><div id="f4-account-page"><main><input id="search" value="Rapat"><p class="f4-admin-note">1 data</p><button id="add">Tambah</button><button id="edit">Edit</button><table><tbody><tr><td>Rapat lama</td></tr></tbody></table></main></div>');
 await page.evaluate(code=>{
  const __f4={globals:window,window},main=document.querySelector('main'),base='/api/v2/admin/content/';
  let requestSerial=1,active='meetings',records=[{id:'a',title:'Rapat lama',meeting_on:'2026-11-07',visibility:'publik',summary:'Isi',document_ref:'https://example.com/doc'}];
  let server=structuredClone(records);window.writes=[];window.failRead=false;
  const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
  const btn=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b};
  let adminFormPopup=null;
  const inContext=()=>true,arrangeAdminFields=(grid,rows)=>{const fields=new Map([...grid.children].map(w=>[w.querySelector('[name]').name,w]));grid.dataset.saLayout='rows';for(const keys of rows){const row=node('div',undefined,'sa-form-row');for(const key of keys)row.append(fields.get(key));grid.append(row)}},populate=()=>{main.querySelector('td').textContent=records.at(-1).title;};
  const send=async(url,opts)=>{const p=JSON.parse(opts.body);window.writes.push(p);if(p.id)server=server.map(r=>r.id===p.id?{...r,...p.values}:r);else server.push({id:'b',...p.values});return {id:p.id||'b'}};
  const fetchData=async()=>{if(window.failRead)throw Error('read failure');return structuredClone(server)};
  eval(code+'\ndocument.querySelector("#add").onclick=()=>showMeetingPopup(null);document.querySelector("#edit").onclick=()=>showMeetingPopup(records[0]);');
 },source.slice(start,end));
 await page.locator('#add').click();let dialog=page.getByRole('dialog');await dialog.waitFor();
 assert.equal(await page.locator('#search').evaluate(e=>e.inert),true);
 await dialog.getByRole('textbox',{name:'Judul rapat'}).fill('Batal uji');await dialog.getByRole('button',{name:'Batal'}).click();
 assert.equal(await dialog.count(),0);assert.equal(await page.locator('#search').inputValue(),'Rapat');assert.equal(await page.locator('#search').evaluate(e=>e.inert),false);
 await page.locator('#edit').click();await dialog.getByRole('textbox',{name:'Ringkasan rapat'}).fill('Ringkasan baru');
 await dialog.getByRole('button',{name:'Simpan'}).click();await dialog.waitFor({state:'detached'});
 assert.deepEqual(await page.evaluate(()=>window.writes),[{action:'save',id:'a',values:{summary:'Ringkasan baru'}}]);
 await page.setViewportSize({width:390,height:740});await page.locator('#add').click();
 const box=await dialog.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390&&box.y>=0&&box.y+box.height<=740);
 await dialog.getByRole('textbox',{name:'Judul rapat'}).fill('Rapat baru');await page.evaluate(()=>window.failRead=true);
 await dialog.getByRole('button',{name:'Simpan'}).click();await dialog.getByRole('button',{name:'Muat ulang daftar'}).waitFor();
 assert.equal(await dialog.getByRole('textbox',{name:'Judul rapat'}).isDisabled(),true);
 assert.equal(await page.evaluate(()=>window.writes.length),2);
 await dialog.getByRole('button',{name:'Batal'}).click();await dialog.waitFor({state:'detached'});
 console.log('MEETING_POPUP_CANCEL_PARTIAL_SAVE_MOBILE_OK');
}finally{await browser.close()}

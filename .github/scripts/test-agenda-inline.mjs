import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('portal-live/superadmin-editor.js','utf8'),start=source.indexOf('const agendaStatuses='),end=source.indexOf('function populate(){',start);
assert.ok(start>=0&&end>start);
// The runtime registers factories by the exact declared ID, not the cache-busted URL.
for(const path of ["agenda/index.html","bank-sampah/index.html","dokumentasi/index.html","index.html","keuangan/index.html","laman/index.html","pembukuan/index.html","profil/index.html","rapat/index.html","superadmin/index.html"]){
 const html=readFileSync(path,'utf8');
 for(const match of html.matchAll(/data-f4-id="([^"]+)"/g)) assert.ok(!match[1].includes('?'),path+' contains versioned factory ID '+match[1]);
}
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
try{
 // Exercise the actual mobile enhancer and production styles, not a hand-built mock layout.
 const html=readFileSync('superadmin/index.html','utf8').replace(/<noscript\b[\s\S]*?<\/noscript>/gi,'');
 const mobileStyles=[...html.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+'\n'+readFileSync('portal-live/modern-portals.css','utf8')+'\n'+readFileSync('portal-live/superadmin-documentation.css','utf8');
 const enhancer=readFileSync('portal-live/mobile-cards.js','utf8');
 for(const width of [320,390,430,1366]){
  const check=await browser.newPage({viewport:{width,height:800}});
  await check.setContent('<style>'+mobileStyles+'</style><div id="f4-account-page" style="display:block;min-height:0"><main style="display:block;max-width:780px;margin:auto;padding:12px;overflow:visible"><div class="f4-publication-scroll"><table class="f4-publication-table" data-kind="projects"><thead><tr><th>No</th><th>Nama projek</th><th>Jenis</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr><td class="f4-pub-no">1</td><td class="f4-pub-name"><div class="f4-pub-identity"><div class="f4-pub-copy"><span class="f4-pub-title">Taman Baca Masyarakat dengan nama panjang</span><small>Subjudul</small></div></div></td><td>Portal</td><td>Aktif</td><td class="f4-pub-action-cell"><span class="f4-admin-action-set"><button type="button" class="f4-admin-btn">Edit</button><button type="button" class="f4-admin-btn f4-admin-danger">Arsipkan</button></span></td></tr></tbody></table></div></main></div>');
  await check.evaluate(()=>{window.F4PortalRuntime={define:(_id,factory)=>factory({globals:window,window})};window.edits=0;document.querySelector('tbody button').onclick=()=>window.edits++});
  await check.addScriptTag({content:enhancer});
  await check.locator('tbody tr[data-f4-card-enhanced]').waitFor();
  const row=check.locator('tbody tr').first(),title=row.locator('.f4-card-title'),actions=row.locator('.f4-card-action');
  assert.equal(await actions.getAttribute('data-label'),null,'no action column caption on any viewport');
  assert.equal(await title.getAttribute('data-label'),null,'no duplicate title caption');
  if(width<761){
   const geometry=await row.evaluate(tr=>{
    const action=tr.querySelector('.f4-card-action'),t=tr.querySelector('.f4-card-title'),buttons=[...action.querySelectorAll('button')].map(b=>b.getBoundingClientRect().toJSON()),r=tr.getBoundingClientRect(),a=action.getBoundingClientRect(),b=t.getBoundingClientRect(),name=t.querySelector('.f4-pub-title');
    return {height:r.height,caption:getComputedStyle(action,'::before').content,buttons,actionY:a.top+a.height/2,titleY:b.top+b.height/2,right:a.right,rowRight:r.right,nameWhiteSpace:getComputedStyle(name).whiteSpace,detailsVisible:getComputedStyle(tr.querySelector('.f4-card-secondary')).display};
   });
   assert.ok(['none','normal','""'].includes(geometry.caption),'no generated action caption');
   assert.ok(geometry.height<=56,'collapsed record must fit one line');
   assert.ok(Math.abs(geometry.actionY-geometry.titleY)<2,'title and action on same line');
   assert.ok(geometry.buttons.every(b=>b.width>=39&&b.height>=39),'action touch targets remain available');
   assert.ok(Math.abs(geometry.buttons[0].y-geometry.buttons[1].y)<2,'actions must not wrap');
   assert.ok(geometry.right<=geometry.rowRight+1,'actions must fit viewport');
   assert.equal(geometry.nameWhiteSpace,'nowrap');
   assert.equal(geometry.detailsVisible,'none');
   await actions.getByRole('button',{name:'Edit'}).click();assert.equal(await check.evaluate(()=>window.edits),1);
   await title.locator('.f4-card-detail-toggle').click();assert.equal(await row.locator('.f4-card-secondary').first().isVisible(),true);
   assert.equal(await actions.getByRole('button',{name:'Edit'}).isVisible(),true);
  }
  // Check other real column shapes and action counts, including hidden inline schedule inputs.
  if(width<761){
   const variants=[
    {key:'banners',head:['No','Nama banner','Status','Aksi'],cells:['1','Banner kegiatan warga','Aktif'],title:1,actions:['Edit','Hapus']},
    {key:'agenda',head:['No','Nama kegiatan','Tanggal','Jam (WIB)','Lokasi','Status','Aksi'],cells:['1','Rencana kerja bakti warga','<div class="f4-schedule-inline"><input type="date"></div><span class="f4-schedule-read">11/12/2026</span>','19:00','Lorong','Direncanakan'],title:1,actions:['Edit','Hapus']},
    {key:'arisan',head:['No','Nama tuan rumah','No. rumah','Jadwal','Status','Aksi'],cells:['1','Nama tuan rumah arisan','A5/41','<div class="f4-schedule-inline"><input type="date"></div><span class="f4-schedule-read">11/12/2026</span>','Belum'],title:1,actions:['Edit','Hapus']},
    {key:'meetings',head:['No','Judul rapat','Tanggal','Ringkasan','Dokumen','Aksi'],cells:['1','Rapat koordinasi lingkungan','11/12/2026','Ringkasan','Dokumen'],title:1,actions:['Edit','Hapus']},
    {key:'inventory',head:['No','Nama barang','Jumlah','Unit','Kategori','Kondisi','Aksi'],cells:['1','Perlengkapan kebersihan','2','Unit','Peralatan','Baik'],title:1,actions:['Edit','Hapus']},
    {key:'documentation',head:['No','Album','Tanggal','Kategori','Portal','Pengunggah','Media','Akses','Aksi'],cells:['1','<div class="f4-doc-details"><strong>Album kerja bakti warga</strong><small>Album warga</small></div>','11/12/2026','Kegiatan','Portal Utama','Pengelola','3','Publik'],title:1,actions:['Lihat rincian','Edit','Hapus']},
    {key:'documentation-media',head:['No','Foto / Video','Album','Tanggal','Kategori','Portal','Pengunggah','Status','Aksi'],cells:['1','<div class="f4-doc-media-name"><div class="f4-doc-details"><strong>Foto lingkungan</strong><small>Foto</small></div></div>','Album','11/12/2026','Kegiatan','Portal','Pengelola','Aktif'],title:1,actions:['Lihat rincian','Edit','Nonaktifkan','Hapus']},
    {key:'residents',head:['No','Nama warga','Nomor rumah','Status tinggal / rumah','Keterangan rumah','Kontak pemilik','Aksi'],cells:['1','Nama warga pengujian','A5/41','Tetap','—','—'],title:1,actions:['Edit','Hapus']},
    {key:'accounts',head:['No','Nama warga','Rumah','Username','Peran','Status','Aksi'],cells:['1','Nama pemilik akun','A5/41','akun','Warga','Aktif'],title:1,actions:['Edit','Reset password','Nonaktifkan']},
    {key:'obligations',head:['No','Nama warga','Rumah','Iuran bulanan','Kebersihan','Kas lorong','Arisan','Aksi'],cells:['1','Nama warga pengujian','A5/41','30000','20000','10000','60000'],title:1,actions:['Edit','Hapus']}
   ];
   for(const v of variants){
    await check.evaluate(v=>{
     const main=document.querySelector('#f4-account-page main');
     const wrap=document.createElement('div');wrap.className=v.key==='accounts'?'sa-account-scroll':v.key==='residents'?'sa-resident-scroll':'f4-obligation-scroll';
     const table=document.createElement('table');table.className=v.key==='accounts'?'sa-account-grid':v.key==='residents'?'sa-resident-grid':'f4-obligation-grid'+(v.key.startsWith('documentation')?' f4-doc-grid':'');table.dataset.module=v.key;
     table.innerHTML='<thead><tr>'+v.head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody><tr>'+v.cells.map(c=>'<td>'+c+'</td>').join('')+'<td><span class="f4-admin-action-set">'+v.actions.map(a=>'<button type="button" class="f4-admin-btn">'+a+'</button>').join('')+'</span></td></tr></tbody>';
     wrap.append(table);main.replaceChildren(wrap);
    },v);
    const record=check.locator('tbody tr[data-f4-card-enhanced]');await record.waitFor();
    const g=await record.evaluate(tr=>{
     const a=tr.querySelector('.f4-card-action'),t=tr.querySelector('.f4-card-title'),r=tr.getBoundingClientRect(),b=t.getBoundingClientRect();
     return {h:r.height,title:t.textContent,caption:getComputedStyle(a,'::before').content,titleCaption:getComputedStyle(t,'::before').content,labels:[a.getAttribute('data-label'),t.getAttribute('data-label')],titleWidth:b.width,titleY:b.top+b.height/2,rects:[...a.querySelectorAll('button')].map(x=>x.getBoundingClientRect().toJSON()),right:r.right,scroll:document.documentElement.scrollWidth};
    });
    assert.equal(g.title.replace(/Album warga|Foto$/,'').trim(),v.cells[v.title].replace(/<[^>]+>/g,'').replace(/Album warga|Foto$/,'').trim(),v.key+' correct title');
    assert.deepEqual(g.labels,[null,null],v.key+' no duplicate labels');
    assert.ok(['none','normal','""'].includes(g.caption),v.key+' no action caption');
    assert.ok(g.h<=56,v.key+' row height '+g.h);
    assert.ok(g.titleWidth>=60,v.key+' usable title width');
    assert.ok(g.rects.length===v.actions.length&&g.rects.every(b=>b.width>=39&&b.height>=39&&Math.abs(b.top+b.height/2-g.titleY)<2&&b.right<=g.right+1),v.key+' all actions visible on same line');
    assert.ok(g.scroll<=width+1,v.key+' no viewport overflow');
    console.log('SUPERADMIN_LIST_VARIANT_OK '+v.key+' '+width+'px');
   }
  }
  console.log('SUPERADMIN_RESOURCE_LIST_OK '+width+'px');await check.close();
 }
 const page=await browser.newPage({viewport:{width:1366,height:800}});
 const admin=readFileSync('superadmin/index.html','utf8'),styles=[...admin.replace(/<noscript\b[\s\S]*?<\/noscript>/gi,'').matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 // Simulate SPA head replacement: permanent startup CSS belongs to the original portal.
 const startup=admin.match(/<style id="f4-startup-critical"[^>]*>([\s\S]*?)<\/style>/)?.[1]||'';
 assert.ok(!startup.includes('.f4-arisan-action'),'admin action styles must not live in the persistent shell');
 const components=admin.match(/<style id="f4-superadmin-component-styles">([\s\S]*?)<\/style>/)?.[1]||'';
 assert.ok(components.includes('.f4-arisan-actions')&&components.includes('.f4-meeting-shade')&&styles.includes('.f4-arisan-action,.f4-obligation-icon-btn')&&styles.includes('stroke:currentColor'),'SPA must load component and shared SVG action styles');
 const modern=readFileSync('portal-live/modern-portals.css','utf8'),native=readFileSync('portal-live/portal-native-controls.css','utf8');
 await page.setContent('<style>'+styles.replace(startup,'')+'\n'+modern+'\n'+native+'</style><main id="f4-account-page"><div style="width:1008px;max-width:100%"><p class="f4-admin-note">2 data</p><div class="f4-obligation-scroll"><table class="f4-obligation-grid" data-module="agenda"><thead><tr>'+['No','Nama kegiatan','Tanggal','Jam (WIB)','Lokasi','Status','Aksi'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody></tbody></table></div></div></main>');
 await page.locator('#f4-account-page').evaluate(e=>{e.style.display='block';e.style.width='1008px';e.style.minHeight='0'});
 await page.evaluate(source=>{
  const __f4={globals:window},main=document.querySelector('main'),base='/api/v2/admin/content/';
  let requestSerial=1,active='agenda',records=[{id:'a',title:'Uji A',starts_on:'2026-12-03',ends_on:null,location:'Lorong',status:'Direncanakan',description:'Tetap'},{id:'b',title:'Uji B',starts_on:'2026-12-01',status:'Selesai'}];
  let server=structuredClone(records);window.writes=[];window.fail=false;window.detail=null;
  const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
  const btn=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b};
  const inContext=()=>true,removeContentRecord=()=>{},showForm=r=>window.detail=r.id,fetchData=async()=>structuredClone(server);
  const send=async(url,opts)=>{if(window.fail)throw Error('Koneksi uji');const p=JSON.parse(opts.body);window.writes.push(p);server=server.map(r=>r.id===p.id?{...r,...p.values}:r);return {ok:true}};
  eval(source+'\nfunction populate(){const body=document.querySelector("tbody");body.replaceChildren();for(const r of records){const tr=node("tr");for(let i=0;i<7;i++)tr.append(node("td"));tr.cells[1].textContent=r.title;mountAgendaInline(tr,r,tr.cells[6]);body.append(tr)}};window.redraw=populate;populate();');
 },source.slice(start,end));
 const row=page.locator('tbody tr').first(),dates=row.locator('input[type=date]'),location=row.locator('input[type=text]'),status=row.locator('select'),save=row.getByRole('button',{name:'Simpan perubahan kegiatan'});
 assert.equal(await row.locator('.f4-arisan-action:visible').count(),2);
 const iconStyle=await row.locator('.f4-arisan-action:visible').first().evaluate(b=>{const svg=b.querySelector('svg'),s=getComputedStyle(svg),rect=b.getBoundingClientRect();return {w:rect.width,h:rect.height,svgWidth:svg.getBoundingClientRect().width,stroke:s.stroke,fill:s.fill}});
 assert.ok(iconStyle.w>=33&&iconStyle.h>=33&&iconStyle.svgWidth>=17&&iconStyle.stroke!=='none'&&iconStyle.fill==='none','action SVG must render on SPA entry without refresh');

 const geometry=await row.evaluate(tr=>{const cells=[...tr.cells],wrap=tr.closest('.f4-obligation-scroll'),actions=tr.querySelector('.f4-arisan-actions');return {width:wrap.clientWidth,scroll:wrap.scrollWidth,time:cells[3].getBoundingClientRect().width,date:cells[2].getBoundingClientRect().width,actionRight:actions.getBoundingClientRect().right,wrapRight:wrap.getBoundingClientRect().right}});
 assert.ok(geometry.scroll<=geometry.width+2,'desktop table should fit its frame');
 assert.ok(geometry.time<geometry.date&&geometry.time<=90,'time column should be compact');
 assert.ok(geometry.actionRight<=geometry.wrapRight,'actions should not be clipped');
 await row.getByRole('button',{name:'Edit detail kegiatan'}).click();assert.equal(await page.evaluate(()=>window.detail),'a');
 assert.equal(await dates.count(),1);
 await dates.first().fill('2026-12-04');await location.fill('Balai warga');await status.selectOption('Selesai');
 assert.equal(await page.evaluate(()=>window.writes.length),0);
 await page.evaluate(()=>window.redraw());assert.equal(await location.inputValue(),'Balai warga');
 await row.getByRole('button',{name:'Batalkan perubahan kegiatan'}).click();assert.equal(await location.inputValue(),'Lorong');assert.equal(await dates.first().inputValue(),'2026-12-03');
 await location.fill('Balai warga');await row.locator('input[type=time]').fill('12:30');await status.selectOption('Selesai');assert.equal(await row.locator('.f4-arisan-action:visible').count(),2);await page.evaluate(()=>window.fail=true);await save.click();await row.getByText('Gagal menyimpan: Koneksi uji').waitFor();
 await page.evaluate(()=>window.fail=false);await save.click();await page.waitForFunction(()=>document.querySelector('.f4-admin-note').textContent.includes('Kegiatan tersimpan'));
 assert.deepEqual(await page.evaluate(()=>window.writes),[{action:'save',id:'a',values:{event_time:'12:30',location:'Balai warga',status:'Selesai'}}]);
 assert.equal(await dates.first().inputValue(),'2026-12-03');assert.equal(await save.isVisible(),false);
 // Verify the add/detail form gives explicit in-field labels, including dates exempted by the global compact-label scanner.
 assert.ok(source.includes("field.dataset.agendaField=key;field.setAttribute('data-f4-keep-label','')"));
 assert.ok(source.includes("agendaPhotoInput.type='file'"));
 assert.ok(source.includes("multipart.append('photo',file,file.name)"));
 assert.ok(source.includes("input.dataset.f4FieldLabel=label;input.dataset.f4FormControl='1'"));
 console.log('AGENDA_INLINE_DATE_LOCATION_STATUS_CANCEL_PARTIAL_SAVE_OK');
}finally{await browser.close()}

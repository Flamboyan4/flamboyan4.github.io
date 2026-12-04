import {renderPage,modules} from './website-renderer.js?v=20261204-studio-preview-v6';
const API='https://api.flamboyan4.web.id/api/v2/admin/website';
const names={beranda:'Beranda',keuangan:'Kas Warga',kalender:'Kalender',projek:'Projek',komentar:'Obrolan',dokumentasi:'Dokumentasi',inventaris:'Inventaris'};
const icons={add:'M12 5v14M5 12h14',up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6',remove:'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 10v7m4-7v7',edit:'M4 20l4-1 12-12-4-4L4 15zM14 5l5 5',view:'M14 4h6v6m0-6-9 9M10 4H4v16h16v-6'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const clone=x=>JSON.parse(JSON.stringify(x));
// A frame may load before the portal runtime is mounted. One listener per
// module handles both the normal load and an explicit child readiness signal.
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||!['f4:studio-ready','f4:studio-page-ready'].includes(event.data?.type))return;
 const frame=[...document.querySelectorAll('iframe[data-f4-studio-preview]')].find(n=>n.contentWindow===event.source);
 frame?.f4StudioReady?.();
});
function connectPreview(frame,update){
 frame.dataset.f4StudioPreview='';frame.f4StudioReady=update;
 frame.addEventListener('load',update);
}
const slugOf=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70);
const fresh=()=>({title:'',description:'',layout:'article',menu:false,menuLabel:'',menuOrder:100,blocks:[]});
const iconChoices=[["","Bawaan"],["home","Rumah"],["bank","Daur ulang"],["book","Buku kas"],["cash","Dompet"],["cash-out","Tarik tunai"],["calendar","Kalender"],["clock","Riwayat"],["image","Foto"],["inventory","Inventaris"],["project","Projek"],["message","Obrolan"],["meeting","Rapat"],["pay","Pembayaran"],["user","Akun"],["superadmin","Perisai"],["donor","Pendanaan"]];
const pageTemplates={agenda:{title:'Agenda kegiatan',layout:'wide',blocks:[{type:'module',module:'agenda',text:'Agenda kegiatan'}]},projects:{title:'Projek warga',layout:'wide',blocks:[{type:'module',module:'projects',text:'Projek warga'}]},documentation:{title:'Dokumentasi',layout:'wide',blocks:[{type:'module',module:'documentation',text:'Dokumentasi warga'}]},bank:{title:'Perkembangan Bank Sampah',layout:'wide',blocks:[{type:'module',module:'bank-progress',text:'Perkembangan Bank Sampah'}]},info:{title:'Informasi lingkungan',layout:'article',blocks:[{type:'heading',text:'Informasi'},{type:'text',text:''}]}};
const blockTypes={heading:'Subjudul',text:'Teks',image:'Gambar',button:'Tombol tautan',module:'Data modul'};
const button=(label,fn,{icon,primary=false,danger=false,iconOnly=false}={})=>{
 const b=el('button',undefined,'f4-cms-btn'+(primary?' primary':'')+(danger?' danger':''));b.type='button';
 if(icon){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',icons[icon]);svg.append(p);b.append(svg)}
 if(!iconOnly)b.append(document.createTextNode(label));else{b.title=label;b.setAttribute('aria-label',label)}
 b.onclick=fn;return b;
};
const input=(label,value,change,{type='text',max=500,area=false}={})=>{
 const n=el(area?'textarea':'input');if(!area)n.type=type;n.placeholder=label;n.setAttribute('aria-label',label);n.title=label;n.value=value??'';if(type!=='number')n.maxLength=max;n.addEventListener('input',()=>change(n.value));return n;
};
const select=(label,value,choices,change)=>{
 const n=el('select');n.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option',t);o.value=v;n.append(o)}n.value=value;n.onchange=()=>change(n.value);return n;
};
const check=(label,value,change)=>{const l=el('label',undefined,'f4-cms-check');const n=el('input');n.type='checkbox';n.checked=!!value;n.onchange=()=>change(n.checked);l.append(n,document.createTextNode(label));return l};
const confirm=async message=>(await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).confirmDialog(message);
export async function mountStudio(root,{send}){
 let componentKey='cash',componentGroup='portal-home';
 let entries=[],siteDefault=null,tab='pages',editing=null,value=null,dirty=false,busy=false,phone=false,versionRows=[],query='',sequence=0,designAll=false,designPortal='portal',designPage='',device='pc',menuScope='portal';
 let refreshDesignEditor=null;
 const tabs=el('nav',undefined,'f4-cms-tabs'),body=el('div'),note=el('p',undefined,'f4-cms-note');note.setAttribute('role','status');
 root.replaceChildren(tabs,note,body);
 const current=()=>root.isConnected;
 const previewCache=new Map();
 const previewRead=url=>{if(!previewCache.has(url)){const task=send(url,{credentials:'omit'}).catch(e=>{previewCache.delete(url);throw e});previewCache.set(url,task)}return previewCache.get(url)};
 const status=(text,error=false)=>{if(current()){note.textContent=text;note.dataset.error=String(error)}};
 const persist=async(action,extra={})=>{
  if(busy||!current())return;
  const id=editing.id||slugOf(editing.slug||value.title);
  if(!id||id==='site'&&tab==='pages'){status('Alamat laman tidak valid.',true);return}
  if(action==='publish'&&!await confirm(tab==='pages'?'Publikasikan laman dan perubahan menu ini?':'Terapkan pengaturan website ke publik?'))return;
  if(action==='unpublish'&&!await confirm('Tarik publikasi? Draf dan riwayat versi tetap tersimpan.'))return;
  busy=true;const disabledBefore=new Map([...body.querySelectorAll('button')].map(b=>[b,b.disabled]));for(const b of disabledBefore.keys())b.disabled=true;status('Menyimpan…');
  try{
   const result=await send(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,revision:editing.revision||0,action,value,...extra})});
   if(!current())return;
   editing=result.entry;value=clone(editing.draft);dirty=false;
   entries=entries.filter(x=>x.id!==id).concat(editing);
   if(action==='publish'||action==='unpublish')document.dispatchEvent(new CustomEvent('f4:website-published'));
   status(action==='publish'?'Perubahan dipublikasikan.':action==='unpublish'?'Publikasi ditarik.':action==='restore'?'Versi dipulihkan sebagai draf.':'Draf tersimpan.');
   await versions();draw();
  }catch(e){status(e.message,true)}
  finally{busy=false;for(const [b,disabled] of disabledBefore)if(b.isConnected)b.disabled=disabled}
 };
 async function versions(){
  if(!editing?.id){versionRows=[];return}
  const id=editing.id;try{const result=await send(API+'?id='+encodeURIComponent(id));if(current()&&editing?.id===id)versionRows=result.versions||[]}catch{versionRows=[]}
 }
 function change(key,next,preview=true){value[key]=next;dirty=true;status('Perubahan belum disimpan.');if(preview)drawPreview()}
 function drawTabs(){
  tabs.replaceChildren();
  for(const [key,label] of [['pages','Laman'],['design','Editor visual'],['layout','Susunan'],['components','Komponen'],['menu','Menu'],['settings','Pengaturan'],['reports','PDF']]){
   const b=el('button',label);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(tab===key));
   b.onclick=async()=>{if(tab===key||busy)return;if(tab!=='pages'&&key!=='pages'&&editing?.id==='site'&&value){tab=key;draw();return}if(dirty&&!await confirm('Buang perubahan yang belum disimpan?'))return;tab=key;editing=null;value=null;dirty=false;versionRows=[];status('');if(tab!=='pages')openSite();else draw()};
   tabs.append(b);
  }
 }
 async function openSite(){
  editing=entries.find(x=>x.id==='site')||{id:'site',kind:'site',revision:0,draft:siteDefault,published:null};
  value=clone(editing.draft);dirty=false;versionRows=[];draw();await versions();if(current()&&tab!=='pages')draw();
 }
 async function edit(entry,template=null){
  if(busy||!current())return;
  editing=entry||{id:'',slug:'',revision:0,draft:{...fresh(),...(template?clone(template):{})},published:null};value=clone(editing.draft);dirty=false;versionRows=[];status('');draw();
  await versions();if(current()&&editing&&value)draw();
 }
 async function leave(){if(busy)return;if(dirty&&!await confirm('Buang perubahan yang belum disimpan?'))return;editing=null;value=null;versionRows=[];dirty=false;status('');draw()}
 function drawPreview(){
  const target=body.querySelector('.f4-cms-preview-frame .f4-cms-public');if(!value)return;
  if(target)renderPage(target,value,{preview:true,read:previewRead});
  const frame=body.querySelector('iframe[data-cms-page-preview]');if(frame)try{frame.contentWindow?.postMessage({type:'f4:studio-page',page:value},location.origin)}catch{}
 }
 function showHistory(parent){
  if(!versionRows.length)return;
  const box=el('details');box.append(el('summary','Riwayat versi ('+versionRows.length+')'));
  for(const v of versionRows){
   const row=el('div',undefined,'f4-cms-toolbar');
   row.append(el('span','v'+v.revision+' · '+({save:'Draf',publish:'Publikasi',unpublish:'Tarik publikasi',restore:'Pemulihan'}[v.action]||v.action)+' · '+String(v.created_at||'').slice(0,16)));
   if(v.revision!==editing.revision)row.append(button('Pulihkan draf',async()=>{if(await confirm('Pulihkan isi versi ini sebagai draf? Publikasi saat ini tidak berubah.'))await persist('restore',{restoreRevision:v.revision})}));
   box.append(row);
  }
  parent.append(box);
 }
 function showActions(parent){
  const actions=el('div',undefined,'f4-cms-actions');
  actions.append(button('Simpan draf',()=>persist('save')),button('Publikasikan',()=>persist('publish'),{primary:true}));
  if(editing.published)actions.append(button('Tarik publikasi',()=>persist('unpublish'),{danger:true}));
  parent.append(actions);
 }
 function listPages(){
  const toolbar=el('div',undefined,'f4-cms-toolbar');const find=input('Cari laman',query,v=>{query=v;renderRows()});find.style.maxWidth='260px';
  toolbar.append(find,select('Template laman','',[['','Pilih template…'],...Object.entries(pageTemplates).map(([k,t])=>[k,t.title])],key=>{if(pageTemplates[key])void edit(null,pageTemplates[key])}),button('Laman baru',()=>edit(null),{icon:'add',primary:true}));body.append(toolbar);
  const wrap=el('div',undefined,'f4-cms-scroll'),table=el('table',undefined,'f4-cms-table'),thead=el('thead'),tr=el('tr');for(const h of ['No','Laman','Status','Menu','Aksi'])tr.append(el('th',h,h==='No'?'f4-admin-row-no':''));thead.append(tr);const rows=el('tbody');table.append(thead,rows);wrap.append(table);body.append(wrap);
  function renderRows(){
   rows.replaceChildren();
   const pages=entries.filter(x=>x.kind==='page'&&(!query||[x.id,x.draft.title].join(' ').toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
   for(const p of pages){
    const row=el('tr'),title=el('td');title.append(el('strong',p.draft.title),el('small','/laman/?slug='+p.id));const state=el('td'),pill=el('span',p.published?'Terbit':'Draf','f4-cms-status');pill.dataset.live=String(!!p.published);state.append(pill);
    if(p.published&&JSON.stringify(p.draft)!==JSON.stringify(p.published))state.append(el('small','Draf baru'));
    const menu=el('td',p.published?.menu?'Tampil':'—'),ops=el('td'),a=el('div',undefined,'f4-cms-actions');a.append(button('Edit',()=>edit(p),{icon:'edit',iconOnly:true}));
    if(p.published){const link=el('a','Lihat','f4-cms-btn');link.href='/laman/?slug='+encodeURIComponent(p.id);link.target='_blank';link.rel='noopener';a.append(link)}
    ops.append(a);row.append(el('td',String(rows.rows.length+1),'f4-admin-row-no'),title,state,menu,ops);rows.append(row);
   }
   if(!pages.length){const r=el('tr'),cell=el('td',query?'Laman tidak ditemukan.':'Belum ada laman tambahan. Buat laman baru untuk memulai.');cell.colSpan=5;r.append(cell);rows.append(r)}
  }
  renderRows();
 }
 function styleControls(model,{block=false}={}){
  const box=el('details',undefined,'f4-cms-style-controls');box.append(el('summary',block?'Gaya blok':'Gaya laman'));
  const fields=[['background','Warna latar','color','#ffffff'],['text','Warna teks','color','#26344f'],['radius','Sudut (px)','number',0,0,32],['padding','Padding (px)','number',16,0,48],['align','Perataan','choice','left']];
  if(!block)fields.splice(2,0,['accent','Warna aksen','color','#5145cd'],['titleSize','Ukuran judul (px)','number',34,22,48]);
  for(const [key,label,type,fallback,min,max] of fields){
   const row=el('div',undefined,'f4-cms-style-row'),name=el('label',label);
   const val=model.style?.[key];
   let control;
   const set=v=>{model.style||={};if(v===null)delete model.style[key];else model.style[key]=v;dirty=true;status('Perubahan belum disimpan.');drawPreview()};
   if(type==='choice')control=select(label,val??fallback,[['left','Kiri'],['center','Tengah'],['right','Kanan']],v=>{set(v);reset.disabled=false});
   else{control=el('input');control.type=type;control.value=val??fallback;control.setAttribute('aria-label',label);if(type==='number'){control.min=String(min);control.max=String(max);control.step='1'}
    control.oninput=()=>{if(type==='number'&&(control.value===''||!control.validity.valid))return;set(type==='number'?Number(control.value):control.value);reset.disabled=false};
   }
   const reset=button('Reset '+label,()=>{set(null);control.value=fallback;reset.disabled=true},{icon:'remove',iconOnly:true});reset.disabled=val===undefined;
   row.append(name,control,reset);box.append(row);
  }
  return box;
 }
 function pageEditor(){
  const toolbar=el('div',undefined,'f4-cms-toolbar');toolbar.append(button('Semua laman',leave),el('span',editing.published?'Terbit · v'+editing.revision:editing.id?'Draf · v'+editing.revision:'Laman baru','f4-cms-status'));showActions(toolbar);body.append(toolbar);
  const layout=el('div',undefined,'f4-cms-editor'),fields=el('div',undefined,'f4-cms-fields'),preview=el('div',undefined,'f4-cms-preview');
  const titleInput=input('Judul laman',value.title,v=>{change('title',v);if(!editing.id&&!editing.slug)slugInput.value=slugOf(v)},{max:120});
  const slugInput=input('Alamat laman (slug)',editing.id||editing.slug||slugOf(value.title),v=>{editing.slug=slugOf(v);dirty=true;status('Perubahan belum disimpan.')},{max:70});slugInput.disabled=!!editing.id;
  fields.append(titleInput,slugInput,input('Deskripsi singkat / SEO',value.description,v=>change('description',v),{max:300,area:true}),
   select('Lebar laman',value.layout,[['article','Artikel'],['wide','Lebar']],v=>change('layout',v)));
  fields.append(styleControls(value));
  fields.append(check('Tampilkan pada menu Portal Utama',value.menu,v=>{change('menu',v,false);draw()}));
  if(value.menu)fields.append(input('Nama di menu (opsional)',value.menuLabel,v=>change('menuLabel',v,false),{max:40}),input('Urutan menu tambahan',value.menuOrder,v=>change('menuOrder',Number(v),false),{type:'number'}));
  const head=el('div',undefined,'f4-cms-toolbar');head.append(el('h3','Susunan blok'),select('Tambah blok','',[['','Tambah blok…'],...Object.entries(blockTypes)],v=>{
   if(!v)return;value.blocks.push(v==='module'?{type:v,module:'agenda',text:''}:v==='image'?{type:v,url:'',text:''}:v==='button'?{type:v,text:'',url:''}:{type:v,text:''});dirty=true;draw();
  }));fields.append(head);
  const blocks=el('div',undefined,'f4-cms-blocks');fields.append(blocks);
  value.blocks.forEach((block,i)=>{
   const box=el('div',undefined,'f4-cms-block'),bar=el('div',undefined,'f4-cms-row'),actions=el('div',undefined,'f4-cms-actions');
   const shift=d=>{const j=i+d;if(j<0||j>=value.blocks.length)return;[value.blocks[i],value.blocks[j]]=[value.blocks[j],value.blocks[i]];dirty=true;draw()};
   const up=button('Pindah atas',()=>shift(-1),{icon:'up',iconOnly:true}),down=button('Pindah bawah',()=>shift(1),{icon:'down',iconOnly:true});up.disabled=i===0;down.disabled=i===value.blocks.length-1;
   actions.append(up,down,button('Duplikat blok',()=>{if(value.blocks.length>=30){status('Maksimal 30 blok per laman.',true);return}value.blocks.splice(i+1,0,clone(block));dirty=true;draw()}),button('Hapus blok',()=>{value.blocks.splice(i,1);dirty=true;draw()},{icon:'remove',iconOnly:true,danger:true}));bar.append(el('strong',(i+1)+'. '+blockTypes[block.type]),actions);box.append(bar);
   const set=(k,v)=>{block[k]=v;dirty=true;status('Perubahan belum disimpan.');drawPreview()};
   if(block.type==='module')box.append(select('Sumber data',block.module,Object.entries(modules),v=>set('module',v)),input('Judul blok (opsional)',block.text,v=>set('text',v),{max:120}));
   else{
    if(block.type==='image')box.append(input('Tautan gambar HTTPS',block.url,v=>set('url',v),{max:1200}));
    box.append(input(block.type==='image'?'Keterangan gambar':block.type==='button'?'Teks tombol':block.type==='heading'?'Subjudul':'Isi teks',block.text,v=>set('text',v),{area:block.type==='text',max:block.type==='text'?4000:180}));
    if(block.type==='button')box.append(input('Tautan tujuan',block.url,v=>set('url',v),{max:1200}));
   }
   box.append(styleControls(block,{block:true}));blocks.append(box);
  });
  if(!value.blocks.length)blocks.append(el('p','Pilih jenis blok di atas.','f4-cms-note'));
  showHistory(fields);
  const previewBar=el('div',undefined,'f4-cms-toolbar');previewBar.append(el('h3','Pratinjau'),button(phone?'Mode PC':'Mode HP',()=>{phone=!phone;draw()}));const frame=el('div',undefined,'f4-cms-preview-frame');frame.dataset.phone=String(phone);frame.append(el('article',undefined,'f4-cms-public'));
  previewBar.append(button('Website asli',()=>{frame.hidden=true;const old=preview.querySelector('iframe[data-cms-page-preview]');if(old){old.parentElement.hidden=false;return}
   const viewport=el('div',undefined,'f4-studio-viewport'),live=el('iframe',undefined,'f4-studio-iframe');live.dataset.cmsPagePreview='';live.title='Pratinjau laman pada website asli';live.inert=true;live.tabIndex=-1;live.setAttribute('sandbox','allow-scripts allow-same-origin');
   connectPreview(live,drawPreview);live.src='/laman/?f4studio=preview&f4ui='+encodeURIComponent(document.documentElement.dataset.f4Release||'20261204-studio-preview-v6');viewport.append(live);preview.append(viewport);
   const fit=()=>{const width=phone?390:1366,scale=Math.min(1,viewport.clientWidth/width);live.style.width=width+'px';live.style.height='1000px';live.style.transform='scale('+scale+')';viewport.style.height=Math.ceil(1000*scale)+'px'};
   const observer=new ResizeObserver(()=>{if(!viewport.isConnected){observer.disconnect();return}fit()});observer.observe(viewport);fit();
  }),button('Konten',()=>{const live=preview.querySelector('iframe[data-cms-page-preview]');if(live)live.parentElement.hidden=true;frame.hidden=false}));
  preview.append(previewBar,frame);layout.append(fields,preview);body.append(layout);drawPreview();
 }

 const designPortals={portal:['Portal Utama','/'],bank:['Bank Sampah','/bank-sampah/'],book:['Pembukuan','/pembukuan/'],superadmin:['Superadmin','/superadmin/']};
 const designPages={portal:[['','Beranda'],['?halaman=kas-warga','Kas Warga'],['?halaman=kalender','Kalender'],['?halaman=projek','Projek'],['?halaman=komentar','Obrolan']],bank:[['','Beranda akun'],['?view=public','Portal publik']],book:[['','Beranda'],['?halaman=monitor','Iuran'],['?halaman=input','Input'],['?halaman=kas','Batch Kas'],['?halaman=laporan','Laporan'],['?halaman=riwayat','Riwayat']],superadmin:[['','Ringkasan sistem'],['?halaman=treasury','Pusat Keuangan'],['?halaman=accounts','Akun & Hak Akses'],['?halaman=content','Portal Utama'],['?halaman=bank','Bank Sampah'],['?halaman=masters','Data & Aturan']]};
 const designFields=[
  ['primary','Warna utama','color'],['tint','Warna latar aktif','color'],['line','Warna garis','color'],
  ['contentWidth','Lebar konten PC','number',760,1440,1008],['gutter','Margin konten PC','number',8,40,16],
  ['controlRadius','Sudut field','number',4,24,10],['controlHeight','Tinggi field','number',36,56,44],['inputFont','Ukuran teks input','number',13,18,14],
  ['panelRadius','Sudut panel','number',4,28,12],['sideIcon','Ukuran ikon sidebar','number',16,26,18],['sideRow','Tinggi menu sidebar','number',36,56,43],['gridGap','Jarak grid','number',8,32,16]
 ];
 function designEditor(){
  const wrapper=el('div',undefined,'f4-studio-workspace'),controls=el('section',undefined,'f4-studio-inspector'),canvas=el('section',undefined,'f4-studio-canvas'),bar=el('div',undefined,'f4-cms-toolbar');
  const frame=el('iframe',undefined,'f4-studio-iframe');frame.title='Pratinjau website asli';frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.setAttribute('tabindex','-1');frame.inert=true;
  const viewport=el('div',undefined,'f4-studio-viewport'),routeNote=el('p','Menyiapkan pratinjau…','f4-cms-note');routeNote.setAttribute('role','status');
  viewport.append(frame);canvas.append(bar,routeNote,viewport);
  let full=false,pending=false,requested='',loaded='';
  const site=()=>({design:value?.design||{},menus:value?.menus||{},nav:value?.nav,homeOrder:value?.homeOrder,components:value?.components,report:value?.report,options:value?.options});
  const sendPreview=()=>{try{frame.contentWindow?.postMessage({type:'f4:studio-design',design:value?.design||{},site:site()},location.origin)}catch{}};
  const target=()=>designPortals[designPortal][1]+designPage;
  async function pump(){
   if(pending||!frame.isConnected||requested===loaded)return;
   let bridge;try{bridge=frame.contentWindow?.F4StudioPreview}catch{}
   if(!bridge||!bridge.ready()){routeNote.textContent='Menyiapkan portal…';return}
   pending=true;const next=requested;routeNote.textContent='Membuka laman melalui SPA…';
   try{
    const ok=await bridge.navigate(next);
    if(!frame.isConnected)return;
    if(ok){loaded=next;sendPreview();routeNote.textContent='Pratinjau aktif · perubahan belum dipublikasikan.'}
    else routeNote.textContent='Laman belum dapat dibuka. Periksa akses akun atau pilih ulang laman.';
   }catch{routeNote.textContent='Pratinjau belum dapat berpindah. Pilih ulang laman.'}
   finally{pending=false;if(frame.isConnected&&requested!==next)void pump()}
  }
  function ready(){
   sendPreview();
   try{if(frame.contentWindow?.F4StudioPreview?.ready()&&requested===loaded)routeNote.textContent='Pratinjau aktif · perubahan belum dipublikasikan.'}catch{}
   void pump();
  }
  connectPreview(frame,ready);
  const route=()=>{requested=target();void pump()};
  const fit=()=>{
   const width=device==='hp'?390:device==='tablet'?768:Math.max(1024,window.innerWidth);
   const height=device==='hp'?844:device==='tablet'?1024:window.innerHeight;
   const scale=full?1:Math.min(1,viewport.clientWidth/width);
   frame.style.width=width+'px';frame.style.height=height+'px';frame.style.transform='scale('+scale+')';
   viewport.style.height=Math.ceil(height*scale)+'px';
  };
  const observer=new ResizeObserver(()=>{if(!viewport.isConnected){observer.disconnect();return}fit()});observer.observe(viewport);
  const pageSelect=select('Laman pratinjau',designPage,designPages[designPortal],v=>{designPage=v;route()});
  const portalSelect=select('Portal',designPortal,Object.entries(designPortals).map(([k,v])=>[k,v[0]]),v=>{
   designPortal=v;designPage='';pageSelect.replaceChildren();
   for(const [key,label] of designPages[v]){const o=el('option',label);o.value=key;pageSelect.append(o)}
   pageSelect.value='';renderFields();route();
  });
  const fullButton=button('Layar penuh 1:1',()=>{full=!full;canvas.toggleAttribute('data-f4-studio-full',full);fullButton.textContent=full?'Kembali ke editor':'Layar penuh 1:1';fit()});
  const scroll=d=>{try{(frame.contentWindow.F4ShellScroll||frame.contentWindow).scrollBy(0,d)}catch{}};
  bar.append(portalSelect,pageSelect,select('Ukuran layar',device,[['pc','PC'],['tablet','Tablet'],['hp','HP']],v=>{device=v;fit()}),fullButton,button('Gulir atas',()=>scroll(-500)),button('Gulir bawah',()=>scroll(500)));
  viewport.addEventListener('wheel',event=>{if(event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;event.preventDefault();scroll(event.deltaY)},{passive:false});
  const scopeNote=el('p','','f4-cms-note');
  controls.append(el('h3','Desain'),check('Terapkan ke semua portal',designAll,v=>{designAll=v;renderFields()}),scopeNote);
  const group=el('div',undefined,'f4-studio-fields');controls.append(group);
  const scope=()=>designAll?'global':designPortal;
  function write(key,val){const s=scope();value.design ||= {};value.design[s] ||= {};if(val===null){delete value.design[s][key];if(!Object.keys(value.design[s]).length)delete value.design[s]}else value.design[s][key]=val;dirty=true;status('Perubahan belum disimpan.');sendPreview()}
  function renderFields(){
   group.replaceChildren();const s=scope(),label=designPortals[designPortal][0];
   scopeNote.textContent=designAll?'Mengedit desain global. Nilai khusus '+label+' tetap lebih diutamakan.':'Perubahan hanya berlaku pada '+label+'.';
   const colors=designPortal==='bank'?['#087c6c','#e3f6f1','#b9e7dc']:designPortal==='book'?['#7035c9','#eee7ff','#e5dafa']:designPortal==='superadmin'?['#6650cc','#f1edff','#e4dff4']:['#5145cd','#edebfa','#dcd8f5'];
   for(const [i,[key,label,kind,min,max,fallback]] of designFields.entries()){
    const row=el('div',undefined,'f4-studio-field'),title=el('label',label),n=el('input');n.type=kind==='color'?'color':'range';n.setAttribute('aria-label',label);
    const own=value.design?.[s]?.[key],inherited=designAll?undefined:value.design?.global?.[key],override=designAll&&value.design?.[designPortal]?.[key]!==undefined;const base=kind==='color'?colors[i]:fallback;
    if(kind==='number'){n.min=String(min);n.max=String(max);n.step='1'}
    n.value=own??inherited??base;const amount=el('small',override?'Ditimpa desain portal':own===undefined?(inherited===undefined?'Bawaan':'Global'):String(own)+(kind==='number'?' px':''));
    n.addEventListener('input',()=>{const val=kind==='color'?n.value:Number(n.value);write(key,val);amount.textContent=override?'Ditimpa desain portal':String(val)+(kind==='number'?' px':'');reset.disabled=false});
    const reset=button('Reset '+label,()=>{write(key,null);renderFields()},{icon:'remove',iconOnly:true});reset.disabled=own===undefined;
    row.append(title,amount,n,reset);group.append(row);
   }
  }
  controls.append(button('Reset desain',async()=>{if(!await confirm('Hapus semua pengaturan desain pada lingkup ini?'))return;if(value.design)delete value.design[scope()];dirty=true;status('Perubahan belum disimpan.');renderFields();sendPreview()}));
  wrapper.append(controls,canvas);body.append(el('p','Pratinjau tetap berada dalam satu sesi. Pindah portal menggunakan navigasi SPA; data laman baru masih dapat dimuat dari sumber aslinya. Aksi transaksi tidak tersedia di pratinjau.','f4-cms-note'),wrapper);
  renderFields();requested=loaded=target();
  const url=new URL(loaded,location.origin);url.searchParams.set('f4studio','preview');url.searchParams.set('f4ui',document.documentElement.dataset.f4Release||'20261204-studio-preview-v6');frame.src=url.href;fit();
  return ()=>{renderFields();sendPreview()};
 }

 const menuRegistry={"bankPublic":{"label":"Bank Sampah · Publik","groups":[{"label":"Menu","items":[["dashboard","Beranda"],["setoran","Setoran"],["kegiatan","Kegiatan"],["informasi","Informasi"]]}]},"bankMember":{"label":"Bank Sampah · Anggota","groups":[{"label":"Menu","items":[["home","Beranda"],["saving","Tabungan"],["withdrawal","Pencairan"],["statement","Riwayat"],["memberreport","Laporan"]]},{"label":"Lainnya","items":[["memberinfo","Info Bank Sampah"],["memberdocs","Dokumentasi"]]}]},"bankAdmin":{"label":"Bank Sampah · Pengelola","groups":[{"label":"Menu","items":[["home","Beranda"],["rekonsiliasi","Cek & Sahkan"],["bank-admin-history","Riwayat"],["bank-admin-cash","Debit/Kredit"],["bank-payout-admin","Pencairan"]]},{"label":"Lainnya","items":[["master","Harga Barang"],["admin","Data Anggota"],["tabungan","Saldo Warga"],["laporan","Laporan"],["bank-admin-docs","Dokumentasi"],["deposit","Setoran"],["sale","Penjualan"]]}]},"book":{"label":"Pembukuan","groups":[{"label":"Menu","items":[["home","Beranda"],["monitor","Iuran"],["inputdata","Input Data"],["bookcash","Batch Kas"],["laporan","Laporan & Rekap"]]},{"label":"Lainnya","items":[["riwayat","Semua riwayat"],["dataacuan","Data Acuan"]]}]},"superadmin":{"label":"Superadmin","groups":[{"label":"Menu","items":[["overview","Ringkasan Sistem"],["website","Website"],["treasury","Pusat Keuangan"],["accounts","Akun & Hak Akses"],["content","Portal Utama"],["bank","Bank Sampah"],["masters","Data & Aturan"],["audit","Pengaturan & Audit"]]}]},"navbar":{"label":"Navbar lintas portal","groups":[{"label":"Portal","items":[["portal","Portal Utama"],["bank","Bank Sampah"],["book","Pembukuan"],["superadmin","Superadmin"],["donor","Laporan Donatur"]]}]},"dockPublic":{"label":"Menu bawah · Publik","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"]]}]},"dockWarga":{"label":"Menu bawah · Warga","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"],["finance","Keuangan"],["agenda","Agenda"],["profile","Profil"]]}]},"dockAdmin":{"label":"Menu bawah · Pengelola","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"],["deposit","Input"],["sale","Penjualan"],["report","Laporan"]]}]},"dockSuperadmin":{"label":"Menu bawah · Superadmin","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"],["input","Input"],["book","Buku Kas"],["superadmin","Superadmin"]]}]}};
 const homeRegistry=[["banner","Banner utama"],["cash","Kas lingkungan"],["agenda","Kalender & agenda"],["arisan","Arisan"],["projects","Projek"],["stories","Dokumentasi warga"],["chat","Obrolan warga"]];
 const componentGroups=[['portal-home','portal','','Portal Utama · Beranda',homeRegistry],...[["bank-public","bank","?view=public","Bank Sampah · Publik",[["bank-public-banner","Banner"],["bank-public-schedule","Jadwal penimbangan"],["bank-public-metrics","Ringkasan hasil"],["bank-public-waste","Jenis sampah"],["bank-public-guide","Cara menyetor"],["bank-public-trend","Grafik setoran"],["bank-public-types","Grafik jenis sampah"]]],["bank-home","bank","?halaman=dashboard","Bank Sampah · Beranda akun",[["bank-member-card","Kartu anggota"],["bank-member-balance","Total saldo anggota"],["bank-admin-balance","Ringkasan hasil pengelola"],["bank-admin-chart","Grafik setoran pengelola"],["bank-admin-schedule","Jadwal pengelola"],["bank-admin-operations","Aksi pengelola"],["bank-admin-shortcuts","Pintasan pengelola"]]],["bank-saving","bank","?halaman=pribadi","Bank Sampah · Tabungan anggota",[["bank-saving-balance","Saldo tabungan"],["bank-saving-chart","Grafik tabungan"],["bank-saving-history","Riwayat tabungan"]]],["bank-deposit","bank","?halaman=setoran","Bank Sampah · Setoran",[["bank-deposit-form","Panel setoran"]]],["bank-sale","bank","?halaman=penjualan","Bank Sampah · Penjualan",[["bank-sale-form","Panel penjualan"]]],["bank-report","bank","?halaman=laporan","Bank Sampah · Laporan pengelola",[["bank-report-overview","Ringkasan laporan"],["bank-report-controls","Filter laporan"],["bank-report-results","Hasil laporan"]]],["book-home","book","","Pembukuan · Beranda",[["book-balance","Saldo kas lorong"],["book-actions","Aksi utama"],["book-payments","Pembayaran warga"],["book-recent","Transaksi terakhir"],["book-attention","Perlu perhatian"]]],["book-monitor","book","?halaman=monitor","Pembukuan · Iuran",[["book-monitor-panel","Panel iuran"]]],["book-input","book","?halaman=input","Pembukuan · Input",[["book-input-panel","Panel input iuran"]]],["book-cash","book","?halaman=kas","Pembukuan · Batch Kas",[["book-cash-panel","Panel batch kas"]]],["book-report","book","?halaman=laporan","Pembukuan · Laporan",[["book-report-panel","Panel laporan"]]],["book-history","book","?halaman=riwayat","Pembukuan · Riwayat",[["book-history-panel","Panel riwayat"]]],["sa-overview","superadmin","?halaman=overview","Superadmin · Ringkasan",[["sa-overview-metrics","Ringkasan sistem"],["sa-overview-menu","Menu pengelolaan"]]],["sa-accounts","superadmin","?halaman=accounts","Superadmin · Akun",[["sa-accounts-panel","Panel akun"],["sa-accounts-filters","Filter akun"]]]]];
 function compactPreview(target,{portalKey='portal',page='',mobile=false,onPick=null}={}){
  const canvas=el('section',undefined,'f4-studio-canvas'),bar=el('div',undefined,'f4-cms-toolbar'),viewport=el('div',undefined,'f4-studio-viewport'),frame=el('iframe',undefined,'f4-studio-iframe');
  frame.title='Pratinjau website asli';frame.inert=true;frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.tabIndex=-1;
  let phoneMode=mobile;
  let selected='',availability=null,selectionFrame=0,childObserver=null;
  function markSelection(scroll=false){
   if(!onPick||!selected)return;
   try{
    const doc=frame.contentDocument;if(!doc)return;
    const nodes=[...doc.querySelectorAll('[data-f4-studio-component]')],node=nodes.find(n=>n.dataset.f4StudioComponent===selected&&n.getClientRects().length&&frame.contentWindow.getComputedStyle(n).visibility!=='hidden');
    for(const n of doc.querySelectorAll('[data-f4-studio-selected]'))if(n!==node)n.removeAttribute('data-f4-studio-selected');
    if(node){node.setAttribute('data-f4-studio-selected','');if(scroll)node.scrollIntoView({block:'center',behavior:'instant'});}
    if(availability)availability.textContent=node?'Komponen ditemukan pada halaman asli.':'Komponen belum terlihat pada pratinjau akun ini. Pilih laman atau akun yang memiliki akses.';
   }catch{if(availability)availability.textContent='Pratinjau belum siap.'}
  }
  function queueSelection(){if(selectionFrame)return;selectionFrame=requestAnimationFrame(()=>{selectionFrame=0;if(frame.isConnected)markSelection()})}
  const update=()=>{try{frame.contentWindow?.postMessage({type:'f4:studio-design',design:value?.design||{},site:{design:value?.design||{},menus:value?.menus||{},nav:value?.nav,homeOrder:value?.homeOrder,components:value?.components,report:value?.report,options:value?.options}},location.origin)}catch{}queueSelection()};
  update.select=(key,scroll=false)=>{selected=key;markSelection(scroll);queueSelection()};
  if(onPick)frame.addEventListener('load',()=>{
   childObserver?.disconnect();
   try{childObserver=new MutationObserver(queueSelection);childObserver.observe(frame.contentDocument.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-f4-studio-component','hidden','class']})}catch{}
   queueSelection();
  });
  const url=new URL(designPortals[portalKey][1]+page,location.origin);url.searchParams.set('f4studio','preview');url.searchParams.set('f4ui',document.documentElement.dataset.f4Release||'20261204-studio-preview-v6');
  connectPreview(frame,update);frame.src=url.href;
  const fit=()=>{const width=phoneMode?390:1366,scale=Math.min(1,viewport.clientWidth/width);frame.style.width=width+'px';frame.style.height='1000px';frame.style.transform='scale('+scale+')';viewport.style.height=Math.ceil(1000*scale)+'px'};
  bar.append(el('h3','Pratinjau'),button('PC / HP',()=>{phoneMode=!phoneMode;fit()}),button('Gulir ke bawah',()=>{try{(frame.contentWindow.F4ShellScroll||frame.contentWindow).scrollBy(0,650)}catch{}}),button('Ke atas',()=>{try{(frame.contentWindow.F4ShellScroll||frame.contentWindow).scrollTo(0,0)}catch{}}));
  bar.classList.add('f4-studio-compact-toolbar');viewport.append(frame);
  if(onPick){
   const overlay=el('div',undefined,'f4-studio-pick-overlay');overlay.title='Klik bagian website untuk mengedit';
   overlay.addEventListener('click',event=>{
    try{
     const rect=frame.getBoundingClientRect(),x=(event.clientX-rect.left)*frame.clientWidth/rect.width,y=(event.clientY-rect.top)*frame.clientHeight/rect.height;
     const nodes=[...frame.contentDocument.querySelectorAll('[data-f4-studio-component]')];
     const picked=nodes.filter(n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}).sort((a,b)=>{const r=a.getBoundingClientRect(),s=b.getBoundingClientRect();return r.width*r.height-s.width*s.height})[0];
     if(picked)onPick(picked.dataset.f4StudioComponent);
    }catch{}
   });
   overlay.addEventListener('wheel',event=>{event.preventDefault();try{(frame.contentWindow.F4ShellScroll||frame.contentWindow).scrollBy(0,event.deltaY)}catch{}},{passive:false});
   viewport.append(overlay);
  }
  canvas.append(bar);if(onPick){availability=el('p','Memuat komponen halaman asli…','f4-cms-note');availability.setAttribute('role','status');canvas.append(availability)}canvas.append(viewport);target.append(canvas);
  const ro=new ResizeObserver(()=>{if(!viewport.isConnected){ro.disconnect();childObserver?.disconnect();cancelAnimationFrame(selectionFrame);return}fit();queueSelection()});ro.observe(viewport);fit();
  return update;
 }
 function layoutEditor(){
  const wrapper=el('div',undefined,'f4-studio-workspace'),controls=el('section',undefined,'f4-studio-inspector');
  wrapper.append(controls);body.append(el('p','Susun bagian beranda Portal Utama. Data, tombol, dan koneksi modul tetap mengikuti halaman asli. Perubahan berlaku setelah publikasi.','f4-cms-note'),wrapper);
  const update=compactPreview(wrapper);
  const rows=el('div',undefined,'f4-studio-order-list');controls.append(el('h3','Urutan komponen'),rows);
  const defaults=homeRegistry.map(x=>x[0]);
  const set=order=>{value.homeOrder=order;dirty=true;status('Perubahan belum disimpan.');render();update()};
  let dragged='';
  function render(){
   rows.replaceChildren();const order=value.homeOrder||defaults;
   for(const [i,key] of order.entries()){
    const row=el('div',undefined,'f4-studio-order-row');row.draggable=true;row.dataset.component=key;
    const label=homeRegistry.find(x=>x[0]===key)?.[1]||key;
    const move=d=>{const next=order.slice(),j=i+d;if(j<0||j>=next.length)return;[next[i],next[j]]=[next[j],next[i]];set(next)};
    const up=button('Naik '+label,()=>move(-1),{icon:'up',iconOnly:true}),down=button('Turun '+label,()=>move(1),{icon:'down',iconOnly:true});up.disabled=i===0;down.disabled=i===order.length-1;
    const handle=el('span',String(i+1),'f4-studio-order-index');row.append(handle,el('strong',label),up,down);
    row.ondragstart=e=>{dragged=key;e.dataTransfer.setData('text/plain',key);e.dataTransfer.effectAllowed='move'};
    row.ondragover=e=>e.preventDefault();row.ondrop=e=>{e.preventDefault();const source=order.indexOf(dragged||e.dataTransfer.getData('text/plain'));if(source<0||source===i)return;const next=order.slice();next.splice(i,0,next.splice(source,1)[0]);set(next)};
    rows.append(row);
   }
  }
  controls.append(button('Reset susunan',()=>set(null)));render();
 }
 function extendedMenuEditor(){
  const selector=select('Area navigasi',menuScope,[['portal','Portal Utama'],...Object.entries(menuRegistry).map(([key,item])=>[key,item.label])],v=>{menuScope=v;draw()});
  const picker=el('div',undefined,'f4-cms-toolbar');picker.append(selector);body.append(picker);
  if(menuScope==='portal')return false;
  const spec=menuRegistry[menuScope],defs=spec.groups.flatMap(g=>g.items),defaults=()=>defs.map(([key])=>({key,label:''}));
  const wrap=el('div',undefined,'f4-studio-workspace f4-studio-menu-workspace'),controls=el('section',undefined,'f4-studio-inspector');wrap.append(controls);body.append(wrap);
  const scopePortal=menuScope.startsWith('bank')?'bank':menuScope==='book'?'book':menuScope==='superadmin'?'superadmin':'portal';
  const update=compactPreview(wrap,{portalKey:scopePortal,page:menuScope==='bankPublic'?'?view=public':'',mobile:menuScope.startsWith('dock')});
  controls.append(el('p',spec.fixed?'Nama menu dapat diatur. Posisi dan jumlah tombol utama dijaga.':'Urutkan menu dalam kelompoknya. Akses dan tujuan asli tidak diubah.','f4-cms-note'));
  const list=el('div',undefined,'f4-studio-order-list');controls.append(list);
  const saveRows=rows=>{value.menus||={};value.menus[menuScope]=rows;dirty=true;status('Perubahan belum disimpan.');update()};
  function render(){
   list.replaceChildren();
   const rows=clone(value.menus?.[menuScope]||defaults());
   let offset=0;
   for(const group of spec.groups){
    list.append(el('h3',group.label));
    for(let j=0;j<group.items.length;j++){
     const i=offset+j,item=rows[i],label=defs.find(d=>d[0]===item.key)?.[1]||item.key;
     const row=el('div',undefined,'f4-studio-menu-row'),actions=el('div',undefined,'f4-cms-actions');
     row.append(el('strong',label),input('Nama '+label,item.label,v=>{rows[i].label=v;saveRows(rows)},{max:40}),select('Ikon '+label,item.icon||'',iconChoices,v=>{if(v)rows[i].icon=v;else delete rows[i].icon;saveRows(rows)}));
     if(!spec.fixed){
      const move=d=>{const n=i+d;if(n<0||n>=rows.length)return;[rows[n],rows[i]]=[rows[i],rows[n]];saveRows(rows);render()};
      const up=button('Naik '+label,()=>move(-1),{icon:'up',iconOnly:true}),down=button('Turun '+label,()=>move(1),{icon:'down',iconOnly:true});up.disabled=j===0;down.disabled=j===group.items.length-1;actions.append(up,down);row.append(actions);
     }
     list.append(row);
    }
    offset+=group.items.length;
   }
  }
  controls.append(button('Reset menu',()=>{if(value.menus)delete value.menus[menuScope];dirty=true;status('Perubahan belum disimpan.');render();update()}));render();return true;
 }

 function componentEditor(){
  const wrapper=el('div',undefined,'f4-studio-workspace'),controls=el('section',undefined,'f4-studio-inspector'),fields=el('div',undefined,'f4-studio-fields');
  const group=componentGroups.find(x=>x[0]===componentGroup)||componentGroups[0],items=group[4];
  if(!items.some(x=>x[0]===componentKey))componentKey=items[0][0];
  const area=select('Laman komponen',group[0],componentGroups.map(x=>[x[0],x[3]]),v=>{componentGroup=v;draw()});
  const picker=select('Komponen halaman',componentKey,items,v=>{componentKey=v;render();update.select(componentKey,true)});
  controls.append(el('h3','Edit komponen asli'),area,picker,fields);wrapper.append(controls);
  body.append(el('p','Pilih portal dan laman, lalu klik bagian pada website asli atau pilih dari daftar. Pratinjau mengikuti hak akses akun aktif; tidak menyamar sebagai akun warga. Formulir dan perhitungan tidak diubah.','f4-cms-note'),wrapper);
  const update=compactPreview(wrapper,{portalKey:group[1],page:group[2],onPick:key=>{if(!items.some(x=>x[0]===key))return;componentKey=key;picker.value=key;render();update.select(key)}});
  update.select(componentKey);
  function write(key,val){
   value.components||={};value.components[componentKey]||={};
   if(val===null)delete value.components[componentKey][key];else value.components[componentKey][key]=val;
   if(!Object.keys(value.components[componentKey]).length)delete value.components[componentKey];
   dirty=true;status('Perubahan belum disimpan.');update();
  }
  function render(){
   fields.replaceChildren();
   fields.append(el('strong',items.find(x=>x[0]===componentKey)?.[1]||componentKey));
   const config=value.components?.[componentKey]||{};
   for(const [key,label,type,fallback] of [['background','Warna latar bagian','color','#ffffff'],['padding','Padding bagian (px)','range',0],['radius','Sudut bagian (px)','range',0]]){
    const row=el('div',undefined,'f4-studio-field'),n=el('input'),amount=el('small',config[key]===undefined?'Bawaan':String(config[key]));
    n.type=type;n.setAttribute('aria-label',label);
    if(type==='range'){n.min='0';n.max='32';n.step='1'}n.value=config[key]??fallback;
    const reset=button('Reset '+label,()=>{write(key,null);render()},{icon:'remove',iconOnly:true});reset.disabled=config[key]===undefined;
    n.oninput=()=>{const val=type==='range'?Number(n.value):n.value;write(key,val);amount.textContent=String(val);reset.disabled=false};
    row.append(el('label',label),amount,n,reset);fields.append(row);
   }
   if(['banner','stories'].includes(componentKey))fields.append(check('Tampilkan bagian',!config.hidden,v=>write('hidden',v?null:true)));
   fields.append(button('Reset komponen',()=>{if(value.components)delete value.components[componentKey];dirty=true;status('Perubahan belum disimpan.');render();update()}));
  }
  render();
 }
 function reportEditor(){
  const wrap=el('div',undefined,'f4-studio-workspace'),fields=el('section',undefined,'f4-studio-inspector'),info=el('section',undefined,'f4-studio-canvas');
  wrap.append(fields,info);body.append(wrap);
  const defaults={brand:'FLAMBOYAN 4 (HUMAS 3)',address:'RT 001 RW 026 • Pesona Kahuripan 2',approval:'Humas Flamboyan 4',accent:'#5b21b6'};
  const write=(key,v)=>{value.report||={};if(v===null||v==='')delete value.report[key];else value.report[key]=v;dirty=true;status('Perubahan belum disimpan.')};
  fields.append(el('h3','Kop & tanda tangan'),input('Nama pada kop',value.report?.brand||'',v=>write('brand',v),{max:48}),input('Alamat pada kop',value.report?.address||'',v=>write('address',v),{max:70}),input('Nama penandatangan',value.report?.approval||'',v=>write('approval',v),{max:32}));
  const color=el('input');color.type='color';color.setAttribute('aria-label','Warna garis kop');color.value=value.report?.accent||defaults.accent;color.oninput=()=>write('accent',color.value);
  const margin=select('Margin laporan',String(value.report?.margin??''),[['','Standar (25,4 mm)'],...Array.from({length:9},(_,i)=>[String(i+24),(i+24)+' mm'])],v=>write('margin',v?Number(v):null));
  fields.append(el('label','Warna garis kop'),color,el('label','Margin isi laporan'),margin,button('Reset pengaturan PDF',()=>{value.report={};dirty=true;status('Perubahan belum disimpan.');draw()}));
  info.append(el('h3','Pratinjau PDF asli'),el('p','Pratinjau memakai mesin cetak laporan yang sama dengan portal. Contoh hanya berisi data fiktif. Kop tetap berada di luar margin isi, tanda tangan tetap kanan bawah.','f4-cms-note'),button('Buat contoh PDF',()=>{
   if(!window.F4Pdf){status('Mesin PDF belum tersedia.',true);return}
   window.F4Pdf.openHTML('<!doctype html><html><head><title>Contoh laporan</title><style>table{width:100%;border-collapse:collapse;font:12px Arial}th,td{border:0.5px solid #000;padding:6px}th{background:#f3f3f3}h1{text-align:center;font:700 16px Arial}</style></head><body><h1>CONTOH LAPORAN</h1><table><thead><tr><th>No</th><th>Keterangan</th><th>Nominal</th></tr></thead><tbody><tr><td>1</td><td>Contoh transaksi</td><td>Rp10.000</td></tr></tbody></table></body></html>',{title:'Contoh laporan',standardReport:true,reportDesign:clone(value.report||{})});
  },{primary:true}),el('p','Pengaturan berlaku pada laporan standar yang menggunakan mesin PDF bersama, termasuk setoran RT. Resi dan data transaksi tidak diubah. Margin lebih besar dapat menambah halaman.','f4-cms-note'));
 }
 function siteEditor(){
  const bar=el('div',undefined,'f4-cms-toolbar');bar.append(el('h3',tab==='menu'?'Navigasi website':tab==='design'?'Desain & tema':tab==='layout'?'Susunan beranda':tab==='components'?'Komponen bawaan':tab==='reports'?'Standar laporan PDF':'Identitas website'));showActions(bar);body.append(bar);
  if(tab==='design'){const refresh=designEditor(),history=el('div');body.append(history);showHistory(history);refreshDesignEditor=()=>{bar.querySelector('.f4-cms-actions')?.remove();showActions(bar);history.replaceChildren();showHistory(history);refresh()};return}
  if(tab==='layout'){layoutEditor();showHistory(body);return}
  if(tab==='components'){componentEditor();showHistory(body);return}
  if(tab==='reports'){reportEditor();showHistory(body);return}
  if(tab==='settings'){
   const wrap=el('div',undefined,'f4-studio-workspace'),fields=el('div',undefined,'f4-cms-fields');wrap.append(fields);body.append(wrap);
   const update=compactPreview(wrap);
   const opt=(key,val)=>{value.options||={};if(val===''||val===null)delete value.options[key];else value.options[key]=val;dirty=true;status('Perubahan belum disimpan.');update()};
   fields.append(el('h3','Identitas'),input('Judul website',value.title,v=>change('title',v,false),{max:100}),input('Deskripsi website',value.description,v=>change('description',v,false),{max:300,area:true}),el('h3','Aset identitas'),input('Alamat logo (HTTPS / path)',value.options?.logo||'',v=>opt('logo',v),{max:1200}),input('Alamat favicon (HTTPS / path)',value.options?.favicon||'',v=>opt('favicon',v),{max:1200}),el('p','Kosongkan untuk kembali ke logo dan favicon bawaan. Judul dan deskripsi tetap berlaku pada Portal Utama.','f4-cms-note'),el('h3','Perilaku tampilan'),check('Animasi kemunculan halaman',value.options?.entrance!==false,v=>opt('entrance',v)),button('Reset identitas visual',()=>{value.options={};dirty=true;status('Perubahan belum disimpan.');draw()}));
  }else{
   if(extendedMenuEditor()){showHistory(body);return}
   body.append(el('p','Urutkan menu dalam kelompok Menu atau Lainnya. Menu akun dan hak akses tetap dilindungi. Beranda selalu tersedia.','f4-cms-note'));
   const groupOf=key=>['dokumentasi','inventaris'].includes(key)?'Lainnya':'Menu';
   let lastGroup='';
   for(const [i,item] of value.nav.entries()){
    const group=groupOf(item.key);if(group!==lastGroup){body.append(el('h3',group));lastGroup=group}
    const row=el('div',undefined,'f4-cms-nav-row');row.append(el('strong',names[item.key]),input('Nama menu (opsional)',item.label,v=>{item.label=v;dirty=true;status('Perubahan belum disimpan.')},{max:40}));
    const icon=select('Ikon '+names[item.key],item.icon||'',iconChoices,v=>{if(v)item.icon=v;else delete item.icon;dirty=true;status('Perubahan belum disimpan.')});row.append(icon);
    const visible=check('Tampil',item.visible,v=>{item.visible=v;dirty=true;status('Perubahan belum disimpan.')});if(item.key==='beranda')visible.querySelector('input').disabled=true;row.append(visible);
    const actions=el('div',undefined,'f4-cms-actions');const move=d=>{const j=i+d;if(j<0||j>=value.nav.length||groupOf(value.nav[j].key)!==group)return;[value.nav[i],value.nav[j]]=[value.nav[j],value.nav[i]];dirty=true;draw()};const up=button('Pindah atas',()=>move(-1),{icon:'up',iconOnly:true}),down=button('Pindah bawah',()=>move(1),{icon:'down',iconOnly:true});up.disabled=i===0||groupOf(value.nav[i-1].key)!==group;down.disabled=i===value.nav.length-1||groupOf(value.nav[i+1].key)!==group;actions.append(up,down);row.append(actions);body.append(row);
   }
   const extra=el('div',undefined,'f4-cms-toolbar');extra.append(el('h3','Menu laman tambahan'),button('Kelola laman',async()=>{if(dirty&&!await confirm('Buang perubahan yang belum disimpan?'))return;tab='pages';editing=null;value=null;dirty=false;draw()}));body.append(extra);
   const published=entries.filter(x=>x.kind==='page'&&x.published?.menu).sort((a,b)=>a.published.menuOrder-b.published.menuOrder);
   for(const p of published)body.append(el('p',p.published.menuLabel||p.published.title));
   if(!published.length)body.append(el('p','Belum ada laman tambahan yang dipublikasikan ke menu.','f4-cms-note'));
  }
  showHistory(body);
 }
 function draw(){if(!current())return;drawTabs();if(tab==='design'&&refreshDesignEditor&&body.querySelector('.f4-studio-workspace')){refreshDesignEditor();return}refreshDesignEditor=null;body.replaceChildren();if(tab==='pages'){if(editing&&value)pageEditor();else listPages()}else if(value)siteEditor()}
 try{const data=await send(API);if(!current())return;entries=data.entries||[];siteDefault=data.siteDefault;draw()}
 catch(e){status(e.message,true);body.append(button('Coba lagi',()=>mountStudio(root,{send})))}
}

import {renderPage,modules,bindingFields,defaultBindingFields} from './website-renderer.js?v=20261204-studio-binding-v17';
const API='https://api.flamboyan4.web.id/api/v2/admin/website';
const names={beranda:'Beranda',keuangan:'Kas Warga',kalender:'Kalender',projek:'Projek',komentar:'Obrolan',dokumentasi:'Dokumentasi',inventaris:'Inventaris'};
const icons={add:'M12 5v14M5 12h14',up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6',remove:'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 10v7m4-7v7',edit:'M4 20l4-1 12-12-4-4L4 15zM14 5l5 5',view:'M14 4h6v6m0-6-9 9M10 4H4v16h16v-6'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const clone=x=>JSON.parse(JSON.stringify(x));
const slugOf=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70);
const fresh=()=>({title:'',description:'',layout:'article',menu:false,menuLabel:'',menuOrder:100,blocks:[]});
const iconChoices=[["","Bawaan"],["home","Rumah"],["bank","Daur ulang"],["book","Buku kas"],["cash","Dompet"],["cash-out","Tarik tunai"],["calendar","Kalender"],["clock","Riwayat"],["image","Foto"],["inventory","Inventaris"],["project","Projek"],["message","Obrolan"],["meeting","Rapat"],["pay","Pembayaran"],["user","Akun"],["superadmin","Perisai"],["donor","Pendanaan"]];
const pageTemplates={agenda:{title:'Agenda kegiatan',layout:'wide',blocks:[{type:'module',module:'agenda',text:'Agenda kegiatan'}]},projects:{title:'Projek warga',layout:'wide',blocks:[{type:'module',module:'projects',text:'Projek warga'}]},documentation:{title:'Dokumentasi',layout:'wide',blocks:[{type:'module',module:'documentation',text:'Dokumentasi warga'}]},bank:{title:'Perkembangan Bank Sampah',layout:'wide',blocks:[{type:'module',module:'bank-progress',text:'Perkembangan Bank Sampah'}]},info:{title:'Informasi lingkungan',layout:'article',blocks:[{type:'heading',text:'Informasi'},{type:'text',text:''}]}};
const blockTypes={heading:'Subjudul',text:'Teks',image:'Gambar',button:'Tombol tautan',module:'Data modul'};
const blockLibrary=[
 {label:'Konten',items:[
  ['heading','Subjudul','Judul bagian','M4 6h16M4 12h10M4 18h16',{type:'heading',text:''}],
  ['text','Teks','Paragraf informasi','M4 5h16M4 10h16M4 15h16M4 20h10',{type:'text',text:''}],
  ['image','Gambar','Foto dengan keterangan','M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 8h.01',{type:'image',url:'',text:''}],
  ['button','Tombol tautan','Aksi menuju laman','M4 7h16v10H4zM9 12h6m-2-2 2 2-2 2',{type:'button',url:'',text:''}]
 ]},
 {label:'Modul terhubung',items:Object.entries(modules).map(([key,name])=>[key,name,'Data publik otomatis',({agenda:'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16',projects:'M4 7h6l2 3h8v10H4z',documentation:'M3 5h18v14H3zM3 15l5-5 5 5 3-3 5 5','bank-progress':'M4 19V5m0 14h16M8 15l4-5 4 3 4-7'})[key],{type:'module',module:key,text:''}])}
];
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
const confirm=async message=>(await import('/portal-live/site-dialog.js?v=20261222-finance-polish-v2')).confirmDialog(message);
export async function mountStudio(root,{send}){
 let entries=[],siteDefault=null,tab='pages',editing=null,value=null,dirty=false,busy=false,phone=false,versionRows=[],query='',sequence=0;
 
 const tabs=el('nav',undefined,'f4-cms-tabs'),body=el('div'),note=el('p',undefined,'f4-cms-note');note.setAttribute('role','status');
 root.replaceChildren(tabs,note,body);
 const current=()=>root.isConnected;
 const previewCache=new Map();
 let assetRequest=null;
 const readAssets=(reload=false)=>{
  if(reload)assetRequest=null;
  if(!assetRequest){
   const task=send('https://api.flamboyan4.web.id/api/v2/gallery',{credentials:'omit'}).then(data=>{
    if(data?.ok===false||!Array.isArray(data?.photos))throw Error('Galeri publik belum dapat dimuat.');
    const albums=new Map((Array.isArray(data.albums)?data.albums:[]).map(a=>[String(a.id),String(a.title||'Album')]));
    const suppressed=new Set(Array.isArray(data.suppressedDriveIds)?data.suppressedDriveIds.map(String):[]);
    const seen=new Set(),photos=[];
    for(const p of data.photos){
     if(!p||!['baru','ditinjau'].includes(p.status)||suppressed.has(String(p.driveId)))continue;
     let u;try{u=new URL(p.url)}catch{continue}
     if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!p.driveId)continue;
     const id=String(p.driveId),encoded=encodeURIComponent(id);
     const valid=id.startsWith('r2:')?u.origin==='https://api.flamboyan4.web.id'&&u.pathname==='/api/v2/gallery/image/'+encoded:u.origin==='https://lh3.googleusercontent.com'&&u.pathname==='/d/'+encoded;
     if(!valid||seen.has(u.href))continue;seen.add(u.href);
     photos.push({url:u.href,album:String(p.albumId||''),caption:String(p.caption||'').slice(0,180)});
    }
    return {albums,photos};
   }).catch(e=>{if(assetRequest===task)assetRequest=null;throw e});
   assetRequest=task;
  }
  return assetRequest;
 };
 function assetPicker(block,choose){
  const panel=el('details',undefined,'f4-cms-assets');panel.append(el('summary','Pilih dari galeri publik'));
  const tools=el('div',undefined,'f4-cms-asset-tools'),results=el('div',undefined,'f4-cms-asset-grid'),notice=el('p',undefined,'f4-cms-note');notice.setAttribute('role','status');
  let data=null,filter='',album='',limit=24,request=0;
  const search=input('Cari foto atau album','',v=>{filter=v.toLowerCase().trim();limit=24;render()});
  const albums=select('Filter album','',[['','Semua album']],v=>{album=v;limit=24;render()});
  const reload=button('Muat ulang galeri',()=>void load(true));
  const more=button('Tampilkan lebih banyak',()=>{limit+=24;render()});more.hidden=true;
  tools.append(search,albums,reload);panel.append(tools,notice,results,more);
  function render(){
   if(!panel.isConnected||!data)return;
   const matches=data.photos.filter(p=>(!album||p.album===album)&&(!filter||[p.caption,data.albums.get(p.album)||''].join(' ').toLowerCase().includes(filter)));
   notice.textContent=matches.length?matches.length+' foto publik tersedia.':'Tidak ada foto yang cocok.';
   results.replaceChildren();
   for(const photo of matches.slice(0,limit)){
    const name=photo.caption||data.albums.get(photo.album)||'Foto publik';
    const item=button('Pilih '+name,()=>{if(busy||!panel.isConnected||!value?.blocks.includes(block))return;choose(photo);panel.open=false});
    item.textContent='';item.classList.add('f4-cms-asset');item.setAttribute('aria-label','Pilih '+name);item.setAttribute('aria-pressed',String(block.url===photo.url));
    const img=el('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=photo.url;
    item.append(img,el('span',name));results.append(item);
   }
   more.hidden=matches.length<=limit;
  }
  async function load(force=false){
   const seq=++request;data=null;results.replaceChildren();more.hidden=true;notice.textContent='Memuat galeri publik…';reload.disabled=true;
   try{const next=await readAssets(force);if(seq!==request||!panel.isConnected)return;data=next;
    albums.replaceChildren();const first=el('option','Semua album');first.value='';albums.append(first);
    for(const key of new Set(data.photos.map(p=>p.album))){if(!key||!data.albums.has(key))continue;const opt=el('option',data.albums.get(key));opt.value=key;albums.append(opt)}
    if(![...albums.options].some(o=>o.value===album))album='';albums.value=album;render();
   }catch{if(seq===request&&panel.isConnected)notice.textContent='Galeri gagal dimuat. Gunakan Muat ulang galeri.'}
   finally{if(seq===request&&panel.isConnected)reload.disabled=false}
  }
  panel.addEventListener('toggle',()=>{if(panel.open&&!data&&!reload.disabled)void load()});
  return panel;
 }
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
  if(!block)fields.splice(2,0,['accent','Warna aksen','color','#2451B8'],['titleSize','Ukuran judul (px)','number',34,22,48]);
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
  const head=el('div',undefined,'f4-cms-toolbar');head.append(el('h3','Susunan blok'),el('span',value.blocks.length+' / 30','f4-cms-status'));fields.append(head);
  const library=el('details',undefined,'f4-cms-library');library.open=!value.blocks.length;
  library.append(el('summary','Tambah blok dari library'));
  for(const group of blockLibrary){
   library.append(el('h4',group.label));const grid=el('div',undefined,'f4-cms-library-grid');
   for(const [key,name,description,path,defaults] of group.items){
    const add=button('Tambah '+name,()=>{if(value.blocks.length>=30){status('Maksimal 30 blok per laman.',true);return}value.blocks.push(clone(defaults));dirty=true;draw();const rows=body.querySelectorAll('.f4-cms-block');rows[rows.length-1]?.querySelector('input:not([type=checkbox]),textarea,select')?.focus({preventScroll:false})},{iconOnly:false});
    add.textContent='';add.setAttribute('aria-label','Tambah '+name);add.dataset.libraryKey=key;add.disabled=value.blocks.length>=30;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);
    const copy=el('span');copy.append(el('strong',name),el('small',description));add.append(svg,copy);grid.append(add);
   }
   library.append(grid);
  }
  fields.append(library);
  const blocks=el('div',undefined,'f4-cms-blocks');fields.append(blocks);
  value.blocks.forEach((block,i)=>{
   const box=el('div',undefined,'f4-cms-block'),bar=el('div',undefined,'f4-cms-row'),actions=el('div',undefined,'f4-cms-actions');
   const shift=d=>{const j=i+d;if(j<0||j>=value.blocks.length)return;[value.blocks[i],value.blocks[j]]=[value.blocks[j],value.blocks[i]];dirty=true;draw()};
   const up=button('Pindah atas',()=>shift(-1),{icon:'up',iconOnly:true}),down=button('Pindah bawah',()=>shift(1),{icon:'down',iconOnly:true});up.disabled=i===0;down.disabled=i===value.blocks.length-1;
   actions.append(up,down,button('Duplikat blok',()=>{if(value.blocks.length>=30){status('Maksimal 30 blok per laman.',true);return}value.blocks.splice(i+1,0,clone(block));dirty=true;draw()}),button('Hapus blok',()=>{value.blocks.splice(i,1);dirty=true;draw()},{icon:'remove',iconOnly:true,danger:true}));bar.append(el('strong',(i+1)+'. '+blockTypes[block.type]),actions);box.append(bar);
   const set=(k,v)=>{block[k]=v;dirty=true;status('Perubahan belum disimpan.');drawPreview()};
   if(block.type==='module'){
    box.append(select('Sumber data',block.module,Object.entries(modules),v=>{block.module=v;if(block.binding){delete block.binding.fields;if(!Object.keys(block.binding).length)delete block.binding}dirty=true;status('Perubahan belum disimpan.');draw()}),input('Judul blok (opsional)',block.text,v=>set('text',v),{max:120}));
    const binding=el('details',undefined,'f4-cms-binding');binding.open=true;binding.append(el('summary','Pengaturan data'),el('p','Data publik otomatis mengikuti modul sumber. Judul selalu ditampilkan.','f4-cms-note'));
    const update=(key,v)=>{block.binding||={};block.binding[key]=v;dirty=true;status('Perubahan belum disimpan.');drawPreview()};
    const controls=el('div',undefined,'f4-cms-binding-controls');
    const limit=el('label','Jumlah data');limit.append(select('Jumlah data',String(block.binding?.limit??6),Array.from({length:12},(_,i)=>[String(i+1),String(i+1)]),v=>update('limit',Number(v))));
    const arrangement=el('label','Tampilan data');arrangement.append(select('Tampilan data',block.binding?.layout||'list',[['list','Daftar'],['grid','Grid']],v=>update('layout',v)));
    controls.append(limit,arrangement);binding.append(controls);
    const fields=el('div',undefined,'f4-cms-binding-fields');fields.append(el('strong','Informasi yang ditampilkan'));
    for(const [key,label] of bindingFields[block.module]||[]){
     fields.append(check(label,(block.binding?.fields??defaultBindingFields(block.module)).includes(key),checked=>{const selected=new Set(block.binding?.fields??defaultBindingFields(block.module));if(checked)selected.add(key);else selected.delete(key);update('fields',[...selected])}));
    }
    binding.append(fields,button('Reset pengaturan data',()=>{delete block.binding;dirty=true;status('Perubahan belum disimpan.');draw()}));box.append(binding);
   }
   else{
    if(block.type==='image'){
     const urlInput=input('Tautan gambar HTTPS',block.url,v=>set('url',v),{max:1200});
     box.append(urlInput,assetPicker(block,photo=>{block.url=photo.url;urlInput.value=photo.url;dirty=true;status('Perubahan belum disimpan.');drawPreview()}));
    }
    box.append(input(block.type==='image'?'Keterangan gambar':block.type==='button'?'Teks tombol':block.type==='heading'?'Subjudul':'Isi teks',block.text,v=>set('text',v),{area:block.type==='text',max:block.type==='text'?4000:180}));
    if(block.type==='button')box.append(input('Tautan tujuan',block.url,v=>set('url',v),{max:1200}));
   }
   box.append(styleControls(block,{block:true}));blocks.append(box);
  });
  if(!value.blocks.length)blocks.append(el('p','Pilih blok dari library di atas.','f4-cms-note'));
  showHistory(fields);
  const previewBar=el('div',undefined,'f4-cms-toolbar');previewBar.append(el('h3','Pratinjau'),button(phone?'Mode PC':'Mode HP',()=>{phone=!phone;draw()}));const frame=el('div',undefined,'f4-cms-preview-frame');frame.dataset.phone=String(phone);frame.append(el('article',undefined,'f4-cms-public'));

  preview.append(previewBar,frame);layout.append(fields,preview);body.append(layout);drawPreview();
 }

 function designEditor(){
  const wrap=el('section',undefined,'f4-studio-live-entry');
  wrap.append(el('h3','Edit langsung pada website'),el('p','Buka halaman asli dalam satu sesi editor. Pilih portal, komponen atau susunan, ubah desain, dan gunakan undo/redo. Draf tidak berlaku bagi warga sebelum dipublikasikan.','f4-cms-note'));
  const start=button('Mulai edit langsung',async()=>{
   if(!window.F4LiveStudio){status('Editor langsung belum tersedia. Muat ulang website.',true);return}
   start.disabled=true;
   try{await window.F4LiveStudio.open({site:clone(value),revision:editing.revision||0,dirty,mode:({layout:'layout',components:'component',menu:'menu',settings:'settings'})[tab]||'theme'})}catch(e){status(e.message,true)}finally{start.disabled=false}
  },{primary:true});
  wrap.append(start);body.append(wrap);return ()=>{};
 }
 function reportEditor(){
  const wrap=el('div',undefined,'f4-studio-workspace'),fields=el('section',undefined,'f4-studio-inspector'),info=el('section',undefined,'f4-studio-canvas');
  wrap.append(fields,info);body.append(wrap);
  const defaults={brand:'FLAMBOYAN 4 (HUMAS 3)',address:'RT 001 RW 026 • Pesona Kahuripan 2',approval:'Humas Flamboyan 4',accent:'#2451B8'};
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
  if(tab==='reports'){reportEditor();showHistory(body);return}
  designEditor();showHistory(body);
 }
 function draw(){if(!current())return;drawTabs();body.replaceChildren();if(tab==='pages'){if(editing&&value)pageEditor();else listPages()}else if(value)siteEditor()}
 try{const data=await send(API);if(!current())return;entries=data.entries||[];siteDefault=data.siteDefault;draw()}
 catch(e){status(e.message,true);body.append(button('Coba lagi',()=>mountStudio(root,{send})))}
}

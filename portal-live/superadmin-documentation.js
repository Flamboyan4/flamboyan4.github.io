// All documentation stores remain authoritative. No file copies or implicit migration.
const gallery='https://api.flamboyan4.web.id/api/v2/gallery';
const text=v=>String(v??'').trim(),list=v=>Array.isArray(v)?v:[];
const folder=v=>text(v).match(/\/folders\/([\w-]+)/)?.[1]||'';
const drive=v=>text(v).match(/\/file\/d\/([\w-]+)/)?.[1]||text(v).match(/[?&]id=([\w-]+)/)?.[1]||'';
const category=v=>({bank_sampah:'Bank Sampah',kerja_bakti:'Kerja Bakti',rapat:'Rapat',kegiatan:'Kegiatan'}[text(v)]||text(v).replace(/^Bank Sampah\s*[:/]\s*/i,'')||'Tanpa kategori');
const isBank=v=>/^bank[_ -]?sampah(?:\s*[:/]|$)/i.test(text(v));
const portal=v=>v==='bank-sampah'?'Bank Sampah':v==='portal'?'Portal Utama':'Belum diketahui';
const date=v=>{const s=text(v).slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(s)?new Date(s+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):s||'—'};
export function combineDocumentation({legacy=[],bank=[],galleryData={},archive={},bankScoped=()=>false,bankFolderLink=()=>''}={}){
 const albums=[],media=[],byId=new Map(),byFolder=new Map(),seenDrive=new Set(),seenMedia=new Set();
 function add(a,merge=true){
  const old=byId.get(a.id)||(merge&&a.folder?byFolder.get(a.folder):null);
  if(old){byId.set(a.id,old);return}
  albums.push(a);byId.set(a.id,a);
  if(a.folder){byFolder.set(a.folder,a);byId.set('gfolder:'+a.folder,a)}
 }
 const mirrors=new Map(list(bank).map(x=>[String(x.id),x]));
 for(const x of list(legacy)){
  if(!x.id||/^Pindah Bank Sampah\s*[:/]/i.test(text(x.category)))continue;
  const mirror=mirrors.get(String(x.id)),b=bankScoped(x)||Boolean(mirror&&bankScoped(mirror));
  if(b&&mirror)continue;
  add({id:String(x.id),title:text(x.title)||'Tanpa judul',date:x.event_on,category:category(x.category),portal:b?'bank-sampah':'portal',uploader:'Pengelola',source:'legacy',status:x.visibility||'publik',folder:folder(x.drive_url),url:text(x.drive_url),raw:x});
 }
 for(const x of list(bank)){
  if(!x.id)continue;const url=bankFolderLink(x)||'';
  add({id:String(x.id),title:text(x.title)||'Tanpa judul',date:x.event_on,category:category(x.category),portal:bankScoped(x)?'bank-sampah':'portal',uploader:'Pengelola',source:'bank',status:x.visibility||x.status,folder:folder(url),url,raw:{...x,_f4_bank_kind:'bank_albums',drive_url:url}});
 }
 for(const x of list(galleryData.albums)){
  if(!x.id)continue;
  const personal=String(x.id).startsWith('galbum:resident:');
  add({id:String(x.id),title:text(x.title)||'Album warga',date:x.created_at||x.date,category:category(x.category),portal:isBank(x.category)?'bank-sampah':'portal',uploader:text(x.uploader)||'Warga',source:'gallery',status:x.status,folder:personal?'':text(x.drive_folder_id||x.folder),url:'',raw:x},false);
 }
 function push(m){if(!seenMedia.has(m.id)){seenMedia.add(m.id);media.push(m)}}
 for(const x of list(galleryData.photos)){
  if(x.driveId)seenDrive.add(String(x.driveId));
  if(!x.id||x.status==='dihapus')continue;
  const a=byId.get(String(x.albumId));
  push({id:String(x.id),albumId:a?.id||String(x.albumId),album:a?.title||'Album tidak terdaftar',title:text(x.caption||x.filename)||'Foto warga',date:x.date,category:category(x.category||a?.raw?.category),portal:isBank(x.category)?'bank-sampah':a?.portal||'portal',uploader:text(x.uploader)||'Warga',source:'gallery',status:x.status,type:'foto',url:text(x.url),raw:x});
 }
 for(const x of list(galleryData.bankMedia)){
  const a=byId.get(String(x.albumId));if(!a||!x.id)continue;
  const id=drive(x.url);if(id&&seenDrive.has(id))continue;if(id)seenDrive.add(id);
  push({id:String(x.id),albumId:a.id,album:a.title,title:text(x.caption)||'Media album',date:a.date,category:a.category,portal:a.portal,uploader:a.uploader,source:'bank',status:x.status,type:x.type||'foto',url:text(x.url),raw:x});
 }
 for(const a of albums){
  if(!a.folder||a.status==='disembunyikan'||a.status==='privat')continue;
  for(const x of list(archive.folders?.[a.folder])){
   const id=text(x.id).replace(/^gdrive:/,'');if(!id||seenDrive.has(id))continue;seenDrive.add(id);
   const type=x.type==='video'?'video':'foto';
   push({id:'gdrive:'+id,albumId:a.id,album:a.title,title:text(x.caption||x.name)||(type==='video'?'Video arsip':'Foto arsip'),date:x.date||a.date,category:a.category,portal:a.portal,uploader:a.uploader,source:'archive',status:'publik',type,url:text(x.url)||'https://drive.google.com/file/d/'+encodeURIComponent(id)+'/view',thumb:type==='foto'?'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w160':'',raw:x});
  }
 }
 const counts=new Map();for(const m of media)counts.set(m.albumId,(counts.get(m.albumId)||0)+1);
 for(const a of albums)a.count=counts.get(a.id)||0;
 albums.sort((a,b)=>text(b.date).localeCompare(text(a.date))||a.title.localeCompare(b.title,'id'));media.sort((a,b)=>text(b.date).localeCompare(text(a.date)));
 return {albums,media,reports:list(galleryData.reports),comments:list(galleryData.comments),byId};
}
export async function mountDocumentation(root,ctx){
 const el=(tag,t='',cls='')=>{const n=document.createElement(tag);if(t!=='')n.textContent=t;if(cls)n.className=cls;return n};
 const button=(t,fn,cls='f4-admin-btn')=>{const b=el('button',t,cls);b.type='button';b.onclick=fn;return b};
 const post=(url,p)=>ctx.send(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
 const state={tab:'albums',portal:ctx.initialPortal||'',category:'',uploader:'',album:'',query:'',page:0};
 let model,errors=[],loading=false;
 const snapshot={legacy:[],bank:[],galleryData:{},archive:{}};
 root.replaceChildren();
 const tabs=el('nav','','f4-doc-tabs'),toolbar=el('div','','f4-doc-toolbar'),message=el('p','','f4-admin-note'),tableRoot=el('div','','f4-doc-table'),pager=el('div','','f4-doc-pager');message.setAttribute('role','status');root.append(tabs,toolbar,message,tableRoot,pager);
 const current=()=>ctx.current()&&root.isConnected;
 const status=t=>{if(current())message.textContent=t};
 function link(url,label='Buka'){if(!/^https:\/\//i.test(text(url)))return el('span','—','f4-admin-muted');const a=el('a',label,'f4-admin-source-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function select(label,items,value,onChange){const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of items){const o=el('option',t);o.value=v;s.append(o)}s.value=items.some(x=>x[0]===value)?value:'';s.onchange=()=>onChange(s.value);return s}
 function action(label,fn,danger=false){const b=button(label,async()=>{if(b.disabled||!current())return;b.disabled=true;try{await fn()}catch(e){status(e.message||'Tindakan gagal')}finally{b.disabled=false}},'f4-admin-btn'+(danger?' f4-admin-danger':''));return b}
 const confirm=(title,body,label)=>ctx.confirm(title,body,label,true,true);
 async function load(){
  if(loading)return;loading=true;status('Memuat dokumentasi…');
  const failures=new Map();
  async function read(url,valid){
   let last;
   for(let attempt=0;attempt<2;attempt++){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
    try{const data=await ctx.send(url,{signal:controller.signal});if(!valid(data))throw Error('Respons tidak lengkap');return data}
    catch(e){last=e;if(!current())throw e}
    finally{clearTimeout(timer)}
   }
   throw last;
  }
  function refresh(){
   if(!current())return;
   errors=[...failures].map(([label,detail])=>label+' belum dapat dimuat'+(detail?' ('+detail+')':''));
   model=combineDocumentation({...snapshot,bankScoped:ctx.bankScoped,bankFolderLink:ctx.bankFolderLink});
   draw();
   if(loading)status('Memuat pembaruan · '+(errors.length?errors.join(' · '):''));
  }
  async function source(label,task,apply){
   try{apply(await task());failures.delete(label)}
   catch(e){failures.set(label,String(e?.message||'').slice(0,100))}
   finally{refresh()}
  }
  const tasks=[
   source('Dokumentasi lama',()=>read(ctx.base+'documentation',d=>Array.isArray(d.data)),d=>snapshot.legacy=d.data),
   source('Album Bank Sampah',()=>read(ctx.bankApi+'albums?limit=500',d=>Array.isArray(d.data)),d=>snapshot.bank=d.data),
   source('Indeks arsip Drive',()=>fetch('/assets/data/portal-photo-index.json',{cache:'no-store',signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}),d=>snapshot.archive=d)
  ];
  // Prefer the combined endpoint (one authenticated request). Retry only the
  // failed collections using section-specific reads; never replace admin data
  // with a public-only subset, or clear the last successful collection.
  tasks.push((async()=>{
   const labels={photos:'Foto warga',albums:'Album warga',comments:'Komentar',reports:'Laporan',bankMedia:'Media Bank Sampah'};
   let data={};
   try{data=await read(gallery+'/admin',d=>d&&d.ok!==false&&Object.keys(labels).some(k=>Array.isArray(d[k])))}
   catch(e){for(const label of Object.values(labels))failures.set(label,String(e?.message||'').slice(0,100))}
   for(const key of Object.keys(labels))if(Array.isArray(data[key])){snapshot.galleryData[key]=data[key];failures.delete(labels[key])}
   refresh();
   await Promise.all(Object.keys(labels).filter(key=>!Array.isArray(data[key])).map(key=>source(labels[key],()=>read(gallery+'/admin?section='+encodeURIComponent(key),d=>Array.isArray(d[key])),d=>snapshot.galleryData[key]=d[key])));
  })());
  await Promise.allSettled(tasks);
  if(!current())return;loading=false;
  const g=snapshot.galleryData;if(list(g.photos).length>=500||list(g.albums).length>=150||list(g.reports).length>=100||list(g.bankMedia).length>=1000)failures.set('Batas API tercapai; daftar mungkin','');
  refresh();
 }
 const filterValues=(rows,key,caption)=>[['',caption],...[...new Set(rows.map(x=>x[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id')).map(v=>[v,v])];
 function draw(){
  if(!current()||!model)return;const previous=toolbar.querySelector('input');const focused=previous===document.activeElement;const cursor=focused?previous.selectionStart:null;tabs.replaceChildren();
  for(const [key,title,total] of [['albums','Album',model.albums.length],['media','Foto & Video',model.media.length],['reports','Laporan',model.reports.length]]){
   const b=button(title+' · '+total,()=>{state.tab=key;state.page=0;state.album='';state.category='';state.uploader='';draw()},'f4-doc-tab');b.setAttribute('aria-pressed',String(state.tab===key));tabs.append(b);
  }
  toolbar.replaceChildren();const search=el('input','','f4-doc-search');search.type='search';search.dataset.f4FormControl='';search.placeholder=state.tab==='reports'?'Cari laporan':'Cari dokumentasi';search.setAttribute('aria-label',search.placeholder);search.value=state.query;search.oninput=()=>{state.query=search.value;state.page=0;drawRows()};toolbar.append(search);
  const rows=state.tab==='albums'?model.albums:model.media;
  if(state.tab!=='reports'){
   const change=(k,v)=>{state[k]=v;state.page=0;draw()};
   toolbar.append(select('Portal',[['','Semua portal'],['portal','Portal Utama'],['bank-sampah','Bank Sampah']],state.portal,v=>change('portal',v)),select('Kategori',filterValues(rows,'category','Semua kategori'),state.category,v=>change('category',v)),select('Pengunggah',filterValues(rows,'uploader','Semua pengunggah'),state.uploader,v=>change('uploader',v)));
   if(state.tab==='media')toolbar.append(select('Album',[['','Semua album'],...model.albums.map(a=>[a.id,a.title])],state.album,v=>change('album',v)));
  }
  toolbar.append(iconAction(button('Muat ulang',load)));if(state.tab==='albums'){const add=button('Tambah',()=>ctx.create(state.portal),'f4-admin-btn f4-admin-primary f4-admin-icon-label');add.title='Tambah album';add.setAttribute('aria-label','Tambah album');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','18');svg.setAttribute('height','18');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d','M12 5v14M5 12h14');svg.append(p);add.prepend(svg);toolbar.append(add)}if(focused){search.focus({preventScroll:true});if(cursor!==null)search.setSelectionRange(cursor,cursor)}drawRows();
 }
 function matching(rows){const q=state.query.toLowerCase().trim();return rows.filter(x=>(!state.portal||x.portal===state.portal)&&(!state.category||x.category===state.category)&&(!state.uploader||x.uploader===state.uploader)&&(!state.album||x.albumId===state.album)&&(!q||[x.title,x.album,x.uploader,x.category,x.status,x.date].some(v=>text(v).toLowerCase().includes(q))))}
 function table(headers){const scroll=el('div','','f4-obligation-scroll'),t=el('table','','f4-obligation-grid f4-doc-grid'),head=el('thead'),tr=el('tr');const no=el('th','No','f4-admin-row-no');no.scope='col';tr.append(no);for(const h of headers)tr.append(el('th',h));head.append(tr);t.append(head);const body=el('tbody');t.append(body);scroll.append(t);tableRoot.append(scroll);return body}
 function row(body,cells){const tr=el('tr');tr.append(el('td',String(state.page*30+body.rows.length+1),'f4-admin-row-no'));for(const c of cells){const td=el('td');td.append(typeof c==='string'?el('span',c):c);tr.append(td)}body.append(tr)}
 function details(title,sub){const d=el('div','','f4-doc-details');d.append(el('strong',title));if(sub)d.append(el('small',sub));return d}
 const actionIcons={
  'Lihat media':'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  'Buka media':'M14 4h6v6m0-6-9 9M10 4H4v16h16v-6',
  'Edit':'M4 20l4-1 12-12-4-4L4 15zM14 5l5 5',
  'Hapus':'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 10v7m4-7v7',
  'Arsipkan':'M4 9h16v12H4zM3 4h18v5H3zM10 13h4',
  'Pindah':'M3 7h7l2 2h9v11H3zM10 14h7m-3-3 3 3-3 3',
  'Sembunyikan':'M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M6 6C3.5 8 2 12 2 12s4 7 10 7c1.3 0 2.5-.3 3.6-.8M10 5.2C17 4 22 12 22 12s-.8 1.5-2 3',
  'Muat ulang':'M20 11a8 8 0 1 0-2 6M20 4v7h-7'
 };
 function iconAction(control){
  const label=control.textContent.trim();if(!label||control.tagName==='SPAN')return control;
  const key=label.startsWith('Sembunyikan')?'Sembunyikan':label.startsWith('Lihat')||label==='Tampilkan'?'Lihat media':label;
  const path=actionIcons[key]||actionIcons['Buka media'];
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);
  control.replaceChildren(svg);control.title=label;control.setAttribute('aria-label',label);control.classList.add('f4-doc-icon-action');control.dataset.iconOnly='';return control;
 }
 function operations(...buttons){const d=el('div','','f4-doc-actions');d.append(...buttons.filter(Boolean).map(iconAction));return d}
 function modal(title,build){const d=el('dialog','','f4-project-detail-dialog f4-doc-dialog'),head=el('div','','f4-project-detail-head');const close=button('Tutup',()=>d.close());close.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>';close.title='Tutup';close.setAttribute('aria-label','Tutup');close.setAttribute('data-f4-keep-label','');head.append(el('h2',title),close);d.append(head);const form=el('form','','f4-doc-dialog-form'),note=el('p','','f4-admin-note');form.append(note);d.append(form);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});build(form,note,d);d.showModal()}
 function editGalleryAlbum(a){modal('Edit album',(form,note,d)=>{
  const name=el('input');name.placeholder='Nama album';name.setAttribute('aria-label','Nama album');name.value=a.title;name.required=true;name.minLength=3;name.maxLength=100;
  const c=select('Kategori',[['','Tanpa kategori'],['kegiatan','Kegiatan'],['kerja_bakti','Kerja Bakti'],['rapat','Rapat'],['bank_sampah','Bank Sampah']],text(a.raw.category),()=>{}),save=button('Simpan',()=>{},'f4-admin-btn f4-admin-primary');save.type='submit';form.prepend(name,c);form.append(save);
  form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{if(name.value.trim()!==a.title)await post(gallery+'/admin',{action:'rename_album',albumId:a.id,title:name.value.trim()});if(c.value!==text(a.raw.category))await post(gallery+'/category',{albumId:a.id,category:c.value});d.close();await load()}catch(e){note.textContent=e.message;save.disabled=false}};
 })}
 function albumActions(a){
  const view=button('Lihat media',()=>{state.tab='media';state.album=a.id;state.portal='';state.category='';state.uploader='';state.query='';state.page=0;draw()});
  if(a.source==='gallery')return operations(view,a.status==='aktif'?action('Edit',()=>editGalleryAlbum(a)):null,a.status==='aktif'?action('Arsipkan',async()=>{if(await confirm('Arsipkan album?','Album dan foto disembunyikan dari publik. File tetap tersimpan.','Arsipkan')){await post(gallery+'/admin',{action:'delete_album',albumId:a.id});await load()}},true):null);
  return operations(view,button('Edit',()=>ctx.edit(a.raw)),action('Hapus',async()=>{if(await confirm('Hapus album?','Catatan album dihapus melalui sumber asal.','Hapus')){await post(a.source==='bank'?ctx.bankApi+'albums/delete':ctx.base+'documentation',a.source==='bank'?{id:a.id}:{action:'delete',id:a.id});await load()}},true));
 }
 function movePhoto(m){modal('Pindah album',(form,note,d)=>{
  const valid=model.albums.filter(a=>a.id!==m.albumId&&a.status!=='disembunyikan'&&a.status!=='privat'&&(a.source==='gallery'||a.source==='legacy'));
  const s=select('Album tujuan',[['','Pilih album tujuan'],...valid.map(a=>[a.id,a.title])],'',()=>{});s.required=true;const save=button('Pindahkan',()=>{},'f4-admin-btn f4-admin-primary');save.type='submit';form.prepend(s);form.append(save);
  form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await post(gallery+'/admin',{action:'move_photo',photoId:m.id,albumId:s.value});d.close();await load()}catch(e){note.textContent=e.message;save.disabled=false}};
 })}
 function mediaActions(m){
  if(m.source!=='gallery')return operations(link(m.url,'Buka media'));
  return operations(link(m.url,'Lihat'),action('Pindah',()=>movePhoto(m)),action(m.status==='disembunyikan'?'Tampilkan':'Sembunyikan',async()=>{await post(gallery+'/admin',{action:m.status==='disembunyikan'?'review_photo':'hide_photo',photoId:m.id});await load()}),action('Hapus',async()=>{if(await confirm('Hapus foto?','Foto dipindah ke sampah Drive atau dihapus dari penyimpanan sesuai sumbernya.','Hapus')){await post(gallery+'/admin',{action:'delete_photo',photoId:m.id});await load()}},true));
 }
 function reportActions(r,target){
  const comment=model.comments.find(c=>c.id===r.targetId);
  if(comment)return operations(action('Sembunyikan komentar',async()=>{if(await confirm('Sembunyikan komentar?',comment.message,'Sembunyikan')){await post(gallery+'/admin',{action:'hide_comment',id:comment.id});await load()}}));
  if(target?.source==='gallery'&&target.albumId)return operations(link(target.url,'Lihat foto'),target.status!=='disembunyikan'?action('Sembunyikan foto',async()=>{if(await confirm('Sembunyikan foto?',target.title,'Sembunyikan')){await post(gallery+'/admin',{action:'hide_photo',photoId:target.id});await load()}}):null);
  if(target&&model.albums.includes(target))return albumActions(target);
  return target?operations(link(target.url,'Lihat')):el('span','Target tidak tersedia','f4-admin-muted');
 }
 function drawRows(){
  if(!model||!current())return;tableRoot.replaceChildren();pager.replaceChildren();
  const rows=state.tab==='albums'?matching(model.albums):state.tab==='media'?matching(model.media):model.reports.filter(r=>!state.query||[r.type,r.reason,r.targetId].some(v=>text(v).toLowerCase().includes(state.query.toLowerCase())));
  const size=30,max=Math.max(0,Math.ceil(rows.length/size)-1);state.page=Math.min(state.page,max);status(rows.length+' data'+(errors.length?' · '+errors.join(' · '):''));
  if(!rows.length){tableRoot.append(el('p','Tidak ada data yang cocok.','f4-admin-note'));return}
  const visible=rows.slice(state.page*size,(state.page+1)*size);
  if(state.tab==='albums'){
   const body=table(['Album','Tanggal','Kategori','Portal','Pengunggah','Media','Akses','Aksi']);
   for(const a of visible)row(body,[details(a.title,a.source==='gallery'?'Album warga':a.source==='bank'?'Album pengelola':'Arsip dokumentasi'),date(a.date),a.category,portal(a.portal),a.uploader,String(a.count),text(a.status)||'—',albumActions(a)]);
  }else if(state.tab==='media'){
   const body=table(['Foto / Video','Album','Tanggal','Kategori','Portal','Pengunggah','Status','Aksi']);
   for(const m of visible){const info=el('div','','f4-doc-media-name'),thumb=m.type==='foto'?(m.thumb||m.source==='gallery'&&m.url):'';if(thumb&&/^https:\/\//i.test(thumb)){const img=el('img');img.src=thumb;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();info.append(img)}info.append(details(m.title,m.type==='video'?'Video':'Foto'));row(body,[info,m.album,date(m.date),m.category,portal(m.portal),m.uploader,text(m.status)||'—',mediaActions(m)])}
  }else{
   const body=table(['Laporan','Target','Tanggal','Status target','Aksi']);
   for(const r of visible){const target=model.media.find(m=>m.id===r.targetId)||model.byId.get(r.targetId);row(body,[details(r.reason||'Laporan warga',r.type),target?.title||text(r.targetId),date(r.date),text(target?.status)||'—',reportActions(r,target)])}
  }
  if(max){const prev=button('Sebelumnya',()=>{state.page--;drawRows()}),next=button('Berikutnya',()=>{state.page++;drawRows()});prev.disabled=state.page===0;next.disabled=state.page===max;pager.append(prev,el('span',(state.page+1)+' / '+(max+1)),next)}
 }
 await load();
}

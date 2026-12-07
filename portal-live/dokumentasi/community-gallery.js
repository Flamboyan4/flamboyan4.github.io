/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/dokumentasi/community-gallery.js",function(__f4){


/* Galeri Warga: satu unggahan bisa satu atau banyak foto. Semua interaksi disimpan di D1. */
(()=>{'use strict';
const API='https://api.flamboyan4.web.id/api/v2/gallery';
const icons={
 upload:'<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
 heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
 comment:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
 share:'<path d="M14 3l8 8-8 8v-5C8 14 4.5 16 2 21c0-8 4-13 12-14V3Z" stroke-linecap="round" stroke-linejoin="round"/>',
 close:'<path d="M18 6 6 18M6 6l12 12"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
 trash:'<path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6M10 10v7m4-7v7"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>',
 more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
 flag:'<path d="M5 22V4m0 1q5-4 9 0t7 0v12q-4 4-9 0t-7 0"/>',
 camera:'<path d="M14 4h-4L8 7H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="14" r="3.5"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
 edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 images:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/><circle cx="13" cy="12" r="1.5"/><path d="m9 19 4-4 3 3 2-2 3 3"/>',
 sparkle:'<path d="m12 2 2.3 6.7L21 11l-6.7 2.3L12 20l-2.3-6.7L3 11l6.7-2.3L12 2z"/>'
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
const elem=(tag,cls='',content)=>{const e=__f4.globals.document.createElement(tag);if(cls)e.className=cls;if(content!==__f4.globals.undefined)e.textContent=(0,__f4.globals.String)(content);return e};
const button=(label,icon,fn,cls='')=>{
 const b=elem('button','f4g-btn '+cls);b.type='button';
 if(icon){const i=elem('span');i.innerHTML=svg(icon);b.append(i)}
 if(label!==null)b.append(elem('span','',label));
 if(fn)b.addEventListener('click',fn);return b;
};
const endpoint=path=>API+path;
const get=async path=>{
 const r=await (0,__f4.globals.fetch)(endpoint(path),{credentials:'include',cache:'no-store'});
 const data=await r.json().catch(()=>({}));
 if(!r.ok||data.ok===false)throw (0,__f4.globals.Error)(data.error||'HTTP '+r.status);
 return data;
};
const post=async(path,payload)=>{
 const r=await (0,__f4.globals.fetch)(endpoint(path),{method:'POST',credentials:'include',cache:'no-store',
  headers:{'content-type':'application/json'},body:__f4.globals.JSON.stringify(payload)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok||data.ok===false)throw (0,__f4.globals.Error)(data.error||'HTTP '+r.status);
 return data;
};
let user=null,ready=false,collection=null,photoTarget=null,albumTarget=null,sessionChecked=false;
const activeSession=async()=>{
 try{const r=await (0,__f4.globals.fetch)('https://api.flamboyan4.web.id/api/v2/auth/session',{credentials:'include',cache:'no-store'});const data=await r.json();user=r.ok?data.account:null;}
 catch{user=null}
 sessionChecked=true;return user;
};
const signedIn=async()=>{
 const who=await activeSession();
 if(!who){__f4.window.f4ShowLogin?.();throw (0,__f4.globals.Error)('Silakan login sebagai warga terlebih dahulu.')}
 return who;
};
let popupSequence=0;
function popup(title,wide=false,commentSheet=false){
 const shade=elem('div','f4g-overlay'+(commentSheet?' f4g-comment-overlay':''));shade.setAttribute('role','presentation');
 const panel=elem('section','f4g-panel'+(wide?' wide':''));panel.setAttribute('role','dialog');
 panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);
 const head=elem('header','f4g-head'),strong=elem('strong','',title);
 const closeBtn=button(null,'close',()=>close());closeBtn.setAttribute('aria-label','Tutup');
 const body=elem('div','f4g-body');
 const token='gallery-dialog-'+(++popupSequence);
 const cleanups=[];let closed=false;
 __f4.globals.history.pushState({...__f4.globals.history.state,f4gDialog:token},'',__f4.globals.location.href);
 const close=(fromHistory=false)=>{
  if(closed)return;
  closed=true;
  for(const cleanup of cleanups)try{cleanup()}catch{}
  shade.remove();__f4.globals.document.removeEventListener('keydown',escapeKey);
  __f4.window.removeEventListener('popstate',onBack);
  if(!fromHistory&&__f4.globals.history.state?.f4gDialog===token)__f4.globals.history.back();
 };
 const onBack=()=>{if(__f4.globals.history.state?.f4gDialog!==token)close(true)};
 const escapeKey=e=>{
  if(e.key!=='Escape'||shade!==[...__f4.globals.document.querySelectorAll('.f4g-overlay')].at(-1))return;
  e.preventDefault();e.stopPropagation();close();
 };
 head.append(strong,closeBtn);panel.append(head,body);shade.append(panel);
 shade.addEventListener('click',e=>{if(e.target===shade)close()});
 __f4.globals.document.addEventListener('keydown',escapeKey);__f4.window.addEventListener('popstate',onBack);__f4.globals.document.body.append(shade);

 return {body,close,panel,head,onClose:fn=>cleanups.push(fn)};
}

function toast(note){
 __f4.globals.document.querySelector('.f4g-toast')?.remove();
 const n=elem('div','f4g-toast',note);n.setAttribute('role','status');__f4.globals.document.body.append(n);
 (0,__f4.globals.setTimeout)(()=>n.remove(),2600);
}
function notice(note){
 const dlg=popup('Informasi');
 dlg.body.append(elem('p','f4g-note',note),button('Tutup','close',dlg.close));
}
function confirmAction(question,action){
 const dlg=popup('Konfirmasi');
 dlg.body.append(elem('p','f4g-note',question));
 const row=elem('div','f4g-row end');
 row.append(button('Batal','close',dlg.close),button('Lanjutkan','arrow',async()=>{
  dlg.close();await action();
 },'primary'));dlg.body.append(row);
}
function renameAction(current,action){
 const dlg=popup('Ubah Nama Album');
 const control=field(dlg.body,'Nama album','input','Nama album baru');
 control.value=current;control.maxLength=100;
 const row=elem('div','f4g-row end');
 row.append(button('Batal','close',dlg.close),button('Simpan','arrow',async()=>{
  const name=control.value.trim();if(name.length<3){message(dlg.body,'Nama album minimal 3 karakter.',true);return}
  try{await action(name);dlg.close()}catch(e){message(dlg.body,e.message,true)}
 },'primary'));
 dlg.body.append(row);control.focus();
}
function manualCopy(url){
 const dlg=popup('Salin Tautan');
 const input=field(dlg.body,'Tautan langsung ke galeri','input');input.value=url;input.readOnly=true;input.select();
 dlg.body.append(button('Salin Tautan','share',async()=>{
  try{await __f4.globals.navigator.clipboard.writeText(url);dlg.close();toast('Tautan berhasil disalin.')}
  catch{input.select()}
 },'primary'));
}

const message=(container,text,bad=false)=>{
 let p=container.querySelector('.f4g-status');
 if(!p){p=elem('p','f4g-status');container.append(p)}
 p.textContent=text||'';p.hidden=!text;p.classList.toggle('error',bad);return p;
};
function field(parent,label,tag='input',placeholder='',ownPicker=false){
 const wrap=elem('div','f4g-field'),lab=elem('label','',label),control=elem(tag);
 control.placeholder=placeholder;if(ownPicker)control.dataset.noCustom='1';lab.append();wrap.append(lab,control);parent.append(wrap);return control;
}
// Only share validated canonical public photo pages. No long URL or alternate-host fallback.
const shareLinks=new __f4.globals.Map();
function prepareShare(target){
 if(!target?.id||!target.albumId)return __f4.globals.Promise.resolve(null);
 const key=target.type+':'+target.albumId+':'+(target.type==='photo'?target.id:'');
 if(!shareLinks.has(key)){
  const ready=post('/share',{type:target.type,id:target.id,albumId:target.albumId})
   .then(async data=>{
    const short=new __f4.globals.URL(data.url);
    const match=/^\/(?:s|foto)\/([A-Za-z0-9_-]{8})\/?$/.exec(short.pathname);
    if(!match)return null;
    return match[1];
   }).catch(()=>null);
  shareLinks.set(key,ready);
  void ready.then(url=>{if(!url)shareLinks.delete(key)});
 }
 return shareLinks.get(key);
}
async function share(target){
 const code=await prepareShare(target);
 if(!code){toast('Tautan pendek foto belum tersedia.');return}
 const shared=await import('/portal-live/public-share.js?v=20261202-premium-portal-v1');
 let url;try{url=await shared.preferredShareURL(code)}catch{toast('Tautan pendek foto belum tersedia.');return}
 if(!url)return;
 if(__f4.globals.navigator.share){try{await __f4.globals.navigator.share({title:target.title||'Dokumentasi Flamboyan 4',url});return}catch(e){if(e.name==='AbortError')return}}
 try{await __f4.globals.navigator.clipboard.writeText(url);toast('Tautan berhasil disalin.')}catch{manualCopy(url)}
}
// An existing Portal Utama photo can be cross-published by its uploader.
// This edits a program tag, not the file or a second copy of its reactions.
async function f4BankPhotoProgramControl(host,target){
 host.querySelector('.f4g-bank-program-button')?.remove();
 if(!/^f4photo:[-\w:]{8,180}$/.test((0,__f4.globals.String)(target?.id||'')))return;
 try{
  const state=await get('/category?type=photo&id='+(0,__f4.globals.encodeURIComponent)(target.id));
  if(!host.isConnected||photoTarget?.id!==target.id)return;
  if(!state.canEdit&&state.category!=='bank_sampah')return;
  let category=(0,__f4.globals.String)(state.category||'');
  const tag=button(null,'images',null,'f4g-bank-program-button');
  tag.setAttribute('aria-label','Tag program Bank Sampah');
  tag.title='Tampilkan foto yang sama di Dokumentasi Bank Sampah';
  const label=elem('span');tag.append(label);
  const draw=()=>{
   label.textContent=category==='bank_sampah'?'Bank Sampah':'Tag Bank Sampah';
   if(category==='bank_sampah'){const mark=elem('span','f4g-program-check');mark.innerHTML=svg('check');label.append(mark)}
   tag.setAttribute('aria-pressed',(0,__f4.globals.String)(category==='bank_sampah'));
  };
  draw();tag.disabled=!state.canEdit;
  if(state.canEdit)tag.onclick=async()=>{
   tag.disabled=true;
   const next=category==='bank_sampah'?'':'bank_sampah';
   try{
    await post('/category',{type:'photo',id:target.id,category:next});
    category=next;draw();
    toast(next?'Foto juga tampil di Dokumentasi Bank Sampah.':'Tag program Bank Sampah dihapus.');
   }catch(error){notice('Tag program belum dapat diubah: '+error.message)}
   finally{tag.disabled=false}
  };
  host.append(tag);
 }catch(error){
  if(!/HTTP 404|tidak ditemukan/.test((0,__f4.globals.String)(error.message||'')))__f4.globals.console.warn('Tag program foto belum dimuat:',error);
 }
}
function socialButtons(host,target,isPhoto,onLoaded){
 host.replaceChildren();
 if(!target?.id)return;
 // One active request per button; the D1 server enforces one like per account.
 // Ignore stale initial reads that arrive after a user has already clicked.
 let pending=false,interacted=false;
 const like=button('0','heart',async()=>{
  if(pending)return;
  pending=true;interacted=true;like.disabled=true;
  try{
   await signedIn();
   const result=await post('/react',{type:target.type,id:target.id});
   if(like.isConnected&&host.contains(like)){updateSocial(result);onLoaded?.(result)}
  }catch(e){if(user)notice(e.message)}
  finally{
   pending=false;
   if(like.isConnected&&host.contains(like))like.disabled=false;
  }
 });
 like.setAttribute('aria-pressed','false');
 const comments=button('0','comment',()=>openComments(target));
 comments.setAttribute('aria-label','Buka komentar '+(target.type==='album'?'album':'foto'));
 const shareBtn=button(null,'share',()=>share(target));
 shareBtn.title=isPhoto?'Bagikan foto':'Bagikan album';
 shareBtn.setAttribute('aria-label',isPhoto?'Bagikan foto':'Bagikan album');
 host.append(like,comments,shareBtn);
 if(isPhoto)host.append(button(null,'flag',()=>report(target)));
 const updateSocial=data=>{
  like.querySelector('span:last-child').textContent=(0,__f4.globals.String)(data.likes||0);
  like.classList.toggle('f4g-liked',!!data.liked);
  like.setAttribute('aria-pressed',(0,__f4.globals.String)(!!data.liked));
  comments.querySelector('span:last-child').textContent=(0,__f4.globals.String)(data.comments?.length||0);
 };
 get('/social?type='+(0,__f4.globals.encodeURIComponent)(target.type)+'&id='+(0,__f4.globals.encodeURIComponent)(target.id))
 .then(data=>{
  if(!interacted&&like.isConnected&&host.contains(like)){updateSocial(data);onLoaded?.(data)}
 }).catch(()=>{
  if(!interacted&&like.isConnected&&host.contains(like)){like.disabled=true;comments.disabled=true}
 });
}
async function openComments(target){
 const dlg=popup('Komentar '+(target.type==='album'?'Album':'Foto'),false,true);
 const comments=elem('div','f4g-comment-list');dlg.body.append(comments);
 const form=elem('form','f4g-comment-form'),text=elem('textarea');
 text.placeholder='Tulis komentar untuk warga…';text.maxLength=500;text.rows=1;
 text.setAttribute('aria-label','Tulis komentar untuk warga');
 text.addEventListener('input',()=>{text.style.height='46px';text.style.height=__f4.globals.Math.min(100,__f4.globals.Math.max(46,text.scrollHeight))+'px'});
 const send=button(null,'send',null,'primary f4g-comment-send');send.type='submit';send.setAttribute('aria-label','Kirim komentar');send.title='Kirim komentar';
 form.append(text,send);dlg.body.append(form);
 const load=async()=>{
  comments.replaceChildren(elem('p','f4g-note','Memuat komentar…'));
  try{
   const data=await get('/social?type='+(0,__f4.globals.encodeURIComponent)(target.type)+'&id='+(0,__f4.globals.encodeURIComponent)(target.id));
   comments.replaceChildren();
   if(!data.comments.length)comments.append(elem('p','f4g-note','Belum ada komentar.'));
   for(const c of data.comments){
    const row=elem('div','f4g-comment'),avatar=elem('div','f4g-comment-avatar');
    avatar.innerHTML=svg('user');
    const content=elem('div','f4g-comment-main'),name=elem('b','',c.author||'Warga'),body=elem('p','',c.message||'');
    content.append(name,body);row.append(avatar,content);
    if(user?.role==='superadmin')row.append(button(null,'trash',async()=>{
     confirmAction('Sembunyikan komentar ini?',async()=>{try{await post('/admin',{action:'hide_comment',id:c.id});await load()}catch(e){notice(e.message)}})
    }));
    comments.append(row);
   }
  }catch(e){comments.replaceChildren(elem('p','f4g-status error',e.message))}
 };
 form.addEventListener('submit',async e=>{
  e.preventDefault();const value=text.value.trim();if(!value)return;
  try{await signedIn();send.disabled=true;await post('/comment',{type:target.type,id:target.id,message:value});text.value='';await load()}
  catch(err){if(user)message(dlg.body,err.message,true)}
  finally{send.disabled=false}
 });
 await load();
}
async function report(target){
 const dlg=popup('Laporkan Konten');
 dlg.body.append(elem('p','f4g-note','Laporkan foto atau album yang perlu ditinjau oleh superadmin.'));
 const reason=field(dlg.body,'Alasan','textarea','Contoh: Foto pribadi atau tidak sesuai kegiatan');
 const submit=button('Kirim Laporan','flag',async()=>{
  try{await signedIn();await post('/report',{type:target.type,id:target.id,reason:reason.value.trim()||'Perlu ditinjau'});dlg.close();toast('Laporan diterima pengurus.')}
  catch(e){if(user)message(dlg.body,e.message,true)}
 },'primary');
 dlg.body.append(submit);
}
function refreshGallery(){
 __f4.globals.location.assign('/dokumentasi/');
}
async function imageBlob(file){
 if(file.size>20*1024*1024)throw (0,__f4.globals.Error)('Foto '+file.name+' melebihi 20 MB.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw (0,__f4.globals.Error)(file.name+' bukan JPG, PNG, atau WebP.');
 const bitmap=await (0,__f4.globals.createImageBitmap)(file);
 try{
  const scale=__f4.globals.Math.min(1,2560/__f4.globals.Math.max(bitmap.width,bitmap.height));
  const canvas=__f4.globals.document.createElement('canvas');
  canvas.width=__f4.globals.Math.max(1,__f4.globals.Math.round(bitmap.width*scale));canvas.height=__f4.globals.Math.max(1,__f4.globals.Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new __f4.globals.Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
  if(!blob||blob.size>5*1024*1024)throw (0,__f4.globals.Error)('Foto terlalu besar setelah dikompresi.');
  return blob;
 }finally{bitmap.close()}
}

const f4TagError=(e)=>{
 const msg=(0,__f4.globals.String)(e?.message||e||'');
 return /Fitur galeri tidak tersedia|HTTP 404|HTTP 405|Failed to fetch/i.test(msg)
  ?'Tag warga belum tersedia pada API aktif. Pengelola perlu menerbitkan pembaruan Worker terlebih dahulu.'
  :msg;
};
const f4TagCategories=[['','Umum'],['bank_sampah','Bank Sampah'],['kerja_bakti','Kerja Bakti'],['rapat','Rapat'],['kegiatan','Kegiatan Warga']];
async function f4TagManager(target){
 if(!await signedIn().catch(()=>false))return;
 const dlg=popup(target.type==='album'?'Tag Warga Album':'Tag Warga Foto');
 dlg.panel.classList.add('f4g-tag-modal');
 const description=elem('p','f4-tag-description',target.type==='album'
  ?'Tandai warga yang ikut dalam kegiatan ini.'
  :'Pilih warga yang ada di foto ini.');
 const searchWrap=elem('div','f4-tag-search');
 const searchIcon=elem('span','f4-tag-search-icon');searchIcon.innerHTML=svg('user');
 const search=elem('input');search.type='search';search.placeholder='Cari nama atau nomor rumah';
 search.setAttribute('aria-label','Cari warga');
 searchWrap.append(searchIcon,search);
 const selectedWrap=elem('div','f4-tag-selected');selectedWrap.hidden=true;
 const count=elem('span','f4-tag-count','0 dipilih');
 const listNode=elem('div','f4-tag-list');
 listNode.setAttribute('role','group');listNode.setAttribute('aria-label','Pilih warga');
 const hint=elem('p','f4-tag-feedback','Memuat daftar warga…');hint.setAttribute('role','status');
 const footer=elem('div','f4-tag-footer');
 const cancel=button('Batal',null,dlg.close,'f4-tag-cancel');
 const save=button('Simpan Tag',null,null,'primary f4-tag-save');save.disabled=true;
 footer.append(cancel,save);
 dlg.body.append(description,searchWrap,selectedWrap,count,listNode,hint,footer);
 try{
  const [people,previous]=await __f4.globals.Promise.all([
   get('/people'),get('/tags?type='+(0,__f4.globals.encodeURIComponent)(target.type)+'&id='+(0,__f4.globals.encodeURIComponent)(target.id))
  ]);
  const selected=new __f4.globals.Set((previous.tags||[]).map(t=>(0,__f4.globals.String)(t.memberId)));
  const members=(people.members||[]).map(m=>({...m,id:(0,__f4.globals.String)(m.id||'')}));
  const names=new __f4.globals.Map(members.map(m=>[m.id,m]));
  const initials=value=>(0,__f4.globals.String)(value||'W').replace(/^(Pak|Bu|Ibu)\s+/i,'').trim().slice(0,1).toUpperCase()||'W';
  const drawSelected=()=>{
   selectedWrap.replaceChildren();
   selectedWrap.hidden=!selected.size;
   count.textContent=selected.size+' dipilih';
   for(const id of selected){
    const member=names.get(id);if(!member)continue;
    const chip=elem('button','f4-tag-selected-chip');chip.type='button';
    const removeIcon=elem('span','f4-tag-chip-x');removeIcon.innerHTML=svg('close');
    chip.append(elem('span','',member.name),removeIcon);
    chip.setAttribute('aria-label','Hapus tag '+member.name);
    chip.onclick=()=>{selected.delete(id);render()};
    selectedWrap.append(chip);
   }
  };
  const render=()=>{
   const query=search.value.trim().toLocaleLowerCase('id');
   listNode.replaceChildren();
   const matched=members.filter(m=>(m.name+' '+m.house).toLocaleLowerCase('id').includes(query))
    .sort((a,b)=>a.name.localeCompare(b.name,'id'));
   for(const member of matched){
    const row=elem('label','f4-tag-row');
    const avatar=elem('span','f4-tag-avatar',initials(member.name));
    const info=elem('span','f4-tag-person');
    info.append(elem('strong','',member.name));
    if(member.house)info.append(elem('small','','Rumah '+member.house));
    const check=elem('input');check.type='checkbox';check.checked=selected.has(member.id);
    check.setAttribute('aria-label','Tag '+member.name);
    check.onchange=()=>{check.checked?selected.add(member.id):selected.delete(member.id);render()};
    if(check.checked)row.classList.add('is-selected');
    row.append(avatar,info,check);listNode.append(row);
   }
   if(!matched.length)listNode.append(elem('p','f4-tag-empty','Nama warga tidak ditemukan.'));
   drawSelected();
  };
  search.addEventListener('input',render);render();
  hint.textContent='';save.disabled=false;
  save.addEventListener('click',async()=>{
   save.disabled=true;hint.textContent='Menyimpan tag…';
   try{
    await post('/tags',{type:target.type,id:target.id,memberIds:[...selected]});
    dlg.close();toast('Tag warga berhasil disimpan.');
   }catch(error){hint.textContent=f4TagError(error);save.disabled=false}
  });
 }catch(error){hint.textContent=f4TagError(error)}
}
let f4ActiveTagPopover=null;
function f4CloseTagPopover(){
 if(!f4ActiveTagPopover)return;
 const {node,dispose}=f4ActiveTagPopover;
 f4ActiveTagPopover=null;
 dispose();node.remove();
}
function f4TagButton(host,target){
 f4CloseTagPopover();
 host.querySelector('.f4-tag-trigger')?.remove();
 if(!target?.id||!__f4.globals.Array.isArray(__f4.window.f4GalleryCommunity?.categories))return;
 const trigger=button(null,'user',null,'f4-tag-trigger');
 trigger.title='Lihat tag warga';trigger.setAttribute('aria-label','Lihat tag warga');
 trigger.setAttribute('aria-expanded','false');
 trigger.onclick=async event=>{
  event.stopPropagation();
  if(f4ActiveTagPopover?.anchor===trigger){f4CloseTagPopover();return}
  f4CloseTagPopover();
  const pop=elem('div','f4-tag-popup f4-tag-floating'+(target.type==='photo'?' f4-tag-photo':''));
  pop.setAttribute('role','group');pop.setAttribute('aria-label','Warga ditandai');
  pop.append(elem('span','f4-tag-loading','Memuat tag…'));
  __f4.globals.document.body.append(pop);
  trigger.setAttribute('aria-expanded','true');
  const position=()=>{
   if(!trigger.isConnected||!pop.isConnected){f4CloseTagPopover();return}
   const rect=trigger.getBoundingClientRect();
   const width=__f4.globals.Math.min(pop.getBoundingClientRect().width,__f4.window.innerWidth-24);
   const preferred=target.type==='album'?rect.right-width:rect.left;
   pop.style.left=__f4.globals.Math.min(__f4.globals.Math.max(12,preferred),__f4.window.innerWidth-width-12)+'px';
   // Album actions sit near top of dialog; open below. Photo actions sit at bottom; open above.
   const below=target.type==='album'||rect.top<__f4.window.innerHeight*.42;
   pop.style.top=below?__f4.globals.Math.min(__f4.window.innerHeight-pop.offsetHeight-12,rect.bottom+9)+'px':
    __f4.globals.Math.max(12,rect.top-pop.offsetHeight-9)+'px';
  };
  const outside=e=>{
   if(!pop.contains(e.target)&&!trigger.contains(e.target))f4CloseTagPopover();
  };
  const escape=e=>{if(e.key==='Escape'){e.stopPropagation();f4CloseTagPopover()}};
  const onScroll=e=>{if(!pop.contains(e.target))f4CloseTagPopover()};
  __f4.globals.document.addEventListener('pointerdown',outside,true);
  __f4.globals.document.addEventListener('keydown',escape,true);
  __f4.window.addEventListener('resize',position);
  __f4.globals.document.addEventListener('scroll',onScroll,true);
  const dispose=()=>{
   trigger.setAttribute('aria-expanded','false');
   __f4.globals.document.removeEventListener('pointerdown',outside,true);
   __f4.globals.document.removeEventListener('keydown',escape,true);
   __f4.window.removeEventListener('resize',position);
   __f4.globals.document.removeEventListener('scroll',onScroll,true);
  };
  f4ActiveTagPopover={node:pop,anchor:trigger,dispose};
  position();
  try{
   const data=await get('/tags?type='+(0,__f4.globals.encodeURIComponent)(target.type)+'&id='+(0,__f4.globals.encodeURIComponent)(target.id));
   if(f4ActiveTagPopover?.node!==pop)return;
   pop.replaceChildren();
   if(!data.tags?.length)pop.append(elem('span','f4-tag-empty-label','Belum ada warga ditandai'));
   for(const item of data.tags||[])pop.append(elem('span','f4-tag-chip',item.name));
   if(data.canEdit){
    pop.classList.add('f4-tag-editable');
    const manage=button(null,'edit',()=>{f4CloseTagPopover();void f4TagManager(target)},'f4-tag-manage');
    manage.setAttribute('aria-label','Kelola Tag');
    manage.title='Ubah tag warga';
    pop.append(manage);
   }
  }catch(e){pop.textContent=f4TagError(e);pop.setAttribute('role','status')}
  if(f4ActiveTagPopover?.node===pop)position();
 };
 host.append(trigger);
}

async function uploadDialog(onUploaded){
 const fromProfile=typeof onUploaded==='function';
 const dlg=popup('Pilih Foto');
 dlg.panel.classList.add('f4g-upload-modal');
 dlg.panel.dataset.uploadStage='1';
 // This composer owns its album and category pickers. Exclude them before any async loading.
 dlg.panel.dataset.f4PickerSkip='1';
 dlg.body.append(elem('p','f4g-note','Menyiapkan unggahan…'));
 if(!__f4.window.f4GalleryCommunity){
  try{__f4.window.f4GalleryCommunity=await get('')}
  catch(e){if(dlg.panel.isConnected)message(dlg.body,'Koneksi galeri belum siap: '+e.message,true);return}
 }
 const enabled=(0,__f4.globals.Boolean)(__f4.window.f4GalleryCommunity.uploadEnabled);
 if(!dlg.panel.isConnected)return;
 dlg.body.replaceChildren();
 if(!enabled){
  const note=elem('div','f4g-upload-offline');
  const mark=elem('span','f4g-upload-offline-icon');mark.innerHTML=svg('shield');
  const copy=elem('div');
  copy.append(elem('strong','','Penyimpanan Google Drive belum terhubung'),
   elem('p','','Kamu tetap bisa memilih dan melihat pratinjau foto. Pengiriman belum tersedia sampai superadmin menghubungkan penyimpanan. Tidak ada foto yang dikirim sebelum itu.'));
  note.append(mark,copy);dlg.body.append(note);
  if(user?.role==='superadmin'){
   const setup=elem('a','f4g-upload-help','Panduan menghubungkan Google Drive');
   setup.href='https://github.com/Flamboyan4/flamboyan4.github.io/blob/main/docs/galeri-warga-google-drive.md';
   setup.target='_blank';setup.rel='noopener noreferrer';dlg.body.append(setup);
  }
 }
 if(!enabled&&user?.role==='superadmin'){
  const check=elem('div','f4g-drive-check');
  check.setAttribute('role','status');
  check.append(elem('span','', 'Memeriksa izin Google Drive dan folder Upload Warga…'));
  dlg.body.append(check);
  get('/drive-status').then(data=>{
   if(!check.isConnected)return;
   check.classList.toggle('error',!data.writable);
   check.textContent=data.writable?'Koneksi Drive aktif: folder Upload Warga dapat ditulis.':(data.detail||'Koneksi Google Drive belum siap.');
  }).catch(e=>{if(check.isConnected){check.classList.add('error');check.textContent='Gagal mengecek izin Google Drive: '+e.message;}});
 }
 const drop=elem('label','f4g-drop f4g-upload-pick');
 const icon=elem('span','f4g-upload-pick-icon');icon.innerHTML=svg('upload');
 drop.append(icon,elem('strong','','Pilih Foto'),elem('span','f4g-upload-pick-sub','Ketuk untuk memilih dari galeri atau file'));
 const picker=elem('input','f4g-upload-native-file');
 picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.multiple=true;
 picker.setAttribute('aria-label','Pilih foto dari perangkat');
 drop.append(picker);
 drop.append(elem('small','f4g-upload-file-help','Maksimal 12 foto · JPG, PNG, WebP'));
 dlg.body.append(drop);
 const preview=elem('div','f4g-previews');dlg.body.append(preview);
 const album=field(dlg.body,'Tujuan album','select','',true);
 const makeOption=(value,label)=>{const o=elem('option','',label);o.value=value;return o};
 const knownAlbums=__f4.window.f4GalleryAlbums?.();
 const options=new __f4.globals.Map((knownAlbums||__f4.window.f4GalleryCommunity.albums||[]).filter(a=>a.id&&a.title&&!a.id.startsWith('gfolder:')).map(a=>[a.id,a.title]));
 if(!dlg.panel.isConnected)return;
 album.append(makeOption('__new','+ Buat album baru'),makeOption('','Album saya (otomatis)'));
 for(const [id,title] of options)if(!String(id).startsWith('galbum:resident:'))album.append(makeOption(id,title));
 album.value='';
 const newWrap=elem('div','f4g-field');newWrap.hidden=true;newWrap.append(elem('label','','Nama album baru'));
 const newTitle=elem('input');newTitle.placeholder='Contoh: Arisan November 2026';newTitle.maxLength=100;newWrap.append(newTitle);
 dlg.body.append(newWrap);album.addEventListener('change',()=>newWrap.hidden=album.value!=='__new');
 const caption=field(dlg.body,'Keterangan foto (opsional)','textarea','Ceritakan momen kegiatan…');
 caption.maxLength=350;
 const composer=elem('div','f4g-upload-layout');
 const media=elem('div','f4g-upload-media'),settings=elem('div','f4g-upload-settings');
 media.append(drop,preview);
 const category=field(dlg.body,'Kategori album','select','',true);
  for(const [key,name] of f4TagCategories){const option=elem('option','',name);option.value=key;category.append(option)}
  const cachedCategories=new __f4.globals.Map((__f4.window.f4GalleryCommunity?.categories||[]).map(a=>[(0,__f4.globals.String)(a.albumId),(0,__f4.globals.String)(a.category)]));
  const refreshCategory=async()=>{
   if(album.value==='__new'){category.value='';category.disabled=false;return}
   category.value=cachedCategories.get(album.value)||'';
   category.disabled=false;
   if(!album.value)return;
   const requestedAlbum=album.value;
   try{const result=await get('/category?album='+(0,__f4.globals.encodeURIComponent)(requestedAlbum));
    if(album.value===requestedAlbum)category.value=result.category||'';
   }catch(e){if(/Fitur galeri tidak tersedia|HTTP 404/i.test((0,__f4.globals.String)(e.message)))category.title='Kategori membutuhkan Worker API terbaru.'}
  };
  const selectedLabel=elem('p','f4g-upload-selected-label','');
  media.prepend(selectedLabel);
  settings.append(caption.parentElement,album.parentElement,newWrap,category.parentElement);
  composer.append(media,settings);dlg.body.append(composer);
  // Pilih album/kategori dengan menu custom; nilai tetap disinkronkan ke select internal.
  const customSelect=(select,placeholder)=>{
   const root=elem('div','f4g-upload-choice');
   const trigger=elem('button','f4g-upload-choice-button');trigger.type='button';
   trigger.setAttribute('aria-label',placeholder);
   trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','listbox');
   const label=elem('span','f4g-upload-choice-value');
   const arrow=elem('span','f4g-upload-choice-arrow');
   arrow.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';
   trigger.append(label,arrow);
   const list=elem('div','f4g-upload-choice-list');list.hidden=true;
   list.setAttribute('role','listbox');list.setAttribute('aria-label',placeholder);list.tabIndex=0;
   dlg.panel.append(list);
   const position=()=>{
    if(list.hidden)return;
    const anchor=trigger.getBoundingClientRect(),panel=dlg.panel.getBoundingClientRect(),body=dlg.body.getBoundingClientRect();
    if(anchor.bottom<=body.top||anchor.top>=body.bottom){close();return}
    const below=panel.bottom-anchor.bottom-10,above=anchor.top-panel.top-10;
    const up=below<180&&above>below,space=up?above:below;
    list.style.left=(anchor.left-panel.left)+'px';list.style.width=anchor.width+'px';
    list.style.maxHeight=Math.max(60,Math.min(220,space))+'px';
    list.style.top=up?'auto':(anchor.bottom-panel.top+5)+'px';
    list.style.bottom=up?(panel.bottom-anchor.top+5)+'px':'auto';
   };
   const sync=()=>{label.textContent=select.selectedOptions[0]?.textContent||placeholder;trigger.disabled=select.disabled};
   const close=(returnFocus=false)=>{
    const wasOpen=!list.hidden;
    list.hidden=true;trigger.setAttribute('aria-expanded','false');
    if(returnFocus&&wasOpen&&trigger.isConnected)trigger.focus({preventScroll:true});
   };
   const paint=()=>{
    list.replaceChildren();
    for(const option of select.options){
     const choice=elem('button','f4g-upload-choice-option'+(option.value===select.value?' selected':''),option.textContent);
     choice.type='button';choice.setAttribute('role','option');
     choice.setAttribute('aria-selected',(0,__f4.globals.String)(option.value===select.value));
     choice.onclick=()=>{
      select.value=option.value;
      select.dispatchEvent(new __f4.globals.Event('change',{bubbles:true}));
      sync();close(true);
     };
     list.append(choice);
    }
   };
   trigger.onclick=()=>{
    if(select.disabled)return;
    const open=list.hidden;
    if(!open){close();return}
    dlg.panel.querySelectorAll('.f4g-upload-choice-list').forEach(el=>el.hidden=true);
    dlg.panel.querySelectorAll('.f4g-upload-choice-button').forEach(el=>el.setAttribute('aria-expanded','false'));
    paint();list.hidden=false;trigger.setAttribute('aria-expanded','true');position();list.scrollTop=0;
   };
   const outside=event=>{if(!list.hidden&&!root.contains(event.target)&&!list.contains(event.target))close()};
   const onEscape=event=>{
    if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopImmediatePropagation();close(true)}
   };
   __f4.globals.document.addEventListener('pointerdown',outside,true);
   __f4.globals.document.addEventListener('keydown',onEscape,true);
   dlg.body.addEventListener('scroll',position,{passive:true});
   __f4.window.addEventListener('resize',position);
   dlg.onClose(()=>{__f4.globals.document.removeEventListener('pointerdown',outside,true);__f4.globals.document.removeEventListener('keydown',onEscape,true);dlg.body.removeEventListener('scroll',position);__f4.window.removeEventListener('resize',position)});
   select.addEventListener('change',sync);
   select.classList.add('f4g-upload-source-select');
   select.after(root);root.append(trigger);sync();
   return {trigger,refresh:sync};
  };
  const albumChoice=customSelect(album,'Pilih album');
  const categoryChoice=customSelect(category,'Kategori album');
  album.addEventListener('change',albumChoice.refresh);
  category.addEventListener('change',categoryChoice.refresh);
  album.addEventListener('change',()=>{void refreshCategory().then(()=>categoryChoice.refresh())});
  // Preserve selected values when returning to a previously created album.
  const captionWrap=caption.parentElement;
  captionWrap.classList.add('f4g-upload-caption');
  const footer=elem('div','f4g-upload-footer');
 const status=elem('p','f4g-status');status.hidden=true;footer.append(status);
 const next=button('Selanjutnya','arrow',null,'primary');next.disabled=true;
 const send=button(enabled?'Unggah Foto':'Menunggu Koneksi Drive','upload',null,'primary');send.disabled=true;footer.append(next,send);dlg.panel.append(footer);
 if(!enabled)send.title='Unggah belum tersedia sampai Google Drive dihubungkan pengelola.';
 let uploaded=false;
 const notifyProfile=()=>{if(fromProfile&&uploaded){uploaded=false;onUploaded()}};
 const viewGallery=button(fromProfile?'Lihat unggahan':'Lihat di Galeri','arrow',fromProfile?()=>dlg.close():refreshGallery,'primary');
 let files=[],urls=[],completedFiles=new __f4.globals.Set(),stage=1,sending=false;
 let batchId=__f4.globals.crypto.randomUUID();
 const title=dlg.head.querySelector('strong'),closeButton=dlg.head.querySelector('button');
 const back=button(null,null,()=>{if(!sending&&!completedFiles.size)showStage(1)},'f4g-upload-back');
 back.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
 back.setAttribute('aria-label','Kembali memilih foto');dlg.head.prepend(back);
 const step=elem('span','f4g-upload-step');title.after(step);
 const showStage=value=>{
  stage=value;dlg.panel.dataset.uploadStage=String(value);
  const details=value===2;title.textContent=details?'Unggahan Baru':'Pilih Foto';dlg.panel.setAttribute('aria-label',title.textContent);
  step.textContent=details?'2 / 2':'1 / 2';back.hidden=!details;drop.hidden=details;settings.hidden=!details;
  selectedLabel.hidden=!files.length;selectedLabel.textContent=files.length+' foto dipilih';
  next.hidden=details;send.hidden=!details;next.disabled=!files.length;
  send.disabled=!enabled||!files.length||sending||completedFiles.size===files.length;
  dlg.panel.querySelectorAll('.f4g-upload-choice-list').forEach(el=>el.hidden=true);
  dlg.panel.querySelectorAll('.f4g-upload-choice-button').forEach(el=>el.setAttribute('aria-expanded','false'));
  dlg.body.scrollTop=0;
 };
 next.onclick=()=>{if(files.length)showStage(2)};
 showStage(1);
 if(fromProfile&&!knownAlbums)void (async()=>{
  try{
   const response=await (0,__f4.globals.fetch)('https://api.flamboyan4.web.id/api/v2/public/portal',{cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();if(!dlg.panel.isConnected)return;
   for(const a of data.documentation||[]){const scope=String(a.portal||a.portal_scope||a.source_portal||a.scope||'').toLowerCase();const category=String(a.category||a.kategori||'');const title=a.title||a.judul;if(a.id&&title&&!String(a.id).startsWith('gfolder:')&&(!scope||['portal','utama','portal-utama','flamboyan4','warga','community'].includes(scope))&&!/^Bank Sampah\s*[:/]/i.test(category)){if(!options.has(a.id)&&!String(a.id).startsWith('galbum:resident:'))album.append(makeOption(a.id,title));options.set(a.id,title);}}
  }catch(e){if(dlg.panel.isConnected)message(dlg.body,'Album arsip belum dapat dimuat. Album unggahan warga tetap tersedia.',true)}
 })();
 const update=()=>{
  urls.forEach(x=>__f4.globals.URL.revokeObjectURL(x));urls=[];
  preview.replaceChildren();files=__f4.globals.Array.from(picker.files||[]).slice(0,12);
  completedFiles.clear();batchId=__f4.globals.crypto.randomUUID();viewGallery.remove();
  message(footer,picker.files.length>12?'Maksimal 12 foto diproses dalam satu kiriman.':'',picker.files.length>12);
  drop.classList.toggle('has-files',files.length>0);
  drop.querySelector('strong').textContent=files.length?'Ganti Pilihan Foto':'Pilih Foto';
  drop.querySelector('.f4g-upload-pick-sub').textContent=files.length?files.length+' foto dipilih · Ketuk untuk mengganti':'Ketuk untuk memilih dari galeri atau file';
  files.forEach(file=>{
   const fig=elem('figure'),img=elem('img'),link=__f4.globals.URL.createObjectURL(file);urls.push(link);img.src=link;
   const label=elem('figcaption','',file.name.slice(0,24));
   fig.append(img,label);preview.append(fig);
  });
  next.disabled=!files.length;selectedLabel.hidden=!files.length;selectedLabel.textContent=files.length+' foto dipilih';
  send.disabled=!enabled||files.length===0;send.querySelector('span:last-child').textContent=enabled?'Unggah '+files.length+' Foto':'Menunggu Koneksi Drive';
 };
 picker.addEventListener('change',update);
 send.addEventListener('click',async()=>{
  if(!enabled){message(footer,'Google Drive belum terhubung. Foto belum dikirim.',true);return}
  if(stage!==2||sending||!files.length||completedFiles.size===files.length)return;
  if(album.value==='__new'&&newTitle.value.trim().length<3){message(footer,'Nama album minimal 3 karakter.',true);newTitle.focus();return}
  const personal=!album.value;
  sending=true;send.disabled=true;back.disabled=true;closeButton.disabled=true;picker.disabled=true;album.disabled=true;category.disabled=true;caption.disabled=true;newTitle.disabled=true;albumChoice.refresh();categoryChoice.refresh();
  let albumId=album.value,done=0,errors=[];
  try{
   await signedIn();
   if(personal){
    const created=await post('/personal-album',{});
    if(!created.id||!String(created.id).startsWith('galbum:resident:'))throw Error('Album pribadi belum dapat disiapkan.');
    albumId=created.id;
   }else if(albumId==='__new'){
    const created=await post('/album',{title:newTitle.value.trim()});
    albumId=created.id;
    // Jangan membuat album duplikat jika foto pertama gagal diunggah.
    const saved=makeOption(created.id,created.title||newTitle.value.trim());
    album.append(saved);
    album.value=created.id;newWrap.hidden=true;albumChoice.refresh();
   }
   const currentCategory=cachedCategories.get(albumId)||'';
    if(!personal&&category.value!==currentCategory){
     try{
      await post('/category',{albumId,category:category.value});
      cachedCategories.set(albumId,category.value);
     }catch(e){
      message(footer,'Kategori gagal disimpan: '+f4TagError(e),true);
      throw e;
     }
    }
    for(let i=0;i<files.length;i++){
    const file=files[i];
    if(completedFiles.has(file))continue;
    message(footer,'Mengunggah foto '+(completedFiles.size+1)+' dari '+files.length+'…');
    try{
     const blob=await imageBlob(file);
     const params=new __f4.globals.URLSearchParams({album:albumId,name:file.name.replace(/\.[^.]+$/,'')+'.jpg',caption:caption.value.trim(),batchId,position:String(i)});
     if(personal&&category.value)params.set('photoCategory',category.value);
     const response=await (0,__f4.globals.fetch)(endpoint('/upload?'+params),{
      method:'POST',body:blob,headers:{'content-type':'image/jpeg'},credentials:'include',cache:'no-store'
     });
     const data=await response.json().catch(()=>({}));
     if(!response.ok||data.ok===false)throw (0,__f4.globals.Error)(data.error||'HTTP '+response.status);
     done++;completedFiles.add(file);uploaded=true;
    }catch(e){errors.push(file.name+': '+e.message)}
   }
   if(errors.length)message(footer,completedFiles.size+' dari '+files.length+' foto berhasil. '+errors.slice(0,3).join(' | '),true);
   else if(done)message(footer,completedFiles.size+' foto berhasil disimpan.');
  }catch(e){if(user)message(footer,e.message,true)}
  finally{
   sending=false;closeButton.disabled=false;
   const remaining=files.length-completedFiles.size;
   if(remaining===0&&files.length){
    send.remove();back.hidden=true;footer.append(viewGallery);
   }else{
    send.disabled=!enabled||remaining===0;
    send.querySelector('span:last-child').textContent=completedFiles.size?'Coba lagi '+remaining+' Foto':'Unggah '+remaining+' Foto';
    const locked=completedFiles.size>0;
    back.disabled=locked;picker.disabled=locked;album.disabled=locked;category.disabled=locked;caption.disabled=locked;newTitle.disabled=locked;albumChoice.refresh();categoryChoice.refresh();
   }
  }
 });
 // URL pratinjau dibersihkan juga saat menutup dengan Back, Escape, atau backdrop.
 dlg.onClose(()=>{urls.forEach(x=>__f4.globals.URL.revokeObjectURL(x));notifyProfile()});
}
async function adminDialog(){
 try{await signedIn();if(user.role!=='superadmin'){notice('Fitur ini khusus superadmin.');return}}catch{return}
 const dlg=popup('Kelola Dokumentasi',true);dlg.panel.classList.add('f4g-manage-modal');
 let changed=false,active='photos';
 dlg.onClose(()=>{if(changed)__f4.globals.location.reload()});
 const tabs=elem('div','f4g-manage-tabs'),content=elem('div','f4g-manage-list'),status=elem('p','f4g-manage-status');
 tabs.setAttribute('role','tablist');status.setAttribute('role','status');dlg.body.append(tabs,content,status);
 const setTab=key=>{
  active=key;
  tabs.querySelectorAll('button').forEach(b=>{const yes=b.dataset.tab===key;b.classList.toggle('selected',yes);b.setAttribute('aria-selected',(0,__f4.globals.String)(yes))});
  content.querySelectorAll('[data-manage-section]').forEach(el=>el.hidden=el.dataset.manageSection!==key);
 };
 const section=type=>{const el=elem('section','f4g-manage-section');el.dataset.manageSection=type;content.append(el);return el};
 const action=(label,icon,fn,danger=false)=>button(label,icon,fn,'f4g-manage-action'+(danger?' danger':''));
 const makeItem=(title,info,thumb)=>{
  const row=elem('article','f4g-manage-item'),avatar=thumb||elem('span','f4g-manage-thumb f4g-manage-folder');
  if(!thumb)avatar.innerHTML=svg('folder');
  const description=elem('div','f4g-manage-info');
  description.append(elem('strong','f4g-manage-name',title),elem('small','f4g-manage-meta',info));
  const toggle=button(null,'more',null,'f4g-manage-more');
  toggle.setAttribute('aria-label','Tindakan untuk '+title);toggle.setAttribute('aria-expanded','false');
  const menu=elem('div','f4g-manage-menu');menu.hidden=true;
  toggle.onclick=()=>{
   const next=menu.hidden;
   content.querySelectorAll('.f4g-manage-menu').forEach(m=>{m.hidden=true;m.parentElement?.querySelector('.f4g-manage-more')?.setAttribute('aria-expanded','false')});
   menu.hidden=!next;toggle.setAttribute('aria-expanded',(0,__f4.globals.String)(next));
  };
  row.append(avatar,description,toggle,menu);
  return {row,menu};
 };
 const load=async()=>{
  content.replaceChildren(elem('p','f4g-note','Memuat dokumentasi…'));status.textContent='';
  try{
   const data=await get('/admin');
   content.replaceChildren();tabs.replaceChildren();
   const photos=data.photos||[],albums=data.albums||[],reports=data.reports||[];
   const counts=[['photos','Foto',photos.length],['albums','Album',albums.length],['reports','Laporan',reports.length]];
   for(const [key,title,n] of counts){
    const b=elem('button','f4g-manage-tab');b.type='button';b.dataset.tab=key;b.setAttribute('role','tab');
    b.append(elem('span','',title),elem('small','',(0,__f4.globals.String)(n)));b.onclick=()=>setTab(key);tabs.append(b);
   }
   const photoSection=section('photos'),albumSection=section('albums'),reportSection=section('reports');
   if(!photos.length)photoSection.append(elem('p','f4g-manage-empty','Belum ada foto warga.'));
   const available=__f4.window.f4GalleryAlbums?.()||[];
   for(const p of photos){
    const img=elem('img','f4g-manage-thumb');img.src=p.url;img.alt='';img.loading='lazy';
    const state=p.status==='baru'?'Baru':p.status==='disembunyikan'?'Disembunyikan':p.status||'Foto';
    const {row,menu}=makeItem(p.filename||'Foto warga',(p.uploader||'Warga')+' · '+state,img);
    const run=async(name,extra={})=>{
     try{await post('/admin',{action:name,photoId:p.id,...extra});changed=true;await load()}
     catch(e){status.textContent=e.message}
    };
    const move=action('Pindah album','folder',()=>{move.hidden=true;picker.hidden=false;select.focus()});
    const picker=elem('div','f4g-manage-picker');picker.hidden=true;
    const select=elem('select');select.setAttribute('aria-label','Album tujuan');
    for(const a of available){const opt=elem('option','',a.title);opt.value=a.id;select.append(opt)}
    select.value=p.albumId;
    const moveConfirm=action('Pindahkan','arrow',()=>run('move_photo',{albumId:select.value}));moveConfirm.disabled=!available.length;
    picker.append(select,moveConfirm);
    menu.append(move,picker,
     action(p.status==='disembunyikan'?'Tampilkan':'Sembunyikan','shield',()=>run(p.status==='disembunyikan'?'review_photo':'hide_photo')),
     action('Hapus foto','trash',()=>confirmAction('Pindahkan foto ke Sampah Google Drive?',()=>run('delete_photo')),true));
    photoSection.append(row);
   }
   if(!albums.length)albumSection.append(elem('p','f4g-manage-empty','Belum ada album warga.'));
   for(const a of albums){
    const {row,menu}=makeItem(a.title||'Album warga',a.status==='aktif'?'Aktif':a.status||'Album');
    menu.append(action('Ubah nama','edit',()=>renameAction(a.title,async title=>{
     await post('/admin',{action:'rename_album',albumId:a.id,title});changed=true;await load()
    })),action('Arsipkan album','folder',()=>confirmAction('Sembunyikan album beserta fotonya dari publik?',async()=>{
     try{await post('/admin',{action:'delete_album',albumId:a.id});changed=true;await load()}catch(e){status.textContent=e.message}
    }),true));albumSection.append(row);
   }
   if(!reports.length)reportSection.append(elem('p','f4g-manage-empty','Belum ada laporan warga.'));
   for(const item of reports.slice(0,30)){
    const row=elem('div','f4g-manage-report');
    row.append(elem('strong','',item.type||'Laporan'),elem('small','',item.targetId||''),elem('p','',item.reason||''));reportSection.append(row);
   }
   setTab(active);
  }catch(e){content.replaceChildren(elem('p','f4g-status error',e.message))}
 };
 await load();
}

let galleryView=new __f4.globals.URLSearchParams(__f4.globals.location.search).get('tampilan')==='album'?'albums':'feed';
function setGalleryView(value,record=false){
 galleryView=value==='albums'?'albums':'feed';
 if(record){const u=new __f4.globals.URL(__f4.globals.location.href);if(galleryView==='albums')u.searchParams.set('tampilan','album');else u.searchParams.delete('tampilan');if(u.href!==__f4.globals.location.href)__f4.globals.history.pushState({...__f4.globals.history.state},'',u.pathname+u.search)}
 const root=__f4.globals.document.getElementById('media-albums-section');
 if(!root)return;
 const feed=root.querySelector('.f4g-feed-pane'),albums=root.querySelector('.f4g-album-pane');
 if(feed)feed.hidden=galleryView!=='feed';
 if(albums)albums.hidden=galleryView!=='albums';
 root.querySelectorAll('[data-gallery-view]').forEach(b=>{
  const selected=b.dataset.galleryView===galleryView;
  b.setAttribute('aria-selected',(0,__f4.globals.String)(selected));
  b.classList.toggle('selected',selected);
 });
 if(galleryView==='feed')renderRecent();
}
function renderFeedMedia(group){
 const multi=group.length>1,item=group[0];
 const frame=elem('div','f4g-feed-frame'),track=elem('div','f4g-feed-track');
 const slides=[],dots=[];
 let active=0;
 frame.append(track);
 if(multi){frame.setAttribute('role','region');frame.setAttribute('aria-roledescription','carousel');frame.setAttribute('aria-label',item.title+' — '+group.length+' foto');}
 group.forEach((record,index)=>{
  const slide=elem('button','f4g-feed-media');slide.type='button';
  slide.setAttribute('aria-label','Buka foto '+(index+1)+' dari '+group.length+': '+record.title);
  const image=elem('img');image.src=record.url;image.loading='lazy';image.decoding='async';image.alt=record.caption||record.title;
  image.onerror=()=>{if(image.isConnected){image.replaceWith(elem('span','f4g-feed-unavailable','Foto belum tersedia'));}};
  slide.append(image);track.append(slide);slides.push(slide);
  slide.onclick=()=>{try{const viewer=__f4.window.f4MediaGallery;const opened=multi?viewer?.openStandalonePost(group,index,slide):viewer?.openStandalonePhoto(record,slide);if(!opened)notice('Foto belum dapat dibuka.')}catch(e){notice('Foto belum dapat dibuka: '+e.message)}};
 });
 if(!multi)return {frame,dots:null};
 const count=elem('span','f4g-feed-count','1/'+group.length);count.setAttribute('aria-hidden','true');frame.append(count);
 const pagination=elem('div','f4g-feed-dots');pagination.setAttribute('role','group');pagination.setAttribute('aria-label','Pilih foto');
 function go(index){
  const target=slides[Math.max(0,Math.min(slides.length-1,index))];if(!target)return;
  const reduced=__f4.window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({left:target.offsetLeft,behavior:reduced?'instant':'smooth'});
 }
 function arrow(dir,label){
  const b=elem('button','f4g-feed-arrow '+(dir<0?'is-prev':'is-next'));b.type='button';b.setAttribute('aria-label',label);
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(dir<0?'m15 18-6-6 6-6':'m9 18 6-6-6-6')+'"/></svg>';
  b.onclick=()=>go(active+dir);frame.append(b);return b;
 }
 const prev=arrow(-1,'Foto sebelumnya'),next=arrow(1,'Foto berikutnya');
 // Keep a compact moving window, regardless of the number of photos.
 const dotLimit=Math.min(5,slides.length);
 for(let slot=0;slot<dotLimit;slot++){
  const dot=elem('button','f4g-feed-dot');dot.type='button';dot.onclick=()=>go(Number(dot.dataset.index));pagination.append(dot);dots.push(dot);
 }
 function sync(){
  active=Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/(track.clientWidth||1))));
  count.textContent=(active+1)+'/'+group.length;prev.disabled=active===0;next.disabled=active===group.length-1;
  const first=Math.max(0,Math.min(slides.length-dotLimit,active-Math.floor(dotLimit/2)));
  dots.forEach((dot,slot)=>{
   const index=first+slot;dot.dataset.index=String(index);dot.setAttribute('aria-label','Foto '+(index+1));dot.setAttribute('aria-current',String(index===active));
   dot.classList.toggle('is-edge',(slot===0&&first>0)||(slot===dotLimit-1&&first+dotLimit<slides.length));
  });
  slides.forEach((slide,index)=>slide.tabIndex=index===active?0:-1);
 }
 track.addEventListener('scroll',sync,{passive:true});
 track.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();go(active+(event.key==='ArrowLeft'?-1:1));}});
 sync();
 return {frame,dots:pagination};
}
// Share the real carousel renderer with the Beranda feed in the same mount.
__f4.window.f4RenderFeedMedia=renderFeedMedia;
function feedUploaderAvatar(item){
 const avatar=elem('span','f4g-feed-avatar');
 const name=String(item.uploader||'Dokumentasi Flamboyan 4').trim();
 avatar.setAttribute('aria-hidden','true');
 const initials=name.split(/\s+/).slice(0,2).map(word=>word.charAt(0)).join('').toUpperCase()||'W';
 avatar.append(elem('span','f4g-feed-initials',initials));
 if(item.isCommunity&&item.id&&user){
  const image=elem('img');image.alt='';image.loading='lazy';image.decoding='async';
  image.onload=()=>{if(avatar.isConnected)avatar.classList.add('has-image')};
  image.onerror=()=>image.remove();
  image.src=endpoint('/uploader-avatar?photoId='+encodeURIComponent(item.id));
  avatar.append(image);
 }else if(!item.isCommunity){
  const image=elem('img');image.alt='';image.loading='lazy';image.src='/assets/logo-flamboyan.svg';
  image.onload=()=>{if(avatar.isConnected)avatar.classList.add('has-image')};image.onerror=()=>image.remove();avatar.append(image);
 }
 return avatar;
}
let feedObserver=null,feedSignature='';
function renderRecent(){
 const grid=__f4.globals.document.getElementById('f4g-feed-grid');if(!grid)return;
 const posts=__f4.window.f4GalleryRecentPosts?.()||(__f4.window.f4GalleryRecentMedia?.()||[]).map(item=>[item]);
 const signature=JSON.stringify([user?.id||user?.username||user?.role||'',posts]);
 if(signature===feedSignature&&grid.childElementCount)return;
 feedSignature=signature;feedObserver?.disconnect();grid.replaceChildren();
 if(!posts.length){
  const empty=elem('div','f4g-feed-empty');
  const icon=elem('span','f4g-feed-empty-icon');icon.innerHTML=svg('images');
  empty.append(icon,elem('strong','','Sedang memuat foto kegiatan…'),
    elem('p','','Foto dari album dokumentasi akan muncul di sini.'),
    button('Jelajahi album','images',()=>setGalleryView('albums',true)));
  grid.append(empty);return;
 }
 const initialize=new WeakMap();
 if(__f4.globals.IntersectionObserver)feedObserver=new __f4.globals.IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){feedObserver.unobserve(entry.target);if(entry.target.isConnected)initialize.get(entry.target)?.();}
 },{rootMargin:'160px'});
 for(const group of posts){
  const item=group[0];if(!item?.url)continue;
  const card=elem('article','f4g-feed-card');
  const {frame,dots}=renderFeedMedia(group);
  const meta=elem('div','f4g-feed-meta'),identity=elem('div','f4g-feed-identity');
  identity.append(feedUploaderAvatar(item),elem('strong','',item.uploader||'Dokumentasi Flamboyan 4'));
  const date=String(item.date||'');const dateOnly=date.slice(0,10);
  const day=/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)?new Date(dateOnly+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):date;
  meta.append(identity,elem('small','',day));
  const info=elem('div','f4g-feed-card-caption'),actions=elem('div','f4g-feed-social'),comments=elem('p','f4g-feed-comments');
  info.append(actions,elem('strong','',item.title));
  if(item.caption&&item.caption!==item.title)info.append(elem('small','',item.caption));
  info.append(comments);card.append(meta,frame);if(dots)card.append(dots);card.append(info);
  grid.append(card);
  if(item.id){
   // Preserve the existing photo-based reaction records. The first photo is
   // the stable feed target, independent of the active slide.
   const target={type:'photo',id:item.id,albumId:item.albumId,title:item.title,caption:item.caption};
   const init=()=>socialButtons(actions,target,true,data=>{if(!comments.isConnected)return;const last=data.comments?.[0];comments.textContent=last?((last.author||last.nama||'Warga')+': '+(last.message||'')):'Belum ada komentar'});
   if(feedObserver){initialize.set(actions,init);feedObserver.observe(actions)}else init();
  }
 }
}
function buildGalleryLayout(albums){
 let hero=albums.querySelector(':scope > .f4g-hero');if(hero)return hero;
 const head=albums.querySelector('.panel-head');if(!head)return null;
 hero=elem('header','f4g-hero');const copy=elem('div','f4g-hero-copy');
 copy.append(elem('h2','f4g-hero-title','Cerita Warga'));
 hero.append(copy);albums.insertBefore(hero,head);
 const tabs=elem('nav','f4g-view-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Tampilan galeri');
 for(const [value,name,icon] of [['feed','Foto Terbaru','grid'],['albums','Album Kegiatan','images']]){
  const btn=button(name,icon,()=>setGalleryView(value,true),'f4g-view-button');
  btn.dataset.galleryView=value;btn.setAttribute('role','tab');tabs.append(btn);
 }
 tabs.append(elem('div','f4g-top-actions'));hero.after(tabs);
 const albumPane=elem('div','f4g-album-pane');head.before(albumPane);
 for(const id of ['media-category-filters','media-search','media-albums']){
  const node=__f4.globals.document.getElementById(id);if(node)albumPane.append(node);
 }
 albumPane.prepend(head);
 const tools=elem('div','f4g-album-tools'),filter=albumPane.querySelector('#media-category-filters'),search=albumPane.querySelector('#media-search');
 albumPane.insertBefore(tools,filter);tools.append(filter,search);
 const feed=elem('section','f4g-feed-pane');feed.setAttribute('aria-label','Foto terbaru warga');
 const tiles=elem('div','f4g-feed-grid');tiles.id='f4g-feed-grid';
 feed.append(tiles);tabs.after(feed);
 setGalleryView(galleryView);return hero;
}
function mount(){
 const albums=__f4.globals.document.getElementById('media-albums-section');if(!albums)return;
 const hero=buildGalleryLayout(albums);if(!hero)return;
 const actions=albums.querySelector('.f4g-top-actions');actions.replaceChildren();
 const upload=button('Unggah Foto','upload',uploadDialog,'primary');
 upload.title='Unggah satu atau beberapa foto sekaligus';
 upload.setAttribute('aria-label','Unggah Foto');
 actions.append(upload);
 if(user?.role==='superadmin'){
  const manage=button('Kelola Unggahan','shield',adminDialog);
  manage.title='Kelola Unggahan';
  manage.setAttribute('aria-label','Kelola Unggahan');
  actions.append(manage);
 }
 if(user?.role==='superadmin'&&ready&&new __f4.globals.URLSearchParams(__f4.globals.location.search).get('kelola')==='1'&&!__f4.window.f4gAdminAutoOpened){
  __f4.window.f4gAdminAutoOpened=true;adminDialog();
 }
}
__f4.window.addEventListener('popstate',()=>{const next=new __f4.globals.URLSearchParams(__f4.globals.location.search).get('tampilan')==='album'?'albums':'feed';if(next!==galleryView)setGalleryView(next)});
__f4.globals.document.addEventListener('f4:gallery:recent',renderRecent);
__f4.globals.document.addEventListener('f4:gallery:ready',()=>{ready=true;collection=__f4.window.f4GalleryCommunity;mount();renderRecent()});
__f4.globals.document.addEventListener('f4:gallery:album',e=>{
 const target={type:'album',id:e.detail.id,albumId:e.detail.id,title:e.detail.title};
 albumTarget=target;
 void prepareShare(target);
 const head=__f4.globals.document.querySelector('.f4p-album-overlay:not([hidden]) .f4p-album-head');
 if(!head)return;
 let actions=head.querySelector('.f4g-album-actions');
 if(!actions){actions=elem('div','f4g-album-actions');head.querySelector('.f4p-close')?.before(actions)}
 socialButtons(actions,target,false);
  f4TagButton(actions,target);
 if(!target.id)actions.append(button(null,'share',()=>share(target)));
});
__f4.globals.document.addEventListener('f4:gallery:photo',e=>{
 const target={type:'photo',id:e.detail.id,albumId:e.detail.albumId,title:e.detail.title,caption:e.detail.caption};
 photoTarget=target;
 void prepareShare(target);
 const viewer=__f4.globals.document.querySelector('.f4p-photo-overlay');
 if(!viewer)return;
 // Foto tampil penuh, tidak pernah dijadikan bottom sheet.
 // Di PC komentar tetap disajikan di panel sebelah foto seperti Facebook;
 // di HP panel ringkas menyatu dengan lightbox dan "Komentar" membuka sheet.
 viewer.classList.add('f4g-social-enabled');
 viewer.querySelector(':scope > .f4g-photo-actions')?.remove();
 let side=viewer.querySelector(':scope > .f4g-photo-side');
 if(!side){
  side=elem('aside','f4g-photo-side');
  side.setAttribute('aria-label','Detail foto dan interaksi warga');
  const head=elem('div','f4g-photo-side-head');
  const avatar=elem('span','f4g-photo-side-avatar');avatar.innerHTML=svg('images');
  const names=elem('div','f4g-photo-side-titles');
  names.append(elem('small','','DOKUMENTASI WARGA'),elem('strong','','Album'));
  head.append(avatar,names);
  const caption=elem('p','f4g-photo-side-caption');
  const actions=elem('div','f4g-photo-actions');
  const commentsSection=elem('div','f4g-photo-side-comments');
  const title=elem('strong','f4g-photo-comment-title','Komentar Warga');
  const list=elem('div','f4g-photo-comment-preview');
  const all=button('Lihat semua komentar','comment',()=>openComments(photoTarget),'f4g-photo-all');
  commentsSection.append(title,list,all);
  const form=elem('form','f4g-photo-quick-form');
  const input=elem('textarea');input.placeholder='Tulis komentar…';input.maxLength=500;input.rows=1;
  input.setAttribute('aria-label','Tulis komentar');
  const fitComment=()=>{input.style.height='auto';input.style.height=__f4.globals.Math.min(144,__f4.globals.Math.max(46,input.scrollHeight))+'px'};
  input.addEventListener('input',fitComment);
  const submit=button(null,'send',null,'primary f4g-comment-send');submit.type='submit';submit.setAttribute('aria-label','Kirim komentar');
  form.append(input,submit);
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   const value=input.value.trim(),current=photoTarget;
   if(!value||!current?.id)return;
   try{
    await signedIn();submit.disabled=true;
    await post('/comment',{type:'photo',id:current.id,message:value});
    input.value='';fitComment();
    if(photoTarget?.id===current.id){
     __f4.globals.document.dispatchEvent(new __f4.globals.CustomEvent('f4:gallery:photo',{detail:current}));
    }
   }catch(error){if(user)notice(error.message)}
   finally{submit.disabled=false}
  });
  side.append(head,caption,actions,commentsSection,form);
  viewer.append(side);
 }
 side.querySelector('.f4g-photo-side-titles strong').textContent=target.title||'Dokumentasi';
 const caption=(0,__f4.globals.String)(target.caption||'').trim();
 const fileLabel=/^(WhatsApp (?:Image|Video)|IMG[_-]|DSC[_-]|PXL[_-]|VID[_-])/i.test(caption)||/\.(?:jpe?g|png|webp|mp4|mov|webm)$/i.test(caption);
 const captionNode=side.querySelector('.f4g-photo-side-caption');
 captionNode.textContent=caption&&!fileLabel?caption:'';
 captionNode.hidden=!captionNode.textContent;
 const preview=side.querySelector('.f4g-photo-comment-preview');
 const renderPreview=data=>{
  if(photoTarget?.id!==target.id||!preview.isConnected)return;
  preview.replaceChildren();
  const rows=data.comments||[];
  side.querySelector('.f4g-photo-side-comments')?.classList.toggle('f4g-no-comments',!rows.length);
  if(!rows.length){
   preview.append(elem('p','f4g-photo-no-comments','Belum ada komentar.'));
  }else for(const item of rows.slice(0,2)){
   const line=elem('p','f4g-photo-comment');
   line.append(elem('b','',(item.author||item.nama||'Warga')+': '),__f4.globals.document.createTextNode(item.message||''));
   preview.append(line);
  }
 };
 const actions=side.querySelector('.f4g-photo-actions');
 if(target.id){socialButtons(actions,target,true,renderPreview);void f4BankPhotoProgramControl(actions,target);}
 else{
  const shareBtn=button(null,'share',()=>share(target));
  shareBtn.title='Bagikan foto';shareBtn.setAttribute('aria-label','Bagikan foto');
  actions.replaceChildren(shareBtn);
  renderPreview({comments:[]});
 }
 f4TagButton(viewer.querySelector('.f4p-photo-stage')||actions,target);
});
__f4.globals.document.addEventListener('f4:auth-changed',()=>activeSession().then(()=>{mount();renderRecent()}));
__f4.window.f4OpenGalleryUpload=onUploaded=>uploadDialog(onUploaded);
if(__f4.globals.document.getElementById('media-albums-section')){mount();activeSession().then(()=>{mount();renderRecent()});}
})();
});

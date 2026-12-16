/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/community-home.js",function(__f4){


/* Cerita Warga · foto komunitas baru + dokumentasi Drive yang sudah ada.
   Mempublikasikan hanya album dokumentasi portal yang memang aktif/publik. */
(()=>{'use strict';
const section=__f4.globals.document.getElementById('cerita-warga'),grid=__f4.globals.document.getElementById('f4g-home-grid');
if(!section||!grid)return;
const latest=__f4.globals.document.getElementById('f4g-home-latest'),popular=__f4.globals.document.getElementById('f4g-home-popular');
const API='https://api.flamboyan4.web.id';
const icon=name=>{
 const paths={heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  comment:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'};
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+paths[name]+'</svg>';
};
const el=(tag,cls,content)=>{const x=__f4.globals.document.createElement(tag);if(cls)x.className=cls;if(content!==__f4.globals.undefined)x.textContent=(0,__f4.globals.String)(content);return x};
const folderId=value=>(0,__f4.globals.String)(value||'').match(/(?:\/folders\/|[?&]folderId=)([A-Za-z0-9_-]{12,})/)?.[1]||'';
const fileId=value=>(0,__f4.globals.String)(value||'').match(/(?:\/d\/|[?&]id=)([A-Za-z0-9_-]{12,})/)?.[1]||'';
const driveImg=value=>{const id=fileId(value);if(id)return 'https://lh3.googleusercontent.com/d/'+(0,__f4.globals.encodeURIComponent)(id);
 try{const u=new __f4.globals.URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}};
const textDate=x=>(0,__f4.globals.String)(x?.date||x?.event_on||x?.tanggal||'').slice(0,10);
const displayDate=x=>{
 const raw=textDate(x),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
 if(!m)return raw;
 const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]);
 const d=new __f4.globals.Date(__f4.globals.Date.UTC(y,mo-1,day));
 if(d.getUTCFullYear()!==y||d.getUTCMonth()!==mo-1||d.getUTCDate()!==day)return raw;
 return day+' '+['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][mo-1]+' '+y;
};
const docId=d=>(0,__f4.globals.String)(d.id||'')||(folderId(d.drive_url||d.folder)?'gfolder:'+folderId(d.drive_url||d.folder):'');
const pathFor=x=>{const u=new __f4.globals.URL('/dokumentasi/',__f4.globals.location.origin);
 if(x.albumId)u.searchParams.set('album',x.albumId);
 if(x.id)u.searchParams.set('foto',x.id);
 return u.href};
let newest=[],popularRows=[],mode='terbaru',rankingAvailable=false,rankingPending=false,galleryPending=false,galleryAvailable=false;
let gallery={highlights:[],photos:[],popular:[],albums:[]},portal={documentation:[]},ranking={popular:[]},index={folders:{},albums:[]},past=[];
const hasInteraction=photo=>(0,__f4.globals.Number)(photo.likes||0)>0||(0,__f4.globals.Number)(photo.commentCount||0)>0;
const sortPopular=(a,b)=>(0,__f4.globals.Number)(b.likes||0)-(0,__f4.globals.Number)(a.likes||0)||(0,__f4.globals.Number)(b.commenterCount||0)-(0,__f4.globals.Number)(a.commenterCount||0)||(0,__f4.globals.Number)(b.commentCount||0)-(0,__f4.globals.Number)(a.commentCount||0)||(0,__f4.globals.String)(b.date||'').localeCompare((0,__f4.globals.String)(a.date||''));
// Match Documentation's protected uploader avatar without exposing account IDs.
let avatarAuthorized=false,avatarSessionGeneration=0;
function syncHomeAvatar(avatar){
 const upload=avatar.dataset.upload==='true',id=avatar.dataset.photoId;
 const src=upload?(avatarAuthorized&&id?API+'/api/v2/gallery/uploader-avatar?photoId='+encodeURIComponent(id):''):'/assets/logo-flamboyan.svg';
 const previous=avatar.querySelector('img');
 if(previous&&previous.getAttribute('src')===src)return;
 previous?.remove();avatar.classList.remove('has-image');
 if(!src)return;
 const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';
 img.onload=()=>{if(img.parentNode===avatar)avatar.classList.add('has-image')};
 img.onerror=()=>{if(img.parentNode===avatar){img.remove();avatar.classList.remove('has-image')}};
 avatar.append(img);img.src=src;
}
function homeUploaderAvatar(item){
 const name=String(item.uploader||'Dokumentasi Flamboyan 4').trim();
 const avatar=el('span','f4g-home-avatar');
 avatar.setAttribute('aria-hidden','true');
 avatar.dataset.upload=String(item._source==='upload');
 avatar.dataset.photoId=item.id||'';
 avatar.append(el('span','',name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase()||'W'));
 syncHomeAvatar(avatar);return avatar;
}
function applyAvatarAccess(allowed){
 avatarAuthorized=allowed;
 grid.querySelectorAll('.f4g-home-avatar').forEach(syncHomeAvatar);
}
async function readAvatarSession(){
 const generation=++avatarSessionGeneration;
 try{
  const data=await json(API+'/api/v2/auth/session',10000,true);
  if(generation!==avatarSessionGeneration)return;
  applyAvatarAccess(Boolean(data.account&&['warga','anggota','admin','superadmin'].includes(data.account.role)));
 }catch{if(generation===avatarSessionGeneration)applyAvatarAccess(false)}
}
__f4.window.addEventListener('message',event=>{
 if(event.origin!==__f4.globals.location.origin||event.source!==__f4.window||event.data?.type!=='f4:demo-role')return;
 ++avatarSessionGeneration;
 applyAvatarAccess(['warga','anggota','admin','superadmin'].includes(event.data.role)&&Boolean(event.data.identity?.accountId));
});
__f4.globals.document.addEventListener('f4:auth-changed',()=>{void readAvatarSession()});
function groupHomePosts(rows){
 const posts=[],groups=new Map();
 for(const item of rows){
  const key=item._source==='archive'?JSON.stringify(['archive',item.albumId]):
   item.batchId?JSON.stringify(['upload',item.albumId,item.uploader,item.batchId]):
   item.legacyBatchId?JSON.stringify(['legacy',item.albumId,item.legacyBatchId]):null;
  if(!key){posts.push([item]);continue;}
  if(!groups.has(key)){const group=[];groups.set(key,group);posts.push(group)}
  groups.get(key).push(item);
 }
 for(const group of posts)if(group.length>1)group.sort((a,b)=>(a.position??0)-(b.position??0));
 return posts;
}
function card(group){
 const item=group[0],multi=group.length>1;
 const block=el('article','f4g-home-card');
 const href=pathFor(item),photo=el('a','f4g-home-photo');photo.href=href;photo.title='Buka foto';
 const openPhoto=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const viewer=__f4.window.f4MediaGallery;if(multi?viewer?.openStandalonePost(group,0,e.currentTarget):viewer?.openStandalonePhoto(item,e.currentTarget))e.preventDefault()};
 photo.addEventListener('click',openPhoto);
 const img=el('img');img.src=item.url;img.loading='lazy';img.alt=item.caption||item.title||'Foto kegiatan warga';
 const file=fileId(item.url),sources=file?[
   'https://drive.google.com/thumbnail?id='+(0,__f4.globals.encodeURIComponent)(file)+'&sz=w1200',
   'https://drive.google.com/uc?export=view&id='+(0,__f4.globals.encodeURIComponent)(file)
  ]:[];
 let fallbackIndex=0;
 img.addEventListener('error',()=>{
  if(fallbackIndex<sources.length){img.src=sources[fallbackIndex++];return}
  img.replaceWith(el('div','f4g-home-photo-unavailable','Foto belum dapat dimuat'));
 });
 photo.append(img);
 const body=el('div','f4g-home-card-content'),title=el('a','f4g-home-title',item.title||item.caption||'Dokumentasi Warga');title.href=href;title.addEventListener('click',openPhoto);
 const info=el('div','f4g-home-info');
 const identity=el('div','f4g-home-uploader');identity.append(homeUploaderAvatar(item),el('strong','',item.uploader||'Dokumentasi Flamboyan 4'));
 info.append(identity,el('span','f4g-home-date',displayDate(item)));
 const stats=el('div','f4g-home-stats'),likes=el('span','f4g-home-stat'),comments=el('a','f4g-home-stat f4g-home-comment-link');
 likes.innerHTML=icon('heart');likes.append(el('span','',(0,__f4.globals.String)(item.likes||0)));
 comments.href=href;comments.addEventListener('click',openPhoto);comments.setAttribute('aria-label','Buka komentar pada '+(item.title||'album'));
 comments.innerHTML=icon('comment');comments.append(el('span','',(0,__f4.globals.String)(item.commentCount??item.comments?.length??0)));
 stats.append(likes,comments);
 const preview=el('div','f4g-home-comments');
 for(const c of (item.comments||[]).slice(0,2)){
  const line=el('div','f4g-home-comment'),name=el('b','',(c.nama||c.author||'Warga')+': ');
  line.append(name,__f4.globals.document.createTextNode(c.message||''));preview.append(line);
 }
 if(!preview.childNodes.length)preview.append(el('p','f4g-home-comment','Belum ada komentar'));
 body.append(title,stats,preview);
 block.append(info);
 const carousel=multi?__f4.window.f4RenderFeedMedia?.(group):null;
 if(carousel){block.append(carousel.frame);if(carousel.dots)block.append(carousel.dots);}
 else block.append(photo);
 block.append(body);return block;
}
function empty(){
 const node=el('div','f4g-home-empty');
 if(mode==='populer'){
  node.append(el('strong','',rankingPending?'Memuat peringkat foto…':rankingAvailable?'Belum ada foto populer.':'Peringkat belum dapat dimuat.'),el('span','',rankingPending?'':rankingAvailable?'Foto akan muncul setelah mendapat suka atau komentar.':'Coba buka tab Populer kembali.'));
 }else node.append(el('strong','',galleryPending?'Memuat foto warga…':galleryAvailable?'Belum ada foto yang dapat ditampilkan.':'Foto warga belum dapat dimuat.'),el('span','',galleryPending?'':galleryAvailable?'Lihat album kegiatan di Dokumentasi.':'Klik tab Foto terbaru untuk mencoba kembali.'));
 const link=el('a','','Buka Dokumentasi');link.href='/dokumentasi/';node.append(link);
 return node;
}
let homeRenderSignature='';
function render(){
 const candidates=mode==='populer'?popularRows:newest;
 const unique=[],seen=new __f4.globals.Set();
 for(const photo of candidates){
  const key=photo?.id;
  if(!photo?.url||!photo?.albumId||!key||seen.has(key)||mode==='populer'&&!hasInteraction(photo))continue;
  seen.add(key);unique.push(photo);
 }
 const posts=(mode==='populer'?unique.map(photo=>[photo]):groupHomePosts(unique)).slice(0,6);
 const signature=JSON.stringify([mode,posts,posts.length?null:[rankingPending,rankingAvailable,galleryPending,galleryAvailable]]);
 grid.dataset.feedMode=mode;
 if(signature!==homeRenderSignature||!grid.childElementCount){homeRenderSignature=signature;grid.replaceChildren(...(posts.length?posts.map(card):[empty()]));}
 section.hidden=false;
 latest.setAttribute('aria-pressed',(0,__f4.globals.String)(mode==='terbaru'));
 popular.setAttribute('aria-pressed',(0,__f4.globals.String)(mode==='populer'));
}
latest.addEventListener('click',()=>{mode='terbaru';render();if(!galleryAvailable)void refreshGallery()});
popular.addEventListener('click',()=>{mode='populer';render();void refreshRanking()});
async function json(url,timeout=20000,authenticated=false){
 const controller=new __f4.globals.AbortController(),timer=(0,__f4.globals.setTimeout)(()=>controller.abort(),timeout);
 try{const response=await (0,__f4.globals.fetch)(url,{cache:'no-store',signal:controller.signal,...(authenticated?{credentials:'include'}:{})});
  if(!response.ok)throw (0,__f4.globals.Error)('HTTP '+response.status);
  return await response.json();
 }finally{(0,__f4.globals.clearTimeout)(timer)}
}
function fromNew(photo,titles){
 return {...photo,title:titles.get(photo.albumId)||photo.title||photo.caption||'Dokumentasi Warga',
  id:photo.id||'',
  comments:photo.comments||[],likes:(0,__f4.globals.Number)(photo.likes||0),commentCount:(0,__f4.globals.Number)(photo.commentCount??photo.comments?.length??0)}
}
function validGallery(value){return value?.ok!==false&&__f4.globals.Array.isArray(value?.photos)&&__f4.globals.Array.isArray(value?.albums)}
async function retryRead(url,validate){
 let error;
 for(let attempt=0;attempt<2;attempt++){
  try{const data=url===API+'/api/v2/public/portal'?await __f4.readPublicPortal():await json(url,20000);if(!validate(data))throw (0,__f4.globals.Error)('Respons tidak lengkap');return data}catch(e){error=e}
 }
 throw error;
}
function reconcile(){
 const titles=new __f4.globals.Map((gallery.albums||[]).map(x=>[x.id,x.title]));
 for(const x of portal.documentation||[])if(x.id&&x.title)titles.set(x.id,x.title);
 const hidden=new __f4.globals.Set(gallery.suppressedDriveIds||[]),rows=new __f4.globals.Map();
 const add=(item,source)=>{
  if(!item?.id||!item.url||!item.albumId||hidden.has(item.driveId||fileId(item.url)))return;
  const old=rows.get(item.id);
  // Live uploads are authoritative; archive ranking may add counts but cannot replace uploader/date.
  if(!old){rows.set(item.id,{...item,_source:source});return}
  rows.set(item.id,{...old,likes:item.likes??old.likes,commentCount:item.commentCount??old.commentCount,commenterCount:item.commenterCount??old.commenterCount,comments:item.comments?.length?item.comments:old.comments});
 };
 for(const p of gallery.photos||[])add(fromNew(p,titles),'upload');
 for(const p of gallery.highlights||[])add(fromNew(p,titles),'upload');
 for(const p of past)add(p,'archive');
 for(const p of gallery.popular||[])add(fromNew(p,titles),'upload');
 for(const p of ranking.popular||[])add(fromNew(p,titles),p.id?.startsWith('f4photo:')?'upload':'rank');
 const all=[...rows.values()];
 newest=all.filter(x=>x._source!=='rank').sort((a,b)=>(0,__f4.globals.String)(b.date||'').localeCompare((0,__f4.globals.String)(a.date||'')));
 popularRows=all.filter(hasInteraction).sort(sortPopular);
 render();
}
async function refreshGallery(){
 if(galleryPending)return;
 galleryPending=true;render();
 try{gallery=await retryRead(API+'/api/v2/gallery',validGallery);galleryAvailable=true;reconcile()}
 catch(e){__f4.globals.console.warn('Galeri warga:',e.message)}
 finally{galleryPending=false;render()}
}
async function refreshRanking(){
 if(rankingPending)return;
 rankingPending=true;render();
 try{ranking=await retryRead(API+'/api/v2/gallery/popular',x=>x?.ok!==false&&__f4.globals.Array.isArray(x?.popular));rankingAvailable=true;reconcile()}
 catch(e){__f4.globals.console.warn('Peringkat foto:',e.message)}
 finally{rankingPending=false;render()}
}
// Sumber yang sama dengan halaman Dokumentasi; hanya album publik yang terdaftar.
async function publicPhotoIndex(){
 try{
  const response=await (0,__f4.globals.fetch)('/assets/data/portal-photo-index.json?v=20261123-nine-public-albums-101-v2');
  if(!response.ok)throw (0,__f4.globals.Error)('HTTP '+response.status);
  return await response.json();
 }catch(error){
  __f4.globals.console.warn('Indeks foto publik belum terbaca:',error.message||error);
  return {folders:{},albums:[]};
 }
}
async function fromLegacy(doc,index){
 const id=docId(doc);
 if(!id)return null;
 const title=(0,__f4.globals.String)(doc.title||'').trim();
 const folder=folderId(doc.drive_url||doc.folder);
 const available=(index.folders?.[folder]||[]).filter(x=>x.type==='foto'&&/^[A-Za-z0-9_-]{12,110}$/.test(x.id||''));
 // Same published folder source as Documentation for albums not in the static index.
 let remote=[];
 if(folder&&!available.length){
  try{const data=await json(API+'/api/v2/gallery/folder?album='+encodeURIComponent(id),3500);
   remote=(data.media||[]).filter(x=>x.type==='foto'&&/^gdrive:[A-Za-z0-9_-]{12,110}$/.test(x.id||'')&&driveImg(x.url));
  }catch{}
 }
 const direct=driveImg(doc.cover||doc.image_ref||'');
 const fid=fileId(direct)||available[0]?.id||remote[0]?.id.slice(7)||'';
 const url=direct||remote[0]?.url|| (fid?'https://lh3.googleusercontent.com/d/'+(0,__f4.globals.encodeURIComponent)(fid):'');
 if(!url)return null;
 const item={id:fid?'gdrive:'+fid:'',albumId:id,url,title,caption:title,date:textDate(doc),
  uploader:'Dokumentasi Flamboyan 4',likes:0,commentCount:0,comments:[]};
 if(!item.id)return null;
 try{
  const reactions=await json(API+'/api/v2/gallery/social?type=photo&id='+(0,__f4.globals.encodeURIComponent)(item.id),12000);
  if(reactions.ok!==false){
   item.likes=(0,__f4.globals.Number)(reactions.likes||0);
   item.commentCount=(0,__f4.globals.Number)(reactions.commentCount??reactions.comments?.length??0);
   item.comments=(reactions.comments||[]).slice(0,2);
   item.commenterCount=(0,__f4.globals.Number)(reactions.commenterCount||0);
  }
 }catch{}
 const records=[item];
 const extras=[...available.map(x=>({id:'gdrive:'+x.id,url:'https://lh3.googleusercontent.com/d/'+encodeURIComponent(x.id)})),...remote];
 for(const photo of extras)if(!records.some(x=>x.id===photo.id))records.push({...item,id:photo.id,url:photo.url,likes:0,commentCount:0,commenterCount:0,comments:[]});
 return records.map((photo,position)=>({...photo,position}));
}
// Uploads and popularity load independently from the archive. Slow archive
// requests cannot erase or postpone a successful resident response.
void readAvatarSession();void refreshGallery();void refreshRanking();
(async()=>{
 try{
  const [p,archived]=await __f4.globals.Promise.allSettled([retryRead(API+'/api/v2/public/portal',x=>x?.ok!==false&&__f4.globals.Array.isArray(x?.documentation)),publicPhotoIndex()]);
  if(p.status==='fulfilled'){portal=p.value;reconcile()}
  if(archived.status==='fulfilled')index=archived.value;
  const docs=(portal.documentation||[]).filter(x=>(0,__f4.globals.String)(x.title||'').trim())
   .filter(x=>x.active===__f4.globals.undefined||x.active===null||x.active===true||x.active===1||(0,__f4.globals.String)(x.active)==='1')
   .filter(x=>!x.visibility||x.visibility==='publik').filter(x=>!/^Bank Sampah\s*[:/]/i.test(x.category||''));
  const known=new __f4.globals.Set(docs.map(x=>folderId(x.drive_url||x.folder)).filter(__f4.globals.Boolean));
  // Only supplement the published archive if the portal request itself failed.
  if(p.status!=='fulfilled')for(const album of index.albums||[]){
   const folder=album.folderId;if(!/^[A-Za-z0-9_-]{12,110}$/.test(folder||'')||!index.folders?.[folder]?.length||known.has(folder))continue;
   docs.push({title:album.title,event_on:album.date,drive_url:'https://drive.google.com/drive/folders/'+folder});known.add(folder);
  }
  docs.sort((a,b)=>(0,__f4.globals.String)(b.event_on||b.date||'').localeCompare((0,__f4.globals.String)(a.event_on||a.date||'')));
  const legacy=await __f4.globals.Promise.allSettled(docs.slice(0,35).map(x=>fromLegacy(x,index)));
  past=legacy.filter(x=>x.status==='fulfilled'&&x.value).flatMap(x=>x.value);reconcile();
 }catch(e){__f4.globals.console.warn('Arsip Cerita Warga:',e.message)}
})();
})();
});

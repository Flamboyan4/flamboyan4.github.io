/* Canonical public share URLs served by GitHub Pages, independent of apex DNS proxy. */
import {notify,copyDialog} from './site-dialog.js?v=20261202-share-repair-v1';
export {notify,copyDialog};
export const origin='https://flamboyan4.web.id';
const api='https://api.flamboyan4.web.id';
const fixed={k:'/#f4-public-cash',b:'/bank-sampah/?bagian=setoran',g:'/bank-sampah/?bagian=informasi',i:'/dokumentasi/?halaman=inventaris',d:'/bank-sampah/?bagian=dokumentasi'};
const valid=code=>typeof code==='string'&&/^(?:[rp][0-9a-f]{16}|a[0-9]{8}|[kbigd]|[A-Za-z0-9_-]{8})$/.test(code);
export async function contentCode(kind,id){
 if(!['r','p'].includes(kind)||!id)throw Error('Referensi tidak valid');
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(id))));
 return kind+Array.from(bytes.slice(0,8),n=>n.toString(16).padStart(2,'0')).join('');
}
export function agendaCode(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Tanggal tidak valid');
 return 'a'+date.replaceAll('-','');
}
export function shareURL(code){
 if(!valid(code))throw Error('Referensi tidak valid');
 return new URL('/s/'+encodeURIComponent(code)+'/',origin).href;
}
export async function resolveShare(code){
 if(!valid(code))throw Error('Referensi tidak valid');
 if(/^a[0-9]{8}$/.test(code)){
  const date=code.slice(1,5)+'-'+code.slice(5,7)+'-'+code.slice(7,9);agendaCode(date);
  const u=new URL('/',origin);u.searchParams.set('event',date);return u.href;
 }
 if(Object.hasOwn(fixed,code))return new URL(fixed[code],origin).href;
 // The existing Worker checks publication status before exposing a destination.
 const response=await fetch(api+'/s/'+encodeURIComponent(code),{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Konten tidak tersedia untuk publik');
 const doc=new DOMParser().parseFromString(await response.text(),'text/html');
 const href=doc.querySelector('body a[href]')?.getAttribute('href');
 if(!href||!doc.querySelector('meta[property="og:title"]'))throw Error('Tautan tidak valid');
 const dest=new URL(href,origin);
 if(dest.origin!==origin||dest.username||dest.password)throw Error('Tautan tidak valid');
 const meeting=/^r[0-9a-f]{16}$/.test(code),project=/^p[0-9a-f]{16}$/.test(code);
 const allowed=meeting?dest.pathname==='/rapat/'&&!!dest.searchParams.get('record'):
  project?dest.pathname==='/'&&dest.searchParams.get('halaman')==='projek'&&!!dest.searchParams.get('project'):
  dest.pathname==='/dokumentasi/'&&!!dest.searchParams.get('album');
 if(!allowed)throw Error('Tujuan tautan tidak valid');
 return dest.href;
}
// A crawler must receive the actual Open Graph metadata in its first HTML response.
// Never silently replace a specific preview with the portal homepage preview.
export async function preferredShareURL(code){
 const canonical=shareURL(code);
 // Prefer the root-domain path, including the existing typed Worker routes.
 // If GitHub Pages has no static page for a newly published record, the
 // existing public Worker can supply the actual metadata without a query URL.
 const typed=/^r[0-9a-f]{16}$/.test(code)?'/rapat/r-'+code.slice(1):
  /^p[0-9a-f]{16}$/.test(code)?'/projek/p-'+code.slice(1):
  /^a[0-9]{8}$/.test(code)?'/agenda/a-'+code.slice(1):
  ({k:'/keuangan/ringkasan',b:'/bank-sampah/setoran',g:'/bank-sampah/progres',i:'/inventaris/ringkasan'})[code]||
  (/^[A-Za-z0-9_-]{8}$/.test(code)?'/foto/'+code:'');
 async function hasContentPreview(url){
  try{
   const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});
   if(!response.ok)return false;
   const doc=new DOMParser().parseFromString(await response.text(),'text/html');
   const meta=name=>doc.querySelector('meta[property="'+name+'"]')?.getAttribute('content')?.trim()||'';
   const title=meta('og:title'),description=meta('og:description'),image=meta('og:image'),ogUrl=meta('og:url');
   if(!title||title==='Flamboyan 4'||!description||!image||!ogUrl)return false;
   const target=new URL(url),og=new URL(ogUrl),picture=new URL(image);
   const clean=p=>p.replace(/\/$/,'');
   return og.origin===target.origin&&clean(og.pathname)===clean(target.pathname)&&!og.search&&
    picture.protocol==='https:'&&[origin,api].includes(picture.origin)&&
    picture.pathname!=='/assets/og-flamboyan4.png';
  }catch{return false}
 }
 if(await hasContentPreview(canonical))return canonical;
 if(typed&&await hasContentPreview(origin+typed))return origin+typed;
 // Keep the existing publication/destination validation before using the API.
 await resolveShare(code);
 const dynamic=api+'/s/'+encodeURIComponent(code);
 if(await hasContentPreview(dynamic))return dynamic;
 await notify('Pratinjau khusus konten belum tersedia. Tautan tidak dibagikan agar tidak menampilkan pratinjau yang salah.');
 return null;
}
export async function share(code,title='Flamboyan 4'){
 const url=await preferredShareURL(code);if(!url)return false;
 if(navigator.share){try{await navigator.share({title,url});return true}catch(e){if(e.name==='AbortError')return false}}
 try{await navigator.clipboard.writeText(url);await notify('Tautan berhasil disalin.');return true}
 catch{return !!(await copyDialog(url))}
}
export function button(doc,label,code,title){
 const b=doc.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
 b.className='f4-content-share-button';b.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid currentColor;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;color:inherit;background:transparent;cursor:pointer;white-space:nowrap';
 b.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3l8 8-8 8v-5C8 14 4.5 16 2 21c0-8 4-13 12-14V3Z" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Bagikan</span>';
 b.addEventListener('click',async e=>{e.stopPropagation();e.preventDefault();b.disabled=true;try{const key=typeof code==='function'?await code():code;const done=await share(key,title);if(done){b.querySelector('span').textContent='Dibagikan';setTimeout(()=>{if(b.isConnected)b.querySelector('span').textContent='Bagikan'},1800)}}catch{await notify('Tautan belum dapat dibagikan. Periksa koneksi lalu coba lagi.')}finally{b.disabled=false}});
 return b;
}

/* Canonical public share URLs served by GitHub Pages, independent of apex DNS proxy. */
import {notify,copyDialog,confirmDialog} from './site-dialog.js?v=20261202-share-repair-v1';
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
 try{
  const response=await fetch(canonical,{cache:'no-store',credentials:'omit'});
  if(response.ok){
   const doc=new DOMParser().parseFromString(await response.text(),'text/html');
   const meta=name=>doc.querySelector('meta[property="'+name+'"]')?.getAttribute('content')||'';
   const image=meta('og:image'),title=meta('og:title'),ogUrl=meta('og:url');
   if(title&&title!=='Flamboyan 4'&&image&&image!==origin+'/assets/og-flamboyan4.png'&&ogUrl&&new URL(ogUrl).origin===origin&&new URL(ogUrl).pathname.replace(/\/$/,'')===new URL(canonical).pathname.replace(/\/$/,''))return canonical;
  }
 }catch{}
 await resolveShare(code);
 if(!await confirmDialog('Pratinjau khusus konten belum tersedia. Bagikan tautan dengan pratinjau umum sementara?',{title:'Pratinjau tautan',okText:'Bagikan'}))return null;
 const fallback=new URL('/s/',origin);fallback.searchParams.set('c',code);return fallback.href;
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
 b.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M7 10H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Bagikan</span>';
 b.addEventListener('click',async e=>{e.stopPropagation();e.preventDefault();b.disabled=true;try{const key=typeof code==='function'?await code():code;const done=await share(key,title);if(done){b.querySelector('span').textContent='Dibagikan';setTimeout(()=>{if(b.isConnected)b.querySelector('span').textContent='Bagikan'},1800)}}catch{await notify('Tautan belum dapat dibagikan. Periksa koneksi lalu coba lagi.')}finally{b.disabled=false}});
 return b;
}

/* Single public link generator. Private receipts are shared as files, not URLs. */
export const origin='https://flamboyan4.web.id';
const fixedPaths={k:'/keuangan/ringkasan',b:'/bank-sampah/setoran',g:'/bank-sampah/progres',i:'/inventaris/ringkasan'};
export async function contentCode(kind,id){
 if(!['r','p'].includes(kind)||!id)throw Error('Referensi tidak valid');
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(id))));
 return kind+Array.from(bytes.slice(0,8),n=>n.toString(16).padStart(2,'0')).join('');
}
export function agendaCode(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Tanggal tidak valid');
 return 'a'+date.replaceAll('-','');
}
export function canonicalURL(code){
 if(typeof code!=='string')throw Error('Referensi tidak valid');
 if(/^f:[A-Za-z0-9_-]{8}$/.test(code))return origin+'/foto/'+code.slice(2);
 if(/^[rp][0-9a-f]{16}$/.test(code))return origin+(code[0]==='r'?'/rapat/r-':'/projek/p-')+code.slice(1);
 if(/^a[0-9]{8}$/.test(code))return origin+'/agenda/a-'+code.slice(1);
 if(Object.hasOwn(fixedPaths,code))return origin+fixedPaths[code];
 throw Error('Referensi tidak valid');
}
export async function prepare(code){
 const url=canonicalURL(code),kind=code.startsWith('f:')?'photo':'content';
 const check=await fetch(url,{cache:'no-store',credentials:'omit'});
 const final=new URL(check.url||url);
 if(!check.ok||final.origin!==origin||final.pathname.replace(/\/$/,'')!==new URL(url).pathname||final.search||final.hash)throw Error('Tautan publik belum tersedia');
 if(check.headers.get('x-f4-share')!==kind){
  const page=new DOMParser().parseFromString(await check.text(),'text/html');
  if(page.querySelector('meta[name="f4-share"]')?.content!==kind||!page.querySelector('meta[property="og:title"]')?.content||!page.querySelector('meta[property="og:image"]')?.content)throw Error('Tautan publik belum tersedia');
 }
 return final.href;
}
const pendingPhotos=new Map();
export async function preparePhoto(target){
 const {type,id,albumId}=target||{};
 if(!['photo','album'].includes(type)||!albumId||(type==='photo'&&!id))throw Error('Referensi foto tidak valid');
 const key=type+':'+albumId+':'+(type==='photo'?id:'');
 if(!pendingPhotos.has(key)){
  const task=(async()=>{
   const response=await fetch('https://api.flamboyan4.web.id/api/v2/gallery/share',{method:'POST',credentials:'include',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({type,id,albumId})});
   const data=await response.json();
   if(!response.ok||data.ok===false||!data.url)throw Error(data.error||'Foto belum tersedia');
   const match=/^\/(?:s|foto)\/([A-Za-z0-9_-]{8})\/?$/.exec(new URL(data.url).pathname);
   if(!match)throw Error('Referensi foto tidak valid');
   return prepare('f:'+match[1]);
  })();
  pendingPhotos.set(key,task);
  void task.catch(()=>pendingPhotos.delete(key));
 }
 return pendingPhotos.get(key);
}
export async function deliver(url,title='Flamboyan 4'){
 const target=new URL(url);
 if(target.origin!==origin||target.search||target.hash||!/^\/(?:foto\/[A-Za-z0-9_-]{8}|rapat\/r-[0-9a-f]{16}|agenda\/a-[0-9]{8}|projek\/p-[0-9a-f]{16}|keuangan\/ringkasan|bank-sampah\/(?:setoran|progres)|inventaris\/ringkasan)\/?$/.test(target.pathname))throw Error('Tautan bukan URL berbagi resmi');
 if(navigator.share){try{await navigator.share({title,url:target.href});return true}catch(e){if(e.name==='AbortError')return false}}
 try{await navigator.clipboard.writeText(target.href);return true}catch{window.prompt('Salin tautan pendek:',target.href);return false}
}
export async function share(code,title){return deliver(await prepare(code),title)}
export async function sharePhoto(target){return deliver(await preparePhoto(target),target.title||'Dokumentasi Flamboyan 4')}

/* One public sharing service. Photo and private-file sharing are intentionally separate. */
export const origin='https://flamboyan4.web.id';
export async function contentCode(kind,id){
 if(!['r','p'].includes(kind)||!id)throw Error('Referensi tidak valid');
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(id))));
 return kind+Array.from(bytes.slice(0,8),n=>n.toString(16).padStart(2,'0')).join('');
}
export function agendaCode(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Tanggal tidak valid');
 return 'a'+date.replaceAll('-','');
}
export async function share(code,title='Flamboyan 4'){
 if(!/^(?:[rp][0-9a-f]{16}|a[0-9]{8}|[kbig])$/.test(code))throw Error('Referensi tidak valid');
 const path=code[0]==='r'?'/rapat/r-'+code.slice(1):code[0]==='a'?'/agenda/a-'+code.slice(1):code[0]==='p'?'/projek/p-'+code.slice(1):({k:'/keuangan/ringkasan',b:'/bank-sampah/setoran',g:'/bank-sampah/progres',i:'/inventaris/ringkasan'})[code];
 const url=origin+path;
 const check=await fetch(url,{cache:'no-store',credentials:'omit'});
 if(!check.ok)throw Error('Tautan publik belum tersedia');
 const marker=check.headers.get('x-f4-share');
 if(marker!=='content'&&!/<meta name="f4-share" content="content">/.test(await check.text()))throw Error('Tautan publik belum tersedia');
 if(navigator.share){try{await navigator.share({title,url});return true}catch(e){if(e.name==='AbortError')return false}}
 try{await navigator.clipboard.writeText(url);return true}catch{window.prompt('Salin tautan pendek:',url);return false}
}
export function button(doc,label,code,title){
 const b=doc.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
 b.className='f4-content-share-button';b.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid currentColor;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;color:inherit;background:transparent;cursor:pointer;white-space:nowrap';
 b.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4"/></svg><span>Bagikan</span>';
 b.addEventListener('click',async e=>{e.stopPropagation();e.preventDefault();b.disabled=true;try{const key=typeof code==='function'?await code():code;const done=await share(key,title);if(done){b.querySelector('span').textContent='Dibagikan';setTimeout(()=>{if(b.isConnected)b.querySelector('span').textContent='Bagikan'},1800)}}catch{window.alert('Tautan pendek belum tersedia. Coba lagi.')}finally{b.disabled=false}});
 return b;
}

const API='https://api.flamboyan4.web.id';
export const modules={agenda:'Agenda kegiatan',projects:'Projek warga',documentation:'Dokumentasi','bank-progress':'Perkembangan Bank Sampah'};
const destinations={agenda:'/?halaman=kalender',projects:'/?halaman=projek',documentation:'/dokumentasi/','bank-progress':'/bank-sampah/'};
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function href(value,externalOnly=false){
 try{const raw=String(value||'');if(!externalOnly&&/^\/(?!\/)[a-zA-Z0-9_/?=&%#.-]*$/.test(raw))return raw;const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function link(label,url,cls){const a=node('a',label,cls);a.href=href(url)||'/';return a}
export function renderPage(root,data,{preview=false,read}={}){
 root.replaceChildren();root.classList.toggle('f4-cms-wide',data.layout==='wide');
 const title=node('header',undefined,'f4-cms-page-heading');title.append(node('h1',data.title||'Judul laman'));
 if(data.description)title.append(node('p',data.description));root.append(title);
 for(const block of data.blocks||[]){
  if(block.type==='heading')root.append(node('h2',block.text));
  else if(block.type==='text')root.append(node('p',block.text,'f4-cms-paragraph'));
  else if(block.type==='image'){
   const figure=node('figure');const img=node('img');const url=href(block.url,true);img.alt=block.text||'';img.loading='lazy';
   if(url){img.src=url;img.referrerPolicy='no-referrer';figure.append(img)}else figure.append(node('p','Masukkan tautan gambar HTTPS.','f4-cms-note'));
   if(block.text)figure.append(node('figcaption',block.text));root.append(figure);
  }else if(block.type==='button'){root.append(link(block.text||'Tautan',block.url,'f4-cms-cta'))}
  else if(block.type==='module'&&modules[block.module]){
   const section=node('section',undefined,'f4-cms-module');const heading=node('header');heading.append(node('h2',block.text||modules[block.module]),link('Lihat semua',destinations[block.module]));section.append(heading);
   const list=node('div',undefined,'f4-cms-module-list');section.append(list);root.append(section);
   list.append(node('p','Memuat data…','f4-cms-note'));
   if(read){
    const route=block.module==='bank-progress'?'/api/v2/public/bank/progress':'/api/v2/public/portal';
    read(API+route).then(result=>{
     if(!list.isConnected)return;
     const rows=block.module==='bank-progress'?result.progress:result[block.module];
     list.replaceChildren();
     for(const row of (Array.isArray(rows)?rows:[]).slice(0,6)){
      const item=node('article');item.append(node('strong',row.title||row.judul||row.name||'Kegiatan'));
      const date=row.starts_on||row.event_on||row.date;if(date)item.append(node('small',String(date).slice(0,10)));
      // Explicit public projection only. Do not render monetary or private fields.
      if(row.description)item.append(node('p',String(row.description).slice(0,180)));
      list.append(item);
     }
     if(!list.childNodes.length)list.append(node('p','Belum ada data publik.','f4-cms-note'));
    }).catch(()=>{if(list.isConnected)list.replaceChildren(node('p','Data belum dapat dimuat.','f4-cms-note'))});
   }else list.replaceChildren(node('p','Data otomatis mengikuti modul sumber.','f4-cms-note'));
  }
 }
 if(!(data.blocks||[]).length)root.append(node('p',preview?'Tambahkan blok untuk mengisi laman.':'Belum ada konten.','f4-cms-note'));
 if(preview)for(const a of root.querySelectorAll('a'))a.addEventListener('click',e=>e.preventDefault());
}

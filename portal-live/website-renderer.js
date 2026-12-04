const API='https://api.flamboyan4.web.id';
export const modules={agenda:'Agenda kegiatan',projects:'Projek warga',documentation:'Dokumentasi','bank-progress':'Perkembangan Bank Sampah'};
const destinations={agenda:'/?halaman=kalender',projects:'/?halaman=projek',documentation:'/dokumentasi/','bank-progress':'/bank-sampah/'};
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function href(value,externalOnly=false){
 try{const raw=String(value||'');if(!externalOnly&&/^\/(?!\/)[a-zA-Z0-9_/?=&%#.-]*$/.test(raw))return raw;const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function link(label,url,cls){const a=node('a',label,cls);a.href=href(url)||'/';return a}
const styleFields={background:['--cms-style-bg','color'],text:['--cms-style-text','color'],accent:['--cms-style-accent','color'],radius:['--cms-style-radius',0,32],padding:['--cms-style-padding',0,48],align:['--cms-style-align','choice','left','center','right'],titleSize:['--cms-style-title',22,48]};
function applyStyle(element,value={}){
 for(const [key,[name,type,...bounds]] of Object.entries(styleFields)){
  const v=value?.[key],valid=type==='color'?typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v):type==='choice'?bounds.includes(v):Number.isInteger(v)&&v>=type&&v<=bounds[0];
  element.toggleAttribute('data-cms-style-'+key.toLowerCase(),valid);
  if(valid)element.style.setProperty(name,type==='color'||type==='choice'?v:v+'px');
  else element.style.removeProperty(name);
 }
}
export function renderPage(root,data,{preview=false,read}={}){
 root.replaceChildren();root.classList.toggle('f4-cms-wide',data.layout==='wide');applyStyle(root,data.style);
 const title=node('header',undefined,'f4-cms-page-heading');title.append(node('h1',data.title||'Judul laman'));
 if(data.description)title.append(node('p',data.description));root.append(title);
 for(const [index,block] of (data.blocks||[]).entries()){
  const count=root.childElementCount;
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
  if(root.childElementCount>count){const item=root.lastElementChild;item.dataset.cmsBlock=String(index);applyStyle(item,block.style)}
 }
 if(!(data.blocks||[]).length)root.append(node('p',preview?'Tambahkan blok untuk mengisi laman.':'Belum ada konten.','f4-cms-note'));
 if(preview)for(const a of root.querySelectorAll('a'))a.addEventListener('click',e=>e.preventDefault());
}

// Project source adapters: configuration must not change the underlying ledger.
export const projectType=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'');
export function projectModule(row){
 const key=projectType(row.linked_key),title=projectType(row.title);
 if(key==='project')return '';
 if(key==='jersey')return 'jersey';
 if(key==='banksampah')return 'bank-sampah';
 if(key&&key!=='gapura')return '';
 if(['jersey','pemesananjersey'].includes(title))return 'jersey';
 if(['banksampah','banksampahlorong','banksampahflamboyan4','banksampahlorongflamboyan4'].includes(title))return 'bank-sampah';
 return title==='gapura'?'gapura':'';
}
export function projectFinance(row){
 const value=row.finance_source;
 if(value&&value!=='auto')return value;
 return projectModule(row)==='gapura'&&row.project_kind==='kas'?'total':'auto';
}
export function jerseySummary(data){
 const keys=['jerseyBapak','jerseyIbu','jerseyAnak'];
 if(!keys.every(k=>Array.isArray(data?.[k])&&data[k].length<200))return null;
 const rows=keys.flatMap(k=>data[k]);
 if(!rows.length)return null;
 const out={jumlahPesanan:rows.length,lunas:0,dp:0,totalTagihanRp:0,danaMasukRp:0,sisaTagihanRp:0};
 for(const row of rows){
  const price=Number(row.nominal_rp);if(row.nominal_rp==null||!Number.isSafeInteger(price)||price<0)return null;
  const status=String(row.payment_status||'').toLowerCase(),tags=[...String(row.method||'').matchAll(/\[F4BAYAR:(\d{1,12})\]/g)];
  let paid=0;
  if(tags.length)paid=Number(tags.at(-1)[1]);
  else if(status.includes('lunas')&&!/\b(belum|blm|tidak|non)\s*lunas\b/.test(status))paid=price;
  else if(/dp|cicil/.test(status)){const m=status.match(/(?:rp\s*)?(\d[\d.,]*)/i);if(!m||/^\s*%/.test(status.slice(m.index+m[0].length)))return null;paid=Number(m[1].replace(/[.,]/g,''));if(paid>0&&paid<1000)paid*=1000;}
  if(!Number.isSafeInteger(paid)||paid<0)return null;
  out.totalTagihanRp+=price;out.danaMasukRp+=paid;out.sisaTagihanRp+=Math.max(0,price-paid);
  if(price>0&&paid>=price)out.lunas++;else if(paid>0)out.dp++;
 }
 return out;
}
export function projectPhoto(row){
 if(row.photo_source==='none')return '';
 const raw=String(row.image_ref||'').trim(),module=projectModule(row);
 const folder=raw.match(/drive\.google\.com\/drive\/folders\/([\w-]+)/i)?.[1];
 if(folder){if(folder==='1_VH_MHlOhA_tSXPsw1ztJEf3fVydU7gE')return '/assets/banner-jersey.jpg';if(folder==='1Zs2RlbHTvNc9RDhbc1TlgcptXeNhnrQ5')return '/assets/banner-gapura.jpg';return ''}
 if(!raw)return row.photo_source==='manual'?'':module==='jersey'?'/assets/banner-jersey.jpg':module==='gapura'?'/assets/banner-gapura.jpg':'';
 const id=raw.match(/drive\.google\.com\/file\/d\/([\w-]+)/i)?.[1]||raw.match(/drive\.google\.com\/[^#]*[?&]id=([\w-]+)/i)?.[1];
 if(id)return 'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w800';
 return /^https:\/\//i.test(raw)?raw:'';
}

export function projectSource(row){
 const explicit=row.display_source;
 if(explicit&&explicit!=='auto')return explicit;
 return projectModule(row)==='bank-sampah'?'bank-progress':row.project_kind==='informasi'?'information':'summary';
}
export const fieldNames={latest:'Judul kegiatan',stage:'Nomor tahap',status:'Status kegiatan',next:'Agenda berikutnya',count:'Progres kegiatan',date:'Tanggal kegiatan',orders:'Jumlah pesanan',paid:'Status pembayaran',received:'Dana terkumpul',remaining:'Kekurangan',balance:'Saldo dana',target:'Target dana',contributors:'Jumlah kontributor'};
export function projectFields(row){
 const source=projectSource(row),kind=row.project_kind,finance=projectFinance(row);
 const out=source==='bank-progress'?['latest','count','stage','status','date','next']:source==='information'?[]:kind==='pesanan'?['orders','paid']:kind==='penggalangan'?['contributors']:[]; 
 if(finance!=='none'&&source!=='information'){
  if(['total','category'].includes(finance)||kind==='kas')out.push('balance','target','remaining');
  else if(kind==='pesanan')out.push('received','remaining');
  else if(kind==='penggalangan')out.push('received','target','remaining');
 }
 return [...new Set(out)];
}
export function selectedProjectFields(row){
 const available=projectFields(row),raw=String(row.display_fields||'').split(',').filter(Boolean);
 const chosen=[...new Set(raw)].filter(k=>available.includes(k));return raw.length&&!raw.includes('auto')&&chosen.length?chosen:available;
}
const folderCache=new Map();
export async function resolveProjectCover(row){
 const direct=projectPhoto(row);if(direct||row.photo_source==='none')return direct;
 const id=String(row.image_ref||'').match(/drive\.google\.com\/drive\/folders\/([\w-]+)/i)?.[1];if(!id)return '';
 if(!folderCache.has(id)){
  const read=async(url)=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5000);try{const res=await fetch(url,{credentials:'omit',cache:'no-store',signal:ctrl.signal});if(!res.ok)throw Error('Foto belum tersedia');return await res.json()}finally{clearTimeout(timer)}};
  const task=(async()=>{let rows=[];try{rows=(await read('/assets/data/portal-photo-index.json')).folders?.[id]||[]}catch{}
   if(!rows.length)try{rows=(await read('https://api.flamboyan4.web.id/api/v2/gallery/folder?album='+encodeURIComponent('gfolder:'+id))).media||[]}catch{}
   const item=rows.find(x=>String(x.type||'').toLowerCase()!=='video');const file=String(item?.id||'').replace(/^gdrive:/,'');
   const cover=/^[A-Za-z0-9_-]{12,110}$/.test(file)?'https://drive.google.com/thumbnail?id='+encodeURIComponent(file)+'&sz=w800':projectPhoto({image_ref:item?.url||''});
   return cover||'';
  })();folderCache.set(id,task);task.then(x=>{if(!x)folderCache.delete(id)},()=>folderCache.delete(id));
 }
 return folderCache.get(id);
}

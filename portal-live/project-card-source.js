// Project source adapters: configuration must not change the underlying ledger.
export const projectType=v=>String(v||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'');
export function projectModule(row){
 const key=projectType(row.linked_key),title=projectType(row.title);
 if(key==='project')return '';
 if(key==='jersey')return 'jersey';
 if(key==='banksampah'||String(row.linked_key||'').startsWith('bank-sampah#'))return 'bank-sampah';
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

/* Source selection uses stable record IDs. Whole-module summaries are explicit. */
export const instagramModule='external:instagram';
export function instagramProfile(input){
 const raw=String(input||'').trim();if(!raw)return null;
 let user=raw.replace(/^@/,'');
 if(!/^[a-zA-Z0-9._]{1,30}$/.test(user)){
  try{
   const u=new URL(/^https:\/\//i.test(raw)?raw:'https://'+raw);
   if(u.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(u.hostname.toLowerCase())||u.username||u.password||u.port)return null;
   const parts=u.pathname.split('/').filter(Boolean);if(parts.length!==1)return null;user=parts[0];
  }catch{return null;}
 }
 if(!/^[a-zA-Z0-9._]{1,30}$/.test(user)||user.startsWith('.')||user.endsWith('.')||user.includes('..')||/^(p|reel|reels|stories|explore|accounts|direct|about|developer|privacy|terms|legal|challenge)$/i.test(user))return null;
 user=user.toLowerCase();
 return {username:user,url:'https://www.instagram.com/'+user+'/',embedUrl:'https://www.instagram.com/'+user+'/embed/'};
}
const connectedCollections=[
 {key:'portal:agenda',dataset:'agenda',label:'Agenda warga',url:'/agenda/',count:'Agenda tersedia',name:'title',date:'starts_on'},
 {key:'portal:documentation',dataset:'documentation',label:'Dokumentasi kegiatan',url:'/dokumentasi/',count:'Dokumentasi tersedia',name:'title',date:'event_on'},
 {key:'portal:meetings',dataset:'meetings',label:'Hasil rapat',url:'/rapat/',count:'Hasil rapat tersedia',name:'title',date:'meeting_on'},
 {key:'portal:inventory',dataset:'inventory',label:'Inventaris warga',url:'/inventaris/ringkasan/',count:'Jenis inventaris tersedia',name:'name'}
];
export function connectedProjectSources(data,excludeId=''){
 const sources=[{key:'bank-sampah',label:'Bank Sampah · ringkasan laporan',url:'/bank-sampah/',kind:'bank'},{key:instagramModule,label:'Instagram · profil publik',kind:'external'}];
 for(const item of connectedCollections)if(Array.isArray(data?.[item.dataset]))sources.push({...item,kind:'collection'});
 for(const p of Array.isArray(data?.projects)?data.projects:[]){
  if(!p?.id||!p.title||String(p.id)===String(excludeId)||p.project_kind==='portal'||p.active===false||String(p.active)==='0'||projectModule(p)==='bank-sampah')continue;
  sources.push({key:'project:'+p.id,label:'Projek · '+p.title,url:'/?project='+encodeURIComponent(p.id),kind:'project',record:p});
 }
 return sources;
}
export function connectedModuleChoices(data,excludeId='',template=''){
 const sources=connectedProjectSources(data,excludeId),modules=sources.filter(s=>s.kind!=='project');
 if(Array.isArray(data?.projects))modules.push({key:'portal:projects',label:'Projek warga',kind:'projects',url:'/#projek'});
 return template==='informasi'?modules.filter(m=>m.kind==='collection'):template==='portal'?modules.filter(m=>m.kind!=='collection'):modules;
}
export function splitConnectedKey(key){
 key=String(key||'');
 if(key.startsWith('project:'))return {module:'portal:projects',selection:key};
 const i=key.indexOf('#');
 if(i>=0)return {module:key.slice(0,i),selection:key.slice(i+1)};
 return {module:key,selection:key==='bank-sampah'||connectedCollections.some(x=>x.key===key)?'all':''};
}
function sourceCollection(data,source){
 const rows=data?.[source.dataset];
 if(!Array.isArray(rows))return rows;
 if(source.dataset!=='documentation')return rows;
 const merged=new Map(rows.map(r=>[String(r.id),r]));
 for(const r of data?.galleryDocumentation||[])if(r?.id&&!merged.has(String(r.id)))merged.set(String(r.id),r);
 return [...merged.values()];
}
export function connectedRecordChoices(module,data,bankData,excludeId=''){
 if(module===instagramModule)return [{value:'profile',label:'Profil dan postingan publik'}];
 if(module==='portal:projects')return connectedProjectSources(data,excludeId).filter(s=>s.kind==='project').map(s=>({value:s.key,label:s.record.title}));
 const source=connectedModuleChoices(data,excludeId).find(s=>s.key===module);
 if(!source)return [];
 const rows=source.kind==='bank'?bankData?.progress:sourceCollection(data,source);
 if(!Array.isArray(rows))return source.kind==='bank'&&bankData?.summary?[{value:'all',label:'Ringkasan seluruh Bank Sampah'}]:[];
 const choices=[{value:'all',label:source.kind==='bank'?'Ringkasan seluruh Bank Sampah':'Ringkasan seluruh data'}];
 const seen=new Set();
 for(const item of rows){
  if(item?.id==null||String(item.id)===''||seen.has(String(item.id)))continue;
  seen.add(String(item.id));
  const title=String(item[source.name||'title']||'').trim();
  if(!title)continue;
  const date=String(item[source.date||'happened_on']||'').slice(0,10);
  const stage=source.kind==='bank'?String(item.stage||'').trim():'';
  const caption=[stage,title,date].filter(Boolean).join(' · ');
  choices.push({value:'item:'+encodeURIComponent(String(item.id)),label:caption});
 }
 return choices;
}
export function joinConnectedKey(module,selection){
 if(!module||!selection)return '';
 return module==='portal:projects'?selection:module+'#'+selection;
}
export function connectedProjectData(row,data,bankData){
 if(!['portal','informasi'].includes(row.project_kind)||row.linked_key==='project')return null;
 if(!row.linked_key)return row.project_kind==='informasi'?null:{pending:true,label:'Pilih data yang dihubungkan'};
 const {module,selection}=splitConnectedKey(row.linked_key);
 if(module===instagramModule&&selection==='profile'){
  const profile=instagramProfile(row.target_url);
  return profile?{kind:'instagram',label:'Instagram',url:profile.url,embedUrl:profile.embedUrl,meta:'@'+profile.username,stats:[]}:{pending:true,kind:'instagram',label:'Masukkan URL profil Instagram yang valid'};
 }
 const found=connectedProjectSources(data,row.id).find(s=>s.key===(module==='portal:projects'?selection:module));
 if(!found||!selection)return {unavailable:true,label:'Sumber data tidak tersedia'};
 if(found.kind==='bank'||found.kind==='collection'){
  const items=found.kind==='bank'?bankData?.progress:sourceCollection(data,found);
  if(!Array.isArray(items)&&!(found.kind==='bank'&&selection==='all'&&bankData?.summary))return {unavailable:true,label:'Sumber data belum tersedia'};
  if(selection==='all')return {...found,aggregate:true,stats:found.kind==='bank'?[]:[[found.count,items.length]]};
  const item=items.find(x=>x?.id!=null&&'item:'+encodeURIComponent(String(x.id))===selection);
  if(!item)return {unavailable:true,label:'Data yang dipilih tidak tersedia'};
  const date=String(item[found.date||'happened_on']||'').slice(0,10);
  const formatted=/^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'';
  const meta=[found.kind==='bank'?item.stage:'',item.status,formatted].filter(Boolean).join(' · ');
  const stats=found.dataset==='inventory'&&item.quantity!=null?[[item.unit?'Jumlah ('+item.unit+')':'Jumlah',item.quantity]]:[];
  const url=found.dataset==='meetings'?found.url+'?record='+encodeURIComponent(String(item.id)):found.dataset==='documentation'?found.url+'?album='+encodeURIComponent(String(item.id)):found.url;
  return {...found,item,heading:item[found.name||'title'],meta,stats,url,description:String(item.description||item.summary||'').trim(),photoRef:item.photoUrl||item.photo_ref||''};
 }
 const p=found.record,order=projectModule(p)==='jersey'?jerseySummary(data):p.ringkasan;
 const stats=p.project_kind==='pesanan'&&order?[['Pemesan',order.jumlahPesanan],['Lunas',order.lunas],['DP / Cicil',order.dp]]:p.project_kind==='penggalangan'&&p.ringkasan?[['Kontributor',p.ringkasan.jumlahKontributor]]:[];
 return {...found,heading:p.title,meta:String(p.description||'').trim(),stats:stats.filter(([,v])=>v!=null&&Number.isFinite(Number(v)))};
}

import {projectModule,projectSource,projectFinance,projectPhoto,connectedProjectData} from './project-card-source.js?v=20261209-project-card-structure-v1';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n};
const n=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
const rp=v=>v===null?'—':'Rp '+v.toLocaleString('id-ID');
const paths={instagram:'M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm1.5-5.5h.01',external:'M13 5h6v6m0-6-9 9m9-1v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',pesanan:'M8 3 4 5 2 9l4 3 2-2v11h8V10l2 2 4-3-2-4-4-2c0 4-8 4-8 0Z',penggalangan:'M3 10h18M4 10v9m16-9v9M9 10v9m6-9v9M2 21h20M2 8l10-5 10 5',kas:'M3 6h15a3 3 0 0 1 3 3v11H3zM21 11h-5a3 3 0 0 0 0 6h5',informasi:'M8 3v4m8-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2Z',portal:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',bank:'M7 19H4a2 2 0 0 1-2-3l4-7m-3 1 3-1 2 4m3 6h8a2 2 0 0 0 2-3l-2-3m-5 3-3 3 3 3M9 5l1-2a2 2 0 0 1 4 0l4 7m-5-1 5 1 1-4',share:'M14 3l8 8-8 8v-5C8 14 4.5 16 2 21c0-8 4-13 12-14V3Z',chevron:'m9 18 6-6-6-6',coins:'M12 7c0 2-2 3-5 3S2 9 2 7s2-3 5-3 5 1 5 3ZM2 7v9c0 2 2 3 5 3s5-1 5-3V7M2 11c0 2 2 3 5 3s5-1 5-3m2-2c4-1 8 0 8 2s-3 3-6 3m6-3v6c0 2-4 3-8 2'};
function icon(name){const x=el('span','f4c-icon');x.setAttribute('aria-hidden','true');x.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';return x}
function action(label,fn,preview){const b=el('button','f4c-action');b.type='button';b.append(el('span','',label),icon('chevron'));if(preview)b.disabled=true;else if(fn)b.onclick=fn;return b}
function instagramLink(cls,url,label){const a=el('a',cls);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',label+' (tab baru)');return a}
function instagramAction(url,preview){if(preview)return action('Kunjungi Instagram',null,true);const a=instagramLink('f4c-action',url,'Kunjungi Instagram');a.append(el('span','','Kunjungi Instagram'),icon('chevron'));return a}
function stat(label,value,color=''){const x=el('div','f4c-stat '+color);x.append(el('span','',label),el('strong','',value));return x}
function meter(label,value,target,color=''){const x=el('div','f4c-meter '+color),line=el('div','f4c-line');const pct=target>0&&value!==null?Math.min(100,Math.max(0,value/target*100)):null;const name=el('span','',label);name.title=label;line.append(name,el('strong','',pct===null?'—':Math.round(pct)+'%'));const track=el('div','f4c-track'),fill=el('span');fill.style.width=(pct??0)+'%';track.append(fill);x.append(line,track);return x}
const wasteColors=['#009788','#43A047','#FFCF00','#09BCD3','#5969DA','#EB6A48','#8BC24A','#277FC6','#B452BA','#CA8B22','#22A97F','#D94880','#426CB8','#CE6B43','#799126','#368EAA','#C44256','#7B62B8'];
const kg=v=>v===null?'—':v.toLocaleString('id-ID',{maximumFractionDigits:3})+' kg';
function pair(body,entries){const grid=el('div','f4c-stats f4c-summary-pair');for(const [label,value] of entries)grid.append(stat(label,value));body.append(grid)}
function summaryNote(value){const p=el('p','f4c-note',value);p.title=value;return p}
function summaryMeter(label,value,target,note){const x=meter(label,value,target);x.append(summaryNote(note));return x}
function bankComposition(summary){
 const x=el('div','f4c-meter'),line=el('div','f4c-line'),items=summary?.items||[],weight=n(summary?.weightKg);
 const label=weight===null?'Ringkasan belum tersedia':kg(weight)+' terkumpul',name=el('span','',label);name.title=label;line.append(name,el('strong','',summary?items.length+' jenis':'—'));
 const track=el('div','f4c-track f4c-composition'),sum=items.reduce((a,i)=>a+i.beratKg,0);
 track.setAttribute('role','img');track.setAttribute('aria-label',sum>0?items.map(i=>i.name+': '+kg(i.beratKg)).join(', '):'Belum ada komposisi setoran');
 if(sum>0){for(const [i,item] of items.entries()){const fill=el('span','f4c-segment');fill.style.flexGrow=String(item.beratKg);fill.style.backgroundColor=wasteColors[i%wasteColors.length];fill.title=item.name+': '+kg(item.beratKg);track.append(fill)}}
 const max=items[0]?.beratKg,top=items.filter(i=>i.beratKg===max).map(i=>i.name),note=top.length?'Terbanyak: '+top.slice(0,2).join(' dan ')+(top.length>2?' dan lainnya':''):summary?'Belum ada setoran tercatat':'Ringkasan laporan belum tersedia';
 x.append(line,track,summaryNote(note));return x
}
function status(row,kind){let d=String(row.description||'').trim();if(kind==='pesanan')d=({'Pemesanan dibuka':'Pemesanan','Tahap DP':'DP','Tahap pencetakan':'Produksi','Cetak':'Produksi','Siap dibagikan':'Produksi'}[d]||d);return d&&d.length<=34?d:({pesanan:'Pemesanan',penggalangan:'Penggalangan Dana',kas:'Pendanaan',informasi:'Kegiatan',portal:'Aktif'}[kind]||'Aktif')}
export function renderProjectCard(row,{bankData=null,portalData=null,fullCash=null,canMoney=false,preview=false,onGallery,onOrders,onLink,onShare,onDetails}={}){
 const mod=projectModule(row),source=projectSource(row),finance=projectFinance(row),kind=row.project_kind||'informasi',bank=source==='bank-progress',title=row.title||'Nama proyek';
 const connection=connectedProjectData(row,portalData,bankData),bankSummary=bank&&(!row.linked_key||row.linked_key==='auto'||row.linked_key==='bank-sampah'||row.linked_key==='bank-sampah#all');
 const order=kind==='pesanan',funding=kind==='kas'||kind==='penggalangan',layout=connection?.kind==='instagram'?'instagram':bank?'bank':order?'pesanan':funding?'penggalangan':kind;
 const card=el('article','f4-project-card f4c-card f4c-template-'+layout);card.dataset.dynamicProject='true';card.dataset.projectId=String(row.id||'');card.style.order=String(Number(row.sort_order)||0);
 const head=el('div','f4c-head'),heading=el('div','f4c-heading');heading.append(icon(layout in paths?layout:'informasi'),el('h4','',title));const badge=bankSummary?'Berjalan':connection?(connection.kind==='instagram'&&!connection.pending?'Instagram':connection.pending?'Pilih data':connection.unavailable?'Data tidak tersedia':kind==='informasi'?(connection.item?.status||'Kegiatan'):'Terhubung'):status(row,kind);const badgeLabel=/^penggalangan dana$/i.test(badge)?'Penggalangan':badge;const badgeNode=el('span','f4c-badge',badgeLabel);badgeNode.title=badge;heading.querySelector('h4').title=title;head.append(heading,badgeNode);
 if(preview||onShare){const b=el('button','f4c-share');b.type='button';b.setAttribute('aria-label','Bagikan '+title);b.append(icon('share'));if(preview)b.disabled=true;else b.onclick=onShare;head.append(b)}card.append(head);
 const rows=Array.isArray(bankData?.progress)?bankData.progress.filter(Boolean):[],latest=rows.slice().sort((a,b)=>Number(String(b.stage||'').match(/\d+/)?.[0]||0)-Number(String(a.stage||'').match(/\d+/)?.[0]||0)||String(b.happened_on||'').localeCompare(String(a.happened_on||'')))[0],done=rows.filter(x=>/^(selesai|tuntas|rampung)$/i.test(String(x.status||'').trim())).length;
 const mode=row.photo_source||'auto',selectedPhoto=connection?.item?projectPhoto({image_ref:connection.photoRef}):'',latestImage=bank&&(!connection||connection.aggregate)&&['auto','latest'].includes(mode)?projectPhoto({image_ref:latest?.photoUrl||latest?.photo_url}):'';
 const fallback=row._cover||projectPhoto(row)||(bank&&['auto','latest'].includes(mode)?'/assets/banner-bank-sampah.jpg':'');
 const instagram=connection?.kind==='instagram'&&!connection.pending;
 const photo=mode==='none'?'':(['auto','latest'].includes(mode)?selectedPhoto||latestImage:'')||fallback;
 const instagramPreview=instagram&&['auto','latest'].includes(mode);
 if(instagramPreview&&!row._deferInstagramEmbed){
  const media=el('div','f4c-instagram-preview'),frame=el('iframe','f4c-instagram-embed');
  frame.title='Foto kegiatan Instagram '+connection.meta;frame.loading='lazy';frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  const placeholder=el('div','f4c-instagram-placeholder');placeholder.append(icon('instagram'),el('strong','','Foto kegiatan'),el('span','','Lihat foto di Instagram'));
  if(photo){const image=el('img');image.src=photo;image.alt='';image.onerror=()=>image.remove();placeholder.prepend(image);}
  media.append(placeholder);
  frame.tabIndex=-1;frame.addEventListener('load',()=>media.classList.add('is-ready'),{once:true});
  frame.src=connection.embedUrl;media.append(frame);
  if(!preview){media.append(instagramLink('f4c-instagram-open',connection.url,'Buka profil Instagram '+connection.meta))}
  card.append(media)
 }
 if(!photo&&!instagram&&mode!=='none'&&(order||funding||bankSummary)){const cover=el('div','f4c-cover f4c-cover-empty');cover.append(icon(layout in paths?layout:'informasi'),el('span','','Banner '+title));card.append(cover)}
 if(photo&&(!instagram||mode==='manual')){const cover=instagram&&!preview?instagramLink('f4c-cover',connection.url,'Buka profil Instagram '+connection.meta):el(onGallery&&!preview?'button':'div','f4c-cover');if(cover.tagName==='BUTTON'){cover.type='button';cover.setAttribute('aria-label','Lihat foto '+title);cover.onclick=onGallery}const img=el('img');img.src=photo;img.alt='Foto '+title;img.loading='lazy';img.onerror=()=>{if(fallback&&img.getAttribute('src')!==fallback)img.src=fallback;else if(order||funding||bankSummary){img.remove();cover.classList.add('f4c-cover-empty');cover.append(icon(layout in paths?layout:'informasi'),el('span','','Banner '+title));}else cover.remove()};cover.append(img);card.append(cover)}
 const body=el('div','f4c-body'),data=row.ringkasan,orders=mod==='jersey'?row._orderSummary:data;
 const total=finance==='total'?n(fullCash):finance==='category'||kind==='kas'?(n(data?.danaMasukRp)===null||n(data?.danaKeluarRp)===null?null:n(data.danaMasukRp)-n(data.danaKeluarRp)):n((order?orders:data)?.danaMasukRp);
 const goal=n(row.fund_target_rp);
 if(bankSummary){
  const summary=bankData?.summary||null;body.append(bankComposition(summary));
  const count=n(summary?.depositCount),pending=n(summary?.pendingEstimateRp),pendingWeight=n(summary?.pendingWeightKg);
  pair(body,[['Setoran',count===null?'—':count.toLocaleString('id-ID')+' kali'],...(canMoney&&pending!==null?[['Estimasi belum jual',rp(pending)]]:[['Belum terjual',kg(pendingWeight)]])]);
 }else if(connection){
  if(connection.pending||connection.unavailable)body.append(el('p','f4c-note',connection.label));
  else{
   if(connection.heading)body.append(el('strong','f4c-latest',connection.heading));
   if(connection.meta&&!instagram)body.append(el('p','f4c-meta',connection.meta));
   if(connection.item&&connection.description)body.append(el('p','f4c-description',connection.description));
   if(connection.item&&bank&&connection.item.next_step)body.append(el('p','f4c-note','Berikutnya: '+connection.item.next_step));
   if(connection.stats?.length){const grid=el('div','f4c-stats');grid.style.gridTemplateColumns='repeat('+connection.stats.length+',minmax(0,1fr))';for(const [label,value] of connection.stats)grid.append(stat(label,value,'is-indigo'));body.append(grid)}
  }
 }else if(order){
  const count=n(orders?.jumlahPesanan),paid=n(orders?.lunas),dp=n(orders?.dp);
  body.append(summaryMeter(count===null||paid===null?'Ringkasan pembayaran belum tersedia':paid+' dari '+count+' sudah lunas',paid,count,dp===null?'Status DP belum tersedia':dp+' pemesan masih DP atau cicil'));
  pair(body,[['Pemesan',count===null?'—':count+' orang'],...(canMoney&&finance!=='none'?[[finance==='total'?'Saldo Kas':finance==='category'?'Saldo dana':'Dana masuk',rp(total)]]:[['Belum lunas',count===null||paid===null?'—':Math.max(0,count-paid)+' orang']])]);
 }else if(funding){
  if(canMoney&&finance!=='none'){
   body.append(summaryMeter(total===null?'Dana belum tersedia':rp(total)+' terkumpul',total,goal,finance==='total'?'Dari kas lorong':finance==='category'?'Dari kategori pembukuan':'Dari kontribusi projek'));
   pair(body,[['Target',goal>0?rp(goal):'—'],['Masih kurang',goal>0&&total!==null?rp(Math.max(0,goal-total)):'—']]);
  }else if(finance!=='none')body.append(el('p','f4c-note','Login untuk melihat pendanaan'));
 }else{const desc=String(row.description||'').trim();if(desc)body.append(el('p','f4c-description',desc))}
 if(instagram){const profile=preview?el('div','f4c-instagram-account'):instagramLink('f4c-instagram-account',connection.url,'Profil '+connection.meta);profile.append(icon('instagram'));const copy=el('div','f4c-instagram-account-copy');copy.append(el('strong','',connection.meta),el('span','','Profil Instagram'));profile.append(copy);body.append(profile)}
 if(body.childElementCount)card.append(body);
 const target=instagram?connection.url:connection?.kind==='instagram'?'':(bankSummary?'/bank-sampah/':String(row.target_url||'').trim()||connection?.url||(!connection&&bank?'/bank-sampah/':''));
 if(order&&mod==='jersey')card.append(action('Lihat detail',onOrders,preview));
 else if(connection?.item&&!bankSummary&&!String(row.target_url||'').trim())card.append(action('Lihat rincian',onDetails,preview));
 else if(instagram)card.append(instagramAction(connection.url,preview));
 else if(target&&(preview||onLink))card.append(action(order||bank||funding?'Lihat detail':'Lihat Kegiatan',()=>onLink(bankSummary?'/bank-sampah/':target),preview));
 else if(connection?.kind==='instagram'){if(preview)card.append(action('Kunjungi Instagram',null,true));}
 else if(funding||order||onDetails||preview)card.append(action(funding||order?'Lihat detail':'Lihat Projek',onDetails,preview));
 return card;
}

export function showProjectDetails(row,options={}){
 const previous=document.activeElement,dialog=el('dialog','f4-project-detail-dialog');
 const head=el('header','f4-project-detail-head');head.append(el('h2','',row.title||'Proyek'));
 const close=el('button','f4-project-detail-close');close.type='button';close.setAttribute('aria-label','Tutup');close.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';close.onclick=()=>dialog.close();head.append(close);
 const card=renderProjectCard(row,{...options,preview:true});card.querySelectorAll('.f4c-action,.f4c-share').forEach(x=>x.remove());card.querySelector('.f4c-head')?.remove();
 dialog.append(head,card);
 const connection=connectedProjectData(row,options.portalData,options.bankData);
 if(connection?.item&&connection.url&&options.onLink)dialog.append(action('Buka halaman sumber',()=>{dialog.close();options.onLink(connection.url)},false));
 if(options.onGallery)dialog.append(action('Lihat dokumentasi',()=>{dialog.close();options.onGallery()},false));
 if(row.project_kind==='pesanan'&&projectModule(row)!=='jersey')dialog.append(el('p','f4c-note','Ringkasan pesanan. Daftar nama dan pembayaran dikelola di Superadmin.'));
 if(row.project_kind==='kas'&&projectFinance(row)==='total')dialog.append(el('p','f4c-note','Sumber: saldo seluruh Kas Lorong, bukan rekening khusus proyek.'));
 const cleanup=()=>{window.removeEventListener('popstate',navigate);dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true})};
 const navigate=()=>{if(dialog.open)dialog.close()};dialog.addEventListener('close',cleanup,{once:true});window.addEventListener('popstate',navigate);document.body.append(dialog);dialog.showModal();
}

import {projectModule,projectSource,projectFinance,selectedProjectFields,projectPhoto} from './project-card-source.js?v=20261203-builder-v1';
const rupiah=n=>'Rp '+Number(n).toLocaleString('id-ID');
const num=n=>n==null||n===''||!Number.isFinite(Number(n))?null:Number(n);
const money=n=>n===null?'—':rupiah(n);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n};
function button(label,fn,preview){const b=el('button','f4c-action',label);b.type='button';if(preview)b.disabled=true;else b.addEventListener('click',fn);return b}
function metric(label,value,cls=''){const b=el('div','f4c-metric '+cls);b.append(el('span','',label),el('strong','',value));return b}
function meter(label,value,total){const b=el('div','f4c-meter'),pct=total>0&&value!=null?Math.max(0,Math.min(100,value/total*100)):null;const line=el('div','f4c-line');line.append(el('span','',label),el('strong','',pct===null?'—':Math.round(pct)+'%'));const track=el('div','f4c-track'),fill=el('span');fill.style.width=(pct??0)+'%';track.append(fill);b.append(line,track);return b}
export function renderProjectCard(row,{bankData=null,fullCash=null,canMoney=false,preview=false,onGallery,onOrders,onLink,onShare}={}){
 const mod=projectModule(row),source=projectSource(row),finance=projectFinance(row),bank=source==='bank-progress',kind=row.project_kind;
 const card=el('article','f4-project-card f4c-card');card.dataset.dynamicProject='true';card.dataset.projectId=String(row.id||'');card.style.order=String(Number(row.sort_order)||0);
 const title=row.title||'Nama proyek',desc=String(row.description||'').trim(),status=desc&&desc.length<=34?desc:({informasi:'Kegiatan',kas:'Pendanaan',penggalangan:'Penggalangan Dana',pesanan:'Pemesanan',portal:'Aktif'}[kind]||'Aktif');
 const head=el('div','f4c-head');head.append(el('h4','',title),el('span','f4c-badge',status));card.append(head);
 if(preview||onShare){const b=el('button','f4c-share');b.type='button';b.setAttribute('aria-label','Bagikan '+title);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3l8 8-8 8v-5C8 14 4.5 16 2 21c0-8 4-13 12-14V3Z"/></svg>';if(preview)b.disabled=true;else b.onclick=onShare;head.append(b)}
 const rows=Array.isArray(bankData?.progress)?bankData.progress.filter(Boolean):[],latest=rows.slice().sort((a,b)=>Number(String(b.stage||'').match(/\d+/)?.[0]||0)-Number(String(a.stage||'').match(/\d+/)?.[0]||0)||String(b.happened_on||'').localeCompare(String(a.happened_on||'')))[0],done=rows.filter(x=>/^(selesai|tuntas|rampung)$/i.test(String(x.status||'').trim())).length;
 const mode=row.photo_source||'auto',latestImage=bank&&['auto','latest'].includes(mode)?projectPhoto({image_ref:latest?.photoUrl||latest?.photo_url}):'';
 const photo=mode==='none'?'':latestImage||row._cover||projectPhoto(row)||(bank&&mode==='auto'?'/assets/banner-bank-sampah.jpg':'');
 if(photo){
  const cover=el(onGallery&&!preview?'button':'div','f4c-cover');if(cover.tagName==='BUTTON'){cover.type='button';cover.setAttribute('aria-label','Lihat foto '+title);cover.onclick=onGallery}
  const img=el('img');img.src=photo;img.alt='Foto '+title;img.loading='lazy';img.onerror=()=>{const fallback=row._cover||(bank&&mode==='auto'?'/assets/banner-bank-sampah.jpg':'');if(fallback&&img.getAttribute('src')!==fallback)img.src=fallback;else cover.remove()};cover.append(img);card.append(cover);
 }
 if(desc&&desc!==status&&!bank)card.append(el('p','f4c-description',desc));
 const fields=selectedProjectFields(row),stat=mod==='jersey'?row._orderSummary:row.ringkasan,fund=row.ringkasan,goal=num(row.fund_target_rp);
 const total=finance==='total'?num(fullCash):finance==='category'||kind==='kas'?(num(fund?.danaMasukRp)===null||num(fund?.danaKeluarRp)===null?null:num(fund.danaMasukRp)-num(fund.danaKeluarRp)):num(stat?.danaMasukRp);
 const body=el('div','f4c-body');let meta=null,financeHint=false;const financial=['received','remaining','balance','target'];
 for(const key of fields){
  if(financial.includes(key)&&!canMoney){if(!financeHint){body.append(el('p','f4c-note','Login untuk melihat keuangan'));financeHint=true}continue}
  if(['stage','status','date'].includes(key)){
   const value=key==='stage'&&latest?.stage?(/^tahap/i.test(String(latest.stage))?latest.stage:'Tahap '+latest.stage):key==='status'?latest?.status:key==='date'&&latest?.happened_on?String(latest.happened_on).slice(0,10):'';
   if(value){if(!meta||body.lastElementChild!==meta){meta=el('div','f4c-meta');body.append(meta)}meta.append(el('span','',value))}continue;
  }
  if(key==='latest'){body.append(el('strong','f4c-latest',latest?.title||(bankData?'Belum ada kegiatan':'Data perkembangan belum tersedia')));continue}
  if(key==='count'){body.append(meter(done+' dari '+rows.length+' selesai',bankData?done:null,rows.length));continue}
  if(key==='next'){if(latest?.next_step)body.append(el('p','f4c-note','Berikutnya: '+latest.next_step));continue}
  if(key==='orders'){body.append(metric('Pemesan',num(stat?.jumlahPesanan)??'—'));continue}
  if(key==='paid'){const n=num(stat?.lunas);body.append(metric('Lunas',n===null?'—':n+(stat?.dp!=null?' · '+stat.dp+' DP':'')));continue}
  if(key==='contributors'){body.append(metric('Kontributor',num(stat?.jumlahKontributor)??'—'));continue}
  if(key==='received'){body.append(metric('Dana terkumpul',money(total),'f4c-main-money'));continue}
  if(key==='balance'){body.append(metric(finance==='total'?'Saldo Kas':'Saldo dana',money(total),'f4c-main-money'));continue}
  if(key==='target'){if(goal>0){body.append(metric('Target dana',money(goal)));body.append(meter('Pencapaian target',total,goal))}continue}
  if(key==='remaining'){const remain=kind==='pesanan'&&!['category','total'].includes(finance)?(num(stat?.sisaTagihanRp)??(num(stat?.totalTagihanRp)!==null&&total!==null?Math.max(0,num(stat.totalTagihanRp)-total):null)):goal>0&&total!==null?Math.max(0,goal-total):null;if(kind==='pesanan'||goal>0)body.append(metric(kind==='pesanan'?'Sisa tagihan':'Kekurangan',money(remain)));continue}
 }
 if(body.childElementCount)card.append(body);
 if(mod==='jersey')card.append(button('Lihat Pesanan',onOrders,preview));
 const target=String(row.target_url||'').trim()||(bank?'/bank-sampah/':'');
 if(target&&(preview||onLink))card.append(button('Buka Projek',()=>onLink(target),preview));
 return card;
}

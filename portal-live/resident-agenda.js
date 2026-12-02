window.F4PortalRuntime.define("/portal-live/resident-agenda.js",function(__f4){

'use strict';
const doc=__f4.globals.document,win=__f4.window,root=doc.getElementById('f4-resident-content');
if(!root)return;
const API='https://api.flamboyan4.web.id';
const el=(tag,cls='',value)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
const btn=(label,fn,cls='rp-button')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const link=(label,href,cls='rp-button')=>{const a=el('a',cls,label);a.href=href;return a};
const read=async path=>{const r=await __f4.globals.fetch(API+path,{credentials:'include',cache:'no-store'});const data=await r.json();if(!r.ok||data.ok===false)throw Error(data.error||'Data tidak tersedia');return data};
const money=value=>'Rp'+Number(value).toLocaleString('id-ID',{maximumFractionDigits:0});
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const dateLabel=s=>/^\d{4}-\d{2}-\d{2}/.test(String(s||''))?new Date(s.slice(0,10)+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'—';
let serial=0,identity=null,account='',busy=false;
const message=(value)=>{root.replaceChildren(el('p','rp-empty',value))};
function roleChanged(e){
 if(e.origin!==__f4.globals.location.origin||e.source!==window||e.data?.type!=='f4:demo-role')return;
 const valid=e.data.role==='warga'&&e.data.identity?.accountId;
 if(!valid){serial++;account='';identity=null;busy=false;message('Masuk sebagai warga untuk membuka halaman ini.');root.append(btn('Masuk',()=>win.f4ShowLogin?.()));return}
 identity=e.data.identity;
 if(account===identity.accountId)return;
 account=identity.accountId;void load();
}
win.addEventListener('message',roleChanged);
__f4.cleanup(()=>{serial++;identity=null;account='';});

const iso=d=>d.toISOString().slice(0,10);
const parse=s=>new Date(s+'T00:00:00Z');
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||''))&&!Number.isNaN(parse(s).getTime());
const addDays=(s,n)=>{const d=parse(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const category=x=>/bank\s*sampah|penimbangan/i.test(x)?'bank':/gorol|kerja\s*bakti|gotong/i.test(x)?'gorol':'general';
const agendaGlyphs={bank:'<path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L7.2 9.5M11 19h8.2a1.8 1.8 0 0 0 1.6-2.7l-1.3-2.1M14 16l-3 3 3 3M8.3 13.6 7.2 9.5 3.1 10.6M9.3 5.8l1.1-1.9a1.8 1.8 0 0 1 3.1 0l4 6.8M13.4 9.6l4.1 1.1 1.1-4.1"/>',gorol:'<path d="m14 3 7 7-3 3-7-7zM3 21l10-10m-7 5 3 3"/>',general:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 11h18m-13 4h3m-3 3h7"/>',share:'<path d="M14 3l8 8-8 8v-5C8 14 4.5 16 2 21c0-8 4-13 12-14V3Z"/>',chevron:'<path d="m9 6 6 6-6 6"/>'};
function agendaIcon(kind){const wrap=el('span','rp-agenda-icon');wrap.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+agendaGlyphs[kind]+'</svg>';return wrap}
function merge(data){
 const raw=(Array.isArray(data.agenda)?data.agenda:[]).filter(x=>isDate(String(x.starts_on||'').slice(0,10)));
 const arisan=(Array.isArray(data.arisan)?data.arisan:[]).filter(x=>isDate(x.period_on)&&!/batal/i.test(x.status||''));
 const matching=new Set(),events=[];
 for(const a of arisan){const month=a.period_on.slice(0,7),m=raw.find(x=>String(x.starts_on).startsWith(month)&&/\barisan\b/i.test(x.title+' '+x.description));if(m)matching.add(m);const first=parse(month+'-01'),weekday=first.getUTCDay();const date=a.period_on.endsWith('-01')?(m&&String(m.starts_on).slice(0,10)!==month+'-01'?String(m.starts_on).slice(0,10):month+'-'+String(1+(6-weekday+7)%7+7+(weekday>=4?7:0)).padStart(2,'0')):a.period_on;
 events.push({date,title:m?.title||'Arisan Warga',description:[a.host_name?'Tuan rumah: '+a.host_name:'',m?.description].filter(Boolean).join(' · '),location:m?.location||'',status:/sudah|selesai|terlaksana/i.test(a.status||'')?'Selesai':m?.status||'Direncanakan',kind:'general'});}
 for(const x of raw)if(!matching.has(x))events.push({date:String(x.starts_on).slice(0,10),title:x.title||'Kegiatan warga',description:x.description||'',location:x.location||'',status:x.status||'Direncanakan',kind:category(x.title||'')});return events;
}
function bankDates(rule,month){
 if(!rule||!isDate(rule.nextOccurrence))return [];
 const end=iso(new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7),0)));let date=rule.nextOccurrence,rows=[];
 for(let i=0;i<1000&&date<=end;i++){if(date.startsWith(month))rows.push({date,title:'Penimbangan Bank Sampah',description:'Jadwal penimbangan rutin',location:'',status:'Direncanakan',kind:'bank'});
 if(rule.frequency==='monthly'){const d=parse(date),y=d.getUTCFullYear(),m=d.getUTCMonth()+1;date=iso(new Date(Date.UTC(y,m,Math.min(Number(rule.dayOfMonth)||1,new Date(Date.UTC(y,m+1,0)).getUTCDate()))))}else date=addDays(date,rule.frequency==='biweekly'?14:7)}
 return rows;
}
async function load(){
 const seq=++serial;root.replaceChildren();const head=el('div','rp-heading');head.classList.add('rp-module-heading');head.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2"/></svg>');head.append(el('h1','','Agenda'));root.append(head);
 const layout=el('div','rp-agenda-layout'),calendar=el('section','rp-agenda-calendar'),nav=el('div','rp-agenda-nav'),title=el('h2'),grid=el('div','rp-calendar'),list=el('section','rp-agenda-list');let month=today().slice(0,7),selected='',events=[],rule=null,loaded=false;
 const move=n=>{const d=parse(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);month=iso(d).slice(0,7);selected='';paint()};
 const arrow=(dir,fn)=>{const b=btn('',fn,'rp-arrow');b.setAttribute('aria-label',dir<0?'Bulan sebelumnya':'Bulan berikutnya');b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="'+(dir<0?'m15 6-6 6 6 6':'m9 6 6 6-6 6')+'"/></svg>';return b};
 const controls=el('div','rp-agenda-controls');controls.append(arrow(-1,()=>move(-1)),arrow(1,()=>move(1)));nav.append(title,controls);const quick=el('div','rp-agenda-quick');quick.append(btn('Hari ini',()=>{month=today().slice(0,7);selected=today();paint()},'rp-agenda-today'));calendar.append(nav,quick,grid);const legend=el('div','rp-legend');for(const [kind,label] of [['general','Kegiatan / Arisan'],['gorol','Gorol'],['bank','Bank Sampah']]){const e=el('span');e.append(el('i','rp-dot '+kind),el('span','',label));legend.append(e)}calendar.append(legend);layout.append(calendar,list);root.append(layout);
 function paint(){
  const first=parse(month+'-01');title.textContent=first.toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'UTC'});grid.replaceChildren();
  const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const rows=events.filter(e=>e.date.startsWith(month));for(const e of bankDates(rule,month))if(!rows.some(x=>x.date===e.date&&x.kind==='bank'))rows.push(e);
  for(const weekday of ['Min','Sen','Sel','Rab','Kam','Jum','Sab'])grid.append(el('span','rp-weekday',weekday));
  for(let i=0;i<first.getUTCDay();i++)grid.append(el('span','rp-blank'));
  for(let day=1;day<=days;day++){const date=month+'-'+String(day).padStart(2,'0');const b=btn(String(day),()=>{selected=selected===date?'':date;paint()},'rp-day');b.setAttribute('aria-pressed',String(selected===date));if(date===today()){b.classList.add('today');b.setAttribute('aria-current','date')}const dots=el('span','rp-dots');for(const kind of new Set(rows.filter(x=>x.date===date).map(x=>x.kind)))dots.append(el('i','rp-dot '+kind));b.append(dots);grid.append(b)}
  list.replaceChildren();const h=el('div','rp-agenda-list-head');h.append(el('h2','',selected?dateLabel(selected):'Agenda bulan ini'));const actions=el('div','rp-agenda-controls');
  if(selected){const share=btn('',async()=>{try{const api=await import('/portal-live/public-share.js?v=20261202-premium-portal-v1');await api.share(api.agendaCode(selected),'Agenda Warga Flamboyan 4')}catch{(await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).notify('Tautan pendek agenda belum tersedia.')}},'rp-agenda-share');share.append(agendaIcon('share'));share.setAttribute('aria-label','Bagikan agenda');actions.append(share,btn('Semua',()=>{selected='';paint()},'rp-agenda-today'))}h.append(actions);list.append(h);
  if(!loaded){list.append(el('p','rp-empty','Memuat jadwal…'));return}
  const show=rows.filter(e=>!selected||e.date===selected).sort((a,b)=>a.date.localeCompare(b.date));
  if(!show.length){list.append(el('p','rp-agenda-empty','Tidak ada kegiatan tercatat.'));return}
  let previous='';
  for(const event of show){
   if(event.date!==previous){list.append(el('h3','rp-agenda-date-heading',parse(event.date).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'})));previous=event.date}
   const item=el('details','rp-event');item.dataset.kind=event.kind;const summary=el('summary');const icon=agendaIcon(event.kind);const info=el('div','rp-agenda-event-copy');info.append(el('strong','',event.title),el('small','',[event.status,event.location].filter(Boolean).join(' · ')));summary.append(icon,info,agendaIcon('chevron'));item.append(summary,el('p','rp-event-detail',[event.location,event.description].filter(Boolean).join(' · ')||'Tidak ada rincian tambahan.'));list.append(item);
  }
 }
 paint();const result=await Promise.allSettled([read('/api/v2/public/portal'),read('/api/public/bank/weighing-schedule')]);if(seq!==serial)return;loaded=true;if(result[0].status==='fulfilled')events=merge(result[0].value);if(result[1].status==='fulfilled')rule=result[1].value;paint();if(result.some(r=>r.status==='rejected'))root.append(el('p','rp-empty','Sebagian jadwal belum dapat dimuat. Tarik layar untuk memperbarui.'));
}

});

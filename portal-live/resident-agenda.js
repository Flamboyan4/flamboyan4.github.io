window.F4PortalRuntime.define("/portal-live/resident-agenda.js",function(__f4){

'use strict';
const doc=__f4.globals.document,win=__f4.window,root=doc.getElementById('f4-resident-content');
if(!root)return;
const API='https://api.flamboyan4.web.id';
const el=(tag,cls='',value)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
const btn=(label,fn,cls='rp-button')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const link=(label,href,cls='rp-button')=>{const a=el('a',cls,label);a.href=href;return a};
const read=async path=>{const r=await __f4.globals.fetch(API+path,{credentials:'include',cache:'no-store'});const data=await r.json();if(!r.ok||data.ok===false)throw Error(data.error||'Data tidak tersedia');return data};
const agendaPath='/api/v2/portal/resident-agenda';
const write=async payload=>{const r=await __f4.globals.fetch(API+agendaPath,{method:'POST',credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await r.json();if(!r.ok||data.ok===false)throw Error(data.error||'Agenda tidak dapat disimpan.');return data};
const money=value=>'Rp'+Number(value).toLocaleString('id-ID',{maximumFractionDigits:0});
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const dateLabel=s=>/^\d{4}-\d{2}-\d{2}/.test(String(s||''))?new Date(s.slice(0,10)+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'—';
let serial=0,identity=null,account='',busy=false,exportDialog=null;
const message=(value)=>{root.replaceChildren(el('p','rp-empty',value))};
function roleChanged(e){
 if(e.origin!==__f4.globals.location.origin||e.source!==window||e.data?.type!=='f4:demo-role')return;
 const valid=e.data.role==='warga'&&e.data.identity?.accountId;
 if(!valid){if(exportDialog?.open)exportDialog.close();serial++;account='';identity=null;busy=false;message('Masuk sebagai warga untuk membuka halaman ini.');root.append(btn('Masuk',()=>win.f4ShowLogin?.()));return}
 identity=e.data.identity;
 if(account===identity.accountId)return;
 account=identity.accountId;void load();
}
win.addEventListener('message',roleChanged);
__f4.cleanup(()=>{if(exportDialog?.open)exportDialog.close();serial++;identity=null;account='';});

const iso=d=>d.toISOString().slice(0,10);
const parse=s=>new Date(s+'T00:00:00Z');
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||''))&&!Number.isNaN(parse(s).getTime());
const addDays=(s,n)=>{const d=parse(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const agendaMinute=value=>{const m=String(value||'').trim().match(/^(\d{1,2})[:.](\d{2})(?!\d)/);return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:1440};
const category=x=>/bank\s*sampah|penimbangan/i.test(x)?'bank':/gorol|kerja\s*bakti|gotong/i.test(x)?'gorol':'general';
const agendaGlyphs={bank:'<path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L7.2 9.5M11 19h8.2a1.8 1.8 0 0 0 1.6-2.7l-1.3-2.1M14 16l-3 3 3 3M8.3 13.6 7.2 9.5 3.1 10.6M9.3 5.8l1.1-1.9a1.8 1.8 0 0 1 3.1 0l4 6.8M13.4 9.6l4.1 1.1 1.1-4.1"/>',gorol:'<path d="m14 3 7 7-3 3-7-7zM3 21l10-10m-7 5 3 3"/>',general:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 11h18m-13 4h3m-3 3h7"/>',private:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',public:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/>',plus:'<path d="M12 5v14M5 12h14"/>',edit:'<path d="m15 5 4 4M4 20l4-1L20 7a2 2 0 0 0-3-3L5 16z"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',share:'<path d="M14 3l8 8-8 8v-5C8 14 4.5 16 2 21c0-8 4-13 12-14V3Z"/>',chevron:'<path d="m9 6 6 6-6 6"/>'};
function agendaIcon(kind){const wrap=el('span','rp-agenda-icon');wrap.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+agendaGlyphs[kind]+'</svg>';return wrap}
function residentEvent(x,owned=false){return {id:x.id,date:String(x.starts_on||'').slice(0,10),title:x.title,description:x.description||'',location:x.location||'',time:x.event_time||'',foto:x.image_ref||'',visibility:x.visibility,kind:x.visibility==='pribadi'?'private':'public',status:x.visibility==='pribadi'?'Pribadi':'Publik · Agenda warga',owned};}
function agendaKnown(value){
 const t=String(value||'').trim();
 return /^(?:[-–—]+|(?:(?:lokasi|jam|waktu)\s*:?\s*)?(?:menyusul|belum diisi|belum ditentukan|tbd))$/i.test(t)?'':t;
}
function agendaHostLocation(host,description){
 const name=agendaKnown(host)||agendaKnown(String(description||'').match(/(?:^|[•·\r\n])\s*Tuan rumah\s*:\s*([^•·\r\n]+)/i)?.[1]);
 return name?'Kediaman '+name:'';
}
function agendaDescriptionTime(description){
 const raw=String(description||'');
 const matches=[...raw.matchAll(/\b(?:pukul|jam)\s*(\d{1,2})[:.](\d{2})(?![\d.])(?:\s*WIB)?/gi)];
 if(!matches.length)matches.push(...raw.matchAll(/\b(\d{1,2})[:.](\d{2})\s*WIB\b/gi));
 const times=[...new Set(matches.filter(m=>+m[1]<24&&+m[2]<60).map(m=>m[1].padStart(2,'0')+':'+m[2]))];
 return times.length===1?times[0]:'';
}
function merge(data){
 const all=(Array.isArray(data.agenda)?data.agenda:[]).filter(x=>isDate(String(x.starts_on||'').slice(0,10)));
 const raw=all.filter(x=>x.source!=='warga'&&!String(x.id||'').startsWith('resident-agenda:'));
 const residents=all.filter(x=>String(x.id||'').startsWith('resident-agenda:')&&x.visibility==='publik').map(x=>residentEvent(x));
 const arisan=(Array.isArray(data.arisan)?data.arisan:[]).filter(x=>isDate(x.period_on)&&!/batal/i.test(x.status||''));
 const matching=new Set(),events=[];
 for(const a of arisan){const month=a.period_on.slice(0,7),m=raw.find(x=>String(x.starts_on).startsWith(month)&&/\barisan\b/i.test(x.title+' '+x.description));if(m)matching.add(m);const first=parse(month+'-01'),weekday=first.getUTCDay();const date=a.period_on.endsWith('-01')?(m&&String(m.starts_on).slice(0,10)!==month+'-01'?String(m.starts_on).slice(0,10):month+'-'+String(1+(6-weekday+7)%7+7+(weekday>=4?7:0)).padStart(2,'0')):a.period_on;
 events.push({date,title:m?.title||'Arisan Warga',description:[a.host_name?'Tuan rumah: '+a.host_name:'',m?.description].filter(Boolean).join(' · '),host_name:String(a.host_name||'').trim(),location:agendaKnown(m?.location)||agendaHostLocation(a.host_name,m?.description),time:agendaKnown(m?.event_time)||agendaDescriptionTime(m?.description)||'19:00',foto:m?.image_ref||'',status:/sudah|selesai|terlaksana/i.test(a.status||'')?'Selesai':m?.status||'Direncanakan',kind:'general'});}
 for(const x of raw)if(!matching.has(x)){const kind=category(x.title||'');events.push({date:String(x.starts_on).slice(0,10),endDate:String(x.ends_on||'').slice(0,10),title:x.title||'Kegiatan warga',description:x.description||'',location:agendaKnown(x.location)||(kind==='bank'?'Bank Sampah A6/08':/\barisan\b/i.test(x.title||'')?agendaHostLocation(x.host_name,x.description):''),time:agendaKnown(x.event_time)||agendaDescriptionTime(x.description)||(kind==='bank'?'09:00':/\barisan\b/i.test(x.title||'')?'19:00':''),foto:x.image_ref||'',visibility:x.visibility,kind});}return [...events,...residents];
}
function agendaOnDate(e,date){return e.date<=date&&date<=(e.endDate>e.date?e.endDate:e.date)}
function bankScheduleVisible(e,rule){return e.kind!=='bank'||!(rule?.exceptions||[]).some(x=>x.action!=='add'&&x.originalDate===e.date&&!rule.occurrences?.includes(e.date))}
function bankDates(rule,month){
 if(Array.isArray(rule?.occurrences))return rule.occurrences.filter(date=>isDate(date)&&date.startsWith(month)).map(date=>({date,title:'Penimbangan Bank Sampah',description:'Jadwal penimbangan rutin',location:String(rule.location||rule.lokasi||'').trim()||'Bank Sampah A6/08',time:String(rule.event_time||rule.time||'').trim()||'09:00',status:'Direncanakan',kind:'bank'}));
 if(!rule||!isDate(rule.nextOccurrence))return [];
 const end=iso(new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7),0)));let date=rule.nextOccurrence,rows=[];
 for(let i=0;i<1000&&date<=end;i++){if(date.startsWith(month))rows.push({date,title:'Penimbangan Bank Sampah',description:'Jadwal penimbangan rutin',location:String(rule.location||rule.lokasi||'').trim()||'Bank Sampah A6/08',time:String(rule.event_time||rule.time||'').trim()||'09:00',status:'Direncanakan',kind:'bank'});
 if(rule.frequency==='monthly'){const d=parse(date),y=d.getUTCFullYear(),m=d.getUTCMonth()+1;date=iso(new Date(Date.UTC(y,m,Math.min(Number(rule.dayOfMonth)||1,new Date(Date.UTC(y,m+1,0)).getUTCDate()))))}else date=addDays(date,rule.frequency==='biweekly'?14:7)}
 return rows;
}
async function load(){
 const seq=++serial;root.replaceChildren();const head=el('div','rp-heading');head.classList.add('rp-module-heading');head.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2"/></svg>');head.append(el('h1','','Agenda'));const add=btn('',()=>openEditor(),'rp-agenda-add');add.append(agendaIcon('plus'),el('span','','Tambah agenda'));add.disabled=true;head.append(add);root.append(head);
 const layout=el('div','rp-agenda-layout'),calendar=el('section','rp-agenda-calendar'),nav=el('div','rp-agenda-nav'),title=el('h2'),grid=el('div','rp-calendar'),list=el('section','rp-agenda-list');let month=today().slice(0,7),selected='',events=[],ownEvents=[],rule=null,loaded=false,ownReady=false;
 const ownNotice=el('p','rp-agenda-notice');ownNotice.hidden=true;root.append(ownNotice);
 const stillCurrent=()=>seq===serial&&!!account&&root.isConnected;
 const move=n=>{const d=parse(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);month=iso(d).slice(0,7);selected='';paint()};
 const arrow=(dir,fn)=>{const b=btn('',fn,'rp-arrow');b.setAttribute('aria-label',dir<0?'Bulan sebelumnya':'Bulan berikutnya');b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="'+(dir<0?'m15 6-6 6 6 6':'m9 6 6 6-6 6')+'"/></svg>';return b};
 const controls=el('div','rp-agenda-controls');controls.append(arrow(-1,()=>move(-1)),arrow(1,()=>move(1)));nav.append(title,controls);const quick=el('div','rp-agenda-quick');quick.append(btn('Hari ini',()=>{month=today().slice(0,7);selected=today();paint()},'rp-agenda-today'));calendar.append(nav,quick,grid);const legend=el('div','rp-legend');for(const [kind,label] of [['general','Kegiatan / Arisan'],['gorol','Gorol'],['bank','Bank Sampah'],['public','Publik warga'],['private','Pribadi']]){const e=el('span');e.append(el('i','rp-dot '+kind),el('span','',label));legend.append(e)}calendar.append(legend);layout.append(calendar,list);root.append(layout);
 function paint(){
  const first=parse(month+'-01');title.textContent=first.toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'UTC'});grid.replaceChildren();
  const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const ownIds=new Set(ownEvents.map(e=>e.id));const rows=[...events.filter(e=>!ownIds.has(e.id)&&bankScheduleVisible(e,rule)),...ownEvents] .filter(e=>e.date<=month+'-'+String(days).padStart(2,'0')&&(e.endDate>e.date?e.endDate:e.date)>=month+'-01');for(const e of bankDates(rule,month))if(!rows.some(x=>x.date===e.date&&x.kind==='bank'))rows.push(e);
  for(const weekday of ['Min','Sen','Sel','Rab','Kam','Jum','Sab'])grid.append(el('span','rp-weekday',weekday));
  for(let i=0;i<first.getUTCDay();i++)grid.append(el('span','rp-blank'));
  for(let day=1;day<=days;day++){const date=month+'-'+String(day).padStart(2,'0');const b=btn(String(day),()=>{selected=selected===date?'':date;paint()},'rp-day');b.setAttribute('aria-pressed',String(selected===date));if(date===today()){b.classList.add('today');b.setAttribute('aria-current','date')}const dots=el('span','rp-dots');for(const kind of new Set(rows.filter(x=>agendaOnDate(x,date)).map(x=>x.kind)))dots.append(el('i','rp-dot '+kind));b.append(dots);grid.append(b)}
  list.replaceChildren();const h=el('div','rp-agenda-list-head');h.append(el('h2','',selected?dateLabel(selected):'Agenda bulan ini'));const actions=el('div','rp-agenda-controls');
  if(loaded){const shareCalendar=btn('',async()=>{try{const m=await import('/portal-live/agenda-calendar-export.js?v=20261210-calendar-approved-v16');if(!stillCurrent())return;
    const publicRows=events.filter(e=>e.kind!=='private'&&e.visibility!=='pribadi'&&bankScheduleVisible(e,rule));const all=[...publicRows,...ownEvents.filter(e=>e.visibility==='publik'&&!publicRows.some(x=>x.id===e.id))];
    exportDialog=m.openAgendaCalendar({events:all,anchor:selected||(month===today().slice(0,7)?today():month+'-01'),host:root,eventsForRange:range=>{const result=all.slice();for(const mon of new Set([range.first.slice(0,7),range.last.slice(0,7)]))for(const e of bankDates(rule,mon))if(!result.some(x=>x.date===e.date&&x.kind==='bank'))result.push(e);return result;}});}
    catch{(await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).notify('Kalender kegiatan belum dapat dibuat.');}},'f4-agenda-export-trigger');shareCalendar.append(agendaIcon('share'),el('span','','Bagikan kalender'));actions.append(shareCalendar);}
  if(selected){if(rows.some(e=>agendaOnDate(e,selected)&&e.kind!=='private')){const share=btn('',async()=>{try{const api=await import('/portal-live/public-share.js?v=20261202-premium-portal-v1');await api.share(api.agendaCode(selected),'Agenda Warga Flamboyan 4')}catch{(await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).notify('Tautan pendek agenda belum tersedia.')}},'rp-agenda-share');share.append(agendaIcon('share'));share.setAttribute('aria-label','Bagikan agenda');actions.append(share)}actions.append(btn('Semua',()=>{selected='';paint()},'rp-agenda-today'))}h.append(actions);list.append(h);
  if(!loaded&&!rows.length){list.append(el('p','rp-empty','Memuat jadwal…'));return}
  const show=rows.filter(e=>!selected||agendaOnDate(e,selected)).sort((a,b)=>a.date.localeCompare(b.date)||agendaMinute(a.time)-agendaMinute(b.time));
  if(!show.length){list.append(el('p','rp-agenda-empty','Tidak ada kegiatan tercatat.'));return}
  let previous='';
  for(const event of show){
   if(event.date!==previous){list.append(el('h3','rp-agenda-date-heading',dateLabel(event.date)));previous=event.date}
   const item=el('details','rp-event');item.dataset.kind=event.kind;const summary=el('summary');const icon=agendaIcon(event.kind);const info=el('div','rp-agenda-event-copy');info.append(el('strong','',event.title),el('small','',[event.endDate>event.date?'s.d. '+dateLabel(event.endDate):'',event.time,event.status,event.location].filter(Boolean).join(' · ')));summary.append(icon,info,agendaIcon('chevron'));const detail=el('div','rp-event-detail');detail.append(el('p','',[event.location,event.description].filter(Boolean).join(' · ')||'Tidak ada rincian tambahan.'));if(event.foto)import('/portal-live/agenda-calendar-export.js?v=20261210-calendar-approved-v16').then(m=>m.appendAgendaPhoto(detail,event.foto)).catch(()=>{});if(event.owned){const controls=el('div','rp-agenda-event-actions');const edit=btn('',()=>openEditor(event),'rp-agenda-action');edit.append(agendaIcon('edit'),el('span','','Edit'));const del=btn('',()=>openDelete(event),'rp-agenda-action rp-agenda-danger');del.append(agendaIcon('trash'),el('span','','Hapus'));controls.append(edit,del);detail.append(controls)}item.append(summary,detail);list.append(item);
  }
 }
 function modal(titleText){
  const dialog=el('dialog','rp-agenda-dialog');dialog.setAttribute('aria-label',titleText);const top=el('div','rp-agenda-modal-head');top.append(el('h2','',titleText));const close=btn('',()=>dialog.close(),'rp-agenda-close');close.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';close.setAttribute('aria-label','Tutup');top.append(close);dialog.append(top);root.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});return {dialog,close};
 }
 function updateOwned(row){
  const event=residentEvent(row,true);ownEvents=ownEvents.filter(x=>x.id!==event.id);ownEvents.push(event);events=events.filter(x=>x.id!==event.id);month=event.date.slice(0,7);selected=event.date;paint();
 }
 function openEditor(event=null){
  if(!ownReady||busy||!stillCurrent()||root.querySelector('dialog[open]'))return;
  const {dialog,close}=modal(event?'Edit agenda':'Tambah agenda'),form=el('form','rp-agenda-form'),error=el('p','rp-agenda-error');error.setAttribute('role','alert');error.hidden=true;
  function field(type,placeholder,value,max,required=false){const x=el('input','rp-agenda-field');x.type=type;x.placeholder=placeholder;x.setAttribute('aria-label',placeholder);x.value=value||'';if(max)x.maxLength=max;x.required=required;return x}
  const name=field('text','Nama agenda',event?.title,160,true),date=field('date','Tanggal',event?.date||selected||(month===today().slice(0,7)?today():month+'-01'),0,true),time=field('time','Waktu',event?.time,0);
  const pair=el('div','rp-agenda-fields');date.dataset.f4FieldLabel='Tanggal';time.dataset.f4FieldLabel='Waktu (opsional)';time.setAttribute('aria-label','Waktu (opsional)');
  for(const input of [date,time]){const wrap=el('div','rp-agenda-picker-field');wrap.append(input);pair.append(wrap)}
  const location=field('text','Lokasi (opsional)',event?.location,160),notes=el('textarea','rp-agenda-field');notes.placeholder='Catatan (opsional)';notes.setAttribute('aria-label','Catatan (opsional)');notes.rows=3;notes.maxLength=1500;notes.value=event?.description||'';
  const privacy=el('fieldset','rp-agenda-privacy');privacy.append(el('legend','','Visibilitas'));
  for(const [value,icon,label,detail] of [['pribadi','private','Pribadi','Hanya Anda yang dapat melihatnya.'],['publik','public','Publik','Tampil di kalender umum, termasuk pengunjung tanpa login.']]){
   const row=el('label','rp-agenda-choice'),radio=el('input');radio.type='radio';radio.name='visibility';radio.value=value;radio.checked=(event?.visibility||'pribadi')===value;
   const copy=el('span','rp-agenda-choice-copy');copy.append(el('strong','',label),el('small','',detail));row.append(radio,agendaIcon(icon),copy);privacy.append(row);
  }
  const submit=el('button','rp-agenda-submit','Simpan agenda');submit.type='submit';form.append(name,pair,location,notes,privacy,error,submit);dialog.append(form);win.f4ModernControls?.scan(form);dialog.showModal();win.f4ModernControls?.scan(form);
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(busy||!stillCurrent())return;const selectedPrivacy=form.querySelector('input[name=visibility]:checked')?.value||'pribadi';
   busy=true;submit.disabled=true;close.disabled=true;error.hidden=true;submit.textContent='Menyimpan…';
   try{const result=await write({action:event?'update':'create',id:event?.id,title:name.value,starts_on:date.value,event_time:time.value,location:location.value,description:notes.value,visibility:selectedPrivacy});if(!stillCurrent())return;updateOwned(result.data);dialog.close()}
   catch(e){if(stillCurrent()){error.textContent=e.message||'Agenda belum tersimpan.';error.hidden=false}}
   finally{if(stillCurrent()){busy=false;submit.disabled=false;close.disabled=false;submit.textContent='Simpan agenda'}}
  });
 }
 function openDelete(event){
  if(busy||!stillCurrent()||!event.owned||root.querySelector('dialog[open]'))return;
  const {dialog,close}=modal('Hapus agenda?');const copy=el('p','rp-agenda-delete-copy','Hapus “'+event.title+'”? Agenda ini tidak dapat dikembalikan.');const error=el('p','rp-agenda-error');error.setAttribute('role','alert');error.hidden=true;
  const actions=el('div','rp-agenda-event-actions');const cancel=btn('Batal',()=>dialog.close(),'rp-button'),confirm=btn('Hapus',async()=>{if(busy||!stillCurrent())return;busy=true;confirm.disabled=true;cancel.disabled=true;close.disabled=true;try{await write({action:'delete',id:event.id});if(!stillCurrent())return;ownEvents=ownEvents.filter(x=>x.id!==event.id);events=events.filter(x=>x.id!==event.id);paint();dialog.close()}catch(e){if(stillCurrent()){error.textContent=e.message;error.hidden=false}}finally{if(stillCurrent()){busy=false;confirm.disabled=false;cancel.disabled=false;close.disabled=false}}},'rp-agenda-submit rp-agenda-delete');actions.append(cancel,confirm);dialog.append(copy,error,actions);dialog.showModal();
 }
 paint();
 const progressive=(request,apply)=>request.then(data=>{if(stillCurrent()){apply(data);paint()}}); 
 const result=await Promise.allSettled([
  progressive(read('/api/v2/public/portal'),data=>{events=merge(data)}),
  progressive(read('/api/public/bank/weighing-schedule'),data=>{rule=data}),
  progressive(read(agendaPath),data=>{ownEvents=(data.data||[]).map(x=>residentEvent(x,true));ownReady=true;add.disabled=false})
 ]);
 if(!stillCurrent())return;
 loaded=true;
 if(result[2].status==='rejected'){ownNotice.hidden=false;ownNotice.textContent='Agenda pribadi belum tersedia. Muat ulang untuk mencoba kembali.'}
 paint();if(result.slice(0,2).some(r=>r.status==='rejected'))root.append(el('p','rp-empty','Sebagian jadwal belum dapat dimuat. Tarik layar untuk memperbarui.'));
}

});

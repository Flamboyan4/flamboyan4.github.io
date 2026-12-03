/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/native-controls.js",function(__f4){


/* Flamboyan 4 native-control replacement on mobile.
   Keeps the original select/date/month elements for all existing form submissions. */
(()=>{
'use strict';
if(__f4.window.f4ModernControls)return;
const fields=new __f4.globals.WeakMap();
const isResident=field=>/^(setWarga|v9Member|pm-payer|(?:inp|edit|loan|tal|denda)-warga)$/i.test(field.id)||/^(resident_id|member_id|warga_id|payer_id)$/.test(field.name||'')||field.hasAttribute('data-f4-resident-picker');
function residentMeta(field,opt){
 const raw=(opt.textContent||'').replace(/\s*\(member:[^)]+\)/ig,'').trim();
 const match=raw.match(/(?:[—•-]\s*|\s+)([A-Z]\d{1,2}\s*\/\s*\d{1,3})\b/i);
 const residents=__f4.globals.DATA?.warga;
 const resident=Array.isArray(residents)?residents.find(x=>String(x.idWarga)===String(opt.value)):null;
 const name=opt.dataset.residentName||opt.dataset.fullName||resident?.nama||(match?raw.slice(0,match.index).trim():raw);
 const house=opt.dataset.residentHouse||(resident?[resident.blok,resident.noRumah].filter(Boolean).join('/'):'')||(match?match[1].replace(/\s/g,'').toUpperCase():'');
 return {name,house};
}
let overlay=null,historyToken=0,closingPicker=false;
const monthNames=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const fmtDate=value=>{
 const m=(0,__f4.globals.String)(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 return m?(0,__f4.globals.Number)(m[3])+' '+monthNames[(0,__f4.globals.Number)(m[2])-1].slice(0,3)+' '+m[1]:'Pilih tanggal';
};
function close(fromBack=false){
 if(!overlay)return;
 if(!fromBack&&!overlay._dialogHost&&__f4.globals.history.state?.f4PickerEntry){
  if(closingPicker)return;
  closingPicker=true;overlay.hidden=true;
  __f4.globals.history.back();return;
 }
 closingPicker=false;
 const last=overlay._trigger,stopPosition=overlay._stopPosition,afterClose=overlay._afterClose;
 stopPosition?.();overlay._dialogCleanup?.();
 last?.setAttribute('aria-expanded','false');
 overlay.remove();overlay=null;
 __f4.globals.document.body.classList.remove('f4-custom-picker-open');
 __f4.window.F4MobileSheets?.refresh?.();
 last?.focus?.({preventScroll:true});
 afterClose?.();
}
__f4.window.addEventListener('popstate',e=>{if(overlay){e.stopImmediatePropagation();close(true)}},true);
// Shared anchored geometry: a dropdown never overlaps or detaches from its field.
function bookSelectGeometry(r,v,minimum,natural,resident,calendar=false){
 const edge=8,gap=3;
 const usableW=Math.max(1,v.width-edge*2);
 const width=Math.min(usableW,Math.max(r.width,minimum,calendar?0:resident?220:168));
 const origin=r.left+width<=v.left+v.width-edge?r.left:r.right-width;
 const x=Math.max(v.left+edge,Math.min(origin,v.left+v.width-edge-width));
 const desired=Math.min(Math.max(1,natural),calendar?350:resident?620:460);
 const below=Math.max(0,v.top+v.height-edge-r.bottom-gap);
 const above=Math.max(0,r.top-v.top-edge-gap);
 const up=below<desired&&above>below;
 const height=Math.min(desired,up?above:below);
 return {width,x,y:up?r.top-gap-height:r.bottom+gap,height,up,gap};
}
function bookPickerFont(trigger){return __f4.window.getComputedStyle(trigger).getPropertyValue('--f4-input-font').trim()||'14px'}
function bookSelectContentWidth(trigger,options,resident){
 const doc=__f4.globals.document;
 const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');
 const style=__f4.window.getComputedStyle(trigger),size=bookPickerFont(trigger);
 if(ctx)ctx.font='750 '+size+' '+(style.fontFamily||'system-ui, sans-serif');
 const measure=s=>ctx?ctx.measureText(String(s||'')).width:String(s||'').length*8;
 let max=0;
 for(const o of options){
  const w=o.meta?measure(o.meta.name)+Math.max(68,measure(o.meta.house))+10:measure(o.label||'—');
  max=Math.max(max,w);
 }
 // Outer list gutter, row padding, icon, inter-column gap and border.
 return Math.ceil(max+58);
}
function start(trigger,title,dropdown=false,options={}){
 // Every portal uses the same anchored dropdown.
 const reuse=!!overlay;
 if(overlay)close(reuse);
 const mask=__f4.globals.document.createElement('div');mask.className='f4-control-overlay';mask.setAttribute('role','presentation');
 if(dropdown)mask.classList.add('f4-bank-select-dropdown');
 if(options.kind==='calendar')mask.classList.add('f4-bank-calendar-dropdown');
 const panel=__f4.globals.document.createElement('section');panel.className='f4-control-panel';
 panel.setAttribute('role',options.kind==='calendar'?'dialog':dropdown?'region':'dialog');
 if(!dropdown)panel.setAttribute('aria-modal','true');
 if(dropdown)panel.classList.add('f4-bank-select-popover');
 if(options.kind==='select'){panel.classList.add('f4-book-select-popover');if(options.resident)panel.classList.add('f4-book-resident-popover');panel.style.setProperty('--f4-picker-font',bookPickerFont(trigger));}
 if(options.kind==='calendar')panel.classList.add('f4-bank-calendar-popover');
 panel.setAttribute('aria-label',title);
 const head=__f4.globals.document.createElement('header');head.className='f4-control-header';
 const h=__f4.globals.document.createElement('strong');h.textContent=title;
 const x=__f4.globals.document.createElement('button');x.type='button';x.className='f4-control-x';x.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
 x.setAttribute('aria-label','Tutup pilihan');x.onclick=()=>close();
 head.append(h,x);if(!dropdown)panel.append(head);mask.append(panel);
 mask.onclick=e=>{if(e.target===mask)close()};
 const dialogHost=trigger.closest('dialog[open]');mask._dialogHost=dialogHost;mask._trigger=trigger;mask._dropdown=dropdown;(dialogHost||__f4.globals.document.body).append(mask);overlay=mask;
 if(dialogHost){const cancel=e=>{if(overlay!==mask)return;e.preventDefault();e.stopImmediatePropagation();close(true)};const ended=()=>{if(overlay===mask)close(true)};dialogHost.addEventListener('cancel',cancel,true);dialogHost.addEventListener('close',ended,{once:true});mask._dialogCleanup=()=>{dialogHost.removeEventListener('cancel',cancel,true);dialogHost.removeEventListener('close',ended)};}
 if(dropdown){trigger.setAttribute('aria-expanded','true');panel.style.visibility='hidden';}
 if(dropdown){
  const position=()=>{
   if(!mask.isConnected)return;
   const r=trigger.getBoundingClientRect(),v=__f4.window.visualViewport;
   const left=v?.offsetLeft||0,top=v?.offsetTop||0;
   const vw=v?.width||__f4.globals.innerWidth,vh=v?.height||__f4.globals.innerHeight;
   const minimum=typeof options.minWidth==='function'?options.minWidth():options.minWidth||0;
   const doc=__f4.globals.document;
   const dr=doc.getElementById('f4-direct-dock')?.getBoundingClientRect();
   const hr=doc.getElementById('f4-direct-bar')?.getBoundingClientRect();
   const usableTop=hr&&hr.height>0&&hr.top<=top+8&&hr.bottom>top&&hr.bottom<r.top?hr.bottom:top;
   const usableBottom=dr&&dr.height>0&&dr.top>top&&dr.top<top+vh&&dr.bottom>=top+vh-16?dr.top:top+vh;
   const vp={left,top:usableTop,width:vw,height:Math.max(1,usableBottom-usableTop)};
   const isCalendar=options.kind==='calendar';
   const measure=bookSelectGeometry(r,vp,minimum,1,options.resident,isCalendar);
   panel.style.width=measure.width+'px';panel.style.maxHeight='none';
   const list=panel.querySelector('.f4-control-list');
   const natural=list?list.scrollHeight+Array.from(panel.children).filter(n=>n!==list).reduce((sum,n)=>sum+n.getBoundingClientRect().height,0)+2:panel.scrollHeight+2;
   const g=bookSelectGeometry(r,vp,minimum,natural,options.resident,isCalendar);
   if(!trigger.isConnected||!r.width||!r.height||r.bottom<=usableTop||r.top>=usableBottom||g.height<2){panel.style.visibility='hidden';return;}
   panel.style.left=g.x+'px';panel.style.maxHeight=g.height+'px';
   panel.dataset.placement=g.up?'above':'below';
   panel.style.top=(g.up?r.top-g.gap-panel.getBoundingClientRect().height:r.bottom+g.gap)+'px';
   panel.style.visibility='visible';
  };
  const onScroll=e=>{if(!mask.contains(e.target))position()};
  mask._reposition=position;
  mask._stopPosition=()=>{
   __f4.window.removeEventListener('resize',position);
   __f4.window.removeEventListener('scroll',onScroll,true);
   __f4.window.visualViewport?.removeEventListener('resize',position);
   __f4.window.visualViewport?.removeEventListener('scroll',position);
  };
  __f4.window.addEventListener('resize',position,{passive:true});
  __f4.window.addEventListener('scroll',onScroll,{passive:true,capture:true});
  __f4.window.visualViewport?.addEventListener('resize',position,{passive:true});
  __f4.window.visualViewport?.addEventListener('scroll',position,{passive:true});
 }
 __f4.globals.document.body.classList.add('f4-custom-picker-open');
 __f4.window.F4MobileSheets?.refresh?.();
 if(!dialogHost){const state={...__f4.globals.history.state,f4PickerEntry:++historyToken};
 __f4.globals.history[reuse?'replaceState':'pushState'](state,'',__f4.globals.location.href);}
 return panel;
}
function action(field,value){
 if(!field.isConnected)return;
 const apply=()=>{
  if(!field.isConnected)return;
  field.value=value;
  field.dispatchEvent(new __f4.globals.Event('input',{bubbles:true}));
  field.dispatchEvent(new __f4.globals.Event('change',{bubbles:true}));
 };
 // Remove transient picker history before a route-changing field navigates.
 if(field.dataset.f4RoutePicker==='1'&&overlay){
  overlay._afterClose=apply;close();return;
 }
 apply();close();
}
function selectPicker(field,trigger){
 const resident=isResident(field);
 const options=[...field.options].map(o=>({value:o.value,label:o.textContent,fullLabel:o.title,disabled:o.disabled||o.parentElement?.disabled,meta:resident&&o.value?residentMeta(field,o):null}));
 const dropdown=true;
 const bookSelect=__f4.globals.document.body.classList.contains('f4-direct-book')||/^\/pembukuan(?:\/|$)/.test(__f4.globals.location.pathname);
 const minWidth=Math.max(resident?220:0,Number(field.dataset.f4PickerMinWidth)||0,bookSelectContentWidth(trigger,options,resident));
 const panel=start(trigger,field.getAttribute('aria-label')||field.closest('label')?.querySelector('span')?.textContent||'Pilih pilihan',
  dropdown,{kind:'select',minWidth,resident,bookSelect});
 if(resident||(options.length>10&&(!bookSelect||field.dataset.noSearch!=='1'))){
  const searchRow=__f4.globals.document.createElement('div');searchRow.className='f4-bank-picker-search-row';
  const input=__f4.globals.document.createElement('input');input.type='search';input.className='f4-control-search';
  input.placeholder=resident?'Cari nama atau nomor rumah…':'Cari pilihan…';input.setAttribute('aria-label',resident?'Cari warga':'Cari pilihan');
  searchRow.append(input);panel.append(searchRow);
  input.oninput=()=>{paint(input.value);(0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.())};
 }
 const list=__f4.globals.document.createElement('div');list.className='f4-control-list';list.setAttribute('role','listbox');
 if(resident){const header=__f4.globals.document.createElement('div');header.className='f4-control-resident-head';header.innerHTML='<span>Nama warga</span><span>Rumah</span>';panel.append(header)}
 panel.append(list);
 function paint(q=''){
  list.replaceChildren();
  const matching=options.filter(o=>!q||[o.label,o.meta?.name,o.meta?.house].filter(Boolean).join(' ').toLocaleLowerCase('id-ID').includes(q.trim().toLocaleLowerCase('id-ID')));
  for(const o of matching){
   const b=__f4.globals.document.createElement('button');b.type='button';b.className='f4-control-choice';
   b.setAttribute('role','option');b.setAttribute('aria-selected',(0,__f4.globals.String)(o.value===field.value));
   b.disabled=o.disabled;if(o.fullLabel){b.title=o.fullLabel;b.setAttribute('aria-label',o.fullLabel)}
   const label=__f4.globals.document.createElement('span');label.textContent=o.label||'—';label.title=o.meta?[o.meta.name,o.meta.house].filter(Boolean).join(' · '):o.label||'—';
   const mark=__f4.globals.document.createElement('span');mark.className='f4-control-check';
   mark.innerHTML=o.value===field.value?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>':'';
   if(o.meta){label.className='f4-control-resident-row';label.textContent='';const name=__f4.globals.document.createElement('span');name.textContent=o.meta.name;const house=__f4.globals.document.createElement('span');house.textContent=o.meta.house||'—';label.append(name,house)}
   b.append(label,mark);b.onclick=()=>action(field,o.value);list.append(b);
  }
  if(!matching.length){const p=__f4.globals.document.createElement('p');p.className='f4-control-empty';p.textContent='Tidak ada pilihan cocok';list.append(p)}
 }
 paint();
 if(dropdown)overlay?._reposition?.();
 const current=list.querySelector('[aria-selected=true]');
 // Never scroll the document to a fixed dropdown or force the Android
 // keyboard when the user merely opens a choice list.
 if(current)list.scrollTop=__f4.globals.Math.max(0,current.offsetTop-list.offsetTop-8);

}
const isMonthField=field=>String(field.getAttribute('type')||field.type||'').toLowerCase()==='month';
const isTimeField=field=>field.matches('input[type=time]');
function formatValue(field){
 if(isTimeField(field))return field.value?field.value.slice(0,5):'Waktu (opsional)';
 if(isMonthField(field)){
  const m=(0,__f4.globals.String)(field.value||'').match(/^(\d{4})-(\d{2})$/);
  return m?(field.dataset.f4CompactMonth==='1'?monthNames[Number(m[2])-1].slice(0,3):monthNames[Number(m[2])-1])+' '+m[1]:'Pilih bulan';
 }
 return fmtDate(field.value);
}
function calendar(field,trigger,settings={}){
 let kind=settings.kind|| (isMonthField(field)?'month':'date');
 const choose=v=>{if(settings.onChoose){settings.onChoose(v,kind);close()}else action(field,v)};
 let y,m;
 const match=(0,__f4.globals.String)(field.value||'').match(/^(\d{4})(?:-(\d{2}))?/);
 if(match){y=Number(match[1]);m=match[2]?Number(match[2])-1:0}
 else{const now=new __f4.globals.Date();y=now.getFullYear();m=now.getMonth()}
 const anchored=true;
 let mode=kind==='year'?'year':kind==='month'?'month':'day';
 const panel=start(trigger,kind==='month'?'Pilih bulan':kind==='year'?'Pilih tahun':'Pilih tanggal',anchored,
  {kind:'calendar',minWidth:()=>settings.range?254:mode==='day'?254:mode==='month'?248:224});
 const levelButtons=__f4.globals.document.createElement('div');levelButtons.className='f4-control-levels';
 if(settings.range)panel.append(levelButtons);
 const nav=__f4.globals.document.createElement('div');nav.className='f4-control-calendar-nav';
 const prev=__f4.globals.document.createElement('button');prev.type='button';prev.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';prev.setAttribute('aria-label','Bulan atau tahun sebelumnya');
 const heading=__f4.globals.document.createElement('button');heading.type='button';heading.className='f4-control-calendar-title';heading.setAttribute('aria-label','Pilih bulan atau tahun');
 const next=__f4.globals.document.createElement('button');next.type='button';next.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';next.setAttribute('aria-label','Bulan atau tahun berikutnya');
 nav.append(prev,heading,next);panel.append(nav);
 const grid=__f4.globals.document.createElement('div');grid.className='f4-control-calendar';
 panel.append(grid);
 // Each valid choice commits immediately. Only filter pickers need reset.
 if(settings.allowClear){
  const clear=__f4.globals.document.createElement('button');clear.type='button';clear.className='f4-control-calendar-clear';clear.textContent='Semua tanggal';clear.onclick=()=>choose('');panel.append(clear);
 }
 function valid(v){
  if(kind==='year'){if(!/^\d{4}$/.test(v))return false}
  else if(kind==='month'){
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v))return false;
  }else{
   const mt=v.match(/^(\d{4})-(\d\d)-(\d\d)$/);
   if(!mt)return false;
   const d=new __f4.globals.Date((0,__f4.globals.Number)(mt[1]),(0,__f4.globals.Number)(mt[2])-1,(0,__f4.globals.Number)(mt[3]));
   if(d.getFullYear()!==(0,__f4.globals.Number)(mt[1])||d.getMonth()+1!==(0,__f4.globals.Number)(mt[2])||d.getDate()!==(0,__f4.globals.Number)(mt[3]))return false;
  }
  if(field.min&&v<field.min)return false;
  if(field.max&&v>field.max)return false;
  return true;
 }
 function render(){
  if(settings.range){for(const btn of levelButtons.children)btn.setAttribute('aria-pressed',String(btn.dataset.kind===kind))}
  panel.dataset.calendarMode=mode;
  grid.replaceChildren();
  heading.textContent=kind==='month'?(0,__f4.globals.String)(y):monthNames[m]+' '+y;
  grid.classList.toggle('f4-month-choice',mode!=='day');
  if(mode==='year'){
   const startYear=Math.floor(y/12)*12;heading.textContent=startYear+' – '+(startYear+11);grid.classList.add('f4-month-choice');
   for(let yr=startYear;yr<startYear+12;yr++){const b=__f4.globals.document.createElement('button');b.type='button';b.className='f4-control-day';b.textContent=String(yr);b.disabled=kind==='year'&&!valid(String(yr));if(yr===y)b.classList.add('selected');b.onclick=()=>{if(kind==='year'){if(valid(String(yr)))choose(String(yr));return}y=yr;mode='month';render()};grid.append(b)}
   (0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());return;
  }
  if(mode==='month'){
   heading.textContent=String(y);grid.classList.add('f4-month-choice');
   monthNames.forEach((name,index)=>{
    const v=y+'-'+(0,__f4.globals.String)(index+1).padStart(2,'0');
    const b=__f4.globals.document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-label',name+' '+y);
    b.className='f4-control-day';b.disabled=kind==='month'&&!valid(v);
    if(field.value===v)b.classList.add('selected');
    b.onclick=()=>{if(kind==='month'){choose(v)}else{m=index;mode='day';render()}};grid.append(b);
   });
   if(anchored)(0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());
   return;
  }
  const weekdays=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  weekdays.forEach(d=>{const span=__f4.globals.document.createElement('span');span.className='f4-control-weekday';span.textContent=d;grid.append(span)});
  const lead=new __f4.globals.Date(y,m,1).getDay();
  for(let i=0;i<lead;i++)grid.append(__f4.globals.document.createElement('span'));
  const total=new __f4.globals.Date(y,m+1,0).getDate();
  for(let day=1;day<=total;day++){
   const v=y+'-'+(0,__f4.globals.String)(m+1).padStart(2,'0')+'-'+(0,__f4.globals.String)(day).padStart(2,'0');
   const b=__f4.globals.document.createElement('button');b.type='button';b.className='f4-control-day';b.textContent=(0,__f4.globals.String)(day);
   b.disabled=!valid(v);if(field.value===v)b.classList.add('selected');
   b.onclick=()=>choose(v);grid.append(b);
  }
  if(anchored)(0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());
 }
 heading.onclick=()=>{mode=mode==='day'?'month':mode==='month'?'year':kind==='year'?'year':kind==='month'?'month':'day';render()};
 if(settings.range){for(const [level,label] of [['date','Tanggal'],['month','Bulan'],['year','Tahun']]){const btn=__f4.globals.document.createElement('button');btn.type='button';btn.dataset.kind=level;btn.textContent=label;btn.onclick=()=>{kind=level;mode=level==='date'?'day':level;render()};levelButtons.append(btn)}}
 prev.onclick=()=>{if(mode==='year')y-=12;else if(mode==='month')y--;else{m--;if(m<0){m=11;y--}}render()};
 next.onclick=()=>{if(mode==='year')y+=12;else if(mode==='month')y++;else{m++;if(m>11){m=0;y++}}render()};
 render();
}
function timePicker(field,trigger){
 const doc=__f4.globals.document;
 const panel=start(trigger,'Pilih waktu',true,{kind:'calendar',minWidth:254});
 panel.classList.add('f4-control-time-panel');
 const header=doc.createElement('div');header.className='f4-control-time-head';
 const title=doc.createElement('strong');const back=doc.createElement('button');back.type='button';back.className='f4-control-time-back';back.textContent='Jam';
 header.append(title,back);panel.append(header);
 const grid=doc.createElement('div');grid.className='f4-control-time-grid';panel.append(grid);
 const clear=doc.createElement('button');clear.type='button';clear.className='f4-control-calendar-clear';clear.textContent='Tanpa waktu';clear.onclick=()=>action(field,'');if(!field.required)panel.append(clear);
 const pad=n=>String(n).padStart(2,'0');
 const previous=field.value.split(':');let hour=previous[0]||'',minute=previous[1]||'';
 function render(stage){
  const hours=stage==='hour';title.textContent=hours?'Pilih jam':hour+' : pilih menit';back.hidden=hours;back.onclick=()=>render('hour');
  grid.replaceChildren();grid.dataset.stage=stage;
  for(let n=0;n<(hours?24:60);n++){const v=pad(n),b=doc.createElement('button');b.type='button';b.className='f4-control-day';b.textContent=v;b.setAttribute('aria-label',(hours?'Jam ':'Menit ')+v);if(v===(hours?hour:minute))b.classList.add('selected');b.onclick=()=>{if(hours){hour=v;render('minute')}else action(field,hour+':'+v)};grid.append(b)}
  grid.scrollTop=0;(0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());
 }
 render('hour');
}
function enhance(field){
 if(fields.has(field)){fields.get(field)();return}
 if(field.closest('.f4-warga-picker,.f4-control-overlay,.v18-custom-select,[data-f4-picker-skip],.mdc-wrap,.custom-select-wrap')||field.dataset.noCustom==='1')return;
 if(field.matches('select')){if(field.multiple||field.size>1)return}
 else if(!field.matches('input[type=date],input[type=month],input[type=time]'))return;
 field.dataset.f4ModernPicker='1';
 const button=__f4.globals.document.createElement('button');button.type='button';button.className='f4-control-trigger';if(field.closest('form,.f4g-field,.f4-pm-field,.f4-admin-fields,.sa-weighing-field,.tc-field,.kas-batch-card'))button.dataset.f4FormControl='1';if(!isMonthField(field)&&field.matches('input[type=date]'))button.dataset.f4DateTrigger='1';if(isTimeField(field))button.dataset.f4TimeTrigger='1';
 const label=__f4.globals.document.createElement('span');label.className='f4-control-value';
 const icon=__f4.globals.document.createElement('span');icon.className='f4-control-icon';icon.innerHTML=isTimeField(field)?'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>':field.matches('select')?'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>':'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';
 button.append(label,icon);button.setAttribute('aria-haspopup',field.matches('select')?'listbox':'dialog');button.setAttribute('aria-expanded','false');if(field.matches('select'))button.dataset.f4SelectTrigger='1';button.setAttribute('aria-label',field.getAttribute('aria-label')||field.labels?.[0]?.textContent?.trim()||'Pilih');
 function sync(){
  if(!field.isConnected||!button.isConnected)return;
  const hidden=field.hidden||field.classList.contains('hidden')||field.style.display==='none';if(button.disabled!==field.disabled)button.disabled=field.disabled;if(button.hidden!==hidden)button.hidden=hidden;
  const option=field.selectedOptions?.[0];
  const meta=option?.value&&isResident(field)?residentMeta(field,option):null;
  const empty=field.value==='';
  const caption=field.dataset.f4FieldLabel||'';
  const value=empty&&caption?caption:meta?[meta.name,meta.house].filter(Boolean).join(' · '):field.matches('select')?(option?.textContent||'Pilih'):formatValue(field);
  if(label.textContent!==value)label.textContent=value;
  button.toggleAttribute('data-f4-placeholder',empty);
  if(caption)button.setAttribute('aria-label',empty?caption:caption+': '+value);
  const fullValue=option?.title||value;if(button.title!==fullValue)button.title=fullValue;
 }
 button.onclick=()=>{sync();if(field.disabled)return;field.matches('select')?selectPicker(field,button):isTimeField(field)?timePicker(field,button):calendar(field,button)};
 button.addEventListener('focus',sync);
 field.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();button.click()},true);
 field.addEventListener('change',sync);field.addEventListener('input',sync);
 const m=new __f4.globals.MutationObserver(sync);m.observe(field,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','class','hidden','style','value','data-f4-field-label']});
 if(__f4.globals.document.body.classList.contains('f4-direct-book')&&field.matches('select.field')){
  const wrap=__f4.globals.document.createElement('div');wrap.className='custom-select-wrap';field.before(wrap);wrap.append(field,button);
 }else{field.insertAdjacentElement('afterend',button)}
 field.classList.add('f4-modern-native-hidden');field.tabIndex=-1;fields.set(field,sync);sync();
}
function scan(root=__f4.globals.document){root.querySelectorAll('select,input[type=date],input[type=month],input[type=time]').forEach(enhance)}
let pending=false;function schedule(){
 if(pending)return;pending=true;(0,__f4.globals.requestAnimationFrame)(()=>{pending=false;scan()});
}
if(__f4.globals.document.readyState==='loading')__f4.globals.document.addEventListener('DOMContentLoaded',()=>scan(),{once:true});else scan();
__f4.globals.document.addEventListener('reset',schedule,true);
new __f4.globals.MutationObserver(ms=>{
 if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('select,input,form')||n.querySelector?.('select,input[type=date],input[type=month],input[type=time]')))))schedule();
}).observe(__f4.globals.document.documentElement,{childList:true,subtree:true});
__f4.window.f4ModernControls={scan,close,openDate:calendar,refresh:field=>{if(field)enhance(field)}};
__f4.cleanup(()=>{if(overlay){overlay._stopPosition?.();overlay._trigger?.setAttribute('aria-expanded','false');overlay.remove();overlay=null;__f4.globals.document.body.classList.remove('f4-custom-picker-open')}});
__f4.globals.document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay){e.preventDefault();close()}});
})();

});

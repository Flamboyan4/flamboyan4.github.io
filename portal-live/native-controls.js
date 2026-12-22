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
  closingPicker=true;overlay.inert=true;
  __f4.globals.history.back();return;
 }
 closingPicker=false;
 const last=overlay._trigger,stopPosition=overlay._stopPosition,afterClose=overlay._afterClose;
 stopPosition?.();overlay._dialogCleanup?.();
 last?.setAttribute('aria-expanded','false');
 last?.removeAttribute('aria-controls');
 const leaving=overlay;overlay=null;leaving.inert=true;leaving.style.pointerEvents='none';
 const exit=leaving._dropdown&&__f4.window.F4SharedMotion?.surface?.(leaving.querySelector('.f4-control-panel'),true);
 if(exit)exit.finished.then(()=>leaving.remove(),()=>leaving.remove());else leaving.remove();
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
 const height=Math.min(desired,below);
 return {width,x,y:r.bottom+gap,height,gap};
}
// Scroll the owning page/sheet before reducing the list's normal height.
function dropdownViewport(){
 const doc=__f4.globals.document,v=__f4.window.visualViewport;
 const top=v?.offsetTop||0,left=v?.offsetLeft||0,width=v?.width||__f4.globals.innerWidth,height=v?.height||__f4.globals.innerHeight;
 const hr=doc.getElementById('f4-direct-bar')?.getBoundingClientRect(),dr=doc.getElementById('f4-direct-dock')?.getBoundingClientRect();
 const usableTop=hr&&hr.height>0&&hr.top<=top+8&&hr.bottom>top?hr.bottom:top;
 const usableBottom=dr&&dr.height>0&&dr.top>top&&dr.top<top+height&&dr.bottom>=top+height-16?dr.top:top+height;
 return {left,top:usableTop,width,height:Math.max(1,usableBottom-usableTop)};
}
function reserveDropdownRoom(trigger,natural,cap=460){
 const doc=__f4.globals.document,v=dropdownViewport(),bottom=v.top+v.height;
 const r=trigger.getBoundingClientRect();
 const desired=Math.min(natural,cap,Math.max(1,v.height-r.height-24));
 const needed=()=>Math.max(0,Math.ceil(trigger.getBoundingClientRect().bottom+desired+12-bottom));
 if(!needed())return ()=>{};
 const dialog=trigger.closest('dialog[open]');
 const root=doc.scrollingElement||doc.documentElement;
 const hosts=[];
 for(let el=trigger.parentElement;el&&el!==doc.body&&el!==doc.documentElement;el=el.parentElement){
  const style=__f4.window.getComputedStyle(el);
  if(/auto|scroll|overlay/.test(style.overflowY)&&el.clientHeight>0)hosts.push(el);
  if(el===dialog)break;
 }
 if(!dialog&&!hosts.includes(root))hosts.push(root);
 const restores=[];
 for(const host of hosts){
  const move=needed();if(!move)break;
  const available=Math.max(0,host.scrollHeight-host.clientHeight-host.scrollTop);
  if(available<move){
   const target=host===root?doc.body:host;
   const saved=target.style.paddingBottom;
   const padding=parseFloat(__f4.window.getComputedStyle(target).paddingBottom)||0;
   target.style.paddingBottom=(padding+move-available+12)+'px';
   restores.push(()=>{target.style.paddingBottom=saved;});
  }
  host.scrollTop+=move;
 }
 if(dialog&&needed()){
  const box=dialog.getBoundingClientRect(),move=Math.min(Math.max(0,box.top-v.top-8),needed());
  if(move>0){
   const saved=['top','bottom','marginTop','marginBottom'].map(k=>[k,dialog.style[k]]);
   restores.push(()=>{for(const [k,value] of saved)dialog.style[k]=value;});
   dialog.style.top=(box.top-move)+'px';dialog.style.bottom='auto';dialog.style.marginTop='0';dialog.style.marginBottom='0';
  }
 }
 return ()=>{for(const restore of restores.reverse())restore();};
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
  let triedScroll=false,restoreRoom=()=>{};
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
   const preferred=Math.min(natural,isCalendar?350:options.resident?620:460,Math.max(1,vp.height-r.height-24));
   if(!triedScroll&&g.height<preferred&&trigger.isConnected){
    triedScroll=true;restoreRoom=reserveDropdownRoom(trigger,natural,isCalendar?350:options.resident?620:460);
    position();return;
   }
   if(!trigger.isConnected||!r.width||!r.height||r.bottom<=usableTop||r.top>=usableBottom||g.height<2){panel.style.visibility='hidden';return;}
   panel.style.left=g.x+'px';panel.style.maxHeight=g.height+'px';
   panel.dataset.placement='below';
   panel.style.top=g.y+'px';
   if(panel.style.visibility!=='visible'){
    panel.style.visibility='visible';
    __f4.window.F4SharedMotion?.surface?.(panel);
   }
  };
  const onScroll=e=>{if(!(e.target instanceof Node)||!mask.contains(e.target))position()};
  const onResize=()=>{restoreRoom();restoreRoom=()=>{};triedScroll=false;position();};
  mask._reposition=position;
  mask._stopPosition=()=>{
   restoreRoom();
   __f4.window.removeEventListener('resize',onResize);
   __f4.window.removeEventListener('scroll',onScroll,true);
   __f4.window.visualViewport?.removeEventListener('resize',onResize);
   __f4.window.visualViewport?.removeEventListener('scroll',position);
  };
  __f4.window.addEventListener('resize',onResize,{passive:true});
  __f4.window.addEventListener('scroll',onScroll,{passive:true,capture:true});
  __f4.window.visualViewport?.addEventListener('resize',onResize,{passive:true});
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
 const options=[...field.options].filter(o=>field.dataset.f4HidePlaceholder!=='1'||o.value!=='').map(o=>({value:o.value,label:o.textContent,fullLabel:o.title,disabled:o.disabled||o.parentElement?.disabled,meta:resident&&o.value?residentMeta(field,o):null}));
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
 list.setAttribute('aria-label',panel.getAttribute('aria-label'));
 list.id='f4-control-options';trigger.setAttribute('aria-controls',list.id);
 panel.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
  if(event.key==='Tab'){
   const search=panel.querySelector('.f4-control-search');
   const dest=event.shiftKey&&event.target!==search?search:
    !event.shiftKey&&event.target===search?list.querySelector('[role=option]:not(:disabled)'):null;
   if(dest){event.preventDefault();dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest'});return}
   close();return;
  }
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  if(event.target.matches('input')&&['Home','End'].includes(event.key))return;
  const options=Array.from(list.querySelectorAll('[role=option]:not(:disabled)'));
  if(!options.length)return;
  event.preventDefault();event.stopPropagation();
  const i=options.indexOf(__f4.globals.document.activeElement);
  const next=event.key==='Home'?0:event.key==='End'?options.length-1:event.key==='ArrowDown'?Math.min(i+1,options.length-1):i<0?options.length-1:Math.max(0,i-1);
  options[next].focus({preventScroll:true});
  options[next].scrollIntoView({block:'nearest'});
 });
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
 // Keep the chosen option visible without forcing the Android keyboard.
 if(current)list.scrollTop=__f4.globals.Math.max(0,current.offsetTop-list.offsetTop-8);
 const active=current&&!current.disabled?current:list.querySelector('[role=option]:not(:disabled)');
 active?.focus({preventScroll:true});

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
 const period=!!settings.pickRange;
 let first='';
 const choose=v=>{
  if(period){
   if(!first&&v){first=v;render();return;}
   const a=first&&v&&v<first?v:first||v,b=first&&v&&v<first?first:v;
   settings.onPeriod?.(a,b,kind);close();return;
  }
  if(settings.onChoose){settings.onChoose(v,kind);close()}else action(field,v);
 };
 let y,m;
 const match=(0,__f4.globals.String)(field.value||'').match(/^(\d{4})(?:-(\d{2}))?/);
 if(match){y=Number(match[1]);m=match[2]?Number(match[2])-1:0}
 else{const now=new __f4.globals.Date();y=now.getFullYear();m=now.getMonth()}
 const anchored=true;
 let mode=kind==='year'?'year':kind==='month'?'month':'day';
 const panel=start(trigger,kind==='month'?'Pilih bulan':kind==='year'?'Pilih tahun':'Pilih tanggal',anchored,
  {kind:'calendar',minWidth:()=>period?280:settings.range?254:mode==='day'?254:mode==='month'?248:224});
 const step=__f4.globals.document.createElement('div');step.className='f4-control-period-step';step.setAttribute('aria-live','polite');
 const nav=__f4.globals.document.createElement('div');nav.className='f4-control-calendar-nav';
 const prev=__f4.globals.document.createElement('button');prev.type='button';prev.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';prev.setAttribute('aria-label','Bulan atau tahun sebelumnya');
 const heading=__f4.globals.document.createElement('button');heading.type='button';heading.className='f4-control-calendar-title';heading.setAttribute('aria-label','Pilih bulan atau tahun');
 const next=__f4.globals.document.createElement('button');next.type='button';next.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';next.setAttribute('aria-label','Bulan atau tahun berikutnya');
 // For universal report pickers the calendar header itself changes granularity.
 const dayHeading=__f4.globals.document.createElement('button');dayHeading.type='button';dayHeading.className='f4-control-calendar-month-title';dayHeading.setAttribute('aria-label','Pilih tanggal pada bulan ini');dayHeading.hidden=true;
 if(period){heading.innerHTML='';panel.classList.add('f4-range-calendar');}
 nav.append(prev,dayHeading,heading,next);panel.append(nav);
 const grid=__f4.globals.document.createElement('div');grid.className='f4-control-calendar';
 panel.append(grid);if(period)panel.append(step);
 // A range commits only after both endpoints; a second tap on the same cell selects one period.
 if(settings.allowClear){
  const clear=__f4.globals.document.createElement('button');clear.type='button';clear.className='f4-control-calendar-clear';clear.textContent=period?'Semua periode':'Semua tanggal';clear.onclick=()=>{first='';choose('')};panel.append(clear);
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
  if(period&&first&&settings.maxEnd&&(v<first||v>settings.maxEnd(first)))return false;
  if(period&&settings.allowed&&kind==='month'&&!settings.allowed.includes(v))return false;
  return true;
 }
 function mark(b,v){
  if(!period){if(field.value===v)b.classList.add('selected');return}
  const from=first||(settings.from?.length===v.length?settings.from:'')||'',to=first||(settings.to?.length===v.length?settings.to:'')||from;
  if(v===from||v===to){b.classList.add('selected');b.setAttribute('aria-pressed','true')}
  else if(from&&to&&v>from&&v<to){b.classList.add('in-range');b.setAttribute('aria-pressed','true')}
  else b.setAttribute('aria-pressed','false');
 }
 function render(){
  if(period){
   const unit=kind==='year'?'tahun':kind==='date'?'tanggal':'bulan';
   step.textContent=first?periodLabel(first)+' — Pilih '+unit+' akhir':'Pilih '+unit+' awal';
   // Month-only ranges have exactly the approved year heading. Universal date/month reports can drill down by the month name.
   dayHeading.hidden=!(settings.levels&&mode==='month');dayHeading.textContent=monthNames[m].slice(0,3);
  }else dayHeading.hidden=true;
  panel.dataset.calendarMode=mode;
  grid.replaceChildren();
  heading.textContent=kind==='month'?(0,__f4.globals.String)(y):monthNames[m]+' '+y;
  grid.classList.toggle('f4-month-choice',mode!=='day');
  if(mode==='year'){
   const startYear=Math.floor(y/12)*12;heading.textContent=startYear+' – '+(startYear+11);grid.classList.add('f4-month-choice');
   for(let yr=startYear;yr<startYear+12;yr++){const b=__f4.globals.document.createElement('button');b.type='button';b.className='f4-control-day';b.textContent=String(yr);b.disabled=kind==='year'&&!valid(String(yr));if(kind==='year')mark(b,String(yr));else if(yr===y)b.classList.add('selected');b.setAttribute('aria-label',String(yr));b.onclick=()=>{if(kind==='year'){if(valid(String(yr))){y=yr;choose(String(yr))}return}y=yr;mode='month';render()};grid.append(b)}
   (0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());return;
  }
  if(mode==='month'){
   heading.textContent=String(y);grid.classList.add('f4-month-choice');
   monthNames.forEach((name,index)=>{
    const v=y+'-'+(0,__f4.globals.String)(index+1).padStart(2,'0');
    const b=__f4.globals.document.createElement('button');b.type='button';b.textContent=period?name.slice(0,3):name;b.setAttribute('aria-label',name+' '+y);
    b.className='f4-control-day';b.disabled=kind==='month'&&!valid(v);
    if(kind==='month')mark(b,v);else if(index===m)b.classList.add('selected');
    b.onclick=()=>{m=index;if(kind==='month'){choose(v)}else{mode='day';render()}};grid.append(b);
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
   b.disabled=!valid(v);mark(b,v);
   b.onclick=()=>choose(v);grid.append(b);
  }
  if(anchored)(0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());
 }
 heading.onclick=()=>{
  if(period&&settings.levels){
   // Date -> month -> year. The current year-grid header returns to months.
   if(mode==='day'){kind='month';mode='month'}
   else if(mode==='month'){kind='year';mode='year'}
   else{kind='month';mode='month'}
   first='';
  }else mode=mode==='day'?'month':mode==='month'?'year':kind==='year'?'year':kind==='month'?'month':'day';
  render();
 };
 dayHeading.onclick=()=>{kind='date';mode='day';first='';render()};
 prev.onclick=()=>{if(mode==='year')y-=12;else if(mode==='month')y--;else{m--;if(m<0){m=11;y--}}render()};
 next.onclick=()=>{if(mode==='year')y+=12;else if(mode==='month')y++;else{m++;if(m>11){m=0;y++}}render()};
 render();
}
function periodLabel(a,b=a){
 if(!a&&!b)return 'Semua periode';
 const one=v=>{if(!v)return '';const p=v.split('-');return p.length===1?v:p.length===2?monthNames[Number(p[1])-1].slice(0,3)+' '+p[0]:fmtDate(v)};
 if(a===b||!b)return one(a);
 if(!a)return 's.d. '+one(b);
 if(a.length===7&&b.length===7&&a.slice(0,4)===b.slice(0,4))return monthNames[Number(a.slice(5))-1].slice(0,3)+' s.d. '+one(b);
 if(a.length===10&&b.length===10&&a.slice(0,4)===b.slice(0,4)){
  if(a.slice(0,7)===b.slice(0,7))return Number(a.slice(8))+' s.d. '+one(b);
  return one(a).slice(0,-5)+' s.d. '+one(b);
 }
 return one(a)+' s.d. '+one(b);
}
function openPeriod(trigger,settings){
 const kind=settings.kind||'month',first=settings.from||settings.to||settings.allowed?.[0]||'';
 calendar({value:first,type:kind,min:settings.min||'',max:settings.max||''},trigger,{...settings,kind,pickRange:true,range:!!settings.levels});
}
function openDropdown(trigger,title,build,minWidth=240){
 const panel=start(trigger,title,true,{minWidth});
 build(panel,()=>close(),()=>overlay?._reposition?.());
 (0,__f4.globals.requestAnimationFrame)(()=>overlay?._reposition?.());
 return panel;
}
// One trigger; only the current level is visible. Each group owns its existing filter values.
function openFilters(trigger,groups,settings={}){
 const doc=__f4.globals.document;
 const make=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const icon=direction=>{const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','17');svg.setAttribute('height','17');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');svg.innerHTML=direction==='back'?'<path d="m14 6-6 6 6 6"/>':direction==='check'?'<path d="m5 12 4 4L19 6"/>':'<path d="m9 6 6 6-6 6"/>';return svg};
 const makeButton=(label,fn,cls='f4-control-choice')=>{const b=make('button',cls);b.type='button';b.append(make('span','',label));b.onclick=fn;return b};
 return openDropdown(trigger,settings.title||'Filter',(panel,close,reposition)=>{
  panel.classList.add('f4-filter-popover');
  const body=make('div','f4-filter-body'),foot=make('div','f4-filter-footer');
  panel.append(body,foot);
  const finish=()=>{foot.replaceChildren();if(settings.reset)foot.append(makeButton('Reset',()=>{settings.reset();root()},'f4-filter-reset'));foot.append(makeButton('Selesai',close,'f4-filter-done'))};
  function root(){
   body.replaceChildren();for(const group of groups){
    const b=makeButton(group.label,()=>child(group));const right=make('span','f4-filter-arrow');
    const count=group.count?.();if(count)right.append(make('small','f4-filter-count',String(count)));right.append(icon('next'));b.append(right);body.append(b);
   }finish();reposition();
  }
  function child(group){
   body.replaceChildren();foot.replaceChildren();const back=makeButton(group.label,root,'f4-filter-back');back.prepend(icon('back'));body.append(back);
   if(group.text){
    const input=make('input','f4-control-search');input.type='search';input.placeholder=group.placeholder||group.label;input.setAttribute('aria-label',group.label);input.value=group.text();input.oninput=()=>group.set(input.value);body.append(input);
   }else{
    const all=group.options();let query=null;
    if(all.length>8){query=make('input','f4-control-search');query.type='search';query.placeholder='Cari '+group.label.toLowerCase();query.setAttribute('aria-label',query.placeholder);body.append(query)}
    const list=make('div','f4-control-list f4-filter-options');body.append(list);
    const paint=()=>{
     list.replaceChildren();const q=(query?.value||'').trim().toLocaleLowerCase('id');
     for(const [value,label] of all){
      if(q&&!String(label).toLocaleLowerCase('id').includes(q))continue;
      const on=group.multiple?group.selected().includes(value):group.selected()===value;
      if(group.multiple){
       const row=make('label','f4-filter-check-row'),box=make('input');box.type='checkbox';box.checked=on;
       box.onchange=()=>group.set(value,box.checked);row.append(box,make('span','',label));list.append(row);
      }else{
       const b=makeButton(label,()=>{group.set(value);root()});b.setAttribute('aria-selected',String(on));if(on)b.append(icon('check'));list.append(b);
      }
     }
     if(!list.children.length)list.append(make('p','f4-control-empty','Tidak ada pilihan cocok'));
     reposition();
    };if(query)query.oninput=paint;paint();
   }
   finish();reposition();
  }root()
 },settings.minWidth||252);
}
function filterButton(label='Filter'){
 const b=__f4.globals.document.createElement('button');b.type='button';b.className='f4-filter-trigger';b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-haspopup','dialog');
 b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8v6l-4 2v-8z"/></svg>';return b;
}
function labelPeriod(trigger,label){
 const value=trigger.querySelector('.f4-period-label,.f4-control-value,.upr-field-text,span');
 if(value){value.classList.add('f4-period-label');value.textContent=label}
 trigger.classList.add('f4-period-trigger');trigger.toggleAttribute('data-period-long',label.length>17);trigger.title=label;
}
function timePicker(field,trigger){
 const doc=__f4.globals.document,now=new __f4.globals.Date();
 const pad=n=>String(n).padStart(2,'0');
 const previous=field.value.split(':');let hour=previous[0]?Number(previous[0]):now.getHours(),minute=previous[1]?Number(previous[1]):now.getMinutes(),stage='hour',typing=false,drag=null;
 const panel=start(trigger,'Pilih waktu',false,{kind:'time'});
 overlay.classList.add('f4-control-clock-overlay');panel.classList.add('f4-control-clock-panel');
 trigger.setAttribute('aria-expanded','true');
 const create=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const button=(cls,txt,fn)=>{const n=create('button',cls,txt);n.type='button';n.onclick=fn;return n};
 const display=create('div','f4-clock-display'),hourBtn=button('f4-clock-number','',()=>{stage='hour';render()}),minuteBtn=button('f4-clock-number','',()=>{stage='minute';render()});
 hourBtn.setAttribute('aria-label','Pilih jam');minuteBtn.setAttribute('aria-label','Pilih menit');display.append(hourBtn,create('span','f4-clock-colon',':'),minuteBtn);
 const hint=create('p','f4-clock-hint'),face=create('div','f4-clock-face');
 face.setAttribute('role','group');face.setAttribute('aria-label','Jam analog');
 const hand=create('span','f4-clock-hand'),center=create('span','f4-clock-center');face.append(hand,center);
 const numbers=create('div','f4-clock-numbers');face.append(numbers);
 const manual=create('div','f4-clock-manual');manual.hidden=true;
 const hourInput=create('input','f4-clock-input'),minuteInput=create('input','f4-clock-input');
 for(const [input,label,max] of [[hourInput,'Jam',23],[minuteInput,'Menit',59]]){input.type='text';input.inputMode='numeric';input.maxLength=2;input.setAttribute('aria-label',label);input.placeholder='00';input.addEventListener('input',()=>{input.value=input.value.replace(/[^0-9]/g,'').slice(0,2);const value=Number(input.value);input.setAttribute('aria-invalid',String(!input.value||value>max));});const wrap=create('label','f4-clock-manual-field');wrap.append(create('span','',label),input);manual.append(wrap)}
 const error=create('p','f4-clock-error');error.hidden=true;error.setAttribute('role','alert');
 const footer=create('div','f4-clock-footer');
 const mode=button('f4-clock-mode','',()=>{if(typing&&!readManual())return;typing=!typing;render();if(typing)hourInput.focus()});mode.setAttribute('aria-label','Ketik waktu');
 const clear=button('f4-clock-action','Hapus',()=>action(field,''));
 const cancel=button('f4-clock-action','Batal',()=>close());
 const apply=button('f4-clock-apply','Setel',()=>{if(typing&&!readManual())return;action(field,pad(hour)+':'+pad(minute))});
 footer.append(mode);if(!field.required)footer.append(clear);footer.append(cancel,apply);
 panel.append(display,hint,face,manual,error,footer);
 function readManual(){const h=Number(hourInput.value),m=Number(minuteInput.value);if(!hourInput.value||!minuteInput.value||!Number.isInteger(h)||!Number.isInteger(m)||h<0||h>23||m<0||m>59){error.textContent='Masukkan jam 00–23 dan menit 00–59.';error.hidden=false;return false}hour=h;minute=m;error.hidden=true;return true}
 function choose(v,advance=false){if(stage==='hour'){hour=v;if(advance)stage='minute'}else minute=v;render()}
 function polar(value,r,unit){const theta=value/unit*Math.PI*2;return [50+Math.sin(theta)*r,50-Math.cos(theta)*r]}
 function render(){
  hourBtn.textContent=pad(hour);minuteBtn.textContent=pad(minute);
  hourBtn.setAttribute('aria-pressed',String(stage==='hour'));minuteBtn.setAttribute('aria-pressed',String(stage==='minute'));
  face.hidden=typing;manual.hidden=!typing;display.hidden=typing;
  hint.textContent=typing?'Masukkan waktu (24 jam)':stage==='hour'?'Pilih jam':'Pilih menit';
  mode.setAttribute('aria-label',typing?'Gunakan jam analog':'Ketik waktu');
  mode.innerHTML=typing?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h.01M10 9h.01M14 9h.01M17 9h.01M7 12h.01M10 12h.01M14 12h.01M17 12h.01M8 16h8"/></svg>';
  if(typing){hourInput.value=pad(hour);minuteInput.value=pad(minute);return}
  const hours=stage==='hour',v=hours?hour:minute,inner=hours&&(v===0||v>12),radius=inner?26:40;
  hand.style.height=radius+'%';hand.style.transform='translateX(-50%) rotate('+((hours?v%12/12:v/60)*360)+'deg)';
  numbers.replaceChildren();
  const vals=hours?Array.from({length:24},(_,i)=>i):Array.from({length:12},(_,i)=>i*5);
  if(!hours&&!vals.includes(minute))vals.push(minute);
  for(const n of vals){
   const inside=hours&&(n===0||n>12),[x,y]=polar(hours?n%12:n,inside?26:40,hours?12:60);
   const b=button('f4-clock-tick',hours&&n!==0?String(n):pad(n),()=>choose(n,hours));
   b.style.left=x+'%';b.style.top=y+'%';b.classList.toggle('is-inner',inside);b.classList.toggle('is-selected',n===v);
   b.setAttribute('aria-label',(hours?'Jam ':'Menit ')+pad(n));b.setAttribute('aria-pressed',String(n===v));numbers.append(b)
  }
 }
 function point(e){const rect=face.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2;if(Math.hypot(dx,dy)<rect.width*.09)return null;const fraction=(Math.atan2(dx,-dy)/(Math.PI*2)+1)%1;if(stage==='minute')return Math.round(fraction*60)%60;const n=Math.round(fraction*12)%12;return Math.hypot(dx,dy)<rect.width*.33?(n===0?0:n+12):(n===0?12:n)}
 face.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
 face.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){drag.moved=true;face.setPointerCapture?.(e.pointerId)}if(drag.moved){const v=point(e);if(v!==null)choose(v)}});
 face.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved;drag=null;if(!moved&&e.target.closest('button'))return;const v=point(e);if(v!==null)choose(v,stage==='hour')});
 face.addEventListener('pointercancel',()=>{drag=null});
 render();
}
function enhance(field){
 if(fields.has(field)){fields.get(field)();return}
 if(field.closest('.f4-warga-picker,.f4-control-overlay,.v18-custom-select,[data-f4-picker-skip],.mdc-wrap,.custom-select-wrap')||field.dataset.noCustom==='1')return;
 if(field.matches('select')){if(field.multiple||field.size>1)return}
 else if(!field.matches('input[type=date],input[type=month],input[type=time]'))return;
 field.dataset.f4ModernPicker='1';
 const button=__f4.globals.document.createElement('button');button.type='button';button.className='f4-control-trigger';for(const cls of ['rp-history-filter','f4-bank-history-period'])if(field.classList.contains(cls))button.classList.add(cls);if(field.closest('form,.f4g-field,.f4-pm-field,.f4-admin-fields,.sa-weighing-field,.tc-field,.kas-batch-card'))button.dataset.f4FormControl='1';if(!isMonthField(field)&&field.matches('input[type=date]'))button.dataset.f4DateTrigger='1';if(isTimeField(field))button.dataset.f4TimeTrigger='1';
 const label=__f4.globals.document.createElement('span');label.className='f4-control-value';
 const icon=__f4.globals.document.createElement('span');icon.className='f4-control-icon';icon.innerHTML=isTimeField(field)?'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>':field.matches('select')?'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>':'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';
 if(field.dataset.f4IconFilter==='1'){button.classList.add('f4-control-icon-filter');icon.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8v6l-4 2v-8Z"/></svg>';}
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
  button.toggleAttribute('data-f4-placeholder',empty);if(field.dataset.f4IconFilter==='1')button.classList.toggle('is-active',field.value!=='all');
  const name=caption||field.getAttribute('aria-label')||'';
  const accessible=name&&name!==value?name+': '+value:value;
  if(button.getAttribute('aria-label')!==accessible)button.setAttribute('aria-label',accessible);
  const fullValue=option?.title||value;if(button.title!==fullValue)button.title=fullValue;
 }
 button.onclick=()=>{sync();if(field.disabled)return;field.matches('select')?selectPicker(field,button):isTimeField(field)?timePicker(field,button):calendar(field,button)};
 button.addEventListener('focus',sync);
 field.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();button.click()},true);
 field.addEventListener('change',sync);field.addEventListener('input',sync);
 const m=new __f4.globals.MutationObserver(sync);m.observe(field,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','class','hidden','style','value','aria-label','data-f4-field-label']});
 if(__f4.globals.document.body.classList.contains('f4-direct-book')&&field.matches('select.field')){
  const wrap=__f4.globals.document.createElement('div');wrap.className='custom-select-wrap';field.before(wrap);wrap.append(field,button);
 }else{field.insertAdjacentElement('afterend',button)}
 field.classList.add('f4-modern-native-hidden');field.tabIndex=-1;
 if(field.matches('select'))field.setAttribute('aria-hidden','true');
 fields.set(field,sync);sync();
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
__f4.window.f4ModernControls={scan,close,openDate:calendar,openPeriod,periodLabel,labelPeriod,openDropdown,openFilters,filterButton,reserveDropdownRoom,dropdownViewport,refresh:field=>{if(field)enhance(field)}};
__f4.cleanup(()=>{if(overlay){overlay._stopPosition?.();overlay._trigger?.setAttribute('aria-expanded','false');overlay.remove();overlay=null;__f4.globals.document.body.classList.remove('f4-custom-picker-open')}});
__f4.globals.document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay){e.preventDefault();close()}});
})();

});

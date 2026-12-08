/* Calendar export: selected public events only; no server writes. */
const days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const parse=s=>new Date(s+'T00:00:00Z'),iso=d=>d.toISOString().slice(0,10);
const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(parse(s).getTime())&&iso(parse(s))===s;
const add=(s,n)=>{const d=parse(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const fmt=(s,o)=>parse(s).toLocaleDateString('id-ID',{...o,timeZone:'UTC'});
const categories={bank:'Bank Sampah',gorol:'Kerja Bakti',general:'Kegiatan Warga',public:'Kegiatan Warga'};
export function agendaMinute(value){
 const m=String(value||'').trim().match(/^(\d{1,2})[:.](\d{2})(?!\d)/);
 return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:1440;
}
export function agendaTimeLabel(value){
 const raw=String(value||'').trim();if(!raw)return 'Menyusul';
 const m=raw.match(/^(\d{1,2})[:.](\d{2})(?:\s*WIB)?$/i);
 return m&&agendaMinute(raw)<1440?m[1].padStart(2,'0')+'.'+m[2]+' WIB':raw;
}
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
export function agendaRows(input){
 return (Array.isArray(input)?input:[]).filter(x=>x&&x.visibility!=='pribadi'&&x.kind!=='private'&&!/^(batal|dibatalkan)$/i.test(x.status||'')).map((x,i)=>{
  const title=String(x.title||x.judul||'').trim(),description=String(x.description||x.deskripsi||'').trim();
  const bank=x.isBank||x.kind==='bank'||(x.kind!=='public'&&/penimbangan.*(?:bank\s*sampah|sampah)|bank\s*sampah.*penimbangan/i.test(title));
  const arisan=x.kind!=='public'&&(x.isArisan||/\barisan\b/i.test(title));
  const kind=bank?'bank':x.isGorol?'gorol':Object.hasOwn(categories,x.kind)?x.kind:'general';
  const host=String(x.host_name||'').trim();
  return {key:i,date:x.date||x.parsedDate,endDate:x.endDate||x.ends_on||'',title,description,kind,
   time:agendaKnown(x.time)||agendaKnown(x.event_time)||agendaDescriptionTime(description)||(bank?'09:00':arisan?'19:00':''),
   location:agendaKnown(x.location)||agendaKnown(x.lokasi)||(bank?'Bank Sampah A6/08':arisan?agendaHostLocation(host,description):'')};
 }).filter(x=>valid(x.date)&&x.title).sort((a,b)=>a.date.localeCompare(b.date)||agendaMinute(a.time)-agendaMinute(b.time));
}
export function calendarRange(anchor,mode){
 if(!valid(anchor))throw Error('Tanggal tidak valid.');
 const d=parse(anchor),first=mode==='week'?add(anchor,-d.getUTCDay()):anchor.slice(0,7)+'-01';
 const last=mode==='week'?add(first,6):iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)));
 const start=add(first,-parse(first).getUTCDay()),end=add(last,6-parse(last).getUTCDay()),cells=[];
 for(let s=start;s<=end;s=add(s,1))cells.push({date:s,inRange:s>=first&&s<=last});
 return {first,last,cells};
}
export function photoSources(value){
 const raw=String(value||'').trim();if(!raw)return [];
 try{
  const u=new URL(raw,location.origin);
  if(u.protocol!=='https:'&&!(u.origin===location.origin&&u.protocol==='http:'))return [];
  if(u.hostname==='drive.google.com'){
   const id=u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');
   if(id&&/^[\w-]+$/.test(id))return ['https://lh3.googleusercontent.com/d/'+id,'https://drive.google.com/thumbnail?id='+id+'&sz=w1000'];
   return [];
  }
  if(!/^https:\/\//i.test(raw)&&u.origin!==location.origin)return [];
  return [u.href];
 }catch{return []}
}
export function appendAgendaPhoto(host,value){
 const sources=photoSources(value);if(!sources.length||!host?.isConnected)return;
 const img=host.ownerDocument.createElement('img');img.className='f4-agenda-event-photo';img.alt='Foto kegiatan';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
 let i=0;img.onerror=()=>{if(++i<sources.length)img.src=sources[i];else{const n=host.ownerDocument.createElement('small');n.className='f4-agenda-photo-note';n.textContent='Foto belum dapat dimuat.';img.replaceWith(n)}};
 img.src=sources[0];host.prepend(img);
}
function wrap(c,text,max){
 const out=[];let line='';
 for(const word of String(text).split(/\s+/)){
  if(!word)continue;
  if(line&&c.measureText(line+' '+word).width>max){out.push(line);line=''}
  let part=word;
  while(c.measureText(part).width>max&&part.length>1){let n=1;while(n<part.length&&c.measureText(part.slice(0,n+1)).width<=max)n++;out.push(part.slice(0,n));part=part.slice(n)}
  line=line?line+' '+part:part;
 }if(line)out.push(line);return out;
}
/* One palette and one alignment grid. The output is an agenda, not a full month grid. */
function agendaEnd(e){return valid(e.endDate)&&e.endDate>e.date?e.endDate:e.date}
function agendaOverlaps(e,range){return valid(e.date)&&e.date<=range.last&&agendaEnd(e)>=range.first}
export function groupSelectedAgenda(range,selected){
 const groups=new Map();
 for(const e of selected){
  if(!agendaOverlaps(e,range))continue;
  const end=agendaEnd(e),key=e.date+'|'+end;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(e);
 }
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([key,events])=>({date:key.split('|')[0],endDate:key.split('|')[1],events:events.slice().sort((a,b)=>agendaMinute(a.time)-agendaMinute(b.time))}));
}
export function drawCalendar(canvas,range,selected,logo=null){
 const W=1200,M=42,C=W-2*M,blue='#0B5DA0',ink='#172B4D',muted='#536478',line='#D5E0EB',tint='#EAF3FA';
 const dateW=172,pad=24,gap=26,x=M+pad+dateW+gap,contentW=W-M-pad-x;
 const c=canvas.getContext('2d');
 const groups=groupSelectedAgenda(range,selected);
 const font=(size,weight=400)=>c.font=weight+' '+size+'px system-ui, sans-serif';
 const measure=(value,size,weight,width)=>{font(size,weight);return wrap(c,value,width)};
 const meta=(value,missing)=>value||missing;
 const prepared=groups.map(g=>{
  const entries=g.events.map(e=>{
   const title=measure(e.title,34,700,contentW);
   const desc=e.description?measure(e.description,25,400,contentW):[];
   const time=measure('Waktu: '+agendaTimeLabel(e.time),23,500,contentW/2-44);
   const location=measure('Lokasi: '+meta(e.location,'Menyusul'),23,500,contentW/2-44);
   const height=30+title.length*41+(desc.length?10+desc.length*32:0)+15+Math.max(time.length,location.length)*29;
   return {...e,titleLines:title,descLines:desc,timeLines:time,locLines:location,height};
  });
  return {...g,entries,height:Math.max(210,2*pad+entries.reduce((sum,e)=>sum+e.height,0)+Math.max(0,entries.length-1)*36)};
 });
 const head=170,foot=64,cardGap=20,H=head+Math.max(104,prepared.reduce((s,g)=>s+g.height,0)+Math.max(0,prepared.length-1)*cardGap)+foot;
 if(H>16000)throw Error('Terlalu banyak agenda. Kurangi pilihan kegiatan.');
 canvas.width=W;canvas.height=H;c.textBaseline='alphabetic';c.textAlign='left';c.fillStyle='#fff';c.fillRect(0,0,W,H);
 const rounded=(xx,yy,w,h,r,fill,stroke)=>{
  c.beginPath();c.roundRect(xx,yy,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}
 };
 const text=(value,xx,yy,size,weight,color=ink)=>{font(size,weight);c.fillStyle=color;c.fillText(value,xx,yy)};
 const rule=(xx,yy,xx2,yy2)=>{c.strokeStyle=line;c.lineWidth=1.5;c.beginPath();c.moveTo(xx,yy);c.lineTo(xx2,yy2);c.stroke()};
 const icon=(kind,xx,yy)=>{
  c.save();c.translate(xx,yy);c.strokeStyle=blue;c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';c.beginPath();
  if(kind==='time'){c.arc(12,12,9,0,Math.PI*2);c.moveTo(12,6);c.lineTo(12,12);c.lineTo(16,15);}
  else{c.moveTo(12,23);c.bezierCurveTo(9,18,3,13,3,9);c.bezierCurveTo(3,-2,21,-2,21,9);c.bezierCurveTo(21,13,15,18,12,23);c.closePath();c.moveTo(15,9);c.arc(12,9,3,0,Math.PI*2);}
  c.stroke();c.restore();
 };
 // Compact editorial letterhead: one left-aligned hierarchy and no full-width color banner.
 const brandX=M+(logo?106:0);
 if(logo)c.drawImage(logo,M,36,84,84);
 text('Lingkungan Flamboyan 4',brandX,42,23,550,muted);
 text('Kalender Kegiatan',brandX,86,42,750);
 const weekly=range.cells.length===7;
 const period=weekly?(range.first.slice(0,7)===range.last.slice(0,7)?parse(range.first).getUTCDate()+'–'+fmt(range.last,{day:'numeric',month:'long',year:'numeric'}):fmt(range.first,{day:'numeric',month:'short',...(range.first.slice(0,4)!==range.last.slice(0,4)?{year:'numeric'}:{})})+' – '+fmt(range.last,{day:'numeric',month:'short',year:'numeric'})):fmt(range.first,{month:'long',year:'numeric'});
 text(period,brandX,124,27,650,blue);
 rule(M,148,W-M,148);
 let y=head;
 if(!prepared.length)text('Belum ada kegiatan yang dipilih.',M+pad,y+56,28,500,muted);
 for(const g of prepared){
  rounded(M,y,C,g.height,16,'#fff',line);
  const dx=M+pad,dy=y+pad+10,day=g.endDate>g.date?'Rentang':days[parse(g.date).getUTCDay()];
  // Flat calendar tile: header, date, month and two simple binding strokes.
  rounded(dx,dy,dateW,158,12,'#fff',line);
  c.save();c.beginPath();c.roundRect(dx,dy,dateW,158,12);c.clip();c.fillStyle=blue;c.fillRect(dx,dy,dateW,43);c.restore();
  c.strokeStyle=blue;c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(dx+36,dy-7);c.lineTo(dx+36,dy+7);c.moveTo(dx+dateW-36,dy-7);c.lineTo(dx+dateW-36,dy+7);c.stroke();
  c.textAlign='center';text(day,dx+dateW/2,dy+29,24,650,'#fff');if(g.endDate>g.date){const same=g.date.slice(0,7)===g.endDate.slice(0,7);if(same){text(parse(g.date).getUTCDate()+'–'+parse(g.endDate).getUTCDate(),dx+dateW/2,dy+102,39,750);text(fmt(g.date,{month:'short',year:'numeric'}),dx+dateW/2,dy+139,22,500,muted)}else{text(fmt(g.date,{day:'numeric',month:'short',year:'numeric'}),dx+dateW/2,dy+88,20,700);text('s.d. '+fmt(g.endDate,{day:'numeric',month:'short',year:'numeric'}),dx+dateW/2,dy+124,19,500,muted)}}else{text(String(parse(g.date).getUTCDate()),dx+dateW/2,dy+108,63,750);text(fmt(g.date,{month:'short',year:'numeric'}),dx+dateW/2,dy+139,22,500,muted);}c.textAlign='left';
  rule(dx+dateW+gap/2,y+pad,dx+dateW+gap/2,y+g.height-pad);
  let ey=y+pad;
  for(const [i,e] of g.entries.entries()){
   if(i){rule(x,ey-18,W-M-pad,ey-18)}
   const cat=categories[e.kind]||categories.general;
   font(21,650);const badgeW=c.measureText(cat).width+24;rounded(x,ey,badgeW,29,6,tint);
   text(cat,x+12,ey+21,21,650,blue);ey+=36;
   for(const t of e.titleLines){text(t,x,ey+31,34,700);ey+=41}
   if(e.descLines.length){ey+=10;for(const d of e.descLines){text(d,x,ey+23,25,400,muted);ey+=32}}
   ey+=9;
   const metaY=ey,half=contentW/2;
   icon('time',x,metaY+1);icon('location',x+half,metaY+1);
   e.timeLines.forEach((t,j)=>text(t,x+34,metaY+21+j*29,23,500,muted));
   e.locLines.forEach((t,j)=>text(t,x+half+34,metaY+21+j*29,23,500,muted));
   ey+=Math.max(e.timeLines.length,e.locLines.length)*29+36;
  }
  y+=g.height+cardGap;
 }
 rule(M,H-52,W-M,H-52);text('flamboyan4.web.id',M,H-20,20,500,muted);
 return canvas;
}
let active=null;
export function openAgendaCalendar({events,anchor,host=document.body,mode='month',eventsForRange}){
 if(active?.isConnected){active.close();active.remove()}
 const doc=host.ownerDocument||document,win=doc.defaultView||window;
 if(!valid(anchor))anchor=iso(new Date());
 const el=(tag,cls='',txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
 const previous=doc.activeElement,dialog=el('dialog','f4-agenda-export');active=dialog;dialog.setAttribute('aria-label','Bagikan kalender kegiatan');host.append(dialog);
 const header=el('header','f4-agenda-export-head');header.append(el('h2','','Bagikan kalender kegiatan'));
 const close=btn('',()=>dialog.close(),'f4-agenda-export-close');close.setAttribute('aria-label','Tutup');close.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';header.append(close);dialog.append(header);
 const controls=el('div','f4-agenda-export-controls'),switcher=el('div','f4-agenda-export-modes');
 const monthBtn=btn('Bulanan',()=>{if(mode!=='month'){mode='month';refresh(true)}}),weekBtn=btn('Mingguan',()=>{if(mode!=='week'){mode='week';refresh(true)}});switcher.append(monthBtn,weekBtn);
 const nav=el('div','f4-agenda-export-nav'),period=el('strong');
 const arrow=dir=>{const b=btn('',()=>{if(mode==='week')anchor=add(anchor,7*dir);else{const d=parse(anchor.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+dir);anchor=iso(d)}refresh(true)});b.setAttribute('aria-label',dir<0?'Periode sebelumnya':'Periode berikutnya');b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="'+(dir<0?'m15 6-6 6 6 6':'m9 6 6 6-6 6')+'"/></svg>';return b};
 nav.append(arrow(-1),period,arrow(1));controls.append(switcher,nav);dialog.append(controls);
 const layout=el('div','f4-agenda-export-layout'),choose=el('section','f4-agenda-export-choose'),chooseHead=el('div','f4-agenda-export-select-head'),count=el('strong');
 const all=btn('Pilih semua',()=>{picked=new Set(available.map(e=>e.key));refresh(false)}),none=btn('Kosongkan',()=>{picked.clear();refresh(false)});chooseHead.append(count,all,none);
 const list=el('div','f4-agenda-export-list');choose.append(chooseHead,list);
 const preview=el('section','f4-agenda-export-preview'),canvas=el('canvas');canvas.setAttribute('aria-label','Pratinjau kalender kegiatan');preview.append(canvas);layout.append(choose,preview);dialog.append(layout);
 const status=el('p','f4-agenda-export-status');status.setAttribute('role','status');const footer=el('footer','f4-agenda-export-footer');
 let picked=new Set(),available=[],range,logo=null,disposed=false;
 const download=btn('Unduh PNG',()=>save(false),'f4-agenda-export-primary'),share=btn('Bagikan gambar',()=>save(true));
 if(!(win.navigator.share&&win.navigator.canShare))share.hidden=true;
 footer.append(status,share,download);dialog.append(footer);
 function sync(){count.textContent=picked.size+' / '+available.length+' kegiatan';all.disabled=!available.length||picked.size===available.length;none.disabled=!picked.size;paint()}
 function refresh(reset){
  range=calendarRange(anchor,mode);
  if(reset){available=agendaRows(eventsForRange?eventsForRange(range):events).filter(e=>agendaOverlaps(e,range));picked=new Set(available.map(e=>e.key))}
  monthBtn.setAttribute('aria-pressed',String(mode==='month'));weekBtn.setAttribute('aria-pressed',String(mode==='week'));
  period.textContent=mode==='month'?fmt(range.first,{month:'long',year:'numeric'}):fmt(range.first,{day:'numeric',month:'short'})+' – '+fmt(range.last,{day:'numeric',month:'short',year:'numeric'});
  list.replaceChildren();if(!available.length)list.append(el('p','f4-agenda-export-empty','Tidak ada kegiatan pada periode ini.'));
  for(const e of available){const row=el('label','f4-agenda-export-option'),box=el('input');box.type='checkbox';box.checked=picked.has(e.key);const copy=el('span');copy.append(el('strong','',e.title),el('small','',fmt(e.date,{weekday:'short',day:'numeric',month:'short'})+(agendaEnd(e)>e.date?' – '+fmt(agendaEnd(e),{day:'numeric',month:'short'}):'')+(e.time?' · '+agendaTimeLabel(e.time):'')));row.append(box,copy);box.onchange=()=>{if(box.checked)picked.add(e.key);else picked.delete(e.key);sync()};list.append(row)}
  sync();
 }
 function paint(){try{drawCalendar(canvas,range,available.filter(e=>picked.has(e.key)),logo);status.textContent=picked.size?'':'Pilih kegiatan untuk membuat gambar.';download.disabled=share.disabled=!picked.size}catch(e){status.textContent=e.message;download.disabled=share.disabled=true}}
 async function save(send){
  if(!picked.size||download.disabled)return;
  const filename='Kalender-Flamboyan4-'+range.first+'-'+range.last+'.png';
  try{
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Gambar belum dapat dibuat.')),'image/png'));
   if(disposed||!dialog.open)return;
   if(send){const file=new File([blob],filename,{type:'image/png'});if(win.navigator.canShare?.({files:[file]})){try{await win.navigator.share({files:[file],title:'Kalender Kegiatan Flamboyan 4'});return}catch(e){if(e.name==='AbortError')return}}}
   const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=filename;dialog.append(a);a.click();a.remove();win.setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){status.textContent=e.message||'Gambar gagal disimpan.'}
 }
 dialog.addEventListener('close',()=>{disposed=true;dialog.remove();if(active===dialog)active=null;if(previous?.isConnected)previous.focus({preventScroll:true})},{once:true});
 refresh(true);dialog.showModal();
 const image=new Image();image.onload=()=>{if(!disposed&&dialog.isConnected){logo=image;paint()}};image.src='/assets/logo-flamboyan.svg?v=official-20261027-v2';return dialog;
}

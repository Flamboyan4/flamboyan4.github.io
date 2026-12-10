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
/* Use the official Flamboyan semantic palette from direct-shell.css. */
const calendarBlue={primary:'#2451B8',dark:'#183575',accent:'#537ED7',soft:'#F2F6FF',line:'#DFE9FC'};
const calendarGreen={primary:'#07875E',dark:'#07593F',accent:'#32B987',soft:'#EFFAF5',line:'#CDEADF'};
function calendarDescription(e){
 const description=String(e.description||'');
 if(e.kind==='bank'&&/^Jadwal penimbangan rutin(?: dari Portal Bank Sampah)?\.?$/i.test(description))return '';
 if(!/\barisan\b/i.test(e.title||''))return description;
 // Hide a host label only when it repeats the actual venue; preserve other notes.
 const normalize=s=>String(s||'').toLowerCase().replace(/\b(?:kediaman|rumah|bapak|bpk|pak|ibu|bu)\b/g,'').replace(/[^a-z0-9]/g,'');
 const venue=normalize(e.location);
 return description.split(/\s*[•·\r\n]+\s*/).filter(part=>{
  const host=part.match(/^\s*Tuan rumah\s*:\s*(.+?)\s*$/i)?.[1];
  const name=normalize(host);
  return !name||!venue||!venue.includes(name);
 }).join(' · ').trim();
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
 const W=1200,M=30,bodyM=64,C=W-2*bodyM,blue=calendarBlue.primary,ink='#192B46',muted='#526278';
 const dateW=176,dateGap=32,x=bodyM+dateW+dateGap,contentW=W-bodyM-x,groupGap=32,rowGap=20;
 const c=canvas.getContext('2d'),groups=groupSelectedAgenda(range,selected);
 const font=(size,weight=400)=>c.font=weight+' '+size+'px system-ui, sans-serif';
 const measure=(value,size,weight,width)=>{font(size,weight);return wrap(c,value,width)};
 const prepared=groups.map(g=>{
  const multi=g.endDate>g.date;
  const dateLines=multi?[
   ...measure(fmt(g.date,{day:'numeric',month:'short',year:'numeric'}),27,700,dateW-24),
   's.d.',
   ...measure(fmt(g.endDate,{day:'numeric',month:'short',year:'numeric'}),27,700,dateW-24)
  ]:[];
  const dateH=multi?Math.max(154,30+dateLines.length*34):158;
  const entries=g.events.map(e=>{
   const desc=calendarDescription(e),time=agendaTimeLabel(e.time),numeric=/^\d{2}\.\d{2} WIB$/.test(time);
   const timeLines=measure(numeric?time+'  ·  s.d. selesai':time,29,650,contentW-34);
   const titleLines=measure(e.title,38,750,contentW);
   const descLines=desc?measure(desc,32,400,contentW):[];
   const locLines=measure(e.location||'Lokasi menyusul',31,600,contentW-39);
   const height=timeLines.length*37+8+titleLines.length*47+(descLines.length?6+descLines.length*39:0)+8+locLines.length*38;
   return {...e,timeLines,titleLines,descLines,locLines,height};
  });
  return {...g,multi,dateLines,dateH,entries,height:Math.max(dateH,entries.reduce((sum,e)=>sum+e.height,0)+Math.max(0,entries.length-1)*rowGap)};
 });
 const head=160,foot=100,H=head+Math.max(100,prepared.reduce((sum,g)=>sum+g.height,0)+Math.max(0,prepared.length-1)*groupGap)+foot;
 if(H>16000)throw Error('Terlalu banyak agenda. Kurangi pilihan kegiatan.');
 canvas.width=W;canvas.height=H;c.textBaseline='alphabetic';c.textAlign='left';c.fillStyle='#fff';c.fillRect(0,0,W,H);
 const rounded=(xx,yy,w,h,r,fill,stroke,sw=1.5)=>{
  c.beginPath();c.roundRect(xx,yy,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
 };
 const text=(value,xx,yy,size,weight,color=ink)=>{font(size,weight);c.fillStyle=color;c.fillText(value,xx,yy)};
 const rule=(xx,yy,xx2,yy2,color)=>{c.strokeStyle=color;c.lineWidth=1.5;c.beginPath();c.moveTo(xx,yy);c.lineTo(xx2,yy2);c.stroke()};
 const pin=(xx,yy,color)=>{
  c.save();c.translate(xx,yy);c.scale(1.25,1.25);c.fillStyle=color;c.beginPath();c.moveTo(12,25);c.bezierCurveTo(8,19,2,14,2,9);c.bezierCurveTo(2,-4,22,-4,22,9);c.bezierCurveTo(22,14,16,19,12,25);c.closePath();c.fill();c.fillStyle='#fff';c.beginPath();c.arc(12,9,3.5,0,Math.PI*2);c.fill();c.restore();
 };
 const brandX=M+(logo?96:0);
 if(logo)c.drawImage(logo,M,25,80,80);
 text('Kalender Kegiatan',brandX,58,43,750);
 text('Lingkungan Flamboyan 4',brandX,98,29,500,muted);
 const period=range.cells.length===7?fmt(range.first,{day:'numeric',month:'short'})+' – '+fmt(range.last,{day:'numeric',month:'short',year:'numeric'}):fmt(range.first,{month:'long',year:'numeric'});
 font(31,700);const periodW=c.measureText(period).width+44;
 rounded(W-M-periodW,34,periodW,58,20,blue);
 c.textAlign='center';text(period,W-M-periodW/2,73,31,700,'#fff');c.textAlign='left';

 const clock=(xx,yy,color)=>{
  c.save();c.translate(xx,yy);c.strokeStyle=color;c.lineWidth=2.6;c.lineCap='round';c.beginPath();c.arc(12,12,10,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(12,5.5);c.lineTo(12,12);c.lineTo(17,15);c.stroke();c.restore();
 };
 let y=head;
 if(!prepared.length)text('Belum ada kegiatan yang dipilih.',bodyM,y+52,32,500,muted);
 for(const g of prepared){
  // Editorial date column: one date tile per day, unboxed event details on the right.
  rounded(bodyM,y,dateW,g.dateH,18,blue);
  c.textAlign='center';
  const center=bodyM+dateW/2;
  if(g.multi){
   let dy=y+(g.dateH-g.dateLines.length*34)/2+26;
   for(const line of g.dateLines){text(line,center,dy,27,700,'#fff');dy+=34}
  }else{
   text(fmt(g.date,{weekday:'long'}),center,y+35,27,650,'#fff');
   text(fmt(g.date,{day:'2-digit'}),center,y+105,66,750,'#fff');
   text(fmt(g.date,{month:'short',year:'numeric'}),center,y+138,25,550,'#fff');
  }
  c.textAlign='left';
  let ey=y;
  for(const e of g.entries){
   const palette=e.kind==='bank'?calendarGreen:calendarBlue;
   clock(x,ey+4,palette.primary);
   let cy=ey;
   for(const line of e.timeLines){text(line,x+34,cy+27,29,650,palette.dark);cy+=37}
   cy+=8;
   for(const line of e.titleLines){text(line,x,cy+37,38,750,e.kind==='bank'?palette.dark:ink);cy+=47}
   if(e.descLines.length){cy+=6;for(const line of e.descLines){text(line,x,cy+31,32,400,muted);cy+=39}}
   cy+=8;pin(x,cy+2,palette.primary);
   for(const line of e.locLines){text(line,x+39,cy+30,31,600,palette.dark);cy+=38}
   ey+=e.height;
   if(e!==g.entries[g.entries.length-1]){rule(x,ey+rowGap/2,W-bodyM,ey+rowGap/2,calendarBlue.line);ey+=rowGap}
  }
  if(g!==prepared[prepared.length-1])rule(bodyM,y+g.height+groupGap/2,W-bodyM,y+g.height+groupGap/2,calendarBlue.line);
  y+=g.height+groupGap;
 }
 text('flamboyan4.web.id',bodyM,H-42,25,500,muted);
 return canvas;
}
let active=null;
export function openAgendaCalendar({events,anchor,host=document.body,eventsForRange}){
 if(active?.isConnected){active.close();active.remove()}
 const doc=host.ownerDocument||document,win=doc.defaultView||window;
 if(!valid(anchor))anchor=iso(new Date());
 const el=(tag,cls='',txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
 const previous=doc.activeElement,dialog=el('dialog','f4-agenda-export');active=dialog;dialog.setAttribute('aria-label','Bagikan kalender kegiatan');host.append(dialog);
 const header=el('header','f4-agenda-export-head');header.append(el('h2','','Bagikan kalender kegiatan'));
 const close=btn('',()=>dialog.close(),'f4-agenda-export-close');close.setAttribute('aria-label','Tutup');close.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';header.append(close);dialog.append(header);
 const controls=el('div','f4-agenda-export-controls');
 const nav=el('div','f4-agenda-export-nav'),period=el('strong');
 const arrow=dir=>{const b=btn('',()=>{const d=parse(anchor.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+dir);anchor=iso(d);refresh(true)});b.setAttribute('aria-label',dir<0?'Periode sebelumnya':'Periode berikutnya');b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="'+(dir<0?'m15 6-6 6 6 6':'m9 6 6 6-6 6')+'"/></svg>';return b};
 nav.append(arrow(-1),period,arrow(1));controls.append(nav);dialog.append(controls);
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
  range=calendarRange(anchor,'month');
  if(reset){available=agendaRows(eventsForRange?eventsForRange(range):events).filter(e=>agendaOverlaps(e,range));picked=new Set(available.map(e=>e.key))}
  period.textContent=fmt(range.first,{month:'long',year:'numeric'});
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

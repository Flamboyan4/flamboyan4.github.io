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
 const W=900,bodyM=48,C=W-2*bodyM,blue=calendarBlue.primary,ink='#192B46',muted='#526278';
 const p=16,timeW=174,timeX=bodyM+p,x=timeX+timeW+20,iconSize=21,iconGap=9,tx=x+iconSize+iconGap,contentW=W-bodyM-p-tx,rowGap=10,groupGap=26;
 const c=canvas.getContext('2d'),groups=groupSelectedAgenda(range,selected);
 const font=(size,weight=400)=>c.font=weight+' '+size+'px system-ui, sans-serif';
 const measure=(value,size,weight,width)=>{font(size,weight);return wrap(c,value,width)};
 const prepared=groups.map(g=>{
  const multi=g.endDate>g.date,heading=multi?measure(fmt(g.date,{day:'numeric',month:'short',year:'numeric'})+' – '+fmt(g.endDate,{day:'numeric',month:'short',year:'numeric'}),29,700,C):[];
  const entries=g.events.map(e=>{
   const description=calendarDescription(e),time=agendaTimeLabel(e.time),numeric=/^\d{2}\.\d{2} WIB$/.test(time);
   const titleLines=measure(e.title,29,750,contentW);
   const locLines=measure(e.location||'Lokasi menyusul',25,600,contentW);
   const descLines=description?measure(description,23,400,contentW):[];
   const timeLines=numeric?[time.slice(0,5)]:measure(time,23,650,timeW-18);
   const textH=titleLines.length*35+5+locLines.length*31+(descLines.length?6+descLines.length*29:0);
   const timeH=numeric?91:Math.max(64,timeLines.length*29+22);
   return {...e,titleLines,locLines,descLines,timeLines,numeric,textH,timeH,height:Math.max(116,textH+28,timeH+26)};
  });
  const headingH=multi?Math.max(60,heading.length*37+10):64;
  return {...g,multi,heading,headingH,entries,height:headingH+10+entries.reduce((sum,e)=>sum+e.height,0)+Math.max(0,entries.length-1)*rowGap};
 });
 const head=120,foot=70,H=head+Math.max(80,prepared.reduce((sum,g)=>sum+g.height,0)+Math.max(0,prepared.length-1)*groupGap)+foot;
 if(H>16000)throw Error('Terlalu banyak agenda. Kurangi pilihan kegiatan.');
 canvas.width=W;canvas.height=H;c.textBaseline='alphabetic';c.textAlign='left';c.fillStyle='#fff';c.fillRect(0,0,W,H);
 const rounded=(xx,yy,w,h,r,fill,stroke,sw=1.5)=>{
  c.beginPath();c.roundRect(xx,yy,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
 };
 const text=(value,xx,yy,size,weight,color=ink)=>{font(size,weight);c.fillStyle=color;c.fillText(value,xx,yy)};
 const rule=(xx,yy,xx2,yy2,color)=>{c.strokeStyle=color;c.lineWidth=1.5;c.beginPath();c.moveTo(xx,yy);c.lineTo(xx2,yy2);c.stroke()};
 // SVG path geometry, rendered to the PNG canvas. No emoji or font icons.
 const glyphs={
  pin:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  book:'M12 7v14 M3 3h4a5 5 0 0 1 5 5 5 5 0 0 1 5-5h4v16h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3Z',
  users:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  recycle:'M7 19H4.5a2 2 0 0 1-1.73-3L6 10.5 M3 11l3-.5 1 3 M9 5l1.3-2.2a2 2 0 0 1 3.4 0L17 8 M17 4.5V8h-3.5 M20 12l2 3.5a2 2 0 0 1-1.73 3H13 M15.5 16 13 18.5l2.5 2.5',
  calendar:'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M8 15l3 3 5-5'
 };
 const eventIcon=e=>e.kind==='bank'?'recycle':e.kind==='gorol'||/\b(?:arisan|rapat|kerja bakti)\b/i.test(e.title)?'users':/\b(?:pengajian|kajian|tadarus|mengaji)\b/i.test(e.title)?'book':'calendar';
 const alignedIcon=(name,line,xx,baseline,size,weight,color)=>{
  font(size,weight);const m=c.measureText(line);
  const ascent=m.actualBoundingBoxAscent||size*.72,descent=m.actualBoundingBoxDescent||0;
  const cy=baseline+(descent-ascent)/2;
  c.save();c.translate(xx,cy-iconSize/2);c.scale(iconSize/24,iconSize/24);c.strokeStyle=color;c.lineWidth=1.9;c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D(glyphs[name]));c.restore();
 };
 // Keep the existing masthead design and proportions at the narrower output size.
 c.save();c.scale(.75,.75);
 const M=30,brandX=M+(logo?96:0);
 if(logo)c.drawImage(logo,M,25,80,80);
 text('Kalender Kegiatan',brandX,58,43,750);
 text('Lingkungan Flamboyan 4',brandX,98,29,500,muted);
 const period=range.cells.length===7?fmt(range.first,{day:'numeric',month:'short'})+' – '+fmt(range.last,{day:'numeric',month:'short',year:'numeric'}):fmt(range.first,{month:'long',year:'numeric'});
 font(31,700);const periodW=c.measureText(period).width+44;
 rounded(1200-M-periodW,34,periodW,58,20,blue);
 c.textAlign='center';text(period,1200-M-periodW/2,73,31,700,'#fff');c.textAlign='left';c.restore();
 let y=head;
 if(!prepared.length)text('Belum ada kegiatan yang dipilih.',bodyM,y+44,25,500,muted);
 for(const g of prepared){
  if(g.multi){
   g.heading.forEach((t,i)=>text(t,bodyM,y+29+i*37,29,700,calendarBlue.dark));
  }else{
   const date=fmt(g.date,{day:'2-digit'}),day=fmt(g.date,{weekday:'long'}),month=fmt(g.date,{month:'long',year:'numeric'});
   font(54,750);const dw=c.measureText(date).width;
   text(date,bodyM,y+51,54,750,blue);
   const dx=bodyM+dw+17;
   text(day,dx,y+26,29,750,calendarBlue.dark);text(month,dx,y+51,22,500,muted);
   font(29,750);const dayW=c.measureText(day).width;font(22,500);const monthW=c.measureText(month).width;
   const lineStart=dx+Math.max(dayW,monthW)+22;
   if(lineStart<W-bodyM)rule(lineStart,y+32,W-bodyM,y+32,blue);
  }
  let ey=y+g.headingH+10;
  for(const e of g.entries){
   const palette=e.kind==='bank'?calendarGreen:calendarBlue;
   rounded(bodyM,ey,C,e.height,14,'#fff',e.kind==='bank'?'#AEDCCA':'#B8CCEF',1.5);
   const ty=ey+(e.height-e.timeH)/2;
   rounded(timeX,ty,timeW,e.timeH,10,palette.soft);
   c.textAlign='center';
   if(e.numeric){
    const value=e.timeLines[0],unit='WIB',gap=5;
    let valueSize=40,unitSize=18;
    font(valueSize,750);let vw=c.measureText(value).width;font(unitSize,650);let uw=c.measureText(unit).width;
    if(vw+gap+uw>timeW-14){const k=(timeW-14-gap)/(vw+uw);valueSize=Math.floor(valueSize*k);unitSize=Math.floor(unitSize*k);font(valueSize,750);vw=c.measureText(value).width;font(unitSize,650);uw=c.measureText(unit).width}
    font(valueSize,750);const m=c.measureText(value),baseline=ty+30+((m.actualBoundingBoxAscent||valueSize*.75)-(m.actualBoundingBoxDescent||0))/2;
    const left=timeX+(timeW-vw-gap-uw)/2;
    c.textAlign='left';text(value,left,baseline,valueSize,750,palette.dark);text(unit,left+vw+gap,baseline,unitSize,650,palette.dark);
    c.textAlign='center';text('s.d. selesai',timeX+timeW/2,ty+73,21,500,palette.dark);
   }else{
    const first=ty+(e.timeH-e.timeLines.length*29)/2+23;
    e.timeLines.forEach((t,i)=>text(t,timeX+timeW/2,first+i*29,23,650,palette.dark));
   }
   c.textAlign='left';
   let cy=ey+(e.height-e.textH)/2;
   alignedIcon(eventIcon(e),e.titleLines[0],x,cy+28,29,750,palette.primary);
   for(const t of e.titleLines){text(t,tx,cy+28,29,750,e.kind==='bank'?palette.dark:ink);cy+=35}
   cy+=5;alignedIcon('pin',e.locLines[0],x,cy+24,25,600,palette.primary);
   for(const t of e.locLines){text(t,tx,cy+24,25,600,palette.dark);cy+=31}
   if(e.descLines.length){cy+=6;for(const t of e.descLines){text(t,tx,cy+22,23,400,muted);cy+=29}}
   ey+=e.height+rowGap;
  }
  y+=g.height+groupGap;
 }
 c.textAlign='center';text('flamboyan4.web.id',W/2,H-28,19,600,blue);c.textAlign='left';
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

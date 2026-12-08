/* Calendar export: selected public events only; no server writes. */
const days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const parse=s=>new Date(s+'T00:00:00Z'),iso=d=>d.toISOString().slice(0,10);
const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(parse(s).getTime())&&iso(parse(s))===s;
const add=(s,n)=>{const d=parse(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const fmt=(s,o)=>parse(s).toLocaleDateString('id-ID',{...o,timeZone:'UTC'});
const colors={bank:['#e0f5e4','#126b34'],gorol:['#fff0c9','#805100'],general:['#ede8ff','#4735a0'],public:['#e0efff','#175a94']};
export function agendaRows(input){
 return (Array.isArray(input)?input:[]).filter(x=>x&&x.visibility!=='pribadi'&&x.kind!=='private'&&!/^(batal|dibatalkan)$/i.test(x.status||'')).map((x,i)=>({key:i,date:x.date||x.parsedDate,title:String(x.title||x.judul||'').trim(),time:String(x.time||x.event_time||'').trim(),kind:x.isBank?'bank':x.isGorol?'gorol':Object.hasOwn(colors,x.kind)?x.kind:'general'})).filter(x=>valid(x.date)&&x.title).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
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
export function drawCalendar(canvas,range,selected,logo=null){
 const W=1680,M=40,inner=W-2*M,col=inner/7,head=146,weekday=54,base=range.cells.length===7?280:150;
 const c=canvas.getContext('2d');c.font='650 23px system-ui';
 const items=range.cells.map(cell=>selected.filter(e=>cell.inRange&&e.date===cell.date).map(e=>({...e,lines:wrap(c,e.title,col-38)})));
 const eh=e=>e.lines.length*28+(e.time?26:0)+20,heights=[];
 for(let i=0;i<items.length;i+=7)heights.push(Math.max(base,...items.slice(i,i+7).map(es=>58+es.reduce((n,e)=>n+eh(e)+8,0))));
 const H=head+weekday+heights.reduce((a,b)=>a+b,0)+62;
 if(H>12000)throw Error('Terlalu banyak agenda. Kurangi pilihan kegiatan.');
 canvas.width=W;canvas.height=H;c.fillStyle='#fff';c.fillRect(0,0,W,H);
 if(logo)c.drawImage(logo,M,28,72,72);
 const xTitle=M+(logo?90:0);
 c.fillStyle='#252344';c.font='750 42px system-ui';c.fillText('Kalender Kegiatan',xTitle,61);
 c.fillStyle='#56566c';c.font='500 25px system-ui';c.fillText('Flamboyan 4',xTitle,100);
 const period=range.cells.length===7?fmt(range.first,{day:'numeric',month:'short',year:'numeric'})+' – '+fmt(range.last,{day:'numeric',month:'short',year:'numeric'}):fmt(range.first,{month:'long',year:'numeric'});
 c.textAlign='right';c.fillStyle='#087b40';c.font='700 29px system-ui';c.fillText(period,W-M,80);
 c.fillStyle='#087b40';c.fillRect(M,head,inner,weekday);c.fillStyle='#c62828';c.fillRect(M,head,col,weekday);c.fillStyle='#0968b0';c.fillRect(M+6*col,head,col,weekday);c.textAlign='center';c.fillStyle='#fff';c.font='650 23px system-ui';days.forEach((day,i)=>c.fillText(day,M+col*(i+.5),head+35));c.textAlign='left';
 let y=head+weekday;
 for(let r=0;r<heights.length;r++){
  const height=heights[r];
  for(let k=0;k<7;k++){
   const n=r*7+k,cell=range.cells[n],x=M+k*col;
   c.fillStyle=!cell.inRange?'#f5f6f8':k===0?'#fff8f8':'#fff';c.fillRect(x,y,col,height);c.strokeStyle='#dce0e6';c.lineWidth=1.5;c.strokeRect(x,y,col,height);
   c.fillStyle=!cell.inRange?'#a4a8b0':k===0?'#c33434':'#252344';c.font='700 28px system-ui';c.fillText(String(parse(cell.date).getUTCDate()),x+13,y+34);
   let ey=y+48;
   for(const e of items[n]){
    const [bg,ink]=colors[e.kind]||colors.general,hh=eh(e);c.fillStyle=bg;c.fillRect(x+9,ey,col-18,hh);c.fillStyle=ink;c.font='650 23px system-ui';
    e.lines.forEach((line,j)=>c.fillText(line,x+19,ey+25+j*28));
    if(e.time){c.font='500 20px system-ui';c.fillText(e.time,x+19,ey+25+e.lines.length*28,col-38)}
    ey+=hh+8;
   }
  }y+=height;
 }
 c.fillStyle='#696d7d';c.font='500 20px system-ui';c.fillText('flamboyan4.web.id',M,H-22);return canvas;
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
  if(reset){available=agendaRows(eventsForRange?eventsForRange(range):events).filter(e=>e.date>=range.first&&e.date<=range.last);picked=new Set(available.map(e=>e.key))}
  monthBtn.setAttribute('aria-pressed',String(mode==='month'));weekBtn.setAttribute('aria-pressed',String(mode==='week'));
  period.textContent=mode==='month'?fmt(range.first,{month:'long',year:'numeric'}):fmt(range.first,{day:'numeric',month:'short'})+' – '+fmt(range.last,{day:'numeric',month:'short',year:'numeric'});
  list.replaceChildren();if(!available.length)list.append(el('p','f4-agenda-export-empty','Tidak ada kegiatan pada periode ini.'));
  for(const e of available){const row=el('label','f4-agenda-export-option'),box=el('input');box.type='checkbox';box.checked=picked.has(e.key);const copy=el('span');copy.append(el('strong','',e.title),el('small','',fmt(e.date,{weekday:'short',day:'numeric',month:'short'})+(e.time?' · '+e.time:'')));row.append(box,copy);box.onchange=()=>{if(box.checked)picked.add(e.key);else picked.delete(e.key);sync()};list.append(row)}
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

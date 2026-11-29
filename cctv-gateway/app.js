'use strict';
const $=id=>document.getElementById(id), tiles=new Map();
let permission=null,mode='live',generation=0,ranges=[];
const status=msg=>$('notice').textContent=msg;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const isoDate=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day};
async function api(path,method='GET',body){
 const r=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 if(r.status===204)return {};
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(d.error||'Layanan CCTV belum tersedia.');
 return d;
}
function tile(label,host,showButton=true){
 const el=document.createElement('article');el.className='tile';
 const screen=document.createElement('div');screen.className='screen';
 const video=document.createElement('video');video.controls=true;video.playsInline=true;video.muted=true;
 const message=document.createElement('p');message.textContent='Belum diputar';screen.append(video,message);
 const foot=document.createElement('footer'),title=document.createElement('strong');title.textContent=label;
 const button=document.createElement('button');button.type='button';button.textContent='Putar';foot.append(title,button);if(!showButton)button.hidden=true;
 el.append(screen,foot);host.append(el);
 return {video,message,button,id:null,hls:null,seq:0,busy:false,heartbeat:null};
}
async function stop(t){
 t.seq++;t.busy=false;clearInterval(t.heartbeat);t.heartbeat=null;t.hls?.destroy();t.hls=null;t.video.pause();t.video.removeAttribute('src');t.video.load();t.video.classList.remove('playing');t.message.textContent='Belum diputar';t.button.textContent='Putar';t.button.disabled=false;
 const id=t.id;t.id=null;if(id)try{await api('api/streams/'+id,'DELETE')}catch{}
}
async function start(t,body){
 await stop(t);const seq=++t.seq;t.busy=true;t.message.textContent='Menghubungkan ke DVR…';t.button.textContent='Hentikan';
 try{
  const d=await api('api/streams','POST',body);
  if(seq!==t.seq){try{await api('api/streams/'+d.id,'DELETE')}catch{}return}
  t.id=d.id;
  for(let i=0;i<90;i++){
   if(seq!==t.seq)return;
   const s=await api('api/streams/'+t.id);
   if(s.state==='error')throw Error(s.message||'DVR tidak mengirim video.');
   if(s.state==='ready'){
    if(window.Hls&&Hls.isSupported()){
     t.hls=new Hls(body.mode==='playback'?{startPosition:0,maxBufferLength:12,backBufferLength:8}:{liveSyncDurationCount:2,maxBufferLength:12,backBufferLength:8});
     t.hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal&&seq===t.seq){void stop(t).then(()=>{if(t.seq===seq+1)t.message.textContent='Video terputus. Putar kembali.'})}});
     t.hls.loadSource(s.url);t.hls.attachMedia(t.video);
    }else if(t.video.canPlayType('application/vnd.apple.mpegurl'))t.video.src=s.url;
    else throw Error('Browser tidak mendukung HLS.');
    t.video.classList.add('playing');t.video.play().catch(()=>{});
    // Keep active sessions alive, even during buffering. Server still rechecks authorization.
    t.heartbeat=setInterval(async()=>{if(seq!==t.seq||!t.id)return;try{const d=await api('api/streams/'+t.id);if(d.state==='error'&&seq===t.seq){await stop(t);if(t.seq===seq+1)t.message.textContent=d.message||'Video terputus.'}}catch(e){if(seq===t.seq){await stop(t);if(t.seq===seq+1)t.message.textContent=e.message}}},25000);
    return;
   }
   await wait(1200);
  }
  throw Error('DVR belum merespons.');
 }catch(e){if(seq===t.seq){await stop(t);if(t.seq===seq+1)t.message.textContent=e.message}}
 finally{if(seq===t.seq)t.busy=false}
}
async function stopAll(){await Promise.all([...tiles.values(),record].map(stop))}
const record=tile('Rekaman DVR',$('record'));
record.video.addEventListener('ended',()=>{if(mode==='playback'&&record.id){void stop(record).then(()=>{record.message.textContent='Akhir rekaman yang tersedia. Pilih waktu atau tanggal lain.'})}});
record.button.onclick=()=>{if(record.id||record.busy)void stop(record);else void playRecord()};
for(let ch=1;ch<=7;ch++){
 const t=tile('Kamera '+String(ch).padStart(2,'0'),$('cameras'));tiles.set(ch,t);
 t.button.onclick=()=>{if(!permission)return;if(t.id||t.busy)void stop(t);else void start(t,{mode:'live',channel:ch})};
 $('channel').append(new Option('Kamera '+String(ch).padStart(2,'0'),ch));
}
async function switchMode(next){
 if(next===mode)return;
 generation++;await stopAll();mode=next;$('live').hidden=next!=='live';$('playback').hidden=next!=='playback';$('liveTab').setAttribute('aria-pressed',String(next==='live'));$('playTab').setAttribute('aria-pressed',String(next==='playback'));status('');
}
$('liveTab').onclick=()=>void switchMode('live');$('playTab').onclick=()=>void switchMode('playback');
$('all').onclick=async()=>{const g=++generation;for(const [ch,t] of [...tiles].slice(0,permission.maxStreams)){if(g!==generation||mode!=='live')break;void start(t,{mode:'live',channel:ch});await wait(650)}};
$('stopAll').onclick=()=>{generation++;void stopAll()};
$('date').value=isoDate();$('date').max=isoDate();
function minute(s,day){return Math.min(1440,Math.max(0,(Date.parse(s+'+07:00')-Date.parse(day+'T00:00:00+07:00'))/60000))}
function drawRanges(){
 $('timeline').replaceChildren();$('ranges').replaceChildren();
 for(const r of ranges){
  const a=minute(r.start,$('date').value),b=minute(r.end,$('date').value);if(b<=a)continue;
  const mark=document.createElement('span');mark.style.left=(a/14.4)+'%';mark.style.width=((b-a)/14.4)+'%';$('timeline').append(mark);
  const btn=document.createElement('button');btn.textContent=r.start.slice(11,16)+' – '+r.end.slice(11,16);
  btn.onclick=()=>{$('time').value=r.start.startsWith($('date').value)?r.start.slice(11,16):'00:00';void playRecord()};$('ranges').append(btn);
 }
}
for(const id of ['date','channel'])$(id).onchange=()=>{generation++;ranges=[];drawRanges();void stop(record)};
$('search').onclick=async()=>{
 const g=++generation;$('search').disabled=true;status('Mencari rekaman di DVR…');
 try{const data=await api('api/search','POST',{channel:Number($('channel').value),date:$('date').value});if(g!==generation)return;ranges=data.ranges||[];drawRanges();status(ranges.length?(data.truncated?'Sebagian rentang ditampilkan; daftar mencapai batas SDK.':'Rekaman ditemukan.'):'Tidak ada rekaman yang ditemukan.')}
 catch(e){if(g===generation)status(e.message)}finally{$('search').disabled=false}
};
async function playRecord(){if(!permission?.playback)return;await start(record,{mode:'playback',channel:Number($('channel').value),start:$('date').value+'T'+$('time').value+':00'})}
$('play').onclick=()=>void playRecord();
$('timeline').onclick=e=>{const rect=$('timeline').getBoundingClientRect(),m=Math.max(0,Math.min(1439,Math.floor((e.clientX-rect.left)/rect.width*1440)));$('time').value=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');void playRecord()};
window.addEventListener('pagehide',()=>{generation++;for(const t of [...tiles.values(),record]){clearInterval(t.heartbeat);if(t.id)void fetch('api/streams/'+t.id,{method:'DELETE',credentials:'same-origin',keepalive:true}).catch(()=>{})}});
api('api/me').then(d=>{permission=d;$('playTab').hidden=!d.playback;$('all').disabled=false;$('stopAll').disabled=false;status('Pilih kamera untuk memulai.')}).catch(e=>status(e.message));

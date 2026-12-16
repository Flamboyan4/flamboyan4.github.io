/* The public portal is the authoritative list. Keep legacy links by
 * preserving newest-first ordering and the existing record IDs. */
window.F4PortalRuntime.define("/portal-live/rapat-d1-bridge.js",function(__f4){
 'use strict';
 const dateFormat=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 function dateLabel(raw){
  const value=String(raw||'').slice(0,10);
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime())?dateFormat.format(date):value||'—';
 }
 __f4.readMeetings=async function(){
  const controller=new AbortController();
  const timer=(0,__f4.globals.setTimeout)(()=>controller.abort(),10000);
  try{
   const response=await (0,__f4.globals.fetch)('https://api.flamboyan4.web.id/api/v2/public/portal',{mode:'cors',cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();
   if(data?.ok===false||!Array.isArray(data?.meetings))throw Error('Data rapat belum tersedia');
   return data.meetings.map((row,index)=>({
    id:'rapat-'+(data.meetings.length-index),recordId:row.id||'',
    judul:row.title||'Hasil Rapat Warga',tanggal:dateLabel(row.meeting_on),
    deskripsi:row.summary||'',docUrl:row.document_ref||''
   }));
  }finally{(0,__f4.globals.clearTimeout)(timer)}
 };
});

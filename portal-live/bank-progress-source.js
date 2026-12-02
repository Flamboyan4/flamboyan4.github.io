// Shared public-only progress reader. Independent of profile, gallery and accounting.
const API='https://api.flamboyan4.web.id';
let pending=null;
async function read(path){
 const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),6500);
 try{
  const res=await fetch(API+path,{credentials:'omit',cache:'no-store',signal:ctrl.signal,headers:{Accept:'application/json'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  const data=await res.json();
  if(data.ok===false)throw Error('Data tidak tersedia');
  const rows=data.progress??data.perkembangan;
  if(!Array.isArray(rows))throw Error('Format progres tidak valid');
  return {progress:rows.filter(Boolean).map(x=>({id:x.id,title:x.title||x.judul||'',stage:x.stage||x.tahap||x.langkah||'',status:x.status||'',happened_on:x.happened_on||x.tanggal||'',next_step:x.next_step||x.berikutnya||x.agenda||'',description:x.description||x.keterangan||'',photoUrl:x.photoUrl||x.photo_url||x.foto||''}))};
 }finally{clearTimeout(timer)}
}
export function readBankProgress(){
 if(pending)return pending;
 pending=(async()=>{
  try{return await read('/api/v2/public/bank/progress')}catch{}
  // Both legacy and aggregate endpoints read the same public D1 progress rows.
  const fallback=await Promise.allSettled([read('/api/v2/public/bank'),read('/api/public/progress')]);
  if(fallback[0].status==='fulfilled')return fallback[0].value;
  if(fallback[1].status==='fulfilled')return fallback[1].value;
  throw Error('Perkembangan Bank Sampah belum dapat dimuat');
 })().finally(()=>{pending=null});
 return pending;
}

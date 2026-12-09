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

// The project card consumes public aggregate weight, not an individual statement.
export async function readBankProjectSummary({includeFinance=false}={}){
 const get=async(path,credentials='omit')=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6500);try{const res=await fetch(API+path,{credentials,cache:'no-store',signal:ctrl.signal,headers:{Accept:'application/json'}});if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();if(data.ok===false)throw Error('Data tidak tersedia');return data}finally{clearTimeout(timer)}};
 const [publicResult,reportResult]=await Promise.allSettled([get('/api/v2/public/bank'),includeFinance?get('/api/v2/public/bank/report','include'):Promise.resolve(null)]);
 if(publicResult.status!=='fulfilled'){const old=await readBankProgress();return {...old,summary:null}}
 const data=publicResult.value,o=data.overview,report=reportResult.status==='fulfilled'?reportResult.value?.ringkasan:null;
 const num=v=>v==null||v===''||!Number.isFinite(Number(v))||Number(v)<0?null:Number(v);
 const items=Array.isArray(data.itemWeights)?data.itemWeights.map(x=>({name:String(x.name||'').trim(),beratKg:num(x.beratKg)})).filter(x=>x.name&&x.beratKg>0).sort((a,b)=>b.beratKg-a.beratKg||a.name.localeCompare(b.name,'id')):[];
 const weightKg=num(o?.recordedWeightKg),confirmedKg=num(o?.weighedConfirmedKg),depositCount=num(o?.recordedDeposits);
 const summary=o&&weightKg!==null&&depositCount!==null&&Array.isArray(data.itemWeights)?{weightKg,depositCount,items,pendingWeightKg:confirmedKg===null?null:Math.max(0,Math.round((weightKg-confirmedKg)*1000)/1000),pendingEstimateRp:includeFinance?num(report?.pendingEstimateRp):null}:null;
 const progress=Array.isArray(data.progress)?data.progress:[];
 return {progress,summary};
}

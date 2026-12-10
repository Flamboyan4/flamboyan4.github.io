/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/bank-policy-admin.js",function(__f4){


/* Bank Sampah: global purchase policy kept in the existing Harga Barang screen.
   Only superadmins can save. Server validates immutable future-dated policy. */
(()=>{
 "use strict";
 const $=id=>__f4.globals.document.getElementById(id);
 const el=(tag,cls,text)=>{const x=__f4.globals.document.createElement(tag);if(cls)x.className=cls;if(text!==__f4.globals.undefined)x.textContent=text;return x};
 const endpoint="https://api.flamboyan4.web.id/api/admin/bank/policy";
 const today=()=>new __f4.globals.Date(__f4.globals.Date.now()+7*3600000).toISOString().slice(0,10);
 let loading=false,policyRefresh=null,weighRefresh=null;
 __f4.window.f4BankRefreshSettings=()=>Promise.allSettled([policyRefresh?.(),weighRefresh?.()]);
 async function fetchPolicy(){
  const r=await (0,__f4.globals.fetch)(endpoint,{credentials:"include",cache:"no-store",headers:{Accept:"application/json"}});
  const d=await r.json().catch(()=>({}));
  if(!r.ok||d.ok===false)throw (0,__f4.globals.Error)(d.error||"Gagal memuat aturan harga");
  return d;
 }
 function init(){
  const page=$("pageMaster");
  if(!page||page.classList.contains("hidden")||$("f4BankPolicyCard"))return;
  // Reuse the schedule card's compact overview and single, opt-in editor.
  const card=el("section","f4-bank-policy-card f4-bank-weighing-editor");card.id="f4BankPolicyCard";card.hidden=true;
  const overview=el("div","f4-bank-weighing-overview");
  const header=el("div","f4-bank-policy-head");
  const title=el("h3","f4-bank-weighing-title","Aturan bagi hasil");
  const edit=el("button","f4-bank-weighing-link","Ubah");edit.type="button";edit.setAttribute("aria-expanded","false");
  header.append(title,edit);
  const current=el("div","f4-bank-policy-current");current.id="f4BankPolicyCurrent";
  const shares=el("div","f4-bank-policy-shares"),citizen=el("div","f4-bank-policy-share"),bank=el("div","f4-bank-policy-share");
  const citizenValue=el("strong","","—"),bankValue=el("strong","","—");
  citizen.append(el("small","","Warga"),citizenValue);bank.append(el("small","","Bank Sampah"),bankValue);shares.append(citizen,bank);
  const bar=el("div","f4-bank-policy-bar"),portion=el("span");bar.setAttribute("aria-hidden","true");bar.append(portion);
  const fixed=el("strong","f4-bank-policy-fixed","Harga beli tetap per jenis");fixed.hidden=true;
  current.append(shares,bar,fixed);
  const pending=el("small","f4-bank-weighing-note");pending.hidden=true;
  overview.append(header,current,pending);
  const form=el("form","f4-bank-weighing-form");form.hidden=true;
  const method=el("select");method.name="method";method.required=true;
  method.add(new __f4.globals.Option("Bagi hasil persentase","percentage"));
  method.add(new __f4.globals.Option("Harga beli tetap per jenis","fixed_buy_price"));
  const effective=el("input");effective.type="date";effective.name="effectiveFrom";effective.required=true;
  const pct=el("input");pct.type="number";pct.min="1";pct.max="99";pct.step="1";pct.name="wargaPercent";pct.required=true; pct.inputMode="numeric";
  const group=(name,input)=>{const label=el("label");label.append(el("span","",name),input);return label};
  const pctLabel=group("Warga (%)",pct),shareFields=el("div","f4-bank-policy-fields"),bankPreview=el("div","f4-bank-policy-calculated"),bankPct=el("output");
  bankPreview.append(el("span","","Bank Sampah (%)"),bankPct);shareFields.append(pctLabel,bankPreview);
  const desc=el("p","f4-bank-weighing-note","Hanya berlaku untuk penjualan baru. Data lama tetap.");
  const actions=el("div","f4-bank-weighing-actions"),submit=el("button","f4-bank-weighing-primary","Simpan"),cancel=el("button","f4-bank-weighing-link","Batal");
  submit.type="submit";cancel.type="button";actions.append(submit,cancel);
  const message=el("p","f4-bank-weighing-status");message.id="f4BankPolicyStatus";message.setAttribute("role","status");
  form.append(group("Metode",method),shareFields,group("Berlaku mulai",effective),desc,actions);
  card.append(overview,form,message);
  const settings=$("f4MasterSettings");if(settings)settings.append(card);else page.append(card);
  let active=null;
  const change=()=>{
   const isPercent=method.value==="percentage";shareFields.hidden=!isPercent;pct.required=isPercent;pct.disabled=!isPercent;
   const v=pct.valueAsNumber;bankPct.textContent=Number.isInteger(v)&&v>=1&&v<=99?String(100-v):"—";
  };
  method.onchange=change;pct.oninput=change;
  function toggle(open){
   if(loading)return;
   form.hidden=!open;edit.setAttribute("aria-expanded",String(open));
   edit.textContent=open?"Tutup":"Ubah";
   if(open&&active){method.value=active.method||"percentage";pct.value=String(active.wargaPercent??50);effective.min=today();effective.value=today();change();}
   message.textContent="";
  }
  edit.onclick=()=>toggle(form.hidden);cancel.onclick=()=>toggle(false);
  const render=data=>{
   active=data.current||{};const isPercent=active.method!=="fixed_buy_price",v=Number(active.wargaPercent??50);
   shares.hidden=bar.hidden=!isPercent;fixed.hidden=isPercent;
   citizenValue.textContent=v+"%";bankValue.textContent=(100-v)+"%";portion.style.width=Math.max(0,Math.min(100,v))+"%";
   const future=(data.versions||[]).filter(x=>x.effectiveFrom>today()).sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom));
   pending.hidden=!future.length;
   if(future.length){const next=future[0],date=new __f4.globals.Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new __f4.globals.Date(next.effectiveFrom+"T00:00:00Z"));
    pending.textContent="Mulai "+date+": "+(next.method==="fixed_buy_price"?"harga beli tetap":next.wargaPercent+"% warga · "+(100-next.wargaPercent)+"% bank")+(future.length>1?" (+"+(future.length-1)+" aturan)":"");}
  };
  async function load(){
   const data=await fetchPolicy();
   if(!card.isConnected||page.classList.contains("hidden")||data.canEdit!==true){card.remove();return false;}
   if(!loading&&!form.hidden)return true;
   render(data);card.hidden=false;if(!loading)message.textContent='';return true;
  }
  form.onsubmit=async event=>{
   event.preventDefault();if(loading||form.hidden)return;
   const payload={method:method.value,effectiveFrom:effective.value,wargaPercent:method.value==="percentage"?pct.valueAsNumber:50};
   if(!await (await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).confirmDialog("Aturan baru berlaku untuk penjualan yang disiapkan setelah tanggal efektif. Data sah lama tidak berubah. Simpan?"))return;
   if(loading||!card.isConnected)return;
   loading=true;submit.disabled=edit.disabled=cancel.disabled=true;message.textContent="Menyimpan aturan…";
   let committed=false;
   try{
    const r=await (0,__f4.globals.fetch)(endpoint,{method:"POST",credentials:"include",cache:"no-store",headers:{"content-type":"application/json"},body:__f4.globals.JSON.stringify(payload)});
    const result=await r.json().catch(()=>({}));
    if(!r.ok||result.ok===false)throw (0,__f4.globals.Error)(result.error||"Tidak dapat menyimpan");
    committed=true;
    if(await load()){form.hidden=true;edit.textContent="Ubah";edit.setAttribute("aria-expanded","false");message.textContent=result.duplicate?"Aturan sudah tercatat.":"Aturan tersimpan.";}
   }catch(e){message.textContent=committed?"Aturan tersimpan. Muat ulang untuk memperbarui ringkasan.":e.message||"Gagal menyimpan aturan."}
   finally{loading=false;submit.disabled=edit.disabled=cancel.disabled=false}
  };
  policyRefresh=async()=>{if(!card.isConnected||!form.hidden||loading)return;try{await load()}catch{message.textContent='Data terakhir ditampilkan. Gagal memperbarui aturan.';const retry=el('button','f4-bank-weighing-link','Coba lagi');retry.type='button';retry.onclick=policyRefresh;message.append(retry)}};
  load().catch(()=>card.remove());
 }

 function initWeighing(){
  const page=$("pageMaster");
  if(!page||page.classList.contains("hidden")||$("f4BankWeighingCard"))return;
  const card=el("section","f4-bank-weighing-editor");card.id="f4BankWeighingCard";card.hidden=true;
  const head=el("div","f4-bank-weighing-header"),mark=el("span","f4-bank-weighing-icon");
  mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18m5 5h2m4 0h2"/></svg>';
  const copy=el("div","f4-bank-weighing-copy"),next=el("strong","","Memuat jadwal…");
  copy.append(el("small","","Penimbangan berikutnya"),next);head.append(mark,copy);
  const button=(label,cls="f4-bank-weighing-link")=>{const node=el("button",cls,label);node.type="button";return node};
  const changeDate=button("Ubah jadwal","f4-bank-weighing-primary");changeDate.disabled=true;
  const routineRow=el("div","f4-bank-weighing-routine"),routineCopy=el("div"),routineValue=el("strong","","Memuat jadwal…"),editRoutine=button("Ubah");
  editRoutine.disabled=true;routineCopy.append(el("small","","Jadwal rutin"),routineValue);routineRow.append(routineCopy,editRoutine);
  const headerLabel=el("h3","f4-bank-weighing-title","Jadwal penimbangan");
  const top=el("div","f4-bank-weighing-overview");top.append(headerLabel,head,changeDate,routineRow);
  const endpoint="https://api.flamboyan4.web.id";
  const labels={1:"pertama",2:"kedua",3:"ketiga",4:"keempat","-1":"terakhir"};
  const dayNames=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
  const parse=raw=>new __f4.globals.Date(raw+"T00:00:00Z");
  const fmt=raw=>{const d=parse(raw||"");return __f4.globals.Number.isFinite(d.getTime())?new __f4.globals.Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(d):"Belum tersedia"};
  const labeled=(name,input)=>{const row=el("label");row.append(el("span","",name),input);return row};
  const opt=(label,value)=>new __f4.globals.Option(label,value);
  const form=el("form","f4-bank-weighing-form");form.hidden=true;
  const pattern=el("select");pattern.setAttribute("aria-label","Jadwal rutin");
  for(const k of [1,2,3,4,-1])pattern.add(opt("Minggu "+labels[k]+" setiap bulan","monthly:"+k));
  pattern.add(opt("Setiap Minggu","weekly"));pattern.add(opt("Setiap 2 minggu, hari Minggu","biweekly"));
  const anchor=el("input");anchor.type="date";anchor.value=today();
  const anchorRow=labeled("Minggu pertama penimbangan",anchor);
  const preview=el("small","f4-bank-weighing-note");
  const formStatus=el("p","f4-bank-weighing-status");formStatus.setAttribute("role","status");
  const actions=el("div","f4-bank-weighing-actions"),save=button("Simpan","f4-bank-weighing-primary"),close=button("Batal");
  save.type="submit";actions.append(save,close);form.append(labeled("Pola penimbangan",pattern),anchorRow,preview,actions,formStatus);
  const exceptionForm=el("form","f4-bank-weighing-form");exceptionForm.hidden=true;
  const action=el("select");[["move","Pindahkan jadwal"],["cancel","Batalkan jadwal"],["add","Tambah penimbangan"],["restore","Kembalikan ke jadwal rutin"]].forEach(([v,t])=>action.add(opt(t,v)));
  const target=el("select"),newDate=el("input");newDate.type="date";newDate.min=today();
  const targetRow=labeled("Jadwal penimbangan",target),dateRow=labeled("Tanggal baru",newDate);
  const exceptionStatus=el("p","f4-bank-weighing-status");exceptionStatus.setAttribute("role","status");
  const exActions=el("div","f4-bank-weighing-actions"),exSave=button("Simpan","f4-bank-weighing-primary"),exClose=button("Batal");exSave.type="submit";exActions.append(exSave,exClose);
  exceptionForm.append(labeled("Tindakan",action),targetRow,dateRow,exActions,exceptionStatus);
  const changes=el("div","f4-bank-weighing-changes");changes.hidden=true;
  card.append(top,form,exceptionForm,changes);const settings=$("f4MasterSettings");if(settings)settings.append(card);else page.append(card);
  let loaded=null,busy=false;
  function show(which){
   form.hidden=which!=="routine";exceptionForm.hidden=which!=="exception";
   editRoutine.setAttribute("aria-expanded",String(!form.hidden));changeDate.setAttribute("aria-expanded",String(!exceptionForm.hidden));
  }
  close.onclick=exClose.onclick=()=>show("");
  function routineLabel(data){
   if(data.frequency==="monthly")return data.weekOfMonth?"Minggu "+labels[data.weekOfMonth]+" setiap bulan":"Tanggal "+data.dayOfMonth+" (aturan lama)";
   return data.frequency==="biweekly"?"Setiap 2 minggu, "+dayNames[data.weekday]:"Setiap "+dayNames[data.weekday];
  }
  function syncPattern(){
   if(!loaded)return;
   if(loaded.frequency==="monthly"){
    const d=parse(loaded.nextRoutineOccurrence||loaded.nextOccurrence||today());
    const k=loaded.weekOfMonth||Math.min(4,Math.ceil(d.getUTCDate()/7));
    pattern.value="monthly:"+k;
   }else pattern.value=loaded.frequency==="biweekly"?"biweekly":"weekly";
   if(loaded.anchorDate)anchor.value=loaded.anchorDate;
   else {const d=parse(today());d.setUTCDate(d.getUTCDate()+(7-d.getUTCDay())%7);anchor.value=d.toISOString().slice(0,10);}
   updatePreview();
  }
  function updatePreview(){
   anchorRow.hidden=pattern.value!=="biweekly";anchor.required=!anchorRow.hidden;
   const now=parse(today());let d=new __f4.globals.Date(now);
   if(pattern.value.startsWith("monthly:")){
    const k=Number(pattern.value.split(":")[1]),month=(y,m)=>{
     const first=new __f4.globals.Date(__f4.globals.Date.UTC(y,m,1)),last=new __f4.globals.Date(__f4.globals.Date.UTC(y,m+1,0));
     return k===-1?new __f4.globals.Date(__f4.globals.Date.UTC(y,m,last.getUTCDate()-last.getUTCDay())):new __f4.globals.Date(__f4.globals.Date.UTC(y,m,1+(7-first.getUTCDay())%7+7*(k-1)));
    };
    d=month(now.getUTCFullYear(),now.getUTCMonth());if(d<now)d=month(now.getUTCFullYear(),now.getUTCMonth()+1);
   }else if(pattern.value==="biweekly"){
    const start=parse(anchor.value);
    if(!__f4.globals.Number.isFinite(start.getTime())||start.getUTCDay()!==0){preview.textContent="Pilih tanggal hari Minggu.";save.disabled=true;return;}
    d=new __f4.globals.Date(start.getTime()+Math.max(0,Math.ceil((now-start)/(14*86400000)))*14*86400000);
   }else d.setUTCDate(d.getUTCDate()+(7-d.getUTCDay())%7);
   preview.textContent="Berikutnya: "+fmt(d.toISOString().slice(0,10));
   save.disabled=busy||!loaded||(pattern.value.startsWith("monthly:")&&loaded.supportsMonthlyWeekday!==true);
  }
  pattern.onchange=anchor.onchange=updatePreview;
  function refreshException(){
   if(!loaded)return;
   const mode=action.value,previous=target.value,items=loaded.exceptions||[];
   target.replaceChildren();
   if(mode==="restore"){
    for(const e of items)target.add(opt(e.action==="add"?"Tambahan: "+fmt(e.date):e.action==="move"?fmt(e.originalDate)+" → "+fmt(e.date):fmt(e.originalDate)+" (batal)",(e.action==="add"?"add":"routine")+"|"+e.originalDate));
   }else if(mode!=="add"){
    const dates=[...new Set([...(loaded.routineOccurrences||[]),...items.filter(e=>e.action!=="add").map(e=>e.originalDate)])].sort();
    for(const date of dates){const e=items.find(v=>v.action!=="add"&&v.originalDate===date);target.add(opt(e?.action==="move"?fmt(e.date)+" (dipindah)":fmt(date)+(e?.action==="cancel"?" (batal)":""),date));}
   }
   if([...target.options].some(o=>o.value===previous))target.value=previous;
   else if(mode!=="restore"&&[...target.options].some(o=>o.value===loaded.nextRoutineOccurrence))target.value=loaded.nextRoutineOccurrence;
   targetRow.hidden=mode==="add";target.required=!targetRow.hidden;
   dateRow.hidden=mode==="cancel"||mode==="restore";newDate.required=!dateRow.hidden;
   newDate.max=loaded.scheduleThrough||"";
   if(!newDate.value)newDate.value=loaded.nextOccurrence||today();
   exSave.disabled=busy||!loaded.supportsExceptions||(mode!=="add"&&!target.value);
  }
  action.onchange=refreshException;target.onchange=()=>{exSave.disabled=busy||(!target.value&&action.value!=="add")};
  function render(data){
   loaded=data;next.textContent=fmt(data.nextOccurrence);routineValue.textContent=routineLabel(data);
   changeDate.disabled=!data.supportsExceptions||busy;editRoutine.disabled=busy;
   changes.replaceChildren();
   const items=data.exceptions||[];
   changes.hidden=!items.length;
   if(items.length){
    const count=el("small","",items.length+" perubahan jadwal aktif");
    const link=button("Lihat");link.onclick=()=>{action.value="restore";refreshException();show("exception")};changes.append(count,link);
   }
   syncPattern();refreshException();
  }
  editRoutine.onclick=()=>{if(!form.hidden){show("");return;}syncPattern();formStatus.textContent="";show("routine")};
  changeDate.onclick=()=>{if(!exceptionForm.hidden){show("");return;}action.value="move";newDate.value=loaded.nextOccurrence||today();refreshException();exceptionStatus.textContent="";show("exception")};
  async function post(payload){
   const response=await (0,__f4.globals.fetch)(endpoint+"/api/superadmin/bank/weighing-schedule",{method:"POST",credentials:"include",cache:"no-store",headers:{"Content-Type":"application/json"},body:__f4.globals.JSON.stringify(payload)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.ok===false)throw (0,__f4.globals.Error)(result.error||"Gagal menyimpan jadwal");
   return result;
  }
  form.onsubmit=async event=>{
   event.preventDefault();if(busy||save.disabled)return;
   const value=pattern.value,payload={frequency:value.startsWith("monthly:")?"monthly":value,weekday:0};
   if(payload.frequency==="monthly")payload.weekOfMonth=Number(value.split(":")[1]);
   if(payload.frequency==="biweekly")payload.anchorDate=anchor.value;
   busy=true;save.disabled=changeDate.disabled=editRoutine.disabled=true;formStatus.textContent="Menyimpan…";
   try{const data=await post(payload);if(data.frequency!==payload.frequency||(payload.frequency==="monthly"&&data.weekOfMonth!==payload.weekOfMonth))throw Error("Server belum mengonfirmasi aturan baru.");busy=false;render(data);show("");}
   catch(e){formStatus.textContent=e.message||"Gagal menyimpan.";}
   finally{busy=false;changeDate.disabled=!loaded?.supportsExceptions;editRoutine.disabled=false;updatePreview();}
  };
  exceptionForm.onsubmit=async event=>{
   event.preventDefault();if(busy||exSave.disabled)return;
   const mode=action.value,payload={action:mode};
   if(mode==="restore"){const [kind,date]=target.value.split("|");payload.kind=kind;payload.originalDate=date;}
   else if(mode!=="add")payload.originalDate=target.value;
   if(mode==="move"||mode==="add")payload.date=newDate.value;
   busy=true;exSave.disabled=changeDate.disabled=editRoutine.disabled=true;exceptionStatus.textContent="Menyimpan…";
   try{const data=await post(payload);if(!data.supportsExceptions)throw Error("Server belum mengonfirmasi perubahan.");busy=false;render(data);show("");}
   catch(e){exceptionStatus.textContent=e.message||"Gagal menyimpan.";}
   finally{busy=false;changeDate.disabled=!loaded?.supportsExceptions;editRoutine.disabled=false;refreshException();}
  };
  const loadSchedule=async()=>{
   try{
    const privileges=await fetchPolicy();if(privileges.canEdit!==true){card.remove();return;}
    const response=await (0,__f4.globals.fetch)(endpoint+"/api/public/bank/weighing-schedule",{credentials:"include",cache:"no-store"});
    const data=await response.json().catch(()=>({}));if(!response.ok||data.ok===false)throw Error(data.error||"Gagal memuat jadwal.");
    if(!card.isConnected||busy||!form.hidden||!exceptionForm.hidden)return;card.hidden=false;card.querySelector('[data-bank-read-retry]')?.remove();render(data);
   }catch(e){if(!card.isConnected)return;card.hidden=false;if(!loaded){next.textContent='Jadwal belum tersedia';routineValue.textContent='Gagal memuat jadwal.';}const old=card.querySelector('[data-bank-read-retry]');old?.remove();const row=el('div','f4-bank-read-retry');row.dataset.bankReadRetry='1';row.append(el('span','',loaded?'Data terakhir ditampilkan.':'Gagal memuat jadwal.'),button('Coba lagi'));row.lastChild.onclick=loadSchedule;card.append(row);}
  };
  weighRefresh=async()=>{if(card.isConnected&&!busy&&form.hidden&&exceptionForm.hidden){await loadSchedule();}};
  loadSchedule();
 }

 function bind(){
  const page=$("pageMaster");if(!page)return;
  // Do not query privileged permissions while the visitor is still a guest.
  // Re-check after each visit so account switching never reuses prior privileges.
  new __f4.globals.MutationObserver(()=>{
   if(page.classList.contains("hidden")){$("f4BankPolicyCard")?.remove();$("f4BankWeighingCard")?.remove();}
   else {initWeighing();init();}
  }).observe(page,{attributes:true,attributeFilter:["class"]});
  initWeighing();init();
 }
 if(__f4.globals.document.readyState==="loading")__f4.globals.document.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();

});

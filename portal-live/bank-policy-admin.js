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
 let loading=false;
 async function fetchPolicy(){
  const r=await (0,__f4.globals.fetch)(endpoint,{credentials:"include",cache:"no-store",headers:{Accept:"application/json"}});
  const d=await r.json().catch(()=>({}));
  if(!r.ok||d.ok===false)throw (0,__f4.globals.Error)(d.error||"Gagal memuat aturan harga");
  return d;
 }
 function init(){
  const page=$("pageMaster");
  if(!page||page.classList.contains("hidden")||$("f4BankPolicyCard"))return;
  // Permission is verified by the API before showing the policy editor.
  const card=el("details","f4-bank-policy-card");card.id="f4BankPolicyCard";card.hidden=true;
  const head=el("summary","f4-bank-policy-summary");
  const title=el("strong","","Aturan bagi hasil");
  const current=el("span","f4-bank-policy-current","Memuat aturan...");current.id="f4BankPolicyCurrent";
  const arrow=el("span","f4-bank-settings-chevron");arrow.setAttribute("aria-hidden","true");
  arrow.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>';
  head.append(title,current,arrow);
  const desc=el("p","f4-bank-policy-desc","Perubahan hanya untuk transaksi berikutnya.");
  const form=el("form","f4-bank-policy-form");
  const method=el("select");method.name="method";method.required=true;
  method.add(new __f4.globals.Option("Bagi hasil persentase","percentage"));
  method.add(new __f4.globals.Option("Harga beli tetap per jenis","fixed_buy_price"));
  const effective=el("input");effective.type="date";effective.min=today();effective.value=today();effective.name="effectiveFrom";effective.required=true;
  const pct=el("input");pct.type="number";pct.min="1";pct.max="99";pct.step="1";pct.value="50";pct.name="wargaPercent";pct.required=true;
  const group=(name,input)=>{const label=el("label");label.append(el("span","",name),input);return label};
  const pctLabel=group("Hak warga (%)",pct);
  const change=()=>{pctLabel.hidden=method.value!=="percentage";pct.required=method.value==="percentage"};
  method.onchange=change;change();
  form.append(group("Metode",method),group("Berlaku mulai",effective),pctLabel);
  const submit=el("button","f4-bank-gold-action","Simpan aturan");
  submit.type="submit";form.append(submit);
  const message=el("p","f4-bank-policy-status","");message.id="f4BankPolicyStatus";message.setAttribute("role","status");
  card.append(head,desc,form,message);
  const settings=$("f4MasterSettings");if(settings)settings.append(card);else page.append(card);
  form.onsubmit=async event=>{
   event.preventDefault();if(loading)return;
   if(!await (await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).confirmDialog("Aturan baru berlaku untuk penjualan yang disiapkan setelah tanggal efektif. Data sah lama tidak berubah. Simpan?"))return;
   const payload={method:method.value,effectiveFrom:effective.value,wargaPercent:method.value==="percentage"?(0,__f4.globals.Number)(pct.value):50};
   loading=true;submit.disabled=true;message.textContent="Menyimpan versi kebijakan...";
   try{
    const r=await (0,__f4.globals.fetch)(endpoint,{method:"POST",credentials:"include",cache:"no-store",headers:{"content-type":"application/json"},body:__f4.globals.JSON.stringify(payload)});
    const result=await r.json().catch(()=>({}));
    if(!r.ok||result.ok===false)throw (0,__f4.globals.Error)(result.error||"Tidak dapat menyimpan");
    message.textContent=result.duplicate?"Tanggal aturan ini sudah tercatat.":"Versi aturan baru tersimpan. Setoran dan penjualan lama tidak dihitung ulang.";
    await load();
   }catch(e){message.textContent=e.message||"Gagal menyimpan aturan."}
   finally{loading=false;submit.disabled=false}
  };
  const load=async()=>{
   try{
    const data=await fetchPolicy(),active=data.current||{};
    if(!card.isConnected||page.classList.contains("hidden")){card.remove();return;}
    if(data.canEdit!==true){card.remove();return;}
    card.hidden=false;
    form.hidden=false;
    desc.textContent="Perubahan hanya berlaku untuk penjualan berikutnya. Data lama tetap.";
    current.textContent=active.method==="fixed_buy_price"?"Harga beli tetap":(active.wargaPercent??50)+"% warga · "+(100-(active.wargaPercent??50))+"% bank";
    if(!form.dataset.initialized){
     method.value=active.method||"percentage";pct.value=(0,__f4.globals.String)(active.wargaPercent??50);change();form.dataset.initialized="1";
    }
   }catch(e){
    // No privileged controls may leak through the Admin interface on API failure.
    card.remove();
   }
  };
  load();
 }

 function initWeighing(){
  const page=$("pageMaster");
  if(!page||page.classList.contains("hidden")||$("f4BankWeighingCard"))return;
  const card=el("details","f4-bank-weighing-editor");card.id="f4BankWeighingCard";card.hidden=true;
  const heading=el("summary","f4-bank-weighing-summary");
  const title=el("strong","","Jadwal penimbangan"),next=el("small","f4-bank-weighing-next","Memuat jadwal…");
  const scheduleArrow=el("span","f4-bank-settings-chevron");scheduleArrow.setAttribute("aria-hidden","true");
  scheduleArrow.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>';
  heading.append(title,next,scheduleArrow);
  const form=el("form","f4-bank-weighing-form");
  const freq=el("select");
  [["weekly","Setiap minggu"],["biweekly","Setiap 2 minggu"],["monthly","Setiap bulan"]].forEach(([value,label])=>freq.add(new __f4.globals.Option(label,value)));
  const weekday=el("select");
  ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"].forEach((name,i)=>weekday.add(new __f4.globals.Option(name,(0,__f4.globals.String)(i))));
  const anchor=el("input");anchor.type="date";anchor.value=today();
  const dayOfMonth=el("select");for(let n=1;n<=31;n++)dayOfMonth.add(new __f4.globals.Option("Tanggal "+n,(0,__f4.globals.String)(n)));
  const labeled=(label,input)=>{const node=el("label");node.append(el("span","",label),input);return node;};
  const freqRow=labeled("Frekuensi",freq),dayRow=labeled("Hari penimbangan",weekday);
  const anchorRow=labeled("Tanggal pertama",anchor),monthRow=labeled("Tanggal bulanan",dayOfMonth);
  anchorRow.classList.add("f4-bank-weighing-anchor");monthRow.classList.add("f4-bank-weighing-monthly");
  const preview=el("p","f4-bank-weighing-preview","Memuat jadwal…");
  const status=el("p","f4-bank-weighing-status","");
  status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const save=el("button","f4-bank-gold-action","Simpan jadwal rutin");
  save.type="submit";save.disabled=true;
  form.append(freqRow,dayRow,anchorRow,monthRow,preview,save,status);
  const routineTitle=el("strong","f4-bank-weighing-section-title","Jadwal rutin");
  form.prepend(routineTitle);
  const exceptionBox=el("details","f4-bank-weighing-exceptions");
  const exceptionHead=el("summary","","Ubah jadwal tertentu");
  const exceptionForm=el("form","f4-bank-weighing-form");
  const action=el("select");
  [["move","Pindahkan jadwal"],["cancel","Batalkan jadwal"],["add","Tambah jadwal"],["restore","Kembalikan jadwal"]].forEach(([v,t])=>action.add(new __f4.globals.Option(t,v)));
  const target=el("select"),newDate=el("input");newDate.type="date";newDate.min=today();
  const actionRow=labeled("Tindakan",action),targetRow=labeled("Jadwal yang diubah",target),newRow=labeled("Tanggal baru",newDate);
  actionRow.classList.add("f4-bank-weighing-full");targetRow.classList.add("f4-bank-weighing-full");newRow.classList.add("f4-bank-weighing-full");
  const exceptionNote=el("p","f4-bank-weighing-note","Perubahan hanya untuk tanggal yang dipilih. Jadwal rutin tidak berubah.");
  const exceptionStatus=el("p","f4-bank-weighing-status");exceptionStatus.setAttribute("role","status");
  const exceptionSave=el("button","f4-bank-gold-action","Simpan perubahan");exceptionSave.type="submit";exceptionSave.disabled=true;
  const changedList=el("div","f4-bank-weighing-changes");
  exceptionForm.append(exceptionNote,actionRow,targetRow,newRow,exceptionSave,exceptionStatus,changedList);
  exceptionBox.append(exceptionHead,exceptionForm);exceptionBox.hidden=true;
  card.append(heading,form,exceptionBox);const settings=$("f4MasterSettings");if(settings)settings.append(card);else page.append(card);
  const endpoint="https://api.flamboyan4.web.id";
  let loaded=null,busy=false,supportsRecurrence=false;
  const parseDay=raw=>new __f4.globals.Date(raw+"T00:00:00Z");
  const fmt=date=>new __f4.globals.Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(date);
  function dateLabel(raw){const d=parseDay(raw||"");return __f4.globals.Number.isFinite(d.getTime())?fmt(d):"Belum tersedia"}
  function calculate(){
   dayRow.hidden=freq.value==="monthly";
   anchorRow.hidden=freq.value!=="biweekly";
   monthRow.hidden=freq.value!=="monthly";
   const now=parseDay(today());let date=new __f4.globals.Date(now);
   if(freq.value==="weekly"){
    date.setUTCDate(date.getUTCDate()+((0,__f4.globals.Number)(weekday.value)-date.getUTCDay()+7)%7);
   }else if(freq.value==="biweekly"){
    const start=parseDay(anchor.value);
    if(!__f4.globals.Number.isFinite(start.getTime())){preview.textContent="Pilih tanggal pertama yang valid.";next.textContent="Atur tanggal";return;}
    const diff=__f4.globals.Math.ceil((now-start)/86400000),cycles=__f4.globals.Math.max(0,__f4.globals.Math.ceil(diff/14));
    date=new __f4.globals.Date(start);date.setUTCDate(start.getUTCDate()+cycles*14);
    if(anchor.value)weekday.value=(0,__f4.globals.String)(start.getUTCDay());
   }else{
    const target=(0,__f4.globals.Number)(dayOfMonth.value),y=date.getUTCFullYear(),m=date.getUTCMonth();
    date=new __f4.globals.Date(__f4.globals.Date.UTC(y,m,__f4.globals.Math.min(target,new __f4.globals.Date(__f4.globals.Date.UTC(y,m+1,0)).getUTCDate())));
    if(date<now){
     date=new __f4.globals.Date(__f4.globals.Date.UTC(y,m+1,__f4.globals.Math.min(target,new __f4.globals.Date(__f4.globals.Date.UTC(y,m+2,0)).getUTCDate())));
    }
   }
   preview.textContent="Jadwal rutin berikutnya: "+fmt(date);
  }
  function refresh(){
   calculate();
   // Legacy Worker currently only persists weekday. Never claim a recurrence was saved
   // without explicit confirmation of the enhanced server contract.
   const safe=freq.value==="weekly"||supportsRecurrence;
   save.disabled=busy||!loaded||!safe;
   exceptionSave.disabled=busy||!loaded?.supportsExceptions||(action.value!=="add"&&!target.value);
   if(!safe)status.textContent="Pilihan ini perlu dukungan API jadwal baru sebelum bisa disimpan.";
   else if(status.textContent.startsWith("Pilihan ini perlu"))status.textContent="";
  }
  [freq,weekday,anchor,dayOfMonth].forEach(input=>input.addEventListener("change",refresh));
  function refreshExceptions(){
   const enabled=loaded?.supportsExceptions===true;
   exceptionBox.hidden=!enabled;
   if(!enabled)return;
   const prior=target.value,mode=action.value,changes=loaded.exceptions||[];
   target.replaceChildren();
   if(mode==="restore"){
    for(const e of changes){const label=e.action==="add"?"Tambahan: "+dateLabel(e.date):e.action==="move"?dateLabel(e.originalDate)+" → "+dateLabel(e.date):dateLabel(e.originalDate)+" (dibatalkan)";
     target.add(new __f4.globals.Option(label,(e.action==="add"?"add":"routine")+"|"+e.originalDate));}
   }else if(mode!=="add"){
    const dates=[...new Set([...(loaded.routineOccurrences||[]),...changes.filter(e=>e.action!=="add").map(e=>e.originalDate)])].sort();
    for(const date of dates){const e=changes.find(v=>v.action!=="add"&&v.originalDate===date);target.add(new __f4.globals.Option(dateLabel(date)+(e?.action==="move"?" → "+dateLabel(e.date):e?.action==="cancel"?" (dibatalkan)":""),date));}
   }
   if([...target.options].some(o=>o.value===prior))target.value=prior;
   targetRow.hidden=mode==="add";target.required=mode!=="add";
   newRow.hidden=mode==="cancel"||mode==="restore";newDate.required=!newRow.hidden;newDate.max=loaded.scheduleThrough||"";
   if(!newDate.value)newDate.value=today();
   changedList.replaceChildren();
   if(changes.length){changedList.append(el("strong","","Perubahan aktif"));for(const e of changes)changedList.append(el("small","",e.action==="add"?"Tambahan: "+dateLabel(e.date):e.action==="move"?dateLabel(e.originalDate)+" → "+dateLabel(e.date):dateLabel(e.originalDate)+" · Dibatalkan"));}
   changedList.hidden=!changes.length;refresh();
  }
  action.addEventListener("change",refreshExceptions);target.addEventListener("change",refresh);
  exceptionForm.addEventListener("submit",async event=>{
   event.preventDefault();if(exceptionSave.disabled||busy)return;
   const mode=action.value,payload={action:mode};
   if(mode==="restore"){const [kind,date]=target.value.split("|");payload.kind=kind;payload.originalDate=date;}
   else if(mode!=="add")payload.originalDate=target.value;
   if(mode==="move"||mode==="add")payload.date=newDate.value;
   if(!await (await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).confirmDialog("Simpan perubahan tanggal penimbangan ini? Jadwal rutin tetap."))return;
   busy=true;refresh();exceptionStatus.textContent="Menyimpan perubahan...";
   try{
    const response=await (0,__f4.globals.fetch)(endpoint+"/api/superadmin/bank/weighing-schedule",{method:"POST",credentials:"include",cache:"no-store",headers:{"Content-Type":"application/json"},body:__f4.globals.JSON.stringify(payload)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||result.ok===false||result.supportsExceptions!==true)throw (0,__f4.globals.Error)(result.error||"Server belum mengonfirmasi perubahan jadwal.");
    loaded=result;next.textContent=dateLabel(result.nextOccurrence);refreshExceptions();exceptionStatus.textContent="Perubahan tersimpan. Jadwal rutin tetap.";
   }catch(error){exceptionStatus.textContent="Gagal menyimpan: "+(error.message||error);}
   finally{busy=false;refresh();}
  });
  async function load(){
   busy=true;refresh();
   try{
    const privileges=await fetchPolicy();
    if(privileges.canEdit!==true){card.remove();return;}
    const response=await (0,__f4.globals.fetch)(endpoint+"/api/public/bank/weighing-schedule",{credentials:"include",cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok===false||!__f4.globals.Number.isInteger(data.weekday))throw (0,__f4.globals.Error)(data.error||"Gagal memuat jadwal");
    loaded=data;
    supportsRecurrence=data.supportsRecurrence===true||data.schemaVersion>=2;
    freq.value=["weekly","biweekly","monthly"].includes(data.frequency)?data.frequency:"weekly";
    weekday.value=(0,__f4.globals.String)(data.weekday);
    if(data.anchorDate)anchor.value=data.anchorDate;
    if(data.dayOfMonth)dayOfMonth.value=(0,__f4.globals.String)(data.dayOfMonth);
    next.textContent=dateLabel(data.nextOccurrence);card.hidden=false;status.textContent="";refreshExceptions();
   }catch(error){
    card.hidden=false;loaded=null;
    status.textContent="Gagal memuat jadwal: "+(error.message||error);
   }finally{busy=false;refresh();}
  }
  form.addEventListener("submit",async event=>{
   event.preventDefault();if(save.disabled||busy)return;
   const payload={weekday:(0,__f4.globals.Number)(weekday.value)};
   if(freq.value!=="weekly"){
    if(!supportsRecurrence)return;
    payload.frequency=freq.value;
    if(freq.value==="biweekly")payload.anchorDate=anchor.value;
    if(freq.value==="monthly")payload.dayOfMonth=(0,__f4.globals.Number)(dayOfMonth.value);
   }else if(supportsRecurrence)payload.frequency="weekly";
   busy=true;refresh();status.textContent="Menyimpan jadwal…";
   try{
    const response=await (0,__f4.globals.fetch)(endpoint+"/api/superadmin/bank/weighing-schedule",{
     method:"POST",credentials:"include",cache:"no-store",
     headers:{"Content-Type":"application/json"},body:__f4.globals.JSON.stringify(payload)
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok||result.ok===false)throw (0,__f4.globals.Error)(result.error||"Gagal menyimpan jadwal");
    if(freq.value!=="weekly"&&result.frequency!==freq.value)
     throw (0,__f4.globals.Error)("Server belum mengonfirmasi frekuensi baru. Jadwal tidak dianggap tersimpan.");
    loaded=result;next.textContent=dateLabel(result.nextOccurrence);refreshExceptions();status.textContent="Jadwal rutin tersimpan.";
   }catch(error){status.textContent="Gagal menyimpan: "+(error.message||error);}
   finally{busy=false;refresh();}
  });
  load();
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

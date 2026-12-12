/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/treasury-center.js",function(__f4){


// Pusat Keuangan Flamboyan 4 — hanya Superadmin, tidak memodifikasi modul sumber.
(()=>{
"use strict";
const API="https://api.flamboyan4.web.id/api/v2/admin/treasury";
const askConfirm=message=>__f4.window.f4UiDialog.confirm(message);
const askPrompt=(message,initial)=>__f4.window.f4UiDialog.prompt(message,initial);
const showMessage=message=>{void __f4.window.f4UiDialog.alert(message)};
const root=__f4.globals.document.getElementById("f4-account-page");
if(!root)return;
const main=root.querySelector("main");
const rp=n=>"Rp"+__f4.globals.Math.round((0,__f4.globals.Number)(n)||0).toLocaleString("id-ID");
const today=()=>{const d=new __f4.globals.Date();return new __f4.globals.Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const el=(tag,content,cls)=>{const node=__f4.globals.document.createElement(tag);if(content!==__f4.globals.undefined)node.textContent=(0,__f4.globals.String)(content);if(cls)node.className=cls;return node};
/* Real, accessible SVG icons for treasury controls (not font characters). */
function tcSvgIcon(name){
 const paths={'chevron-left':'m15 18-6-6 6-6','chevron-right':'m9 18 6-6-6-6'};
 const d=paths[name];if(!d)throw (0,__f4.globals.Error)('Unknown treasury SVG icon');
 const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','18');svg.setAttribute('height','18');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
 svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');
 svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 const path=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d',d);svg.append(path);return svg;
}
const append=(parent,...items)=>{parent.append(...items);return parent};
const amount=(balances,fund,location)=>(0,__f4.globals.Number)(balances.find(x=>x.fund_id===fund&&x.location_id===location)?.amount_rp||0);
const kindLabels={opening:"Saldo awal",incoming:"Dana masuk",outgoing:"Dana keluar",move:"Pindah tempat",allocation:"Pindah pos"};
let current=null;
let activeView="saldo";
let manageOpen=null;
function showTreasuryNotice(message){
 // Notifikasi hanya pada tindakan pengesahan, tidak tersimpan dan tidak ditampilkan ulang.
 __f4.globals.document.querySelectorAll(".tc-flash").forEach(node=>node.remove());
 const notice=el("div",message,"tc-flash");
 notice.setAttribute("role","status");
 main.append(notice);
 (0,__f4.globals.setTimeout)(()=>notice.remove(),3500);
}
function heading(title,sub){
 const head=el("header",__f4.globals.undefined,"tc-page-heading");
 head.append(el("h2",title),el("p",sub));return head;
}
async function fetchTreasuryRaw(){
 const r=await (0,__f4.globals.fetch)(API,{credentials:"include",cache:"no-store"});
 const v=await r.json().catch(()=>({}));
 if(!r.ok||v.ok===false)throw (0,__f4.globals.Error)(v.error||"Gagal mengambil data.");
 return v;
}
let reconciliation=null;
async function fetchData(){
 let data=await fetchTreasuryRaw();
 if(data.confirmed&&(data.sources||[]).some(x=>x.type==="receipt"&&x.fund==="jersey")){
  if(!reconciliation)reconciliation=(async()=>{
   try{return await post({action:"reconcile-jersey-receipts"})}
   finally{reconciliation=null}
  })();
  try{const result=await reconciliation;if(result.imported>0)data=await fetchTreasuryRaw()}
  catch(e){/* Unverified receipts remain visible; never guess a wallet. */}
 }
 return data;
}
function countBadge(button,count,label){
 let badge=button.querySelector(".tc-count-badge");
 if(!badge){badge=el("span","","tc-count-badge");badge.setAttribute("aria-hidden","true");button.append(badge)}
 badge.hidden=!count;badge.textContent=count>99?"99+":String(count);
 button.classList.add("tc-count-button");
 button.setAttribute("aria-label",label+(count?" ("+count+" dana)":""));
}
async function post(payload){
 const r=await (0,__f4.globals.fetch)(API,{method:"POST",credentials:"include",
 headers:{"Content-Type":"application/json"},body:__f4.globals.JSON.stringify(payload)});
 const v=await r.json().catch(()=>({}));
 if(!r.ok||v.ok===false)throw (0,__f4.globals.Error)(v.error||"Penyimpanan ditolak.");
 __f4.window.dispatchEvent(new __f4.globals.Event("f4-treasury-updated"));
 return v;
}
function simpleTable(parent,head,rows,cls=""){
 const wrap=el("div",__f4.globals.undefined,"tc-table-wrap "+cls);
 const table=el("table",__f4.globals.undefined,"tc-table");
 const thead=el("thead"),tr=el("tr");
 head.forEach(t=>tr.append(el("th",t)));thead.append(tr);table.append(thead);
 const body=el("tbody");
 rows.forEach(cells=>{const row=el("tr");cells.forEach((cell,i)=>{
  const td=el("td",cell);if(i>0&&/^([+-]?Rp|—)/.test((0,__f4.globals.String)(cell)))td.classList.add("tc-num");row.append(td);
 });body.append(row)});
 table.append(body);wrap.append(table);parent.append(wrap);return table;
}
function card(name,value,caption){
 const d=el("div",__f4.globals.undefined,"tc-stat");
 d.append(el("small",name),el("strong",value),el("span",caption));return d;
}
function fields(catalog,fundId){
 const fund=catalog.funds.find(x=>x.id===fundId)||catalog.funds[0];
 return catalog.locations.filter(l=>l.id==="qris"||l.id==="mandiri"||l.id===fund?.cash);
}
function select(options,cls=""){
 const s=el("select",__f4.globals.undefined,cls);
 options.forEach(o=>{const opt=el("option",o.name);opt.value=o.id;if(o.fullName)opt.title=o.fullName;s.append(opt)});
 return s;
}
function field(label,node,cls="",compact=false){
 const w=el("label",__f4.globals.undefined,"tc-field "+cls),caption=el("span",label);
 if(compact){
  w.dataset.f4CompactLabel="1";caption.dataset.f4CompactCaption="1";
  node.dataset.f4FieldLabel=label;node.dataset.f4FormControl="1";node.setAttribute("aria-label",label);
  if(node.matches("select")&&node.options[0]?.value==="")node.options[0].label=label;
 }
 w.append(caption,node);return w;
}
// Standalone themed calendar for Treasury forms (desktop and phone).
// The submitted value stays ISO YYYY-MM-DD; no native date dialog is shown.
function treasuryDateControl(compact=false){
 const input=el("input");input.type="hidden";input.value=today();
 const wrap=el("div",__f4.globals.undefined,"tc-date-control");
 const trigger=el("button",__f4.globals.undefined,"tc-date-trigger");trigger.type="button";
 trigger.setAttribute("aria-label","Pilih tanggal");
 const text=el("span"),icon=el("img",__f4.globals.undefined,"tc-date-icon");icon.src="/assets/icons/calendar.svg";icon.alt="";icon.setAttribute("aria-hidden","true");
 trigger.append(text,icon);wrap.append(input,trigger);
 const months=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
 const days=["Min","Sen","Sel","Rab","Kam","Jum","Sab"];
 const format=iso=>{
  const m=(0,__f4.globals.String)(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m?(0,__f4.globals.Number)(m[3])+" "+(compact?months[(0,__f4.globals.Number)(m[2])-1].slice(0,3):months[(0,__f4.globals.Number)(m[2])-1])+" "+m[1]:"Pilih tanggal";
 };
 const two=n=>(0,__f4.globals.String)(n).padStart(2,"0");
 function update(){text.textContent=format(input.value)}
 update();
 trigger.onclick=()=>{
  const parts=input.value.split("-").map(__f4.globals.Number);
  let year=parts[0]||new __f4.globals.Date().getFullYear(),month=(parts[1]||1)-1;
  const overlay=el("div",__f4.globals.undefined,"tc-date-overlay");
  const dialog=el("section",__f4.globals.undefined,"tc-date-dialog");
  dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");
  dialog.setAttribute("aria-label","Kalender Pusat Keuangan");
  overlay.append(dialog);__f4.globals.document.body.append(overlay);
  const oldFocus=__f4.globals.document.activeElement;
  const close=()=>{
   __f4.globals.document.removeEventListener("keydown",keyHandler);
   overlay.remove();oldFocus?.focus?.({preventScroll:true});
  };
  const keyHandler=e=>{if(e.key==="Escape"){e.preventDefault();close()}};
  __f4.globals.document.addEventListener("keydown",keyHandler);
  overlay.addEventListener("click",e=>{if(e.target===overlay)close()});
  function render(){
   dialog.replaceChildren();
   const nav=el("div",__f4.globals.undefined,"tc-date-nav");
   const prev=el("button"),heading=el("strong",months[month]+" "+year);
   const next=el("button");
   prev.append(tcSvgIcon('chevron-left'));
   next.append(tcSvgIcon('chevron-right'));
   prev.type=next.type="button";
   prev.setAttribute("aria-label","Bulan sebelumnya");
   next.setAttribute("aria-label","Bulan berikutnya");
   prev.onclick=()=>{month--;if(month<0){month=11;year--}render()};
   next.onclick=()=>{month++;if(month>11){month=0;year++}render()};
   nav.append(prev,heading,next);
   const grid=el("div",__f4.globals.undefined,"tc-date-grid");
   days.forEach(day=>grid.append(el("span",day,"tc-date-week")));
   const offset=new __f4.globals.Date(year,month,1).getDay();
   for(let j=0;j<offset;j++)grid.append(el("span"));
   const max=new __f4.globals.Date(year,month+1,0).getDate();
   for(let day=1;day<=max;day++){
    const iso=year+"-"+two(month+1)+"-"+two(day);
    const b=el("button",(0,__f4.globals.String)(day),"tc-date-day"+(input.value===iso?" selected":""));
    b.type="button";b.setAttribute("aria-label",format(iso));
    b.onclick=()=>{input.value=iso;input.dispatchEvent(new __f4.globals.Event("input",{bubbles:true}));input.dispatchEvent(new __f4.globals.Event("change",{bubbles:true}));update();close()};
    grid.append(b);
   }
   const footer=el("div",__f4.globals.undefined,"tc-date-footer");
   const current=el("button","Hari ini"),cancel=el("button","Tutup");
   current.type=cancel.type="button";
   current.onclick=()=>{input.value=today();input.dispatchEvent(new __f4.globals.Event("input",{bubbles:true}));input.dispatchEvent(new __f4.globals.Event("change",{bubbles:true}));update();close()};
   cancel.onclick=close;footer.append(current,cancel);
   dialog.append(nav,grid,footer);
   prev.focus({preventScroll:true});
  }
  render();
 };
 return {input,element:wrap,trigger,refresh:update};
}
function buildOpeningGrid(target,data,refresh){
 const shell=el("section",__f4.globals.undefined,"tc-panel tc-opening-panel tc-no-print");
 const head=el("div",__f4.globals.undefined,"tc-opening-heading");
 head.append(el("h3","Saldo Awal"),el("small","Isi posisi uang sebenarnya, bukan seluruh pembayaran iuran."));
 shell.append(head);
 const form=el("form",__f4.globals.undefined,"tc-opening-form");
 const controls=el("div",__f4.globals.undefined,"tc-opening-controls");
 const dateCtl=treasuryDateControl(),date=dateCtl.input;
 date.value=data.openingDate||today();dateCtl.refresh();
 if(data.openingCount){dateCtl.trigger.disabled=true;dateCtl.trigger.title="Tanggal saldo awal sudah tercatat";}
 controls.append(field("Tanggal saldo awal",dateCtl.element));
 if(!data.openingDateConsistent)controls.append(el("p","Tanggal pembuka lama tidak seragam. Periksa sebelum menyimpan.","tc-source-warning"));
 shell.append(controls);
 const grid=el("div",__f4.globals.undefined,"tc-opening-table");
 const header=el("div",__f4.globals.undefined,"tc-opening-row tc-opening-header");
 ["Program","Cash","QRIS","Mandiri"].forEach(x=>header.append(el("strong",x)));
 grid.append(header);
 const entries=[];
 const use=["cash","qris","mandiri"];
 for(const f of data.catalog.funds){
  const line=el("div",__f4.globals.undefined,"tc-opening-row");
  line.append(el("strong",f.name,"tc-opening-name"));
  for(const type of use){
   const location=type==="cash"?f.cash:type;
   const cell=el("label",__f4.globals.undefined,"tc-opening-cell");
   cell.append(el("span",type==="cash"?"Cash":type==="qris"?"QRIS":"Mandiri"));
   const amountInput=el("input");
   amountInput.type="number";amountInput.inputMode="numeric";amountInput.min="0";amountInput.max="10000000000";
   amountInput.step="1";amountInput.placeholder="0";
   amountInput.setAttribute("aria-label",f.name+" — "+(type==="cash"?"Cash":type==="qris"?"QRIS":"Mandiri"));
   const existing=amount(data.balances,f.id,location);
   amountInput.value=existing?(0,__f4.globals.String)(existing):"";
   cell.append(amountInput);line.append(cell);
   entries.push({fundId:f.id,locationId:location,input:amountInput});
  }
  grid.append(line);
 }
 form.append(grid);
 const footer=el("div",__f4.globals.undefined,"tc-opening-footer");
 const total=el("strong","Total: Rp0","tc-opening-total");
 const actions=el("div",__f4.globals.undefined,"tc-opening-actions");
 const save=el("button","Simpan","tc-primary");save.type="submit";
 const approve=el("button","Sahkan Saldo","tc-secondary");approve.type="button";
 approve.disabled=!data.openingCount||!data.openingDateConsistent;
 if(!data.openingCount)approve.title="Simpan saldo awal terlebih dahulu";
 actions.append(save,approve);footer.append(total,actions);form.append(footer);
 const status=el("p","","tc-status");status.setAttribute("role","status");form.append(status);
 shell.append(form);
 const hint=el("p","Cash dipisah per program. QRIS hanya yang belum cair; Mandiri hanya yang sudah masuk rekening.","tc-helper");
 shell.append(hint);target.append(shell);
 let requestKey="";
 const positions=()=>entries.map(e=>({fundId:e.fundId,locationId:e.locationId,amountRp:(0,__f4.globals.Number)(e.input.value||0)}));
 const updateTotal=()=>{
  const values=positions(),sum=values.reduce((n,x)=>n+x.amountRp,0);
  total.textContent="Total: "+rp(sum);
  save.disabled=values.some(x=>!__f4.globals.Number.isSafeInteger(x.amountRp)||x.amountRp<0||x.amountRp>10000000000)
   ||sum<=0||!data.openingDateConsistent;
 };
 form.addEventListener("input",()=>{requestKey="";updateTotal()});
 updateTotal();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(!form.reportValidity()||save.disabled)return;
  requestKey||=__f4.globals.crypto.randomUUID();
  save.disabled=true;approve.disabled=true;status.textContent="Menyimpan saldo awal…";
  try{
   const result=await post({action:"opening-grid",date:date.value,positions:positions(),requestKey});
   status.textContent=result.unchanged?"Saldo tidak berubah.":"Saldo awal tersimpan.";
   await refresh();
  }catch(err){status.textContent=err.message;updateTotal();approve.disabled=!data.openingCount}
 };
 approve.onclick=async()=>{
  if(!data.openingCount)return;
  const currentValues=positions();
  const changed=currentValues.some(x=>x.amountRp!==amount(data.balances,x.fundId,x.locationId));
  if(changed){status.textContent="Simpan perubahan nominal dahulu, baru sahkan.";return}
  if(!await askConfirm("Sudah cocok dengan uang Cash, QRIS yang belum cair, dan Mandiri? Saldo awal akan dikunci dan tidak dapat diubah."))return;
  approve.disabled=true;save.disabled=true;status.textContent="Mengesahkan saldo awal…";
  try{
   await post({action:"confirm",date:date.value,confirmation:"SALDO COCOK"});
   await refresh();
   showTreasuryNotice("Saldo awal berhasil disahkan.");
  }
  catch(err){status.textContent=err.message;approve.disabled=false;updateTotal()}
 };
}
// Bookkeeping-style print lives in a separate document. Superadmin CSS is not printed.
function tidyHistory(data){
 const groups=new __f4.globals.Map();
 const funds=new __f4.globals.Map(data.catalog.funds.map(x=>[x.id,x.name]));
 const locations=new __f4.globals.Map(data.catalog.locations.map(x=>[x.id,x.name]));
 for(const line of data.history||[]){
  if(line.kind==="opening")continue; // Revisi saldo pembuka bukan arus kas.
  if(!groups.has(line.id))groups.set(line.id,{id:line.id,date:line.occurred_on,kind:line.kind,note:line.note||"",entries:[]});
  groups.get(line.id).entries.push(line);
 }
 const desc=line=>line?(funds.get(line.fund_id)||"Pos arsip")+" / "+(locations.get(line.location_id)||"Tempat arsip"):"—";
 return [...groups.values()].map(event=>{
  const debit=event.entries.find(x=>(0,__f4.globals.Number)(x.amount_rp)<0);
  const credit=event.entries.find(x=>(0,__f4.globals.Number)(x.amount_rp)>0);
  const quantity=credit||debit;
  return {...event,from:desc(debit),to:desc(credit),amount:__f4.globals.Math.abs((0,__f4.globals.Number)(quantity?.amount_rp||0)),
    kindName:kindLabels[event.kind]||event.kind};
 });
}
function openingSummary(data){
 const balances=data.openingBalances||[];
 const rows=data.catalog.funds.map(f=>{
  const cash=amount(balances,f.id,f.cash),qris=amount(balances,f.id,"qris"),mandiri=amount(balances,f.id,"mandiri");
  return {name:f.name,cash,qris,mandiri,total:cash+qris+mandiri};
 });
 const grand=rows.reduce((n,x)=>n+x.total,0);
 return {rows,grand,date:data.openingDate||data.confirmedOn};
}
function formatDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test((0,__f4.globals.String)(value||"")))return (0,__f4.globals.String)(value||"—");
 const [y,m,d]=value.split("-").map(__f4.globals.Number);
 return new __f4.globals.Date(y,m-1,d).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
}
function safeHTML(value){
 return (0,__f4.globals.String)(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function treasuryReport(data,options){
 const funds=data.catalog.funds.filter(f=>!options.fund||f.id===options.fund);
 const positions=balances=>funds.map(f=>{
  const cash=amount(balances,f.id,f.cash),qris=amount(balances,f.id,"qris"),mandiri=amount(balances,f.id,"mandiri");
  return {name:f.name,cash,qris,mandiri,total:cash+qris+mandiri};
 }).filter(f=>options.fund||f.cash!==0||f.qris!==0||f.mandiri!==0);
 const byFund=positions(data.balances||[]),openingRows=positions(data.openingBalances||[]);
 const totals=rows=>({cash:rows.reduce((n,x)=>n+x.cash,0),qris:rows.reduce((n,x)=>n+x.qris,0),mandiri:rows.reduce((n,x)=>n+x.mandiri,0),total:rows.reduce((n,x)=>n+x.total,0)});
 const opening={rows:openingRows,date:data.openingDate||data.confirmedOn,grand:totals(openingRows).total};
 const movements=options.history?tidyHistory(data).filter(x=>(!options.fund||x.entries.some(e=>e.fund_id===options.fund))&&(!options.from||x.date>=options.from)&&(!options.to||x.date<=options.to)&&(!options.kind||x.kind===options.kind)): [];
 const scope=options.fund?(funds[0]?.name||"Pos dana"):"Semua pos dana";
 const period=(options.from||options.to)?(options.from?formatDate(options.from):"Awal riwayat")+" – "+(options.to?formatDate(options.to):"Terakhir"):"Seluruh periode";
 return {byFund,opening,movements,totals:totals(byFund),openingTotals:totals(openingRows),scope,period};
}
function printTreasury(data,options){
 if(!data.confirmed||options.history&&!data.riwayatLengkap){showMessage("Riwayat belum tersedia lengkap.");return}
 const {byFund,opening,movements,totals,openingTotals,scope,period}=treasuryReport(data,options);
 const {cash:totalCash,qris:totalQris,mandiri:totalBank,total}=totals;
 const fmt=n=>rp(n);
 const body=byFund.map(x=>`<tr><td>${safeHTML(x.name)}</td><td class="num">${fmt(x.cash)}</td><td class="num">${fmt(x.qris)}</td><td class="num">${fmt(x.mandiri)}</td><td class="num"><strong>${fmt(x.total)}</strong></td></tr>`).join("");
 const eventRows=movements.map((x,i)=>`<tr><td class="center">${i+1}</td><td class="center nowrap">${safeHTML(formatDate(x.date))}</td><td>${safeHTML(x.kindName)}<span class="sub">${safeHTML(x.note)}</span></td><td>${safeHTML(x.from)}</td><td>${safeHTML(x.to)}</td><td class="num nowrap">${fmt(x.amount)}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">Belum ada mutasi setelah saldo awal.</td></tr>';
 const dated=new __f4.globals.Date().toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
 const html=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>Laporan Pusat Keuangan Flamboyan 4</title>
 <style>
 @page{size:A4 portrait;margin:11mm 12mm 12mm}
 *{box-sizing:border-box}body{margin:0;font:10px/1.4 Arial,Helvetica,sans-serif;color:#1e293b;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .header{display:flex;align-items:center;gap:12px;border-bottom:2px solid #1e293b;padding:0 0 9px;margin-bottom:10px;break-inside:avoid}
 .logo{width:52px;height:52px;object-fit:contain}.headtext{flex:1}.headtext h1{font-size:16px;line-height:1.2;margin:0 0 3px;font-weight:800}
 .headtext p{font-size:10px;margin:2px 0;color:#475569}.headtext .period{color:#3730a3;font-weight:700}
 .tag{border:1px solid #c7d2fe;background:#eef2ff;color:#3730a3;border-radius:12px;padding:4px 7px;font-size:8px;font-weight:700}
 .summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:9px 0 12px;break-inside:avoid}
 .metric{border:1px solid #cbd5e1;border-radius:5px;padding:8px}.label{font-size:8.5px;font-weight:700;color:#64748b;text-transform:uppercase}
 .value{font-size:13px;font-weight:800;margin-top:3px;font-variant-numeric:tabular-nums}
 h2{font-size:12px;margin:12px 0 6px;color:#1e293b}
 table{width:100%;border-collapse:collapse;table-layout:fixed}
 th{background:#f1f5f9;border:1px solid #000;padding:5px 4px;font-size:9px;text-align:center;color:#334155}
 td{border:1px solid #000;padding:4px 5px;vertical-align:middle;overflow-wrap:anywhere;font-size:9px}
 thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}
 .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.center{text-align:center}.nowrap{white-space:nowrap}
 .bold td{font-weight:800;background:#f8fafc}.sub{display:block;color:#64748b;font-size:8px;line-height:1.3;margin-top:2px}
 .empty{text-align:center;padding:9px;color:#64748b}
 .opening-note{font-size:9px;color:#475569;margin:7px 0 9px}
 .approval{margin:4mm 0 0;text-align:right;font-size:9px;line-height:1.4;font-weight:600;break-inside:avoid;page-break-inside:avoid}
 .footer{font-size:8px;color:#64748b;border-top:1px solid #000;padding-top:5px;margin-top:9px}
 @media screen{body{max-width:186mm;margin:14px auto}}
 </style></head><body>
 <header class="header"><img class="logo" src="https://flamboyan4.web.id/assets/logo-flamboyan.svg?v=official-20261027-v2" alt="Logo Flamboyan 4">
 <div class="headtext"><h1>LAPORAN PUSAT KEUANGAN FLAMBOYAN 4</h1><p>RT 001 RW 026 Pesona Kahuripan 2</p><p class="period">${safeHTML(scope)}${options.history?" · Transaksi: "+safeHTML(period):""}</p></div><span class="tag">HUMAS</span></header>
 ${options.balance?`<h2>Saldo Terkini per ${safeHTML(dated)}</h2><div class="summary"><div class="metric"><div class="label">Total Dana</div><div class="value">${fmt(total)}</div></div>
 <div class="metric"><div class="label">Cash</div><div class="value">${fmt(totalCash)}</div></div>
 <div class="metric"><div class="label">QRIS + Mandiri</div><div class="value">${fmt(totalQris+totalBank)}</div></div></div>
 <h2>Rincian Saldo per Program</h2>
 <table><colgroup><col style="width:32%"><col style="width:17%"><col style="width:17%"><col style="width:17%"><col style="width:17%"></colgroup>
 <thead><tr><th>Program</th><th>Cash</th><th>QRIS</th><th>Mandiri</th><th>Total</th></tr></thead><tbody>${body}</tbody>
 <tfoot><tr class="bold"><td>TOTAL</td><td class="num">${fmt(totalCash)}</td><td class="num">${fmt(totalQris)}</td><td class="num">${fmt(totalBank)}</td><td class="num">${fmt(total)}</td></tr></tfoot></table>`:""}
 ${options.opening?`<h2>Saldo Awal (Arsip) per ${safeHTML(formatDate(opening.date))}</h2>
 <table><thead><tr><th>Program</th><th>Cash</th><th>QRIS</th><th>Mandiri</th><th>Total</th></tr></thead><tbody>${opening.rows.map(x=>`<tr><td>${safeHTML(x.name)}</td><td class="num">${fmt(x.cash)}</td><td class="num">${fmt(x.qris)}</td><td class="num">${fmt(x.mandiri)}</td><td class="num">${fmt(x.total)}</td></tr>`).join("")}</tbody><tfoot><tr class="bold"><td>TOTAL</td><td class="num">${fmt(openingTotals.cash)}</td><td class="num">${fmt(openingTotals.qris)}</td><td class="num">${fmt(openingTotals.mandiri)}</td><td class="num">${fmt(opening.grand)}</td></tr></tfoot></table>`:""}
 ${options.history?`<h2>Riwayat Transaksi · ${safeHTML(period)}</h2>
 <table><colgroup><col style="width:5%"><col style="width:13%"><col style="width:28%"><col style="width:19%"><col style="width:19%"><col style="width:16%"></colgroup>
 <thead><tr><th>No</th><th>Tanggal</th><th>Keterangan</th><th>Dari</th><th>Ke</th><th>Nominal</th></tr></thead>
 <tbody>${eventRows}</tbody></table>`:""}
 <section class="approval">Mengetahui,<br>Humas Flamboyan 4</section>
 <div class="footer">Dicetak pada ${safeHTML(dated)} • Flamboyan 4 • Cash disimpan terpisah; QRIS dan Mandiri digunakan bersama sesuai pos masing-masing.</div>
 </body></html>`;
 __f4.globals.F4Pdf.openHTML(html);
}

async function exportTreasuryExcel(data,options){
 const Zip=__f4.globals.JSZip;
 if(!Zip)throw Error("Pustaka Excel belum tersedia.");
 const report=treasuryReport(data,options),sheets=[];
 const balanceRows=(rows,total,date)=>[["Pos dana",report.scope],["Tanggal saldo",date],["Program","Cash","QRIS","Mandiri","Total"],...rows.map(x=>[x.name,x.cash,x.qris,x.mandiri,x.total]),["TOTAL",total.cash,total.qris,total.mandiri,total.total]];
 if(options.balance)sheets.push({name:"Saldo Terkini",rows:balanceRows(report.byFund,report.totals,today()),header:3,money:[2,3,4,5],widths:[36,18,18,18,18]});
 if(options.opening)sheets.push({name:"Saldo Awal",rows:balanceRows(report.opening.rows,report.openingTotals,report.opening.date||""),header:3,money:[2,3,4,5],widths:[36,18,18,18,18]});
 if(options.history)sheets.push({name:"Riwayat Transaksi",rows:[["Pos dana",report.scope],["Periode",report.period],["Jenis",options.kind?kindLabels[options.kind]:"Semua jenis"],["No","Tanggal","Jenis","Keterangan","Dari","Ke","Nominal"],...report.movements.map((x,i)=>[i+1,x.date,x.kindName,x.note,x.from,x.to,x.amount])],header:4,money:[7],widths:[7,15,19,45,32,32,20]});
 const esc=v=>safeHTML(String(v??"").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,""));
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const zip=new Zip();
 zip.file("[Content_Types].xml",xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'</Types>');
 zip.file("_rels/.rels",xml+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 zip.file("xl/workbook.xml",xml+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>');
 zip.file("xl/_rels/workbook.xml.rels",xml+'<Relationships xmlns="'+pkg+'">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>');
 zip.file("xl/styles.xml",xml+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6650CC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 sheets.forEach((s,i)=>{
  const rows=s.rows.map((row,ri)=>'<row r="'+(ri+1)+'">'+row.map((v,ci)=>{
   const ref=String.fromCharCode(65+ci)+(ri+1),style=ri+1===s.header?1:typeof v==="number"&&s.money.includes(ci+1)?2:0;
   return typeof v==="number"&&Number.isFinite(v)?'<c r="'+ref+'" s="'+style+'"><v>'+v+'</v></c>':'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
  }).join("")+'</row>').join("");
  const cols=s.widths.map((w,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+w+'" customWidth="1"/>').join("");
  zip.file("xl/worksheets/sheet"+(i+1)+".xml",xml+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="'+s.header+'" topLeftCell="A'+(s.header+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+rows+'</sheetData></worksheet>');
 });
 const blob=await zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",compression:"DEFLATE"});
 const url=__f4.globals.URL.createObjectURL(blob),link=el("a");
 link.href=url;link.download="Laporan-Pusat-Keuangan-"+today()+".xlsx";__f4.globals.document.body.append(link);link.click();link.remove();
 (0,__f4.globals.setTimeout)(()=>__f4.globals.URL.revokeObjectURL(url),1000);
}
let reportOptions={balance:true,opening:true,history:true,fund:"",from:"",to:"",kind:""};
function buildReportOptions(target,data,onFilter){
 const head=el("section",__f4.globals.undefined,"tc-report-options");
 const top=el("div",__f4.globals.undefined,"tc-report-options-head");
 top.append(el("h3","Unduh laporan"));
 const checks=el("div",__f4.globals.undefined,"tc-report-checks");
 const toggles={};
 for(const [key,label,fullLabel] of [["balance","Saldo kini","Saldo terkini"],["opening","Saldo awal","Saldo awal"],["history","Riwayat","Riwayat transaksi"]]){
  const input=el("input");input.type="checkbox";input.disabled=key==="history"&&!data.riwayatLengkap;input.checked=!!reportOptions[key]&&!input.disabled;
  const wrap=el("label");wrap.title=fullLabel;input.setAttribute("aria-label",fullLabel);wrap.append(input,el("span",label));checks.append(wrap);toggles[key]=input;
 }
 const grid=el("div",__f4.globals.undefined,"tc-report-filter");
 const shortFund=name=>{
  const suffix=name.match(/^Bank Sampah\s*[—–-]\s*(.+)$/i)?.[1];
  if(!suffix)return name;
  const names={"hak warga":"Warga","kas pengelola":"Pengelola","bagian kas lorong":"Lorong","cadangan":"Cadangan"};
  return "BS "+(names[suffix.trim().toLowerCase()]||suffix);
 };
 const shortKinds={incoming:"Masuk",outgoing:"Keluar",move:"Pindah lokasi",allocation:"Pindah pos"};
 const fund=select([{id:"",name:"Semua pos"},...data.catalog.funds.map(f=>({id:f.id,name:shortFund(f.name),fullName:f.name}))]);fund.value=reportOptions.fund;
 const kind=select([{id:"",name:"Semua jenis"},...Object.entries(kindLabels).filter(([id])=>id!=="opening").map(([id,name])=>({id,name:shortKinds[id]||name,fullName:name}))]);kind.value=reportOptions.kind;
 fund.dataset.f4PickerMinWidth=kind.dataset.f4PickerMinWidth="180";
 const from=el("input"),to=el("input");from.type=to.type="date";from.value=reportOptions.from;to.value=reportOptions.to;
 grid.append(field("Pos dana",fund,"",true),field("Jenis",kind,"",true),field("Dari",from,"",true),field("Sampai",to,"",true));
 from.title=to.title="Filter tanggal hanya berlaku untuk riwayat transaksi.";
 top.append(checks);
 const actions=el("div",__f4.globals.undefined,"tc-report-actions"),msg=el("p","","tc-status");msg.setAttribute("role","status");
 const print=el("button","PDF","tc-primary"),excel=el("button","Excel","tc-secondary");print.setAttribute("aria-label","Unduh PDF");excel.setAttribute("aria-label","Unduh Excel (.xlsx)");
 print.type=excel.type="button";actions.append(excel,print);
 function readOptions(){return {balance:toggles.balance.checked,opening:toggles.opening.checked,history:toggles.history.checked,fund:fund.value,kind:kind.value,from:from.value,to:to.value}}
 function sync(){
  reportOptions=readOptions();const o=reportOptions;
  const invalid=!!(o.from&&o.to&&o.from>o.to);
  print.disabled=excel.disabled=(invalid&&o.history)||!(o.balance||o.opening||o.history);
  msg.textContent=invalid?"Tanggal awal tidak boleh melebihi tanggal akhir.":!data.riwayatLengkap?"Riwayat belum lengkap; ekspor riwayat tidak tersedia.":"";
  onFilter?.(o,invalid);
 }
 head.addEventListener("change",sync);
 print.onclick=()=>{sync();if(!print.disabled)printTreasury(data,readOptions())};
 excel.onclick=async()=>{sync();if(excel.disabled)return;excel.disabled=true;try{await exportTreasuryExcel(data,readOptions())}catch(e){showMessage(e.message||"Excel gagal dibuat.")}finally{sync()}};
 const footer=el("div",__f4.globals.undefined,"tc-report-footer");
 top.append(actions);footer.append(msg);head.append(grid,top,footer);target.append(head);sync();
 __f4.window.f4ModernControls?.scan?.(grid);
}

function buildForm(target,data,refresh){
 const funds=data.catalog.funds.filter(f=>f.active!==false);
 const shell=el("section",__f4.globals.undefined,"tc-panel tc-mutation-panel tc-no-print");
 const form=el("form",__f4.globals.undefined,"tc-form");
 const action=select([{id:"",name:"Pilih jenis transaksi…"},{id:"incoming",name:"Pemasukan"},{id:"outgoing",name:"Pengeluaran"},{id:"move",name:"Pindah tempat uang"},{id:"allocation",name:"Pindah antarpos"}]);
 action.required=true;
 const fromFund=select(funds),toFund=select(funds);
 const fromLoc=select([]),toLoc=select([]);
 const dateCtl=treasuryDateControl(true),date=dateCtl.input;
 const value=el("input");value.type="number";value.min="1";value.max="10000000000";value.step="1";value.placeholder="Nominal";value.required=true;
 const note=el("input");note.maxLength=240;note.minLength=4;note.required=true;note.placeholder="Keterangan singkat";
 const originFund=field("Pos asal",fromFund,"tc-origin-fund"),destinationFund=field("Pos tujuan",toFund,"tc-destination-fund");
 const originLoc=field("Tempat asal",fromLoc,"tc-origin-location"),destinationLoc=field("Tempat tujuan",toLoc,"tc-destination-location");
 const dateField=field("Tanggal",dateCtl.element,"tc-date-field");
 dateField.querySelector("span").hidden=true;
 dateCtl.trigger.setAttribute("aria-label","Tanggal transaksi");
 const grid=el("div",__f4.globals.undefined,"tc-form-grid");
 append(grid,
  field("Jenis transaksi",action,"tc-kind-field"),
  dateField,
  field("Nominal (Rp)",value,"tc-amount-field"),
  originFund,originLoc,destinationFund,destinationLoc,
  field("Keterangan",note,"tc-wide tc-note-field"));
 form.append(grid);
 const help=el("p","Pilih jenis transaksi agar kolom yang diperlukan muncul.","tc-form-help");
 grid.insertBefore(help,grid.querySelector(".tc-note-field"));
 const status=el("p","","tc-status");status.setAttribute("role","status");
 const save=el("button","Simpan","tc-primary");save.type="submit";
 grid.append(save);form.append(status);shell.append(form);target.append(shell);
 const context=el("aside",undefined,"tc-panel tc-entry-context");
 context.setAttribute("aria-label","Referensi saldo untuk transaksi");
 const contextTitle=el("h3","Posisi dana");
 const contextIntro=el("p","Saldo saat ini sebelum transaksi baru.","tc-context-intro");
 const contextRows=el("div",undefined,"tc-context-rows");
 context.append(contextTitle,contextIntro,contextRows);target.append(context);
 function renderContext(){
  const kind=action.value;
  const ids=kind==="incoming"?[toFund.value]:kind==="allocation"?[fromFund.value,toFund.value]:kind?[fromFund.value]:[];
  const selected=ids.length?funds.filter(f=>ids.includes(f.id)):funds.filter(f=>(data.balances||[]).some(b=>b.fund_id===f.id&&Number(b.amount_rp)!==0));
  contextRows.replaceChildren();
  for(const f of selected){
   const item=el("section",undefined,"tc-context-fund");
   const cash=amount(data.balances||[],f.id,f.cash),qris=amount(data.balances||[],f.id,"qris"),bank=amount(data.balances||[],f.id,"mandiri");
   const head=el("div",undefined,"tc-context-total");head.append(el("strong",f.name),el("b",rp(cash+qris+bank)));item.append(head);
   for(const [name,value] of [["Cash",cash],["QRIS",qris],["Mandiri",bank]]){const row=el("div",undefined,"tc-context-line");row.append(el("span",name),el("strong",rp(value)));item.append(row)}
   contextRows.append(item);
  }
  if(!selected.length)contextRows.append(el("p","Belum ada saldo pada pos dana.","tc-muted"));
 }
 function locChoices(box,fund){
  const previous=box.value;box.replaceChildren();
  fields(data.catalog,fund).forEach(o=>{const opt=el("option",o.name);opt.value=o.id;box.append(opt)});
  if([...box.options].some(o=>o.value===previous))box.value=previous;
 }
 function refreshFields(){
  const kind=action.value;
  originFund.querySelector("span").textContent=kind==="move"||kind==="outgoing"?"Pos dana":"Pos asal";
  destinationFund.querySelector("span").textContent=kind==="incoming"?"Pos dana":"Pos tujuan";
  originLoc.querySelector("span").textContent=kind==="outgoing"?"Tempat uang":"Tempat asal";
  destinationLoc.querySelector("span").textContent=kind==="incoming"?"Tempat uang":"Tempat tujuan";
  originFund.hidden=!kind||kind==="incoming";
  originLoc.hidden=!kind||kind==="incoming";
  destinationFund.hidden=!kind||kind==="outgoing"||kind==="move";
  destinationLoc.hidden=!kind||kind==="outgoing";
  grid.dataset.kind=kind;
  const hint={
   move:"Memindahkan uang antar tempat tanpa mengubah saldo pos.",
   allocation:"Memindahkan uang antar pos tanpa menambah total dana."
  }[kind]||"";
  help.textContent=hint;
  help.hidden=!hint;
  locChoices(fromLoc,fromFund.value);
  locChoices(toLoc,kind==="move"?fromFund.value:toFund.value);
  if(kind==="move"&&toLoc.value===fromLoc.value){
   const alternate=[...toLoc.options].find(x=>x.value!==fromLoc.value);
   if(alternate)toLoc.value=alternate.value;
  }
  renderContext();
 }
 action.onchange=refreshFields;fromFund.onchange=refreshFields;toFund.onchange=refreshFields;fromLoc.onchange=()=>{
  if(action.value==="move"&&toLoc.value===fromLoc.value)refreshFields();
 };
 refreshFields();
 let pendingKey="";
 form.addEventListener("input",()=>{pendingKey=""});
 form.onsubmit=async e=>{
  e.preventDefault();if(save.disabled||!form.reportValidity())return;
  pendingKey||=__f4.globals.crypto.randomUUID();save.disabled=true;form.dataset.tcSaving="1";status.textContent="Menyimpan…";
  const payload={action:action.value,date:date.value,amountRp:(0,__f4.globals.Number)(value.value),note:note.value.trim(),
   fromFund:fromFund.value,fromLocation:fromLoc.value,toFund:toFund.value,toLocation:toLoc.value,requestKey:pendingKey};
  try{await post(payload);await refresh("saldo")}
  catch(err){status.textContent=err.message;save.disabled=false}
  finally{delete form.dataset.tcSaving}
 };
}
function buildSources(target,data,refresh){
 if(!data.confirmed)return;
 const sources=(data.sources||[]),warnings=data.sourceWarnings||[];
 const section=el("section",__f4.globals.undefined,"tc-panel tc-review tc-no-print");
 const top=el("div",__f4.globals.undefined,"tc-section-head");
 const pendingBank=new __f4.globals.Map();
 for(const x of data.bankSourceBalances||[]){
  pendingBank.set(x.fundId,(pendingBank.get(x.fundId)||0)+(0,__f4.globals.Number)(x.amountRp||0));
 }
 const eligibleBank=new __f4.globals.Map();
 for(const x of data.bankPendingCounts||[])eligibleBank.set(x.fundId,
   (eligibleBank.get(x.fundId)||0)+(0,__f4.globals.Number)(x.amountRp||0));
 const bankApprovalFunds=new __f4.globals.Set([...pendingBank].filter(([fund,total])=>{
   const central=(data.balances||[]).filter(y=>y.fund_id===fund).reduce((n,y)=>n+(0,__f4.globals.Number)(y.amount_rp||0),0);
   const fresh=eligibleBank.get(fund)||0;
   return fresh>0&&total>central&&fresh<=total-central;
 }).map(([fund])=>fund));
 const visibleSources=sources.filter(x=>x.type!=="bank"||!bankApprovalFunds.has(x.fund));
 const label=el("h3","Dana menunggu");
 const reload=el("button","Muat Ulang","tc-secondary");reload.type="button";
 reload.onclick=async()=>{reload.disabled=true;try{await refresh()}catch(e){reload.disabled=false}};
 top.append(label,reload);section.append(top);
 if(warnings.length||(data.bankCoverageWarnings||[]).length)
    section.append(el("p","Ada perubahan data yang sudah disahkan. Periksa riwayat.","tc-source-warning"));
 if(!visibleSources.length&&!(data.bankSourceBalances||[]).some(x=>(0,__f4.globals.Number)(x.amountRp)>0))
    section.append(el("p","Belum ada dana baru.","tc-muted"));
 const status=el("p","","tc-status");status.setAttribute("role","status");
 // Setiap sumber tetap dicatat melalui API pengesahan yang sudah ada.
 const bulkCandidates=[];
 const funds=new __f4.globals.Map(data.catalog.funds.map(x=>[x.id,x]));
 const list=el("div",__f4.globals.undefined,"tc-source-list");
 for(const src of visibleSources.slice(0,100)){
  const item=el("div",__f4.globals.undefined,"tc-review-row");
  const meta=el("div",__f4.globals.undefined,"tc-review-meta");
  meta.append(el("strong",src.sourceLabel+" · "+formatDate(src.date)+" · "+(src.amountRp<0?"Keluar ":"Masuk ")+rp(__f4.globals.Math.abs(src.amountRp))),
    el("span",(funds.get(src.fund)?.name||"Pos perlu diperiksa")+" · "+(src.note||src.category)));
  if(src.type==="bank"&&src.sourceDate&&src.sourceDate!==src.date)
    meta.append(el("small","Jual "+formatDate(src.sourceDate)+" · Sah "+formatDate(src.date),"tc-source-date"));
  if(src.category)meta.append(el("small",src.category));
  const sameDay=src.date===data.confirmedOn;
  if(sameDay)meta.append(el("small","Tanggal sama dengan saldo awal — pastikan belum dihitung.","tc-same-day"));
  const options=fields(data.catalog,src.fund);
  const pick=select([{id:"",name:"Simpan di"},...options]);
  pick.value=options.some(x=>x.id===src.suggestedLocation)?src.suggestedLocation:"";
  pick.setAttribute("aria-label","Pilih tempat dana untuk "+src.sourceLabel);
  // Transaksi pada tanggal pembukaan wajib diperiksa sendiri.
  if(src.type!=="bank"&&src.id&&src.fund&&__f4.globals.Number.isFinite((0,__f4.globals.Number)(src.amountRp))&&(0,__f4.globals.Number)(src.amountRp)!==0&&!sameDay){
   bulkCandidates.push({
    fundId:src.fund,pick,nominal:(0,__f4.globals.Number)(src.amountRp),
    note:src.sourceLabel,
    payload:()=>({action:"link",sourceType:src.type,sourceId:src.id,
     expectedAmountRp:src.amountRp,expectedFundId:src.fund,location:pick.value})
   });
  }
  const save=el("button","Sahkan","tc-primary");save.type="button";
  save.onclick=async()=>{
   if(!pick.value){status.textContent="Pilih tempat uang yang benar dahulu.";pick.focus();return}
   const question="Sahkan "+rp(__f4.globals.Math.abs(src.amountRp))+" dari "+src.sourceLabel+
     " untuk "+(funds.get(src.fund)?.name||"pos")+"?\n\nPastikan uang benar-benar ada."+
     (sameDay?"\n\nPERHATIAN: Tanggal sama dengan saldo awal. Pastikan TIDAK termasuk saldo awal.":"");
   if(!await askConfirm(question))return;
   save.disabled=true;status.textContent="Mengesahkan transaksi…";
   try{
    await post({action:"link",sourceType:src.type,sourceId:src.id,
      expectedAmountRp:src.amountRp,expectedFundId:src.fund,location:pick.value,
      sameDayConfirmed:sameDay?"SUDAH DIPERIKSA":""});
    await refresh();
   }catch(e){status.textContent=e.message;save.disabled=false}
  };
  const skip=el("button","Sudah Tercakup","tc-secondary tc-skip");skip.type="button";
  skip.title="Tidak tambahkan saldo, karena sudah dihitung atau bukan dana yang dikelola";
  skip.onclick=async()=>{
    const reason=await askPrompt("Mengapa transaksi ini tidak ditambahkan?","Sudah masuk saldo awal");
    if(reason===null)return;
    if(reason.trim().length<5){status.textContent="Tulis alasan minimal 5 karakter.";return}
    if(!await askConfirm("Tandai transaksi ini tidak perlu ditambahkan? Jejaknya tetap tersimpan."))return;
    skip.disabled=true;status.textContent="Menyimpan pengecualian…";
    try{
      await post({action:"exclude-source",sourceKey:"source:"+src.type+":"+src.id,reason:reason.trim()});
      await refresh();
    }catch(e){status.textContent=e.message;skip.disabled=false}
  };
  item.append(meta,pick,save,skip);list.append(item);
 }
 section.append(list);
 if(data.sourcePartial)section.append(el("p","Masih ada transaksi lain. Selesaikan daftar ini, lalu muat ulang.","tc-muted"));
 const bankGroups=new __f4.globals.Map();
 for(const x of data.bankSourceBalances||[]){
  if(!x.fundId)continue;
  bankGroups.set(x.fundId,(bankGroups.get(x.fundId)||0)+(0,__f4.globals.Number)(x.amountRp||0));
 }
 const bankItems=[...bankGroups].map(([fundId,source])=>{
  const central=(data.balances||[]).filter(y=>y.fund_id===fundId)
    .reduce((n,y)=>n+(0,__f4.globals.Number)(y.amount_rp||0),0);
  return {fundId,source,central,diff:source-central,available:eligibleBank.get(fundId)||0,fund:funds.get(fundId)};
 }).filter(x=>x.source!==0||x.central!==0);
 if(bankItems.length){
  const panel=el("div",__f4.globals.undefined,"tc-bank-reconcile");
  panel.append(el("h4","Saldo Bank Sampah"));
  const board=el("div",__f4.globals.undefined,"tc-bank-rows");
  for(const row of bankItems){
   const item=el("div",__f4.globals.undefined,"tc-bank-row");
   const info=el("div",__f4.globals.undefined,"tc-bank-info");
   info.append(el("strong",(row.fund?.name||row.fundId).replace(/^Bank Sampah — /,"")),
    el("span","Sumber "+rp(row.source)+" · Tercatat "+rp(row.central)));
   item.append(info);
   if(row.diff>0&&row.available>0&&row.available<=row.diff){
    const pick=select([{id:"",name:"Simpan di"},...fields(data.catalog,row.fundId)]);
    pick.value="";pick.setAttribute("aria-label","Tempat uang untuk "+(row.fund?.name||row.fundId));
    bulkCandidates.push({
     fundId:row.fundId,pick,nominal:row.available,
     note:row.fund?.name||row.fundId,
     payload:()=>({action:"approve-bank-balance",fundId:row.fundId,location:pick.value,
      expectedSourceRp:row.source,expectedCentralRp:row.central,expectedAvailableRp:row.available,
      requestKey:__f4.globals.crypto.randomUUID(),confirmation:"SUDAH COCOK"})
    });
    const confirmButton=el("button","Sahkan "+rp(row.available),"tc-primary");confirmButton.type="button";
    confirmButton.onclick=async()=>{
     if(!pick.value){status.textContent="Pilih tempat uang dahulu.";pick.focus();return}
     const where=[...pick.options].find(x=>x.value===pick.value)?.textContent||pick.value;
     if(!await askConfirm("Sahkan "+rp(row.available)+" untuk "+(row.fund?.name||row.fundId)+" di "+where+
         "?\n\nPastikan uang memang ada dan belum pernah dihitung."))return;
     confirmButton.disabled=true;status.textContent="Mengesahkan…";
     try{
      await post({action:"approve-bank-balance",fundId:row.fundId,location:pick.value,
        expectedSourceRp:row.source,expectedCentralRp:row.central,expectedAvailableRp:row.available,
        requestKey:__f4.globals.crypto.randomUUID(),confirmation:"SUDAH COCOK"});
      await refresh();
     }catch(e){status.textContent=e.message;confirmButton.disabled=false}
    };
    item.append(pick,confirmButton);
   }else item.append(el("span",row.available<=0?"Cocok":row.available>row.diff?"Cek asal":"Cek riwayat","tc-bank-status"));
   board.append(item);
  }
  panel.append(board);
  section.insertBefore(panel,list);
 }
 const excluded=data.excludedSources||[];
 if(excluded.length){
  const hidden=el("details",__f4.globals.undefined,"tc-excluded");
  hidden.append(el("summary","Sudah tercakup / dikecualikan ("+excluded.length+")"));
  for(const row of excluded.slice(0,100)){
    const entry=el("div",__f4.globals.undefined,"tc-excluded-row");
    entry.append(el("span",row.reason+" · "+row.source_key));
    const restore=el("button","Pulihkan","tc-secondary");restore.type="button";
    restore.onclick=async()=>{
      restore.disabled=true;
      try{await post({action:"restore-source",sourceKey:row.source_key});await refresh()}
      catch(e){status.textContent=e.message;restore.disabled=false}
    };
    entry.append(restore);hidden.append(entry);
  }
  section.append(hidden);
 }
 // One approval for ready sources only. Unknown locations remain pending.
 // Source amounts, identity, and server-side reconciliation are unchanged.
 if(bulkCandidates.length){
  const bar=el("div",undefined,"tc-bulk-bar");
  const intro=el("div",undefined,"tc-bulk-intro");
  const headline=el("strong",""),hint=el("small","");
  intro.append(headline,hint);
  const group=el("div",undefined,"tc-bulk-actions");
  const approve=el("button","Sahkan yang siap","tc-primary");approve.type="button";
  const assign=select([{id:"",name:"Isi lokasi yang kosong…"},{id:"cash",name:"Cash masing-masing pos"},{id:"qris",name:"QRIS"},{id:"mandiri",name:"Mandiri"}]);
  assign.setAttribute("aria-label","Isi lokasi dana yang belum diketahui");
  assign.onchange=()=>{
   if(!assign.value)return;
   for(const entry of bulkCandidates){
    if(entry.pick.value)continue;
    const dest=assign.value==="cash"?funds.get(entry.fundId)?.cash:assign.value;
    if(dest&&[...entry.pick.options].some(o=>o.value===dest)){entry.pick.value=dest;entry.pick.dispatchEvent(new __f4.globals.Event("change",{bubbles:true}))}
   }
   assign.value="";sync();
  };
  const unsafe=warnings.length>0||(data.bankCoverageWarnings||[]).length>0||data.sourcePartial;
  const ready=()=>bulkCandidates.filter(x=>x.pick.value&&[...x.pick.options].some(o=>o.value===x.pick.value&&o.value));
  const moneySummary=entries=>{
   const incoming=entries.reduce((sum,x)=>sum+Math.max(0,x.nominal),0);
   const outgoing=entries.reduce((sum,x)=>sum+Math.max(0,-x.nominal),0);
   return [incoming?"Masuk "+rp(incoming):"",outgoing?"Keluar "+rp(outgoing):""].filter(Boolean).join(" · ");
  };
  let submitting=false,stale=false;
  function sync(){
   const entries=ready(),count=entries.length,waiting=bulkCandidates.length-count;
   headline.textContent=count+" dana siap diperiksa";
   hint.textContent=unsafe?"Ada peringatan data. Periksa masing-masing dana.": [moneySummary(entries),waiting?waiting+" belum dipilih tempatnya":"",count?"Pastikan lokasi uang benar.":""].filter(Boolean).join(" · ");
   if(!approve.querySelector(".tc-count-badge"))approve.textContent="Sahkan yang siap";
   countBadge(approve,count,"Sahkan yang siap");
   approve.disabled=!!unsafe||submitting||stale||!count;
   assign.hidden=waiting<2||!!unsafe;assign.disabled=submitting||stale||!!unsafe;
  }
  for(const x of bulkCandidates)x.pick.addEventListener("change",sync);
  approve.onclick=async()=>{
   if(submitting||approve.disabled)return;
   const entries=ready();
   if(!entries.length)return;
   const snapshot=entries.map(x=>({payload:x.payload(),note:x.note,nominal:x.nominal,where:[...x.pick.options].find(o=>o.value===x.pick.value)?.textContent||x.pick.value}));
   const controls=[...section.querySelectorAll("button,select,input")].map(n=>[n,n.disabled]);
   submitting=true;section.dataset.tcSaving="1";sync();
   for(const [n] of controls)n.disabled=true;
   const unlock=()=>{delete section.dataset.tcSaving;for(const [n,disabled] of controls)if(n.isConnected)n.disabled=disabled;submitting=false;sync()};
   const summary=snapshot.map(x=>"• "+x.note+" — "+(x.nominal<0?"Keluar ":"Masuk ")+rp(Math.abs(x.nominal))+" ("+x.where+")").join("\n");
   let confirmed=false;
   try{confirmed=await askConfirm("Sahkan "+snapshot.length+" dana yang siap?\n"+moneySummary(snapshot)+"\n\n"+summary+"\n\nPastikan uang sudah diterima/dikeluarkan dan belum pernah dihitung.")}catch(e){status.textContent=e.message}
   if(!confirmed||!section.isConnected){unlock();return}
   let completed=0,error=null;
   for(const entry of snapshot){
    status.textContent="Mengesahkan "+(completed+1)+"/"+snapshot.length+"…";
    try{await post(entry.payload);completed++}catch(e){error=e;break}
   }
   stale=true;
   try{await refresh(error?undefined:"review-complete")}catch(e){error=error||e}
   if(error){
    const message="Berhasil "+completed+" dari "+snapshot.length+" dana. Periksa hasil terbaru sebelum mencoba lagi. "+(error.message||String(error));
    if(section.isConnected)status.textContent=message;else if(main.querySelector(".tc-center"))showMessage(message);
   }else if(section.isConnected){status.textContent=completed+" dana tersimpan."}
   else if(main.querySelector(".tc-center"))showTreasuryNotice(completed+" dana berhasil disahkan.");
   if(stale&&section.isConnected){delete section.dataset.tcSaving;for(const [n] of controls)n.disabled=true;reload.disabled=false;return}
   unlock();
  };
  group.append(assign,approve);bar.append(intro,group);
  section.insertBefore(bar,section.querySelector(".tc-bank-reconcile")||list);
  sync();
 }
 section.append(status);target.append(section);
}
function buildDynamicFund(target,data,refresh){
 if(!data.confirmed)return;
 const shell=el("section",__f4.globals.undefined,"tc-panel tc-custom-fund tc-no-print");
 const form=el("form",__f4.globals.undefined,"tc-custom-fund-form");
 const name=el("input");name.maxLength=70;name.minLength=3;name.required=true;name.placeholder="Contoh: Donasi Gapura";
 const purpose=el("input");purpose.maxLength=200;purpose.placeholder="Catatan (opsional)";
 const save=el("button","Tambah","tc-primary");save.type="submit";
 const msg=el("span","","tc-status");msg.setAttribute("role","status");
 form.append(field("Nama",name),field("Catatan",purpose),save,msg);
 shell.append(form);
 form.onsubmit=async e=>{
  e.preventDefault();if(!form.reportValidity())return;
  save.disabled=true;msg.textContent="Menyimpan…";
  try{await post({action:"create-fund",name:name.value.trim(),purpose:purpose.value.trim()});await refresh()}
  catch(err){msg.textContent=err.message;save.disabled=false}
 };
 const custom=data.catalog.customFunds||[];
 // Pos bawaan/projek berasal dari modul lain dan tidak boleh dihapus lewat pengelola dana.
 // Tampilkan juga di sini agar setiap pos yang terlihat di Saldo per Pos jelas statusnya.
 const fixed=(data.catalog.funds||[]).filter(f=>f.kind!=="custom"&&f.active!==false&&(
  (data.balances||[]).some(b=>b.fund_id===f.id&&(0,__f4.globals.Number)(b.amount_rp)!==0)||
  (data.sources||[]).some(src=>src.fund===f.id)
 ));
 const listTitle=el("div",__f4.globals.undefined,"tc-fund-list-heading");
 listTitle.append(el("strong","Daftar Pos"),el("span","Kelola pos tambahan"));
 shell.append(listTitle);
 if(!custom.length)shell.append(el("p","Belum ada pos tambahan.","tc-custom-empty"));
 if(custom.length){
  const list=el("div",__f4.globals.undefined,"tc-custom-list");
  for(const fund of custom){
   const row=el("div",__f4.globals.undefined,"tc-custom-row");
   const info=el("div",__f4.globals.undefined,"tc-custom-info");
   info.append(el("strong",fund.name));
   if(fund.purpose)info.append(el("span",fund.purpose));
   if(!fund.active)info.append(el("small","Arsip"));
   const balance=(data.balances||[]).filter(x=>x.fund_id===fund.id);
   const outstanding=balance.some(x=>(0,__f4.globals.Number)(x.amount_rp)!==0);
   if(outstanding)info.append(el("small","Saldo masih ada"));
   const actions=el("div",__f4.globals.undefined,"tc-custom-actions");
   if(fund.active){
    const edit=el("button","Edit","tc-secondary");edit.type="button";edit.title="Edit nama atau catatan";
    edit.onclick=()=>{
     if(row.querySelector(".tc-custom-edit"))return;
     const editor=el("form",__f4.globals.undefined,"tc-custom-edit");
     const newName=el("input");newName.value=fund.name;newName.required=true;newName.minLength=3;newName.maxLength=70;
     newName.readOnly=!!fund.hasHistory;newName.title=fund.hasHistory?"Nama terkunci karena sudah ada transaksi":"";
     const newPurpose=el("input");newPurpose.value=fund.purpose||"";newPurpose.maxLength=200;newPurpose.placeholder="Catatan";
     const apply=el("button","Simpan","tc-primary");apply.type="submit";
     const cancel=el("button","Batal","tc-secondary");cancel.type="button";cancel.onclick=()=>editor.remove();
     const feedback=el("small","","tc-status");
     editor.append(newName,newPurpose,apply,cancel,feedback);
     editor.onsubmit=async e=>{
      e.preventDefault();if(!editor.reportValidity())return;
      apply.disabled=true;feedback.textContent="Menyimpan…";
      try{await post({action:"update-fund",fundId:fund.id,expectedName:fund.name,
        name:newName.value.trim(),purpose:newPurpose.value.trim()});await refresh()}
      catch(err){feedback.textContent=err.message;apply.disabled=false}
     };
     row.append(editor);newName.focus();
    };
    const remove=el("button",fund.hasHistory?"Arsip":"Hapus","tc-secondary tc-fund-remove");
    remove.type="button";remove.disabled=outstanding;
    remove.title=outstanding?"Pindahkan uang dari pos ini dahulu":
      fund.hasHistory?"Arsipkan tanpa menghapus riwayat":"Hapus pos yang belum dipakai";
    remove.onclick=async()=>{
     if(!await askConfirm((fund.hasHistory?"Arsipkan ":"Hapus ")+fund.name+"?"))return;
     remove.disabled=true;msg.textContent="Menyimpan…";
     try{await post({action:"remove-fund",fundId:fund.id});await refresh()}
     catch(err){msg.textContent=err.message;remove.disabled=false}
    };
    actions.append(edit,remove);
   }else{
    const restore=el("button","Aktifkan","tc-secondary");restore.type="button";
    restore.onclick=async()=>{
     restore.disabled=true;msg.textContent="Mengaktifkan…";
     try{await post({action:"restore-fund",fundId:fund.id});await refresh()}
     catch(err){msg.textContent=err.message;restore.disabled=false}
    };
    actions.append(restore);
   }
   row.append(info,actions);list.append(row);
  }
  shell.append(list);
 }
 if(fixed.length){
  const builtins=el("details",__f4.globals.undefined,"tc-fixed-funds");
  builtins.open=false;
  builtins.append(el("summary","Pos bawaan / projek ("+fixed.length+")"));
  const fixedList=el("div",__f4.globals.undefined,"tc-custom-list");
  for(const fund of fixed){
   const row=el("div",__f4.globals.undefined,"tc-custom-row tc-fixed-row");
   const info=el("div",__f4.globals.undefined,"tc-custom-info");
   info.append(el("strong",fund.name));
   const kind=fund.kind==="project"?"Projek":"Bawaan";
   const status=el("span",kind,"tc-fund-kind");
   status.title=kind==="Projek"?"Kelola dari menu Projek":"Pos sistem, tidak dapat dihapus";
   row.append(info,status);fixedList.append(row);
  }
  builtins.append(fixedList);shell.append(builtins);
 }
 target.append(shell);
}
function pendingTreasuryCount(data){
 const raw=data.sources||[];
 const pending=new __f4.globals.Map();
 for(const x of data.bankSourceBalances||[]){
  pending.set(x.fundId,(pending.get(x.fundId)||0)+(0,__f4.globals.Number)(x.amountRp||0));
 }
 const eligible=new __f4.globals.Map();
 for(const x of data.bankPendingCounts||[]){
  eligible.set(x.fundId,(eligible.get(x.fundId)||0)+(0,__f4.globals.Number)(x.amountRp||0));
 }
 let count=raw.length;
 for(const [fund,total] of pending){
  const central=(data.balances||[]).filter(x=>x.fund_id===fund)
   .reduce((n,x)=>n+(0,__f4.globals.Number)(x.amount_rp||0),0);
  const available=eligible.get(fund)||0;
  if(available>0&&total>central&&available<=total-central)
    count=count-raw.filter(x=>x.type==="bank"&&x.fund===fund).length+1;
  else if(total!==central)count++;
 }
 return __f4.globals.Math.max(0,count);
}
function render(data){
 current=data;
 main.replaceChildren();
 const panel=el("div",__f4.globals.undefined,"tc-center");
 main.append(panel);
 const pageHeading=heading("Pusat Keuangan","");
 panel.append(pageHeading);
 const refresh=async(nextView)=>{const next=await fetchData();if(main.contains(panel)){
  if(nextView==="review-complete"){if(!pendingTreasuryCount(next)&&!(next.sourceWarnings||[]).length&&!(next.bankCoverageWarnings||[]).length&&!next.sourcePartial)activeView="saldo";}
  else if(nextView)activeView=nextView;
  render(next);
 }};
 if(!data.confirmed){
  buildOpeningGrid(panel,data,refresh);
  if(data.openingCount){
   const summary=openingSummary(data);
   const notice=el("div","Saldo awal tersimpan: "+rp(summary.grand)+" • "+formatDate(summary.date),"tc-opening-notice");
   panel.append(notice);
  }
  return;
 }

 const balances=data.balances||[];
 const cash=balances.filter(x=>x.location_id.startsWith("cash:")).reduce((n,x)=>n+(0,__f4.globals.Number)(x.amount_rp||0),0);
 const qris=balances.filter(x=>x.location_id==="qris").reduce((n,x)=>n+(0,__f4.globals.Number)(x.amount_rp||0),0);
 const mandiri=balances.filter(x=>x.location_id==="mandiri").reduce((n,x)=>n+(0,__f4.globals.Number)(x.amount_rp||0),0);
 const catalog=data.catalog.funds||[];
 const metrics=el("div",__f4.globals.undefined,"tc-overview");
 metrics.append(
  card("Total Dana",rp(data.totalRp),"Seluruh program"),
  card("Cash",rp(cash),"Uang tunai"),
  card("QRIS",rp(qris),"Belum cair"),
  card("Mandiri",rp(mandiri),"Di rekening")
 );
 const reviewCount=pendingTreasuryCount(data);
 const reviewWarnings=(data.sourceWarnings||[]).length+(data.bankCoverageWarnings||[]).length;
 const hasReview=reviewCount>0||reviewWarnings>0||!!data.sourcePartial;

 const views=[
  {id:"saldo",name:"Pusat Keuangan"},
  {id:"review",name:"Periksa dana"},
  {id:"transaksi",name:"Catat manual"},
  {id:"laporan",name:"Riwayat & laporan"}
 ];
 const viewPanels={};
 const back=el("button","", "tc-back");back.type="button";back.setAttribute("aria-label","Kembali ke Pusat Keuangan");
 back.append(tcSvgIcon("chevron-left"),el("span","Kembali"));back.onclick=()=>switchView("saldo",true);
 pageHeading.prepend(back);
 function switchView(id,focus){
  if(!viewPanels[id])return;
  // Never abandon an in-flight write. Existing server idempotency is retained.
  if(panel.querySelector('[data-tc-saving="1"]'))return;
  activeView=id;
  panel.dataset.tcView=id;
  for(const view of views){
   const selected=view.id===id;
   viewPanels[view.id].hidden=!selected;viewPanels[view.id].inert=!selected;
  }
  pageHeading.querySelector("h2").textContent=views.find(x=>x.id===id).name;
  back.hidden=id==="saldo";
  if(focus){main.scrollTo?.({top:0,behavior:"auto"});pageHeading.querySelector("h2").focus({preventScroll:true})}
  __f4.window.f4ModernControls?.scan?.(viewPanels[id]);
 }
 pageHeading.querySelector("h2").tabIndex=-1;
 for(const view of views){
  const region=el("section",undefined,"tc-view");
  region.id="tc-view-"+view.id;region.hidden=true;region.inert=true;
  region.setAttribute("aria-label",view.name);viewPanels[view.id]=region;panel.append(region);
 }
 // Saldo: daftar ringkas, rincian hanya saat satu pos dibuka.
 const saldo=viewPanels.saldo;
 saldo.append(metrics);
 const task=el("div",undefined,"tc-task-actions");
 const review=el("button","Periksa Dana",hasReview?"tc-primary":"tc-secondary");
 countBadge(review,reviewCount||reviewWarnings+(data.sourcePartial?1:0),"Periksa Dana");
 review.type="button";review.onclick=()=>switchView("review",true);
 const manual=el("button","Catat manual","tc-secondary");manual.type="button";manual.onclick=()=>switchView("transaksi",true);
 const report=el("button","Riwayat & laporan","tc-secondary");report.type="button";report.onclick=()=>switchView("laporan",true);
 task.append(review,manual,report);saldo.append(task);
 const saldoGrid=el("div",__f4.globals.undefined,"tc-saldo-layout");
 saldo.append(saldoGrid);
 const ownership=el("section",__f4.globals.undefined,"tc-panel tc-ownership");
 const ownHead=el("div",__f4.globals.undefined,"tc-section-head");
 ownHead.append(el("h3","Saldo per Pos"));
 ownership.append(ownHead);
 const fundList=el("div",__f4.globals.undefined,"tc-fund-balances");
 const rows=catalog.map(f=>{
  const ownCash=amount(balances,f.id,f.cash),ownQris=amount(balances,f.id,"qris");
  const ownBank=amount(balances,f.id,"mandiri");
  return {f,cash:ownCash,qris:ownQris,mandiri:ownBank,total:ownCash+ownQris+ownBank};
 }).filter(x=>x.cash!==0||x.qris!==0||x.mandiri!==0||(x.f.kind==="custom"&&x.f.active!==false));
 for(const x of rows){
  const item=el("details",__f4.globals.undefined,"tc-fund-balance");
  const summary=el("summary",__f4.globals.undefined,"tc-fund-balance-summary");
  const label=el("span",__f4.globals.undefined,"tc-balance-name");
  label.append(el("strong",x.f.name));
  if(x.f.active===false)label.append(el("small","Arsip"));
  const right=el("span",__f4.globals.undefined,"tc-balance-total");
  right.append(el("strong",rp(x.total)));
  const caret=el("span",__f4.globals.undefined,"tc-balance-caret");caret.setAttribute("aria-hidden","true");
  caret.append(tcSvgIcon('chevron-right'));
  right.append(caret);
  summary.append(label,right);item.append(summary);
  const split=el("div",__f4.globals.undefined,"tc-balance-breakdown");
  for(const [name,value] of [["Cash",x.cash],["QRIS",x.qris],["Mandiri",x.mandiri]]){
   const sub=el("div");sub.append(el("span",name),el("strong",rp(value)));split.append(sub);
  }
  item.append(split);fundList.append(item);
 }
 if(!rows.length)fundList.append(el("p","Belum ada saldo pada pos dana.","tc-muted"));
 ownership.append(fundList);saldoGrid.append(ownership);

 // Direct task screens: no tabs and no nested approval or entry accordion.
 buildSources(viewPanels.review,data,refresh);
 const transaksi=viewPanels.transaksi;
 const transaksiGrid=el("div",undefined,"tc-transaksi-layout");
 transaksi.append(transaksiGrid);
 buildForm(transaksiGrid,data,refresh);
 const entries=tidyHistory(data).sort((a,b)=>(0,__f4.globals.String)(b.date).localeCompare((0,__f4.globals.String)(a.date)));
 const recent=el("section",__f4.globals.undefined,"tc-panel tc-recent");
 const recentHeader=el("div",__f4.globals.undefined,"tc-section-head");
 recentHeader.append(el("h3","Transaksi Terakhir"));
 const seeAll=el("button","Riwayat","tc-secondary");
 seeAll.type="button";seeAll.onclick=()=>switchView("laporan",true);
 recentHeader.append(seeAll);recent.append(recentHeader);
 if(entries.length){
  for(const x of entries.slice(0,3)){
   const line=el("div",__f4.globals.undefined,"tc-recent-row");
   const info=el("div");
   const description=(0,__f4.globals.String)(x.note||"").trim();
   info.append(el("strong",description||x.kindName),el("small",formatDate(x.date)+" · "+x.kindName));
   const val=el("b",(x.kind==="incoming"?"+ ":x.kind==="outgoing"?"− ":"")+rp(x.amount));
   if(x.kind==="incoming")val.classList.add("is-income");
   if(x.kind==="outgoing")val.classList.add("is-expense");
   line.append(info,val);recent.append(line);
  }
 }else recent.append(el("p","Belum ada transaksi setelah saldo awal.","tc-muted"));
 saldo.append(recent);

 // Pengelolaan pos di bawah daftar saldo, dibuka sesuai kebutuhan.
 const fundManage=el("details",__f4.globals.undefined,"tc-fund-manage");
 fundManage.open=manageOpen===null?false:manageOpen;
 fundManage.append(el("summary","Kelola Pos Dana"));
 fundManage.addEventListener("toggle",()=>{manageOpen=fundManage.open});
 buildDynamicFund(fundManage,data,refresh);
 saldoGrid.append(fundManage);

 // Laporan: saldo pembuka, seluruh riwayat, dan cetak.
 const laporan=viewPanels.laporan;
 const reportTop=el("div",__f4.globals.undefined,"tc-report-top");
 laporan.append(reportTop);
 const history=el("section",__f4.globals.undefined,"tc-panel tc-history-panel");
 const historyHead=el("div",__f4.globals.undefined,"tc-history-head");
 const historyCount=el("span","","tc-history-count");
 historyHead.append(el("h3","Riwayat transaksi"),historyCount);
 const historyBody=el("div",__f4.globals.undefined,"tc-history-body");
 history.append(historyHead,historyBody);
 buildReportOptions(reportTop,data,renderHistory);
 const opening=openingSummary(data);
 const opened=el("details",__f4.globals.undefined,"tc-opening-recap");
 const openingTitle=el("summary",__f4.globals.undefined,"tc-opening-summary");
 const openingMeta=el("span",__f4.globals.undefined,"tc-opening-summary-copy");
 openingMeta.append(el("strong","Saldo awal (arsip)"),el("small",formatDate(opening.date)));
 const openingAmount=el("strong",rp(opening.grand),"tc-opening-summary-total");
 const openingSide=el("span",__f4.globals.undefined,"tc-opening-summary-side");
 const openingCaret=tcSvgIcon("chevron-right");
 openingSide.append(openingAmount,openingCaret);
 openingTitle.append(openingMeta,openingSide);
 opened.append(openingTitle);
 opened.append(el("p","Posisi pembuka, bukan saldo terkini.","tc-opening-explain"));
 const openingRows=opening.rows.filter(x=>x.total!==0).map(x=>[x.name,rp(x.cash),rp(x.qris),rp(x.mandiri),rp(x.total)]);
 openingRows.push(["TOTAL",rp(opening.rows.reduce((n,x)=>n+x.cash,0)),rp(opening.rows.reduce((n,x)=>n+x.qris,0)),
  rp(opening.rows.reduce((n,x)=>n+x.mandiri,0)),rp(opening.grand)]);
 simpleTable(opened,["Pos dana","Cash","QRIS","Mandiri","Total"],openingRows,"tc-balance-table");
 const mobileOpening=el("div",__f4.globals.undefined,"tc-opening-mobile");
 mobileOpening.setAttribute("aria-label","Rincian saldo awal menurut pos");
 for(const rowData of opening.rows.filter(x=>x.total!==0)){
  const item=el("details",__f4.globals.undefined,"tc-opening-mobile-item");
  const rowHead=el("summary",__f4.globals.undefined,"tc-opening-mobile-summary");
  rowHead.append(el("span",rowData.name),el("strong",rp(rowData.total)));
  const split=el("div",__f4.globals.undefined,"tc-opening-mobile-split");
  for(const [label,nominal] of [["Cash",rowData.cash],["QRIS",rowData.qris],["Mandiri",rowData.mandiri]]){
   const line=el("div");
   line.append(el("span",label),el("strong",rp(nominal)));
   split.append(line);
  }
  item.append(rowHead,split);
  mobileOpening.append(item);
 }
 opened.append(mobileOpening);
 reportTop.append(opened);
 function renderHistory(options,invalid){
 const visible=invalid?[]:entries.filter(x=>(!options.fund||x.entries.some(e=>e.fund_id===options.fund))&&(!options.from||x.date>=options.from)&&(!options.to||x.date<=options.to)&&(!options.kind||x.kind===options.kind));
 historyCount.textContent=visible.length+" transaksi";
 historyBody.replaceChildren();
 if(visible.length){
  const table=simpleTable(historyBody,["No","Tanggal","Keterangan","Pos dana / dompet","Nominal"],[],"tc-history-table");
  const tbody=table.querySelector("tbody");
  visible.forEach((x,i)=>{
   const row=el("tr");
   const index=el("td",i+1),date=el("td",formatDate(x.date));
   const desc=el("td"),flow=el("td"),nominal=el("td");
   desc.append(el("strong",x.note||x.kindName),el("small",x.kindName));
   if(x.kind==="incoming")flow.append(el("span",x.to));
   else if(x.kind==="outgoing")flow.append(el("span",x.from));
   else flow.append(el("small","Dari "+x.from),el("span","Ke "+x.to));
   nominal.append(el("strong",(x.kind==="incoming"?"+":x.kind==="outgoing"?"−":"")+rp(x.amount),x.kind==="incoming"?"is-income":x.kind==="outgoing"?"is-expense":""));
   row.append(index,date,desc,flow,nominal);tbody.append(row);
  });
  const mobileHistory=el("div",__f4.globals.undefined,"tc-mobile-history");
  mobileHistory.setAttribute("aria-label","Daftar riwayat transaksi");
  for(const x of visible){
   const item=el("details",__f4.globals.undefined,"tc-mobile-history-item");
   const summary=el("summary");
   const left=el("span",__f4.globals.undefined,"tc-mobile-history-copy");
   const note=(0,__f4.globals.String)(x.note||"").trim();
   left.append(el("strong",note||x.kindName));
   const detailLocation=x.kind==="incoming"?x.to:x.kind==="outgoing"?x.from:x.from+" ke "+x.to;
   const dateText=[formatDate(x.date),x.kind==="incoming"||x.kind==="outgoing"?detailLocation:x.kindName].filter(__f4.globals.Boolean).join(" · ");
   left.append(el("small",dateText));
   const right=el("span",__f4.globals.undefined,"tc-mobile-history-side");
   const value=el("b",(x.kind==="incoming"?"+ ":x.kind==="outgoing"?"− ":"")+rp(x.amount));
   if(x.kind==="incoming")value.classList.add("is-income");
   if(x.kind==="outgoing")value.classList.add("is-expense");
   const caret=el("span",__f4.globals.undefined,"tc-mobile-history-caret");
   caret.setAttribute("aria-hidden","true");
   caret.append(tcSvgIcon("chevron-right"));
   right.append(value,caret);
   summary.append(left,right);
   const expanded=el("div",__f4.globals.undefined,"tc-mobile-history-detail");
   for(const [label,valueText] of [["Dari",x.from],["Ke",x.to],["Keterangan",x.note||"—"]]){
    const row=el("div");
    row.append(el("span",label),el("strong",valueText||"—"));
    expanded.append(row);
   }
   item.append(summary,expanded);
   mobileHistory.append(item);
  }
  historyBody.append(mobileHistory);
 }else historyBody.append(el("p",invalid?"Periksa kembali rentang tanggal.":"Tidak ada transaksi sesuai filter.","tc-muted"));
 }
 if(!data.riwayatLengkap)history.append(el("p","Riwayat panjang; ekspor riwayat dinonaktifkan agar tidak terpotong.","tc-status"));
 laporan.append(history);
 switchView(views.some(x=>x.id===activeView)?activeView:"saldo",false);
}
async function open(resetView=true){
 if(resetView)activeView="saldo";
 const loading=heading("Pusat Keuangan","Memuat saldo…");
 main.replaceChildren(loading);
 try{const data=await fetchData();if(main.contains(loading))render(data)}
 catch(e){if(main.contains(loading))main.append(el("p",e.message,"tc-status"))}
}
// Baca ulang sumber tanpa menulis saldo. Jangan mengganti form yang sedang diedit.
let polling=false;
(0,__f4.globals.setInterval)(async()=>{
 if(polling||!__f4.globals.document.querySelector(".tc-center")||__f4.globals.document.hidden||!current?.confirmed)return;
 const initialCenter=main.querySelector(".tc-center");
 if(!initialCenter)return;
 polling=true;
 try{
  const latest=await fetchData();
  if(!main.contains(initialCenter))return;
  const before=(current.sources||[]).map(x=>x.type+":"+x.id).sort().join("|");
  const after=(latest.sources||[]).map(x=>x.type+":"+x.id).sort().join("|");
  if(before!==after){
   const center=__f4.globals.document.querySelector(".tc-center");
   if(center&&!center.querySelector(".tc-new-source")){
    const alert=el("div",__f4.globals.undefined,"tc-new-source");
    alert.append(el("span","Ada perubahan transaksi yang perlu diperiksa."));
    const button=el("button","Lihat","tc-secondary");button.type="button";button.onclick=()=>{if(main.contains(initialCenter)&&!initialCenter.querySelector('[data-tc-saving="1"]')){activeView="review";void open(false)}};
    alert.append(button);center.insertBefore(alert,center.children[1]||null);
   }
  }
 }catch(e){/* Dashboard lama tetap tampil bila jaringan putus. */}
 finally{polling=false}
},45000);
__f4.window.f4OpenTreasuryCenter=open;
})();

});

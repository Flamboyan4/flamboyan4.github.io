import {confirmDialog,notify} from "/portal-live/site-dialog.js?v=20261206-shared-dialog-pdf-v35";
import {emptyLedger,exportRecoveryKey,importKey,sealPart,openPart,ledgerPart,combineParts,deviceKey,cachedParts,planSync,summarize,validateLedger} from "./vault.mjs?v=20261206-settings-manager-v60";
import {detectRecurring,routineForecast,frequencyLabel,addMonths} from "./routine.mjs";
import {analyzeExpenses,expenseTips,priorityLabel as defaultPriorityLabel,priorities} from "./expense-analysis.mjs?v=20261207-analysis-period-v62a";
import {buildStatement,kindLabel} from "./statement.mjs?v=20261206-statement-order-v61";
import {budgetOverview,goalOverview,categoryKey} from "./planning.mjs?v=20261206-priority-v55";
import {installFields,refreshFields,closeFields,shortDate} from "./fields.mjs?v=20261206-report-polish-v51";
import {wealthOverview,makeSettlement,settlementEntries} from "./wealth.mjs?v=20261206-priority-v55";
import {forecastMonth} from "./forecast.mjs?v=20261206-priority-v55";
import {billOccurrences,nextBillOccurrence,assertBillPayment,calendarModel,upcomingBills} from "./bills.mjs?v=20261206-reminders-v1";
import {statementXLSX} from "./xlsx.mjs?v=20261206-priority-v55";
import {correctTransaction} from "./correction.mjs?v=20261206-priority-v55";
import {walletTypes,activeWallets,defaultWallet,walletLabel,assertActiveWallet,updateWallet,archiveWallet,moveWallet} from "./wallets.mjs?v=20261206-priority-v55";
import {BACKUP_LIMIT,parseRecovery,manifestEqual,makeBackup,verifyBackup,prepareRestore} from "./backup.mjs?v=20261206-settings-manager-v60";
const API="https://api.flamboyan4.web.id", endpoint="/api/v2/personal/vault";
const $=id=>document.getElementById(id), form=$("transaction-form"), fmt=new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0});
let managedAccess=false,linkedAccess=false;let owner,key,records=new Map(),ledger,visible=false,busy=false,page="home",epoch=0,activeTemplate=null,analysisPeriod="month",statementPage=0,reportView="statement",editingGoal=null,editingWealth=null,forecastExpanded=false,calendarDate=null,activeBillDue=null,settlingWealth=null,editingTransaction=null,historyPage=0,editingWallet=null,recoveryVerified=false,generation=null,version=null,transactionView="entry";
const localDate=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));return [parts.year,parts.month,parts.day].join("-")};
let renderingHome=false;
const showAmounts=()=>!renderingHome||visible;
const amount=n=>showAmounts()?fmt.format(n):"Rp ••••••";
async function request(path,options={}){
 let res;try{res=await fetch(API+path,{credentials:"include",cache:"no-store",...options})}catch{const e=Error("Koneksi tidak tersedia. Coba kembali saat tersambung.");e.code="network_unavailable";throw e}let data;try{data=await res.json()}catch{const e=Error("Layanan tidak tersedia.");e.status=res.status;e.code="service_unavailable";throw e}
 if(!res.ok||!data.ok){const e=Error(data.error||"Layanan tidak tersedia.");e.status=res.status;e.code=data.code||"";throw e}return data;
}
const statusTimers=new WeakMap();
function setStatus(id,s,transient=false){
 const el=$(id);if(!el)return;clearTimeout(statusTimers.get(el));statusTimers.delete(el);el.textContent=s;
 if(transient&&s){const stamp=epoch;statusTimers.set(el,setTimeout(()=>{statusTimers.delete(el);if(epoch===stamp&&el.textContent===s)el.textContent=""},3000))}
}
function message(s,transient=false){const local=page==="transactions"&&transactionView==="entry";setStatus("message",local?"":s,transient);setStatus("transaction-status",local?s:"",transient)}
let personalConfirmPending=false;
async function confirmPersonal(message,options={}){
 if(personalConfirmPending)return false;
 const stamp=epoch,expected=owner,revision=version;personalConfirmPending=true;closeFields();
 try{const accepted=await confirmDialog(message,{accent:"#087e8b",dismissOutside:true,...options});if(!accepted||stamp!==epoch||expected!==owner)return false;if(revision!==version){await notify("Data berubah. Periksa kembali sebelum melanjutkan.",{accent:"#087e8b",dismissOutside:true});return false}return true}finally{personalConfirmPending=false}
}
function gate(s){hidePersonalSidebarTip();finishPull();document.body.removeAttribute("data-personal-balance-header");document.body.removeAttribute("data-personal-loading");$("app").hidden=true;$("dock").hidden=true;$("gate").hidden=false;$("status").textContent=s;$("gate-actions").replaceChildren()}
function button(label,fn){const b=document.createElement("button");b.textContent=label;b.type="button";b.addEventListener("click",fn);$("gate-actions").append(b);return b}
function link(){const a=document.createElement("a");a.href="/";a.textContent="Kembali ke Portal Utama / login";$("gate-actions").append(a)}
function lock(s){window.F4PdfEngine?.close();for(const d of document.querySelectorAll("dialog.f4-site-dialog[open]"))d.close();$("analysis-category-dialog").close();$("analysis-category-body").replaceChildren();$("analysis-category-title").textContent="Kategori";analysisSelection=null;scheduleView="upcoming";walletTrack.scrollLeft=0;$("home-wallet-controls").hidden=true;$("home-wallet-position").textContent="";for(const id of ["statement-flow-chart","statement-category-chart","analysis-donut"])$(id).replaceChildren();$("statement-period-caption").textContent="";$("statement-flow-caption").textContent="";resetPersonalIdentity();for(const id of ["category-dialog","details-dialog","transfer-dialog","correction-editor"])$(id).close();for(const id of ["category-form","details-form","transfer-form","correction-form"])$(id).reset();$("category-list").replaceChildren();$("legacy-favorites").replaceChildren();$("transfer-form").elements.wallet.replaceChildren();$("transfer-form").elements.target.replaceChildren();setStatus("category-status","");$("details-status").textContent="";$("transfer-status").textContent="";formatEntryAmount("",null,$("transfer-amount"));$("history-search").value="";historyStarOnly=false;historyMonth="";$("history-period-dialog").close();$("history-period-form").reset();$("history-calendar").setAttribute("aria-pressed","false");$("history-filter-label").textContent="Semua transaksi";$("history-filter-label").dataset.active="false";$("history-favorites").setAttribute("aria-pressed","false");entryPriority="unknown";entryProduct=null;renderDetailIndicator();$("reminder-bell").hidden=true;$("reminder-count").hidden=true;$("reminder-dialog").close();for(const id of settingsManagerIds)$(id).close();for(const id of ["settings-wallet-list","settings-favorite-list","priority-expense-list","priority-name-fields","priority-filter"])$(id).replaceChildren();$("priority-expense-summary").textContent="";$("reminder-form").reset();$("reminder-list").replaceChildren();$("reminder-home-total").textContent="";setStatus("reminder-status","");++epoch;checkAgain=false;managedAccess=false;setSyncState("idle");$("backup-options").open=false;$("advanced-options").open=false;generation=null;version=null;$("delete-form").reset();$("delete-tools").open=false;key=null;ledger=null;owner=null;records.clear();visible=false;activeTemplate=null;activeBillDue=null;$("template-unlink").hidden=true;$("entry-save").disabled=false;$("template-context").textContent="";$("template-context").hidden=true;for(const id of ["home-spending-chart","home-plan-preview","analysis-chart","wealth-chart","home-wallets","wallets","recent","transactions","home-routines","suggestions","analysis-totals","analysis-categories","analysis-priority","analysis-tips","analysis-plan","analysis-products","statement-summary","statement-categories","statement-table","statement-paper","statement-transfer-summary","budget-summary","budget-list","goal-list","budget-category-options","wealth-summary","wealth-assets","wealth-debts","wealth-receivables","forecast-summary","forecast-breakdown","forecast-list","calendar-grid","bill-history","forecast-chart","archived-wallets"])$(id).replaceChildren();for(const id of ["total","wallet-total","wallet-count","income","expense","analysis-home","analysis-dates","analysis-coverage","statement-count","statement-error","planning-home","planning-status","wealth-home","wealth-status","free-home","forecast-period","forecast-warning","calendar-month","calendar-filter","settlement-remaining","correction-info","correction-error","history-count","wallet-error","backup-status","transaction-status"])$(id).textContent="";$("statement-paper").replaceChildren();closeFields();$("recovery-check").value="";$("backup-check").value="";$("recovery-tools").open=false;$("backup-tools").open=false;recoveryVerified=false;editingTransaction=null;historyPage=0;$("correction-form").reset();$("correction-form").elements.wallet.replaceChildren();$("correction-form").elements.target.replaceChildren();$("correction-editor").close();$("correction-info").textContent="";$("correction-error").textContent="";settlingWealth=null;$("settlement-form").reset();$("settlement-form").elements.wallet.replaceChildren();$("settlement-editor").close();forecastExpanded=false;calendarDate=null;$("bill-history-title").querySelector(".summary-label").textContent="";editingWealth=null;$("wealth-form").reset();$("wealth-cancel").hidden=true;$("wealth-editor").close();$("wealth-editor").querySelector(".summary-label").textContent="Tambah aset, utang atau piutang";editingGoal=null;$("goal-cancel").hidden=true;$("goal-editor").querySelector(".summary-label").textContent="Tambah target";$("budget-form").reset();$("goal-form").reset();$("goal-form").elements.wallet.replaceChildren();$("budget-editor").close();$("goal-editor").close();$("statement-transfers").open=false;$("statement-wallet").replaceChildren(new Option("Semua dompet","all"));form.reset();form.elements.category.replaceChildren(new Option("Pilih kategori",""));formatEntryAmount("");form.elements.wallet.replaceChildren();editingWallet=null;$("wallet-form").reset();$("wallet-form").elements.opening.readOnly=false;$("wallet-form").elements.primary.disabled=false;$("wallet-editor-title").textContent="Tambah dompet";$("wallet-editor").close();$("wallet-actions-dialog").close();$("wallet-action-list").replaceChildren();$("wallet-actions-title").textContent="Pengaturan dompet";$("wallet-archive").open=false;gate(s);link()}
function row(title,sub,value){const el=document.createElement("div");el.className="item";const left=document.createElement("div"),label=document.createElement("strong"),detail=document.createElement("small"),right=document.createElement("b");label.textContent=title;detail.textContent=sub;right.textContent=value;left.append(label,detail);el.append(left,right);return el}
function list(id,rows,empty){const el=$(id);el.replaceChildren(...rows);if(!rows.length&&empty){const p=document.createElement("p");p.className="empty";const ns="http://www.w3.org/2000/svg",s=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");s.setAttribute("fill","none");s.setAttribute("stroke","currentColor");s.setAttribute("stroke-width","1.5");path.setAttribute("d","M4 5h16v14H4zM4 13h5l1 3h4l1-3h5M8 9h8");s.append(path);p.append(s,document.createTextNode(empty));el.append(p)}}
const transactionRank={expense:0,transfer:1,income:2};
const newestFirst=(a,b)=>b.date.localeCompare(a.date)||transactionRank[a.type]-transactionRank[b.type];
function transactionRows(txs,manage=true){return txs.map(t=>{
 const walletText=(ledger.wallets.find(w=>w.id===t.wallet)?.name||"")+(t.type==="transfer"?" → "+(ledger.wallets.find(w=>w.id===t.target)?.name||""):"");const full=(t.date>localDate()?"Terjadwal · ":"")+shortDate(t.date)+" · "+walletText+(t.note?" · "+t.note:"");
 const title=t.note||t.product?.name||t.category,sub=[title!==t.category?t.category:"",walletText,t.date>localDate()?"Terjadwal":""].filter(Boolean).join(" · ");
 const el=row(title,manage?sub:[shortDate(t.date),sub].filter(Boolean).join(" · "),(t.type==="expense"?"−":t.type==="income"?"+":"")+amount(t.amount));
 {el.classList.add("transaction-brief");el.dataset.type=t.type;const glyph=document.createElement("span");glyph.className="transaction-glyph";const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");const p=document.createElementNS(s.namespaceURI,"path");p.setAttribute("d",t.type==="income"?"M17 7 7 17M7 7v10h10":t.type==="expense"?"M7 17 17 7M7 7h10v10":"M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4");s.append(p);glyph.append(s);el.prepend(glyph);if(!manage)return el;}
 const details=document.createElement("details");details.className="transaction-item";details.dataset.date=t.date;el.querySelector("small").title=full;el.querySelector("strong").title=title;
 const summary=document.createElement("summary");summary.setAttribute("aria-label","Rincian transaksi "+title);const starred=(ledger.templates||[]).some(f=>sameFavorite(f,t));const star=iconButton(starred?"Lepas favorit":"Tambahkan ke favorit","star",()=>favoriteTransaction(t));star.className="history-star";star.setAttribute("aria-pressed",String(starred));star.addEventListener("click",e=>{e.preventDefault();e.stopPropagation()});summary.append(el,star);details.append(summary);
 const tools=document.createElement("div");tools.className="transaction-tools";const copy=document.createElement("p");copy.className="history-detail-copy";copy.textContent=t.product?[t.product.name!==title?t.product.name:"",t.product.quantity+" "+t.product.unit].filter(Boolean).join(" · "):"";if(copy.textContent)tools.append(copy);
 const actions=document.createElement("div");actions.className="routine-actions";
 if(!t.wealthId)actions.append(iconButton("Gunakan ulang transaksi","repeat",()=>fillTransaction(t)));
 actions.append(iconButton("Koreksi transaksi","edit",()=>openCorrection(t.id)),iconButton("Hapus transaksi","trash",()=>deleteTransaction(t.id)));tools.append(actions);

 details.append(tools);return details
})}
function chevron(){const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");const p=document.createElementNS(s.namespaceURI,"path");p.setAttribute("d","m6 9 6 6 6-6");s.append(p);return s}
function selectWallets(){
 const v=form.elements,old=v.wallet.value,active=activeWallets(ledger),hasDraft=!!v.amount.value;
 const opts=[new Option("Pilih dompet",""),...active.map(w=>new Option(w.name,w.id))];opts[0].disabled=true;
 v.wallet.replaceChildren(...opts);v.wallet.value=active.length===1?active[0].id:active.some(w=>w.id===old)?old:old&&hasDraft?"":defaultWallet(ledger)?.id||"";if(active.length===1&&hasDraft&&old&&old!==v.wallet.value)message("Dompet tersedia berubah. Periksa dompet sebelum menyimpan.");
 $("wallet-transfer").hidden=active.length<2;$("home-transfer").hidden=active.length<2;toggleTarget();
 if($("transfer-dialog").open)refreshTransferWallets();
}
const icons={more:"M12 5h.01M12 12h.01M12 19h.01",archive:"M4 8h16v13H4zM3 3h18v5H3zM9 12h6",restore:"M4 12a8 8 0 1 1 2 6M4 5v7h7",star:"M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",up:"m6 15 6-6 6 6",down:"m6 9 6 6 6-6",repeat:"M4 7h13l-3-3m3 3-3 3M20 17H7l3 3m-3-3 3-3",plus:"M12 5v14M5 12h14",edit:"M4 20h4L20 8l-4-4L4 16v4zM13 7l4 4",trash:"M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7m4-7v7"};
function iconButton(label,icon,fn){
 const b=document.createElement("button");b.type="button";b.title=label;b.setAttribute("aria-label",label);
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");
 const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",icons[icon]);svg.append(path);b.append(svg);b.addEventListener("click",fn);return b;
}
const entryAmount=$("entry-amount");
let entryPriority="unknown",entryProduct=null,historyStarOnly=false,historyMonth="",categoryMode="pick";
function amountDigits(value){return String(value).replace(/\./g,"")}
function formatEntryAmount(value,caret=null,entryAmount=$("entry-amount")){
 const raw=String(value);
 if(!/^[\d.]*$/.test(raw)){entryAmount.setCustomValidity("Masukkan nominal dalam rupiah bulat.");return false}
 const digits=amountDigits(raw).replace(/^0+(?=\d)/,""),formatted=digits.replace(/\B(?=(\d{3})+(?!\d))/g,".");
 entryAmount.value=formatted;entryAmount.setCustomValidity(digits&&(!Number.isSafeInteger(Number(digits))||Number(digits)<1)?"Nominal tidak valid.":"");
 entryAmount.style.setProperty("--amount-ch",String(Math.max(1,formatted.length)));
 entryAmount.parentElement.style.setProperty("--amount-font",formatted.length>14?"20px":formatted.length>10?"26px":"clamp(32px,8vw,42px)");
 if(caret!==null){const count=raw.slice(0,caret).replace(/\D/g,"").length;let pos=0,seen=0;while(pos<formatted.length&&seen<count){if(/\d/.test(formatted[pos]))seen++;pos++}entryAmount.setSelectionRange(pos,pos)}
 return true;
}
entryAmount.addEventListener("input",()=>formatEntryAmount(entryAmount.value,entryAmount.selectionStart));entryAmount.closest(".amount-field").addEventListener("click",e=>{if(e.target!==entryAmount){entryAmount.focus();entryAmount.setSelectionRange(entryAmount.value.length,entryAmount.value.length)}});$("transfer-amount").addEventListener("input",e=>formatEntryAmount(e.target.value,e.target.selectionStart,e.target));
function resetEntry(type=form.elements.type.value){
 clearTemplate();const v=form.elements;v.type.value=type;formatEntryAmount("");v.category.value="";v.note.value="";v.wallet.value=defaultWallet(ledger)?.id||"";entryPriority="unknown";entryProduct=null;v.date.value=localDate();toggleTarget();renderCategories();renderDetailIndicator();refreshFields();
}
function clearTemplate(){activeTemplate=null;activeBillDue=null;$("template-unlink").hidden=true;$("entry-save").disabled=false;$("template-context").hidden=true;$("template-context").textContent=""}
function fillTransaction(t,templateId=null,detected=false,due=null){
 if(!ledger||busy)return;if(detected){openSuggestedReminder(t);return;}
 if(t.type==="transfer"){openTransfer(t);return}navigate("transactions");setTransactionView("entry");clearTemplate();
 const v=form.elements;v.type.value=t.type;v.wallet.value=activeWallets(ledger).some(w=>w.id===t.wallet)?t.wallet:"";toggleTarget();formatEntryAmount(t.amount);renderCategories(t.category);v.note.value=t.note||"";entryPriority=t.priority||"unknown";entryProduct=t.product?{...t.product}:null;renderDetailIndicator();v.date.value=localDate();
 if(templateId){activeTemplate=templateId;activeBillDue=due;$("template-context").textContent=due?"Bayar tagihan periode "+shortDate(due)+" · "+t.category:"";$("template-context").hidden=!due;$("template-unlink").hidden=!due}
 refreshFields();
}
function templateRow(t,mode,prediction=null){
 const subtitle=mode==="suggestion"?frequencyLabel(t.interval)+" · 3 transaksi terdeteksi · Perkiraan "+t.next
 :prediction?(t.kind==="bill"?"Tagihan rutin":"Kebutuhan rutin")+" · "+frequencyLabel(t.interval)+" · "+(prediction.late?"Lewat perkiraan ":prediction.due?"Perkiraan hari ini ":"Perkiraan ")+prediction.next:"Favorit";
 const el=row(t.category+(t.note?" · "+t.note:""),subtitle,amount(t.amount));el.classList.add("routine-item");
 const actions=document.createElement("div");actions.className="routine-actions";
 if(mode==="suggestion")actions.append(iconButton("Buat pengingat","plus",()=>openSuggestedReminder(t)));
 else{
  actions.append(iconButton(t.firstDue?"Catat pembayaran tagihan":"Gunakan pintasan","repeat",()=>{
   if($("settings-favorite-dialog").open)$("settings-favorite-dialog").close();if($("routine-editor-dialog").open)$("routine-editor-dialog").close();if($("reminder-dialog").open)$("reminder-dialog").close();if(t.kind==="bill"&&t.firstDue){const b=nextBillOccurrence(t,ledger.transactions,localDate());if(!b){message("Tidak ada periode terbuka.");return}fillTransaction(t,t.id,false,b.due)}
   else fillTransaction(t,t.id);
  }));
  if(mode==="manage"&&t.kind==="bill"&&t.firstDue)actions.append(iconButton("Ubah jadwal","edit",()=>editRoutine(t)));
  if(mode==="manage")actions.append(iconButton(t.kind==="favorite"?"Hapus favorit":"Hapus pengingat","trash",async()=>{if(!ledger||busy||!await confirmPersonal(t.kind==="favorite"?"Hapus favorit ini?":"Hapus pengingat ini? Riwayat pembayaran tetap tersimpan."))return;try{await save({...ledger,templates:(ledger.templates||[]).filter(x=>x.id!==t.id)},"wallets");if(activeTemplate===t.id)clearTemplate()}catch(e){message(e.message)}}));
 }
 el.append(actions);return el;
}
function reminderItems(){
 const today=localDate(),next=addMonths(today.slice(0,7)+"-01",1),endDate=new Date(addMonths(next,1)+"T00:00:00Z");endDate.setUTCDate(0);const end=endDate.toISOString().slice(0,10);
 const templates=ledger.templates||[],fixed=upcomingBills(templates,ledger.transactions,today).map(x=>({...x,estimated:false}));
 const estimates=templates.filter(t=>t.type==="expense"&&t.kind!=="favorite"&&!(t.kind==="bill"&&t.firstDue)).map(t=>{const p=routineForecast(t,ledger.transactions.filter(x=>x.templateId===t.id),today);return {templateId:t.id,due:p.next,amount:t.amount,label:t.category,status:p.next<today?"overdue":"open",estimated:true}}).filter(x=>x.due<=end);
 return [...fixed,...estimates].sort((a,b)=>a.due.localeCompare(b.due));
}
function renderReminders(previewOnly=false){
 const items=reminderItems(),today=localDate(),next=addMonths(today.slice(0,7)+"-01",1).slice(0,7),upcoming=items.filter(x=>x.due.slice(0,7)===next),urgent=items.filter(x=>x.due<=new Date(Date.parse(today+"T00:00:00Z")+settingsPrefs.days*86400000).toISOString().slice(0,10));
 $("reminder-bell").hidden=false;$("reminder-count").hidden=!settingsPrefs.badge||!urgent.length;$("reminder-count").textContent=urgent.length>99?"99+":String(urgent.length);$("reminder-bell").setAttribute("aria-label","Pengingat pembayaran"+(urgent.length?", "+urgent.length+" mendekati atau lewat jatuh tempo":""));
 $("reminder-home-text").textContent=upcoming.length?upcoming.length+" kebutuhan bulan depan":items.length?items.length+" kebutuhan belum dicatat":"Tambah pengingat bulanan";
 const shown=upcoming.length?upcoming:items;
 $("reminder-home-total").textContent=shown.length?(visible?fmt.format(shown.reduce((s,x)=>s+x.amount,0)):"Rp ••••••"):"";
 if(previewOnly)return;
 const root=$("reminder-list");root.replaceChildren();
 const groups=[["Lewat jatuh tempo",items.filter(x=>x.due<today)],["Bulan ini",items.filter(x=>x.due>=today&&x.due.slice(0,7)!==next)],["Bulan depan",upcoming]];
 for(const [label,rows] of groups){if(!rows.length)continue;const section=document.createElement("section"),title=document.createElement("h3");title.textContent=label;section.append(title);for(const item of rows){const button=document.createElement("button"),date=document.createElement("span"),day=document.createElement("strong"),mon=document.createElement("small"),copy=document.createElement("span"),name=document.createElement("strong"),desc=document.createElement("small"),value=document.createElement("b");button.type="button";button.className="reminder-item";date.className="reminder-date";day.textContent=Number(item.due.slice(8));mon.textContent=shortDate(item.due).split(" ")[1];date.append(day,mon);copy.className="reminder-copy";name.textContent=item.label;desc.textContent=item.estimated?"Perkiraan · "+shortDate(item.due):item.due<today?"Lewat jatuh tempo":"Jatuh tempo "+shortDate(item.due);copy.append(name,desc);value.textContent=fmt.format(item.amount);button.append(date,copy,value);button.addEventListener("click",()=>{const template=(ledger.templates||[]).find(t=>t.id===item.templateId);if(!template||busy)return;$("reminder-dialog").close();fillTransaction(template,template.id,false,item.estimated?null:item.due)});section.append(button)}root.append(section)}
 if(!items.length){const p=document.createElement("p");p.className="empty";p.textContent="Belum ada kebutuhan yang perlu diingatkan.";root.append(p)}
 const form=$("reminder-form"),sel=form.elements.wallet,old=sel.value;sel.replaceChildren(...activeWallets(ledger).map(w=>new Option(w.name,w.id)));sel.value=activeWallets(ledger).some(w=>w.id===old)?old:defaultWallet(ledger)?.id||"";
}
function openReminders(record=true){const dialog=$("reminder-dialog");if(!ledger||dialog.open)return;renderReminders();setStatus("reminder-status","");if(record!==false&&history.state?.f4PersonalInbox!==true)history.pushState({...history.state,f4PersonalInbox:true},"",location.href);dialog.showModal();fitWalletDialogs();$("reminder-bell").setAttribute("aria-expanded","true");$("reminder-inbox-content").scrollTop=0;refreshFields();$("reminder-close").focus({preventScroll:true})}
$("reminder-bell").addEventListener("click",openReminders);$("reminder-home").addEventListener("click",openReminders);
$("reminder-close").addEventListener("click",()=>requestDialogClose($("reminder-dialog")));
$("reminder-dialog").addEventListener("close",()=>{closeFields();$("reminder-bell").setAttribute("aria-expanded","false");if(history.state?.f4PersonalInbox===true)history.back()});
window.addEventListener("popstate",async()=>{const d=$("reminder-dialog");if(history.state?.f4PersonalInbox===true){if(ledger)openReminders(false);else{const state={...history.state};delete state.f4PersonalInbox;history.replaceState(state,"",location.href)}return}if(d.open){await requestDialogClose(d);if(d.open&&ledger)history.pushState({...history.state,f4PersonalInbox:true},"",location.href)}});
if(history.state?.f4PersonalInbox===true){const state={...history.state};delete state.f4PersonalInbox;history.replaceState(state,"",location.href)}
let editingRoutine=null;
function openRoutineManager(add=false){if(!ledger||busy)return;openSettingsManager("routine-editor-dialog");$("routine-management").open=true;if(add)newRoutine()}
function newRoutine(){const f=$("reminder-form");editingRoutine=null;f.reset();f.hidden=false;f.elements.due.disabled=false;f.elements.interval.disabled=false;const today=localDate();f.elements.due.min=new Date(Date.parse(today+"T00:00:00Z")+86400000).toISOString().slice(0,10);f.elements.due.value=addMonths(today,1);f.elements.wallet.value=defaultWallet(ledger)?.id||"";refreshFields();f.elements.category.focus()}
function editRoutine(t){if(!ledger||busy)return;openRoutineManager();newRoutine();editingRoutine=t.id;const v=$("reminder-form").elements;v.category.value=t.category;v.amount.value=t.amount;v.wallet.value=t.wallet;v.due.value=t.firstDue;v.due.min=addMonths(t.anchor,0);v.interval.value=String(t.interval);const locked=ledger.transactions.some(x=>x.templateId===t.id);v.due.disabled=locked;v.interval.disabled=locked;setStatus("reminder-status",locked?"Jadwal awal dan interval dikunci karena sudah memiliki riwayat pembayaran. Nominal, nama, dan dompet masih bisa diubah.":"Ubah jadwal pengingat.");refreshFields()}
$("reminder-add").addEventListener("click",()=>openRoutineManager(true));
$("routine-add").addEventListener("click",newRoutine);
$("routine-editor-dialog").addEventListener("close",()=>{editingRoutine=null;$("reminder-form").reset();$("reminder-form").hidden=true;$("routine-management").open=false;$("routine-suggestions").open=false;setStatus("reminder-status","")});
$("reminder-form").addEventListener("submit",async e=>{e.preventDefault();if(!ledger||busy)return;const f=e.currentTarget,v=f.elements,today=localDate(),due=v.due.value;try{assertActiveWallet(ledger,v.wallet.value);const old=(ledger.templates||[]).find(t=>t.id===editingRoutine);if(!old&&due<=today)throw Error("Pilih tanggal mendatang.");if(old&&due<=old.anchor)throw Error("Tanggal awal harus setelah tanggal pembuatan jadwal.");const item={...(old||{}),id:old?.id||crypto.randomUUID(),kind:"bill",type:"expense",wallet:v.wallet.value,target:null,amount:Number(v.amount.value),category:v.category.value.trim(),note:old?.note||"",anchor:old?.anchor||today,firstDue:due,interval:Number(v.interval.value),priority:old?.priority||"unknown"};if((ledger.templates||[]).some(t=>t.id!==item.id&&t.kind==="bill"&&t.type==="expense"&&t.wallet===item.wallet&&t.category.toLowerCase()===item.category.toLowerCase()&&t.firstDue===item.firstDue&&t.interval===item.interval))throw Error("Pengingat ini sudah ada.");await save({...ledger,templates:[...(ledger.templates||[]).filter(t=>t.id!==item.id),item]},"wallets");editingRoutine=null;f.reset();f.hidden=true;renderReminders();setStatus("reminder-status","Pengingat tersimpan.",true)}catch(e){setStatus("reminder-status",e.message)}});
function renderRoutines(){
 const templates=ledger.templates||[],routines=templates.filter(t=>t.kind!=="favorite"),today=localDate();
 const linked=new Map();for(const tx of ledger.transactions)if(tx.templateId){if(!linked.has(tx.templateId))linked.set(tx.templateId,[]);linked.get(tx.templateId).push(tx)}
 const forecasts=new Map(routines.map(t=>{const tx=linked.get(t.id)||[];const fixed=t.kind==="bill"&&t.firstDue?nextBillOccurrence(t,tx,today):null;return [t.id,fixed?{next:fixed.due,late:fixed.due<today,due:fixed.due===today}:routineForecast(t,tx,today)]}));
 const ordered=[...routines].sort((a,b)=>forecasts.get(a.id).next.localeCompare(forecasts.get(b.id).next));
 list("home-routines",ordered.map(t=>templateRow(t,"manage",forecasts.get(t.id))),"Belum ada pengingat.");
 
 const suggestions=detectRecurring(ledger.transactions,today,templates).filter(t=>t.type==="expense").slice(0,20);
 $("routine-suggestions").hidden=!suggestions.length;list("suggestions",suggestions.map(t=>templateRow(t,"suggestion")),"");
}
function openSuggestedReminder(t){
 if(!ledger||busy)return;openRoutineManager();newRoutine();
 const f=$("reminder-form"),v=f.elements;f.hidden=false;
 v.category.value=t.category;v.amount.value=t.amount;v.wallet.value=activeWallets(ledger).some(w=>w.id===t.wallet)?t.wallet:defaultWallet(ledger)?.id||"";
 const today=localDate();v.due.min=new Date(Date.parse(today+"T00:00:00Z")+86400000).toISOString().slice(0,10);v.due.value=t.next>today?t.next:addMonths(today,1);v.interval.value=String(t.interval||1);
 $("reminder-status").textContent="Periksa sebelum menyimpan.";refreshFields();f.scrollIntoView({block:"nearest"});
}
function sameFavorite(f,t){return f.kind==="favorite"&&(f.sourceTxId?f.sourceTxId===t.id:f.type===t.type&&f.wallet===t.wallet&&(f.target||null)===(t.target||null)&&f.amount===t.amount&&f.category===t.category&&f.note===(t.note||""))}
async function favoriteTransaction(t){
 if(!ledger||busy)return;if(page==="transactions"&&transactionWide.matches)setTransactionView("history");
 const existing=(ledger.templates||[]).filter(f=>sameFavorite(f,t));if(existing.length){try{await save({...ledger,templates:ledger.templates.filter(f=>!existing.includes(f))},"wallets");message("Favorit dilepas.",true)}catch(e){message(e.message)}return}
 const item={id:crypto.randomUUID(),kind:"favorite",sourceTxId:t.id,type:t.type,wallet:t.wallet,target:t.type==="transfer"?t.target:null,amount:t.amount,category:t.category,note:t.note||"",anchor:t.date,interval:0,...(t.type==="expense"?{priority:t.priority||"unknown"}:{})};
 try{await save({...ledger,templates:[...(ledger.templates||[]),item]},"wallets");message("Ditambahkan ke Favorit.",true)}catch(e){message(e.message)}
}
$("template-unlink").addEventListener("click",clearTemplate);
$("open-history").addEventListener("click",()=>{navigate("transactions");setTransactionView("history")});
const signed=n=>!showAmounts()?"Rp ••••••":(n>0?"+":n<0?"−":"")+fmt.format(Math.abs(n));
function deltaText(x){
 if(!showAmounts())return "Perubahan disembunyikan";
 if(x.previous===0&&x.current>0)return "Baru tercatat · "+signed(x.delta);
 return signed(x.delta)+(x.percent===null?"":" ("+(x.percent>0?"+":"")+new Intl.NumberFormat("id-ID",{maximumFractionDigits:1}).format(x.percent)+"%)");
}
const planNames={unknown:"Belum ditandai",planned:"Terencana",unplanned:"Tidak terencana",impulse:"Impulsif"};
function planControl(t){
 const sel=document.createElement("select");sel.className="purchase-edit";sel.setAttribute("aria-label","Rencana pembelian "+t.category+" "+t.date);
 for(const value of Object.keys(planNames)){const o=document.createElement("option");o.value=value;o.textContent=planNames[value];sel.append(o)}
 sel.value=t.purchasePlan||"unknown";
 sel.addEventListener("change",async()=>{if(!ledger||busy){sel.value=t.purchasePlan||"unknown";return}const chosen=sel.value;sel.disabled=true;
 try{await save({...ledger,transactions:ledger.transactions.map(x=>x.id===t.id?{...x,purchasePlan:chosen}:x)},t.date.slice(0,7));message("Rencana pembelian diperbarui. Saldo tidak berubah.",true)}
 catch(e){sel.value=t.purchasePlan||"unknown";message(e.message)}finally{sel.disabled=false}
 });return sel;
}
function productComparison(p){
 const el=document.createElement("section");el.className="product-visual";const h=document.createElement("strong");h.textContent=p.label+" / "+p.unit;
 const q=n=>new Intl.NumberFormat("id-ID",{maximumFractionDigits:3}).format(n);
 const grid=document.createElement("div");grid.className="product-visual-grid";
 for(const [label,previous,current,effect] of [["Harga",amount(p.previousPrice),amount(p.currentPrice),signed(p.priceEffect)],["Jumlah",q(p.previousQty),q(p.currentQty),signed(p.volumeEffect)]]){
  const line=document.createElement("div");line.append(compactMetric(label,previous+" → "+current),compactMetric("Dampak",effect));grid.append(line)
 }
 el.append(h,grid);return el
}
function priorityLabel(p){return ledger?.priorityNames?.[p]||defaultPriorityLabel(p)}
function syncPriorityOptions(){for(const id of ["details-form","correction-form"]){const select=$(id).elements.priority;for(const o of select.options)o.textContent=priorityLabel(o.value)}}
function priorityControl(t){
 const select=document.createElement("select");select.className="priority-control";select.setAttribute("aria-label","Prioritas "+t.category+" "+t.date);
 for(const value of priorities){const o=document.createElement("option");o.value=value;o.textContent=priorityLabel(value);select.append(o)}
 select.value=t.priority||"unknown";
 select.addEventListener("change",async()=>{if(!ledger||busy){select.value=t.priority||"unknown";return}const chosen=select.value;select.disabled=true;
 try{await save({...ledger,transactions:ledger.transactions.map(x=>x.id===t.id?{...x,priority:chosen}:x)},t.date.slice(0,7));message("Prioritas diperbarui. Nominal transaksi tidak berubah.",true);if($("settings-priority-dialog").open)setStatus("priority-settings-status","Prioritas transaksi diperbarui.",true)}
 catch(e){select.value=t.priority||"unknown";message(e.message);if($("settings-priority-dialog").open)setStatus("priority-settings-status",e.message)}finally{select.disabled=false}
 });return select;
}
function analysisRow(t){
 const title=t.note||t.product?.name||t.category,el=row(title,[title!==t.category?t.category:"",shortDate(t.date)].filter(Boolean).join(" · "),amount(t.amount));el.classList.add("analysis-tx");
 const controls=document.createElement("div");controls.className="analysis-controls";
 for(const [caption,control] of [["Prioritas",priorityControl(t)],["Rencana pembelian",planControl(t)]]){
  const group=document.createElement("div"),label=document.createElement("span");group.className="analysis-control";label.textContent=caption;group.append(label,control);controls.append(group)
 }
 el.append(controls);return el
}
let analysisSelection=null;
function visualBar(value,max,kind){
 const bar=document.createElement("progress");bar.className="visual-bar "+kind;bar.max=Math.max(1,max);bar.value=Math.max(0,value);return bar
}
function visualBreakdown(id,groups,label){
 const root=$(id);root.replaceChildren();const total=groups.reduce((n,g)=>n+Math.max(0,g[1]),0);
 const heading=document.createElement("strong");heading.className="visual-breakdown-title";heading.textContent=label;root.append(heading);
 const chart=chartSvg("svg",{viewBox:"0 0 320 10",preserveAspectRatio:"none",role:"img","aria-label":groups.map(g=>g[0]+" "+amount(g[1])).join(", ")});chart.append(chartSvg("rect",{width:320,height:10,rx:3,fill:"#e6edef"}));
 let x=0;if(total)for(const [i,g] of groups.entries()){const w=Math.max(0,g[1])/total*320;if(w){chart.append(chartSvg("rect",{x,y:0,width:w,height:10,class:"visual-fill-"+g[2]}));x+=w}}
 root.append(chart);if(!total){const empty=document.createElement("small");empty.className="visual-breakdown-empty";empty.textContent=id==="forecast-breakdown"?"Belum ada alokasi":"Belum ada pengeluaran";root.append(empty);return}const legend=document.createElement("div");legend.className="visual-breakdown-legend";
 for(const g of groups.filter(g=>g[1]>0)){const line=document.createElement("div"),dot=document.createElement("i"),name=document.createElement("span"),value=document.createElement("strong");dot.className="visual-fill-"+g[2];name.textContent=g[0];value.textContent=amount(g[1]);line.append(dot,name,value);legend.append(line)}root.append(legend)
}
function compareRow(c,comparable,max){
 const button=document.createElement("button");button.type="button";button.className="category-visual-row";button.setAttribute("aria-label","Rincian "+c.label);
 const title=document.createElement("strong");title.textContent=c.label;
 const value=document.createElement("strong");value.textContent=amount(c.current);
 const bars=document.createElement("div");bars.className="category-pair-bars";
 const previous=visualBar(c.previous,max,"previous"),current=visualBar(c.current,max,"current");previous.setAttribute("aria-label","Sebelumnya "+amount(c.previous));current.setAttribute("aria-label","Kini "+amount(c.current));if(comparable)bars.append(previous);bars.append(current);
 const delta=document.createElement("span");delta.className="category-visual-delta "+(c.delta>0?"analysis-up":c.delta<0?"analysis-down":"analysis-flat");delta.textContent=comparable?deltaText(c):"";
 const arrow=chartSvg("svg",{viewBox:"0 0 24 24","aria-hidden":"true"});arrow.append(chartSvg("path",{d:"m9 6 6 6-6 6"}));button.append(title,value,bars,delta,arrow);
 button.addEventListener("click",()=>{analysisSelection=c.label;renderAnalysisDetail(c,comparable);$("analysis-category-dialog").showModal();refreshFields()});return button
}
function renderAnalysisDetail(c,comparable){
 $("analysis-category-title").textContent=c.label;const root=$("analysis-category-body");root.replaceChildren();
 const stats=document.createElement("div");stats.className="category-detail-stats";
 stats.append(compactMetric("Sebelumnya",amount(c.previous)),compactMetric("Kini",amount(c.current)),compactMetric("Transaksi",c.previousCount+" → "+c.currentCount),compactMetric("Rata-rata",(c.currentAverage===null?"—":amount(c.currentAverage))));root.append(stats);
 if(c.items.length){const list=document.createElement("div");list.className="detail-visual-items";for(const i of c.items.slice(0,50)){const line=document.createElement("div");line.append(compactMetric(i.label,amount(i.current)),visualBar(i.current,Math.max(1,c.current),"current"));list.append(line)}root.append(list)}
 if(c.transactions.length){const h=document.createElement("h3");h.textContent="Transaksi";root.append(h,...c.transactions.slice(0,20).map(analysisRow))}
 if(c.items.length>50||c.transactions.length>20){const p=document.createElement("small");p.textContent="Maksimal 50 rincian dan 20 transaksi terbesar.";root.append(p)}
}
$("analysis-category-dialog").addEventListener("close",()=>{analysisSelection=null;$("analysis-category-body").replaceChildren()});
function chartSvg(tag,attrs={}){const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n}
function comparisonChart(id,values){
 const root=$(id);root.replaceChildren();if(!showAmounts())return;
 const max=Math.max(1,...values.map(x=>Math.max(0,x[1])));
 for(const [label,value] of values){const d=document.createElement("div"),s=document.createElement("span"),b=document.createElement("strong"),p=document.createElement("progress");d.className="comparison-row";s.textContent=label;b.textContent=amount(value);p.max=max;p.value=Math.max(0,value);p.setAttribute("aria-label",label+" "+amount(value));d.append(s,b,p);root.append(d)}
}
function renderHomeSpending(today){
 const root=$("home-spending-chart");root.replaceChildren();
 const totals=new Map();for(const t of ledger.transactions)if(t.type==="expense"&&t.date<=today&&t.date.startsWith(today.slice(0,7)+"-")){const k=categoryKey(t.category),prev=totals.get(k);totals.set(k,{name:prev?.name||t.category,amount:(prev?.amount||0)+t.amount})}
 const entries=[...totals.values()].sort((a,b)=>b.amount-a.amount),total=entries.reduce((n,x)=>n+x.amount,0);
 root.dataset.state=!total?"empty":visible?"ready":"masked";
 const svg=chartSvg("svg",{viewBox:"0 0 120 120",role:"img","aria-label":!total?"Belum ada pengeluaran bulan ini":visible?"Komposisi pengeluaran bulan ini":"Diagram pengeluaran disembunyikan"});
 svg.append(chartSvg("circle",{cx:60,cy:60,r:46,fill:"none",stroke:"#e3eaed","stroke-width":14}));
 const center=chartSvg("text",{x:60,y:66,"text-anchor":"middle","font-size":14,"font-weight":700,fill:"#182d36"}),sub=chartSvg("text",{x:60,y:48,"text-anchor":"middle","font-size":10,fill:"#526671"});const compact=new Intl.NumberFormat("id-ID",{notation:"compact",maximumFractionDigits:2});center.textContent=!total?"Rp 0":visible?"Rp "+compact.format(total):"•••";sub.textContent="Total";
 if(!total||!visible){svg.append(center,sub);const copy=document.createElement("div"),title=document.createElement("strong"),note=document.createElement("p");copy.className="spending-state";title.textContent=!total?"Belum ada pengeluaran":"Nominal disembunyikan";note.textContent=!total?"Kategori akan muncul otomatis saat pengeluaran dicatat.":"Gunakan ikon mata pada saldo untuk melihat komposisinya.";copy.append(title,note);root.append(svg,copy);return}
 const top=entries.slice(0,4);if(entries.length>4)top.push({name:"Lainnya",amount:entries.slice(4).reduce((n,x)=>n+x.amount,0)});
 let offset=0;const circumference=2*Math.PI*46,legend=document.createElement("div");legend.className="chart-legend";
 for(const [i,{name,amount:value}] of top.entries()){const length=value/total*circumference;const arc=chartSvg("circle",{cx:60,cy:60,r:46,fill:"none","stroke-width":14,"stroke-dasharray":length+" "+circumference,"stroke-dashoffset":-offset,transform:"rotate(-90 60 60)",class:"chart-color-"+i});svg.append(arc);offset+=length;
  const item=document.createElement("div"),dot=chartSvg("svg",{viewBox:"0 0 10 10",class:"chart-dot","aria-hidden":"true"}),label=document.createElement("span"),pct=document.createElement("small"),val=document.createElement("strong");dot.append(chartSvg("circle",{cx:5,cy:5,r:4,class:"chart-color-"+i}));label.textContent=name;pct.textContent=Math.round(value/total*100)+"%";val.textContent=fmt.format(value);item.className="chart-legend-row";item.append(dot,label,pct,val);legend.append(item)}
 svg.append(center,sub);root.append(svg,legend);
}
function renderHomePlan(today){
 const budget=budgetOverview(ledger,today.slice(0,7),today),goals=goalOverview(ledger,today),root=$("home-plan-preview");root.replaceChildren();$("planning-home").textContent="";
 function group(label,rows,empty){const section=document.createElement("section"),head=document.createElement("div"),title=document.createElement("h3"),count=document.createElement("small");section.className="home-plan-group";head.className="home-plan-heading";title.textContent=label;count.textContent=rows.length?rows.length+" item":"";head.append(title,count);section.append(head);if(!rows.length){const p=document.createElement("p");p.className="home-plan-empty";p.textContent=empty;section.append(p)}else for(const item of rows.slice(0,2)){const line=document.createElement("div"),name=document.createElement("span"),status=document.createElement("small"),bar=document.createElement("progress"),amounts=document.createElement("div");line.className="home-plan-row";name.className="home-plan-name";name.textContent=item.name;status.className="home-plan-status";status.textContent=visible?item.status:"";bar.max=1;bar.value=visible?Math.min(1,Math.max(0,item.ratio)):0;bar.hidden=!visible;bar.className=item.warning?"plan-warning":"";bar.setAttribute("aria-label",item.name+" "+(visible?Math.round(item.ratio*100)+"%":""));amounts.className="home-plan-values";amounts.textContent=visible?fmt.format(item.used)+" / "+fmt.format(item.limit):"Nominal disembunyikan";line.append(name,status,bar,amounts);section.append(line)}if(rows.length>2){const note=document.createElement("small");note.className="home-plan-more";note.textContent="+"+(rows.length-2)+" lainnya di Rencana";section.append(note)}root.append(section)}
 group("Anggaran bulan ini",budget.rows.map(b=>({name:b.category,used:b.used,limit:b.limit,ratio:b.ratio,status:b.status==="over"?"Melebihi batas":b.status==="full"?"Batas tercapai":Math.round(b.ratio*100)+"%",warning:b.status==="over"})),"Belum ada anggaran bulan ini.");
 group("Target tabungan",goals.map(g=>({name:g.name,used:g.saved,limit:g.target,ratio:g.ratio,status:g.status==="done"?"Tercapai":g.status==="late"?"Terlambat":Math.round(g.ratio*100)+"%",warning:g.status==="late"})),"Belum ada target tabungan.");
}
function metric(label,value){const d=document.createElement("div"),s=document.createElement("small"),h=document.createElement("h2");s.textContent=label;h.textContent=value;d.append(s,h);return d}
function renderExpenseAnalysis(){
 const a=analyzeExpenses(ledger.transactions,localDate(),analysisPeriod),w=a.windows;
 const start=w.currentStart,end=w.currentEnd,monthNames=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
 const [sy,sm,sd]=start.split("-").map(Number),[ey,em,ed]=end.split("-").map(Number);
 const startLabel=sy===ey&&sm===em?String(sd):sd+" "+monthNames[sm-1]+(sy===ey?"":" "+String(sy).slice(-2));
 const endLabel=ed+" "+monthNames[em-1]+" "+(sy===ey?ey:String(ey).slice(-2));
 $("analysis-dates").textContent=start===end?shortDate(end):startLabel+"–"+endLabel;
 $("analysis-dates").title=shortDate(start)+" – "+shortDate(end);
 $("analysis-totals").replaceChildren(metric("Pengeluaran periode ini",amount(a.current)),metric("Sebelumnya",a.comparable?amount(a.previous):"—"),metric("Perubahan",a.comparable?deltaText(a):"—"));
 renderReportDonut("analysis-donut",a.rows.map(c=>({name:c.label,value:c.current})));$("analysis-chart").replaceChildren();if(a.comparable&&showAmounts())comparisonChart("analysis-chart",[["Periode sebelumnya",a.previous],["Periode ini",a.current]]);else if(a.comparable){const p=document.createElement("p");p.className="planning-note";p.textContent="Tampilkan nominal untuk melihat grafik."; $("analysis-chart").append(p)}
 $("analysis-coverage").textContent=a.comparable?"":a.equalDuration===false?"Durasi bulan pembanding berbeda.":"Riwayat pembanding belum cukup.";$("analysis-category-heading").textContent=a.comparable?"Perubahan kategori":"Rincian kategori";$("analysis-period-legend").hidden=!a.comparable;
 const max=Math.max(1,...a.rows.flatMap(c=>[c.previous,c.current]));list("analysis-categories",a.rows.map(c=>compareRow(c,a.comparable,max)),"Belum ada pengeluaran.");
 if(analysisSelection&&$("analysis-category-dialog").open){const c=a.rows.find(c=>c.label===analysisSelection);if(c)renderAnalysisDetail(c,a.comparable);else $("analysis-category-dialog").close()}
 visualBreakdown("analysis-priority",[[priorityLabel("required"),a.required,"orange"],[priorityLabel("need"),a.needs,"green"],[priorityLabel("discretionary"),a.discretionaryCurrent,"blue"],[priorityLabel("optional"),a.optionalCurrent,"purple"],["Belum ditandai",a.unclassified,"neutral"]],"Prioritas");
 visualBreakdown("analysis-plan",[["Terencana",a.plannedCurrent,"blue"],["Tidak terencana",a.unplannedCurrent,"purple"],["Impulsif",a.impulseCurrent,"orange"],["Belum ditandai",a.unknownPlanCurrent,"neutral"]],"Rencana pembelian");
 const products=a.comparable?a.products.slice(0,50):[];$("analysis-product-section").hidden=!products.length;list("analysis-products",products.map(productComparison),"");
 const t=a.comparable?expenseTips(a).find(t=>["driver","price","volume","impulse","optional","discretionary"].includes(t.kind)):null;
 const root=$("analysis-tips");root.replaceChildren();root.hidden=!t;
 if(t){const title=document.createElement("strong"),value=document.createElement("span");title.textContent=({driver:"Kenaikan terbesar",price:"Harga satuan naik",volume:"Jumlah pembelian naik",impulse:"Belanja impulsif",optional:"Pengeluaran opsional",discretionary:"Pengeluaran fleksibel"})[t.kind];value.textContent=[t.label,t.delta!=null?signed(t.delta):t.amount!=null?amount(t.amount):""].filter(Boolean).join(" · ");root.append(title,value)}
 document.querySelectorAll("[data-analysis-period]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.analysisPeriod===analysisPeriod)));
}
document.querySelectorAll("[data-analysis-period]").forEach(b=>b.addEventListener("click",()=>{if(!ledger)return;analysisPeriod=b.dataset.analysisPeriod;settingsPrefs.analysisPeriod=analysisPeriod;try{localStorage.setItem(settingsKey(),JSON.stringify(settingsPrefs))}catch{}renderExpenseAnalysis()}));
$("open-analysis").addEventListener("click",()=>{navigate("reports");setReportView("analysis");$("expense-analysis").scrollIntoView({block:"start"})});

const stmtSize=30;
function setReportView(view){
 reportView=view;if(view!=="analysis")$("analysis-category-dialog").close();$("statement-export-menu").open=false;$("statement-panel").hidden=view!=="statement";$("expense-analysis").hidden=view!=="analysis";$("planning-panel").hidden=view!=="plan";$("wealth-panel").hidden=view!=="wealth";closeFields();refreshFields();
 document.querySelectorAll("[data-report-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.reportView===view)));
}
function statementRange(){
 const today=localDate(),month=today.slice(0,7),preset=$("statement-preset").value;
 const custom=preset==="custom";
 $("statement-from-label").hidden=!custom;$("statement-to-label").hidden=!custom;
 if(!custom){
  let from=month+"-01",to=today;
  if(preset==="year")from=today.slice(0,4)+"-01-01";
  if(preset==="previous"){const d=new Date(month+"-01T00:00:00Z");d.setUTCDate(0);to=d.toISOString().slice(0,10);from=to.slice(0,7)+"-01"}
  $("statement-from").value=from;$("statement-to").value=to;
 }
 return {from:$("statement-from").value,to:$("statement-to").value,wallet:$("statement-wallet").value};
}
function statementModel(){
 if(!ledger)throw Error("Sesi tidak tersedia.");
 return buildStatement(ledger,statementRange());
}
function statementTable(s,rows,offset=0,plain=false){
 const table=document.createElement("table");table.className="statement-table";
 const head=document.createElement("thead"),hr=document.createElement("tr");
 const labels=["No","Tanggal","Keterangan","Masuk","Keluar","Saldo"];
 labels.forEach((label,i)=>{const th=document.createElement("th");th.scope="col";th.textContent=label;if(i>=3)th.className="number";hr.append(th)});head.append(hr);table.append(head);
 if(plain){const cols=document.createElement("colgroup");for(const width of ["5%","15%","32%","16%","16%","16%"]){const col=document.createElement("col");col.setAttribute("width",width);cols.append(col)}table.prepend(cols)}
 const body=document.createElement("tbody"),money=plain?n=>fmt.format(n):amount;
 rows.forEach((t,i)=>{
  const tr=document.createElement("tr");if(!plain)tr.dataset.flow=t.credit?"in":t.debit?"out":"transfer";const description=t.note||t.category||kindLabel(t.kind);
  const vals=[offset+i+1,shortDate(t.date),description,t.credit?money(t.credit):"—",t.debit?money(t.debit):"—",money(t.balance)];
  vals.forEach((v,j)=>{const td=document.createElement("td");td.textContent=String(v);td.dataset.label=labels[j];if(j===1)td.className="date";if(j>=3)td.className="number";
   if(j===2){if(!plain){const icon=chartSvg("svg",{viewBox:"0 0 24 24","aria-hidden":"true",class:"statement-row-icon"});icon.append(chartSvg("path",{d:t.credit?"M17 7 7 17M7 7v10h10":t.debit?"M7 17 17 7M7 7h10v10":"M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4"}));td.prepend(icon)}const detail=document.createElement("small");detail.textContent=[description!==t.category?t.category:"",[t.source,t.target].filter(Boolean).join(" → "),t.kind==="internal"?"Nominal transfer "+money(t.amount):""].filter(Boolean).join(" · ");td.append(detail)}tr.append(td)});
  body.append(tr);
 });table.append(body);return table;
}
function reportMoneyCompact(value){return new Intl.NumberFormat("id-ID",{notation:"compact",maximumFractionDigits:1}).format(value)}
function renderReportDonut(id,entries){
 const root=$(id);root.replaceChildren();const sorted=entries.filter(x=>x.value>0).sort((a,b)=>b.value-a.value),total=sorted.reduce((n,x)=>n+x.value,0);root.dataset.state=!showAmounts()?"masked":total?"ready":"empty";
 if(!showAmounts()||!total){const empty=chartSvg("svg",{viewBox:"0 0 120 120",role:"img","aria-label":"Belum ada pengeluaran"});empty.append(chartSvg("circle",{cx:60,cy:60,r:45,fill:"none",stroke:"#e6edef","stroke-width":13}));const label=chartSvg("text",{x:60,y:64,"text-anchor":"middle","font-size":14,"font-weight":700,fill:"#526671"});label.textContent=showAmounts()?"Rp 0":"•••";empty.append(label);const p=document.createElement("p");p.className="report-donut-empty";p.textContent=!showAmounts()?"Nominal disembunyikan":"Belum ada pengeluaran";root.append(empty,p);return}
 const chart=chartSvg("svg",{viewBox:"0 0 120 120",role:"img","aria-label":"Komposisi pengeluaran, total "+fmt.format(total)});chart.append(chartSvg("circle",{cx:60,cy:60,r:45,fill:"none",stroke:"#e3eaed","stroke-width":15}));
 const top=sorted.slice(0,4);if(sorted.length>4)top.push({name:"Lainnya",value:sorted.slice(4).reduce((n,x)=>n+x.value,0)});let offset=0;const circ=2*Math.PI*45,legend=document.createElement("div");legend.className="report-donut-legend";
 for(const [i,item] of top.entries()){const length=item.value/total*circ;chart.append(chartSvg("circle",{cx:60,cy:60,r:45,fill:"none","stroke-width":15,"stroke-dasharray":length+" "+circ,"stroke-dashoffset":-offset,transform:"rotate(-90 60 60)",class:"report-chart-color-"+i}));offset+=length;const row=document.createElement("div"),dot=document.createElement("span"),name=document.createElement("span"),money=document.createElement("strong"),percent=document.createElement("small");row.className="report-legend-row";dot.className="report-legend-dot report-legend-color-"+i;name.textContent=item.name;money.textContent=fmt.format(item.value);percent.textContent=Math.round(item.value/total*100)+"%";row.append(dot,name,money,percent);legend.append(row)}
 const label=chartSvg("text",{x:60,y:49,"text-anchor":"middle","font-size":10,fill:"#526671"}),value=chartSvg("text",{x:60,y:66,"text-anchor":"middle","font-size":13,"font-weight":700,fill:"#182d36"});label.textContent="Total";value.textContent="Rp "+reportMoneyCompact(total);chart.append(label,value);root.append(chart,legend);
}
function renderReportFlow(s){
 const root=$("statement-flow-chart");root.replaceChildren();$("statement-period-caption").textContent=shortDate(s.from)+" – "+shortDate(s.to);$("statement-flow-caption").textContent=s.walletName;
 root.dataset.state=!showAmounts()?"masked":s.income||s.expense?"ready":"empty";
 const header=document.createElement("div");header.className="report-flow-heading";
 const label=document.createElement("strong");label.textContent="Arus kas";const net=document.createElement("span");net.className="flow-net";net.textContent=(s.income-s.expense>0?"+":"")+amount(s.income-s.expense);net.dataset.sign=s.income-s.expense<0?"out":"in";net.setAttribute("aria-label","Selisih arus kas "+amount(s.income-s.expense));header.append(label,net);root.append(header);
 const legend=document.createElement("div");legend.className="flow-legend";for(const [kind,title] of [["in","Pemasukan"],["out","Pengeluaran"]]){const span=document.createElement("span"),dot=document.createElement("i");dot.className=kind;span.append(dot,document.createTextNode(title));legend.append(span)}root.append(legend);
 if(!showAmounts()){const p=document.createElement("p");p.className="planning-note";p.textContent="Nominal disembunyikan.";root.append(p);return}
 const from=Date.parse(s.from+"T00:00:00Z"),to=Date.parse(s.to+"T00:00:00Z"),days=Math.max(1,Math.round((to-from)/86400000)+1),size=Math.max(1,Math.ceil(days/8)),count=Math.ceil(days/size);
 const buckets=Array.from({length:count},(_,i)=>({date:new Date(from+i*size*86400000).toISOString().slice(0,10),income:0,expense:0}));
 for(const row of s.rows){const i=Math.min(count-1,Math.max(0,Math.floor((Date.parse(row.date+"T00:00:00Z")-from)/86400000/size)));if(["income","receivable-payment"].includes(row.kind))buckets[i].income+=row.credit;if(["expense","debt-payment"].includes(row.kind))buckets[i].expense+=row.debit}
 const chart=chartSvg("svg",{viewBox:"0 0 340 134",role:"img","aria-label":"Grafik pemasukan dan pengeluaran tercatat, setiap kelompok mencakup maksimal "+size+" hari; "+buckets.map(b=>shortDate(b.date)+": "+fmt.format(b.income)+" masuk, "+fmt.format(b.expense)+" keluar").join("; ")}),max=Math.max(1,...buckets.flatMap(b=>[b.income,b.expense])),step=280/count,bw=Math.min(15,step*.27);
 for(const y of [19,54,89])chart.append(chartSvg("line",{x1:48,x2:332,y1:y,y2:y,stroke:"#e6edef","stroke-dasharray":y===89?"0":"3 4"}));for(const [y,v] of [[19,s.income||s.expense?max:0],[89,0]]){const tick=chartSvg("text",{x:42,y:y+3,"text-anchor":"end",class:"flow-axis"});tick.textContent=reportMoneyCompact(v);chart.append(tick)}
 for(const [i,b] of buckets.entries()){const x=48+(i+.5)*step;for(const [kind,v,offset] of [["in",b.income,-bw-2],["out",b.expense,2]]){const height=v/max*69;if(height>0)chart.append(chartSvg("rect",{x:x+offset,y:89-height,width:bw,height,rx:3,class:"flow-bar-"+kind}))}if(i===0||i===count-1||count<=5){const label=chartSvg("text",{x,y:111,"text-anchor":"middle",class:"flow-axis"});label.textContent=b.date.slice(8)+" "+new Intl.DateTimeFormat("id-ID",{month:"short",timeZone:"UTC"}).format(new Date(b.date+"T00:00:00Z"));chart.append(label)}}
 if(!s.income&&!s.expense){const empty=chartSvg("text",{x:190,y:52,"text-anchor":"middle",class:"flow-axis"});empty.textContent="Belum ada arus kas";chart.append(empty)}
 root.append(chart)
}
function renderStatement(){
 if(!ledger)return;
 const sel=$("statement-wallet"),old=sel.value;
 sel.replaceChildren(new Option("Semua dompet","all"),...ledger.wallets.map(w=>new Option(walletLabel(w),w.id)));
 if(old==="all"||ledger.wallets.some(w=>w.id===old))sel.value=old;
 try{
  const s=statementModel();$("statement-error").textContent="";
  $("statement-summary").replaceChildren(compactMetric("Saldo akhir",amount(s.closing)),compactMetric("Saldo awal",amount(s.opening)),compactMetric("Pemasukan",amount(s.income)),compactMetric("Pengeluaran",amount(s.expense)));renderReportFlow(s);renderReportDonut("statement-category-chart",s.categories.map(c=>({name:c.label,value:c.total})));
  $("statement-transfers").hidden=s.wallet==="all";$("statement-transfer-summary").replaceChildren(compactMetric("Transfer masuk",amount(s.transferIn)),compactMetric("Transfer keluar",amount(s.transferOut)));
  list("statement-categories",s.categories.map(c=>row(c.label,"Total pengeluaran",amount(c.total))),"Tidak ada pengeluaran pada periode ini.");
  statementPage=Math.min(statementPage,Math.max(0,Math.ceil(s.rows.length/stmtSize)-1));
  const offset=statementPage*stmtSize,rows=s.rows.slice(offset,offset+stmtSize);
  $("statement-count").textContent=s.rows.length?s.rows.length+" transaksi":"";
  if(rows.length)$("statement-table").replaceChildren(statementTable(s,rows,offset));else{const empty=document.createElement("div");empty.className="report-empty-transactions";const icon=chartSvg("svg",{viewBox:"0 0 24 24","aria-hidden":"true"});icon.append(chartSvg("path",{d:"M5 4h14v16H5zM8 8h8M8 12h8M8 16h4"}));const title=document.createElement("strong"),note=document.createElement("p");title.textContent="Belum ada mutasi";note.textContent="Belum ada transaksi di periode ini.";empty.append(icon,title,note);$("statement-table").replaceChildren(empty)}
  $("statement-prev").disabled=statementPage===0;$("statement-next").disabled=offset+rows.length>=s.rows.length;$("statement-next").parentElement.hidden=s.rows.length<=stmtSize;
  $("statement-print").disabled=false;$("statement-csv").disabled=false;
 }catch(e){
  $("statement-error").textContent=e.message;
  for(const id of ["statement-summary","statement-categories","statement-table","statement-transfer-summary","statement-flow-chart","statement-category-chart"])$(id).replaceChildren();
  $("statement-count").textContent="";for(const id of ["statement-print","statement-csv","statement-prev","statement-next"])$(id).disabled=true;
 }
}
let pdfEngineLoad=null;
async function openStatementPDF(s,stamp,expected){
 if(!pdfEngineLoad)pdfEngineLoad=import("/portal-live/pdf-export.js?v=20261206-vector-statement-v50").then(()=>{if(!window.F4PdfEngine?.openVector)throw Error("Pratinjau PDF vektor tidak tersedia.");return window.F4PdfEngine}).catch(e=>{pdfEngineLoad=null;throw e});
 const [engine,renderer]=await Promise.all([pdfEngineLoad,import("./statement-pdf.mjs?v=20261206-analysis-polish-v58")]);if(stamp!==epoch||expected!==owner)return;
 const transactions=ledger.transactions,created=localDate();
 await engine.openVector(()=>renderer.buildStatementPDF(s,{transactions,created}),{title:"Laporan Keuangan Pribadi "+s.from+" - "+s.to,label:"A4 portrait"});
}
async function statementExport(kind){
 if(!ledger||busy)return;
 if(!await confirmPersonal("Dokumen ini memuat nominal dan catatan keuangan asli tanpa enkripsi. Lanjutkan?"))return;
 const stamp=epoch,expected=owner;busy=true;
 try{
  await checkBackupSession(stamp,expected);
  const s=statementModel();
  if(kind==="print")await openStatementPDF(s,stamp,expected);
  else{
   const url=URL.createObjectURL(new Blob([statementXLSX(s)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})),a=document.createElement("a");
   a.href=url;a.download="statement-"+s.from+"-"+s.to+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
 }catch(e){if(e.status===401||e.status===403)lock("Sesi atau akses berakhir. Login kembali.");else message(e.message)}finally{finishBusy();}
}
document.querySelectorAll("[data-report-view]").forEach(b=>b.addEventListener("click",()=>{if(ledger)setReportView(b.dataset.reportView)}));
for(const id of ["statement-preset","statement-wallet","statement-from","statement-to"])$(id).addEventListener("change",()=>{statementPage=0;renderStatement()});
$("statement-prev").addEventListener("click",()=>{statementPage--;renderStatement()});
$("statement-next").addEventListener("click",()=>{statementPage++;renderStatement()});
$("statement-print").addEventListener("click",()=>statementExport("print"));
$("statement-csv").addEventListener("click",()=>statementExport("xlsx"));
const reportExportMenu=$("statement-export-menu");
reportExportMenu.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{reportExportMenu.open=false}));
document.addEventListener("pointerdown",e=>{if(reportExportMenu.open&&!reportExportMenu.contains(e.target))reportExportMenu.open=false});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&reportExportMenu.open){reportExportMenu.open=false;reportExportMenu.querySelector("summary").focus()}});
document.querySelectorAll("[data-report-editor]").forEach(b=>{
 const editor=$(b.dataset.reportEditor);
 b.addEventListener("click",()=>{if(!ledger||busy)return;if(editor.open){void requestDialogClose(editor);return}if(editor.id==="budget-editor"){resetBudgetEditor();renderPlanning()}if(editor.id==="goal-editor")resetGoalEditor();if(editor.id==="wealth-editor")resetWealthEditor();openReportEditor(editor.id)});
 new MutationObserver(()=>b.setAttribute("aria-expanded",String(editor.open))).observe(editor,{attributes:true,attributeFilter:["open"]});
});


function compactMetric(label,value){
 const d=document.createElement("div"),s=document.createElement("small"),b=document.createElement("strong");
 s.textContent=label;b.textContent=value;d.append(s,b);return d;
}
function planningStatus(s,transient=false){const active=["budget-editor","goal-editor"].find(id=>$(id).open);setStatus(active?active+"-status":"planning-status",s,transient)}
function openReportEditor(id){const d=$(id);$(id+"-status").textContent="";closeFields();if(!d.open)d.showModal();fitWalletDialogs();refreshFields()}
function resetBudgetEditor(){const f=$("budget-form");f.reset();f.elements.category.value="";syncBudgetCategory();$("budget-editor-status").textContent="";if($("budget-editor").open)$("budget-editor").close()}
function syncBudgetCategory(){const v=$("budget-form").elements,custom=v.category.value==="__new_budget_category__";v.customCategory.hidden=!custom;v.customCategory.disabled=!custom;v.customCategory.required=custom;refreshFields()}
$("budget-category-options").addEventListener("change",syncBudgetCategory);
function planningItem(title,sub,value,ratio,over,detail,actions){
 const wrapper=document.createElement("div");wrapper.className="planning-item";const el=row(title,sub,Math.round(ratio*100)+"%");wrapper.title=value;if(value==="Terlambat"||value==="Melebihi batas"||value==="Mendekati batas"||value==="Batas tercapai"||value==="Tercapai"){const status=document.createElement("span");status.className="plan-visual-status";status.textContent=value;el.firstElementChild.append(status)}
 const progress=document.createElement("progress");progress.max=1;progress.value=Math.max(0,Math.min(1,ratio));progress.setAttribute("aria-label","Progres "+title);if(over)progress.className="over";
 const p=document.createElement("small");p.className="plan-item-caption";p.textContent=detail;
 const foot=document.createElement("div");foot.className="plan-item-footer";foot.append(p);if(actions)foot.append(actions);wrapper.append(el,progress,foot);return wrapper;
}
async function removePlan(kind,id){
 if(!ledger||busy||!await confirmPersonal("Hapus rencana ini? Saldo dan riwayat transaksi tidak berubah."))return;
 save({...ledger,[kind]:(ledger[kind]||[]).filter(x=>x.id!==id)},"wallets").then(()=>planningStatus("Rencana dihapus.",true)).catch(e=>planningStatus(e.message));
}
function renderPlanning(){
 if(!ledger)return;
 const today=localDate(),month=$("budget-month").value||today.slice(0,7),a=budgetOverview(ledger,month,today),goals=goalOverview(ledger,today);
 const budgetSummary=$("budget-summary"),remaining=a.allocated-a.budgetedSpent,usedBar=visualBar(a.budgetedSpent,Math.max(1,a.allocated,a.budgetedSpent),"current");
 budgetSummary.dataset.empty=String(a.allocated===0&&a.budgetedSpent===0);
 usedBar.setAttribute("aria-label","Anggaran terpakai "+amount(a.budgetedSpent)+" dari "+amount(a.allocated));
 budgetSummary.replaceChildren(compactMetric("Sisa anggaran",amount(remaining)),usedBar,compactMetric("Terpakai",amount(a.budgetedSpent)),compactMetric("Batas",amount(a.allocated)));
 if(a.unbudgetedSpent>0)budgetSummary.append(compactMetric("Di luar anggaran",amount(a.unbudgetedSpent)));
 const categories=new Map(categoriesFor("expense").filter(c=>!c.archived).map(c=>[categoryKey(c.name),c.name]));for(const b of ledger.budgets||[])categories.set(categoryKey(b.category),b.category);const budgetSelect=$("budget-category-options"),budgetChosen=budgetSelect.value;budgetSelect.replaceChildren(new Option("Pilih kategori",""),...([...categories.values()].sort((a,b)=>a.localeCompare(b,"id")).map(c=>new Option(c,c))),new Option("+ Kategori baru","__new_budget_category__"));budgetSelect.options[0].disabled=true;budgetSelect.value=[...budgetSelect.options].some(o=>o.value===budgetChosen)?budgetChosen:"";syncBudgetCategory();
 list("budget-list",a.rows.map(b=>{
  const actions=document.createElement("div");actions.className="routine-actions";
  const edit=document.createElement("button");edit.type="button";edit.textContent="Ubah";edit.addEventListener("click",()=>{const f=$("budget-form");f.elements.category.value=b.category;f.elements.limit.value=b.limit;syncBudgetCategory();openReportEditor("budget-editor")});
  actions.append(edit,iconButton("Hapus anggaran "+b.category,"trash",()=>removePlan("budgets",b.id)));
  return planningItem(b.category,amount(b.used)+" dari "+amount(b.limit),b.status==="over"?"Melebihi batas":b.status==="full"?"Batas tercapai":b.status==="near"?"Mendekati batas":"Dalam batas",b.ratio,b.status==="over",b.remaining<0?"Melebihi "+amount(-b.remaining):"Sisa "+amount(b.remaining),actions);
 }),"Belum ada anggaran untuk bulan ini.");
 const select=$("goal-form").elements.wallet,previous=select.value,used=new Set(goals.filter(g=>g.id!==editingGoal).map(g=>g.wallet));
 select.replaceChildren(new Option("Pilih dompet khusus",""),...activeWallets(ledger).filter(w=>!used.has(w.id)).map(w=>new Option(w.name,w.id)));
 if([...select.options].some(o=>o.value===previous))select.value=previous;
 list("goal-list",goals.map(g=>{
  const actions=document.createElement("div");actions.className="routine-actions";
  const transfer=document.createElement("button");transfer.type="button";transfer.textContent="Isi tabungan";transfer.disabled=activeWallets(ledger).length<2||g.status==="done"||!activeWallets(ledger).some(w=>w.id===g.wallet);
  transfer.addEventListener("click",()=>openTransfer({target:g.wallet,wallet:activeWallets(ledger).find(w=>w.id!==g.wallet)?.id,note:"Tabungan "+g.name}));
  const edit=document.createElement("button");edit.type="button";edit.textContent="Ubah";edit.addEventListener("click",()=>{
   if(!ledger||busy)return;editingGoal=g.id;renderPlanning();const v=$("goal-form").elements;
   v.name.value=g.name;v.target.value=g.target;v.wallet.value=g.wallet;v.deadline.value=g.deadline||"";
   $("goal-editor").querySelector(".summary-label").textContent="Ubah target";$("goal-cancel").hidden=false;openReportEditor("goal-editor");v.name.focus();
  });actions.append(transfer,edit,iconButton("Hapus target "+g.name,"trash",()=>{if(editingGoal===g.id)resetGoalEditor();removePlan("goals",g.id)}));
  const detail=(g.status==="done"?"Target tercapai":g.status==="late"?"Lewat batas waktu · ":"Sisa target ")+ (g.status==="done"?"":amount(g.remaining))+(g.monthlyNeeded!==null&&g.remaining>0?" · Perkiraan "+amount(g.monthlyNeeded)+"/bulan":"")+(g.deadline?" · "+g.deadline:"");
  return planningItem(g.name,g.walletName+" · "+amount(g.saved)+" dari "+amount(g.target),g.status==="done"?"Tercapai":g.status==="late"?"Terlambat":"Berjalan",g.ratio,false,detail,actions);
 }),"Belum ada target tabungan. Buat dompet khusus lalu tambahkan target.");
 
}
$("open-planning").addEventListener("click",()=>{navigate("reports");setReportView("plan")});$("home-plan-action").addEventListener("click",()=>{navigate("reports");setReportView("plan")});$("home-transfer").addEventListener("click",()=>openTransfer());
$("budget-month").addEventListener("change",()=>{if(ledger){try{renderPlanning()}catch(e){planningStatus(e.message)}}});
$("budget-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledger||busy)return;
 const f=e.currentTarget,month=$("budget-month").value,category=(f.elements.category.value==="__new_budget_category__"?f.elements.customCategory.value:f.elements.category.value).trim(),limit=Number(f.elements.limit.value);
 const old=(ledger.budgets||[]).find(b=>b.month===month&&categoryKey(b.category)===categoryKey(category));
 const next={id:old?.id||crypto.randomUUID(),month,category,limit};
 try{await save({...ledger,budgets:[...(ledger.budgets||[]).filter(b=>b.id!==next.id),next]},"wallets");resetBudgetEditor();planningStatus("Anggaran tersimpan.",true)}catch(e){planningStatus(e.message)}
});
function resetGoalEditor(){editingGoal=null;$("goal-form").reset();$("goal-cancel").hidden=true;$("goal-editor").querySelector(".summary-label").textContent="Tambah target";$("goal-editor").close();if(ledger)renderPlanning()}
$("goal-cancel").addEventListener("click",()=>requestDialogClose($("goal-editor")));
$("goal-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledger||busy)return;
 const f=e.currentTarget,v=f.elements,g={id:editingGoal||crypto.randomUUID(),name:v.name.value.trim(),wallet:v.wallet.value,target:Number(v.target.value),deadline:v.deadline.value||null};
 try{if(g.deadline&&g.deadline<localDate()&&g.deadline!==(ledger.goals||[]).find(x=>x.id===editingGoal)?.deadline)throw Error("Pilih batas waktu hari ini atau setelahnya.");await save({...ledger,goals:[...(ledger.goals||[]).filter(x=>x.id!==g.id),g]},"wallets");resetGoalEditor();planningStatus("Target tersimpan.",true)}catch(e){planningStatus(e.message)}
});

const wealthLabels={asset:"Aset",debt:"Utang",receivable:"Piutang"};
function toggleWealthKind(){const v=$("wealth-form").elements,show=v.kind.value!=="asset";$("wealth-due-label").hidden=!show;if(!show)v.due.value="";refreshFields()}
function resetWealthEditor(){editingWealth=null;const f=$("wealth-form");f.reset();f.elements.asOf.value=localDate();$("wealth-editor").querySelector(".summary-label").textContent="Tambah aset, utang atau piutang";$("wealth-cancel").hidden=true;$("wealth-editor").close();toggleWealthKind()}
function closeSettlement(){
 settlingWealth=null;const f=$("settlement-form");f.reset();f.elements.wallet.replaceChildren();$("settlement-editor").close();$("settlement-remaining").textContent="";refreshFields()
}
function openSettlement(id){
 if(!ledger||busy)return;const e=settlementEntries(ledger,localDate()).find(x=>x.id===id);
 if(!e||e.kind==="asset"||e.value<=0)return;
 navigate("reports");setReportView("wealth");settlingWealth=id;
 const f=$("settlement-form"),v=f.elements;f.reset();v.wallet.replaceChildren(new Option("Pilih dompet",""),...activeWallets(ledger).map(w=>new Option(w.name,w.id)));v.wallet.value=defaultWallet(ledger)?.id||"";
 v.amount.value=e.value;v.amount.max=String(e.value);v.date.value=localDate();v.date.min=e.asOf;v.date.max=localDate();v.note.value="";
 $("settlement-title").querySelector(".summary-label").textContent=(e.kind==="debt"?"Bayar utang":"Terima piutang")+" · "+e.name;
 $("settlement-remaining").textContent="Sisa tercatat "+amount(e.value)+". Bisa dibayar sebagian.";
 openReportEditor("settlement-editor");
}
$("settlement-cancel").addEventListener("click",()=>requestDialogClose($("settlement-editor")));
$("settlement-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledger||busy||!settlingWealth)return;const v=e.currentTarget.elements;
 try{assertActiveWallet(ledger,v.wallet.value);const tx=makeSettlement(ledger,{id:crypto.randomUUID(),wealthId:settlingWealth,wallet:v.wallet.value,date:v.date.value,amount:Number(v.amount.value),note:v.note.value.trim()},localDate());
 if(!await confirmPersonal("Simpan pelunasan dan mutasi dompet ini?"))return;
 await save({...ledger,transactions:[...ledger.transactions,tx]},tx.date.slice(0,7));closeSettlement();setStatus("wealth-status","Pelunasan tercatat; saldo dan sisa kewajiban diperbarui.",true)
 }catch(error){$("settlement-editor-status").textContent=error.message}
});
function renderWealth(){
 if(!ledger)return;const model=wealthOverview(ledger,localDate());
 $("wealth-summary").replaceChildren(compactMetric("Kekayaan bersih",amount(model.net)),compactMetric("Total aset",amount(model.assets)),compactMetric("Total kewajiban",amount(model.liabilities)),compactMetric("Saldo dompet positif",amount(model.cash)));
 $("wealth-home").textContent=amount(model.net);comparisonChart("wealth-chart",[["Total aset",model.assets],["Total kewajiban",model.liabilities]]);
 const groups=[["asset","wealth-assets"],["debt","wealth-debts"],["receivable","wealth-receivables"]];
 for(const [kind,id] of groups)list(id,model.entries.filter(x=>x.kind===kind).map(e=>{
  const sub="Per "+shortDate(e.asOf)+(e.due?" · Jatuh tempo "+shortDate(e.due):"")+(e.status==="overdue"?" · Lewat tempo":e.status==="settled"?" · Saldo nol":"")+(e.note?" · "+e.note:"");
  const el=row(e.name,sub+(e.settled?" · Terbayar "+amount(e.settled):"")+(e.excess?" · Periksa kelebihan pembayaran":""),amount(e.value));el.classList.add("routine-item");
  const actions=document.createElement("div");actions.className="routine-actions";
  const edit=document.createElement("button");edit.type="button";edit.textContent="Ubah";edit.addEventListener("click",()=>{if(!ledger||busy)return;editingWealth=e.id;const v=$("wealth-form").elements;for(const key of ["kind","name","asOf","note"])v[key].value=e[key];v.value.value=e.initialValue;v.due.value=e.due||"";$("wealth-editor").querySelector(".summary-label").textContent="Ubah "+wealthLabels[e.kind].toLowerCase();$("wealth-cancel").hidden=false;openReportEditor("wealth-editor");toggleWealthKind();v.name.focus()});
  if(kind!=="asset"&&e.value>0){const pay=document.createElement("button");pay.type="button";pay.textContent=kind==="debt"?"Bayar":"Terima";pay.addEventListener("click",()=>openSettlement(e.id));actions.append(pay)}
  actions.append(edit,iconButton("Hapus "+e.name,"trash",async()=>{if(ledger?.transactions.some(t=>t.wealthId===e.id)){message("Catatan memiliki pelunasan tertaut dan tidak dapat dihapus.");return}if(!ledger||busy||!await confirmPersonal("Hapus catatan ini? Saldo dompet tidak berubah."))return;try{await save({...ledger,wealth:(ledger.wealth||[]).filter(x=>x.id!==e.id)},"wallets");if(editingWealth===e.id)resetWealthEditor();setStatus("wealth-status","Catatan dihapus.",true)}catch(error){setStatus("wealth-status",error.message)}}));el.append(actions);return el;
 }),"Belum ada catatan "+wealthLabels[kind].toLowerCase()+".");
 if(model.overdraft>0){const p=document.createElement("p");p.className="planning-note";p.textContent="Saldo dompet negatif masuk kewajiban: "+amount(model.overdraft);$("wealth-debts").prepend(p)}
}
$("open-wealth").addEventListener("click",()=>{navigate("reports");setReportView("wealth")});
$("wealth-form").elements.kind.addEventListener("change",toggleWealthKind);
$("wealth-cancel").addEventListener("click",()=>requestDialogClose($("wealth-editor")));
$("wealth-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledger||busy)return;const v=e.currentTarget.elements,entry={id:editingWealth||crypto.randomUUID(),kind:v.kind.value,name:v.name.value.trim(),value:Number(v.value.value),asOf:v.asOf.value,due:v.kind.value==="asset"?null:v.due.value||null,note:v.note.value.trim()};
 try{const old=(ledger.wealth||[]).find(x=>x.id===entry.id);if(old&&ledger.transactions.some(t=>t.wealthId===entry.id)&&(entry.kind!==old.kind||entry.value!==old.value||entry.asOf!==old.asOf))throw Error("Jenis, saldo awal dan tanggal acuan tidak dapat diubah setelah ada pelunasan.");if(entry.asOf>localDate())throw Error("Tanggal nilai tidak boleh di masa depan.");await save({...ledger,wealth:[...(ledger.wealth||[]).filter(x=>x.id!==entry.id),entry]},"wallets");resetWealthEditor();setStatus("wealth-status","Catatan tersimpan. Saldo dompet tidak berubah.",true)}catch(error){$("wealth-editor-status").textContent=error.message}
});

const forecastLabels={"recorded-income":"Pemasukan terjadwal (catatan)","recorded-expense":"Pengeluaran terjadwal (catatan)","goal-transfer":"Transfer ke target","bill":"Perkiraan tagihan","consumable":"Perkiraan kebutuhan","debt":"Sisa utang jatuh tempo","receivable":"Perkiraan piutang masuk"};
let scheduleView="upcoming";
function renderScheduleView(){const paid=scheduleView==="paid";$("forecast-list").hidden=paid;$("bill-history").hidden=!paid;$("forecast-toggle").hidden=paid||$("forecast-toggle").dataset.available!=="true";document.querySelectorAll("[data-schedule-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.scheduleView===scheduleView)))}
document.querySelectorAll("[data-schedule-view]").forEach(b=>b.addEventListener("click",()=>{scheduleView=b.dataset.scheduleView;renderScheduleView()}));
function renderObligationCalendar(a){
 const month=a.today.slice(0,7);if(calendarDate&&!calendarDate.startsWith(month+"-"))calendarDate=null;
 $("calendar-month").textContent=shortDate(month);
 $("calendar-all").setAttribute("aria-pressed",String(!calendarDate));
 $("calendar-filter").textContent=calendarDate?shortDate(calendarDate):"";
 const grid=$("calendar-grid");grid.replaceChildren();
 for(const name of ["Min","Sen","Sel","Rab","Kam","Jum","Sab"]){const el=document.createElement("span");el.className="obligation-weekday";el.textContent=name;grid.append(el)}
 const offset=new Date(month+"-01T00:00:00Z").getUTCDay();for(let i=0;i<offset;i++)grid.append(document.createElement("span"));
 const labels={out:"kewajiban",income:"pemasukan",goal:"tabungan",paid:"dibayar",scheduled:"terjadwal"};
 for(const d of calendarModel(a.today,a.timeline,a.bills)){
  const b=document.createElement("button");b.type="button";b.className="obligation-day"+(d.date===a.today?" today":"");b.setAttribute("aria-pressed",String(calendarDate===d.date));b.setAttribute("aria-label",shortDate(d.date)+(d.kinds.length?", "+d.kinds.map(k=>labels[k]).join(", "):""));
  const number=document.createElement("span");number.textContent=d.day;const dots=document.createElement("span");dots.className="obligation-dots";
  for(const kind of d.kinds){const dot=document.createElement("i");dot.className="dot-"+kind;dot.setAttribute("aria-hidden","true");dots.append(dot)}
  b.append(number,dots);b.addEventListener("click",()=>{calendarDate=calendarDate===d.date?null:d.date;renderForecast();grid.querySelector('[aria-label="'+b.getAttribute("aria-label")+'"]')?.focus()});grid.append(b);
 }
 const paid=a.bills.filter(b=>(b.status==="paid"||b.status==="scheduled")&&(calendarDate?b.due===calendarDate:b.due.startsWith(month+"-")));
 $("bill-history-title").querySelector(".summary-label").textContent=paid.length?"("+paid.length+")":"";
 list("bill-history",paid.map(b=>row(b.label,"Periode "+shortDate(b.due)+" · "+(b.status==="paid"?"Dibayar ":"Terjadwal ")+shortDate(b.paymentDate)+(b.duplicate?" · Periksa catatan ganda":""),amount(b.payments.reduce((n,t)=>n+t.amount,0)))),"Belum ada pembayaran tertaut pada periode ini.");
}
$("calendar-all").addEventListener("click",()=>{if(ledger){calendarDate=null;renderForecast()}});

function renderForecastChart(a){
 const root=$("forecast-chart");root.replaceChildren();root.dataset.flat=String(!a.timeline.length&&a.cash===a.projected);if(!showAmounts()){const p=document.createElement("p");p.textContent="Tampilkan nominal untuk melihat grafik.";root.append(p);return}
 const points=new Map([[a.today,a.cash]]);
 for(const e of a.timeline)points.set(e.date<a.today?a.today:e.date,e.projectedBalance);
 points.set(a.end,a.projected);
 const values=[...points.entries()].sort(([a],[b])=>a.localeCompare(b)),nums=[a.cash,...values.map(x=>x[1])],min=Math.min(...nums,0),max=Math.max(...nums,1),span=max-min||1;
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 360 170");svg.setAttribute("role","img");svg.setAttribute("aria-label","Proyeksi saldo dari "+amount(a.cash)+" menjadi "+amount(a.projected));
 const make=(tag,attrs,txt)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(txt!==undefined)el.textContent=txt;svg.append(el);return el};
 const y=n=>136-116*(n-min)/span,x=i=>18+324*(Date.parse(values[i][0]+"T00:00:00Z")-Date.parse(a.today+"T00:00:00Z"))/Math.max(86400000,Date.parse(a.end+"T00:00:00Z")-Date.parse(a.today+"T00:00:00Z"));
 make("line",{x1:18,x2:342,y1:y(0),y2:y(0),class:"forecast-zero"});
 make("polyline",{points:[[18,y(a.cash)],...values.map((v,i)=>[x(i),y(v[1])])].map(p=>p.join(",")).join(" "),class:"forecast-line"});
 for(let i=0;i<values.length;i++)make("circle",{cx:x(i),cy:y(values[i][1]),r:3,class:"forecast-point"});
 make("text",{x:18,y:158,class:"forecast-axis-label"},shortDate(a.today));make("text",{x:342,y:158,"text-anchor":"end",class:"forecast-axis-label"},shortDate(a.end));root.append(svg);
 if(root.dataset.flat==="true"){const note=document.createElement("p");note.className="forecast-flat-note";note.textContent="Belum ada perubahan saldo terjadwal hingga akhir bulan.";root.append(note)}
}
function renderForecast(){
 if(!ledger)return;
 const a=forecastMonth(ledger,localDate());

 $("forecast-period").textContent="Hingga "+shortDate(a.end);$("forecast-breakdown").title="Saldo bebas = saldo sekarang dikurangi kebutuhan, dana target dan sisa anggaran lain. Pemasukan mendatang hanya masuk proyeksi saldo akhir.";
 $("forecast-summary").replaceChildren(compactMetric("Estimasi saldo bebas",amount(a.free)),compactMetric("Saldo sekarang",amount(a.cash)),compactMetric("Kebutuhan mendatang",amount(a.expectedOut)),compactMetric("Proyeksi saldo akhir",amount(a.projected)));
 visualBreakdown("forecast-breakdown",[["Kebutuhan",a.expectedOut,"orange"],["Target tabungan",a.reservedGoals+a.scheduledGoalIn+a.goalExtra,"purple"],["Sisa anggaran",a.budgetReserve,"blue"]],"Dana dialokasikan");
 const warning=[];
 if(a.free<0)warning.push("Rencana tercatat melebihi saldo yang tersedia"+(showAmounts()?" sebesar "+amount(-a.free):"")+".");
 if(a.bills.some(b=>b.duplicate))warning.push("Ada periode dengan beberapa catatan pembayaran. Periksa riwayat transaksi.");
 if(a.hasUndatedDebt)warning.push("Ada utang tanpa jatuh tempo yang belum masuk proyeksi bulan ini.");
 
 $("forecast-warning").textContent=warning.join(" ");$("forecast-warning").hidden=!warning.length;
 renderObligationCalendar(a);renderForecastChart(a);
 const filtered=calendarDate?a.timeline.filter(e=>e.date===calendarDate):a.timeline;
 const shown=forecastExpanded||calendarDate?filtered:filtered.slice(0,6);
 const rows=shown.map(e=>{
  const el=document.createElement("div");el.className="forecast-event";
  const detail=(e.late?"Lewat perkiraan · ":"")+shortDate(e.date)+" · "+forecastLabels[e.kind];
  el.append(row(e.label,detail,e.out?"−"+amount(e.out):e.in?"+"+amount(e.in):amount(e.nominal||0)));
  el.title="Estimasi saldo setelah transaksi: "+amount(e.projectedBalance);
  if(e.wealthId){const actions=document.createElement("div");actions.className="routine-actions";const pay=document.createElement("button");pay.type="button";pay.textContent=e.kind==="debt"?"Bayar utang":"Terima piutang";pay.addEventListener("click",()=>openSettlement(e.wealthId));actions.append(pay);el.append(actions)}
  if(e.templateId){const t=(ledger.templates||[]).find(x=>x.id===e.templateId);if(t){const actions=document.createElement("div");actions.className="routine-actions";const pay=document.createElement("button");pay.type="button";pay.className="pay-label";pay.textContent=e.kind==="consumable"?"Catat pembelian":"Catat pembayaran";pay.addEventListener("click",()=>fillTransaction(t,t.id,false,e.routineDue||null));actions.append(pay);el.append(actions)}}
  return el;
 });
 list("forecast-list",rows,"Belum ada kewajiban atau transaksi mendatang yang tercatat.");
 $("forecast-toggle").dataset.available=String(!calendarDate&&a.timeline.length>6);$("forecast-toggle").textContent=forecastExpanded?"Ringkas":"Semua ("+a.timeline.length+")";$("forecast-toggle").setAttribute("aria-expanded",String(forecastExpanded));renderScheduleView();
}
$("open-forecast").addEventListener("click",()=>{navigate("reports");setReportView("plan")});
$("forecast-toggle").addEventListener("click",()=>{if(ledger){forecastExpanded=!forecastExpanded;renderForecast()}});

function renderHistory(){
 let sorted=[...ledger.transactions].reverse().sort(newestFirst);
 const query=$("history-search").value.trim().toLocaleLowerCase("id-ID");const all=sorted;const matchesMonth=t=>!historyMonth||t.date.slice(0,7)===historyMonth;sorted=sorted.filter(t=>matchesMonth(t)&&(!historyStarOnly||(ledger.templates||[]).some(f=>sameFavorite(f,t)))&&(!query||[t.category,t.note,t.product?.name,ledger.wallets.find(w=>w.id===t.wallet)?.name,t.date].some(s=>String(s||"").toLocaleLowerCase("id-ID").includes(query))));const oldFavorites=(ledger.templates||[]).filter(f=>!historyMonth&&f.kind==="favorite"&&!all.some(t=>sameFavorite(f,t))&&(!query||f.category.toLocaleLowerCase("id-ID").includes(query)));$("legacy-favorites").hidden=!historyStarOnly||!oldFavorites.length;list("legacy-favorites",historyStarOnly?oldFavorites.map(t=>templateRow(t,"manage")):[],"");
 const size=30;historyPage=Math.max(0,Math.min(historyPage,Math.ceil(sorted.length/size)-1));const offset=historyPage*size,rows=sorted.slice(offset,offset+size);
 const grouped=[];let lastDate="";for(const row of transactionRows(rows)){const date=row.dataset.date;if(date!==lastDate){const heading=document.createElement("h3");heading.className="history-date";heading.textContent=(date===localDate()?"Hari ini · ":"")+shortDate(date);grouped.push(heading);lastDate=date}grouped.push(row)}list("transactions",grouped,historyStarOnly||historyMonth||query?"Tidak ada transaksi yang sesuai.":"Belum ada transaksi.");const filter=$("history-filter-label");filter.textContent=(historyStarOnly?"Favorit":historyMonth?shortDate(historyMonth):"Semua transaksi")+(historyStarOnly&&historyMonth?" · "+shortDate(historyMonth):"");filter.dataset.active=String(!!historyMonth||historyStarOnly);$("history-calendar").setAttribute("aria-pressed",String(!!historyMonth));$("history-favorites").setAttribute("aria-label",historyStarOnly?"Tampilkan semua transaksi":"Tampilkan favorit");
 $("history-count").textContent=sorted.length>size?"Menampilkan "+(offset+1)+"–"+(offset+rows.length)+" dari "+sorted.length+" transaksi.":"";$("history-count").hidden=sorted.length<=size;
 $("history-prev").disabled=historyPage===0;$("history-next").disabled=offset+rows.length>=sorted.length;$("history-prev").parentElement.hidden=sorted.length<=size;refreshFields()
}
function closeCorrection(){editingTransaction=null;const f=$("correction-form");$("correction-editor").close();f.reset();f.elements.wallet.replaceChildren();f.elements.target.replaceChildren();$("correction-error").textContent="";$("correction-info").textContent="";refreshFields()}
$("correction-editor").addEventListener("close",()=>{if(!$("correction-editor").open&&editingTransaction)closeCorrection()});
function openCorrection(id){
 if(!ledger||busy)return;const t=ledger.transactions.find(x=>x.id===id);if(!t)return;
 closeFields();if(page==="transactions"&&transactionWide.matches)setTransactionView("history");editingTransaction=id;
 const f=$("correction-form"),v=f.elements;f.reset();
 v.wallet.replaceChildren(...ledger.wallets.map(w=>new Option(w.name,w.id)));v.wallet.value=t.wallet;updateCorrectionTargets(t.target);
 $("correction-target").hidden=t.type!=="transfer";v.target.required=t.type==="transfer";
 v.date.value=t.date;v.date.min=t.date.slice(0,7)+"-01";v.date.max=new Date(Date.UTC(Number(t.date.slice(0,4)),Number(t.date.slice(5,7)),0)).toISOString().slice(0,10);
 formatEntryAmount(t.amount,null,$("correction-amount"));v.category.value=t.category;v.category.readOnly=!!(t.templateId||t.wealthId||t.type==="transfer");v.note.value=t.note;
 $("correction-priority").hidden=t.type!=="expense"||!!t.wealthId;v.priority.value=t.priority||"unknown";$("correction-product-fields").hidden=t.type!=="expense"||!!t.wealthId;v.productName.value=t.product?.name||"";v.quantity.value=t.product?.quantity??"";v.unit.value=t.product?.unit||"pcs";syncOptionalProduct(v);$("correction-info").textContent="Tanggal dapat diubah dalam bulan yang sama.";
 $("correction-error").textContent="";$("correction-editor").showModal();fitWalletDialogs();refreshFields();
}
async function deleteTransaction(id){
 if(!ledger||busy||!ledger.transactions.some(x=>x.id===id))return;
 if(!await confirmPersonal("Hapus transaksi ini? Saldo, laporan dan kewajiban tertaut akan dihitung ulang. Penghapusan tidak dapat dibatalkan."))return;
 try{const {next,part}=correctTransaction(ledger,id,null,localDate());await save(next,part);if(editingTransaction===id)closeCorrection();message("Transaksi dihapus.",true)}catch(e){message(e.message)}
}
function updateCorrectionTargets(preferred){const v=$("correction-form").elements,eligible=ledger.wallets.filter(w=>w.id!==v.wallet.value),old=preferred??v.target.value;v.target.replaceChildren(new Option("Pilih tujuan",""),...eligible.map(w=>new Option(w.name,w.id)));v.target.value=eligible.some(w=>w.id===old)?old:eligible.length===1?eligible[0].id:"";refreshFields()}
$("correction-form").elements.wallet.addEventListener("change",()=>{if(ledger&&editingTransaction)updateCorrectionTargets()});
$("correction-cancel").addEventListener("click",()=>requestDialogClose($("correction-editor")));$("correction-amount").addEventListener("input",e=>formatEntryAmount(e.target.value,e.target.selectionStart,e.target));
$("correction-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledger||busy||!editingTransaction)return;const v=e.currentTarget.elements;
 try{const {next,part}=correctTransaction(ledger,editingTransaction,{date:v.date.value,wallet:v.wallet.value,target:v.target.value,amount:Number(amountDigits(v.amount.value)),category:v.category.value.trim(),note:v.note.value.trim(),...(!$("correction-product-fields").hidden?{product:optionalProduct(v),priority:v.priority.value}:{})},localDate());
 if(!await confirmPersonal("Simpan koreksi dan hitung ulang saldo serta laporan?"))return;await save(next,part);closeCorrection();message("Koreksi tersimpan.",true)}catch(error){$("correction-error").textContent=error.message}
});
$("history-calendar").addEventListener("click",()=>{if(!ledger)return;closeFields();$("history-period-form").elements.month.value=historyMonth||localDate().slice(0,7);$("history-period-dialog").showModal();refreshFields()});$("history-period-form").addEventListener("submit",e=>{e.preventDefault();historyMonth=e.currentTarget.elements.month.value;historyPage=0;$("history-period-dialog").close();renderHistory()});$("history-period-clear").addEventListener("click",()=>{historyMonth="";historyPage=0;$("history-period-dialog").close();renderHistory()});$("history-period-dialog").addEventListener("close",closeFields);
$("history-search").addEventListener("input",()=>{if(ledger){historyPage=0;renderHistory()}});$("history-favorites").addEventListener("click",()=>{if(ledger){historyStarOnly=!historyStarOnly;$("history-favorites").setAttribute("aria-pressed",String(historyStarOnly));historyPage=0;renderHistory()}});
$("history-prev").addEventListener("click",()=>{if(ledger){historyPage--;renderHistory()}});
$("history-next").addEventListener("click",()=>{if(ledger){historyPage++;renderHistory()}});
const walletPaths={wallet:"M3 6h15a2 2 0 0 1 2 2v11H5a2 2 0 0 1-2-2zM20 10h-5v5h5",bank:"M3 9h18L12 3 3 9zM5 11v7m7-7v7m7-7v7M3 21h18",phone:"M7 3h10v18H7zM10 18h4",shield:"M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6",card:"M3 5h18v14H3zM3 10h18M6 15h5",coins:"M4 7a8 4 0 1 0 16 0 8 4 0 1 0-16 0M4 7v10c0 5 16 5 16 0V7M4 12c0 5 16 5 16 0"};
const walletBrandCatalog=[
 ["blu-bca","blu by BCA","bank","teal",/\b(?:blu(?: by bca)?|bca digital)\b/i],
 ["bca","BCA","bank","blue",/\b(?:bca|bank central asia|mybca)\b/i],
 ["bri","BRI","bank","blue",/\b(?:bri|brimo|bank rakyat indonesia)\b/i],
 ["mandiri","Mandiri","bank","blue",/\b(?:mandiri|livin)\b/i],
 ["bni","BNI","bank","teal",/\b(?:bni|wondr|bank negara indonesia)\b/i],
 ["bsi","BSI","bank","teal",/\b(?:bsi|byond|bank syariah indonesia)\b/i],
 ["btn","BTN","bank","blue",/\b(?:btn|bank tabungan negara)\b/i],
 ["gopay","GoPay","ewallet","blue",/\bgo\s*pay\b/i],
 ["ovo","OVO","ewallet","purple",/\bovo\b/i],
 ["shopee-pay","ShopeePay","ewallet","orange",/\bshopee\s*pay\b/i],
 ["linkaja","LinkAja","ewallet","orange",/\blink\s*aja\b/i],
 ["jago","Jago","bank","orange",/\bjago\b/i],
 ["seabank","SeaBank","bank","orange",/\bsea\s*bank\b/i],
 ["jenius","Jenius","bank","blue",/\bjenius\b/i],
 ["cimb-niaga","CIMB Niaga","bank","orange",/\b(?:cimb|niaga|octo)\b/i],
 ["dana","DANA","ewallet","blue",/\bdana\b/i]
];
function walletBrand(w){
 if(w.appearance==="manual")return null;
 const name=String(w.name||"").normalize("NFKC").trim();
 const brand=walletBrandCatalog.find(([id,label,kind,color,pattern])=>pattern.test(name)&&(id!=="dana"||!/^dana\s+(?:darurat|tabungan|tujuan|pensiun)\b/i.test(name)&&(/^dana$/i.test(name)||w.kind==="ewallet"||/^DANA\s/.test(name))));
 return brand?{id:brand[0],label:brand[1],kind:brand[2],color:brand[3]}:null
}
const kindIcons={cash:"wallet",bank:"bank",ewallet:"phone",savings:"shield",other:"coins"};
const kindColors={cash:"teal",bank:"blue",ewallet:"purple",savings:"green",other:"orange"};
function walletMark(w,brand=walletBrand(w)){
 const svg=chartSvg("svg",{viewBox:brand?"0 0 80 30":"0 0 24 24","aria-hidden":"true"});
 if(brand){svg.setAttribute("class","wallet-brand-logo");svg.append(chartSvg("use",{href:"./wallet-brands.svg?v=20261206-wallet-popup-v33#"+brand.id,width:80,height:30}))}
 else svg.append(chartSvg("path",{d:walletPaths[w.icon]||walletPaths[kindIcons[w.kind]]||walletPaths.wallet}));
 return svg
}
function updateWalletAppearance(infer=false){
 const v=$("wallet-form").elements,auto=v.autoAppearance.checked;
 const brand=walletBrand({name:v.name.value,kind:v.kind.value,appearance:auto?"auto":"manual"});
 if(auto&&infer&&brand)v.kind.value=brand.kind;
 if(auto){v.icon.value=kindIcons[v.kind.value]||"wallet";v.color.value=brand?.color||kindColors[v.kind.value]||"teal"}
 $("wallet-manual-appearance").hidden=auto;
 const mark=$("wallet-preview-mark"),preview=$("wallet-brand-preview");
 preview.className="wallet-brand-preview wallet-color-"+v.color.value;
 if(brand)preview.dataset.brand=brand.id;else delete preview.dataset.brand;
 mark.replaceChildren(walletMark({name:v.name.value,kind:v.kind.value,icon:v.icon.value,appearance:auto?"auto":"manual"},brand));
 $("wallet-preview-name").textContent=brand?brand.label:v.name.value.trim()||"Dompet";
 $("wallet-preview-type").textContent=brand?"Identitas terdeteksi":auto?"Tampilan otomatis":"Tampilan pilihan";
 $("wallet-brand-credit").hidden=!brand;
 refreshFields()
}
function resetWalletEditor(){editingWallet=null;const f=$("wallet-form");f.reset();f.elements.opening.setCustomValidity("");f.elements.opening.readOnly=false;f.elements.primary.disabled=false;$("wallet-error").textContent="";closeFields();refreshFields()}
function closeWalletEditor(){if($("wallet-editor").open)$("wallet-editor").close();resetWalletEditor()}
function openWalletEditor(id=null){
 if(!ledger||busy)return;
 const w=ledger.wallets.find(x=>x.id===id),f=$("wallet-form"),v=f.elements;editingWallet=w?.id||null;f.reset();
 v.name.value=w?.name||"";v.opening.value=w?String(w.opening).replace(/\B(?=(\d{3})+(?!\d))/g,"."):"";v.opening.setCustomValidity("");v.opening.readOnly=!!w&&records.has("wallets");
 v.kind.value=w?.kind||"cash";v.icon.value=w?.icon||"wallet";v.color.value=w?.color||"teal";v.autoAppearance.checked=w?.appearance!=="manual"&&(!w||w.appearance==="auto"||!!walletBrand(w));v.primary.checked=!!w?.primary;v.primary.disabled=!!w?.archived;
 $("wallet-editor-title").textContent=w?"Ubah dompet":"Tambah dompet";updateWalletAppearance(true);$("wallet-error").textContent="";closeFields();$("wallet-editor").showModal();refreshFields();fitWalletDialogs();$("wallet-editor-title").focus();
}
async function walletAction(fn){
 if(!ledger||busy)return;try{await save(fn(ledger),"wallets");message("Pengaturan dompet diperbarui.",true)}catch(e){message(e.message)}
}
function walletRow(w,s,manage,index,count){
 const el=document.createElement("div");el.className="wallet-entry";
 const main=row(w.name,(walletTypes[w.kind]||"Dompet")+(w.primary?" · Utama":"")+(w.archived?(s.balances.get(w.id)!==0?" · Arsip, periksa saldo":" · Arsip"):""),amount(s.balances.get(w.id)));main.classList.add("wallet-row");
 const glyph=document.createElement("span"),brand=walletBrand(w);glyph.className="wallet-glyph wallet-color-"+(w.color||"teal");if(brand)glyph.dataset.brand=brand.id;glyph.append(walletMark(w,brand));main.prepend(glyph);el.append(main);
 if(manage){const action=iconButton("Aksi "+w.name,"more",()=>openWalletActions(w.id));action.className="wallet-row-action";action.setAttribute("aria-haspopup","dialog");main.append(action)}
 return el;
}
function openWalletActions(id){
 if(!ledger||busy)return;const w=ledger.wallets.find(x=>x.id===id);if(!w)return;const group=w.archived?ledger.wallets.filter(x=>x.archived):activeWallets(ledger),index=group.findIndex(x=>x.id===id),root=$("wallet-action-list"),dialog=$("wallet-actions-dialog");root.replaceChildren();$("wallet-actions-title").textContent=w.name;
 const add=(label,icon,fn,disabled=false,danger=false)=>{const b=iconButton(label,icon,()=>{dialog.close();fn()});b.className="wallet-menu-action"+(danger?" danger":"");b.disabled=disabled;const span=document.createElement("span");span.textContent=label;b.append(span);root.append(b)};
 add("Ubah dompet","edit",()=>openWalletEditor(id));if(!w.archived&&!w.primary)add("Jadikan utama","star",()=>walletAction(l=>updateWallet(l,id,{primary:true})));
 add("Pindah ke atas","up",()=>walletAction(l=>moveWallet(l,id,-1)),index<=0);add("Pindah ke bawah","down",()=>walletAction(l=>moveWallet(l,id,1)),index>=group.length-1);
 add(w.archived?"Aktifkan kembali":"Arsipkan dompet",w.archived?"restore":"archive",async()=>{if(await confirmPersonal(w.archived?"Aktifkan kembali dompet ini?":"Arsipkan dompet? Riwayat tetap tersedia."))walletAction(l=>archiveWallet(l,id,localDate()))},false,!w.archived);
 closeFields();dialog.showModal();fitWalletDialogs();$("wallet-actions-title").focus();
}
function fitWalletDialogs(){
 const vv=window.visualViewport,h=vv?.height||innerHeight,top=vv?.offsetTop||0;
 // Modal sheets overlay the dock; only the visual viewport (including keyboard) sets the bottom inset.
 for(const el of document.querySelectorAll("dialog.personal-dialog[open],dialog.personal-inbox[open],dialog.f4-site-dialog[open]")){
  el.style.setProperty("--dialog-vh",h+"px");el.style.setProperty("--dialog-top",top+"px");el.style.removeProperty("--sheet-gap");el.style.setProperty("--sheet-bottom",Math.max(0,innerHeight-top-h)+"px")
 }
}
new MutationObserver(()=>fitWalletDialogs()).observe(document.body,{childList:true});
window.visualViewport?.addEventListener("resize",fitWalletDialogs);window.visualViewport?.addEventListener("scroll",fitWalletDialogs);window.addEventListener("resize",fitWalletDialogs);
$("wallet-editor").addEventListener("close",()=>{if(!$("wallet-editor").open)resetWalletEditor()});$("wallet-actions-dialog").addEventListener("close",()=>{if(!$("wallet-actions-dialog").open)$("wallet-action-list").replaceChildren()});
$("wallet-form").elements.opening.addEventListener("input",e=>{const el=e.target,raw=el.value.replace(/\./g,"");if(!/^\d*$/.test(raw)){el.setCustomValidity("Masukkan saldo dalam rupiah bulat.");return}el.setCustomValidity(Number.isSafeInteger(Number(raw))?"":"Saldo terlalu besar.");if(raw&&Number.isSafeInteger(Number(raw)))el.value=String(Number(raw)).replace(/\B(?=(\d{3})+(?!\d))/g,".");});
function renderWallets(s){
 const active=activeWallets(ledger),archived=ledger.wallets.filter(w=>w.archived);
 $("wallet-total").textContent=amount(s.total);$("wallet-count").textContent=active.length+" dompet aktif"+(archived.length?" · "+archived.length+" arsip":"");

 list("wallets",active.map((w,i)=>walletRow(w,s,true,i,active.length)),"Tambahkan dompet sesuai kebutuhan.");
 list("archived-wallets",archived.map((w,i)=>walletRow(w,s,true,i,archived.length)),"Belum ada dompet arsip.");
 $("wallet-archive").hidden=!archived.length;$("wallet-archive-title").querySelector(".summary-label").textContent="Dompet arsip ("+archived.length+")";
}
$("wallet-add").addEventListener("click",()=>openWalletEditor());
$("wallet-cancel").addEventListener("click",()=>requestDialogClose($("wallet-editor")));
for(const field of ["kind","icon","color","autoAppearance"])$("wallet-form").elements[field].addEventListener("change",()=>updateWalletAppearance(field==="autoAppearance"));
$("wallet-form").elements.name.addEventListener("input",()=>updateWalletAppearance(true));

function render(){
 renderSettings();
 $("restore-empty").hidden=managedAccess||records.size!==0;$("backup-export").disabled=records.size===0;$("recovery-download").disabled=!key?.extractable;
 $("backup-options").hidden=managedAccess;$("legacy-security").hidden=managedAccess;$("export-personal").hidden=!managedAccess;$("advanced-options").hidden=linkedAccess;
 $("security-description").textContent=linkedAccess?"Terhubung ke ruang Keuanganku yang sama dengan akun pemilik.":managedAccess?"Catatan tersimpan otomatis. Login dengan akun Flamboyan 4 untuk mengaksesnya di HP atau komputer.":"Catatan lama dilindungi pada perangkat ini. Pemulihan lama hanya diperlukan jika berganti perangkat.";
 $("advanced-description").textContent=managedAccess?"Hapus catatan":"Opsi pemulihan lama dan hapus catatan";
 const today=localDate(),m=today.slice(0,7),s=summarize(ledger,m,today);
 renderWallets(s);
 renderHistory();
 selectWallets();renderCategories();renderRoutines();renderReminders();renderExpenseAnalysis();renderStatement();renderPlanning();renderWealth();renderForecast();renderHome();refreshFields();
}
const walletTrack=$("home-wallets");
function syncWalletSlider(){
 const cards=[...walletTrack.querySelectorAll(".home-wallet-card")],max=Math.max(0,walletTrack.scrollWidth-walletTrack.clientWidth);
 const overflow=walletTrack.clientWidth>0&&max>2&&cards.length>1;$("home-wallet-controls").hidden=!overflow;walletTrack.tabIndex=overflow?0:-1;
 $("home-wallet-prev").disabled=!overflow||walletTrack.scrollLeft<=2;$("home-wallet-next").disabled=!overflow||walletTrack.scrollLeft>=max-2;
 const first=cards.findIndex(card=>card.offsetLeft+card.offsetWidth>cards[0].offsetLeft+walletTrack.scrollLeft+2);
 const last=cards.reduce((n,card,i)=>card.offsetLeft-cards[0].offsetLeft<walletTrack.scrollLeft+walletTrack.clientWidth-2?i:n,0);
 $("home-wallet-position").textContent=overflow?(Math.max(0,first)+1)+"–"+(last+1)+" / "+cards.length:"";
}
function moveWalletSlider(direction){const card=walletTrack.querySelector(".home-wallet-card");if(!card)return;walletTrack.scrollBy({left:direction*(card.getBoundingClientRect().width+(parseFloat(getComputedStyle(walletTrack).columnGap)||0)),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})}
$("home-wallet-prev").addEventListener("click",()=>moveWalletSlider(-1));$("home-wallet-next").addEventListener("click",()=>moveWalletSlider(1));
walletTrack.addEventListener("scroll",syncWalletSlider,{passive:true});new ResizeObserver(syncWalletSlider).observe(walletTrack);
function homeWalletCard(w,s,color){
 const el=document.createElement("div"),brand=walletBrand(w);el.className="home-wallet-card wallet-color-"+color;if(brand)el.dataset.brand=brand.id;const top=document.createElement("div"),glyph=walletMark(w,brand),name=document.createElement("span"),label=document.createElement("small"),value=document.createElement("strong");
 top.className="home-wallet-card-top";if(w.primary){const mark=document.createElement("small");mark.className="home-wallet-main";mark.textContent="Utama";top.append(glyph,mark)}else top.append(glyph);
 name.textContent=w.name;name.title=w.name;label.textContent=w.archived?"Arsip":walletTypes[w.kind]||"Dompet";value.textContent=amount(s.balances.get(w.id));el.append(top,name,label,value);return el;
}
// The balance is as of today. Monthly cash flow also includes later entries
// already recorded in this month. Exclude transfers and unrecorded reminders.
function homeSummary(book,month,today){
 const current=summarize(book,month,today);
 const flow={income:current.income,expense:current.expense};
 let scheduled=false;
 for(const t of book.transactions){
  if(t.date<=today||!t.date.startsWith(month+'-')||t.type==='transfer')continue;
  const total=flow[t.type]+t.amount;
  if(!Number.isSafeInteger(total))throw Error("Nominal melebihi batas.");
  flow[t.type]=total;scheduled=true;
 }
 return {...current,...flow,scheduled};
}
function renderHome(){
 if(!ledger)return;renderingHome=true;try{
 const today=localDate(),m=today.slice(0,7),s=homeSummary(ledger,m,today),active=activeWallets(ledger),archived=ledger.wallets.filter(w=>w.archived);
 $("total").textContent=amount(s.total);$("income").textContent=amount(s.income);$("expense").textContent=amount(s.expense);
 const period=new Intl.DateTimeFormat("id-ID",{month:s.scheduled?"short":"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(today+"T12:00:00+07:00"));
 $("dashboard-period").textContent=s.scheduled?period+" · Termasuk transaksi terjadwal":"Arus kas · "+period;
 const maxFlow=Math.max(1,s.income,s.expense);for(const [id,value] of [["income-bar",s.income],["expense-bar",s.expense]]){const bar=$(id);bar.max=visible?maxFlow:1;bar.value=visible?value:0;bar.setAttribute("aria-hidden",String(!visible));}
 $("dashboard").querySelector(".balance").dataset.masked=String(!visible);

 const home=[...active,...archived.filter(w=>s.balances.get(w.id)!==0)];
 const previousWalletScroll=walletTrack.scrollLeft;const used=new Set(),palette=["teal","blue","purple","green","orange","slate"],preferred={cash:"teal",bank:"blue",ewallet:"purple",savings:"green",other:"orange"};
 const reserved=new Set(home.map(w=>w.color).filter(x=>x&&x!=="teal"));
 list("home-wallets",home.map(w=>{const brand=walletBrand(w);if(brand)return homeWalletCard(w,s,brand.color);if(w.appearance==="manual")return homeWalletCard(w,s,w.color||"teal");const choice=w.color&&w.color!=="teal"?w.color:preferred[w.kind]||"teal";const color=used.has(choice)||(reserved.has(choice)&&w.color!==choice)?palette.find(x=>!used.has(x)&&!reserved.has(x))||choice:choice;used.add(color);return homeWalletCard(w,s,color)}),"Belum ada dompet aktif.");walletTrack.scrollLeft=previousWalletScroll;syncWalletSlider();
 const sorted=ledger.transactions.filter(t=>t.date<=today).reverse().sort(newestFirst);list("recent",transactionRows(sorted.slice(0,5),false),"Belum ada transaksi.");
 const a=analyzeExpenses(ledger.transactions,today,"month");
 $("analysis-home").textContent=visible&&a.comparable?(a.delta>0?"Pengeluaran meningkat":a.delta<0?"Pengeluaran menurun":"Pengeluaran tidak berubah")+" · "+"Bulan ini"+" · "+deltaText(a)+(a.drivers.length?" · Kenaikan terbesar: "+a.drivers[0].label:"") :visible&&s.expense>0?"Belum cukup riwayat untuk membandingkan dengan bulan lalu.":"";
 $("free-home").textContent=amount(forecastMonth(ledger,today).free);renderHomeSpending(today);renderHomePlan(today);renderReminders(true);
 }finally{renderingHome=false}
}
// Same scroll ownership as the Flamboyan shell: mobile content, not the document.
const mobileShell=matchMedia("(max-width:1023px)");
const pageScrollElement=()=>mobileShell.matches?document.querySelector("body>main"):(document.scrollingElement||document.documentElement);
// Same persisted compact/expanded desktop preference as the main Flamboyan shell.
const sidebarMedia=matchMedia("(min-width:1024px)"),sidebarKey="f4-premium-sidebar-mode",sidebarToggle=$("personal-sidebar-toggle");
const sidebarTip=$("personal-sidebar-tooltip");let sidebarTipAnchor=null;
function hidePersonalSidebarTip(){sidebarTip.hidden=true;sidebarTipAnchor=null}
function showPersonalSidebarTip(event){
 if(!sidebarMedia.matches||!(event.target instanceof Element))return;
 const node=event.target.closest("#dock button");if(!node||node.hidden||node.disabled)return;
 if(sidebarMode==="expanded"&&node!==sidebarToggle)return;
 if(sidebarTipAnchor===node)return;const label=node.getAttribute("aria-label");if(!label)return;
 sidebarTipAnchor=node;sidebarTip.textContent=label;sidebarTip.hidden=false;
 const rect=node.getBoundingClientRect(),tip=sidebarTip.getBoundingClientRect();
 sidebarTip.style.left=Math.min(innerWidth-tip.width-8,rect.right+10)+"px";
 sidebarTip.style.top=Math.max(8,Math.min(innerHeight-tip.height-8,rect.top+(rect.height-tip.height)/2))+"px";
}
function leavePersonalSidebarTip(event){if(sidebarTipAnchor&&(!event.relatedTarget||!sidebarTipAnchor.contains(event.relatedTarget)))hidePersonalSidebarTip()}
document.addEventListener("pointerover",showPersonalSidebarTip,{passive:true});
document.addEventListener("pointerout",leavePersonalSidebarTip,{passive:true});
document.addEventListener("focusin",showPersonalSidebarTip);
document.addEventListener("focusout",leavePersonalSidebarTip);
document.addEventListener("scroll",hidePersonalSidebarTip,{capture:true,passive:true});
window.addEventListener("resize",hidePersonalSidebarTip,{passive:true});

let sidebarMode="compact";
try{if(localStorage.getItem(sidebarKey)==="expanded")sidebarMode="expanded"}catch{}
function renderPersonalSidebar(){
 const expanded=sidebarMode==="expanded",label=expanded?"Ringkas menu":"Buka menu";
 document.documentElement.dataset.f4SidebarMode=sidebarMode;sidebarToggle.hidden=!sidebarMedia.matches;
 sidebarToggle.setAttribute("aria-expanded",String(expanded));sidebarToggle.setAttribute("aria-label",label);sidebarToggle.removeAttribute("title");hidePersonalSidebarTip();
 sidebarToggle.querySelector("path").setAttribute("d","M9 4v16m"+(expanded?"7-11-3 3 3 3":"4-11 3 3-3 3"));
}
sidebarToggle.addEventListener("click",()=>{sidebarMode=sidebarMode==="expanded"?"compact":"expanded";try{localStorage.setItem(sidebarKey,sidebarMode)}catch{}renderPersonalSidebar()});
sidebarMedia.addEventListener("change",renderPersonalSidebar);
window.addEventListener("storage",e=>{if(e.key===sidebarKey){sidebarMode=e.newValue==="expanded"?"expanded":"compact";renderPersonalSidebar()}});
renderPersonalSidebar();
const headerScrollRoot=document.querySelector("body>main"),balanceTop=document.querySelector(".dashboard-top");
let headerFrame=0;
function updateBalanceHeader(){
 headerFrame=0;
 const root=headerScrollRoot;
 const isBalance=mobileShell.matches&&!$("app").hidden&&!$("dashboard").hidden&&balanceTop.getBoundingClientRect().bottom>root.getBoundingClientRect().top+12;
 document.body.toggleAttribute("data-personal-balance-header",isBalance)
}
function queueBalanceHeader(){if(!headerFrame)headerFrame=requestAnimationFrame(updateBalanceHeader)}
headerScrollRoot.addEventListener("scroll",queueBalanceHeader,{passive:true});
mobileShell.addEventListener("change",updateBalanceHeader);
window.addEventListener("resize",queueBalanceHeader,{passive:true});
new ResizeObserver(queueBalanceHeader).observe(balanceTop);
function scrollPageTop(){const root=pageScrollElement();if(root===document.scrollingElement)window.scrollTo(0,0);else root.scrollTo(0,0);updateBalanceHeader()}
// Firefox Android visual viewport follows the browser chrome, but keyboard resize must not move the persistent dock.
if(/Firefox\//i.test(navigator.userAgent)&&/Android/i.test(navigator.userAgent)){
 let frame=0,lastHeight=0;
 function updateShellViewport(){frame=0;const v=window.visualViewport;if(!mobileShell.matches){lastHeight=0;document.documentElement.style.removeProperty("--personal-shell-viewport");return}if(!v||Math.abs(v.scale-1)>.01)return;const editing=document.activeElement?.matches('input:not([type=button]):not([type=submit]),textarea,[contenteditable=true]');if(innerHeight-v.height>160||(editing&&lastHeight&&lastHeight-v.height>160))return;const height=Math.round(v.height);if(height<200||height===lastHeight)return;lastHeight=height;document.documentElement.style.setProperty("--personal-shell-viewport",height+"px")}
 const queue=()=>{if(!frame)frame=requestAnimationFrame(updateShellViewport)};window.visualViewport?.addEventListener("resize",queue,{passive:true});window.visualViewport?.addEventListener("scroll",queue,{passive:true});window.addEventListener("resize",queue,{passive:true});document.addEventListener("focusout",queue);queue();
}
const transactionWide=matchMedia("(min-width:1024px)");transactionWide.addEventListener("change",()=>setTransactionView(transactionView));
function setTransactionView(view){transactionView=view;closeFields();document.querySelector('[data-panel="transactions"]').dataset.view=view;document.querySelectorAll("[data-transaction-panel]").forEach(x=>x.hidden=!transactionWide.matches&&x.dataset.transactionPanel!==view);document.querySelectorAll("[data-transaction-view]").forEach(x=>{x.setAttribute("aria-pressed",String(x.dataset.transactionView===view));x.hidden=false});refreshFields()}
document.querySelectorAll("[data-transaction-view]").forEach(b=>b.addEventListener("click",()=>{if(ledger){setTransactionView(b.dataset.transactionView);message("");scrollPageTop()}}));
function navigate(next){$("statement-export-menu").open=false;closeFields();page=next;document.querySelectorAll("[data-panel]").forEach(x=>x.hidden=x.dataset.panel!==next);document.querySelectorAll("[data-nav]").forEach(x=>x.dataset.nav===next?x.setAttribute("aria-current","page"):x.removeAttribute("aria-current"));$("page-heading").hidden=next!=="reports";const tabs=$("page-tabs"),currentTabs=tabs.firstElementChild;if(currentTabs&&next!=="reports")$("report-tab-home").append(currentTabs);if(next==="reports"&&!tabs.firstElementChild)tabs.append($("report-tab-home").firstElementChild);message("");scrollPageTop()}
let settingsPrefs={hideBalance:true,period:"month",badge:true,days:7,analysisPeriod:"month"};
const periodNames={month:"Bulan ini",previous:"Bulan lalu",year:"Tahun ini"};
function settingsKey(){return "f4-personal-preferences:"+owner}
function loadSettingsPreferences(){
 settingsPrefs={hideBalance:true,period:"month",badge:true,days:7,analysisPeriod:"month"};
 try{const raw=JSON.parse(localStorage.getItem(settingsKey())||"null");if(raw&&typeof raw==="object"){if(typeof raw.hideBalance==="boolean")settingsPrefs.hideBalance=raw.hideBalance;if(Object.hasOwn(periodNames,raw.period))settingsPrefs.period=raw.period;if(typeof raw.badge==="boolean")settingsPrefs.badge=raw.badge;if([1,3,7,14].includes(raw.days))settingsPrefs.days=raw.days;if(["week","month"].includes(raw.analysisPeriod))settingsPrefs.analysisPeriod=raw.analysisPeriod}}catch{}
}
function persistSettingsPreferences(){
 try{localStorage.setItem(settingsKey(),JSON.stringify(settingsPrefs));message("Preferensi perangkat tersimpan.",true)}catch{message("Preferensi berlaku pada sesi ini; penyimpanan perangkat tidak tersedia.")}
 renderSettings();
}
function renderSettings(){
 syncPriorityOptions();renderSettingsManagers();
 $("settings-privacy").setAttribute("aria-checked",String(settingsPrefs.hideBalance));
 $("settings-period-label").textContent=periodNames[settingsPrefs.period];
 document.querySelectorAll("[data-default-period]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.defaultPeriod===settingsPrefs.period)));
 $("settings-priorities").querySelector(".settings-copy small").textContent=priorities.filter(p=>p!=="unknown").map(priorityLabel).join(", ");
 $("settings-access-label").textContent=linkedAccess?"Akun tertaut":"Akun pemilik";
 $("settings-access-note").textContent=linkedAccess?"Anda dapat mencatat dan mengelola keuangan bersama. Pengaturan hak akses dan penghapusan seluruh data tetap menjadi wewenang pemilik.":"Akun ini merupakan pemilik catatan. Pengaturan akses bersama dikelola melalui pengelola akun Flamboyan 4.";
}
$("settings-privacy").addEventListener("click",()=>{if(!ledger)return;settingsPrefs.hideBalance=!settingsPrefs.hideBalance;visible=!settingsPrefs.hideBalance;updatePrivacy();renderHome();persistSettingsPreferences()});
document.querySelectorAll("[data-default-period]").forEach(b=>b.addEventListener("click",()=>{if(!ledger||!Object.hasOwn(periodNames,b.dataset.defaultPeriod))return;settingsPrefs.period=b.dataset.defaultPeriod;$("statement-preset").value=settingsPrefs.period;statementPage=0;renderStatement();refreshFields();persistSettingsPreferences()}));
const settingsManagerIds=["settings-wallet-dialog","settings-favorite-dialog","settings-priority-dialog","settings-reminder-dialog","routine-editor-dialog"];
let priorityFilter="required",priorityLimit=30;
function openSettingsManager(id){if(!ledger||busy)return;const d=$(id);if(!d.open)d.showModal();renderSettingsManagers();refreshFields();fitWalletDialogs()}
function renderPriorityExpenses(){
 const root=$("priority-expense-list"),filters=$("priority-filter");filters.replaceChildren();for(const p of priorities){const button=document.createElement("button");button.type="button";button.textContent=priorityLabel(p);button.setAttribute("aria-pressed",String(p===priorityFilter));button.addEventListener("click",()=>{priorityFilter=p;priorityLimit=30;renderPriorityExpenses()});filters.append(button)}
 const rows=ledger.transactions.filter(t=>t.type==="expense"&&(t.priority||"unknown")===priorityFilter).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
 $("priority-expense-summary").textContent="Semua periode · "+rows.length+" transaksi · "+fmt.format(rows.reduce((n,t)=>n+t.amount,0));
 list("priority-expense-list",rows.slice(0,priorityLimit).map(t=>{const el=row(t.note||t.category,shortDate(t.date)+" · "+t.category,fmt.format(t.amount));el.classList.add("settings-priority-expense");const control=priorityControl(t);el.append(control);return el}),"Belum ada pengeluaran pada prioritas ini.");
 $("priority-more").hidden=rows.length<=priorityLimit;refreshFields();
}
function renderSettingsManagers(){
 if(!ledger)return;
 $("settings-badge-toggle").setAttribute("aria-checked",String(settingsPrefs.badge));document.querySelectorAll("[data-reminder-days]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.reminderDays)===settingsPrefs.days)));
 if($("settings-wallet-dialog").open){const s=summarize(ledger,localDate().slice(0,7),localDate());list("settings-wallet-list",ledger.wallets.map((w,i)=>walletRow(w,s,true,i,ledger.wallets.length)),"Belum ada dompet.")}
 if($("settings-favorite-dialog").open)list("settings-favorite-list",(ledger.templates||[]).filter(t=>t.kind==="favorite").map(t=>templateRow(t,"manage")),"Belum ada transaksi favorit.");
 if($("settings-priority-dialog").open){const fields=$("priority-name-fields");if(!fields.children.length){for(const p of priorities.filter(p=>p!=="unknown")){const label=document.createElement("label"),input=document.createElement("input");label.textContent=defaultPriorityLabel(p);input.name=p;input.maxLength=32;input.required=true;input.value=priorityLabel(p);input.setAttribute("aria-label","Nama "+defaultPriorityLabel(p));label.append(input);fields.append(label)}}renderPriorityExpenses()}
}
$("settings-reminders").addEventListener("click",()=>openSettingsManager("settings-reminder-dialog"));
$("settings-badge-toggle").addEventListener("click",()=>{if(!ledger)return;settingsPrefs.badge=!settingsPrefs.badge;persistSettingsPreferences();renderReminders();setStatus("settings-reminder-status","Preferensi pengingat diperbarui.",true)});
document.querySelectorAll("[data-reminder-days]").forEach(b=>b.addEventListener("click",()=>{if(!ledger)return;settingsPrefs.days=Number(b.dataset.reminderDays);persistSettingsPreferences();renderReminders();setStatus("settings-reminder-status","Waktu penanda notifikasi diperbarui.",true)}));
$("settings-routines").addEventListener("click",()=>openRoutineManager());
$("settings-wallets").addEventListener("click",()=>openSettingsManager("settings-wallet-dialog"));
$("settings-wallet-add").addEventListener("click",()=>openWalletEditor());
$("settings-favorites").addEventListener("click",()=>openSettingsManager("settings-favorite-dialog"));
$("settings-priorities").addEventListener("click",()=>{priorityFilter="required";priorityLimit=30;$("priority-name-fields").replaceChildren();setStatus("priority-settings-status","");openSettingsManager("settings-priority-dialog")});
$("priority-more").addEventListener("click",()=>{priorityLimit+=30;renderPriorityExpenses()});
$("priority-settings-form").addEventListener("submit",async e=>{e.preventDefault();if(!ledger||busy)return;try{const names=Object.fromEntries(priorities.filter(p=>p!=="unknown").map(p=>[p,e.currentTarget.elements[p].value.trim()]));await save({...ledger,priorityNames:names},"wallets");e.currentTarget.reset();$("priority-name-fields").replaceChildren();renderSettingsManagers();setStatus("priority-settings-status","Nama prioritas tersimpan.",true)}catch(error){setStatus("priority-settings-status",error.message)}});
$("settings-wallet-dialog").addEventListener("close",()=>$("settings-wallet-list").replaceChildren());$("settings-favorite-dialog").addEventListener("close",()=>$("settings-favorite-list").replaceChildren());
$("settings-priority-dialog").addEventListener("close",()=>{$("priority-name-fields").replaceChildren();$("priority-expense-list").replaceChildren();$("priority-filter").replaceChildren();$("priority-expense-summary").textContent="";});
$("settings-categories").addEventListener("click",()=>{if(ledger&&!busy)openCategory("manage","expense")});
function updatePrivacy(){const b=$("privacy"),label=visible?"Sembunyikan nominal":"Tampilkan nominal";b.setAttribute("aria-label",label);b.title=label;b.setAttribute("aria-pressed",String(visible));b.querySelector("path").setAttribute("d",visible?"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z":"M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.2 5.3A11 11 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-3.1 3.8M6.5 6.5C3.7 8.6 2 12 2 12s4 7 10 7a10 10 0 0 0 4.4-1")}
function resetPersonalIdentity(){
 $("settings-profile-name").textContent="Ruang pribadi Anda";
 $("personal-greeting").textContent="Keuanganku";$("personal-greeting").removeAttribute("title");const photo=$("personal-avatar-photo");photo.hidden=true;photo.removeAttribute("src");const initials=$("personal-avatar-initials");initials.replaceChildren(chartSvg("svg",{viewBox:"0 0 24 24","aria-hidden":"true"}));initials.firstChild.append(chartSvg("path",{d:"M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round"}));initials.hidden=false;
}
async function loadPersonalIdentity(){
 const stamp=epoch,expected=owner;resetPersonalIdentity();
 try{const data=await request("/api/v2/auth/session"),account=data.account;
  if(stamp!==epoch||owner!==expected||!account)return;
  if(linkedAccess?data.capabilities?.personalFinanceOwner!==expected:expected!==(account.role==="donatur"?"donor:":"account:")+account.id)return;
  const name=String(linkedAccess?data.capabilities?.personalFinanceName||"":account.displayName||data.member?.nama||account.username||"").trim().replace(/\s+/g," ");if(!name)return;
  const parts=name.split(" "),title=/^(pak|bapak|bu|ibu|mas|mbak)$/i.test(parts[0]),first=title&&parts[1]?parts[0]+" "+parts[1]:parts[0];
  const greeting=/^heri(?: juwandi)?$/i.test(name)?"Pak Heri":first.replace(/^./,v=>v.toUpperCase());
  $("personal-greeting").textContent="Halo, "+greeting;$("personal-greeting").title=name;$("settings-profile-name").textContent=name;
  const words=title?parts.slice(1):parts;$("personal-avatar-initials").textContent=words.slice(0,2).map(v=>Array.from(v)[0]?.toLocaleUpperCase("id-ID")||"").join("");
  if(!linkedAccess&&["anggota","admin","superadmin"].includes(account.role)){$("personal-avatar-photo").src=API+"/api/member/avatar"}
 }catch{/* Profile failure does not block finance. Keep the generic header. */}
}
$("personal-avatar-photo").addEventListener("load",()=>{const photo=$("personal-avatar-photo");if(!owner||!photo.hasAttribute("src"))return;photo.hidden=false;$("personal-avatar-initials").hidden=true});
$("personal-avatar-photo").addEventListener("error",()=>{$("personal-avatar-photo").hidden=true;$("personal-avatar-initials").hidden=false});
function show(){void loadPersonalIdentity();page="home";lastCheck=Date.now();setSyncState("ready");$("backup-options").open=false;$("advanced-options").open=false;loadSettingsPreferences();analysisPeriod=settingsPrefs.analysisPeriod;visible=!settingsPrefs.hideBalance;updatePrivacy();setTransactionView("entry");$("gate").hidden=true;$("app").hidden=false;$("dock").hidden=false;form.elements.date.value=localDate();$("wealth-form").elements.asOf.value=localDate();$("statement-preset").value=settingsPrefs.period;$("budget-month").value=localDate().slice(0,7);statementPage=0;setReportView("statement");render();navigate("home");document.body.removeAttribute("data-personal-loading");finishPull();restoreReleaseNavigation()}
function validState(data){if(!Number.isSafeInteger(data.generation)||data.generation<0||!Number.isSafeInteger(data.version)||data.version<0)throw Error("Versi data tidak valid.");return data}
const keyScope=(account,g)=>account+"|"+g;
function assertSession(data,expected,stamp){
 if(stamp!==epoch||data.owner!==expected){if(stamp===epoch)lock("Sesi akun berubah.");throw Error("Sesi akun berubah.")}
}
async function loadParts(data,k,stamp,{skipCache=false,verifyManifest=false}={}){
 const expected=owner;assertSession(data,expected,stamp);validState(data);if(data.generation!==generation)throw Error("Generasi data berubah. Muat ulang.");
 const scope=keyScope(expected,generation);
 const cached=skipCache?[]:await cachedParts(scope).catch(()=>[]);
 let {keep,missing}=planSync(data.parts,cached);
 const wanted=new Map(data.parts.map(p=>[p.part,p.revision]));
 const found=new Map(keep.map(r=>[r.part,r]));
 for(let i=0;i<missing.length;i+=12){
  const batch=missing.slice(i,i+12),response=await request(endpoint+"?parts="+encodeURIComponent(batch.join(",")));
  assertSession(response,expected,stamp);validState(response);if(response.generation!==data.generation||response.version!==data.version)throw Error("Data berubah saat sinkronisasi. Muat ulang.");
  if(!Array.isArray(response.records)||response.records.length!==batch.length)throw Error("Data berubah saat sinkronisasi. Muat ulang.");
  for(const r of response.records){if(!batch.includes(r.part)||r.revision!==wanted.get(r.part)||found.has(r.part))throw Error("Data berubah saat sinkronisasi. Muat ulang.");found.set(r.part,r)}
 }
 const parts=new Map();
 for(const [part,record] of found)parts.set(part,await openPart(k,expected,record));
 const next=combineParts(parts);summarize(next,localDate().slice(0,7));
 if(verifyManifest){const latest=await request(endpoint);assertSession(latest,expected,stamp);if(latest.generation!==data.generation||latest.version!==data.version||!manifestEqual(data.parts,latest.parts))throw Error("Data berubah saat sinkronisasi. Coba lagi.");}
 if(stamp!==epoch||owner!==expected)throw Error("Sesi akun berubah.");
 await cachedParts(scope,[...found.values()]).catch(()=>{});
 if(stamp!==epoch||owner!==expected)throw Error("Sesi akun berubah.");
 records=found;ledger=next;key=k;version=data.version;
}
async function save(next,part){
 if(busy||!owner||!key)throw Error("Catatan sedang diperbarui. Coba simpan kembali.");const savedDraft=submittedDraft;busy=true;const stamp=epoch,currentOwner=owner,g=generation,v=version;
 try{
  validateLedger(next);summarize(next,localDate().slice(0,7));
  const persist=async (value,name)=>{
   const expectedRevision=records.get(name)?.revision||0,expectedVersion=version;
   const encrypted=await sealPart(key,currentOwner,name,expectedRevision+1,ledgerPart(value,name));
   if(stamp!==epoch)throw Error("Sesi akun berubah.");
   const result=await request(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({expectedOwner:currentOwner,expectedGeneration:g,expectedVersion,part:name,expectedRevision,...encrypted})});
   assertSession(result,currentOwner,stamp);
   if(result.generation!==g||result.version!==expectedVersion+1||result.part!==name||result.revision!==expectedRevision+1)throw Error("Konfirmasi penyimpanan tidak valid. Muat ulang.");
   records.set(name,{part:name,revision:result.revision,...encrypted});version=result.version;
  };
  if(part!=="wallets"&&!records.has("wallets"))await persist(ledger,"wallets");
  await persist(next,part);ledger=next;
  await cachedParts(keyScope(currentOwner,g),[...records.values()]).catch(()=>{});
  if(stamp!==epoch)return;
  render();if(savedDraft)draftForms.delete(savedDraft);setSyncState("ready");message("Tersimpan.",true);
 }catch(e){if(e.status===401||e.status===403)lock("Sesi atau akses berakhir. Login kembali.");else if(managedAccess&&(e.code==="network_unavailable"||e.code==="service_unavailable"||e.status>=500))setSyncState("offline");else if(e.status===409){if(e.message==="Sesi akun berubah.")lock(e.message);else if(managedAccess){checkAgain=true;setSyncState("pending");e.message="Ada perubahan dari perangkat lain. Isian belum disimpan; periksa lalu simpan kembali."}else {lock("Konflik data. Muat ulang sebelum menyimpan kembali.");button("Muat ulang",()=>location.reload())}}throw e}finally{finishBusy()}
}
async function enrollAccount(data,legacyKey,stamp){
 const response=await request(endpoint+"?action=key",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({expectedOwner:data.owner,expectedGeneration:data.generation,expectedVersion:data.version,legacyKey})});
 assertSession(response,data.owner,stamp);if(response.generation!==data.generation||response.version!==data.version||typeof response.managedKey!=="string")throw Error("Data berubah. Buka kembali halaman.");
 return importKey(response.managedKey);
}
async function adoptLegacy(data,k,stamp){
 if(data.keyMode!=="legacy"||!k?.extractable)return;
 // The whole ledger was already authenticated and decoded on this device.
 const enrolled=await enrollAccount(data,await exportRecoveryKey(k),stamp);
 if(stamp!==epoch)return;key=enrolled;managedAccess=true;
 await deviceKey(keyScope(data.owner,data.generation),null).catch(()=>{});
}
async function initialize(attempt=0){
 const stamp=epoch;
 try{
  const data=await request(endpoint);if(stamp!==epoch)return;
  validState(data);owner=data.owner;const expected=owner;generation=data.generation;version=data.version;const g=generation,v=version,scope=keyScope(expected,g);
  managedAccess=false;linkedAccess=data.delegated===true;
  if(!Array.isArray(data.parts))throw Error("Indeks sinkronisasi tidak valid.");
  if(data.keyMode==="managed"){key=await importKey(data.managedKey);managedAccess=true}
  else if(data.keyMode==="empty"){key=await enrollAccount(data,null,stamp);managedAccess=true}
  else if(data.parts.length)key=await deviceKey(scope);
  else throw Error("Layanan penyimpanan akun belum tersedia. Coba kembali; catatan baru tidak dibuat di perangkat ini.");
  if(stamp!==epoch)return;
  if(!data.parts.length){
   if(!managedAccess)throw Error("Layanan penyimpanan akun belum tersedia.");if(stamp!==epoch)return;
   records=new Map();ledger={...emptyLedger(),wallets:[{id:"cash",name:"Tunai",opening:0,kind:"cash",icon:"wallet",color:"teal",primary:true,archived:false}]};
   show();return;
  }
  if(key){try{
    try{await loadParts(data,key,stamp,{verifyManifest:true})}catch(e){if(e.name!=="OperationError")throw e;await loadParts(data,key,stamp,{skipCache:true,verifyManifest:true})}
    if(!managedAccess)await adoptLegacy(data,key,stamp);
    if(stamp===epoch)show();return;
   }catch(e){if(stamp!==epoch)return;if(e.name!=="OperationError"||managedAccess){gate(e.message);button("Coba lagi",()=>location.reload());link();return}key=null}}
  gate("Catatan lama perlu dibuka sekali dari HP atau browser yang sebelumnya digunakan. Jika perangkat lama tidak tersedia, gunakan cadangan pemulihan lama bila ada.");
  const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="Pemulihan catatan lama";details.append(summary);
  const input=document.createElement("input");input.type="file";input.accept=".json,application/json";input.setAttribute("aria-label","Pilih file kunci pemulihan");details.append(input);$("gate-actions").append(details);
  input.addEventListener("change",async()=>{input.disabled=true;try{
   const file=input.files[0];if(!file||file.size>4096)throw Error("File tidak valid.");const k=await parseRecovery(JSON.parse(await file.text()),expected,true);
   const fresh=await request(endpoint);assertSession(fresh,expected,stamp);await loadParts(fresh,k,stamp,{skipCache:true,verifyManifest:true});await adoptLegacy(fresh,k,stamp);if(!managedAccess)await deviceKey(scope,k);if(stamp===epoch){recoveryVerified=true;show();}
  }catch(e){if(stamp===epoch)$("status").textContent=e.name==="OperationError"?"File pemulihan tidak sesuai.":e.message}finally{input.disabled=false}});link();
 }catch(e){if(stamp===epoch){if(e.status===409&&attempt<2){return initialize(attempt+1)}gate(e.status===401?"Silakan login ke akun Flamboyan 4.":e.status===403?"Akun yang sedang digunakan belum memiliki akses Keuangan Pribadi.":e.message);button("Coba lagi",()=>location.reload());link()}}
}
document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>{if(ledger&&(page!==b.dataset.nav||b.dataset.nav==="transactions")){if(b.dataset.nav==="transactions")setTransactionView("entry");navigate(b.dataset.nav)}}));
$("open-wallets").addEventListener("click",()=>{if(ledger)navigate("wallets")});
$("export-personal").addEventListener("click",()=>{if(ledger){navigate("reports");setReportView("statement")}});
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>{if(!ledger||!activeWallets(ledger).length||(b.dataset.action==="transfer"&&activeWallets(ledger).length<2)){navigate("wallets");message("Tambahkan dompet aktif terlebih dahulu.");return}navigate("transactions");setTransactionView("entry");resetEntry(b.dataset.action)}));

const categoryDefaults={expense:["Makanan","Belanja","Transportasi","Tagihan","Kebutuhan rumah","Kesehatan","Pendidikan","Hiburan","Lainnya"],income:["Gaji","Usaha","Bonus","Hadiah","Lainnya"]};
const NEW_CATEGORY="__f4_new_category__",MANAGE_CATEGORY="__f4_manage_category__";let lastEntryCategory="";
function categoriesFor(type){
 const result=new Map();for(const name of categoryDefaults[type]||[])result.set(categoryKey(name),{name,archived:false});
 for(const t of [...ledger.transactions,...(ledger.templates||[])])if(t.type===type&&!result.has(categoryKey(t.category)))result.set(categoryKey(t.category),{name:t.category,archived:false});
 for(const item of ledger.categorySettings||[])if(item.type===type)result.set(categoryKey(item.name),item);
 return [...result.values()].sort((a,b)=>a.name.localeCompare(b.name,"id-ID"));
}
function renderCategories(preferred){
 if(!ledger)return;const sel=form.elements.category,type=form.elements.type.value,old=preferred??sel.value;
 const options=categoriesFor(type).filter(x=>!x.archived),chosen=old&&![NEW_CATEGORY,MANAGE_CATEGORY].includes(old)?old:"";
 if(chosen&&!options.some(x=>x.name===chosen))options.push({name:chosen,archived:false});
 sel.replaceChildren(new Option("Pilih kategori",""),new Option("+ Tambah kategori",NEW_CATEGORY),new Option("Kelola kategori",MANAGE_CATEGORY),...options.map(x=>new Option(x.name,x.name)));
 sel.options[0].disabled=true;sel.value=chosen;lastEntryCategory=sel.value;refreshFields();
}
let managedCategoryType=null;
function activeCategoryType(){return managedCategoryType||form.elements.type.value}
function renderCategoryManager(){
 document.querySelectorAll("[data-category-type]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.categoryType===activeCategoryType())));
 const root=$("category-list");root.replaceChildren();
 for(const item of categoriesFor(activeCategoryType())){const el=document.createElement("div"),name=document.createElement("span"),button=document.createElement("button");el.className="category-manage-row";name.textContent=item.name;button.type="button";button.className="outline";button.textContent=item.archived?"Aktifkan":"Arsipkan";button.addEventListener("click",async()=>{if(busy||!ledger)return;try{await saveCategory(item.name,!item.archived);if(activeCategoryType()===form.elements.type.value&&item.name===form.elements.category.value&&!item.archived)renderCategories("");renderCategoryManager()}catch(e){setStatus("category-status",e.message)}});el.append(name,button);root.append(el)}
}
async function saveCategory(name,archived=false){const type=activeCategoryType(),k=categoryKey(name);const settings=(ledger.categorySettings||[]).filter(x=>x.type!==type||categoryKey(x.name)!==k);await save({...ledger,categorySettings:[...settings,{type,name,archived}]},"wallets")}
function openCategory(mode,type=null){categoryMode=mode;managedCategoryType=type;$("category-type-switch").hidden=mode!=="manage";$("category-title").textContent=mode==="pick"?"Kategori baru":"Kelola kategori";$("category-list").hidden=mode==="pick";$("category-form").reset();setStatus("category-status","");if(mode!=="pick")renderCategoryManager();closeFields();$("category-dialog").showModal();$("category-form").elements.name.focus()}
document.querySelectorAll("[data-category-type]").forEach(b=>b.addEventListener("click",()=>{if(!ledger||busy)return;managedCategoryType=b.dataset.categoryType;renderCategoryManager();setStatus("category-status","")}));
form.elements.category.addEventListener("change",()=>{const value=form.elements.category.value;if([NEW_CATEGORY,MANAGE_CATEGORY].includes(value)){form.elements.category.value=lastEntryCategory;refreshFields();if(ledger&&!busy)openCategory(value===NEW_CATEGORY?"pick":"manage");return}lastEntryCategory=value;if(activeTemplate&&!activeBillDue)clearTemplate()});
$("category-form").addEventListener("submit",async e=>{e.preventDefault();if(!ledger||busy)return;const name=e.currentTarget.elements.name.value.trim().replace(/\s+/g," ");if(!name||[NEW_CATEGORY,MANAGE_CATEGORY].includes(name))return;const existing=categoriesFor(activeCategoryType()).find(x=>categoryKey(x.name)===categoryKey(name));try{if(categoryMode==="pick"){if(existing?.archived){await saveCategory(existing.name,false)}renderCategories(existing?.name||name);$("category-dialog").close()}else{await saveCategory(existing?.name||name);renderCategoryManager();e.currentTarget.reset();setStatus("category-status","Kategori tersimpan.",true)}}catch(error){setStatus("category-status",error.message)}});
function syncOptionalProduct(v){const enabled=!!v.productName.value.trim();v.quantity.disabled=!enabled;v.unit.disabled=!enabled;refreshFields()}
function optionalProduct(v){const name=v.productName.value.trim();if(!name)return null;const quantity=v.quantity.value===""?1:Number(v.quantity.value);if(!Number.isFinite(quantity)||quantity<.001||quantity>1000000||Math.abs(quantity*1000-Math.round(quantity*1000))>.00001)throw Error("Jumlah barang tidak valid.");return {name,quantity,unit:v.unit.value}}
for(const id of ["details-form","correction-form"]){const v=$(id).elements;v.productName.addEventListener("input",()=>syncOptionalProduct(v))}
function renderDetailIndicator(){const n=(form.elements.note.value?1:0)+(entryProduct?1:0)+(form.elements.type.value==="expense"&&entryPriority!=="unknown"?1:0);$("detail-indicator").hidden=!n;$("detail-indicator").textContent=n?"("+n+")":""}
$("entry-details").addEventListener("click",()=>{const v=$("details-form").elements;v.note.value=form.elements.note.value;v.priority.value=entryPriority;$("detail-priority").hidden=form.elements.type.value!=="expense";v.productName.value=entryProduct?.name||"";v.quantity.value=entryProduct?.quantity??"";v.unit.value=entryProduct?.unit||"pcs";$("detail-product-fields").hidden=form.elements.type.value!=="expense";syncOptionalProduct(v);$("details-status").textContent="";$("details-dialog").showModal();refreshFields()});
$("details-form").addEventListener("submit",e=>{e.preventDefault();const v=e.currentTarget.elements;try{entryProduct=form.elements.type.value==="expense"?optionalProduct(v):null;entryPriority=form.elements.type.value==="expense"?v.priority.value:"unknown";form.elements.note.value=v.note.value.trim();renderDetailIndicator();$("details-dialog").close()}catch(error){$("details-status").textContent=error.message}});
function refreshTransferWallets(preferredSource,preferredTarget){const v=$("transfer-form").elements,active=activeWallets(ledger),source=preferredSource??v.wallet.value,target=preferredTarget??v.target.value;v.wallet.replaceChildren(...active.map(w=>new Option(w.name,w.id)));v.wallet.value=active.some(w=>w.id===source)?source:defaultWallet(ledger)?.id||"";const eligible=active.filter(w=>w.id!==v.wallet.value);v.target.replaceChildren(new Option("Pilih tujuan",""),...eligible.map(w=>new Option(w.name,w.id)));v.target.options[0].disabled=true;v.target.value=eligible.some(w=>w.id===target)?target:eligible.length===1?eligible[0].id:"";refreshFields()}
function openTransfer(t={}){if(!ledger||busy)return;if(activeWallets(ledger).length<2){message("Tambahkan dompet tujuan terlebih dahulu.");return}navigate("wallets");const f=$("transfer-form"),v=f.elements;f.reset();formatEntryAmount(t.amount??"",null,$("transfer-amount"));v.note.value=t.note||"";v.date.value=localDate();refreshTransferWallets(t.wallet,t.target);$("transfer-status").textContent="";$("transfer-dialog").showModal();fitWalletDialogs();refreshFields()}
$("wallet-transfer").addEventListener("click",()=>openTransfer());
$("transfer-form").elements.wallet.addEventListener("change",()=>refreshTransferWallets());
$("transfer-form").addEventListener("submit",async e=>{e.preventDefault();if(!ledger||busy)return;const v=e.currentTarget.elements;try{assertActiveWallet(ledger,v.wallet.value);assertActiveWallet(ledger,v.target.value);if(v.wallet.value===v.target.value)throw Error("Dompet tujuan harus berbeda.");const tx={id:crypto.randomUUID(),type:"transfer",wallet:v.wallet.value,target:v.target.value,amount:Number(amountDigits(v.amount.value)),date:v.date.value,category:"Transfer",note:v.note.value.trim()};await save({...ledger,transactions:[...ledger.transactions,tx]},tx.date.slice(0,7));$("transfer-dialog").close();message("Pindah saldo tercatat.",true)}catch(error){$("transfer-status").textContent=error.message}});
for(const [id,reset] of [["budget-editor",resetBudgetEditor],["goal-editor",resetGoalEditor],["wealth-editor",resetWealthEditor],["settlement-editor",closeSettlement]])$(id).addEventListener("close",()=>{if(!$(id).open)reset()});
// Move the existing button without duplicating its ID, events or accessibility state.
const balanceMedia=matchMedia("(max-width:1023px)");
function placeBalancePrivacy(){const wrap=$("balance-privacy"),target=document.querySelector(balanceMedia.matches?".balance-top":".balance-amount");if(wrap.parentElement!==target)target.append(wrap)}
placeBalancePrivacy();balanceMedia.addEventListener("change",placeBalancePrivacy);
const dialogDirty=new WeakSet();
function installSheetHandle(dialog){
 if(dialog.querySelector(":scope > .personal-sheet-handle"))return;
 const handle=document.createElement("button");handle.type="button";handle.className="personal-sheet-handle";handle.setAttribute("aria-label","Perluas bottom sheet");handle.setAttribute("aria-expanded","false");
 const label=expanded=>{dialog.toggleAttribute("data-sheet-expanded",expanded);handle.setAttribute("aria-expanded",String(expanded));handle.setAttribute("aria-label",expanded?"Ringkas bottom sheet":"Perluas bottom sheet")};
 let drag=null,suppress=false;
 handle.addEventListener("pointerdown",e=>{if(!balanceMedia.matches||e.button!==0||busy)return;closeFields();drag={id:e.pointerId,y:e.clientY};suppress=false;handle.setPointerCapture(e.pointerId)});
 handle.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dy=e.clientY-drag.y;if(Math.abs(dy)>10){suppress=true;dialog.style.setProperty("--sheet-drag",Math.max(-28,Math.min(dy,120))+"px")}});
 const finish=e=>{if(!drag||drag.id!==e.pointerId)return;const dy=e.clientY-drag.y;drag=null;dialog.style.removeProperty("--sheet-drag");if(e.type==="pointercancel"){suppress=true;return}if(dy>64){suppress=true;void requestDialogClose(dialog)}else if(dy< -35){suppress=true;label(true)}};
 handle.addEventListener("pointerup",finish);handle.addEventListener("pointercancel",finish);
 handle.addEventListener("click",()=>{if(suppress){suppress=false;return}if(balanceMedia.matches)label(!dialog.hasAttribute("data-sheet-expanded"))});
 dialog.addEventListener("close",()=>{drag=null;suppress=false;dialog.style.removeProperty("--sheet-drag");label(false)});
 dialog.prepend(handle);
}

async function requestDialogClose(dialog){if(busy||!dialog.open)return;if(dialogDirty.has(dialog)&&!await confirmPersonal("Isian yang belum disimpan akan hilang.",{title:"Tutup formulir?",okText:"Tutup"}))return;if(busy||!dialog.open)return;closeFields();dialog.close()}
for(const dialog of document.querySelectorAll("dialog.personal-dialog,dialog.personal-inbox")){
 if(dialog.matches(".personal-dialog"))installSheetHandle(dialog);
 let down=null,backdropTap=false;
 const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
 dialog.addEventListener("input",e=>{if(e.target.closest("form"))dialogDirty.add(dialog)});
 dialog.addEventListener("change",e=>{if(e.target.closest("form"))dialogDirty.add(dialog)});
 dialog.addEventListener("reset",()=>dialogDirty.delete(dialog));
 dialog.addEventListener("pointerdown",e=>{backdropTap=false;down=e.isPrimary&&e.button===0&&outside(e)?{x:e.clientX,y:e.clientY,id:e.pointerId}:null});
 dialog.addEventListener("pointercancel",()=>{down=null;backdropTap=false});
 dialog.addEventListener("pointerup",e=>{
  const start=down;down=null;backdropTap=!!start&&start.id===e.pointerId&&outside(e)&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<=12;
 });
 dialog.addEventListener("click",e=>{const dismiss=backdropTap&&outside(e);backdropTap=false;if(dismiss){e.preventDefault();e.stopPropagation();requestDialogClose(dialog)}});
 dialog.addEventListener("cancel",e=>{e.preventDefault();void requestDialogClose(dialog)});
 dialog.addEventListener("close",()=>{dialogDirty.delete(dialog);down=null;backdropTap=false;closeFields();for(const form of dialog.querySelectorAll("form"))draftForms.delete(form)});
 new MutationObserver(()=>{if(dialog.open)fitWalletDialogs()}).observe(dialog,{attributes:true,attributeFilter:["open"]})
}
document.querySelectorAll("[data-close-dialog]").forEach(b=>b.addEventListener("click",()=>requestDialogClose($(b.dataset.closeDialog))));
for(const id of ["category-dialog","details-dialog","transfer-dialog"])$(id).addEventListener("close",closeFields);

function toggleTarget(){
 const v=form.elements,active=activeWallets(ledger);
 document.querySelectorAll("[data-entry-type]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.entryType===v.type.value)));
 $("entry-wallet").hidden=false;$("entry-save").disabled=!active.length;form.dataset.type=v.type.value;
}
document.querySelectorAll("[data-entry-type]").forEach(b=>b.addEventListener("click",()=>{if(!ledger||busy||form.elements.type.value===b.dataset.entryType)return;clearTemplate();form.elements.type.value=b.dataset.entryType;form.elements.category.value="";form.elements.note.value="";entryPriority="unknown";entryProduct=null;renderCategories("");renderDetailIndicator();toggleTarget();refreshFields();message("")}));
$("wallet-form").addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!ledger)return;const v=e.currentTarget.elements;
 const patch={name:v.name.value.trim(),kind:v.kind.value,icon:v.icon.value,color:v.color.value,appearance:v.autoAppearance.checked?"auto":"manual",primary:v.primary.checked};
 try{
  let next;
  if(editingWallet){next=updateWallet(ledger,editingWallet,patch);if(!records.has("wallets"))next=validateLedger({...next,wallets:next.wallets.map(w=>w.id===editingWallet?{...w,opening:Number(amountDigits(v.opening.value))}:w)})}
  else next=validateLedger({...ledger,wallets:[...ledger.wallets.map(w=>patch.primary?{...w,primary:false}:w),{id:crypto.randomUUID(),...patch,opening:Number(amountDigits(v.opening.value)),archived:false}]});
  await save(next,"wallets");if(patch.primary)form.elements.wallet.value=defaultWallet(ledger)?.id||"";closeWalletEditor();message("Dompet tersimpan.",true)
 }catch(error){$("wallet-error").textContent=error.message}
});
form.addEventListener("submit",async e=>{e.preventDefault();if(busy||!ledger)return;const v=form.elements;try{assertActiveWallet(ledger,v.wallet.value);if(!["income","expense"].includes(v.type.value))throw Error("Jenis pencatatan tidak valid.");const t={id:crypto.randomUUID(),type:v.type.value,wallet:v.wallet.value,target:null,amount:Number(amountDigits(v.amount.value)),date:v.date.value,category:v.category.value.trim(),note:v.note.value.trim(),...(v.type.value==="expense"?{priority:entryPriority,...(entryProduct?{product:entryProduct}:{})}:{}),...(activeTemplate?{templateId:activeTemplate}:{})};if(activeBillDue){const bill=(ledger.templates||[]).find(x=>x.id===activeTemplate);assertBillPayment(bill,ledger.transactions,activeBillDue);if(t.type!=="expense"||t.date>localDate())throw Error("Catat pembayaran aktual sampai hari ini. Untuk jadwal mendatang gunakan tagihan.");if(!await confirmPersonal("Konfirmasi pembayaran penuh untuk periode "+shortDate(activeBillDue)+"? Nominal transaksi dicatat sesuai isian."))return;t.routineDue=activeBillDue;}await save({...ledger,transactions:[...ledger.transactions,t]},t.date.slice(0,7));formatEntryAmount("");v.note.value="";v.category.value="";entryPriority="unknown";entryProduct=null;clearTemplate();renderCategories("");renderDetailIndicator();toggleTarget();refreshFields()}catch(error){message(error.message)}});
$("privacy").addEventListener("click",()=>{visible=!visible;updatePrivacy();renderHome()});

const sessionChannel=typeof BroadcastChannel==="function"?new BroadcastChannel("f4-session"):null;
if(sessionChannel)sessionChannel.onmessage=e=>{if(e.data?.type==="logout"){lock("Sesi telah berakhir.");location.replace("/")}else if(e.data?.type==="login"&&ledger){void checkSession(true)}};
$("logout").addEventListener("click",async()=>{if(busy)return;try{await request("/api/auth/logout",{method:"POST"});sessionChannel?.postMessage({type:"logout"});lock("Anda telah keluar.");location.replace("/")}catch(e){message(e.message)}});
// Lightweight version check; fetch changed encrypted parts only when needed.
let checking=false,lastCheck=0,checkAgain=false;
function setSyncState(state){
 const label=$("sync-state"),notice=$("sync-notice");
 label.textContent=({idle:"Catatan tersimpan otomatis",ready:"Catatan sudah tersinkron",pending:"Memeriksa perubahan",offline:"Belum tersambung"})[state];
 notice.hidden=state!=="offline";
 if(state==="offline"){notice.textContent="Koneksi terganggu. Catatan yang tampil mungkin belum terbaru. Sistem akan mencoba lagi."}
 else notice.textContent="";
}
function finishBusy(){busy=false;if(checkAgain&&ledger&&!document.hidden){checkAgain=false;queueMicrotask(()=>void checkSession(true))}}
async function checkSession(force=false,manual=false){
 if(!ledger)return;if(busy){if(force)checkAgain=true;return}if(checking){if(force)checkAgain=true;return}if(!force&&Date.now()-lastCheck<120000)return;
 checking=true;const stamp=epoch,expected=owner,g=generation,v=version;
 try{
  const data=await request(endpoint+"?check=1");assertSession(data,expected,stamp);validState(data);
  if(busy||g!==generation||v!==version){checkAgain=true;return}
  if(data.generation!==g){lock("Data pribadi telah direset pada perangkat lain.");button("Buka kembali",()=>location.reload());return}
  if(data.version!==v){
   if(!managedAccess){lock("Data berubah di perangkat lain. Sinkronkan kembali.");button("Muat ulang",()=>location.reload());return}
   busy=true;setSyncState("pending");
   try{
    const fresh=await request(endpoint);assertSession(fresh,expected,stamp);validState(fresh);
    if(fresh.generation!==g){lock("Data pribadi telah direset pada perangkat lain.");button("Buka kembali",()=>location.reload());return}
    if(fresh.keyMode!=="managed")throw Error("Akses akun tidak dapat diverifikasi.");
    // Keep the mounted shell, current navigation and user-entered fields. Never replay a stale write.
    await loadParts(fresh,key,stamp,{verifyManifest:true});
    if(stamp!==epoch)return;render();if(manual)backupStatus("Catatan sudah diperbarui.",true);
   }finally{finishBusy()}
  }else if(manual)backupStatus("Catatan sudah terbaru.",true);
  lastCheck=Date.now();setSyncState("ready");
 }
 catch(e){if(stamp===epoch){if(managedAccess&&e.status!==401&&e.status!==403&&e.message!=="Sesi akun berubah."){setSyncState("offline");if(manual)backupStatus("Belum dapat menyinkronkan. Coba kembali saat koneksi tersedia.");lastCheck=Date.now()}else{lock(e.code==="private_budget_exhausted"?e.message:e.status===401?"Sesi berakhir. Login kembali.":"Sesi tidak dapat diverifikasi. Muat ulang saat koneksi tersedia.");if(e.code==="private_budget_exhausted")link()}}}
 finally{checking=false;if(checkAgain&&!busy&&ledger&&!document.hidden){checkAgain=false;queueMicrotask(()=>void checkSession(true))}}
}
// Switching browser tabs is not navigation. Keep the mounted shell, page, scroll and draft.
const checkOnReturn=()=>{if(!document.hidden&&ledger)renderReminders(true);if(!document.hidden)void checkSession(managedAccess&&Date.now()-lastCheck>=30000)};
window.addEventListener("focus",checkOnReturn);
window.addEventListener("online",()=>{if(ledger&&managedAccess&&!document.hidden)void checkSession(true)});
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){if(ledger&&visible){visible=false;updatePrivacy();renderHome()}}
 else if(ledger)checkOnReturn();
});
setInterval(()=>{if(!document.hidden)checkSession(false)},120000);
window.addEventListener("pagehide",()=>{if(ledger)lock("Verifikasi sesi diperlukan.")});
window.addEventListener("pageshow",e=>{if(e.persisted){if(ledger)void checkSession(true);else location.reload()}});
$("refresh-data").addEventListener("click",()=>{if(!busy){if(managedAccess){backupStatus("Memeriksa catatan terbaru…");setSyncState("pending");void checkSession(true,true)}else location.reload()}});
function backupStatus(s,transient=false){setStatus("backup-status",s,transient)}
function downloadBackup(data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"})),a=document.createElement("a");
 a.href=url;a.download="cadangan-keuangan-"+localDate()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function checkBackupSession(stamp,expected){
 const data=await request(endpoint+"?check=1");assertSession(data,expected,stamp);
 if(data.generation!==generation||data.version!==version){lock("Data berubah di perangkat lain. Sinkronkan kembali sebelum melanjutkan.");button("Muat ulang",()=>location.reload());throw Error("Versi data berubah.")}
 if(document.hidden)throw Error("Buka kembali halaman sebelum melanjutkan.");
}
$("restore-empty").addEventListener("click",()=>{
 if(!ledger||busy||managedAccess||records.size!==0)return;
 const expected=owner,g=generation,v=version,stamp=epoch;
 gate("Pulihkan cadangan (opsional).");restoreGate(expected,g,v,stamp);button("Kembali ke Beranda",()=>show());
});
$("recovery-download").addEventListener("click",async()=>{
 if(!ledger||busy||managedAccess||!key)return;const stamp=epoch,expected=owner,k=key;busy=true;
 try{await checkBackupSession(stamp,expected);const recovery=await exportRecoveryKey(k);if(stamp!==epoch||document.hidden)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:"f4-personal-recovery-v1",owner:expected,recovery})],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="kunci-pemulihan-flamboyan4.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 backupStatus("File pemulihan dibuat. Simpan secara pribadi dan terpisah dari cadangan.");
 }catch(e){if(stamp===epoch)backupStatus(e.message)}finally{finishBusy()}
});
$("backup-export").addEventListener("click",async()=>{
 if(!ledger||busy||!key)return;const stamp=epoch,expected=owner,k=key;busy=true;
 try{
  backupStatus("Memeriksa data terbaru…");
  const fresh=await request(endpoint);assertSession(fresh,expected,stamp);
  await loadParts(fresh,k,stamp,{verifyManifest:true});await checkBackupSession(stamp,expected);
  const backup=makeBackup(expected,[...records.values()]);
  downloadBackup(backup);render();backupStatus("Cadangan terenkripsi dibuat. Simpan file kunci pemulihan secara terpisah.")
 }catch(e){if(stamp===epoch)backupStatus(e.message)}finally{finishBusy()}
});
$("recovery-check").addEventListener("change",async e=>{
 if(!ledger||busy||!key)return;const input=e.currentTarget,file=input.files[0],stamp=epoch,expected=owner;busy=true;recoveryVerified=false;
 try{
  if(!file||file.size>4096)throw Error("File kunci tidak valid.");
  await checkBackupSession(stamp,expected);
  const k=await parseRecovery(JSON.parse(await file.text()),expected);
  const fresh=await request(endpoint);assertSession(fresh,expected,stamp);
  const root=fresh.parts?.find(p=>p.part==="wallets");if(!root)throw Error("Data server belum tersedia.");
  const response=await request(endpoint+"?parts=wallets");assertSession(response,expected,stamp);
  if(response.records?.length!==1||response.records[0].part!=="wallets"||response.records[0].revision!==root.revision)throw Error("Data berubah. Coba lagi.");
  await openPart(k,expected,response.records[0]);await checkBackupSession(stamp,expected);
  recoveryVerified=true;backupStatus("Kunci pemulihan cocok dengan data pada perangkat ini.")
 }catch(e){if(stamp===epoch)backupStatus(e.name==="OperationError"?"Kunci tidak cocok.":e.message)}finally{finishBusy();input.value=""}
});
$("backup-check").addEventListener("change",async e=>{
 if(!ledger||busy||!key)return;const input=e.currentTarget,file=input.files[0],stamp=epoch,expected=owner,k=key;busy=true;
 try{
  if(!file||file.size>BACKUP_LIMIT)throw Error("File cadangan tidak valid atau terlalu besar.");
  await checkBackupSession(stamp,expected);
  const result=await verifyBackup(JSON.parse(await file.text()),expected,k);await checkBackupSession(stamp,expected);
  backupStatus("Cadangan dapat dibaca: "+result.parts+" bagian, "+result.wallets+" dompet dan "+result.transactions+" transaksi. Tidak ada data server yang diubah.")
 }catch(e){if(stamp===epoch)backupStatus(e.name==="OperationError"?"Cadangan rusak atau kunci tidak cocok.":e.message)}finally{finishBusy();input.value=""}
});
$("forget-device").addEventListener("click",async()=>{
 if(!ledger||busy||!key)return;
 if(!recoveryVerified){backupStatus("Periksa file kunci pemulihan terlebih dahulu.");$("advanced-options").open=true;$("recovery-tools").open=true;return}
 if(!await confirmPersonal("Lepas kunci perangkat ini? Untuk membuka keuangan kembali diperlukan file kunci pemulihan. Data server tetap tersimpan."))return;
 const stamp=epoch,expected=owner;busy=true;
 try{
  await checkBackupSession(stamp,expected);
  await cachedParts(keyScope(expected,generation),null);await deviceKey(keyScope(expected,generation),null);
  if(stamp===epoch){lock("Kunci perangkat dilepas. Muat ulang dan gunakan file kunci pemulihan.");button("Muat ulang",()=>location.reload())}
 }catch(e){if(stamp===epoch)backupStatus(e.message)}finally{finishBusy()}
});

async function eraseVault(expected,g,v,stamp,password,confirmation){
 if(linkedAccess)throw Error("Hanya akun pemilik dapat menghapus seluruh catatan.");
 if(stamp!==epoch||!await confirmPersonal("Hapus seluruh data keuangan pribadi dari penyimpanan aktif? Tindakan ini tidak dapat dibatalkan tanpa cadangan."))return false;
 const result=await request(endpoint+"?action=delete",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({expectedOwner:expected,expectedGeneration:g,expectedVersion:v,password,confirmation})});
 assertSession(result,expected,stamp);
 if(!result.deleted||result.generation!==g+1||result.version!==v+1)throw Error("Konfirmasi penghapusan tidak valid.");
 const scope=keyScope(expected,g);await Promise.allSettled([cachedParts(scope,null),deviceKey(scope,null)]);
 if(stamp===epoch){lock("Data pribadi di penyimpanan aktif telah dihapus. Akun lingkungan tetap tersedia.");button("Kembali ke awal",()=>location.reload())}
 return true;
}
$("delete-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledger||busy)return;const f=e.currentTarget,stamp=epoch,expected=owner,g=generation,v=version,password=f.elements.password.value,confirmation=f.elements.confirmation.value;f.elements.password.value="";busy=true;
 try{await eraseVault(expected,g,v,stamp,password,confirmation)}catch(error){if(stamp===epoch)backupStatus(error.message)}finally{finishBusy()}
});
function gateInput(type,label){
 const el=document.createElement("input");el.type=type;el.setAttribute("aria-label",label);if(type==="file")el.accept=".json,application/json";else el.placeholder=label;return el;
}
function deleteGate(expected,g,v,stamp){
 const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="Tidak memiliki kunci? Hapus data pribadi";details.append(summary);
 const p=document.createElement("p");p.textContent="Data aktif akan dihapus tanpa menghapus akun. Cadangan lama dan retensi layanan tidak ikut dihapus.";details.append(p);
 const pass=gateInput("password","Password akun"),confirmation=gateInput("text","Ketik HAPUS DATA"),submit=document.createElement("button");pass.autocomplete="current-password";submit.type="button";submit.textContent="Hapus data pribadi";details.append(pass,confirmation,submit);$("gate-actions").append(details);
 submit.onclick=async()=>{if(busy||stamp!==epoch)return;const password=pass.value;pass.value="";busy=true;try{await eraseVault(expected,g,v,stamp,password,confirmation.value)}catch(e){if(stamp===epoch)$("status").textContent=e.message}finally{finishBusy()}};
}
function restoreGate(expected,g,v,stamp){
 const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="Pulihkan cadangan";details.append(summary);
 const p=document.createElement("p");p.textContent="Pemulihan hanya ke ruang kosong, maksimal 12 bagian (dompet dan bulan). Pilih cadangan dan kunci pemulihan yang cocok.";details.append(p);
 const b=gateInput("file","File cadangan"),k=gateInput("file","File kunci pemulihan"),pass=gateInput("password","Password akun"),submit=document.createElement("button");pass.autocomplete="current-password";submit.type="button";submit.textContent="Pulihkan";details.append(b,k,pass,submit);$("gate-actions").append(details);
 submit.onclick=async()=>{
  if(busy||stamp!==epoch)return;busy=true;const password=pass.value;pass.value="";
  try{
   if(!b.files[0]||b.files[0].size>3300000||!k.files[0]||k.files[0].size>4096||!password)throw Error("Pilih kedua file dan isi password. Batas cadangan pemulihan 3,3 MB.");
   const recovery=await parseRecovery(JSON.parse(await k.files[0].text()),expected),data=await prepareRestore(JSON.parse(await b.files[0].text()),expected,recovery);
   if(stamp!==epoch||!await confirmPersonal("Pulihkan "+data.wallets+" dompet dan "+data.transactions+" transaksi ke ruang kosong?"))return;
   const result=await request(endpoint+"?action=restore",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({expectedOwner:expected,expectedGeneration:g,expectedVersion:v,password,records:data.records})});
   assertSession(result,expected,stamp);if(!result.restored||result.generation!==g||result.version!==v+1)throw Error("Konfirmasi pemulihan tidak valid.");
   await deviceKey(keyScope(expected,g),recovery);if(stamp===epoch)location.reload();
  }catch(e){if(stamp===epoch)$("status").textContent=e.name==="OperationError"?"Kunci tidak cocok atau cadangan rusak.":e.message}finally{finishBusy()}
 };
}

// Version checks are separate from encrypted ledger synchronization. Never reload a draft.
const releaseId=document.querySelector('meta[name="personal-release"]')?.content||"";
let releaseChecking=false,releasePending="",refreshing=false,feedbackTimer=0;
const draftForms=new Set();let submittedDraft=null;
document.addEventListener("submit",e=>{submittedDraft=e.target;queueMicrotask(()=>{submittedDraft=null})},true);
const markDraft=e=>{const f=e.target.closest?.("form");if(f)draftForms.add(f)};
document.addEventListener("input",markDraft,true);
document.addEventListener("change",markDraft,true);
document.addEventListener("reset",e=>draftForms.delete(e.target),true);
function canRefreshRelease(){return !!ledger&&!refreshing&&!busy&&!checking&&!document.hidden&&!draftForms.size&&!document.querySelector("dialog[open],.field-pop:not([hidden])")&&!document.activeElement?.matches("input,textarea,select,[contenteditable=true]")}
function releaseFeedback(message){
 const el=$("refresh-feedback");if(!el)return;clearTimeout(feedbackTimer);el.textContent=message;el.hidden=false;feedbackTimer=setTimeout(()=>{el.hidden=true},3500);
}
function restoreReleaseNavigation(){
 try{const raw=sessionStorage.getItem("f4-personal-release-navigation");sessionStorage.removeItem("f4-personal-release-navigation");const saved=JSON.parse(raw||"null");if(!saved||(!saved.pull&&saved.release!==releaseId)||Date.now()-saved.at>120000)return;if(["home","wallets","transactions","reports","settings"].includes(saved.page)){navigate(saved.page);if(saved.page==="reports"&&["statement","analysis","plan","wealth"].includes(saved.report))setReportView(saved.report);if(saved.page==="transactions"&&saved.transaction==="history")setTransactionView("history")}}catch{}
}
function applyRelease(){
 if(!releasePending||!canRefreshRelease())return false;
 try{const last=JSON.parse(sessionStorage.getItem("f4-personal-release-attempt")||"null");if(last?.release===releasePending&&Date.now()-last.at<90000)return false;sessionStorage.setItem("f4-personal-release-attempt",JSON.stringify({release:releasePending,at:Date.now()}));sessionStorage.setItem("f4-personal-release-navigation",JSON.stringify({release:releasePending,at:Date.now(),page,report:reportView,transaction:transactionView}))}catch{return false}
 location.reload();return true;
}
async function checkRelease(){
 if(!releaseId||releaseChecking||document.hidden)return false;releaseChecking=true;
 try{
  const res=await fetch("/pribadi/index.html?release-check="+Date.now(),{cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout?AbortSignal.timeout(8000):undefined});
  if(!res.ok)return false;const source=await res.text(),match=source.match(/<meta\s+name="personal-release"\s+content="([a-zA-Z0-9-]+)"\s*>/);
  if(match&&match[1]!==releaseId){releasePending=match[1];if(applyRelease())return true}else if(match)releasePending="";
 }catch{/* A failed release check never interrupts the current session. */}finally{releaseChecking=false}
 return false;
}
// Same gesture, threshold and circular indicator as the Flamboyan mobile shell.
const pullIndicator=$("f4-pull-refresh"),pullArc=pullIndicator.querySelector("g"),pullThreshold=72;
let pullGesture=null;
function hidePull(){pullIndicator.hidden=true;pullIndicator.removeAttribute("data-loading");pullArc.removeAttribute("transform")}
function resetPull(){pullGesture=null;if(!refreshing)hidePull()}
function finishPull(){refreshing=false;resetPull()}
function pullUnavailable(){return !mobileShell.matches||!ledger||busy||checking||document.hidden||document.body.hasAttribute("data-personal-loading")||!!document.querySelector("dialog[open],.field-pop:not([hidden])")}
function nestedPullScroller(node,root){
 for(let n=node;n&&n!==root;n=n.parentElement){if(n.scrollHeight>n.clientHeight+2&&/^(auto|scroll)$/.test(getComputedStyle(n).overflowY))return true;if(n.matches(".home-wallet-track"))return true}return false
}
async function reloadFromPull(root){
 if(pullUnavailable()){resetPull();return}
 if(draftForms.size&&!await confirmPersonal("Muat ulang halaman? Isian formulir yang belum disimpan dapat hilang.")){resetPull();return}
 const url=location.href;refreshing=true;pullGesture=null;pullIndicator.hidden=false;pullArc.removeAttribute("transform");pullIndicator.setAttribute("data-loading","");
 await Promise.all([new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),new Promise(resolve=>setTimeout(resolve,260))]);
 if(!refreshing||pullUnavailable()||root!==pageScrollElement()||url!==location.href){finishPull();return}
 try{
  sessionStorage.setItem("f4-personal-release-navigation",JSON.stringify({release:releasePending||releaseId,at:Date.now(),page,report:reportView,transaction:transactionView,pull:true}));
 }catch{}
 try{location.reload()}catch{finishPull();releaseFeedback("Halaman belum dapat dimuat ulang.")}
}
const pullEditing='input,textarea,select,[contenteditable]:not([contenteditable="false"])';
document.addEventListener("touchstart",e=>{
 resetPull();if(e.touches.length!==1||refreshing||pullUnavailable())return;
 const root=pageScrollElement(),node=e.target?.nodeType===1?e.target:e.target?.parentElement;
 if(root===document.scrollingElement||root.scrollTop>1||!/^(auto|scroll)$/.test(getComputedStyle(root).overflowY)||!node||!root.contains(node)||node.closest(pullEditing)||nestedPullScroller(node,root))return;
 const t=e.touches[0];pullGesture={root,id:t.identifier,x:t.clientX,y:t.clientY,vertical:false,distance:0}
},{capture:true,passive:true});
document.addEventListener("touchmove",e=>{
 if(!pullGesture)return;const g=pullGesture;
 if(e.touches.length!==1||refreshing||pullUnavailable()||g.root!==pageScrollElement()||g.root.scrollTop>1){resetPull();return}
 const t=e.touches[0];if(t.identifier!==g.id){resetPull();return}
 const dx=t.clientX-g.x,dy=t.clientY-g.y;
 if(!g.vertical){if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;if(dy<=0||Math.abs(dx)>dy*.75){resetPull();return}g.vertical=true}
 if(dy<=0||!e.cancelable){resetPull();return}
 e.preventDefault();g.distance=dy;pullIndicator.hidden=false;pullArc.setAttribute("transform","rotate("+Math.min(1,dy/pullThreshold)*360+" 16 16)")
},{capture:true,passive:false});
document.addEventListener("touchend",e=>{
 const g=pullGesture;pullGesture=null;
 if(!g?.vertical||g.distance<pullThreshold||e.touches.length||!Array.from(e.changedTouches).some(t=>t.identifier===g.id)||refreshing||pullUnavailable()||g.root!==pageScrollElement()||g.root.scrollTop>1){resetPull();return}
 void reloadFromPull(g.root)
},{capture:true,passive:true});
document.addEventListener("touchcancel",resetPull,{capture:true,passive:true});
mobileShell.addEventListener("change",finishPull);
window.addEventListener("pageshow",e=>{if(e.persisted)finishPull()});
// A new document always uses its normal shimmer shell; the pull spinner belongs only to the outgoing document.
try{sessionStorage.removeItem("f4-pull-reload")}catch{}
window.addEventListener("focus",()=>void checkRelease());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)void checkRelease()});
setInterval(()=>{if(!document.hidden)void checkRelease()},45000);
setInterval(()=>{if(releasePending)applyRelease()},5000);
const validationPending=new WeakSet();
document.addEventListener("invalid",e=>{
 const field=e.target,form=field.form;if(!form||!form.closest("#app,#gate,dialog.personal-dialog"))return;
 e.preventDefault();if(validationPending.has(form))return;validationPending.add(form);
 const label=field.getAttribute("aria-label")||field.placeholder||field.name||"Kolom ini";
 let error=form.querySelector(".personal-validation");if(!error){error=document.createElement("p");error.className="personal-validation";error.setAttribute("role","alert");form.append(error)}
 const reason=field.validity.valueMissing?label+" wajib diisi.":field.validity.customError?field.validationMessage:field.validity.rangeUnderflow?"Nilai "+label+" terlalu kecil.":field.validity.rangeOverflow?"Nilai "+label+" terlalu besar.":"Periksa kembali "+label+".";
 error.textContent=reason;field.setAttribute("aria-invalid","true");queueMicrotask(()=>{validationPending.delete(form);const trigger=field.closest(".field-wrap")?.querySelector(".field-trigger:not([hidden])");(trigger||field).focus({preventScroll:false})});
},true);
for(const type of ["input","change","reset","submit"])document.addEventListener(type,e=>{
 const f=e.target.closest?.("form");if(!f)return;f.querySelector(".personal-validation")?.remove();if(e.target!==f&&e.target.matches?.("input,select,textarea"))e.target.removeAttribute("aria-invalid");else for(const el of f.querySelectorAll("input[aria-invalid],select[aria-invalid]"))el.removeAttribute("aria-invalid");
},true);
installFields();initialize();

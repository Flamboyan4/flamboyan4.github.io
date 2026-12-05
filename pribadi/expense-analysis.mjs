// Private, local-only expense comparison; no network or automatic spending decisions.
const norm=s=>String(s||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");
const dayMs=86400000;
const date=s=>new Date(s+"T00:00:00Z");
const iso=d=>d.toISOString().slice(0,10);
const offset=(d,n)=>new Date(+d+n*dayMs);
export const priorityLabel=p=>({need:"Kebutuhan",discretionary:"Bisa dikurangi",unknown:"Belum ditandai"}[p||"unknown"]);
export function comparisonWindows(today,period){
 const d=date(today);
 if(!Number.isFinite(+d)||iso(d)!==today)throw Error("Tanggal analisis tidak valid.");
 if(period==="week"){
  const elapsed=(d.getUTCDay()+6)%7,start=offset(d,-elapsed),previous=offset(start,-7);
  return {currentStart:iso(start),currentEnd:today,previousStart:iso(previous),previousEnd:iso(offset(previous,elapsed)),days:elapsed+1};
 }
 if(period!=="month")throw Error("Periode analisis tidak valid.");
 const y=d.getUTCFullYear(),m=d.getUTCMonth(),prev=new Date(Date.UTC(y,m-1,1)),days=Math.min(d.getUTCDate(),new Date(Date.UTC(y,m,0)).getUTCDate());
 return {currentStart:iso(new Date(Date.UTC(y,m,1))),currentEnd:iso(new Date(Date.UTC(y,m,days))),previousStart:iso(prev),previousEnd:iso(offset(prev,days-1)),days};
}
function safeAdd(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error("Total pengeluaran melebihi batas.");return n}
const within=(d,a,b)=>d>=a&&d<=b;
const change=(current,previous)=>({delta:current-previous,percent:previous?100*(current-previous)/previous:null});
function bucket(label){return {label,current:0,previous:0,currentCount:0,previousCount:0,discretionaryCurrent:0,discretionaryPrevious:0,items:new Map(),transactions:[]}}
function add(b,t,side){
 b[side]=safeAdd(b[side],t.amount);b[side+"Count"]++;
 if(t.priority==="discretionary"){const k=side==="current"?"discretionaryCurrent":"discretionaryPrevious";b[k]=safeAdd(b[k],t.amount)}
 if(side==="current")b.transactions.push(t);
}
function finish(b){return {...b,...change(b.current,b.previous),items:[...b.items.values()].map(finish).sort((a,b)=>b.delta-a.delta||b.current-a.current),transactions:b.transactions.sort((a,b)=>b.amount-a.amount||b.date.localeCompare(a.date))}}
export function analyzeExpenses(transactions,today,period="week"){
 const windows=comparisonWindows(today,period),categories=new Map(),totals=bucket("Total");
 let first=null,previousRecords=0,currentRecords=0,unclassified=0,needs=0;
 for(const t of transactions){
  if(t.date>today)continue;
  if(first===null||t.date<first)first=t.date;
  const side=within(t.date,windows.currentStart,windows.currentEnd)?"current":within(t.date,windows.previousStart,windows.previousEnd)?"previous":null;
  if(!side)continue;
  if(side==="previous")previousRecords++;else currentRecords++;
  if(t.type!=="expense"||!Number.isSafeInteger(t.amount)||t.amount<=0)continue;
  const key=norm(t.category),label=t.category.trim();
  if(!categories.has(key))categories.set(key,bucket(label));
  const c=categories.get(key);add(totals,t,side);add(c,t,side);
  const note=norm(t.note)||"",itemLabel=note?t.note.trim():"Tanpa rincian";
  if(!c.items.has(note))c.items.set(note,bucket(itemLabel));add(c.items.get(note),t,side);
  if(side==="current"){if(t.priority==="need")needs=safeAdd(needs,t.amount);else if(t.priority!=="discretionary")unclassified=safeAdd(unclassified,t.amount)}
 }
 const rows=[...categories.values()].map(finish).sort((a,b)=>b.delta-a.delta||b.current-a.current);
 // Earliest record is a conservative coverage proxy, not proof of complete bookkeeping.
 const comparable=first!==null&&first<=windows.previousStart;
 return {windows,...change(totals.current,totals.previous),current:totals.current,previous:totals.previous,currentRecords,previousRecords,comparable,rows,drivers:comparable?rows.filter(x=>x.delta>0):[],discretionaryCurrent:totals.discretionaryCurrent,discretionaryPrevious:totals.discretionaryPrevious,needs,unclassified};
}
export function expenseTips(a){
 const tips=[];
 if(!a.comparable){tips.push({kind:"coverage"});return tips}
 if(a.currentRecords===0||a.previousRecords===0)tips.push({kind:"empty-period"});
 if(a.delta>0&&a.drivers.length){
  const top=a.drivers[0];tips.push({kind:"driver",label:top.label,delta:top.delta});
  if(top.currentCount>top.previousCount&&top.previousCount>0)tips.push({kind:"frequency",label:top.label,current:top.currentCount,previous:top.previousCount});
 }
 if(a.discretionaryCurrent>0)tips.push({kind:"discretionary",amount:a.discretionaryCurrent,delta:a.discretionaryCurrent-a.discretionaryPrevious});
 if(a.unclassified>0)tips.push({kind:"classify"});
 if(a.delta<0)tips.push({kind:"decrease",amount:-a.delta});
 return tips;
}

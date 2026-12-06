// Private, local-only expense comparison; no network or automatic spending decisions.
const norm=s=>String(s||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");
const dayMs=86400000;
const date=s=>new Date(s+"T00:00:00Z");
const iso=d=>d.toISOString().slice(0,10);
const offset=(d,n)=>new Date(+d+n*dayMs);
export const priorities=["unknown","required","need","discretionary","optional"];
export const priorityLabel=p=>({required:"Wajib",need:"Penting",discretionary:"Fleksibel",optional:"Opsional",unknown:"Belum ditandai"}[p||"unknown"]||"Belum ditandai");
export function comparisonWindows(today,period){
 const d=date(today);
 if(!Number.isFinite(+d)||iso(d)!==today)throw Error("Tanggal analisis tidak valid.");
 if(period==="week"){
  const start=offset(d,-6),previous=offset(start,-7);
  return {currentStart:iso(start),currentEnd:today,previousStart:iso(previous),previousEnd:iso(offset(start,-1)),days:7};
 }
 if(period!=="month")throw Error("Periode analisis tidak valid.");
 const y=d.getUTCFullYear(),m=d.getUTCMonth(),prev=new Date(Date.UTC(y,m-1,1)),days=Math.min(d.getUTCDate(),new Date(Date.UTC(y,m,0)).getUTCDate());
 return {currentStart:iso(new Date(Date.UTC(y,m,1))),currentEnd:today,previousStart:iso(prev),previousEnd:iso(offset(prev,days-1)),days:d.getUTCDate()};
}
function safeAdd(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error("Total pengeluaran melebihi batas.");return n}
const within=(d,a,b)=>d>=a&&d<=b;
const change=(current,previous)=>({delta:current-previous,percent:previous?100*(current-previous)/previous:null});
function bucket(label){return {label,current:0,previous:0,currentCount:0,previousCount:0,discretionaryCurrent:0,discretionaryPrevious:0,optionalCurrent:0,optionalPrevious:0,impulseCurrent:0,impulsePrevious:0,plannedCurrent:0,unplannedCurrent:0,unknownPlanCurrent:0,products:new Map(),items:new Map(),transactions:[]}}
function add(b,t,side){
 b[side]=safeAdd(b[side],t.amount);b[side+"Count"]++;
 if(t.priority==="discretionary"){const k=side==="current"?"discretionaryCurrent":"discretionaryPrevious";b[k]=safeAdd(b[k],t.amount)}
 if(t.priority==="optional"){const k=side==="current"?"optionalCurrent":"optionalPrevious";b[k]=safeAdd(b[k],t.amount)}
 if(t.purchasePlan==="impulse"){const k=side==="current"?"impulseCurrent":"impulsePrevious";b[k]=safeAdd(b[k],t.amount)}
 if(side==="current"){b.transactions.push(t);if(t.purchasePlan!=="impulse"){const k=t.purchasePlan==="planned"?"plannedCurrent":t.purchasePlan==="unplanned"?"unplannedCurrent":"unknownPlanCurrent";b[k]=safeAdd(b[k],t.amount)}}
 if(t.product&&typeof t.product.name==="string"&&typeof t.product.unit==="string"&&Number.isFinite(t.product.quantity)&&t.product.quantity>0){
  const p=t.product,key=JSON.stringify([norm(t.category),norm(p.name),p.unit]);
  if(!b.products.has(key))b.products.set(key,{label:p.name,unit:p.unit,current:0,previous:0,currentQty:0,previousQty:0});
  const item=b.products.get(key);item[side]=safeAdd(item[side],t.amount);item[side+"Qty"]+=p.quantity;
 }
}
export function priceVolume(p){
 if(!(p.currentQty>0&&p.previousQty>0))return null;
 const previousPrice=p.previous/p.previousQty,currentPrice=p.current/p.currentQty;
 const priceEffect=Math.round((currentPrice-previousPrice)*p.currentQty);
 const volumeEffect=p.current-p.previous-priceEffect;
 return {...p,previousPrice,currentPrice,priceEffect,volumeEffect,delta:p.current-p.previous};
}
function finish(b){return {...b,...change(b.current,b.previous),currentAverage:b.currentCount?b.current/b.currentCount:null,previousAverage:b.previousCount?b.previous/b.previousCount:null,products:[...b.products.values()].map(priceVolume).filter(Boolean).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)),items:[...b.items.values()].map(finish).sort((a,b)=>b.delta-a.delta||b.current-a.current),transactions:b.transactions.sort((a,b)=>b.amount-a.amount||b.date.localeCompare(a.date))}}
export function analyzeExpenses(transactions,today,period="month"){
 const windows=comparisonWindows(today,period),categories=new Map(),totals=bucket("Total");
 let first=null,previousRecords=0,currentRecords=0,unclassified=0,needs=0,required=0;
 for(const t of transactions){
  if(t.date>today)continue;
  if(first===null||t.date<first)first=t.date;
  const side=within(t.date,windows.currentStart,windows.currentEnd)?"current":within(t.date,windows.previousStart,windows.previousEnd)?"previous":null;
  if(!side)continue;
  if(side==="previous")previousRecords++;else currentRecords++;
  if(t.type!=="expense"||t.wealthId||!Number.isSafeInteger(t.amount)||t.amount<=0)continue;
  const key=norm(t.category),label=t.category.trim();
  if(!categories.has(key))categories.set(key,bucket(label));
  const c=categories.get(key);add(totals,t,side);add(c,t,side);
  const note=norm(t.note)||"",itemLabel=note?t.note.trim():"Tanpa rincian";
  if(!c.items.has(note))c.items.set(note,bucket(itemLabel));add(c.items.get(note),t,side);
  if(side==="current"){if(t.priority==="required")required=safeAdd(required,t.amount);else if(t.priority==="need")needs=safeAdd(needs,t.amount);else if(!["discretionary","optional"].includes(t.priority))unclassified=safeAdd(unclassified,t.amount)}
 }
 const rows=[...categories.values()].map(finish).sort((a,b)=>b.delta-a.delta||b.current-a.current);
 // Earliest record is a conservative coverage proxy, not proof of complete bookkeeping.
 const equalDuration=(date(windows.previousEnd)-date(windows.previousStart))/dayMs+1===windows.days;
 const comparable=equalDuration&&first!==null&&first<=windows.previousStart;
 return {windows,...change(totals.current,totals.previous),current:totals.current,previous:totals.previous,currentRecords,previousRecords,comparable,equalDuration,rows,drivers:comparable?rows.filter(x=>x.delta>0):[],discretionaryCurrent:totals.discretionaryCurrent,discretionaryPrevious:totals.discretionaryPrevious,optionalCurrent:totals.optionalCurrent,optionalPrevious:totals.optionalPrevious,impulseCurrent:totals.impulseCurrent,impulsePrevious:totals.impulsePrevious,plannedCurrent:totals.plannedCurrent,unplannedCurrent:totals.unplannedCurrent,unknownPlanCurrent:totals.unknownPlanCurrent,products:[...totals.products.values()].map(priceVolume).filter(Boolean),required,needs,unclassified};
}
export function expenseTips(a){
 const tips=[];
 if(!a.comparable){tips.push({kind:"coverage"});return tips}
 if(a.currentRecords===0||a.previousRecords===0)tips.push({kind:"empty-period"});
 if(a.delta>0&&a.drivers.length){
  const top=a.drivers[0];tips.push({kind:"driver",label:top.label,delta:top.delta});
  if(top.currentCount>top.previousCount&&top.previousCount>0)tips.push({kind:"frequency",label:top.label,current:top.currentCount,previous:top.previousCount});
 }
 const price=a.products.filter(p=>p.priceEffect>0).sort((a,b)=>b.priceEffect-a.priceEffect)[0];
 if(price)tips.push({kind:"price",label:price.label,amount:price.priceEffect});
 const volume=a.products.filter(p=>p.volumeEffect>0).sort((a,b)=>b.volumeEffect-a.volumeEffect)[0];
 if(volume)tips.push({kind:"volume",label:volume.label,amount:volume.volumeEffect});
 if(a.impulseCurrent>0)tips.push({kind:"impulse",amount:a.impulseCurrent,delta:a.impulseCurrent-a.impulsePrevious});
 if(a.optionalCurrent>0)tips.push({kind:"optional",amount:a.optionalCurrent,delta:a.optionalCurrent-a.optionalPrevious});
 if(a.discretionaryCurrent>0)tips.push({kind:"discretionary",amount:a.discretionaryCurrent,delta:a.discretionaryCurrent-a.discretionaryPrevious});
 if(a.unclassified>0)tips.push({kind:"classify"});
 if(a.delta<0)tips.push({kind:"decrease",amount:-a.delta});
 return tips;
}

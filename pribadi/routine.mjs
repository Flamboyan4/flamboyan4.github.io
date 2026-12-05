// Pure client-side recurrence analysis. No network, no automatic payments.
const norm=s=>String(s||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");
export const signature=t=>JSON.stringify([norm(t.category),norm(t.note)]);
const monthIndex=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
const day=d=>Number(d.slice(8,10));
const median=ns=>{const a=[...ns].sort((a,b)=>a-b);return Math.round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2)};
export function addMonths(date,count){
 const i=monthIndex(date)+count,y=Math.floor(i/12),m=i%12+1;
 const last=new Date(Date.UTC(y,m,0)).getUTCDate();
 return String(y).padStart(4,"0")+"-"+String(m).padStart(2,"0")+"-"+String(Math.min(day(date),last)).padStart(2,"0");
}
export const frequencyLabel=n=>n===1?"Setiap bulan":n===12?"Setiap tahun":"Setiap "+n+" bulan";
export function detectRecurring(transactions,today,templates=[]){
 const groups=new Map(),existing=new Set(templates.filter(t=>t.kind!=="favorite").map(signature));
 for(const tx of transactions){
  if(tx.type!=="expense"||tx.wealthId||tx.date>today||!Number.isSafeInteger(tx.amount)||tx.amount<=0)continue;
  const sig=signature(tx);if(existing.has(sig))continue;
  if(!groups.has(sig))groups.set(sig,[]);groups.get(sig).push(tx);
 }
 const results=[];
 for(const [sig,group] of groups){
  group.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  const last=group.slice(-3);if(last.length<3)continue;
  const months=last.map(t=>monthIndex(t.date)),interval=months[1]-months[0];
  if(interval<1||interval>12||months[2]-months[1]!==interval)continue;
  // Reject recent groups with extra purchases in any of the three observed months.
  const observed=new Set(months);if(group.filter(t=>observed.has(monthIndex(t.date))).length!==3)continue;
  const days=last.map(t=>day(t.date));if(Math.max(...days)-Math.min(...days)>10)continue;
  const latest=last[2],estimate=addMonths(latest.date,interval);
  if(monthIndex(today)-monthIndex(estimate)>Math.max(1,interval))continue;
  results.push({signature:sig,category:latest.category,note:latest.note,wallet:latest.wallet,type:"expense",target:null,amount:median(last.map(t=>t.amount)),interval,anchor:latest.date,next:estimate,samples:3});
 }
 return results.sort((a,b)=>a.next.localeCompare(b.next)||a.category.localeCompare(b.category,"id"));
}
export function routineForecast(template,transactions,today){
 if(template.kind==="favorite")return null;
 const linked=transactions.filter(t=>t.templateId===template.id&&t.type==="expense"&&t.date<=today&&t.date>=template.anchor).sort((a,b)=>b.date.localeCompare(a.date));
 const last=linked[0]?.date||template.anchor;
 // Anchor represents last observed or manually selected payment/purchase, not a verified debt.
 const next=addMonths(last,template.interval);
 return {last,next,late:next<today,due:next===today};
}

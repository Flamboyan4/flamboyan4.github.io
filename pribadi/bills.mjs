// A fixed bill schedule is independent from the actual payment day. No inferred payment.
import {addMonths} from "./routine.mjs";
const index=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
export function isBillOccurrence(t,d){
 if(t?.kind!=="bill"||!t.firstDue||typeof d!=="string"||d<t.firstDue)return false;
 const n=index(d)-index(t.firstDue);
 return n>=0&&n%t.interval===0&&addMonths(t.firstDue,n)===d;
}
export function billOccurrences(t,transactions,today,through){
 if(t.kind!=="bill"||!t.firstDue)return [];
 const payments=new Map();
 for(const x of transactions)if(x.templateId===t.id&&x.type==="expense"&&isBillOccurrence(t,x.routineDue)){
  if(!payments.has(x.routineDue))payments.set(x.routineDue,[]);payments.get(x.routineDue).push(x);
 }
 const max=index(through)-index(t.firstDue),result=[];
 // Explicit first due date only; never backfill before it.
 for(let offset=0;offset<=max&&offset<=1200;offset+=t.interval){
  const due=addMonths(t.firstDue,offset);if(due>through)break;
  const linked=payments.get(due)||[],actual=linked.filter(x=>x.date<=today),future=linked.filter(x=>x.date>today);
  result.push({templateId:t.id,due,amount:t.amount,category:t.category,label:t.note?t.category+" · "+t.note:t.category,status:actual.length?"paid":future.length?"scheduled":due<today?"overdue":"open",payments:linked,paymentDate:actual[0]?.date||future[0]?.date||null,duplicate:linked.length>1});
 }
 return result;
}
export function nextBillOccurrence(t,transactions,today){
 const horizon=addMonths(today,12);
 return billOccurrences(t,transactions,today,horizon).find(x=>x.status==="open"||x.status==="overdue")||null;
}
export function assertBillPayment(t,transactions,due){
 if(!isBillOccurrence(t,due))throw Error("Periode tagihan tidak valid.");
 if(transactions.some(x=>x.templateId===t.id&&x.routineDue===due&&x.type==="expense"))throw Error("Periode ini sudah memiliki catatan pembayaran. Periksa riwayat.");
}
export function calendarModel(today,timeline,bills){
 const month=today.slice(0,7),days=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate();
 const groups=new Map(),add=(date,kind)=>{if(!date.startsWith(month+"-"))return;if(!groups.has(date))groups.set(date,new Set());groups.get(date).add(kind)};
 for(const e of timeline)add(e.date,e.in>0?"income":e.kind==="goal-transfer"?"goal":"out");
 for(const b of bills)add(b.due,b.status==="paid"?"paid":b.status==="scheduled"?"scheduled":"out");
 return Array.from({length:days},(_,i)=>{const date=month+"-"+String(i+1).padStart(2,"0");return {date,day:i+1,kinds:[...(groups.get(date)||[])]}});
}

// Upcoming obligations through the end of next month, without counting paid or scheduled bills.
export function upcomingBills(templates,transactions,today){
 const start=addMonths(today.slice(0,7)+"-01",1),endDate=new Date(addMonths(start,1)+"T00:00:00Z");endDate.setUTCDate(0);const end=endDate.toISOString().slice(0,10);
 return templates.filter(t=>t.kind==="bill"&&t.type==="expense"&&t.firstDue).flatMap(t=>billOccurrences(t,transactions,today,end).filter(x=>x.status==="open"||x.status==="overdue")).sort((a,b)=>a.due.localeCompare(b.due));
}

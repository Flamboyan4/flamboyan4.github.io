// Local estimate, not automatic posting or proof of payment.
import {settlementEntries} from "./wealth.mjs?v=20261206-priority-v55";
import {validateLedger} from "./vault.mjs?v=20261206-priority-v55";
import {routineForecast} from "./routine.mjs";
import {billOccurrences} from "./bills.mjs";
import {budgetOverview,goalOverview,categoryKey} from "./planning.mjs?v=20261206-priority-v55";
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nominal proyeksi melebihi batas.");return n};
const total=xs=>xs.reduce(add,0);
const monthEnd=s=>new Date(Date.UTC(Number(s.slice(0,4)),Number(s.slice(5,7)),0)).toISOString().slice(0,10);
export function forecastMonth(ledger,today){
 validateLedger(ledger);
 const end=monthEnd(today),month=today.slice(0,7),balances=new Map(ledger.wallets.map(w=>[w.id,w.opening])),events=[],billRows=[],futureLinked=new Map(),pastLinked=new Map(),expenseCategories=new Map();
 const goals=goalOverview(ledger,today),goalIds=new Set(goals.map(g=>g.wallet));
 let scheduledGoalIn=0;
 const goalIncoming=new Map();
 const push=(e)=>{events.push(e);if(e.out>0&&e.category){const k=categoryKey(e.category);expenseCategories.set(k,add(expenseCategories.get(k)||0,e.out))}};
 for(const t of ledger.transactions){
  if(t.date<=today){
   if(t.type==="expense"&&t.templateId){if(!pastLinked.has(t.templateId))pastLinked.set(t.templateId,[]);pastLinked.get(t.templateId).push(t)}
   balances.set(t.wallet,add(balances.get(t.wallet),t.type==="income"?t.amount:-t.amount));
   if(t.type==="transfer")balances.set(t.target,add(balances.get(t.target),t.amount));
   continue;
  }
  if(t.date>end)continue;
  if(t.type==="transfer"){
   if(goalIds.has(t.target)&&!goalIds.has(t.wallet)){scheduledGoalIn=add(scheduledGoalIn,t.amount);goalIncoming.set(t.target,add(goalIncoming.get(t.target)||0,t.amount));push({id:t.id,date:t.date,label:t.note||"Transfer ke tabungan",kind:"goal-transfer",out:0,in:0,nominal:t.amount})}
   continue;
  }
  if(t.type==="expense"&&t.templateId){if(!futureLinked.has(t.templateId))futureLinked.set(t.templateId,[]);futureLinked.get(t.templateId).push(t)}
  push({id:t.id,date:t.date,label:t.note||t.category,category:t.type==="expense"?t.category:null,kind:t.type==="income"?"recorded-income":"recorded-expense",out:t.type==="expense"?t.amount:0,in:t.type==="income"?t.amount:0});
 }
 for(const t of ledger.templates||[]){
  if(t.kind==="favorite")continue;
  if(t.kind==="bill"&&t.firstDue){
   const all=[...(pastLinked.get(t.id)||[]),...(futureLinked.get(t.id)||[])];
   // Future linked payments after month end must not erase the reserve for this month.
   const fixed=billOccurrences(t,all,today,end);
   billRows.push(...fixed);
   for(const b of fixed)if(b.status==="open"||b.status==="overdue")push({id:"bill:"+t.id+":"+b.due,date:b.due,label:b.label,category:b.category,kind:"bill",templateId:t.id,routineDue:b.due,out:b.amount,in:0});
   continue;
  }
  const p=routineForecast(t,pastLinked.get(t.id)||[],today);if(!p||p.next>end)continue;
  // Reserve just the next unconfirmed occurrence; a future linked transaction covers it.
  // Don't infer multiple overdue bills from a rolling purchase interval.
  const linked=futureLinked.get(t.id)||[];
  if(linked.some(x=>x.date.slice(0,7)===p.next.slice(0,7)||p.next<today))continue;
  push({id:"routine:"+t.id,date:p.next,label:t.note?t.category+" · "+t.note:t.category,category:t.category,kind:t.kind==="bill"?"bill":"consumable",templateId:t.id,out:t.amount,in:0});
 }
 for(const e of settlementEntries(ledger,today)){
  if(e.kind==="debt"&&e.value>0&&e.due&&e.due<=end)push({id:"debt:"+e.id,date:e.due,label:e.name,category:null,kind:"debt",wealthId:e.id,out:e.value,in:0});
  if(e.kind==="receivable"&&e.value>0&&e.due&&e.due>=today&&e.due<=end)push({id:"receivable:"+e.id,date:e.due,label:e.name,category:null,kind:"receivable",wealthId:e.id,out:0,in:e.value});
 }
 const cash=total([...balances.values()]),reservedGoals=total(goals.map(g=>g.saved));
 const budget=budgetOverview(ledger,month,today);
 // Reserve only the portion of remaining category budget not already represented in expected expenses.
 const budgetReserve=total(budget.rows.map(b=>Math.max(0,b.remaining-(expenseCategories.get(categoryKey(b.category))||0))));
 const goalExtra=total(goals.map(g=>Math.max(0,(g.monthlyNeeded||0)-(goalIncoming.get(g.wallet)||0))));
 const expectedOut=total(events.map(e=>e.out)),expectedIn=total(events.map(e=>e.in));
 const reserve=total([reservedGoals,scheduledGoalIn,goalExtra,budgetReserve,expectedOut]);
 const free=add(cash,-reserve);
 const projected=add(add(cash,expectedIn),-expectedOut);
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 let running=cash;
 const timeline=events.map(e=>{running=add(add(running,e.in),-e.out);return {...e,projectedBalance:running,late:e.date<today}});
 return {today,end,cash,reservedGoals,scheduledGoalIn,goalExtra,budgetReserve,expectedOut,expectedIn,free,projected,timeline,bills:billRows,hasUndatedDebt:settlementEntries(ledger,today).some(e=>e.kind==="debt"&&e.value>0&&!e.due)};
}

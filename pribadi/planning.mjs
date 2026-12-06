// Local-only planning. Budgets and savings goals do not create cash movements.
import {validateLedger} from "./vault.mjs?v=20261206-priority-v55";
export const categoryKey=s=>String(s||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");
const sum=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nominal rencana melebihi batas.");return n};
export function budgetOverview(ledger,month,today){
 validateLedger(ledger);
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw Error("Bulan anggaran tidak valid.");
 const totals=new Map();let spent=0;
 for(const t of ledger.transactions)if(t.type==="expense"&&!t.wealthId&&t.date.startsWith(month+"-")&&t.date<=today){
  const k=categoryKey(t.category);totals.set(k,sum(totals.get(k)||0,t.amount));spent=sum(spent,t.amount);
 }
 const rows=(ledger.budgets||[]).filter(b=>b.month===month).map(b=>{
  const used=totals.get(categoryKey(b.category))||0;
  return {...b,used,remaining:b.limit-used,ratio:used/b.limit,status:used>b.limit?"over":used===b.limit?"full":used/b.limit>=.8?"near":"normal"};
 }).sort((a,b)=>b.ratio-a.ratio||a.category.localeCompare(b.category,"id"));
 const covered=new Set(rows.map(b=>categoryKey(b.category)));
 const allocated=rows.reduce((a,b)=>sum(a,b.limit),0),budgetedSpent=rows.reduce((a,b)=>sum(a,b.used),0);
 return {month,spent,allocated,budgetedSpent,unbudgetedSpent:[...totals].filter(([k])=>!covered.has(k)).reduce((a,[,v])=>sum(a,v),0),rows};
}
export function goalOverview(ledger,today){
 validateLedger(ledger);
 const balances=new Map(ledger.wallets.map(w=>[w.id,w.opening])),names=new Map(ledger.wallets.map(w=>[w.id,w.name]));
 for(const t of ledger.transactions)if(t.date<=today){
  balances.set(t.wallet,sum(balances.get(t.wallet),t.type==="income"?t.amount:-t.amount));
  if(t.type==="transfer")balances.set(t.target,sum(balances.get(t.target),t.amount));
 }
 return (ledger.goals||[]).map(g=>{
  const balance=balances.get(g.wallet),saved=Math.max(0,balance),remaining=Math.max(0,g.target-saved);
  const months=g.deadline&&g.deadline>=today?Math.max(1,(Number(g.deadline.slice(0,4))-Number(today.slice(0,4)))*12+Number(g.deadline.slice(5,7))-Number(today.slice(5,7))+1):null;
  return {...g,walletName:names.get(g.wallet),balance,saved,remaining,ratio:Math.min(1,saved/g.target),monthlyNeeded:months===null?null:Math.ceil(remaining/months),status:remaining===0?"done":g.deadline&&g.deadline<today?"late":"active"};
 });
}

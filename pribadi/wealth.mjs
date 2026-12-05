import {validateLedger} from "./vault.mjs";
const sum=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nilai kekayaan melebihi batas.");return n};
export function wealthOverview(ledger,today){
 validateLedger(ledger);
 const balances=new Map(ledger.wallets.map(w=>[w.id,w.opening]));
 for(const t of ledger.transactions)if(t.date<=today){
  balances.set(t.wallet,sum(balances.get(t.wallet),t.type==="income"?t.amount:-t.amount));
  if(t.type==="transfer")balances.set(t.target,sum(balances.get(t.target),t.amount));
 }
 let cash=0,overdraft=0,asset=0,debt=0,receivable=0;
 for(const n of balances.values())if(n>=0)cash=sum(cash,n);else overdraft=sum(overdraft,-n);
 const entries=(ledger.wealth||[]).map(e=>({...e,status:e.kind==="asset"?"recorded":e.value===0?"settled":e.due&&e.due<today?"overdue":"open"}));
 for(const e of entries)if(e.kind==="asset")asset=sum(asset,e.value);else if(e.kind==="debt")debt=sum(debt,e.value);else receivable=sum(receivable,e.value);
 const assets=sum(sum(cash,asset),receivable),liabilities=sum(debt,overdraft);
 return {cash,overdraft,asset,debt,receivable,assets,liabilities,net:sum(assets,-liabilities),entries};
}

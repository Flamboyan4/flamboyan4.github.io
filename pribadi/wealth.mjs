import {validateLedger} from "./vault.mjs?v=20261206-priority-v55";
const sum=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nilai kekayaan melebihi batas.");return n};
export function settlementEntries(ledger,today){
 const paid=new Map();
 for(const t of ledger.transactions)if(t.wealthId&&t.date<=today)paid.set(t.wealthId,sum(paid.get(t.wealthId)||0,t.amount));
 return (ledger.wealth||[]).map(e=>{
  const settled=paid.get(e.id)||0,remaining=e.kind==="asset"?e.value:Math.max(0,e.value-settled);
  return {...e,initialValue:e.value,value:remaining,settled,excess:Math.max(0,settled-e.value),status:e.kind==="asset"?"recorded":remaining===0?"settled":e.due&&e.due<today?"overdue":"open"};
 });
}
export function makeSettlement(ledger,{id,wealthId,wallet,date,amount,note=""},today){
 validateLedger(ledger);
 const e=settlementEntries(ledger,today).find(x=>x.id===wealthId);
 if(!e||e.kind==="asset"||!Number.isSafeInteger(amount)||amount<=0||amount>e.value)throw Error("Nominal melebihi sisa utang/piutang atau tidak valid.");
 if(date<e.asOf||date>today)throw Error("Tanggal pelunasan harus sejak tanggal saldo awal sampai hari ini.");
 const tx={id,wealthId,date,wallet,amount,type:e.kind==="debt"?"expense":"income",target:null,category:e.kind==="debt"?"Pelunasan utang":"Penerimaan piutang",note:note||e.name};
 validateLedger({...ledger,transactions:[...ledger.transactions,tx]});return tx;
}
export function wealthOverview(ledger,today){
 validateLedger(ledger);
 const balances=new Map(ledger.wallets.map(w=>[w.id,w.opening]));
 for(const t of ledger.transactions)if(t.date<=today){
  balances.set(t.wallet,sum(balances.get(t.wallet),t.type==="income"?t.amount:-t.amount));
  if(t.type==="transfer")balances.set(t.target,sum(balances.get(t.target),t.amount));
 }
 let cash=0,overdraft=0,asset=0,debt=0,receivable=0;
 for(const n of balances.values())if(n>=0)cash=sum(cash,n);else overdraft=sum(overdraft,-n);
 const entries=settlementEntries(ledger,today);
 for(const e of entries)if(e.kind==="asset")asset=sum(asset,e.value);else if(e.kind==="debt")debt=sum(debt,e.value);else receivable=sum(receivable,e.value);
 const assets=sum(sum(cash,asset),receivable),liabilities=sum(debt,overdraft);
 return {cash,overdraft,asset,debt,receivable,assets,liabilities,net:sum(assets,-liabilities),entries};
}

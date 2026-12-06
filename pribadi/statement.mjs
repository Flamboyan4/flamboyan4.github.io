import {validateLedger} from "./vault.mjs?v=20261206-settings-manager-v60";
const date=s=>typeof s==="string"&&/^20\d{2}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nominal laporan melebihi batas.");return n};
export function buildStatement(ledger,{from,to,wallet="all"}){
 validateLedger(ledger);
 if(!date(from)||!date(to)||from>to)throw Error("Periode laporan tidak valid.");
 const names=new Map(ledger.wallets.map(w=>[w.id,w.name]));
 if(wallet!=="all"&&!names.has(wallet))throw Error("Dompet tidak ditemukan.");
 const all=wallet==="all",chosen=all?ledger.wallets:ledger.wallets.filter(w=>w.id===wallet);
 let opening=chosen.reduce((a,w)=>add(a,w.opening),0),running=0,income=0,expense=0,transferIn=0,transferOut=0;
 const rows=[],categories=new Map(),monthly=new Map();
 // With date-only records, display credits before neutral transfers and debits on the same day.
 // For a single wallet, transfers are ranked by their direction relative to that wallet.
 const rank=t=>t.type==="income"?0:t.type==="expense"?2:all?1:t.target===wallet?0:2;
 const sorted=[...ledger.transactions].filter(t=>t.date<=to).sort((a,b)=>a.date.localeCompare(b.date)||rank(a)-rank(b)||a.id.localeCompare(b.id));
 for(const t of sorted){
  if(!all&&t.wallet!==wallet&&!(t.type==="transfer"&&t.target===wallet))continue;
  let credit=0,debit=0,kind=t.type;
  if(t.type==="income")credit=t.amount;else if(t.type==="expense")debit=t.amount;
  else if(all)kind="internal";else if(t.target===wallet){credit=t.amount;kind="transfer-in"}else{debit=t.amount;kind="transfer-out"}
  if(t.date<from){opening=add(opening,credit-debit);continue}
  if(!rows.length)running=opening;
  running=add(running,credit-debit);
  if(kind==="income")income=add(income,credit);
  if(kind==="expense"){expense=add(expense,debit);categories.set(t.category,add(categories.get(t.category)||0,debit))}
  if(kind==="transfer-in")transferIn=add(transferIn,credit);
  if(kind==="transfer-out")transferOut=add(transferOut,debit);
  const m=t.date.slice(0,7),bucket=monthly.get(m)||{month:m,income:0,expense:0};
  if(kind==="income")bucket.income=add(bucket.income,credit);
  if(kind==="expense")bucket.expense=add(bucket.expense,debit);
  monthly.set(m,bucket);
  rows.push({id:t.id,date:t.date,kind:t.wealthId?(t.type==="expense"?"debt-payment":"receivable-payment"):kind,category:t.category,note:t.note,source:names.get(t.wallet),target:t.target?names.get(t.target):null,amount:t.amount,credit,debit,balance:running});
 }
 const closing=rows.length?running:opening;
 return {from,to,wallet,walletName:all?"Semua dompet":names.get(wallet),opening,closing,income,expense,transferIn,transferOut,rows,categories:[...categories].map(([label,total])=>({label,total})).sort((a,b)=>b.total-a.total||a.label.localeCompare(b.label,"id")),monthly:[...monthly.values()]};
}
export const kindLabel=k=>({income:"Pemasukan",expense:"Pengeluaran","transfer-in":"Transfer masuk","transfer-out":"Transfer keluar",internal:"Transfer internal","debt-payment":"Pelunasan utang","receivable-payment":"Penerimaan piutang"}[k]||k);
// Spreadsheet-safe CSV for applications that evaluate formula-like cells.
export function csvCell(value){
 let s=String(value??"");if(/^[\s\u0000-\u001f]*[=+@-]/.test(s)&&typeof value!=="number")s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
export function statementCSV(s){
 const lines=[["STATEMENT KEUANGAN PRIBADI"],["Dompet",s.walletName],["Periode",s.from,s.to],["Saldo awal",s.opening],["Pemasukan",s.income],["Pengeluaran",s.expense],["Transfer masuk",s.transferIn],["Transfer keluar",s.transferOut],["Saldo akhir",s.closing],[],["No","Tanggal","Jenis","Kategori","Catatan","Dompet asal","Dompet tujuan","Nominal","Masuk","Keluar","Saldo"]];
 s.rows.forEach((t,i)=>lines.push([i+1,t.date,kindLabel(t.kind),t.category,t.note,t.source,t.target,t.amount,t.credit,t.debit,t.balance]));
 return "\uFEFF"+lines.map(r=>r.map(csvCell).join(";")).join("\r\n");
}

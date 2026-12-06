import {validateLedger} from "./vault.mjs?v=20261206-priority-v55";
import {assertBillPayment} from "./bills.mjs";
import {makeSettlement} from "./wealth.mjs?v=20261206-priority-v55";
export function correctTransaction(ledger,id,patch,today){
 const old=ledger.transactions.find(t=>t.id===id);if(!old)throw Error("Transaksi tidak ditemukan.");
 const rest=ledger.transactions.filter(t=>t.id!==id),part=old.date.slice(0,7);
 if(patch===null)return {part,next:validateLedger({...ledger,transactions:rest})};
 if(typeof patch.date!=="string"||patch.date.slice(0,7)!==part)throw Error("Koreksi tanggal hanya dalam bulan yang sama.");
 const nextTx={...old,date:patch.date,wallet:patch.wallet,amount:patch.amount,note:patch.note};
 if(old.type==="expense"&&!old.wealthId&&Object.hasOwn(patch,"priority"))nextTx.priority=patch.priority;
 if(old.type==="transfer")nextTx.target=patch.target;
 if(old.type==="expense"&&!old.wealthId&&Object.hasOwn(patch,"product")){if(patch.product==null)delete nextTx.product;else nextTx.product=patch.product}
 if(!old.templateId&&!old.wealthId&&old.type!=="transfer")nextTx.category=patch.category;
 if(old.wealthId)makeSettlement({...ledger,transactions:rest},{id,wealthId:old.wealthId,wallet:nextTx.wallet,date:nextTx.date,amount:nextTx.amount,note:nextTx.note},today);
 if(old.routineDue){
  const bill=(ledger.templates||[]).find(t=>t.id===old.templateId);
  if(!bill)throw Error("Pintasan tagihan asal sudah dihapus. Hapus dan catat ulang jika diperlukan.");
  assertBillPayment(bill,rest,old.routineDue);
  if(nextTx.date>today)throw Error("Pembayaran aktual tidak boleh bertanggal mendatang.");
 }
 return {part,next:validateLedger({...ledger,transactions:ledger.transactions.map(t=>t.id===id?nextTx:t)})};
}

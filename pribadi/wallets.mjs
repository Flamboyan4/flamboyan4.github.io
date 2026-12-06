import {validateLedger,summarize} from "./vault.mjs?v=20261206-priority-v55";
export const walletTypes={cash:"Tunai",bank:"Bank",ewallet:"E-wallet",savings:"Tabungan",other:"Lainnya"};
export const walletColors={teal:"#087E8B",blue:"#2563EB",green:"#15803D",orange:"#C45B13",purple:"#7C3AED",slate:"#526671"};
export const walletIcons=["wallet","bank","phone","shield","card","coins"];
export const activeWallets=l=>l.wallets.filter(w=>!w.archived);
export const defaultWallet=l=>activeWallets(l).find(w=>w.primary)||activeWallets(l)[0]||null;
export const walletLabel=w=>w.name+(w.archived?" (Arsip)":"");
export function assertActiveWallet(l,id){if(!activeWallets(l).some(w=>w.id===id))throw Error("Pilih dompet aktif.");}
export function updateWallet(l,id,patch){
 const old=l.wallets.find(w=>w.id===id);
 if(!old)throw Error("Dompet tidak ditemukan.");
 const next={...old,...patch,id:old.id,opening:old.opening};
 if(next.archived&&next.primary)next.primary=false;
 return validateLedger({...l,wallets:l.wallets.map(w=>w.id===id?next:next.primary?{...w,primary:false}:w)});
}
export function archiveWallet(l,id,today){
 const w=l.wallets.find(w=>w.id===id);if(!w)throw Error("Dompet tidak ditemukan.");
 if(w.archived)return updateWallet(l,id,{archived:false});
 if(summarize(l,today.slice(0,7),today).balances.get(id)!==0)throw Error("Pindahkan saldo atau selesaikan saldo negatif sebelum mengarsipkan.");
 if(l.transactions.some(t=>t.date>today&&(t.wallet===id||t.target===id)))throw Error("Masih ada transaksi terjadwal pada dompet ini.");
 if((l.templates||[]).some(t=>t.wallet===id||t.target===id)||(l.goals||[]).some(g=>g.wallet===id))throw Error("Dompet masih dipakai pintasan atau target. Ubah atau hapus kaitannya terlebih dahulu.");
 return updateWallet(l,id,{archived:true,primary:false});
}
export function moveWallet(l,id,dir){
 const current=l.wallets.find(w=>w.id===id);if(!current||![-1,1].includes(dir))throw Error("Urutan tidak valid.");
 const indices=l.wallets.map((w,i)=>!!w.archived===!!current.archived?i:-1).filter(i=>i>=0),at=indices.findIndex(i=>l.wallets[i].id===id);
 if(at+dir<0||at+dir>=indices.length)return l;
 const wallets=[...l.wallets],i=indices[at],j=indices[at+dir];[wallets[i],wallets[j]]=[wallets[j],wallets[i]];
 return validateLedger({...l,wallets});
}

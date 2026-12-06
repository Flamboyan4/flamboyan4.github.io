import {openPart,combineParts,validPart,importKey,sealPart} from "./vault.mjs?v=20261206-settings-manager-v60";
export const BACKUP_LIMIT=320*1024*1024;
export function parseRecovery(data,owner,extractable=false){
 if(!data||data.format!=="f4-personal-recovery-v1"||data.owner!==owner||typeof data.recovery!=="string"||! /^[A-Za-z0-9+/]{43}=$/.test(data.recovery))throw Error("File kunci bukan milik akun ini atau format tidak valid.");
 return importKey(data.recovery,extractable);
}
export function manifestEqual(a,b){
 if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
 const map=new Map(a.map(x=>[x.part,x.revision]));
 return map.size===a.length&&new Set(b.map(x=>x.part)).size===b.length&&b.every(x=>map.get(x.part)===x.revision);
}
function validRecord(r){
 return !!r&&validPart(r.part)&&Number.isSafeInteger(r.revision)&&r.revision>0&&typeof r.iv==="string"&&/^[A-Za-z0-9+/]{16}$/.test(r.iv)&&typeof r.ciphertext==="string"&&r.ciphertext.length>=24&&r.ciphertext.length<=256000&&r.ciphertext.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(r.ciphertext);
}
export function makeBackup(owner,records,createdAt=new Date().toISOString()){
 if(typeof owner!=="string"||!owner||!Array.isArray(records)||records.length>1201||records.some(r=>!validRecord(r))||new Set(records.map(r=>r.part)).size!==records.length||!records.some(r=>r.part==="wallets"))throw Error("Cadangan tidak lengkap atau tidak valid.");
 return {format:"f4-personal-backup-v1",owner,createdAt,records:records.map(({part,revision,iv,ciphertext})=>({part,revision,iv,ciphertext})).sort((a,b)=>a.part.localeCompare(b.part))};
}
async function decodeBackup(data,owner,key){
 if(!data||data.format!=="f4-personal-backup-v1"||data.owner!==owner||typeof data.createdAt!=="string"||!Number.isFinite(Date.parse(data.createdAt)))throw Error("Cadangan bukan milik akun ini atau format tidak valid.");
 const b=makeBackup(owner,data.records,data.createdAt),parts=new Map();
 for(const r of b.records)parts.set(r.part,await openPart(key,owner,r));
 const ledger=combineParts(parts);
 return {b,parts,ledger};
}

export async function verifyBackup(data,owner,key){
 const {b,ledger}=await decodeBackup(data,owner,key);
 return {createdAt:b.createdAt,parts:b.records.length,wallets:ledger.wallets.length,transactions:ledger.transactions.length};
}
export async function prepareRestore(data,owner,key){
 if(!Array.isArray(data?.records)||data.records.length>12)throw Error("Pemulihan satu kali maksimal 12 bagian (dompet dan bulan). File Anda tetap aman.");
 const {parts,ledger}=await decodeBackup(data,owner,key),records=[];
 for(const [part,payload] of parts)records.push({part,...await sealPart(key,owner,part,1,payload)});
 return {records,wallets:ledger.wallets.length,transactions:ledger.transactions.length};
}

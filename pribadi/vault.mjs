// All values in this module are local to the browser; no plaintext API.
const encoder=new TextEncoder(), decoder=new TextDecoder("utf-8",{fatal:true});
export const emptyLedger=()=>({version:1,wallets:[],transactions:[]});
export const toBase64=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
export const fromBase64=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const aad=(owner,revision)=>encoder.encode(JSON.stringify(["f4-personal-v1",owner,revision]));
export async function newKey(){
  const raw=crypto.getRandomValues(new Uint8Array(32));
  const key=await importKey(toBase64(raw));
  const recovery=toBase64(raw);raw.fill(0);
  return {key,recovery};
}
export async function importKey(recovery){
  const raw=fromBase64(recovery);
  if(raw.length!==32)throw Error("Kunci pemulihan tidak valid.");
  try{return await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])}
  finally{raw.fill(0)}
}
export async function seal(key,owner,revision,ledger){
  validateLedger(ledger);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(owner,revision)},key,encoder.encode(JSON.stringify(ledger)));
  return {iv:toBase64(iv),ciphertext:toBase64(new Uint8Array(cipher))};
}
export async function open(key,owner,record){
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64(record.iv),additionalData:aad(owner,record.revision)},key,fromBase64(record.ciphertext));
  const ledger=JSON.parse(decoder.decode(plain));validateLedger(ledger);return ledger;
}
const money=n=>Number.isSafeInteger(n)&&n>=0;
const text=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
const date=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
export function validateLedger(l){
  if(!l||l.version!==1||!Array.isArray(l.wallets)||!Array.isArray(l.transactions)||l.wallets.length>100||l.transactions.length>10000)throw Error("Buku keuangan tidak valid.");
  const ids=new Set(),txIds=new Set();
  for(const w of l.wallets){if(!text(w.id,80)||ids.has(w.id)||!text(w.name,80)||!money(w.opening))throw Error("Dompet tidak valid.");ids.add(w.id)}
  for(const t of l.transactions){
    if(!text(t.id,80)||txIds.has(t.id)||!ids.has(t.wallet)||!date(t.date)||!money(t.amount)||t.amount===0||!["income","expense","transfer"].includes(t.type)||typeof t.note!=="string"||t.note.length>200||!text(t.category,80))throw Error("Transaksi tidak valid.");
    if(t.type==="transfer"&&(!ids.has(t.target)||t.target===t.wallet))throw Error("Tujuan transfer tidak valid.");txIds.add(t.id)
  }
  return l;
}
function sum(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nominal melebihi batas.");return n}
export function summarize(l,month){
  validateLedger(l);
  const balances=new Map(l.wallets.map(w=>[w.id,w.opening]));
  let income=0,expense=0;
  for(const t of l.transactions){
    balances.set(t.wallet,sum(balances.get(t.wallet),t.type==="income"?t.amount:-t.amount));
    if(t.type==="transfer")balances.set(t.target,sum(balances.get(t.target),t.amount));
    else if(t.date.startsWith(month+"-")){if(t.type==="income")income=sum(income,t.amount);else expense=sum(expense,t.amount)}
  }
  return {balances,income,expense,total:[...balances.values()].reduce(sum,0)};
}
export async function deviceKey(owner,write){
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("f4-personal-keys",1);req.onupgradeneeded=()=>req.result.createObjectStore("keys");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  try{return await new Promise((resolve,reject)=>{const tx=db.transaction("keys",write?"readwrite":"readonly"),store=tx.objectStore("keys"),req=write?store.put(write,owner):store.get(owner);tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)})}finally{db.close()}
}

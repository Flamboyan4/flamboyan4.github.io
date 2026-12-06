// All values in this module are local to the browser; no plaintext API.
const encoder=new TextEncoder(), decoder=new TextDecoder("utf-8",{fatal:true});
export const emptyLedger=()=>({version:1,wallets:[],transactions:[],templates:[],budgets:[],goals:[],wealth:[]});
export const toBase64=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
export const fromBase64=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
export async function newKey(extractable=false){
  const raw=crypto.getRandomValues(new Uint8Array(32));
  const key=await importKey(toBase64(raw),extractable);
  const recovery=toBase64(raw);raw.fill(0);
  return {key,recovery};
}
export async function importKey(recovery,extractable=false){
  const raw=fromBase64(recovery);
  if(raw.length!==32)throw Error("Kunci pemulihan tidak valid.");
  try{return await crypto.subtle.importKey("raw",raw,"AES-GCM",extractable,["encrypt","decrypt"])}
  finally{raw.fill(0)}
}
export const validPart=p=>typeof p==="string"&&(p==="wallets"||/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(p));
function partAad(owner,part,revision){return encoder.encode(JSON.stringify(["f4-personal-v2",owner,part,revision]))}
function validatePart(part,payload){
  if(!validPart(part)||!payload||payload.version!==2)throw Error("Bagian buku tidak valid.");
  if(part==="wallets"){if(!Array.isArray(payload.wallets)||payload.wallets.length>100||!Array.isArray(payload.templates??[])||(payload.templates??[]).length>200||!Array.isArray(payload.budgets??[])||(payload.budgets??[]).length>500||!Array.isArray(payload.goals??[])||(payload.goals??[]).length>100||!Array.isArray(payload.wealth??[])||(payload.wealth??[]).length>300)throw Error("Dompet atau favorit tidak valid.")}
  else if(!Array.isArray(payload.transactions)||payload.transactions.length>3000||payload.transactions.some(t=>typeof t.date!=="string"||!t.date.startsWith(part+"-")))throw Error("Periode transaksi tidak valid.");
  return payload;
}
export function ledgerPart(ledger,part){
  if(!validPart(part))throw Error("Periode tidak valid.");
  return validatePart(part,part==="wallets"?{version:2,wallets:ledger.wallets,templates:ledger.templates??[],budgets:ledger.budgets??[],goals:ledger.goals??[],wealth:ledger.wealth??[],categorySettings:ledger.categorySettings??[],...(ledger.priorityNames?{priorityNames:ledger.priorityNames}:{})}:{version:2,transactions:ledger.transactions.filter(t=>t.date.startsWith(part+"-"))});
}
export function combineParts(parts){
  if(!parts.has("wallets"))throw Error("Data dompet belum tersedia.");
  const root=validatePart("wallets",parts.get("wallets"));
  const ledger={version:1,wallets:root.wallets,transactions:[],templates:root.templates??[],budgets:root.budgets??[],goals:root.goals??[],wealth:root.wealth??[],categorySettings:root.categorySettings??[],...(root.priorityNames?{priorityNames:root.priorityNames}:{})};
  for(const [part,payload] of parts)if(part!=="wallets")for(const tx of validatePart(part,payload).transactions)ledger.transactions.push(tx);
  return validateLedger(ledger);
}
export async function sealPart(key,owner,part,revision,payload){
  validatePart(part,payload);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:partAad(owner,part,revision)},key,encoder.encode(JSON.stringify(payload)));
  const ciphertext=toBase64(new Uint8Array(cipher));
  if(ciphertext.length>256000)throw Error("Kapasitas transaksi periode ini penuh; transaksi belum disimpan.");
  return {iv:toBase64(iv),ciphertext};
}
export async function openPart(key,owner,record){
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64(record.iv),additionalData:partAad(owner,record.part,record.revision)},key,fromBase64(record.ciphertext));
  return validatePart(record.part,JSON.parse(decoder.decode(plain)));
}
const money=n=>Number.isSafeInteger(n)&&n>=0;
const text=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
const date=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
function validatePurchase(t){
 if(t.purchasePlan!=null&&(t.type!=="expense"||!["unknown","planned","unplanned","impulse"].includes(t.purchasePlan)))throw Error("Rencana pembelian tidak valid.");
 if(t.product!=null){
  const p=t.product;
  if(t.type!=="expense"||!p||!text(p.name,80)||!["kg","g","liter","ml","pcs","pack"].includes(p.unit)||typeof p.quantity!=="number"||!Number.isFinite(p.quantity)||p.quantity<0.001||p.quantity>1000000||Math.abs(p.quantity*1000-Math.round(p.quantity*1000))>0.00001)throw Error("Rincian jumlah barang tidak valid.");
 }
}
export function validateLedger(l){
  if(!l||l.version!==1||!Array.isArray(l.wallets)||!Array.isArray(l.transactions)||l.wallets.length>100||l.transactions.length>250000)throw Error("Buku keuangan tidak valid.");
  const ids=new Set(),txIds=new Set(),templateIds=new Set();const settings=l.categorySettings??[],categoryIds=new Set();if(!Array.isArray(settings)||settings.length>500)throw Error("Kategori tidak valid.");for(const item of settings){if(!item||!["income","expense"].includes(item.type)||!text(item.name,80)||typeof item.archived!=="boolean")throw Error("Kategori tidak valid.");const k=item.type+"|"+item.name.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");if(categoryIds.has(k))throw Error("Kategori sudah ada.");categoryIds.add(k)}
  const names=l.priorityNames??{};if(!names||typeof names!=="object"||Array.isArray(names)||Object.keys(names).some(k=>!["required","need","discretionary","optional"].includes(k)||!text(names[k],32)))throw Error("Nama prioritas tidak valid.");const labels=["required","need","discretionary","optional"].map(k=>(names[k]??({required:"Wajib",need:"Penting",discretionary:"Fleksibel",optional:"Opsional"}[k])).trim().toLocaleLowerCase("id-ID"));if(new Set([...labels,"belum ditandai"]).size!==5)throw Error("Nama prioritas harus berbeda.");
  let primaryCount=0;
  for(const w of l.wallets){if(!text(w.id,80)||ids.has(w.id)||!text(w.name,80)||!money(w.opening))throw Error("Dompet tidak valid.");
   if(w.appearance!=null&&!["auto","manual"].includes(w.appearance)||w.kind!=null&&!["cash","bank","ewallet","savings","other"].includes(w.kind)||w.color!=null&&!["teal","blue","green","orange","purple","slate"].includes(w.color)||w.icon!=null&&!["wallet","bank","phone","shield","card","coins"].includes(w.icon)||w.primary!=null&&typeof w.primary!=="boolean"||w.archived!=null&&typeof w.archived!=="boolean"||w.primary&&w.archived)throw Error("Pengaturan dompet tidak valid.");
   if(w.primary&&++primaryCount>1)throw Error("Hanya satu dompet utama.");ids.add(w.id)}
  const budgets=l.budgets??[],goals=l.goals??[],budgetKeys=new Set(),budgetIds=new Set(),goalIds=new Set(),goalWallets=new Set();
  if(!Array.isArray(budgets)||budgets.length>500||!Array.isArray(goals)||goals.length>100)throw Error("Rencana keuangan tidak valid.");
  for(const b of budgets){
   if(!b||!text(b.id,80)||budgetIds.has(b.id)||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(b.month)||!text(b.category,80)||!money(b.limit)||b.limit===0)throw Error("Anggaran tidak valid.");
   const k=b.month+"|"+b.category.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");
   if(budgetKeys.has(k))throw Error("Anggaran kategori ini sudah ada.");budgetKeys.add(k);budgetIds.add(b.id);
  }
  for(const g of goals){
   if(!g||!text(g.id,80)||goalIds.has(g.id)||!text(g.name,80)||!ids.has(g.wallet)||goalWallets.has(g.wallet)||!money(g.target)||g.target===0||(g.deadline!==null&&!date(g.deadline)))throw Error("Target atau dompet tabungan tidak valid.");
   goalIds.add(g.id);goalWallets.add(g.wallet);
  }
  const wealth=l.wealth??[],wealthIds=new Set(),wealthById=new Map();
  if(!Array.isArray(wealth)||wealth.length>300)throw Error("Daftar kekayaan tidak valid.");
  for(const e of wealth){
   if(!e||!text(e.id,80)||wealthIds.has(e.id)||!["asset","debt","receivable"].includes(e.kind)||!text(e.name,80)||!money(e.value)||!date(e.asOf)||(e.due!==null&&!date(e.due))||typeof e.note!=="string"||e.note.length>200)throw Error("Aset, utang atau piutang tidak valid.");
   wealthIds.add(e.id);wealthById.set(e.id,e);
  }
  const templates=l.templates??[];
  if(!Array.isArray(templates)||templates.length>200)throw Error("Daftar favorit tidak valid.");
  for(const t of templates){
    if(!text(t.id,80)||templateIds.has(t.id)||!["favorite","bill","consumable"].includes(t.kind)||!["income","expense","transfer"].includes(t.type)||!ids.has(t.wallet)||!money(t.amount)||t.amount===0||!text(t.category,80)||typeof t.note!=="string"||t.note.length>200||!date(t.anchor))throw Error("Favorit atau pengeluaran rutin tidak valid.");
    if(t.type==="transfer"&&(!ids.has(t.target)||t.target===t.wallet))throw Error("Tujuan transfer tidak valid.");
    if(t.sourceTxId!=null&&(t.kind!=="favorite"||!text(t.sourceTxId,80)))throw Error("Favorit tidak valid.");if(t.kind==="favorite"?t.interval!==0:(t.type!=="expense"||!Number.isInteger(t.interval)||t.interval<1||t.interval>12))throw Error("Jadwal rutin tidak valid.");
    if(t.priority!=null&&(!["required","need","discretionary","optional","unknown"].includes(t.priority)||t.type!=="expense"))throw Error("Penanda prioritas tidak valid.");
    if(t.firstDue!=null&&(t.kind!=="bill"||!date(t.firstDue)||!/^20/.test(t.firstDue)||t.firstDue<=t.anchor))throw Error("Tanggal awal tagihan tidak valid.");validatePurchase(t);templateIds.add(t.id);
  }
  for(const t of l.transactions){
    if(!text(t.id,80)||txIds.has(t.id)||!ids.has(t.wallet)||!date(t.date)||!money(t.amount)||t.amount===0||!["income","expense","transfer"].includes(t.type)||typeof t.note!=="string"||t.note.length>200||!text(t.category,80))throw Error("Transaksi tidak valid.");
    if(t.type==="transfer"&&(!ids.has(t.target)||t.target===t.wallet))throw Error("Tujuan transfer tidak valid.");if(t.templateId!=null&&!text(t.templateId,80))throw Error("Referensi favorit tidak valid.");if(t.routineDue!=null&&(t.type!=="expense"||!text(t.templateId,80)||!date(t.routineDue)||!/^20/.test(t.routineDue)))throw Error("Periode pembayaran tidak valid.");if(t.priority!=null&&(!["required","need","discretionary","optional","unknown"].includes(t.priority)||t.type!=="expense"))throw Error("Penanda prioritas tidak valid.");if(t.wealthId!=null){const e=wealthById.get(t.wealthId);if(!e||e.kind==="asset"||t.type!==(e.kind==="debt"?"expense":"income")||t.date<e.asOf||t.templateId!=null||t.routineDue!=null||t.product!=null)throw Error("Kaitan pelunasan tidak valid.");}validatePurchase(t);txIds.add(t.id)
  }
  return l;
}
function sum(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error("Nominal melebihi batas.");return n}
export function summarize(l,month,through=null){
  validateLedger(l);
  const balances=new Map(l.wallets.map(w=>[w.id,w.opening]));
  let income=0,expense=0;
  for(const t of l.transactions){
    if(through&&t.date>through)continue;
    balances.set(t.wallet,sum(balances.get(t.wallet),t.type==="income"?t.amount:-t.amount));
    if(t.type==="transfer")balances.set(t.target,sum(balances.get(t.target),t.amount));
    else if(t.date.startsWith(month+"-")){if(t.type==="income")income=sum(income,t.amount);else expense=sum(expense,t.amount)}
  }
  return {balances,income,expense,total:[...balances.values()].reduce(sum,0)};
}
export async function deviceKey(owner,write){
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("f4-personal-keys",1);req.onupgradeneeded=()=>req.result.createObjectStore("keys");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  try{return await new Promise((resolve,reject)=>{const tx=db.transaction("keys",write===undefined?"readonly":"readwrite"),store=tx.objectStore("keys"),req=write===null?store.delete(owner):write===undefined?store.get(owner):store.put(write,owner);tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)})}finally{db.close()}
}

// New vault keys are exportable only for an explicit, optional local recovery file.
// Atomically choose the existing device key, even if two tabs open a new vault together.
export async function ensureDeviceKey(scope){
 const candidate=(await newKey(true)).key;
 const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("f4-personal-keys",1);req.onupgradeneeded=()=>req.result.createObjectStore("keys");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction("keys","readwrite"),store=tx.objectStore("keys"),req=store.get(scope);let selected;
 req.onsuccess=()=>{selected=req.result||candidate;if(!req.result)store.put(candidate,scope)};
 tx.oncomplete=()=>resolve(selected);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)})}finally{db.close()}
}
export async function exportRecoveryKey(key){
 if(!key?.extractable)throw Error("Kunci lama tidak dapat diekspor ulang. Gunakan file pemulihan yang sudah ada.");
 const raw=new Uint8Array(await crypto.subtle.exportKey("raw",key));try{return toBase64(raw)}finally{raw.fill(0)}
}

 // Only encrypted records are persisted; cache is an optimization, not the source of truth.
export async function cachedParts(owner,records){
 const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("f4-personal-cipher-cache",1);req.onupgradeneeded=()=>req.result.createObjectStore("parts");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction("parts",records===undefined?"readonly":"readwrite"),store=tx.objectStore("parts"),req=records===null?store.delete(owner):records===undefined?store.get(owner):store.put(records,owner);tx.oncomplete=()=>resolve(req.result||[]);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)})}finally{db.close()}
}
export function planSync(manifest,cached){
 const lookup=new Map(cached.map(r=>[r.part,r])),keep=[],missing=[],seen=new Set();
 if(!Array.isArray(manifest)||manifest.length>1201)throw Error("Indeks sinkronisasi tidak valid.");
 for(const p of manifest){
  if(!validPart(p.part)||seen.has(p.part)||!Number.isSafeInteger(p.revision)||p.revision<1)throw Error("Indeks sinkronisasi tidak valid.");
  seen.add(p.part);
  const old=lookup.get(p.part);
  if(old&&old.revision===p.revision)keep.push(old);else missing.push(p.part);
 }
 return {keep,missing};
}

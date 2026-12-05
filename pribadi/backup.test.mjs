import {test} from "node:test";
import assert from "node:assert/strict";
import {newKey,sealPart,emptyLedger,ledgerPart} from "./vault.mjs";
import {parseRecovery,makeBackup,verifyBackup,manifestEqual} from "./backup.mjs";
const owner="account:test",l={...emptyLedger(),wallets:[{id:"a",name:"Bank",opening:1000}],transactions:[{id:"t",date:"2026-12-05",type:"expense",wallet:"a",amount:10,category:"Belanja",note:"private"}]};
test("encrypted backup has no plaintext, decrypts with recovery key, refuses foreign owner and altered ciphertext",async()=>{
 const {key,recovery}=await newKey(),records=[];
 for(const part of ["wallets","2026-12"])records.push({part,revision:1,...await sealPart(key,owner,part,1,ledgerPart(l,part))});
 const b=makeBackup(owner,records);
 assert.equal(JSON.stringify(b).includes("private"),false);assert.equal(JSON.stringify(b).includes(recovery),false);
 const k=await parseRecovery({format:"f4-personal-recovery-v1",owner,recovery},owner);
 assert.deepEqual(await verifyBackup(b,owner,k),{createdAt:b.createdAt,parts:2,wallets:1,transactions:1});
 await assert.rejects(()=>verifyBackup(b,"account:other",k));const wrong=await newKey();await assert.rejects(()=>verifyBackup(b,owner,wrong.key));
 const altered={...b,records:b.records.map((r,i)=>i?{...r,revision:2}:r)};
 await assert.rejects(()=>verifyBackup(altered,owner,k));
 assert.throws(()=>makeBackup(owner,[records[0],records[0]]));
 assert.throws(()=>makeBackup(owner,[records[1]]));
});
test("manifest verification refuses changed revision and duplicate part",()=>{
 const a=[{part:"wallets",revision:1},{part:"2026-12",revision:2}];assert.equal(manifestEqual(a,[...a].reverse()),true);assert.equal(manifestEqual(a,[a[0],a[0]]),false);assert.equal(manifestEqual(a,[a[0],{...a[1],revision:3}]),false);
});

import {test} from "node:test";
import assert from "node:assert/strict";
import {newKey,exportRecoveryKey,importKey,sealPart,openPart,emptyLedger,summarize,validateLedger,ledgerPart,combineParts,planSync} from "./vault.mjs";
test("part encryption binds account, month and revision; recovery works",async()=>{
 const {key,recovery}=await newKey(),l=emptyLedger(),part="wallets",payload=ledgerPart(l,part),a=await sealPart(key,"a",part,1,payload),b=await sealPart(key,"a",part,1,payload);
 assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);assert.equal(key.extractable,false);
 const record={part,revision:1,...a};assert.deepEqual(await openPart(await importKey(recovery),"a",record),payload);
 await assert.rejects(openPart(key,"b",record));await assert.rejects(openPart(key,"a",{...record,part:"2026-12"}));await assert.rejects(openPart(key,"a",{...record,revision:2}));await assert.rejects(openPart((await newKey()).key,"a",record));
});
test("monthly parts reconstruct totals and transfers without full history rewrites",()=>{
 const l={version:1,wallets:[{id:"a",name:"A",opening:100},{id:"b",name:"B",opening:20}],transactions:[
 {id:"1",type:"transfer",wallet:"a",target:"b",amount:30,date:"2026-12-01",category:"Transfer",note:""},
 {id:"2",type:"income",wallet:"b",amount:50,date:"2026-12-01",category:"Gaji",note:""},
 {id:"3",type:"expense",wallet:"a",amount:10,date:"2026-11-02",category:"Makan",note:""}]};
 const parts=new Map(["wallets","2026-11","2026-12"].map(p=>[p,ledgerPart(l,p)]));
 const s=summarize(combineParts(parts),"2026-12");assert.equal(s.total,160);assert.equal(s.income,50);assert.equal(s.expense,0);assert.equal(s.balances.get("a"),60);assert.equal(s.balances.get("b"),100);
 assert.throws(()=>validateLedger({...l,transactions:[{...l.transactions[0],target:"a"}]}));
 assert.equal(parts.get("2026-11").transactions.length,1);assert.equal(parts.get("2026-12").transactions.length,2);
});
test("cache only fetches missing or changed parts, ignores stale and deleted cache",()=>{
 const a={part:"wallets",revision:1},b={part:"2026-11",revision:2},c={part:"2026-12",revision:3};
 assert.deepEqual(planSync([a,b,c],[a,{...b,revision:1},{part:"2026-10",revision:1}]),{keep:[a],missing:["2026-11","2026-12"]});
 assert.deepEqual(planSync([a,b,c],[a,b,c]),{keep:[a,b,c],missing:[]});
 assert.throws(()=>planSync([a,a],[]));
});

test("optional export for new local keys; legacy keys remain nonextractable",async()=>{
 const a=await newKey(true),recovery=await exportRecoveryKey(a.key);
 const record={part:"wallets",revision:1,...await sealPart(a.key,"owner","wallets",1,ledgerPart(emptyLedger(),"wallets"))};
 assert.deepEqual(await openPart(await importKey(recovery),"owner",record),ledgerPart(emptyLedger(),"wallets"));
 await assert.rejects(()=>exportRecoveryKey(({})));
});

import {test} from "node:test";
import assert from "node:assert/strict";
import {newKey,importKey,seal,open,emptyLedger,summarize,validateLedger} from "./vault.mjs";
test("AES-GCM owner and revision binding; recovery works",async()=>{
 const {key,recovery}=await newKey(),l=emptyLedger(),a=await seal(key,"a",1,l),b=await seal(key,"a",1,l);
 assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);assert.equal(key.extractable,false);
 assert.deepEqual(await open(await importKey(recovery),"a",{revision:1,...a}),l);
 await assert.rejects(open(key,"b",{revision:1,...a}));await assert.rejects(open(key,"a",{revision:2,...a}));await assert.rejects(open((await newKey()).key,"a",{revision:1,...a}));
});
test("transfers do not change total or monthly income and expense",()=>{
 const l={version:1,wallets:[{id:"a",name:"A",opening:100},{id:"b",name:"B",opening:20}],transactions:[
 {id:"1",type:"transfer",wallet:"a",target:"b",amount:30,date:"2026-12-01",category:"Transfer",note:""},
 {id:"2",type:"income",wallet:"b",amount:50,date:"2026-12-01",category:"Gaji",note:""},
 {id:"3",type:"expense",wallet:"a",amount:10,date:"2026-12-02",category:"Makan",note:""}]};
 const s=summarize(l,"2026-12");assert.equal(s.total,160);assert.equal(s.income,50);assert.equal(s.expense,10);assert.equal(s.balances.get("a"),60);assert.equal(s.balances.get("b"),100);
 assert.throws(()=>validateLedger({...l,transactions:[{...l.transactions[0],target:"a"}]}));
});

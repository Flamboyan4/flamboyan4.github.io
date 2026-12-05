import {test} from "node:test";
import assert from "node:assert/strict";
import {budgetOverview,goalOverview} from "./planning.mjs";
import {emptyLedger,ledgerPart,combineParts,validateLedger,newKey,sealPart,openPart} from "./vault.mjs";
const tx=(id,date,type,wallet,amount,category,target=null)=>({id,date,type,wallet,amount,category,target,note:""});
const l={...emptyLedger(),wallets:[{id:"cash",name:"Tunai",opening:1000},{id:"goal",name:"Tabungan",opening:100}],transactions:[tx("1","2026-12-01","expense","cash",70," Sayuran "),tx("2","2026-12-02","expense","cash",40,"sayuran"),tx("3","2026-12-03","expense","cash",20,"Bensin"),tx("4","2026-12-04","transfer","cash",200,"Transfer","goal"),tx("5","2026-12-31","expense","cash",500,"Sayuran")],budgets:[{id:"b",month:"2026-12",category:"Sayuran",limit:100}],goals:[{id:"g",name:"Dana darurat",wallet:"goal",target:600,deadline:"2027-02-28"}]};
test("budgets use normalized category and actual expenses up to today, not transfers or future entries",()=>{
 const a=budgetOverview(l,"2026-12","2026-12-05");assert.equal(a.spent,130);assert.equal(a.budgetedSpent,110);assert.equal(a.unbudgetedSpent,20);assert.equal(a.rows[0].status,"over");assert.equal(a.rows[0].remaining,-10);
});
test("goal uses linked wallet balance and excludes future transfers; no double allocation",()=>{
 const g=goalOverview(l,"2026-12-05")[0];assert.equal(g.saved,300);assert.equal(g.remaining,300);assert.equal(g.monthlyNeeded,100);
 assert.throws(()=>validateLedger({...l,goals:[...l.goals,{...l.goals[0],id:"other"}]}));
 assert.throws(()=>validateLedger({...l,budgets:[...l.budgets,{...l.budgets[0],id:"other",category:"sayuran"}]}));
});
test("budget and goal survive existing encrypted root; old roots default empty",async()=>{
 const {key}=await newKey(),part="wallets",record={part,revision:1,...await sealPart(key,"owner",part,1,ledgerPart(l,part))};
 const restored=combineParts(new Map([[part,await openPart(key,"owner",record)],["2026-12",ledgerPart(l,"2026-12")]]));
 assert.deepEqual(restored.budgets,l.budgets);assert.deepEqual(restored.goals,l.goals);
 const old=combineParts(new Map([["wallets",{version:2,wallets:[]}]]));assert.deepEqual(old.budgets,[]);assert.deepEqual(old.goals,[]);
});

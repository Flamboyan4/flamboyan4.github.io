import {test} from "node:test";
import assert from "node:assert/strict";
import {comparisonWindows,analyzeExpenses,expenseTips} from "./expense-analysis.mjs";
import {emptyLedger,validateLedger,ledgerPart,combineParts,sealPart,openPart,newKey,summarize} from "./vault.mjs";
const t=(id,date,amount,category="Sayuran",note="",priority="unknown",type="expense")=>({id,date,amount,category,note,priority,type,wallet:"w",target:null});
test("compares matching elapsed weekdays and month days including short month",()=>{
 assert.deepEqual(comparisonWindows("2026-12-05","week"),{currentStart:"2026-11-30",currentEnd:"2026-12-05",previousStart:"2026-11-23",previousEnd:"2026-11-28",days:6});
 assert.deepEqual(comparisonWindows("2026-03-31","month"),{currentStart:"2026-03-01",currentEnd:"2026-03-28",previousStart:"2026-02-01",previousEnd:"2026-02-28",days:28});
});
test("category and item drivers, priorities, frequency, no transfer/income/future",()=>{
 const a=analyzeExpenses([t("0","2026-10-01",1),t("1","2026-11-01",100," Sayuran ","Bayam","need"),t("2","2026-12-01",120,"sayuran","bayam","need"),t("3","2026-12-02",80,"Sayuran","Wortel","need"),t("4","2026-12-02",150,"Jajan","","discretionary"),t("5","2026-11-02",50,"Jajan","","discretionary"),t("6","2026-11-05",100,"Bensin"),t("7","2026-12-05",50,"Bensin"),t("8","2026-12-06",900,"Jajan"),t("9","2026-12-01",900,"Transfer","","unknown","transfer"),t("10","2026-12-01",999,"Gaji","","unknown","income")],"2026-12-05","month");
 assert.equal(a.comparable,true);assert.equal(a.current,400);assert.equal(a.previous,250);assert.equal(a.delta,150);assert.equal(a.percent,60);
 assert.equal(a.drivers.length,2);assert.equal(a.rows.find(r=>r.label.trim().toLowerCase()==="sayuran").items.find(i=>i.label.toLowerCase()==="bayam").delta,20);
 assert.equal(a.needs,200);assert.equal(a.discretionaryCurrent,150);assert.equal(a.unclassified,50);assert.equal(a.rows.find(r=>r.label==="Jajan").delta,100);
 assert.ok(expenseTips(a).some(t=>t.kind==="driver"));assert.ok(expenseTips(a).some(t=>t.kind==="discretionary"));
});
test("new category uses no infinite percentage; incomplete history not a claimed increase",()=>{
 const a=analyzeExpenses([t("1","2026-12-01",50)],"2026-12-05","month");
 assert.equal(a.comparable,false);assert.equal(a.percent,null);assert.equal(a.drivers.length,0);assert.deepEqual(expenseTips(a),[{kind:"coverage"}]);
 const b=analyzeExpenses([t("1","2026-10-01",50),t("2","2026-12-01",50)],"2026-12-05","month");
 assert.equal(b.percent,null);assert.equal(b.drivers[0].delta,50);assert.ok(expenseTips(b).some(t=>t.kind==="empty-period"));
});
test("priority persists in encrypted month, old records work, balances unchanged",async()=>{
 const l=emptyLedger();l.wallets=[{id:"w",name:"Tunai",opening:1000}];l.transactions=[t("1","2026-12-01",100,"Sayur","","need"),{...t("2","2026-12-02",25),priority:undefined}];
 const {key}=await newKey(),part="2026-12",record={part,revision:1,...await sealPart(key,"owner",part,1,ledgerPart(l,part))};
 const restored=combineParts(new Map([["wallets",ledgerPart(l,"wallets")],[part,await openPart(key,"owner",record)]]));
 assert.equal(restored.transactions[0].priority,"need");assert.equal(restored.transactions[1].priority,undefined);assert.equal(summarize(restored,"2026-12").total,875);
 assert.throws(()=>validateLedger({...l,transactions:[{...l.transactions[0],priority:"bad"}]}));
});

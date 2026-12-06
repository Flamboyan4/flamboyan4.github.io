import {test} from "node:test";
import assert from "node:assert/strict";
import {comparisonWindows,analyzeExpenses,expenseTips,priceVolume} from "./expense-analysis.mjs";
import {emptyLedger,validateLedger,ledgerPart,combineParts,sealPart,openPart,newKey,summarize} from "./vault.mjs";
const t=(id,date,amount,category="Sayuran",note="",priority="unknown",type="expense")=>({id,date,amount,category,note,priority,type,wallet:"w",target:null});
test("rolling seven days and full elapsed current month including short previous month",()=>{
 assert.deepEqual(comparisonWindows("2026-12-05","week"),{currentStart:"2026-11-29",currentEnd:"2026-12-05",previousStart:"2026-11-22",previousEnd:"2026-11-28",days:7});
 assert.deepEqual(comparisonWindows("2026-03-31","month"),{currentStart:"2026-03-01",currentEnd:"2026-03-31",previousStart:"2026-02-01",previousEnd:"2026-02-28",days:31});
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

test("price and volume effects reconcile; never infer impulse from spending",()=>{
 const a=priceVolume({label:"Beras",unit:"kg",previous:140000,current:180000,previousQty:10,currentQty:12});
 assert.equal(a.priceEffect,12000);assert.equal(a.volumeEffect,28000);assert.equal(a.priceEffect+a.volumeEffect,a.delta);
 assert.equal(priceVolume({currentQty:1,previousQty:0}),null);
 const p=(id,date,amount,qty,unit="kg",purchasePlan="unknown")=>({...t(id,date,amount,"Beras"),purchasePlan,product:{name:"Beras A",quantity:qty,unit}});
 const result=analyzeExpenses([t("0","2026-10-01",1),p("1","2026-11-01",140000,10),p("2","2026-12-01",180000,12),p("3","2026-12-02",30000,1,"pack"),{...t("4","2026-12-02",25000,"Jajan"),purchasePlan:"impulse"},{...t("5","2026-12-03",5000,"Obat"),purchasePlan:"unplanned"}],"2026-12-05","month");
 assert.equal(result.products.length,1);assert.equal(result.products[0].priceEffect,12000);assert.equal(result.impulseCurrent,25000);assert.equal(result.unplannedCurrent,5000);assert.equal(result.unknownPlanCurrent,210000);
 assert.ok(expenseTips(result).some(x=>x.kind==="price"));assert.ok(expenseTips(result).some(x=>x.kind==="impulse"));
});
test("optional purchase details are validated and encrypted in the existing part",async()=>{
 const l=emptyLedger();l.wallets=[{id:"w",name:"Tunai",opening:200000}];l.transactions=[{...t("1","2026-12-01",140000),purchasePlan:"planned",product:{name:"Beras A",quantity:10,unit:"kg"}}];
 const {key}=await newKey(),part="2026-12",record={part,revision:1,...await sealPart(key,"owner",part,1,ledgerPart(l,part))};
 const restored=combineParts(new Map([["wallets",ledgerPart(l,"wallets")],[part,await openPart(key,"owner",record)]]));
 assert.deepEqual(restored.transactions,l.transactions);assert.equal(summarize(restored,"2026-12").total,60000);
 assert.throws(()=>validateLedger({...l,transactions:[{...l.transactions[0],product:{name:"Beras A",quantity:-1,unit:"kg"}}]}));
});

test("Monday includes all seven days shown and monthly analysis does not drop month-end expenses",()=>{const tx=[t("a","2026-12-01",300000),t("b","2026-12-05",350000),t("c","2026-12-06",600000),t("d","2026-12-08",999)];const a=analyzeExpenses(tx,"2026-12-07","week");assert.equal(a.windows.currentStart,"2026-12-01");assert.equal(a.windows.currentEnd,"2026-12-07");assert.equal(a.current,1250000);assert.equal(analyzeExpenses(tx,"2026-12-07","month").current,1250000);assert.equal(analyzeExpenses([t("end","2026-03-31",123)],"2026-03-31","month").current,123)});

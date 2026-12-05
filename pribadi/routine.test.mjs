import {test} from "node:test";
import assert from "node:assert/strict";
import {detectRecurring,routineForecast,addMonths} from "./routine.mjs";
import {emptyLedger,ledgerPart,combineParts,newKey,sealPart,openPart,summarize} from "./vault.mjs";
const t=(id,date,amount=100,category="Internet",note="Rumah",type="expense")=>({id,date,amount,category,note,type,wallet:"w",target:null});
test("detects monthly, quarterly and variable amount patterns; excludes frequent, future and non-expense",()=>{
 const tx=[t("1","2026-08-10",100),t("2","2026-09-11",120),t("3","2026-10-10",110),t("4","2026-01-05",20,"Gas",""),t("5","2026-04-07",30,"Gas",""),t("6","2026-07-06",25,"Gas",""),t("7","2026-11-01",99,"Internet","Rumah","income"),t("8","2027-01-01",99),...["08-01","08-03","09-01","10-01"].map((d,i)=>t("f"+i,"2026-"+d,10,"Makan",""))];
 const found=detectRecurring(tx,"2026-10-15");
 assert.equal(found.length,2);assert.equal(found.find(x=>x.category==="Internet").amount,110);assert.equal(found.find(x=>x.category==="Gas").interval,3);
 assert.equal(detectRecurring(tx,"2026-10-15",[{kind:"bill",category:"internet",note:"rumah"}]).length,1);
});
test("two events are insufficient; date and frequency must be consistent",()=>{
 assert.equal(detectRecurring([t("1","2026-08-01"),t("2","2026-09-01")],"2026-10-02").length,0);
 assert.equal(detectRecurring([t("1","2026-06-01"),t("2","2026-08-01"),t("3","2026-09-01")],"2026-10-02").length,0);
});
test("forecast only uses explicitly linked expenses and never creates a transaction",()=>{
 const template={id:"r",kind:"bill",interval:1,anchor:"2026-01-31"};
 assert.equal(addMonths("2026-01-31",1),"2026-02-28");
 const tx=[t("1","2026-02-20"),{...t("2","2026-02-27"),templateId:"r"}];
 assert.equal(routineForecast(template,tx,"2026-02-25").next,"2026-02-28");
 assert.equal(routineForecast(template,tx,"2026-03-01").next,"2026-03-27");
 assert.equal(tx.length,2);
});
test("favorites remain encrypted in existing root part without changing balances",async()=>{
 const l=emptyLedger();l.wallets=[{id:"w",name:"Bank",opening:1000}];
 l.templates=[{...t("r","2026-01-01"),kind:"bill",interval:1,anchor:"2026-01-01"}];
 const part=ledgerPart(l,"wallets"),{key}=await newKey(),record={part:"wallets",revision:1,...await sealPart(key,"owner","wallets",1,part)};
 const restored=combineParts(new Map([["wallets",await openPart(key,"owner",record)]]));
 assert.deepEqual(restored.templates,l.templates);assert.equal(summarize(restored,"2026-01").total,1000);
});

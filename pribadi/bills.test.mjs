import {test} from "node:test";
import assert from "node:assert/strict";
import {billOccurrences,nextBillOccurrence,assertBillPayment,calendarModel,isBillOccurrence} from "./bills.mjs";
import {forecastMonth} from "./forecast.mjs";
import {emptyLedger,ledgerPart,combineParts,sealPart,openPart,newKey} from "./vault.mjs";
const bill={id:"r",kind:"bill",type:"expense",wallet:"w",target:null,amount:200,category:"Internet",note:"",anchor:"2026-11-30",firstDue:"2026-12-31",interval:1};
const pay=(id,date,due)=>({id,date,type:"expense",wallet:"w",amount:200,category:"Internet",note:"",templateId:"r",routineDue:due});
test("fixed dates survive early payment and short February",()=>{
 const tx=[pay("x","2026-12-05","2026-12-31"),pay("y","2027-02-27","2027-01-31")];
 assert.equal(nextBillOccurrence(bill,tx.slice(0,1),"2026-12-05").due,"2027-01-31");
 assert.equal(nextBillOccurrence(bill,tx,"2026-12-05").due,"2027-02-28");
 const rows=billOccurrences(bill,tx,"2027-03-01","2027-03-31");
 assert.deepEqual(rows.map(x=>[x.due,x.status]),[["2026-12-31","paid"],["2027-01-31","paid"],["2027-02-28","overdue"],["2027-03-31","open"]]);
 assert.throws(()=>assertBillPayment(bill,tx,"2026-12-31"));assert.equal(isBillOccurrence(bill,"2027-03-30"),false);
});
test("paid bill excluded from forecast and calendar shows paid on due date",()=>{
 const l={...emptyLedger(),wallets:[{id:"w",name:"Tunai",opening:1000}],templates:[bill],transactions:[pay("x","2026-12-05","2026-12-31")]};
 const f=forecastMonth(l,"2026-12-05");assert.equal(f.expectedOut,0);assert.equal(f.cash,800);assert.equal(f.bills[0].status,"paid");assert.deepEqual(calendarModel(f.today,f.timeline,f.bills).at(-1).kinds,["paid"]);
});
test("explicit overdue installments are reserved; duplicates visible not silently discarded",()=>{
 const l={...emptyLedger(),wallets:[{id:"w",name:"Tunai",opening:1000}],templates:[bill]};
 const f=forecastMonth(l,"2027-02-05");assert.equal(f.expectedOut,600);assert.equal(f.bills.length,3);
 const rows=billOccurrences(bill,[pay("a","2026-12-01","2026-12-31"),pay("b","2026-12-02","2026-12-31")],"2026-12-05","2026-12-31");assert.equal(rows[0].duplicate,true);
});
test("period link survives encrypted monthly part and old records stay valid",async()=>{
 const l={...emptyLedger(),wallets:[{id:"w",name:"Tunai",opening:1000}],templates:[bill],transactions:[pay("x","2026-12-05","2026-12-31")]};
 const {key}=await newKey(),part="2026-12",record={part,revision:1,...await sealPart(key,"owner",part,1,ledgerPart(l,part))};
 const restored=combineParts(new Map([["wallets",ledgerPart(l,"wallets")],[part,await openPart(key,"owner",record)]]));assert.equal(restored.transactions[0].routineDue,"2026-12-31");
});

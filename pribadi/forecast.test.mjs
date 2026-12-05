import {test} from "node:test";
import assert from "node:assert/strict";
import {forecastMonth} from "./forecast.mjs";
import {emptyLedger,summarize} from "./vault.mjs";
const tx=(id,date,type,wallet,amount,category,target=null,templateId=null)=>({id,date,type,wallet,amount,category,target,templateId,note:""});
const routine={id:"r",kind:"bill",type:"expense",wallet:"a",target:null,amount:200,category:"Internet",note:"",anchor:"2026-11-20",interval:1};
const l={...emptyLedger(),wallets:[{id:"a",name:"Bank",opening:2000},{id:"g",name:"Tabungan",opening:500}],transactions:[tx("1","2026-12-02","expense","a",100,"Internet"),tx("2","2026-12-10","income","a",1000,"Gaji"),tx("3","2026-12-11","transfer","a",100,"Transfer","g")],templates:[routine],budgets:[{id:"b",month:"2026-12",category:"internet",limit:500}],goals:[{id:"g1",name:"Dana",wallet:"g",target:900,deadline:"2027-01-31"}],wealth:[{id:"d",kind:"debt",name:"Utang",value:300,asOf:"2026-12-01",due:"2026-12-25",note:""}]};
test("free balance excludes future income and goal funds, budget overlaps routine only once",()=>{
 const a=forecastMonth(l,"2026-12-05");
 assert.equal(a.cash,2400);assert.equal(a.reservedGoals,500);assert.equal(a.scheduledGoalIn,100);assert.equal(a.goalExtra,100);
 assert.equal(a.expectedOut,500);assert.equal(a.expectedIn,1000);assert.equal(a.budgetReserve,200);assert.equal(a.free,1000);assert.equal(a.projected,2900);
 assert.equal(a.timeline.at(-1).projectedBalance,a.projected);
});
test("future linked routine is not counted twice; recorded transfers neutral",()=>{
 const a=forecastMonth({...l,transactions:[...l.transactions,tx("4","2026-12-20","expense","a",220,"Internet",null,"r")]},"2026-12-05");
 assert.equal(a.expectedOut,520);assert.equal(a.budgetReserve,180);assert.equal(a.free,1000);assert.ok(!a.timeline.some(e=>e.id==="routine:r"));
});
test("overdue estimates reserved once; receivables not free cash; debt without due flagged",()=>{
 const a=forecastMonth({...l,templates:[{...routine,anchor:"2026-09-20"}],wealth:[...l.wealth,{id:"u",kind:"debt",name:"Tanpa tempo",value:50,asOf:"2026-12-01",due:null,note:""},{id:"p",kind:"receivable",name:"Piutang",value:200,asOf:"2026-12-01",due:"2026-12-10",note:""}]},"2026-12-05");
 assert.equal(a.hasUndatedDebt,true);assert.equal(a.expectedIn,1200);assert.equal(a.free,1000);assert.equal(a.timeline.filter(x=>x.kind==="bill").length,1);assert.equal(a.timeline.find(x=>x.kind==="bill").late,true);
});

test("current dashboard balance matches forecast and excludes future records",()=>{const a=forecastMonth(l,"2026-12-05");const s=summarize(l,"2026-12","2026-12-05");assert.equal(s.total,a.cash);assert.equal(s.income,0);assert.equal(s.expense,100)});

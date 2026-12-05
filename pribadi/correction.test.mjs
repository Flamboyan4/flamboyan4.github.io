import {test} from "node:test";
import assert from "node:assert/strict";
import {correctTransaction} from "./correction.mjs";
import {emptyLedger,summarize} from "./vault.mjs";
import {wealthOverview} from "./wealth.mjs";
import {forecastMonth} from "./forecast.mjs";
const today="2026-12-05",base={...emptyLedger(),wallets:[{id:"w",name:"Bank",opening:1000}],wealth:[{id:"d",kind:"debt",name:"Utang",value:500,asOf:"2026-12-01",due:"2026-12-20",note:""}],transactions:[{id:"a",date:today,type:"expense",wallet:"w",amount:100,category:"Pelunasan utang",note:"",wealthId:"d"},{id:"b",date:today,type:"income",wallet:"w",amount:50,category:"Gaji",note:""}]};
test("correct and delete linked settlement in one month",()=>{
 const {next,part}=correctTransaction(base,"a",{date:today,wallet:"w",amount:200,note:"Ubah",category:"x"},today);
 assert.equal(part,"2026-12");assert.equal(summarize(next,"2026-12").total,850);assert.equal(wealthOverview(next,today).debt,300);assert.equal(forecastMonth(next,today).expectedOut,300);
 assert.throws(()=>correctTransaction(base,"a",{date:today,wallet:"w",amount:501,note:"",category:"x"},today));assert.throws(()=>correctTransaction(base,"a",{date:"2026-11-30"},today));
 const removed=correctTransaction(next,"a",null,today).next;assert.equal(wealthOverview(removed,today).debt,500);assert.equal(summarize(removed,"2026-12").total,1050);
});
test("corrected bill retains fixed period; deletion restores forecast",()=>{
 const t={id:"r",kind:"bill",type:"expense",wallet:"w",amount:100,category:"Internet",note:"",anchor:"2026-11-10",firstDue:"2026-12-10",interval:1};
 const l={...emptyLedger(),wallets:base.wallets,templates:[t],transactions:[{id:"p",date:today,type:"expense",wallet:"w",amount:100,category:"Internet",note:"",templateId:"r",routineDue:"2026-12-10"}]};
 const n=correctTransaction(l,"p",{date:"2026-12-04",wallet:"w",amount:90,note:"Koreksi"},today).next;
 assert.equal(n.transactions[0].routineDue,"2026-12-10");assert.equal(forecastMonth(n,today).expectedOut,0);assert.equal(forecastMonth(correctTransaction(n,"p",null,today).next,today).expectedOut,100);
});

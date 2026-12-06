import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyLedger,validateLedger,newKey,sealPart,openPart,ledgerPart,combineParts} from "./vault.mjs";
import {makeSettlement,wealthOverview} from "./wealth.mjs";
import {forecastMonth} from "./forecast.mjs";
import {buildStatement} from "./statement.mjs";
import {budgetOverview} from "./planning.mjs";
import {analyzeExpenses} from "./expense-analysis.mjs";
const today="2026-12-05";
const l={...emptyLedger(),wallets:[{id:"w",name:"Bank",opening:1000}],wealth:[{id:"d",kind:"debt",name:"Utang",value:500,asOf:"2026-12-01",due:"2026-12-20",note:""},{id:"p",kind:"receivable",name:"Piutang",value:200,asOf:"2026-12-01",due:"2026-12-21",note:""}]};
test("partial debt and receivable settlements change cash and remaining once, net worth unchanged",()=>{
 const a=makeSettlement(l,{id:"a",wealthId:"d",wallet:"w",date:today,amount:150},today);
 const b=makeSettlement(l,{id:"b",wealthId:"p",wallet:"w",date:today,amount:100},today);
 const next={...l,transactions:[a,b]},m=wealthOverview(next,today);
 assert.equal(m.cash,950);assert.equal(m.debt,350);assert.equal(m.receivable,100);assert.equal(m.net,wealthOverview(l,today).net);
 const f=forecastMonth(next,today);assert.equal(f.expectedOut,350);assert.equal(f.expectedIn,100);
 const s=buildStatement(next,{from:"2026-12-01",to:today});assert.equal(s.closing,950);assert.equal(s.rows[0].kind,"receivable-payment");assert.equal(s.rows[1].kind,"debt-payment");assert.deepEqual(s.rows.map(t=>t.balance),[1100,950]);
 assert.equal(budgetOverview(next,"2026-12",today).spent,0);assert.equal(analyzeExpenses(next.transactions,today,"month").current,0);
 assert.throws(()=>makeSettlement(next,{id:"c",wealthId:"d",wallet:"w",date:today,amount:351},today));
 assert.throws(()=>validateLedger({...next,wealth:[l.wealth[1]]}));
});
test("one encrypted transaction part derives remaining, overpayment flagged across merges",async()=>{
 const a=makeSettlement(l,{id:"a",wealthId:"d",wallet:"w",date:today,amount:500},today),next={...l,transactions:[a]};
 const {key}=await newKey(),part="2026-12",record={part,revision:1,...await sealPart(key,"owner",part,1,ledgerPart(next,part))};
 const restored=combineParts(new Map([["wallets",ledgerPart(l,"wallets")],[part,await openPart(key,"owner",record)]]));
 assert.equal(wealthOverview(restored,today).debt,0);assert.equal(forecastMonth(restored,today).expectedOut,0);
 assert.equal(wealthOverview({...next,transactions:[a,{...a,id:"b"}]},today).entries[0].excess,500);
});

import {test} from "node:test";
import assert from "node:assert/strict";
import {shortDate,calendarDays} from "./fields.mjs";
import {wealthOverview} from "./wealth.mjs";
import {emptyLedger,ledgerPart,combineParts,validateLedger,newKey,sealPart,openPart} from "./vault.mjs";
test("short labels and leap-year calendar",()=>{assert.equal(shortDate("2026-12-05"),"5 Des 2026");assert.equal(shortDate("2026-12"),"Des 2026");assert.equal(calendarDays(2028,2).filter(Boolean).length,29);assert.equal(calendarDays(2026,2).filter(Boolean).length,28)});
const l={...emptyLedger(),wallets:[{id:"a",name:"Bank",opening:1000},{id:"b",name:"Tunai",opening:0}],transactions:[{id:"1",type:"expense",wallet:"b",amount:50,date:"2026-12-01",category:"Makan",note:""}],wealth:[{id:"x",kind:"asset",name:"Motor",value:2000,asOf:"2026-12-01",due:null,note:""},{id:"y",kind:"debt",name:"Pinjaman",value:300,asOf:"2026-12-01",due:"2026-12-02",note:""},{id:"z",kind:"receivable",name:"Piutang",value:100,asOf:"2026-12-01",due:null,note:""}]};
test("net worth includes positive cash, assets, receivables, and negative wallet as debt",()=>{const m=wealthOverview(l,"2026-12-05");assert.equal(m.assets,3100);assert.equal(m.liabilities,350);assert.equal(m.net,2750);assert.equal(m.entries[1].status,"overdue");assert.throws(()=>validateLedger({...l,wealth:[{...l.wealth[0],value:-1}]}))});
test("wealth entries survive existing encrypted root",async()=>{const {key}=await newKey(),part="wallets",record={part,revision:1,...await sealPart(key,"owner",part,1,ledgerPart(l,part))};const restored=combineParts(new Map([[part,await openPart(key,"owner",record)],["2026-12",ledgerPart(l,"2026-12")]]));assert.deepEqual(restored.wealth,l.wealth);assert.deepEqual(combineParts(new Map([[part,{version:2,wallets:[]}]] )).wealth,[])});

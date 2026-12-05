import {test} from "node:test";
import assert from "node:assert/strict";
import {buildStatement,statementCSV,csvCell} from "./statement.mjs";
const tx=(id,date,type,wallet,amount,target=null)=>({id,date,type,wallet,amount,target,category:type==="expense"?"Belanja":"Lainnya",note:""});
const l={version:1,wallets:[{id:"a",name:"Bank",opening:1000},{id:"b",name:"Tunai",opening:100}],transactions:[tx("1","2026-11-01","expense","a",100),tx("2","2026-12-01","income","a",500),tx("3","2026-12-02","transfer","a",200,"b"),tx("4","2026-12-03","expense","b",50),tx("5","2027-01-01","expense","a",500)]};
const range={from:"2026-12-01",to:"2026-12-31"};
test("all wallets: opening from prior history, internal transfer neutral, closing reconciles",()=>{
 const s=buildStatement(l,range);assert.equal(s.opening,1000);assert.equal(s.income,500);assert.equal(s.expense,50);assert.equal(s.closing,1450);assert.equal(s.rows.length,3);assert.equal(s.rows[1].kind,"internal");assert.equal(s.rows[1].balance,1500);assert.equal(s.transferIn,0);assert.equal(s.transferOut,0);assert.equal(s.categories[0].total,50);
});
test("individual account transfers are mutasi, not income or expense",()=>{
 const a=buildStatement(l,{...range,wallet:"a"}),b=buildStatement(l,{...range,wallet:"b"});
 assert.equal(a.opening,900);assert.equal(a.transferOut,200);assert.equal(a.closing,1200);assert.equal(b.transferIn,200);assert.equal(b.expense,50);assert.equal(b.closing,250);
 assert.equal(a.closing+b.closing,buildStatement(l,range).closing);
});
test("empty period preserves opening, validates dates/account, exports every row and safe formula strings",()=>{
 const s=buildStatement(l,{from:"2026-10-01",to:"2026-10-31"});assert.equal(s.closing,1100);assert.equal(s.rows.length,0);
 assert.throws(()=>buildStatement(l,{...range,wallet:"missing"}));assert.throws(()=>buildStatement(l,{from:"2026-02-30",to:"2026-12-31"}));
 const csv=statementCSV(buildStatement(l,range));assert.match(csv,/Transfer internal/);assert.match(csv,/1450/);assert.equal(csvCell("=1+1"),"\"'=1+1\"");assert.equal(csvCell(-5),'"-5"');
});

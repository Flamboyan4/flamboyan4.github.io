import {statementXLSX} from "./xlsx.mjs";
import {buildStatement} from "./statement.mjs";
import {emptyLedger} from "./vault.mjs";
import {writeFileSync} from "node:fs";
const ledger={...emptyLedger(),wallets:[{id:"w",name:"Bank",opening:1000}],transactions:[{id:"a",date:"2026-12-05",type:"expense",wallet:"w",amount:100,category:"Belanja",note:"=1+1"},{id:"b",date:"2026-12-05",type:"income",wallet:"w",amount:50,category:"Gaji",note:"<uji> &"}]};
writeFileSync("/tmp/f4-statement.xlsx",statementXLSX(buildStatement(ledger,{from:"2026-12-01",to:"2026-12-05"})));

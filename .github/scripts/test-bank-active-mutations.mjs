import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const shell=fs.readFileSync('portal-live/direct-shell.js','utf8');
const helper=shell.slice(shell.indexOf('window.F4BankActiveMutations='),shell.indexOf('const motionScript='));
const context={window:{}};
vm.runInNewContext(helper,context);
const result=context.window.F4BankActiveMutations({setoran:[
 {id:'d1',tanggal:'2026-12-13',saldoSetoranRp:7445,status:'estimasi'},
 {id:'d2',tanggal:'2026-12-11',saldoSetoranRp:8500,status:'sah'},
 {id:'d3',tanggal:'2026-12-14',saldoSetoranRp:999,status:'batal'},
 {id:'d4',tanggal:'2026-12-10',status:'estimasi'}
],mutasi:[
 {id:'s1',tanggal:'2026-12-14',kind:'penjualan',kredit:7445},
 {id:'s2',tanggal:'2026-12-15',kind:'penjualan',kredit:8500,status:'batal'},
 {id:'r1',tanggal:'2026-12-14',kind:'koreksi',debit:7445},
 {id:'p1',tanggal:'2026-12-12',kind:'pencairan',debit:2000},
 {id:'p2',tanggal:'2026-12-14',kind:'pencairan',debit:3000,status:'batal'}
]});
assert.deepEqual(JSON.parse(JSON.stringify(result.map(({id,kind,kredit,debit})=>({id,kind,kredit,debit})))),[
 {id:'d1',kind:'setoran',kredit:7445,debit:0},
 {id:'p1',kind:'pencairan',kredit:0,debit:2000},
 {id:'d2',kind:'setoran',kredit:8500,debit:0},
 {id:'d4',kind:'setoran',kredit:null,debit:0}
]);
assert.equal(context.window.F4BankActiveMutations(null).length,0);
console.log('BANK_ACTIVE_MUTATIONS_OK');

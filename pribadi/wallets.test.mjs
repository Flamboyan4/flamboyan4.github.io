import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyLedger,validateLedger,summarize,ledgerPart,combineParts} from "./vault.mjs";
import {activeWallets,defaultWallet,updateWallet,archiveWallet,moveWallet,assertActiveWallet} from "./wallets.mjs";
import {buildStatement} from "./statement.mjs";
const today="2026-12-05",base={...emptyLedger(),wallets:[{id:"a",name:"Bank A",opening:1000},{id:"b",name:"Tunai",opening:0},{id:"c",name:"Bank C",opening:0}]};
test("custom wallet metadata, one primary, reorder, legacy compatibility",()=>{
 let l=updateWallet(base,"b",{name:"Dompet sendiri",kind:"cash",icon:"wallet",color:"green",primary:true});
 l=updateWallet(l,"c",{primary:true});assert.equal(defaultWallet(l).id,"c");assert.equal(l.wallets[1].primary,false);
 l=moveWallet(l,"c",-1);assert.deepEqual(l.wallets.map(w=>w.id),["a","c","b"]);assert.equal(summarize(l,"2026-12").total,1000);
 assert.deepEqual(combineParts(new Map([["wallets",ledgerPart(l,"wallets")]])).wallets,l.wallets);
 assert.throws(()=>updateWallet(l,"a",{color:"invalid"}));
});
test("archive preserves history and blocks nonzero or linked wallets",()=>{
 const l={...base,transactions:[{id:"1",date:today,type:"income",wallet:"b",amount:100,category:"Gaji",note:""},{id:"2",date:today,type:"expense",wallet:"b",amount:100,category:"Belanja",note:""}]};
 const archived=archiveWallet(l,"b",today);assert.equal(activeWallets(archived).length,2);assert.throws(()=>assertActiveWallet(archived,"b"));
 assert.equal(buildStatement(archived,{from:"2026-12-01",to:today,wallet:"b"}).rows.length,2);assert.equal(summarize(archived,"2026-12").total,1000);
 assert.throws(()=>archiveWallet(l,"a",today));assert.equal(activeWallets(archiveWallet(archived,"b",today)).length,3);
 assert.throws(()=>archiveWallet({...base,goals:[{id:"g",name:"Dana",wallet:"b",target:200,deadline:null}]},"b",today));
});

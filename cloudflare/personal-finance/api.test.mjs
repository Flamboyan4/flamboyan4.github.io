import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const source=await readFile(new URL("../worker-terpadu-operasional-teruji.js",import.meta.url),"utf8");
const {default:worker}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const digest=x=>createHash("sha256").update(x).digest("hex");
const tokens={a:"a".repeat(64),b:"b".repeat(64)};
const accounts=new Map([[digest(tokens.a),{id:"user:a",role:"anggota",status:"aktif"}],[digest(tokens.b),{id:"user:b",role:"superadmin",status:"aktif"}]]);
const rows=new Map();
const auth={prepare(sql){return {bind(token){return {first:async()=>accounts.get(token)||null}}}}};
const storage={prepare(sql){return {bind(...p){return {
 first:async()=>{assert.match(sql,/WHERE owner=\?/);return rows.get(p[0])||null},
 run:async()=>{if(sql.startsWith("INSERT")){const [owner,revision,iv,ciphertext]=p;if(rows.has(owner))return {meta:{changes:0}};rows.set(owner,{revision,iv,ciphertext});return {meta:{changes:1}}}
 const [revision,iv,ciphertext,owner,expected]=p;if(rows.get(owner)?.revision!==expected)return {meta:{changes:0}};rows.set(owner,{revision,iv,ciphertext});return {meta:{changes:1}}
 }
 }}}}};
const env={DB:auth,PERSONAL_DB:storage,PERSONAL_FINANCE_ENABLED:"true"};
const call=(token,data,options={})=>worker.fetch(new Request("https://api.flamboyan4.web.id/api/v2/personal/vault"+(options.query||""),{method:data?"POST":"GET",headers:{...(token?{cookie:"f4_session="+token}:{}),origin:options.origin||"https://flamboyan4.web.id",...(data?{"content-type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})}),options.env||env);
test("actual route rejects anonymous, disabled, missing binding, unauthorized origin and owner mismatch; roles cannot cross-read",async()=>{
 const cipher={iv:Buffer.alloc(12,1).toString("base64"),ciphertext:Buffer.alloc(32,2).toString("base64"),expectedOwner:"account:user:a",expectedRevision:0};
 assert.equal((await call(null)).status,401);
 assert.equal((await call(tokens.a,null,{env:{...env,PERSONAL_FINANCE_ENABLED:"false"}})).status,503);
 assert.equal((await call(tokens.a,null,{env:{DB:auth,PERSONAL_FINANCE_ENABLED:"true"}})).status,503);
 assert.equal((await call(tokens.a,cipher,{origin:"https://evil.example"})).status,403);
 assert.equal((await call(tokens.b,cipher)).status,409);
 assert.equal((await call(tokens.a,{...cipher,plaintext:"x"})).status,400);
 assert.equal((await call(tokens.a,cipher)).status,200);
 assert.equal((await call(tokens.a,cipher)).status,409);
 const b=await (await call(tokens.b,null,{query:"?owner=account:user:a"})).json();assert.equal(b.owner,"account:user:b");assert.equal(b.vault,null);
 const a=await (await call(tokens.a)).json();assert.equal(a.vault.revision,1);assert.equal(a.vault.ciphertext,cipher.ciphertext);
 assert.equal((await call(tokens.a,{...cipher,expectedRevision:1})).status,200);
 assert.equal((await call(tokens.a,{...cipher,expectedRevision:1})).status,409);
});

import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash,pbkdf2Sync} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
const source=await readFile(new URL("../worker-terpadu-operasional-teruji.js",import.meta.url),"utf8");
const {default:worker}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const db=new DatabaseSync(":memory:");db.exec(await readFile(new URL("./schema.sql",import.meta.url),"utf8"));db.exec(await readFile(new URL("./managed-keys.sql",import.meta.url),"utf8"));
const digest=x=>createHash("sha256").update(x).digest("hex");
const tokens={a:"a".repeat(64),b:"b".repeat(64)};
const accounts=new Map([[digest(tokens.a),{id:"user:a",role:"anggota",status:"aktif"}],[digest(tokens.b),{id:"user:b",role:"superadmin",status:"aktif"}]]);
const password="fixture-password",salt=Buffer.alloc(16,7),hash="pbkdf2-sha256:100000:"+salt.toString("hex")+":"+pbkdf2Sync(password,salt,100000,32,"sha256").toString("hex");
const auth={prepare(sql){return {bind(token){return {first:async()=>sql.startsWith("SELECT password_hash,password_scheme")?{password_hash:hash,password_scheme:"pbkdf2-sha256"}:accounts.get(token)||null}}}}};
let queries=0;
const storage={prepare(sql){queries++;const stmt=db.prepare(sql);return {bind(...params){const execute=()=>/^SELECT/i.test(sql)?{results:stmt.all(...params)}:{meta:{changes:stmt.run(...params).changes}};return {execute,all:async()=>execute(),run:async()=>execute()}}}},async batch(stmts){db.exec("BEGIN");try{const results=stmts.map(s=>s.execute());db.exec("COMMIT");return results}catch(e){db.exec("ROLLBACK");throw e}}};
const env={DB:auth,PERSONAL_DB:storage,PERSONAL_FINANCE_ENABLED:"true",PERSONAL_FINANCE_ALLOWED_OWNERS:"account:user:a,account:user:b"};
const call=(token,data,options={})=>worker.fetch(new Request("https://api.flamboyan4.web.id/api/v2/personal/vault"+(options.query||""),{method:data?"POST":"GET",headers:{...(token?{cookie:"f4_session="+token}:{}),origin:options.origin||"https://flamboyan4.web.id",...(data?{"content-type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})}),options.env||env);
test("actual Worker and SQLite schema: isolation, allowlist, metadata only, incremental reads and CAS",async()=>{
 const cipher={part:"wallets",iv:Buffer.alloc(12,1).toString("base64"),ciphertext:Buffer.alloc(32,2).toString("base64"),expectedOwner:"account:user:a",expectedRevision:0,expectedGeneration:0,expectedVersion:0};
 assert.equal((await call(null)).status,401);
 assert.equal((await call(tokens.a,null,{env:{...env,PERSONAL_FINANCE_ENABLED:"false"}})).status,503);
 assert.equal((await call(tokens.a,null,{env:{...env,PERSONAL_FINANCE_ALLOWED_OWNERS:""}})).status,403);
 assert.equal((await call(tokens.a,cipher,{origin:"https://evil.example"})).status,403);
 assert.equal((await call(tokens.b,cipher)).status,409);
 assert.equal((await call(tokens.a,{...cipher,plaintext:"x"})).status,400);
 assert.equal((await call(tokens.a,{...cipher,part:"2026-12"})).status,409);
 assert.equal((await call(tokens.a,cipher)).status,200);
 assert.equal((await call(tokens.a,cipher)).status,409);
 const before=queries;assert.equal((await call(tokens.a,null,{query:"?check=1"})).status,200);assert.equal(queries,before+2);
 const b=await(await call(tokens.b,null,{query:"?owner=account:user:a&parts=wallets"})).json();assert.equal(b.owner,"account:user:b");assert.deepEqual(b.records,[]);
 const a=await(await call(tokens.a)).json();assert.deepEqual(a.parts,[{part:"wallets",revision:1}]);assert.equal(JSON.stringify(a).includes(cipher.ciphertext),false);
 const month={...cipher,part:"2026-12",expectedVersion:1};assert.equal((await call(tokens.a,month)).status,200);
 assert.equal((await call(tokens.a,{...month,expectedRevision:1,expectedVersion:2})).status,200);
 assert.equal((await call(tokens.a,{...month,expectedRevision:1})).status,409);
 const chunk=await(await call(tokens.a,null,{query:"?parts=2026-12"})).json();assert.equal(chunk.records.length,1);assert.equal(chunk.records[0].revision,2);assert.equal(chunk.records[0].ciphertext,cipher.ciphertext);
 assert.equal((await call(tokens.a,null,{query:"?parts=wallets,invalid"})).status,400);
 assert.equal((await call(tokens.a,null,{query:"?parts=wallets,wallets"})).status,400);
 assert.equal(db.prepare("SELECT revision FROM private_vault_parts WHERE owner=? AND part='wallets'").get("account:user:a").revision,1);
});

test("infrastructure only superadmin, no owner or vault rows exposed",async()=>{
 const callInfra=(token,method="GET",options=env)=>worker.fetch(new Request("https://api.flamboyan4.web.id/api/v2/admin/infrastructure",{method,headers:{...(token?{cookie:"f4_session="+token}:{}),origin:"https://flamboyan4.web.id"}}),options);
 assert.equal((await callInfra(null)).status,401);
 assert.equal((await callInfra(tokens.a)).status,403);
 assert.equal((await callInfra(tokens.b,"POST")).status,405);
 const main={prepare(sql){if(sql==="SELECT 1 AS ready")return {first:async()=>({ready:1})};return auth.prepare(sql)}};
 const personal={prepare(sql){
 if(sql.startsWith("SELECT 1 AS ready WHERE"))return {first:async()=>db.prepare(sql).get()};
 assert.equal(sql,"SELECT generation,version FROM private_vault_state WHERE owner=?");
 return {bind(owner){assert.equal(owner,"system:private-quota:v1");return {all:async()=>({results:db.prepare(sql).all(owner)})}}};
 }};
 const resp=await callInfra(tokens.b,"GET",{...env,DB:main,PERSONAL_DB:personal});
 assert.equal(resp.status,200);const result=await resp.json();
 assert.deepEqual(result.services,{worker:"ready",mainDatabase:"ready",personalDatabase:"ready"});assert.equal(result.usage.status,"not_connected");assert.equal(result.personalFinance.budget.limit,6000);assert.equal(result.personalFinance.budget.status,"ready");assert.equal(result.personalFinance.pilotLimit,3);
 assert.equal(JSON.stringify(result).includes("user:"),false);assert.equal(JSON.stringify(result).includes("ciphertext"),false);
 const off=await(await callInfra(tokens.b,"GET",{...env,DB:main,PERSONAL_DB:undefined,PERSONAL_FINANCE_ENABLED:"false"})).json();
 assert.equal(off.services.personalDatabase,"unbound");assert.equal(off.personalFinance.enabled,false);
});

test("global CAS prevents cross-month stale writes; delete invalidates old generation and restore is atomic",async()=>{
 const a=await(await call(tokens.a)).json();assert.equal(a.version,3);assert.equal(a.generation,0);
 const record={part:"2027-01",iv:Buffer.alloc(12,1).toString("base64"),ciphertext:Buffer.alloc(32,2).toString("base64")};
 const post={...record,expectedOwner:"account:user:a",expectedRevision:0,expectedGeneration:0,expectedVersion:2};
 assert.equal((await call(tokens.a,post)).status,409);
 const del={confirmation:"HAPUS DATA",expectedOwner:"account:user:a",expectedGeneration:0,expectedVersion:3,password};
 assert.equal((await call(tokens.b,del,{query:"?action=delete"})).status,409);
 assert.equal((await call(tokens.a,{...del,password:"wrong"},{query:"?action=delete"})).status,403);
 assert.equal((await call(tokens.a,del,{query:"?action=delete"})).status,429);
 db.prepare("UPDATE private_vault_state SET reauth_after=0 WHERE owner=?").run("account:user:a");
 const deleted=await(await call(tokens.a,del,{query:"?action=delete"})).json();
 assert.equal(deleted.deleted,true);assert.equal(deleted.generation,1);assert.equal(deleted.version,4);
 assert.equal((await call(tokens.a,{...post,expectedVersion:3})).status,409);
 assert.equal((await call(tokens.a,{...post,part:"wallets",expectedGeneration:0,expectedVersion:4})).status,409);
 assert.deepEqual((await(await call(tokens.a)).json()).parts,[]);
 db.prepare("UPDATE private_vault_state SET reauth_after=0 WHERE owner=?").run("account:user:a");
 const restore={expectedOwner:"account:user:a",expectedGeneration:1,expectedVersion:4,password,records:[{...record,part:"wallets"},record]};
 const result=await(await call(tokens.a,restore,{query:"?action=restore"})).json();
 assert.equal(result.restored,true);assert.equal(result.version,5);
 assert.deepEqual((await(await call(tokens.a)).json()).parts,[{part:"2027-01",revision:1},{part:"wallets",revision:1}]);
 db.prepare("UPDATE private_vault_state SET reauth_after=0 WHERE owner=?").run("account:user:a");
 assert.equal((await call(tokens.a,{...restore,expectedVersion:5},{query:"?action=restore"})).status,409);
 assert.equal((await(await call(tokens.b)).json()).parts.length,0);
});

test("shared daily budget: rejects excess across owners, resets UTC, caps pilot",async()=>{
 const key="system:private-quota:v1",day=Math.floor(Date.now()/86400000);
 const before=db.prepare("SELECT generation,version FROM private_vault_state WHERE owner=?").get("account:user:a");
 db.prepare("UPDATE private_vault_state SET generation=?,version=5999 WHERE owner=?").run(day,key);
 assert.equal((await call(tokens.a,null,{query:"?check=1"})).status,200);
 const denied=await call(tokens.b,null,{query:"?check=1"});assert.equal(denied.status,429);assert.equal((await denied.json()).code,"private_budget_exhausted");
 assert.ok(Number(denied.headers.get("retry-after"))>0);
 assert.equal(db.prepare("SELECT version FROM private_vault_state WHERE owner=?").get(key).version,6000);
 const body={part:"wallets",iv:Buffer.alloc(12,1).toString("base64"),ciphertext:Buffer.alloc(32,2).toString("base64"),expectedOwner:"account:user:a",expectedRevision:1,expectedGeneration:before.generation,expectedVersion:before.version};
 assert.equal((await call(tokens.a,body)).status,429);
 assert.deepEqual(db.prepare("SELECT generation,version FROM private_vault_state WHERE owner=?").get("account:user:a"),before);
 assert.equal((await call(tokens.a,null,{env:{...env,PERSONAL_FINANCE_ALLOWED_OWNERS:"account:user:a,account:user:b,account:c,account:d"}})).status,403);
 db.prepare("UPDATE private_vault_state SET generation=?,version=6000 WHERE owner=?").run(day-1,key);
 assert.equal((await call(tokens.a,null,{query:"?check=1"})).status,200);
 const after=db.prepare("SELECT generation,version FROM private_vault_state WHERE owner=?").get(key);
 assert.equal(after.generation,day);assert.equal(after.version,1);
});

test("account analytics read-only, role guard, no secret leakage, partial and missing data",async()=>{
 const original=globalThis.fetch;let calls=0;
 const token="fixture-read-only-token",account="a".repeat(32);
 const main={prepare(sql){if(sql==="SELECT 1 AS ready")return {first:async()=>({ready:1})};return auth.prepare(sql)}};
 const personal={prepare(sql){if(sql.startsWith("SELECT 1 AS ready WHERE"))return {first:async()=>({ready:1})};return storage.prepare(sql)}};
 const infra=(session,extra={})=>worker.fetch(new Request("https://api.flamboyan4.web.id/api/v2/admin/infrastructure",{headers:{cookie:"f4_session="+session,origin:"https://flamboyan4.web.id"}}),{...env,DB:main,PERSONAL_DB:personal,CF_ANALYTICS_TOKEN:token,CF_ANALYTICS_ACCOUNT_ID:account,...extra});
 try{
  globalThis.fetch=async(url,options)=>{
   calls++;assert.equal(url,"https://api.cloudflare.com/client/v4/graphql");assert.equal(options.headers.Authorization,"Bearer "+token);assert.equal(options.redirect,"manual");
   const body=JSON.parse(options.body);assert.equal(body.variables.accountTag,account);
   const key=body.query.includes("workersInvocationsAdaptive")?"workersInvocationsAdaptive":"d1AnalyticsAdaptiveGroups";
   return Response.json({data:{viewer:{accounts:[{[key]:[{sum:key==="workersInvocationsAdaptive"?{requests:100,errors:2}:{rowsRead:250,rowsWritten:50}}]}]}}});
  };
  assert.equal((await infra(tokens.a)).status,403);assert.equal(calls,0);
  const res=await infra(tokens.b),data=await res.json();
  assert.equal(data.usage.status,"ready");assert.equal(data.usage.scope,"account");assert.equal(data.usage.tokenStatus,"active");assert.equal(data.usage.workers.requests,100);assert.equal(data.usage.d1.rowsWritten,50);
  assert.equal(calls,2);assert.equal(JSON.stringify(data).includes(token),false);assert.equal(JSON.stringify(data).includes(account),false);
  await infra(tokens.b);assert.equal(calls,2);
  globalThis.fetch=async(url,options)=>{const query=JSON.parse(options.body).query;if(query.includes("workersInvocationsAdaptive"))return Response.json({errors:[{message:"secret upstream error"}]});return Response.json({data:{viewer:{accounts:[{d1AnalyticsAdaptiveGroups:[{sum:{rowsRead:10,rowsWritten:0}}]}]}}})};
  const partial=await(await infra(tokens.b,{CF_ANALYTICS_ACCOUNT_ID:"b".repeat(32)})).json();assert.equal(partial.usage.status,"partial");assert.equal(partial.usage.workers.status,"unavailable");assert.equal(partial.usage.workers.reason,"upstream");assert.equal(partial.usage.d1.rowsWritten,0);assert.equal(JSON.stringify(partial).includes("secret upstream error"),false);
  const missing=await(await infra(tokens.b,{CF_ANALYTICS_TOKEN:""})).json();assert.equal(missing.usage.status,"not_connected");
  globalThis.fetch=async()=>Response.json({data:{viewer:{accounts:[{workersInvocationsAdaptive:[],d1AnalyticsAdaptiveGroups:[]}]}}});
  const empty=await(await infra(tokens.b,{CF_ANALYTICS_ACCOUNT_ID:"c".repeat(32)})).json();assert.equal(empty.usage.status,"unavailable");assert.equal(empty.usage.d1.status,"no_data");assert.equal("rowsRead" in empty.usage.d1,false);
  globalThis.fetch=async(url,options)=>{if(url.endsWith("/tokens/verify")){assert.equal(options.method,"GET");assert.equal(options.redirect,"manual");assert.equal(url,"https://api.cloudflare.com/client/v4/accounts/"+"d".repeat(32)+"/tokens/verify");return Response.json({success:true,result:{id:"never-expose-token-id",status:"active"}})}return Response.json({errors:[{message:"does not have access to the path private upstream detail"}]})};
  const denied=await(await infra(tokens.b,{CF_ANALYTICS_ACCOUNT_ID:"d".repeat(32)})).json();assert.equal(denied.usage.tokenStatus,"active");assert.equal(denied.usage.workers.reason,"dataset_access");assert.equal(denied.usage.d1.reason,"dataset_access");assert.equal(JSON.stringify(denied).includes("private upstream detail"),false);assert.equal(JSON.stringify(denied).includes("never-expose-token-id"),false);
  globalThis.fetch=async()=>new Response("",{status:401});const rejected=await(await infra(tokens.b,{CF_ANALYTICS_ACCOUNT_ID:"e".repeat(32)})).json();assert.equal(rejected.usage.tokenStatus,"rejected");assert.equal(rejected.usage.workers.reason,"authentication");
  let redirects=0;globalThis.fetch=async(url,options)=>{redirects++;assert.equal(options.redirect,"manual");assert.ok(url.startsWith("https://api.cloudflare.com/client/v4/"));return new Response(null,{status:302,headers:{location:"https://untrusted.example/"}})};
  const blocked=await(await infra(tokens.b,{CF_ANALYTICS_ACCOUNT_ID:"f".repeat(32)})).json();assert.equal(redirects,3);assert.equal(blocked.usage.workers.reason,"redirect_blocked");assert.equal(blocked.usage.d1.reason,"redirect_blocked");assert.equal(blocked.usage.tokenStatus,"unverified");assert.equal(JSON.stringify(blocked).includes("untrusted.example"),false);
 }finally{globalThis.fetch=original}
});

test("automatic resident access uses authenticated role and preserves owner isolation",async()=>{
 const auto={...env,PERSONAL_FINANCE_ALLOWED_OWNERS:"@warga"};
 assert.equal((await call(null,null,{env:auto})).status,401);
 assert.equal((await call(tokens.a,null,{query:"?check=1",env:auto})).status,200);
 assert.equal((await call(tokens.b,null,{query:"?check=1",env:auto})).status,200);
 const x=await(await call(tokens.b,null,{query:"?owner=account:user:a&parts=wallets",env:auto})).json();
 assert.equal(x.owner,"account:user:b");assert.deepEqual(x.records,[]);
 const donor={...auth,prepare(){return {bind(){return {first:async()=>({id:"donor:x",role:"donatur",status:"aktif"})}}}}};
 assert.equal((await call(tokens.a,null,{env:{...auto,DB:donor}})).status,403);
 assert.equal((await call(tokens.a,null,{env:{...auto,PERSONAL_FINANCE_ALLOWED_OWNERS:"@warga,account:user:a"}})).status,200); // explicit owner only, sentinel not wildcard in mixed lists
 assert.equal((await call(tokens.b,null,{env:{...auto,PERSONAL_FINANCE_ALLOWED_OWNERS:"@warga,account:user:a"}})).status,403);
});


test("managed account keys: new device, isolation and stale ciphertext rejection",async()=>{
 const owner="account:user:b",managedEnv={...env,PERSONAL_KEY_MASTER:"test-master-secret-"+ "x".repeat(48)};
 db.prepare("UPDATE private_vault_state SET version=0 WHERE owner='system:private-quota:v1'").run();
 const opt={env:managedEnv},get=async()=> (await(await call(tokens.b,null,opt)).json());
 const start=await get();assert.equal(start.keyMode,"empty");
 const setup={expectedOwner:owner,expectedGeneration:start.generation,expectedVersion:start.version,legacyKey:null};
 assert.equal((await call(null,setup,{...opt,query:"?action=key"})).status,401);
 assert.equal((await call(tokens.a,setup,{...opt,query:"?action=key"})).status,409);
 const result=await(await call(tokens.b,setup,{...opt,query:"?action=key"})).json();assert.match(result.managedKey,/^[A-Za-z0-9+/]{43}=$/);
 const again=await get();assert.equal(again.managedKey,result.managedKey);assert.equal(again.keyMode,"managed");
 const other=await(await call(tokens.a,null,opt)).json();assert.notEqual(other.managedKey,result.managedKey);
 const {importKey,sealPart}=await import("../../pribadi/vault.mjs");const key=await importKey(result.managedKey);
 const envelope=await sealPart(key,owner,"wallets",1,{version:2,wallets:[]});
 const body={expectedOwner:owner,expectedGeneration:start.generation,expectedVersion:start.version,expectedRevision:0,part:"wallets",...envelope};
 assert.equal((await call(tokens.b,{...body,ciphertext:Buffer.alloc(32,2).toString("base64")},opt)).status,409);
 assert.equal((await call(tokens.b,body,opt)).status,200);assert.equal((await get()).managedKey,result.managedKey);
 const stored=db.prepare("SELECT wrapped FROM private_vault_keys WHERE owner=?").get(owner);assert.notEqual(stored.wrapped,result.managedKey);
});


test("legacy encrypted records enroll only with their original key, without modifying records",async()=>{
 const owner="account:user:a",managedEnv={...env,PERSONAL_KEY_MASTER:"test-master-secret-"+ "x".repeat(48)},opt={env:managedEnv};
 const {newKey,sealPart}=await import("../../pribadi/vault.mjs");const legacy=await newKey(true),wrong=await newKey(true);
 db.prepare("DELETE FROM private_vault_parts WHERE owner=?").run(owner);db.prepare("DELETE FROM private_vault_keys WHERE owner=?").run(owner);db.prepare("DELETE FROM private_vault_state WHERE owner=?").run(owner);
 const root={part:"wallets",revision:1,...await sealPart(legacy.key,owner,"wallets",1,{version:2,wallets:[]})};
 db.prepare("INSERT INTO private_vault_state(owner,version) VALUES(?,1)").run(owner);db.prepare("INSERT INTO private_vault_parts(owner,part,revision,iv,ciphertext) VALUES(?,?,?,?,?)").run(owner,root.part,root.revision,root.iv,root.ciphertext);
 const before=await(await call(tokens.a,null,opt)).json();assert.equal(before.keyMode,"legacy");
 const data={expectedOwner:owner,expectedGeneration:0,expectedVersion:1,legacyKey:wrong.recovery};
 assert.equal((await call(tokens.a,data,{...opt,query:"?action=key"})).status,403);
 const enrolled=await(await call(tokens.a,{...data,legacyKey:legacy.recovery},{...opt,query:"?action=key"})).json();assert.equal(enrolled.managedKey,legacy.recovery);
 const after=await(await call(tokens.a,null,{...opt,query:"?parts=wallets"})).json();assert.deepEqual(after.records,[root]);
 assert.equal((await(await call(tokens.a,null,opt)).json()).managedKey,legacy.recovery);
 const del=await(await call(tokens.a,{expectedOwner:owner,expectedGeneration:0,expectedVersion:1,password,confirmation:"HAPUS DATA"},{...opt,query:"?action=delete"})).json();assert.equal(del.deleted,true);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM private_vault_keys WHERE owner=?").get(owner).n,0);
});

test("explicit household delegation shares only the selected owner and blocks destructive actions",async()=>{
 const resident="account:user:a",actor="account:superadmin",member="fixture-member";
 const token="c".repeat(64),unlinked="d".repeat(64);
 const {newKey,sealPart}=await import("../../pribadi/vault.mjs"),key=await newKey(true);
 const access={...env,PERSONAL_FINANCE_ALLOWED_OWNERS:"@warga",PERSONAL_KEY_MASTER:"test-master-secret-"+"x".repeat(48)};
 db.prepare("DELETE FROM private_vault_parts WHERE owner=?").run(resident);db.prepare("DELETE FROM private_vault_keys WHERE owner=?").run(resident);db.prepare("DELETE FROM private_vault_state WHERE owner=?").run(resident);
 db.prepare("UPDATE private_vault_state SET version=0 WHERE owner='system:private-quota:v1'").run();
 const root={part:"wallets",revision:1,...await sealPart(key.key,resident,"wallets",1,{version:2,wallets:[]})};
 db.prepare("INSERT INTO private_vault_state(owner,version) VALUES(?,1)").run(resident);
 db.prepare("INSERT INTO private_vault_parts(owner,part,revision,iv,ciphertext) VALUES(?,?,?,?,?)").run(resident,root.part,root.revision,root.iv,root.ciphertext);
 assert.equal((await call(tokens.a,{expectedOwner:resident,expectedGeneration:0,expectedVersion:1,legacyKey:key.recovery},{env:access,query:"?action=key"})).status,200);
 let active=true;
 const linkAuth={prepare(sql){return {bind(...args){return {first:async()=>{
  if(sql.startsWith("SELECT a.id,a.member_id,a.role,a.status,m.display_name FROM accounts"))return active&&args[0]==="user:a"&&args[1]===member?{id:"user:a",member_id:member,role:"anggota",status:"aktif",display_name:"Fixture"}:null;
  if(args[0]===digest(token))return {id:actor,role:"superadmin",status:"aktif"};
  if(args[0]===digest(unlinked))return {id:"other-admin",role:"superadmin",status:"aktif"};
  return accounts.get(args[0])||null
 }}}}}};
 const linked={...access,DB:linkAuth,PERSONAL_FINANCE_SHARED_OWNER:JSON.stringify({actor,target:"user:a",member})};
 const opts={env:linked};
 const manifest=await(await call(token,null,opts)).json();assert.equal(manifest.owner,resident);assert.equal(manifest.delegated,true);assert.equal(manifest.managedKey,key.recovery);
 const original=await(await call(tokens.a,null,opts)).json();assert.equal(original.owner,resident);assert.equal(original.managedKey,manifest.managedKey);
 assert.equal((await(await call(unlinked,null,{...opts,query:"?check=1&owner="+resident})).json()).owner,"account:other-admin");
 assert.equal((await call(token,{expectedOwner:resident,expectedVersion:1,expectedGeneration:0,password,confirmation:"HAPUS DATA"},{...opts,query:"?action=delete"})).status,403);
 assert.equal((await call(token,{expectedOwner:resident,expectedVersion:1,expectedGeneration:0,legacyKey:null},{...opts,query:"?action=key"})).status,403);
 assert.equal((await call(token,{expectedOwner:resident,expectedVersion:1,expectedGeneration:0,password,records:[]},{...opts,query:"?action=restore"})).status,403);
 const saved=await sealPart(key.key,resident,"wallets",2,{version:2,wallets:[]});
 assert.equal((await call(token,{expectedOwner:resident,expectedVersion:1,expectedGeneration:0,expectedRevision:1,part:"wallets",...saved},opts)).status,200);
 assert.equal((await(await call(tokens.a,null,{...opts,query:"?check=1"})).json()).version,2);
 active=false;assert.equal((await call(token,null,opts)).status,403);
 assert.equal((await call(tokens.a,null,opts)).status,200);
});

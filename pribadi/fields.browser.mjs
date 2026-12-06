import {chromium} from "playwright-core";
import {existsSync,readFileSync,mkdirSync} from "node:fs";
import {verifyBackup} from "./backup.mjs";
import {upcomingBills} from "./bills.mjs";
import {addMonths} from "./routine.mjs";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {resolve,extname} from "node:path";
import {newKey,sealPart,ledgerPart,emptyLedger,openPart} from "./vault.mjs";
const root=resolve("pribadi");const screenshots=process.env.F4_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
const server=createServer((req,res)=>{
 const urlPath=new URL(req.url,"http://localhost").pathname;
 const shared=["/portal-live/site-dialog.js","/portal-live/pdf-export.js","/portal-live/vendor/html2pdf-0.12.1.bundle.min.js"].includes(urlPath);
 const path=shared?resolve("."+urlPath):resolve(root,"."+urlPath.replace(/^\/pribadi/,""));
 const file=path===root?root+"/index.html":path;
 if((!shared&&!file.startsWith(root+"/"))||!existsSync(file)){res.writeHead(404);res.end();return}
 const types={".html":"text/html",".css":"text/css",".mjs":"text/javascript",".svg":"image/svg+xml",".js":"text/javascript"};
 res.writeHead(200,{"Content-Type":types[extname(file)]||"text/plain"});res.end(readFileSync(file));
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync),args:["--no-sandbox"]});
try{
 // Initial loading must show shimmer without the obsolete navbar, even before the module starts.
 for(const width of [390,1366]){
  const loading=await browser.newPage({viewport:{width,height:800}});
  await loading.route("**/personal.mjs?*",route=>route.abort());
  await loading.goto(origin+"/pribadi/");
  assert.equal(await loading.locator("header").isVisible(),false);
  assert.equal(await loading.locator("#dock").isVisible(),false);
  assert.equal(await loading.locator(".personal-skeleton").isVisible(),true);
  assert.equal(await loading.locator(".personal-skeleton i").first().evaluate(el=>getComputedStyle(el).animationName),"personal-shimmer");
  await loading.close()
 }
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()),month=today.slice(0,7);
 const owner="account:browser-fixture",generated=await newKey(),fixture={...emptyLedger(),wallets:[{id:"bank",name:"Rekening bank utama dengan nama panjang",opening:5000000,kind:"bank",primary:true,icon:"bank",color:"blue"},{id:"cash",name:"Tunai",opening:200000,kind:"cash"},{id:"goal",name:"Dana darurat",opening:500000,kind:"savings"}],transactions:[{id:"t1",date:today,type:"expense",wallet:"bank",amount:350000,category:"Belanja",note:"Contoh pengeluaran",priority:"need"},{id:"t2",date:today,type:"income",wallet:"bank",amount:1000000,category:"Gaji",note:""}],budgets:[{id:"b",month,category:"Belanja",limit:900000}],goals:[{id:"g",name:"Dana darurat",wallet:"goal",target:2000000,deadline:null}],wealth:[{id:"d",kind:"debt",name:"Utang contoh",value:300000,asOf:today,due:today,note:""}]};
 const initial=new Map();for(const part of ["wallets",month])initial.set(part,{part,revision:1,...await sealPart(generated.key,owner,part,1,ledgerPart(fixture,part))});
 {
  const page=await browser.newPage({viewport:{width:390,height:800}}),errors=[];let version=0,downloads=0;const posts=[],records=new Map(),owner="account:new-fixture";const accountKey=await newKey(true);let enrolled=false,offline=false,heldManifest=null;
  page.on("pageerror",e=>errors.push(e.message));page.on("download",()=>downloads++);
  const accountRoute=async route=>{
   const req=route.request(),url=new URL(req.url()),headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"content-type"};
   const send=(status,data)=>route.fulfill({status,contentType:"application/json",headers,body:JSON.stringify(data)});
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
   if(url.pathname==="/api/v2/auth/session")return send(200,{ok:true,account:{id:owner.split(":")[1],role:"anggota",displayName:"Heri Juwandi"}});if(url.pathname==="/api/member/avatar")return route.fulfill({status:404,headers});
   const state=()=>({ok:true,owner,generation:0,version});
   if(offline)return send(503,{error:"Koneksi uji"});
   if(req.method()==="POST"){const p=req.postDataJSON();assert.equal(p.expectedOwner,owner);if(p.expectedVersion!==version)return send(409,{error:"Data berubah"});if(url.searchParams.get("action")==="key"){assert.equal(p.legacyKey,null);enrolled=true;return send(200,{...state(),managedKey:accountKey.recovery})}const record={part:p.part,revision:p.expectedRevision+1,iv:p.iv,ciphertext:p.ciphertext};posts.push(record);records.set(p.part,record);version++;return send(200,{...state(),part:p.part,revision:record.revision})}
   if(url.searchParams.get("check")==="1")return send(200,state());
   if(url.searchParams.has("parts"))return send(200,{...state(),records:url.searchParams.get("parts").split(",").map(p=>records.get(p))});
   if(heldManifest)await heldManifest;
   return send(200,{...state(),keyMode:enrolled?"managed":"empty",...(enrolled?{managedKey:accountKey.recovery}:{}),parts:[...records.values()].map(({part,revision})=>({part,revision}))});
  };await page.route("https://api.flamboyan4.web.id/**",accountRoute);
  await page.goto(origin+"/pribadi/");await page.locator("#dock").waitFor({state:"visible",timeout:15000});assert.equal(posts.length,0);assert.equal(downloads,0);
  assert.match(await page.locator("#home-wallets").innerText(),/Tunai/);assert.equal(await page.locator("#home-spending-chart").getAttribute("data-state"),"empty");assert.equal(await page.locator("#home-transfer").isVisible(),false);assert.equal(await page.locator("#home-wallets .home-wallet-card").count(),1);assert.equal(await page.locator("#home-wallet-controls").isVisible(),false);assert.match(await page.locator("#home-wallets").innerText(),/••/);assert.match(await page.locator("#home-plan-preview").innerText(),/Belum ada anggaran/);assert.match(await page.locator("#home-plan-preview").innerText(),/Belum ada target/);
  // Pull-to-refresh must show the same shimmer shell as first entry, with no stale navbar or spinner.
  let releaseManifest;heldManifest=new Promise(resolve=>{releaseManifest=resolve});
  try{
   const navigated=page.waitForEvent("framenavigated",{predicate:f=>f===page.mainFrame()});
   await page.evaluate(()=>{
    const root=document.querySelector("body>main");root.scrollTop=0;
    const touch=y=>new Touch({identifier:71,target:root,clientX:100,clientY:y});
    for(const [type,y,ended] of [["touchstart",100,false],["touchmove",210,false],["touchend",210,true]]){
     const t=touch(y);root.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:ended?[]:[t],targetTouches:ended?[]:[t],changedTouches:[t]}))
    }
   });
   await navigated;
   await page.waitForFunction(()=>document.querySelector("#statement-preset")?.classList.contains("field-native"));
   assert.equal(await page.locator(".personal-skeleton").isVisible(),true);
   assert.equal(await page.locator(".personal-skeleton i").first().evaluate(el=>getComputedStyle(el).animationName),"personal-shimmer");
   assert.equal(await page.locator("header").isVisible(),false);
   assert.equal(await page.locator("#dock").isVisible(),false);
   assert.equal(await page.locator("#f4-pull-refresh").isVisible(),false);
  }finally{releaseManifest();heldManifest=null}
  await page.locator("#dock").waitFor({state:"visible",timeout:15000});
  assert.equal(await page.locator(".personal-skeleton").isVisible(),false);
  assert.equal(await page.locator("header").isVisible(),true);
  assert.equal(posts.length,0);
  console.log("MOBILE_PULL_RELOAD_SHIMMER_OK");await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator('[data-action="income"]').click();assert.equal(await page.locator('#transaction-form select[name="wallet"]').inputValue(),"cash");assert.equal(await page.locator("#entry-wallet .field-trigger").isVisible(),false);assert.equal(await page.locator("#entry-wallet").isVisible(),true);assert.equal(await page.locator("#entry-wallet .field-fixed").isVisible(),true);assert.equal(await page.locator("#entry-wallet .field-fixed span").innerText(),"Tunai");assert.equal(await page.locator("#entry-wallet .field-fixed svg").count(),1);assert.deepEqual(await page.evaluate(()=>{const w=document.querySelector("#entry-wallet .field-fixed").getBoundingClientRect(),d=document.querySelector(".entry-date .field-trigger").getBoundingClientRect(),r=document.querySelector("#entry-details").getBoundingClientRect();return {sameRow:Math.abs(w.top-d.top)<2,sameWidth:Math.abs(w.width-d.width)<2,sameHeight:Math.abs(w.height-d.height)<2,detailsBelow:r.top>=Math.max(w.bottom,d.bottom)}}),{sameRow:true,sameWidth:true,sameHeight:true,detailsBelow:true});assert.equal(await page.locator("#entry-wallet-context").count(),0);assert.equal(await page.locator("#category-manage").count(),0);assert.equal(await page.locator('[data-entry-type="transfer"]').count(),0);assert.equal(await page.locator(".transaction-switch").isVisible(),true);
  await page.locator('#transaction-form input[name="amount"]').fill("25000");await chooseCategory(page,"Uji awal");
  await page.locator('#entry-save').click();await page.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"));
  assert.deepEqual(posts.map(x=>x.part),["wallets",month]);assert.equal(downloads,0);
  await page.reload();await page.locator("#dock").waitFor({state:"visible",timeout:15000});assert.equal(posts.length,2);assert.match(await page.locator("#recent").innerText(),/Uji awal/);
  await page.evaluate(async()=>{const m=await import("/pribadi/vault.mjs");await m.deviceKey("account:new-fixture|0",null);await m.cachedParts("account:new-fixture|0",null)});
  await page.reload();await page.locator("#dock").waitFor({state:"visible",timeout:15000});assert.match(await page.locator("#recent").innerText(),/Uji awal/);
  await page.locator('[data-nav="settings"]').click();assert.equal(await page.locator("#backup-options").isVisible(),false);assert.equal(await page.locator("#legacy-security").isVisible(),false);assert.equal(await page.locator("#export-personal").isVisible(),true);
  assert.equal((await openPart(accountKey.key,owner,posts[1])).transactions[0].amount,25000);assert.equal(downloads,0);
  const second=await browser.newPage({viewport:{width:1366,height:800},reducedMotion:"reduce"});second.on("pageerror",e=>errors.push(e.message));await second.route("https://api.flamboyan4.web.id/**",accountRoute);
  await second.goto(origin+"/pribadi/");await second.locator("#dock").waitFor({state:"visible",timeout:15000});assert.match(await second.locator("#recent").innerText(),/Uji awal/);
  await second.locator('[data-action="income"]').click();await second.locator('#transaction-form input[name="amount"]').fill("15000");await chooseCategory(second,"Dari PC");await second.locator('#entry-save').click();await second.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"));
  await page.locator("#refresh-data").click();await page.waitForFunction(()=>document.querySelector("#backup-status").textContent.includes("sudah diperbarui"));
  assert.equal(await page.locator("#dock").isVisible(),true);assert.equal(await page.locator('[data-nav="settings"]').getAttribute("aria-current"),"page");
  await page.locator('[data-nav="home"]').click();assert.match(await page.locator("#recent").innerText(),/Dari PC/);
  await page.locator("#privacy").click();assert.match(await page.locator("#total").innerText(),/40\.000/);
  assert.equal(posts.length,3);
  // A third entry begins on phone while PC writes a competing transaction.
  await page.locator('[data-action="income"]').click();await page.locator('#transaction-form input[name="amount"]').fill("7000");await chooseCategory(page,"Draf HP");
  await second.locator('#transaction-form input[name="amount"]').fill("5000");await chooseCategory(second,"PC kedua");await second.locator('#entry-save').click();await second.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"));
  await page.locator('#entry-save').click();
  await page.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("belum disimpan"));await page.waitForFunction(()=>document.querySelector("#sync-state").textContent==="Catatan sudah tersinkron");
  assert.equal(await page.locator('#transaction-form input[name="amount"]').inputValue(),"7.000");assert.equal(await page.locator('#transaction-form select[name="category"]').inputValue(),"Draf HP");assert.equal(await page.locator("#dock").isVisible(),true);
  await page.locator('#entry-save').click();await page.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"));
  assert.equal(posts.length,5);
  // Returning online and foreground refresh automatically, without manual sync or navigation.
  offline=true;await second.evaluate(()=>window.dispatchEvent(new Event("online")));await second.locator("#sync-notice").waitFor({state:"visible"});
  offline=false;await second.evaluate(()=>window.dispatchEvent(new Event("online")));await second.locator("#sync-notice").waitFor({state:"hidden"});
  await second.locator('[data-nav="home"]').click();assert.match(await second.locator("#recent").innerText(),/Draf HP/);
  await second.locator("#privacy").click();assert.match(await second.locator("#total").innerText(),/52\.000/);
  await page.locator("#reminder-bell").click();assert.equal(await page.locator("#reminder-form").isVisible(),false);await page.locator("#reminder-add").click();
  await page.locator('#reminder-form input[name="category"]').fill("Internet bulanan");await page.locator('#reminder-form input[name="amount"]').fill("150000");const due=await page.locator('#reminder-form input[name="due"]').inputValue();assert.equal(due,addMonths(today,1));
  await page.locator('#reminder-form button[type="submit"]').click();await page.waitForFunction(()=>document.querySelector("#reminder-status").textContent.includes("tersimpan"));assert.match(await page.locator("#reminder-list").innerText(),/Internet bulanan/);assert.match(await page.locator("#reminder-list").innerText(),/Bulan depan/);assert.equal(posts.length,6);
  const savedRoot=await openPart(accountKey.key,owner,posts.at(-1));const bill=savedRoot.templates.find(t=>t.category==="Internet bulanan");assert.equal(bill.firstDue,due);assert.equal(bill.interval,1);
  assert.equal(upcomingBills([bill],[],today).length,1);assert.equal(upcomingBills([bill],[{type:"expense",templateId:bill.id,routineDue:due,date:today}],today).length,0);
  await page.locator("#reminder-close").click();await second.evaluate(()=>window.dispatchEvent(new Event("online")));await second.waitForFunction(()=>document.querySelector("#reminder-home-text").textContent.includes("bulan depan"));await second.locator("#reminder-bell").click();assert.match(await second.locator("#reminder-list").innerText(),/Internet bulanan/);await second.locator(".reminder-item").filter({hasText:"Internet bulanan"}).click();assert.equal(await second.locator('#transaction-form input[name="amount"]').inputValue(),"150.000");assert.equal(posts.length,6);assert.match(await second.locator("#template-context").innerText(),/Bayar tagihan periode/);
  assert.deepEqual(errors,[]);await second.close();await page.close();console.log("TWO_BROWSER_CONTEXTS_ONE_ACCOUNT_SYNC_OK; CONFLICT_DRAFT_AND_RECONNECT_OK; MONTHLY_REMINDER_SYNC_OK");
  console.log("FIRST_OPEN_NO_ACTIVATION_NO_DOWNLOAD_OK");
 }
 async function acceptConfirmation(page,label="Lanjutkan"){
  const d=page.locator("dialog.f4-site-dialog[open]");await d.waitFor({state:"visible"});
  await d.getByRole("button",{name:label,exact:true}).click();await d.waitFor({state:"hidden"});
 }
 async function closeOutside(page,id,dirty=false){
  const d=page.locator("#"+id);await d.waitFor({state:"visible"});
  await page.mouse.click(3,3);if(dirty)await acceptConfirmation(page,"Tutup");await d.waitFor({state:"hidden",timeout:5000});
 }
 async function chooseCategory(page,name){await page.locator("#entry-category .field-trigger").click();const existing=page.locator("#entry-category .field-option").filter({hasText:new RegExp("^"+name+"$")});if(await existing.count())await existing.click();else{await page.locator("#entry-category .field-option").filter({hasText:"+ Tambah kategori"}).click();await page.locator('#category-form input[name="name"]').fill(name);await page.locator('#category-form button[type="submit"]').click();}}
// Geometry sweep: actual page markup, independent of live sessions and data.
for(const [width,height] of [[320,580],[360,640],[390,800],[768,800],[1366,768]]){
 const audit=await browser.newPage({viewport:{width,height},hasTouch:width<768,reducedMotion:"reduce"});
 await audit.route("**/personal.mjs?*",route=>route.abort());
 await audit.goto(origin+"/pribadi/");
 const selectors=await audit.evaluate(async()=>{
  const m=await import("/pribadi/fields.mjs?v=20261206-mobile-sheet-v43");m.installFields();
  document.body.removeAttribute("data-personal-loading");
  document.querySelector("#gate").hidden=true;document.querySelector("#app").hidden=false;
  return [...document.querySelectorAll("select,input[type=date],input[type=month]")].map((el,i)=>{el.dataset.auditIndex=String(i);return i})
 });
 assert.equal(selectors.length,31);let opened=0;
 for(const i of selectors){
  await audit.evaluate(async i=>{
   const m=await import("/pribadi/fields.mjs?v=20261206-mobile-sheet-v43");m.closeFields();
   for(const d of document.querySelectorAll("dialog[open]"))d.close();
   const n=document.querySelector('[data-audit-index="'+i+'"]'),panel=n.closest("[data-panel]");
   for(const p of document.querySelectorAll("[data-panel]"))p.hidden=!!panel&&p!==panel;
   for(let p=n;p&&p!==document.body;p=p.parentElement){p.hidden=false;if(p.tagName==="DETAILS")p.open=true}
   n.disabled=false;
   if(n.tagName==="SELECT"){if(n.options.length<2)n.replaceChildren(...Array.from({length:12},(_,k)=>new Option("Pilihan "+k+" dengan nama cukup panjang",String(k+1))));if(!n.value)n.value=[...n.options].find(o=>!o.disabled&&o.value)?.value||""}
   if(n.type==="date")n.value="2026-12-06";if(n.type==="month")n.value="2026-12";
   m.refreshFields();const d=n.closest("dialog");if(d&&!d.open)d.showModal();
  },i);
  const trigger=audit.locator('[data-audit-index="'+i+'"] + .field-trigger');
  assert.equal(await trigger.isVisible(),true,"picker "+i+" at "+width);
  await trigger.scrollIntoViewIfNeeded();await trigger.click();
  const result=await audit.evaluate(i=>{
   const n=document.querySelector('[data-audit-index="'+i+'"]'),p=n.parentElement.querySelector(".field-pop"),r=p.getBoundingClientRect(),a=n.parentElement.querySelector(".field-trigger").getBoundingClientRect();
   const hit=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,22));
   return {field:n.name||n.id,open:!p.hidden,fit:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,anchored:Math.min(Math.abs(r.top-a.bottom),Math.abs(r.bottom-a.top))<=8,visible:r.height>=28,unclipped:!!hit&&p.contains(hit),options:p.querySelectorAll("button").length}
  },i);
  assert.ok(result.open&&result.fit&&result.anchored&&result.visible&&result.unclipped&&result.options>0,JSON.stringify({width,height,...result}));opened++;
  await audit.keyboard.press("Escape");
 }
 await audit.close();console.log("ALL_PICKER_BOUNDS_OK",width,height,opened);
}
for(const width of [390,768,1366]){
  const page=await browser.newPage({viewport:{width,height:800},reducedMotion:"reduce"}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("dialog",dialog=>{errors.push("Unexpected native dialog: "+dialog.type());void dialog.dismiss()});
  let ready=false,version=2;const records=new Map(initial),posts=[];
  await page.route("https://api.flamboyan4.web.id/**",async route=>{
   const req=route.request(),url=new URL(req.url()),headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"content-type"};
   const send=(status,data)=>route.fulfill({status,contentType:"application/json",headers,body:JSON.stringify(data)});
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
   if(url.pathname==="/api/v2/auth/session")return send(200,{ok:true,account:{id:owner.split(":")[1],role:"anggota",displayName:"Heri Juwandi"}});if(url.pathname==="/api/member/avatar")return route.fulfill({status:404,headers});
   if(!ready)return send(401,{error:"Fixture only"});
   if(url.pathname!=="/api/v2/personal/vault")return send(404,{error:"Fixture only"});
   const state=()=>({ok:true,owner,generation:0,version});
   if(req.method()==="POST"){const p=req.postDataJSON();assert.equal(p.expectedOwner,owner);assert.equal(p.expectedGeneration,0);assert.equal(p.expectedVersion,version);assert.equal(p.expectedRevision,records.get(p.part)?.revision||0);const record={part:p.part,revision:p.expectedRevision+1,iv:p.iv,ciphertext:p.ciphertext};await openPart(generated.key,owner,record);records.set(p.part,record);posts.push(record);version++;return send(200,{...state(),part:p.part,revision:record.revision})}
   if(url.searchParams.get("check")==="1")return send(200,state());
   if(url.searchParams.has("parts"))return send(200,{...state(),records:url.searchParams.get("parts").split(",").map(p=>records.get(p))});
   return send(200,{...state(),parts:[...records.values()].map(({part,revision})=>({part,revision}))});
  });
  await page.goto(origin+"/pribadi/");
  await page.waitForFunction(()=>document.querySelector("#statement-preset")?.classList.contains("field-native"));
  // Display the actual markup with mock values only; never log in or write production.
  await page.evaluate(()=>{document.querySelector("#app").hidden=false;document.querySelector("#gate").hidden=true;document.querySelectorAll("[data-panel]").forEach(x=>x.hidden=x.dataset.panel!=="reports");document.querySelector("#statement-from-label").hidden=false;document.querySelector("#statement-to-label").hidden=false;document.querySelector("#statement-from").value="2026-12-01";document.querySelector("#statement-to").value="2026-12-05";});
  await page.evaluate(async()=>{const m=await import("/pribadi/fields.mjs?v=20261206-mobile-sheet-v43");m.refreshFields()});
  const date=page.locator("#statement-from-label .field-trigger");
  assert.equal(await date.count(),1);assert.equal(await date.innerText(),"1 Des 2026");
  await date.click();
  await page.locator("#statement-from-label .field-calendar .field-option").filter({hasText:/^3$/}).click();
  assert.equal(await page.locator("#statement-from").inputValue(),"2026-12-03");
  const preset=page.locator("#statement-preset + .field-trigger");
  await preset.click();
  await page.locator(".field-options:visible .field-option").filter({hasText:"Bulan lalu"}).click();
  assert.equal(await page.locator("#statement-preset").inputValue(),"previous");
  await page.evaluate(async()=>{const m=await import("/pribadi/fields.mjs?v=20261206-mobile-sheet-v43");document.querySelector("#statement-from-label").hidden=false;m.refreshFields()});
  const dims=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth,fields:[...document.querySelectorAll(".field-trigger")].filter(x=>x.getClientRects().length).map(x=>({font:getComputedStyle(x).fontSize,nowrap:getComputedStyle(x).whiteSpace,height:x.getBoundingClientRect().height}))}));
  assert.ok(dims.body<=dims.viewport+1,JSON.stringify(dims));
  assert.ok(dims.fields.length>=2);
  assert.ok(dims.fields.every(x=>x.font==="16px"&&x.nowrap==="nowrap"&&x.height>=44),JSON.stringify(dims));
  await page.evaluate(async({owner,recovery})=>{const m=await import("/pribadi/vault.mjs");await m.deviceKey(owner+"|0",await m.importKey(recovery))},{owner,recovery:generated.recovery});
  ready=true;await page.reload();
  await page.locator("#dock").waitFor({state:"visible",timeout:15000});
  assert.match(await page.locator("#total").innerText(),/••/);
  // Responsive shell and browser visibility lifecycle: no DOM replacement or hidden shell.
  const shell=await page.evaluate(()=>{const dock=document.querySelector("#dock"),privacy=document.querySelector("#privacy"),balance=document.querySelector(".balance");return {direction:getComputedStyle(dock).flexDirection,privacyInBalance:balance.contains(privacy),headingHidden:document.querySelector("#page-heading").hidden}});
  assert.equal(shell.direction,width>=1024?"column":"row");assert.equal(shell.privacyInBalance,true);assert.equal(await page.locator("#balance-privacy").evaluate(el=>el.parentElement.className),width<1024?"balance-top":"balance-amount");assert.equal(shell.headingHidden,true);
  await page.evaluate(()=>{window.__spaRefs=[document.querySelector("header"),document.querySelector("#dock"),document.querySelector("#recent").firstChild,document.querySelector("#transaction-form select[name=wallet]").options[0],document.querySelector("#wallets").firstChild]});await page.locator('[data-nav="wallets"]').click();assert.equal(await page.locator("#privacy").isVisible(),false);assert.equal(await page.locator("#page-heading").isVisible(),false);assert.match(await page.locator("#wallet-total").innerText(),/6\.350\.000/);await page.locator('[data-nav="home"]').click();assert.match(await page.locator("#total").innerText(),/••/);assert.match(await page.locator("#dashboard-period").innerText(),/^Arus kas · /);assert.equal(await page.evaluate(()=>window.__spaRefs.every((el,i)=>el===[document.querySelector("header"),document.querySelector("#dock"),document.querySelector("#recent").firstChild,document.querySelector("#transaction-form select[name=wallet]").options[0],document.querySelector("#wallets").firstChild][i])),true);assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector("#dock button")).webkitTapHighlightColor),"rgba(0, 0, 0, 0)");
  const switched=await page.evaluate(()=>{const app=document.querySelector("#app"),dock=document.querySelector("#dock"),recent=document.querySelector("#recent").firstChild;const own=Object.getOwnPropertyDescriptor(document,"hidden");try{Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"));const hidden=app.hidden||dock.hidden;Object.defineProperty(document,"hidden",{configurable:true,value:false});document.dispatchEvent(new Event("visibilitychange"));return {hidden,unchanged:recent===document.querySelector("#recent").firstChild,restored:!app.hidden&&!dock.hidden};}finally{if(own)Object.defineProperty(document,"hidden",own);else delete document.hidden;}});
  assert.deepEqual(switched,{hidden:false,unchanged:true,restored:true});
  await page.emulateMedia({media:"print"});assert.equal(await page.locator("#dock").isVisible(),false);await page.emulateMedia({media:"screen"});
  assert.equal(await page.locator("#home-spending-chart").getAttribute("data-state"),"masked");assert.equal(await page.locator("#home-plan-preview progress:visible").count(),0);await page.locator("#privacy").click();assert.match(await page.locator("#total").innerText(),/6\.350\.000/);assert.equal(await page.locator("#home-spending-chart").getAttribute("data-state"),"ready");assert.match(await page.locator("#home-spending-chart").innerText(),/Belanja/);assert.match(await page.locator("#home-spending-chart").innerText(),/350\.000/);assert.equal(await page.locator("#home-plan-preview progress:visible").count(),2);assert.match(await page.locator("#home-plan-preview").innerText(),/Dana darurat/);assert.match(await page.locator("#home-plan-preview").innerText(),/900\.000/);
  const fit=async label=>{const d=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth,fields:[...document.querySelectorAll(".field-trigger")].filter(x=>x.getClientRects().length).map(x=>({font:getComputedStyle(x).fontSize,nowrap:getComputedStyle(x).whiteSpace,height:x.getBoundingClientRect().height}))}));assert.ok(d.body<=d.viewport+1,label+JSON.stringify(d));assert.ok(d.fields.every(x=>x.font==="16px"&&x.nowrap==="nowrap"&&x.height>=44),label+JSON.stringify(d))};
  const snap=async name=>{if(screenshots)await page.screenshot({path:screenshots+"/"+width+"-"+name+".png",fullPage:true,animations:"disabled"})};
  await fit("home");assert.equal(await page.locator("#home-wallets .home-wallet-card").count(),3);const desktop=width>=1280;assert.equal(await page.locator("#home-wallet-controls").isVisible(),!desktop);const slider=await page.evaluate(()=>{const track=document.querySelector("#home-wallets"),cards=[...track.children],rects=cards.map(c=>c.getBoundingClientRect());return {singleRow:rects.every(r=>Math.abs(r.top-rects[0].top)<2),overflow:track.scrollWidth>track.clientWidth+2}});assert.deepEqual(slider,{singleRow:true,overflow:!desktop});if(!desktop){await page.locator("#home-wallet-next").click();await page.waitForFunction(()=>document.querySelector("#home-wallets").scrollLeft>10);await page.waitForFunction(()=>document.querySelector("#home-wallet-next").disabled);await page.locator("#home-wallet-prev").click();await page.waitForFunction(()=>document.querySelector("#home-wallet-prev").disabled)}else{assert.deepEqual(await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),w=r(".home-wallets"),p=r(".home-planning"),t=r(".home-recent"),s=r(".home-spending"),same=(a,b)=>Math.abs(a-b)<2;return {topAligned:same(w.top,p.top),bottomAligned:same(w.bottom,p.bottom),secondRowAligned:same(t.top,s.top)&&same(t.bottom,s.bottom),walletLeft:same(w.left,t.left),planRight:same(p.left,s.left),threeVisible:[...document.querySelectorAll(".home-wallet-card")].every(c=>c.getBoundingClientRect().right<=r("#home-wallets").right+1)} }),{topAligned:true,bottomAligned:true,secondRowAligned:true,walletLeft:true,planRight:true,threeVisible:true})}assert.equal(await page.locator("#home-wallets .home-wallet-card").evaluateAll(els=>new Set(els.map(el=>getComputedStyle(el).backgroundColor)).size),3);assert.ok(await page.evaluate(()=>document.querySelector(".dashboard-side").previousElementSibling.matches(".quick-actions")));if(width<1024){const result=await page.evaluate(()=>{const main=document.querySelector("body>main"),header=document.querySelector("header"),dock=document.querySelector("#dock"),before=[header.getBoundingClientRect().top,dock.getBoundingClientRect().top];main.scrollTop=500;const out={scroll:main.scrollTop,documentScroll:document.scrollingElement.scrollTop,overscroll:getComputedStyle(main).overscrollBehaviorY,root:getComputedStyle(document.documentElement).overscrollBehaviorY,stable:before.every((v,i)=>v===[header.getBoundingClientRect().top,dock.getBoundingClientRect().top][i])};main.scrollTop=0;return out});assert.ok(result.scroll>0);assert.equal(result.documentScroll,0);assert.equal(result.overscroll,"contain");assert.equal(result.root,"none");assert.equal(result.stable,true)}assert.equal(await page.locator("#dashboard .actions button:visible").count(),4);await page.waitForFunction(expected=>getComputedStyle(document.querySelector("header")).backgroundColor===expected,width<1024?"rgb(8, 126, 139)":"rgb(255, 255, 255)");
  if(width<1024){
   assert.equal(await page.locator("#personal-sidebar-toggle").isVisible(),false);assert.equal(await page.locator(".personal-sidebar-brand").isVisible(),false);
   await page.evaluate(()=>{const main=document.querySelector("body>main");main.scrollTop=500});
   await page.waitForFunction(()=>getComputedStyle(document.querySelector("header")).backgroundColor==="rgb(255, 255, 255)");
   await page.evaluate(()=>{document.querySelector("body>main").scrollTop=0});
   await page.waitForFunction(()=>getComputedStyle(document.querySelector("header")).backgroundColor==="rgb(8, 126, 139)");
  }else{
   const toggle=page.locator("#personal-sidebar-toggle");
   assert.equal(await toggle.isVisible(),true);assert.equal(await page.locator(".personal-sidebar-brand").isVisible(),true);
   if(await toggle.getAttribute("aria-expanded")==="true")await toggle.click();
   await page.waitForFunction(()=>Math.abs(document.querySelector("#dock").getBoundingClientRect().width-72)<1);
   assert.equal(await page.locator('[data-nav="home"] .dock-label').isVisible(),false);assert.equal(await page.locator(".personal-sidebar-brand-copy").isVisible(),false);await page.locator('[data-nav="home"]').hover();await page.locator("#personal-sidebar-tooltip").waitFor({state:"visible"});assert.equal(await page.locator("#personal-sidebar-tooltip").innerText(),"Beranda");
   await toggle.click();
   await page.waitForFunction(()=>Math.abs(document.querySelector("#dock").getBoundingClientRect().width-226)<1);
   assert.equal(await page.locator('[data-nav="home"] .dock-label').isVisible(),true);assert.equal(await page.locator(".personal-sidebar-brand-copy strong").innerText(),"Keuanganku");assert.equal(await page.locator(".personal-sidebar-brand-copy").isVisible(),true);assert.equal(await toggle.evaluate(el=>getComputedStyle(el).position),"absolute");
   assert.equal(await page.evaluate(()=>localStorage.getItem("f4-premium-sidebar-mode")),"expanded");
   assert.ok(await page.evaluate(()=>{const main=document.querySelector("body>main"),style=getComputedStyle(main);return main.clientWidth<=1040&&style.paddingLeft==="16px"&&style.paddingRight==="16px"&&style.paddingTop==="10px"}));
   await toggle.click();await page.waitForFunction(()=>Math.abs(document.querySelector("#dock").getBoundingClientRect().width-72)<1);
  }assert.equal(await page.locator("#dashboard .balance").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(8, 126, 139)");if(width<1024){const order=await page.evaluate(()=>[".quick-actions","#reminder-home",".free-overview",".home-wallets",".home-spending",".home-recent",".home-planning"].map(s=>document.querySelector(s).getBoundingClientRect().top));assert.ok(order.every((n,i)=>!i||n>=order[i-1]));assert.ok(order[3]>order[2])}await page.locator("#home-transfer").click();assert.equal(await page.locator("#transfer-dialog").isVisible(),true);await closeOutside(page,"transfer-dialog");await page.locator('[data-nav="home"]').click();await page.locator("#home-plan-action").click();assert.equal(await page.locator('[data-report-view="plan"]').getAttribute("aria-pressed"),"true");await page.locator('[data-nav="home"]').click();assert.equal(await page.locator("#reminder-bell").isVisible(),true);assert.equal(await page.locator("header a").count(),1);assert.equal(await page.locator("header a").getAttribute("href"),"/");assert.equal(await page.locator("header .portal,header .back").count(),0);await page.waitForFunction(()=>document.querySelector("#personal-greeting").textContent==="Halo, Pak Heri");assert.equal(await page.locator("#personal-avatar-initials").innerText(),"HJ");assert.equal(await page.locator("header .personal-exit").getAttribute("aria-label"),"Kembali ke Portal Utama");assert.equal(await page.locator("header .personal-header-actions").locator("#reminder-bell").count(),1);await page.locator("#reminder-bell").click();assert.equal(await page.locator("#reminder-dialog").isVisible(),true);await page.locator("#reminder-add").click();assert.equal(await page.locator("#reminder-form").isVisible(),true);assert.ok((await page.locator('#reminder-form input[name="due"]').inputValue())>today);assert.equal(await page.locator("#reminder-form .field-trigger").count(),3);await page.locator('#reminder-form input[name="due"] + .field-trigger').click();assert.equal(await page.locator("#reminder-form .field-calendar").isVisible(),true);await page.keyboard.press("Escape");await fit("reminder form");await page.locator("#reminder-close").click();await snap("home");await page.locator('[data-action="expense"]').click();
  assert.equal(await page.locator("#transaction-entry").isVisible(),true);assert.equal(await page.locator("[data-entry-type=expense]").getAttribute("aria-pressed"),"true");await page.locator("#transaction-form .amount-field label").click();assert.equal(await page.locator("#entry-amount").evaluate(el=>el===document.activeElement),true);await page.locator("#entry-amount").fill("123456");assert.equal(await page.locator("#entry-amount").inputValue(),"123.456");await chooseCategory(page,"Draf lama");await page.locator("#entry-details").click();await page.locator('#details-form input[name="note"]').fill("Catatan lama");await page.locator("#details-form button[type=submit]").click();await page.locator("[data-entry-type=income]").click();assert.equal(await page.locator("#entry-amount").inputValue(),"123.456");assert.equal(await page.locator('#transaction-form select[name="category"]').inputValue(),"");assert.equal(await page.locator('#transaction-form input[name="note"]').inputValue(),"");assert.equal(await page.locator('#transaction-form input[name="type"]').inputValue(),"income");await page.locator("[data-entry-type=expense]").click();
  assert.equal(await page.locator('#transaction-form select[name="wallet"]').inputValue(),"bank");
  await page.locator('#transaction-form input[name="amount"]').focus();assert.deepEqual(await page.locator("#entry-amount").evaluate(el=>({outline:getComputedStyle(el).outlineStyle,border:getComputedStyle(el).borderTopWidth,shadow:getComputedStyle(el).boxShadow})),{outline:"none",border:"0px",shadow:"none"});await page.locator('#transaction-form input[name="amount"]').fill("10000");
  assert.equal(await page.locator("#entry-wallet .field-trigger").isVisible(),true);assert.equal(await page.locator("#entry-wallet .field-fixed").isVisible(),false);const pair=await page.evaluate(()=>{const w=document.querySelector("#entry-wallet .field-trigger").getBoundingClientRect(),d=document.querySelector(".entry-date .field-trigger").getBoundingClientRect(),r=document.querySelector("#entry-details").getBoundingClientRect();return {sameRow:Math.abs(w.top-d.top)<2,sameWidth:Math.abs(w.width-d.width)<2,sameHeight:Math.abs(w.height-d.height)<2,detailsBelow:r.top>=Math.max(w.bottom,d.bottom)}});assert.deepEqual(pair,{sameRow:true,sameWidth:true,sameHeight:true,detailsBelow:true});
  await chooseCategory(page,"Uji lokal");await page.locator("#entry-details").click();await page.locator("#details-form button[type=submit]").click();await page.locator("#details-dialog").waitFor({state:"hidden"});await page.locator("#entry-details").click();assert.equal(await page.locator("#details-dialog .personal-sheet-handle").isVisible(),width<1024);if(width<1024){await page.waitForFunction(()=>{const d=document.querySelector("#details-dialog").getBoundingClientRect(),v=window.visualViewport;return Math.abs(d.bottom-(v?v.offsetTop+v.height:innerHeight))<2});assert.ok(await page.evaluate(()=>{const d=document.querySelector("#details-dialog"),r=d.getBoundingClientRect(),dock=document.querySelector("#dock").getBoundingClientRect();return r.top<dock.top&&r.bottom>=dock.bottom-1&&d.contains(document.elementFromPoint(innerWidth/2,innerHeight-2))}),"Mobile sheet covers bottom navigation");await page.locator("#details-dialog .personal-sheet-handle").click();assert.equal(await page.locator("#details-dialog").getAttribute("data-sheet-expanded"),"");await page.waitForFunction(()=>{const d=document.querySelector("#details-dialog").getBoundingClientRect(),v=window.visualViewport;return Math.abs(d.bottom-(v?v.offsetTop+v.height:innerHeight))<2});assert.ok(await page.evaluate(()=>{const d=document.querySelector("#details-dialog"),r=d.getBoundingClientRect(),dock=document.querySelector("#dock").getBoundingClientRect();return r.top<dock.top&&r.bottom>=dock.bottom-1&&d.contains(document.elementFromPoint(innerWidth/2,innerHeight-2))}),"Mobile sheet covers bottom navigation");await page.locator("#details-dialog .personal-sheet-handle").click()}await page.locator('#details-form input[name="productName"]').fill("Barang uji");await page.locator('#details-form [name="unit"] + .field-trigger').click();assert.ok(await page.evaluate(()=>{const p=document.querySelector("#details-form .field-pop:not([hidden])").getBoundingClientRect(),d=document.querySelector("#details-dialog").getBoundingClientRect();return p.top>=-1&&p.bottom<=innerHeight+1}));await page.locator('#details-form .field-option').filter({hasText:/^pcs$/}).click();await page.locator('#details-form input[name="note"]').fill("Keterangan berbeda");await page.locator("#details-form button[type=submit]").click();assert.equal(await page.locator("#entry-amount").inputValue(),"10.000");await snap("entry-filled");assert.equal(await page.locator("#entry-category").evaluate(el=>Math.round(el.getBoundingClientRect().width)),await page.locator("#entry-save").evaluate(el=>Math.round(el.getBoundingClientRect().width)));assert.equal(await page.locator("[data-entry-type=expense]").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(8, 126, 139)");await page.locator("#entry-category .field-trigger").click();await page.locator("#entry-category .field-option").filter({hasText:"Kelola kategori"}).click();assert.equal(await page.locator("#category-dialog").isVisible(),true);await closeOutside(page,"category-dialog");assert.equal(await page.locator('#transaction-form select[name="category"]').inputValue(),"Uji lokal");
  await page.locator('#entry-save').click();
  await page.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"),{},{timeout:15000});
  assert.equal(posts.length,1);const saved=await openPart(generated.key,owner,posts[0]);assert.equal(saved.transactions.some(t=>t.category==="Uji lokal"&&t.amount===10000&&t.note==="Keterangan berbeda"&&t.product?.quantity===1),true);
  await fit("entry");assert.equal(await page.locator("#privacy").isVisible(),false);assert.equal(await page.locator("#page-title").count(),0);assert.equal(await page.locator("#entry-optional,#purchase-details").count(),0);assert.equal(await page.locator(".transaction-switch").isVisible(),width<1024);assert.equal(await page.locator("#page-heading").isVisible(),false);assert.equal(await page.locator("[data-transaction-view=entry]").isVisible(),width<1024);assert.equal(await page.locator("[data-transaction-panel=history]").isVisible(),width>=1024);if(width>=1024){const rects=await page.evaluate(()=>["#transaction-entry","[data-transaction-panel=history]"].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top}}));assert.ok(rects[0].right<rects[1].left&&Math.abs(rects[0].top-rects[1].top)<2)}assert.ok(await page.locator('#transaction-form select[name="category"] option').filter({hasText:"Uji lokal"}).count());await snap("entry");if(width<1024)await page.locator('[data-transaction-view="history"]').click();
  await page.locator("#transactions .transaction-item summary").first().click();assert.equal(await page.locator("#transactions .transaction-item[open] .transaction-tools").isVisible(),true);await fit("history");
  const corrected=page.locator("#transactions .transaction-item").filter({hasText:"Uji lokal"});
  if(!(await corrected.locator("summary").evaluate(el=>el.parentElement.open)))await corrected.locator("summary").click();
  await corrected.getByRole("button",{name:"Koreksi transaksi",exact:true}).click();
  assert.equal(await page.locator("#correction-editor").evaluate(el=>el.matches(":modal")),true);await page.locator('#correction-form input[name="amount"]').fill("20000");await page.locator('#correction-form input[name="productName"]').fill("Layanan uji");await page.locator('#correction-form input[name="quantity"]').fill("2");
  await page.locator('#correction-form button[type="submit"]').click();await acceptConfirmation(page);
  await page.locator("#correction-editor").waitFor({state:"hidden"});
  assert.equal(posts.length,2);let current=await openPart(generated.key,owner,posts.at(-1));assert.equal(current.transactions.find(t=>t.category==="Uji lokal").amount,20000);assert.equal(current.transactions.find(t=>t.category==="Uji lokal").product.name,"Layanan uji");assert.equal(current.transactions.find(t=>t.category==="Uji lokal").product.quantity,2);
  assert.equal(await page.locator("#history-prev").isVisible(),false);assert.equal(await page.locator("#history-count").isVisible(),false);assert.deepEqual(await page.evaluate(()=>{const panel=document.querySelector("[data-transaction-panel=history]"),head=panel.querySelector(".history-heading").getBoundingClientRect(),search=panel.querySelector(".history-search").getBoundingClientRect(),star=document.querySelector("#history-favorites").getBoundingClientRect(),calendar=document.querySelector("#history-calendar").getBoundingClientRect();return {starInHeading:star.top>=head.top-1&&star.bottom<=head.bottom+1,calendarInHeading:calendar.top>=head.top-1&&calendar.bottom<=head.bottom+1,searchFull:Math.abs(search.width-head.width)<2,searchBelow:search.top>=head.bottom}}),{starInHeading:true,calendarInHeading:true,searchFull:true,searchBelow:true});await page.locator("#history-calendar").click();assert.equal(await page.locator("#history-period-dialog").isVisible(),true);await page.locator("#history-period-form button[type=submit]").click();assert.equal(await page.locator("#history-calendar").getAttribute("aria-pressed"),"true");assert.match(await page.locator("#transactions").innerText(),/Uji lokal/);await page.locator("#history-calendar").click();await page.locator("#history-period-clear").click();assert.equal(await page.locator("#history-calendar").getAttribute("aria-pressed"),"false");await snap("history");
  await corrected.getByRole("button",{name:"Tambahkan ke favorit",exact:true}).click();await page.waitForFunction(()=>document.querySelector("#message").textContent.includes("Ditambahkan ke Favorit"));assert.equal(posts.length,3);await page.locator("#history-favorites").click();await fit("favorites");assert.match(await page.locator("#transactions").innerText(),/Uji lokal/);assert.equal(await page.locator("#transactions .transaction-item").count(),1);assert.equal(await page.locator("[data-transaction-panel=routine]").count(),0);assert.equal(await corrected.getByRole("button",{name:"Lepas favorit",exact:true}).getAttribute("aria-pressed"),"true");await snap("favorites");
  await page.locator('[data-nav="wallets"]').click();await fit("wallets");assert.match(await page.locator("#wallet-count").innerText(),/dompet aktif/);assert.equal(await page.locator("#page-tabs button").count(),0);
  await snap("wallets");assert.equal(await page.locator("#wallets .wallet-row-action").count(),3);assert.equal(await page.locator("#wallets .wallet-tools").count(),0);assert.deepEqual(await page.evaluate(()=>{const a=document.querySelector("#wallet-transfer").getBoundingClientRect(),b=document.querySelector("#wallet-add").getBoundingClientRect(),h=document.querySelector(".wallet-list-heading").getBoundingClientRect();return {sameRow:Math.abs(a.top-b.top)<2,below:h.top>=a.bottom}}),{sameRow:true,below:true});await page.locator("#wallets .wallet-row-action").first().click();assert.equal(await page.locator("#wallet-actions-dialog").isVisible(),true);assert.equal(await page.locator("#wallet-action-list").getByRole("button",{name:"Ubah dompet"}).count(),1);await page.locator("#wallet-action-list").getByRole("button",{name:"Ubah dompet"}).click();assert.equal(await page.locator("#wallet-editor").isVisible(),true);assert.equal(await page.locator("#wallet-form [name=opening]").evaluate(el=>el.readOnly),true);await page.locator("#wallet-cancel").click();await page.locator("#wallet-transfer").click();assert.equal(await page.locator("#transfer-dialog").isVisible(),true);assert.equal(await page.evaluate(()=>{const v=document.querySelector("#transfer-form").elements;return [...v.target.options].some(o=>o.value===v.wallet.value)}),false);assert.deepEqual(await page.evaluate(()=>{
 const f=document.querySelector("#transfer-form"),pair=f.querySelector(".dialog-field-pair"),from=pair.children[0],to=pair.children[1],date=f.querySelector("[name=date]").closest(".field-wrap"),note=f.querySelector("[name=note]"),save=f.querySelector("button[type=submit]");
 const rect=x=>x.getBoundingClientRect(),p=rect(pair),r=rect(f),a=rect(from),b=rect(to),d=rect(date),n=rect(note),s=rect(save),same=(x,y)=>Math.abs(x-y)<2;
 return {fullPair:same(p.width,r.width),sameWalletWidth:same(a.width,b.width),sameWalletRow:same(a.top,b.top),dateFull:same(d.width,r.width)&&d.top>=p.bottom,noteFull:same(n.width,r.width)&&n.top>=d.bottom,saveFull:same(s.width,r.width)&&s.top>=n.bottom};
 }),{fullPair:true,sameWalletWidth:true,sameWalletRow:true,dateFull:true,noteFull:true,saveFull:true});await snap("transfer");await closeOutside(page,"transfer-dialog");await page.locator("#wallet-add").click();assert.equal(await page.locator("#wallet-editor").evaluate(el=>el.open),true);await fit("wallet form");await page.locator("#wallet-form [name=name]").click();assert.deepEqual(await page.locator("#wallet-form [name=name]").evaluate(el=>{const s=getComputedStyle(el);return {outline:s.outlineStyle,shadow:s.boxShadow,border:s.borderTopWidth}}),{outline:"none",shadow:"none",border:"1px"});await page.locator("#wallet-form [name=name]").fill("BCA Gaji");assert.equal(await page.locator("#wallet-brand-preview").getAttribute("data-brand"),"bca");assert.equal(await page.locator("#wallet-form [name=kind]").inputValue(),"bank");assert.equal(await page.locator("#wallet-preview-mark use").getAttribute("href"),"./wallet-brands.svg?v=20261206-wallet-popup-v33#bca");await page.locator("#wallet-form [name=name]").fill("GoPay");assert.equal(await page.locator("#wallet-brand-preview").getAttribute("data-brand"),"gopay");assert.equal(await page.locator("#wallet-form [name=kind]").inputValue(),"ewallet");await page.locator("#wallet-form [name=autoAppearance]").uncheck();assert.equal(await page.locator("#wallet-manual-appearance").isVisible(),true);assert.equal(await page.locator("#wallet-preview-mark use").count(),0);await page.locator("#wallet-form [name=autoAppearance]").check();await page.locator("#wallet-form [name=name]").fill("Dana darurat");await page.locator("#wallet-form [name=kind] + .field-trigger").click();await page.locator("#wallet-form .field-option").filter({hasText:/^Tabungan$/}).click();assert.equal(await page.locator("#wallet-preview-mark use").count(),0);await page.locator("#wallet-form [name=name]").fill("Dompet uji");await page.locator("#wallet-form [name=opening]").fill("250000");assert.equal(await page.locator("#wallet-form [name=opening]").inputValue(),"250.000");await snap("wallet-form");await closeOutside(page,"wallet-editor",true);assert.equal(await page.locator("#wallet-editor").isVisible(),false);
  await page.locator('[data-nav="reports"]').click();assert.equal(await page.locator("#page-tabs [data-report-view=statement]").count(),1);
  for(const view of ["statement","analysis","plan","wealth"]){await page.locator('[data-report-view="'+view+'"]').click();await fit(view);if(view==="statement"){assert.equal(await page.locator("#statement-flow-chart").getAttribute("data-state"),"ready");assert.match(await page.locator("#statement-flow-chart").innerText(),/Pemasukan/);assert.equal(await page.locator("#statement-flow-chart svg[role=img]").count(),1);assert.equal(await page.locator("#statement-csv").isVisible(),false);assert.equal(await page.locator("#statement-export-menu > summary").isVisible(),true);assert.equal(await page.locator("#statement-category-chart").getAttribute("data-state"),"ready");assert.equal(await page.locator("#statement-summary.report-hero").count(),1)}if(view==="analysis"){assert.equal(await page.locator("#analysis-donut").getAttribute("data-state"),"ready");assert.equal(await page.locator("#analysis-donut svg").count(),1);assert.equal(await page.locator("#expense-analysis details").count(),0);assert.ok(await page.evaluate(()=>{const d=document.querySelector("#analysis-dates"),t=document.querySelector(".analysis-topline .analysis-tabs"),r=d.getBoundingClientRect(),s=t.getBoundingClientRect();return getComputedStyle(d).whiteSpace==="nowrap"&&r.right<=s.left&&r.height<24&&r.top<s.bottom&&r.bottom>s.top}));assert.equal(await page.locator("#analysis-priority svg").count(),1);assert.equal(await page.locator("#analysis-plan svg").count(),1);const category=page.locator(".category-visual-row").first();if(await category.count()){await category.click();assert.equal(await page.locator("#analysis-category-dialog").isVisible(),true);await closeOutside(page,"analysis-category-dialog");assert.equal(await page.locator("#analysis-category-dialog").isVisible(),false)}}if(view==="plan"){assert.equal(await page.locator("#planning-panel details").count(),0);for(const id of ["budget-editor","goal-editor"]){await page.locator(`[data-report-editor="${id}"]`).click();assert.equal(await page.locator("#"+id).evaluate(el=>el.matches(":modal")),true);await closeOutside(page,id)}assert.equal(await page.locator("#forecast-breakdown svg").count(),1);assert.equal(await page.locator("#budget-summary progress").count(),1);await page.locator("[data-schedule-view=paid]").click();assert.equal(await page.locator("#bill-history").isVisible(),true);assert.equal(await page.locator("#forecast-list").isVisible(),false);await page.locator("[data-schedule-view=upcoming]").click();assert.equal(await page.locator("#forecast-list").isVisible(),true)}await snap(view)}
  await page.locator('[data-report-editor="wealth-editor"]').click();assert.equal(await page.locator("#wealth-editor").evaluate(el=>el.matches(":modal")),true);await closeOutside(page,"wealth-editor");await page.locator("#wealth-debts").getByRole("button",{name:"Bayar",exact:true}).click();assert.equal(await page.locator("#settlement-editor").evaluate(el=>el.matches(":modal")),true);
  assert.equal(await page.locator('#settlement-form select[name="wallet"]').inputValue(),"bank");
  await page.locator('#settlement-form input[name="amount"]').fill("100000");
  await page.locator('#settlement-form button[type="submit"]').click();await acceptConfirmation(page);await page.locator("#settlement-editor").waitFor({state:"hidden"});
  assert.equal(posts.length,4);current=await openPart(generated.key,owner,posts.at(-1));assert.equal(current.transactions.filter(t=>t.wealthId==="d").reduce((n,t)=>n+t.amount,0),100000);
  assert.match(await page.locator("#wealth-debts").innerText(),/200\.000/);
  await page.locator('[data-report-view="statement"]').click();
  const excelEvent=page.waitForEvent("download");await page.locator("#statement-export-menu > summary").click();await page.locator("#statement-csv").click();await acceptConfirmation(page);const excel=await excelEvent;
  assert.ok(excel.suggestedFilename().endsWith(".xlsx"));assert.equal(readFileSync(await excel.path()).readUInt32LE(0),0x04034b50);
  if(width===390){
   await page.locator("#statement-export-menu > summary").click();await page.locator("#statement-print").click();await acceptConfirmation(page);
   const viewer=page.locator(".f4-pdf-dialog");await viewer.waitFor({state:"visible"});
   await page.waitForFunction(()=>{const b=document.querySelector(".f4-pdf-download");return !!b&&!b.disabled||!!document.querySelector(".f4-pdf-error")},{},{timeout:90000});
   assert.equal(await viewer.locator(".f4-pdf-error").count(),0,await viewer.innerText());assert.ok(await viewer.locator(".f4-pdf-page").count()>0);
   const pdfEvent=page.waitForEvent("download");await viewer.locator(".f4-pdf-download").click();const pdf=await pdfEvent;
   assert.equal(readFileSync(await pdf.path()).subarray(0,5).toString(),"%PDF-");await viewer.locator(".f4-pdf-close").click();
   await viewer.waitFor({state:"hidden"});console.log("SHARED_PERSONAL_PDF_PREVIEW_OK");
  }
  await page.locator('[data-nav="settings"]').click();await fit("settings");assert.equal(await page.locator("#recovery-download").isVisible(),false);assert.equal(await page.locator("#delete-tools").isVisible(),false);assert.equal(await page.locator("#refresh-data").isVisible(),true);assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollbarWidth),"none");await snap("settings");await page.locator("#backup-options > summary").click();
  const backupEvent=page.waitForEvent("download");await page.locator("#backup-export").click();const download=await backupEvent;
  const contents=JSON.parse(readFileSync(await download.path(),"utf8"));assert.equal((await verifyBackup(contents,owner,generated.key)).transactions,4);
  await page.locator("#advanced-options > summary").click();await page.locator("#recovery-tools summary").click();
  await page.locator("#recovery-check").setInputFiles({name:"recovery.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"f4-personal-recovery-v1",owner,recovery:generated.recovery}))});
  await page.waitForFunction(()=>document.querySelector("#backup-status").textContent.includes("Kunci pemulihan cocok"));
  await page.locator("#delete-tools summary").click();await fit("delete form");
  // Verify new wallet writes an actual encrypted balance, and all menu operations remain available.
  await page.locator('[data-nav="wallets"]').click();await page.locator("#wallet-add").click();await page.locator("#wallet-form [name=name]").fill("Dompet baru uji");await page.locator("#wallet-form [name=opening]").fill("250000");await page.locator("#wallet-form button[type=submit]").click();await page.locator("#wallet-editor").waitFor({state:"hidden"});const storedWallets=await openPart(generated.key,owner,posts.at(-1));assert.ok(storedWallets.wallets.some(w=>w.name==="Dompet baru uji"&&w.opening===250000));assert.match(await page.locator("#wallets").innerText(),/250\.000/);await page.locator("#wallets").getByRole("button",{name:"Aksi Dompet baru uji",exact:true}).click();assert.equal(await page.locator("#wallet-action-list").getByRole("button",{name:"Jadikan utama"}).count(),1);assert.equal(await page.locator("#wallet-action-list").getByRole("button",{name:"Arsipkan dompet"}).count(),1);await closeOutside(page,"wallet-actions-dialog");
  // Change the version outside this browser. Plaintext export must fail closed.
  version++;await page.locator('[data-nav="reports"]').click();await page.locator('[data-report-view="statement"]').click();
  await page.locator("#statement-export-menu > summary").click();await page.locator("#statement-csv").click();await acceptConfirmation(page);await page.locator("#gate").waitFor({state:"visible"});
  assert.match(await page.locator("#status").innerText(),/Data berubah/);assert.equal(await page.locator("#dock").isVisible(),false);assert.equal(await page.locator("#total").textContent(),"");
  assert.deepEqual(errors,[]);console.log("ENCRYPTED_APP_FLOW_OK",width,"fixture writes",posts.length);
  await page.close();
 }
}finally{await browser.close();server.close()}

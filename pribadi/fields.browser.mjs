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
 const path=resolve(root,"."+new URL(req.url,"http://localhost").pathname.replace(/^\/pribadi/,""));
 const file=path===root?root+"/index.html":path;
 if(!file.startsWith(root+"/")||!existsSync(file)){res.writeHead(404);res.end();return}
 const types={".html":"text/html",".css":"text/css",".mjs":"text/javascript"};
 res.writeHead(200,{"Content-Type":types[extname(file)]||"text/plain"});res.end(readFileSync(file));
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync),args:["--no-sandbox"]});
try{
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()),month=today.slice(0,7);
 const owner="account:browser-fixture",generated=await newKey(),fixture={...emptyLedger(),wallets:[{id:"bank",name:"Rekening bank utama dengan nama panjang",opening:5000000,kind:"bank",primary:true,icon:"bank",color:"blue"},{id:"cash",name:"Tunai",opening:200000,kind:"cash"},{id:"goal",name:"Dana darurat",opening:500000,kind:"savings"}],transactions:[{id:"t1",date:today,type:"expense",wallet:"bank",amount:350000,category:"Belanja",note:"Contoh pengeluaran",priority:"need"},{id:"t2",date:today,type:"income",wallet:"bank",amount:1000000,category:"Gaji",note:""}],budgets:[{id:"b",month,category:"Belanja",limit:900000}],goals:[{id:"g",name:"Dana darurat",wallet:"goal",target:2000000,deadline:null}],wealth:[{id:"d",kind:"debt",name:"Utang contoh",value:300000,asOf:today,due:today,note:""}]};
 const initial=new Map();for(const part of ["wallets",month])initial.set(part,{part,revision:1,...await sealPart(generated.key,owner,part,1,ledgerPart(fixture,part))});
 {
  const page=await browser.newPage({viewport:{width:390,height:800}}),errors=[];let version=0,downloads=0;const posts=[],records=new Map(),owner="account:new-fixture";const accountKey=await newKey(true);let enrolled=false,offline=false;
  page.on("pageerror",e=>errors.push(e.message));page.on("download",()=>downloads++);
  const accountRoute=async route=>{
   const req=route.request(),url=new URL(req.url()),headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"content-type"};
   const send=(status,data)=>route.fulfill({status,contentType:"application/json",headers,body:JSON.stringify(data)});
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
   const state=()=>({ok:true,owner,generation:0,version});
   if(offline)return send(503,{error:"Koneksi uji"});
   if(req.method()==="POST"){const p=req.postDataJSON();assert.equal(p.expectedOwner,owner);if(p.expectedVersion!==version)return send(409,{error:"Data berubah"});if(url.searchParams.get("action")==="key"){assert.equal(p.legacyKey,null);enrolled=true;return send(200,{...state(),managedKey:accountKey.recovery})}const record={part:p.part,revision:p.expectedRevision+1,iv:p.iv,ciphertext:p.ciphertext};posts.push(record);records.set(p.part,record);version++;return send(200,{...state(),part:p.part,revision:record.revision})}
   if(url.searchParams.get("check")==="1")return send(200,state());
   if(url.searchParams.has("parts"))return send(200,{...state(),records:url.searchParams.get("parts").split(",").map(p=>records.get(p))});
   return send(200,{...state(),keyMode:enrolled?"managed":"empty",...(enrolled?{managedKey:accountKey.recovery}:{}),parts:[...records.values()].map(({part,revision})=>({part,revision}))});
  };await page.route("https://api.flamboyan4.web.id/**",accountRoute);
  await page.goto(origin+"/pribadi/");await page.locator("#dock").waitFor({state:"visible",timeout:15000});assert.equal(posts.length,0);assert.equal(downloads,0);
  assert.match(await page.locator("#home-wallets").innerText(),/Tunai/);
  await page.locator('[data-action="income"]').click();assert.equal(await page.locator('#transaction-form select[name="wallet"]').inputValue(),"cash");assert.equal(await page.locator("#entry-wallet .field-trigger").isVisible(),false);assert.equal(await page.locator("#entry-wallet").isVisible(),true);assert.equal(await page.locator("#entry-wallet .field-fixed").isVisible(),true);assert.equal(await page.locator("#entry-wallet .field-fixed span").innerText(),"Tunai");assert.equal(await page.locator("#entry-wallet .field-fixed svg").count(),1);assert.deepEqual(await page.evaluate(()=>{const w=document.querySelector("#entry-wallet .field-fixed").getBoundingClientRect(),d=document.querySelector(".entry-date .field-trigger").getBoundingClientRect(),r=document.querySelector("#entry-details").getBoundingClientRect();return {sameRow:Math.abs(w.top-d.top)<2,sameWidth:Math.abs(w.width-d.width)<2,sameHeight:Math.abs(w.height-d.height)<2,detailsBelow:r.top>=Math.max(w.bottom,d.bottom)}}),{sameRow:true,sameWidth:true,sameHeight:true,detailsBelow:true});assert.equal(await page.locator("#entry-wallet-context").count(),0);assert.equal(await page.locator("#category-manage").count(),0);assert.equal(await page.locator('[data-entry-type="transfer"]').count(),0);assert.equal(await page.locator(".transaction-switch").isVisible(),true);
  await page.locator('#transaction-form input[name="amount"]').fill("25000");await chooseCategory(page,"Uji awal");
  await page.locator('#entry-save').click();await page.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"));
  assert.deepEqual(posts.map(x=>x.part),["wallets",month]);assert.equal(downloads,0);
  await page.reload();await page.locator("#dock").waitFor({state:"visible",timeout:15000});assert.equal(posts.length,2);assert.match(await page.locator("#recent").innerText(),/Uji awal/);
  await page.evaluate(async()=>{const m=await import("/pribadi/vault.mjs");await m.deviceKey("account:new-fixture|0",null);await m.cachedParts("account:new-fixture|0",null)});
  await page.reload();await page.locator("#dock").waitFor({state:"visible",timeout:15000});assert.match(await page.locator("#recent").innerText(),/Uji awal/);
  await page.locator('[data-nav="settings"]').click();assert.equal(await page.locator("#backup-options").isVisible(),false);assert.equal(await page.locator("#legacy-security").isVisible(),false);assert.equal(await page.locator("#export-personal").isVisible(),true);
  assert.equal((await openPart(accountKey.key,owner,posts[1])).transactions[0].amount,25000);assert.equal(downloads,0);
  const second=await browser.newPage({viewport:{width:1366,height:800}});second.on("pageerror",e=>errors.push(e.message));await second.route("https://api.flamboyan4.web.id/**",accountRoute);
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
 async function chooseCategory(page,name){await page.locator("#entry-category .field-trigger").click();const existing=page.locator("#entry-category .field-option").filter({hasText:new RegExp("^"+name+"$")});if(await existing.count())await existing.click();else{await page.locator("#entry-category .field-option").filter({hasText:"+ Tambah kategori"}).click();await page.locator('#category-form input[name="name"]').fill(name);await page.locator('#category-form button[type="submit"]').click();}}
for(const width of [390,768,1366]){
  const page=await browser.newPage({viewport:{width,height:800}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("dialog",dialog=>dialog.accept());
  let ready=false,version=2;const records=new Map(initial),posts=[];
  await page.route("https://api.flamboyan4.web.id/**",async route=>{
   const req=route.request(),url=new URL(req.url()),headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"content-type"};
   const send=(status,data)=>route.fulfill({status,contentType:"application/json",headers,body:JSON.stringify(data)});
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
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
  await page.evaluate(async()=>{const m=await import("/pribadi/fields.mjs?v=20261206-entry-approved-v9");m.refreshFields()});
  const date=page.locator("#statement-from-label .field-trigger");
  assert.equal(await date.count(),1);assert.equal(await date.innerText(),"1 Des 2026");
  await date.click();
  await page.locator("#statement-from-label .field-calendar .field-option").filter({hasText:/^3$/}).click();
  assert.equal(await page.locator("#statement-from").inputValue(),"2026-12-03");
  const preset=page.locator("#statement-preset + .field-trigger");
  await preset.click();
  await page.locator(".field-options:visible .field-option").filter({hasText:"Bulan lalu"}).click();
  assert.equal(await page.locator("#statement-preset").inputValue(),"previous");
  await page.evaluate(async()=>{const m=await import("/pribadi/fields.mjs?v=20261206-entry-approved-v9");document.querySelector("#statement-from-label").hidden=false;m.refreshFields()});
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
  assert.equal(shell.direction,width>=1024?"column":"row");assert.equal(shell.privacyInBalance,true);assert.equal(shell.headingHidden,true);
  await page.evaluate(()=>{window.__spaRefs=[document.querySelector("header"),document.querySelector("#dock"),document.querySelector("#recent").firstChild,document.querySelector("#transaction-form select[name=wallet]").options[0],document.querySelector("#wallets").firstChild]});await page.locator('[data-nav="wallets"]').click();assert.equal(await page.locator("#privacy").isVisible(),false);assert.equal(await page.locator("#page-heading").isVisible(),false);assert.match(await page.locator("#wallet-total").innerText(),/6\.350\.000/);await page.locator('[data-nav="home"]').click();assert.match(await page.locator("#total").innerText(),/••/);assert.match(await page.locator("#dashboard-period").innerText(),/^Arus kas · /);assert.equal(await page.evaluate(()=>window.__spaRefs.every((el,i)=>el===[document.querySelector("header"),document.querySelector("#dock"),document.querySelector("#recent").firstChild,document.querySelector("#transaction-form select[name=wallet]").options[0],document.querySelector("#wallets").firstChild][i])),true);assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector("#dock button")).webkitTapHighlightColor),"rgba(0, 0, 0, 0)");
  const switched=await page.evaluate(()=>{const app=document.querySelector("#app"),dock=document.querySelector("#dock"),recent=document.querySelector("#recent").firstChild;const own=Object.getOwnPropertyDescriptor(document,"hidden");try{Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"));const hidden=app.hidden||dock.hidden;Object.defineProperty(document,"hidden",{configurable:true,value:false});document.dispatchEvent(new Event("visibilitychange"));return {hidden,unchanged:recent===document.querySelector("#recent").firstChild,restored:!app.hidden&&!dock.hidden};}finally{if(own)Object.defineProperty(document,"hidden",own);else delete document.hidden;}});
  assert.deepEqual(switched,{hidden:false,unchanged:true,restored:true});
  await page.emulateMedia({media:"print"});assert.equal(await page.locator("#dock").isVisible(),false);await page.emulateMedia({media:"screen"});
  await page.locator("#privacy").click();assert.match(await page.locator("#total").innerText(),/6\.350\.000/);
  const fit=async label=>{const d=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth,fields:[...document.querySelectorAll(".field-trigger")].filter(x=>x.getClientRects().length).map(x=>({font:getComputedStyle(x).fontSize,nowrap:getComputedStyle(x).whiteSpace,height:x.getBoundingClientRect().height}))}));assert.ok(d.body<=d.viewport+1,label+JSON.stringify(d));assert.ok(d.fields.every(x=>x.font==="16px"&&x.nowrap==="nowrap"&&x.height>=44),label+JSON.stringify(d))};
  const snap=async name=>{if(screenshots)await page.screenshot({path:screenshots+"/"+width+"-"+name+".png",fullPage:true,animations:"disabled"})};
  await fit("home");assert.equal(await page.locator("#reminder-bell").isVisible(),true);await page.locator("#reminder-bell").click();assert.equal(await page.locator("#reminder-dialog").isVisible(),true);await page.locator("#reminder-add").click();assert.equal(await page.locator("#reminder-form").isVisible(),true);assert.ok((await page.locator('#reminder-form input[name="due"]').inputValue())>today);assert.equal(await page.locator("#reminder-form .field-trigger").count(),3);await page.locator('#reminder-form input[name="due"] + .field-trigger').click();assert.equal(await page.locator("#reminder-form .field-calendar").isVisible(),true);await page.keyboard.press("Escape");await fit("reminder form");await page.locator("#reminder-close").click();await snap("home");await page.locator('[data-action="expense"]').click();
  assert.equal(await page.locator("#transaction-entry").isVisible(),true);assert.equal(await page.locator("[data-entry-type=expense]").getAttribute("aria-pressed"),"true");await page.locator("#transaction-form .amount-field label").click();assert.equal(await page.locator("#entry-amount").evaluate(el=>el===document.activeElement),true);await page.locator("#entry-amount").fill("123456");assert.equal(await page.locator("#entry-amount").inputValue(),"123.456");await chooseCategory(page,"Draf lama");await page.locator("#entry-details").click();await page.locator('#details-form input[name="note"]').fill("Catatan lama");await page.locator("#details-form button[type=submit]").click();await page.locator("[data-entry-type=income]").click();assert.equal(await page.locator("#entry-amount").inputValue(),"123.456");assert.equal(await page.locator('#transaction-form select[name="category"]').inputValue(),"");assert.equal(await page.locator('#transaction-form input[name="note"]').inputValue(),"");assert.equal(await page.locator('#transaction-form input[name="type"]').inputValue(),"income");await page.locator("[data-entry-type=expense]").click();
  assert.equal(await page.locator('#transaction-form select[name="wallet"]').inputValue(),"bank");
  await page.locator('#transaction-form input[name="amount"]').focus();assert.deepEqual(await page.locator("#entry-amount").evaluate(el=>({outline:getComputedStyle(el).outlineStyle,border:getComputedStyle(el).borderTopWidth,shadow:getComputedStyle(el).boxShadow})),{outline:"none",border:"0px",shadow:"none"});await page.locator('#transaction-form input[name="amount"]').fill("10000");
  assert.equal(await page.locator("#entry-wallet .field-trigger").isVisible(),true);assert.equal(await page.locator("#entry-wallet .field-fixed").isVisible(),false);const pair=await page.evaluate(()=>{const w=document.querySelector("#entry-wallet .field-trigger").getBoundingClientRect(),d=document.querySelector(".entry-date .field-trigger").getBoundingClientRect(),r=document.querySelector("#entry-details").getBoundingClientRect();return {sameRow:Math.abs(w.top-d.top)<2,sameWidth:Math.abs(w.width-d.width)<2,sameHeight:Math.abs(w.height-d.height)<2,detailsBelow:r.top>=Math.max(w.bottom,d.bottom)}});assert.deepEqual(pair,{sameRow:true,sameWidth:true,sameHeight:true,detailsBelow:true});
  await chooseCategory(page,"Uji lokal");await page.locator("#entry-details").click();await page.locator('#details-form input[name="note"]').fill("Keterangan berbeda");await page.locator("#details-form button[type=submit]").click();assert.equal(await page.locator("#entry-amount").inputValue(),"10.000");await snap("entry-filled");assert.equal(await page.locator("#entry-category").evaluate(el=>Math.round(el.getBoundingClientRect().width)),await page.locator("#entry-save").evaluate(el=>Math.round(el.getBoundingClientRect().width)));assert.equal(await page.locator("[data-entry-type=expense]").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(8, 126, 139)");await page.locator("#entry-category .field-trigger").click();await page.locator("#entry-category .field-option").filter({hasText:"Kelola kategori"}).click();assert.equal(await page.locator("#category-dialog").isVisible(),true);await page.locator("[data-close-dialog=category-dialog]").click();assert.equal(await page.locator('#transaction-form select[name="category"]').inputValue(),"Uji lokal");
  await page.locator('#entry-save').click();
  await page.waitForFunction(()=>document.querySelector("#transaction-status").textContent.includes("Tersimpan"),{},{timeout:15000});
  assert.equal(posts.length,1);const saved=await openPart(generated.key,owner,posts[0]);assert.equal(saved.transactions.some(t=>t.category==="Uji lokal"&&t.amount===10000&&t.note==="Keterangan berbeda"),true);
  await fit("entry");assert.equal(await page.locator("#privacy").isVisible(),false);assert.equal(await page.locator("#page-title").count(),0);assert.equal(await page.locator("#entry-optional,#purchase-details").count(),0);assert.equal(await page.locator(".transaction-switch").isVisible(),width<1024);assert.equal(await page.locator("#page-heading").isVisible(),false);assert.equal(await page.locator("[data-transaction-view=entry]").isVisible(),width<1024);assert.equal(await page.locator("[data-transaction-panel=history]").isVisible(),width>=1024);if(width>=1024){const rects=await page.evaluate(()=>["#transaction-entry","[data-transaction-panel=history]"].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top}}));assert.ok(rects[0].right<rects[1].left&&Math.abs(rects[0].top-rects[1].top)<2)}assert.ok(await page.locator('#transaction-form select[name="category"] option').filter({hasText:"Uji lokal"}).count());await snap("entry");if(width<1024)await page.locator('[data-transaction-view="history"]').click();
  await page.locator("#transactions .transaction-item summary").first().click();assert.equal(await page.locator("#transactions .transaction-item[open] .transaction-tools").isVisible(),true);await fit("history");
  const corrected=page.locator("#transactions .transaction-item").filter({hasText:"Uji lokal"});
  if(!(await corrected.locator("summary").evaluate(el=>el.parentElement.open)))await corrected.locator("summary").click();
  await corrected.getByRole("button",{name:"Koreksi transaksi",exact:true}).click();
  await page.locator('#correction-form input[name="amount"]').fill("20000");
  await page.locator('#correction-form button[type="submit"]').click();
  await page.locator("#correction-editor").waitFor({state:"hidden"});
  assert.equal(posts.length,2);let current=await openPart(generated.key,owner,posts.at(-1));assert.equal(current.transactions.find(t=>t.category==="Uji lokal").amount,20000);
  assert.equal(await page.locator("#history-prev").isVisible(),false);assert.equal(await page.locator("#history-count").isVisible(),false);assert.deepEqual(await page.evaluate(()=>{const panel=document.querySelector("[data-transaction-panel=history]"),head=panel.querySelector(".history-heading").getBoundingClientRect(),search=panel.querySelector(".history-search").getBoundingClientRect(),star=document.querySelector("#history-favorites").getBoundingClientRect(),calendar=document.querySelector("#history-calendar").getBoundingClientRect();return {starInHeading:star.top>=head.top-1&&star.bottom<=head.bottom+1,calendarInHeading:calendar.top>=head.top-1&&calendar.bottom<=head.bottom+1,searchFull:Math.abs(search.width-head.width)<2,searchBelow:search.top>=head.bottom}}),{starInHeading:true,calendarInHeading:true,searchFull:true,searchBelow:true});await page.locator("#history-calendar").click();assert.equal(await page.locator("#history-period-dialog").isVisible(),true);await page.locator("#history-period-form button[type=submit]").click();assert.equal(await page.locator("#history-calendar").getAttribute("aria-pressed"),"true");assert.match(await page.locator("#transactions").innerText(),/Uji lokal/);await page.locator("#history-calendar").click();await page.locator("#history-period-clear").click();assert.equal(await page.locator("#history-calendar").getAttribute("aria-pressed"),"false");await snap("history");
  await corrected.getByRole("button",{name:"Tambahkan ke favorit",exact:true}).click();await page.waitForFunction(()=>document.querySelector("#message").textContent.includes("Ditambahkan ke Favorit"));assert.equal(posts.length,3);await page.locator("#history-favorites").click();await fit("favorites");assert.match(await page.locator("#transactions").innerText(),/Uji lokal/);assert.equal(await page.locator("#transactions .transaction-item").count(),1);assert.equal(await page.locator("[data-transaction-panel=routine]").count(),0);assert.equal(await corrected.getByRole("button",{name:"Lepas favorit",exact:true}).getAttribute("aria-pressed"),"true");await snap("favorites");
  await page.locator('[data-nav="wallets"]').click();await fit("wallets");assert.match(await page.locator("#wallet-count").innerText(),/dompet aktif/);assert.equal(await page.locator("#page-tabs button").count(),0);
  await snap("wallets");assert.equal(await page.locator("#wallets .wallet-row-action").count(),3);assert.equal(await page.locator("#wallets .wallet-tools").count(),0);assert.deepEqual(await page.evaluate(()=>{const a=document.querySelector("#wallet-transfer").getBoundingClientRect(),b=document.querySelector("#wallet-add").getBoundingClientRect(),h=document.querySelector(".wallet-list-heading").getBoundingClientRect();return {sameRow:Math.abs(a.top-b.top)<2,below:h.top>=a.bottom}}),{sameRow:true,below:true});await page.locator("#wallets .wallet-row-action").first().click();assert.equal(await page.locator("#wallet-actions-dialog").isVisible(),true);assert.equal(await page.locator("#wallet-action-list").getByRole("button",{name:"Ubah dompet"}).count(),1);await page.locator("#wallet-action-list").getByRole("button",{name:"Ubah dompet"}).click();assert.equal(await page.locator("#wallet-editor").isVisible(),true);assert.equal(await page.locator("#wallet-form [name=opening]").evaluate(el=>el.readOnly),true);await page.locator("#wallet-cancel").click();await page.locator("#wallet-transfer").click();assert.equal(await page.locator("#transfer-dialog").isVisible(),true);assert.equal(await page.evaluate(()=>{const v=document.querySelector("#transfer-form").elements;return [...v.target.options].some(o=>o.value===v.wallet.value)}),false);await snap("transfer");await page.locator("[data-close-dialog=transfer-dialog]").click();await page.locator("#wallet-add").click();assert.equal(await page.locator("#wallet-editor").evaluate(el=>el.open),true);await fit("wallet form");await page.locator("#wallet-form [name=name]").click();assert.deepEqual(await page.locator("#wallet-form [name=name]").evaluate(el=>{const s=getComputedStyle(el);return {outline:s.outlineStyle,shadow:s.boxShadow,border:s.borderTopWidth}}),{outline:"none",shadow:"none",border:"1px"});await page.locator("#wallet-form [name=name]").fill("Dompet uji");await page.locator("#wallet-form [name=opening]").fill("250000");assert.equal(await page.locator("#wallet-form [name=opening]").inputValue(),"250.000");await snap("wallet-form");await page.locator("#wallet-cancel").click();assert.equal(await page.locator("#wallet-editor").isVisible(),false);
  await page.locator('[data-nav="reports"]').click();assert.equal(await page.locator("#page-tabs [data-report-view=statement]").count(),1);
  for(const view of ["statement","analysis","plan","wealth"]){await page.locator('[data-report-view="'+view+'"]').click();await fit(view);await snap(view)}
  await page.locator("#wealth-debts").getByRole("button",{name:"Bayar",exact:true}).click();
  assert.equal(await page.locator('#settlement-form select[name="wallet"]').inputValue(),"bank");
  await page.locator('#settlement-form input[name="amount"]').fill("100000");
  await page.locator('#settlement-form button[type="submit"]').click();await page.locator("#settlement-editor").waitFor({state:"hidden"});
  assert.equal(posts.length,4);current=await openPart(generated.key,owner,posts.at(-1));assert.equal(current.transactions.filter(t=>t.wealthId==="d").reduce((n,t)=>n+t.amount,0),100000);
  assert.match(await page.locator("#wealth-debts").innerText(),/200\.000/);
  await page.locator('[data-report-view="statement"]').click();
  const excelEvent=page.waitForEvent("download");await page.locator("#statement-csv").click();const excel=await excelEvent;
  assert.ok(excel.suggestedFilename().endsWith(".xlsx"));assert.equal(readFileSync(await excel.path()).readUInt32LE(0),0x04034b50);
  await page.locator('[data-nav="settings"]').click();await fit("settings");assert.equal(await page.locator("#recovery-download").isVisible(),false);assert.equal(await page.locator("#delete-tools").isVisible(),false);assert.equal(await page.locator("#refresh-data").isVisible(),true);assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollbarWidth),"none");await snap("settings");await page.locator("#backup-options > summary").click();
  const backupEvent=page.waitForEvent("download");await page.locator("#backup-export").click();const download=await backupEvent;
  const contents=JSON.parse(readFileSync(await download.path(),"utf8"));assert.equal((await verifyBackup(contents,owner,generated.key)).transactions,4);
  await page.locator("#advanced-options > summary").click();await page.locator("#recovery-tools summary").click();
  await page.locator("#recovery-check").setInputFiles({name:"recovery.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"f4-personal-recovery-v1",owner,recovery:generated.recovery}))});
  await page.waitForFunction(()=>document.querySelector("#backup-status").textContent.includes("Kunci pemulihan cocok"));
  await page.locator("#delete-tools summary").click();await fit("delete form");
  // Change the version outside this browser. Plaintext export must fail closed.
  version++;await page.locator('[data-nav="reports"]').click();await page.locator('[data-report-view="statement"]').click();
  await page.locator("#statement-csv").click();await page.locator("#gate").waitFor({state:"visible"});
  assert.match(await page.locator("#status").innerText(),/Data berubah/);assert.equal(await page.locator("#dock").isVisible(),false);assert.equal(await page.locator("#total").textContent(),"");
  assert.deepEqual(errors,[]);console.log("ENCRYPTED_APP_FLOW_OK",width,"fixture writes",posts.length);
  await page.close();
 }
}finally{await browser.close();server.close()}

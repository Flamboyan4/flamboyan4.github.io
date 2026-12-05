import {chromium} from "playwright-core";
import {existsSync,readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {resolve,extname} from "node:path";
const root=resolve("pribadi");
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
 for(const width of [390,768,1366]){
  const page=await browser.newPage({viewport:{width,height:800}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("https://api.flamboyan4.web.id/**",r=>r.fulfill({status:401,contentType:"application/json",headers:{"access-control-allow-origin":origin,"access-control-allow-credentials":"true"},body:JSON.stringify({error:"Fixture only"})}));
  await page.goto(origin+"/pribadi/");
  await page.waitForFunction(()=>document.querySelector("#statement-preset")?.classList.contains("field-native"));
  // Display the actual markup with mock values only; never log in or write production.
  await page.evaluate(()=>{document.querySelector("#app").hidden=false;document.querySelector("#gate").hidden=true;document.querySelectorAll("[data-panel]").forEach(x=>x.hidden=x.dataset.panel!=="reports");document.querySelector("#statement-from-label").hidden=false;document.querySelector("#statement-to-label").hidden=false;document.querySelector("#statement-from").value="2026-12-01";document.querySelector("#statement-to").value="2026-12-05";});
  await page.evaluate(async()=>{const m=await import("/pribadi/fields.mjs");m.refreshFields()});
  const date=page.locator("#statement-from-label .field-trigger");
  assert.equal(await date.innerText(),"1 Des 2026");
  await date.click();
  await page.locator("#statement-from-label .field-calendar .field-option").filter({hasText:/^3$/}).click();
  assert.equal(await page.locator("#statement-from").inputValue(),"2026-12-03");
  const preset=page.locator("#statement-preset + .field-trigger");
  await preset.click();
  await page.locator(".field-options:visible .field-option").filter({hasText:"Bulan lalu"}).click();
  assert.equal(await page.locator("#statement-preset").inputValue(),"previous");
  await page.evaluate(async()=>{const m=await import("/pribadi/fields.mjs");document.querySelector("#statement-from-label").hidden=false;m.refreshFields()});
  const dims=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth,fields:[...document.querySelectorAll(".field-trigger")].filter(x=>x.getClientRects().length).map(x=>({font:getComputedStyle(x).fontSize,nowrap:getComputedStyle(x).whiteSpace,height:x.getBoundingClientRect().height}))}));
  assert.ok(dims.body<=dims.viewport+1,JSON.stringify(dims));
  assert.ok(dims.fields.length>=2);
  assert.ok(dims.fields.every(x=>x.font==="16px"&&x.nowrap==="nowrap"&&x.height>=44),JSON.stringify(dims));
  assert.deepEqual(errors,[]);
  console.log("COMPACT_FIELDS_OK",width,dims.fields.length);
  await page.close();
 }
}finally{await browser.close();server.close()}

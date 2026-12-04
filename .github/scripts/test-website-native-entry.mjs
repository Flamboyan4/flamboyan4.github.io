import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
// Serve the actual checked-out HTML, JS and CSS at their real URLs.
// Only external API responses are fixtures. No replacement of shell/editor/router.
const root=resolve('.'),origin='https://flamboyan4.web.id',api='https://api.flamboyan4.web.id';
const defaults={title:'Flamboyan 4 | Portal Warga',description:'Informasi lingkungan',nav:['beranda','keuangan','kalender','projek','komentar','dokumentasi','inventaris'].map(key=>({key,label:'',visible:true}))};
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1366,height:900}});
let entry=null;const writes=[],errors=[];
page.on('pageerror',e=>errors.push(String(e)));
const response=(route,data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'},body:JSON.stringify(data)});
try{
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();
  if(u.origin===api){
   if(method==='OPTIONS')return response(route,{},204);
   if(u.pathname==='/api/v2/auth/renew'&&method==='POST')return response(route,{ok:true});
   if(u.pathname==='/api/v2/auth/session')return response(route,{ok:true,account:{id:'fixture-admin',role:'superadmin',displayName:'Admin Pengujian',username:'fixture'}});
   if(u.pathname==='/api/v2/public/website')return response(route,{ok:true,site:entry?.published??null,menu:[]});
   if(u.pathname==='/api/v2/admin/website'){
    if(method==='POST'){const body=req.postDataJSON();writes.push(body);assert.equal(body.revision,entry?.revision??0);entry={id:'site',kind:'site',revision:body.revision+1,draft:body.value,published:body.action==='publish'?body.value:entry?.published??null,updatedAt:'2026-12-04'};return response(route,{ok:true,entry})}
    if(u.searchParams.has('id'))return entry?response(route,{ok:true,entry,versions:[]}):response(route,{ok:false,error:'Laman belum tersimpan'},404);
    return response(route,{ok:true,entries:entry?[entry]:[],siteDefault:defaults});
   }
   if(!['GET','HEAD'].includes(method)){writes.push({unexpected:u.pathname});return response(route,{ok:false,error:'Write blocked by test'},403)}
   return response(route,{ok:true,data:[],rows:[],items:[],accounts:[],residents:[],projects:[],notifications:[]});
  }
  if(u.origin!==origin)return route.abort();
  let path=resolve(root,'.'+decodeURIComponent(u.pathname));
  if(path!==root&&!path.startsWith(root+sep))return route.abort();
  if(existsSync(path)&&statSync(path).isDirectory())path=resolve(path,'index.html');
  if(!existsSync(path)||!statSync(path).isFile())return route.fulfill({status:404,body:''});
  const type={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)]||'application/octet-stream';
  return route.fulfill({contentType:type,body:readFileSync(path)});
 });
 await page.goto(origin+'/superadmin/?halaman=website');
 await page.getByRole('tab',{name:'Editor visual',exact:true}).click({timeout:45000});
 await page.getByRole('button',{name:'Mulai edit langsung',exact:true}).click();
 const editor=page.getByRole('complementary',{name:'Editor website langsung'});
 await editor.waitFor({state:'visible',timeout:30000});
 await page.waitForFunction(()=>new URL(location.href).searchParams.get('halaman')==='overview'&&document.querySelector('[data-f4-studio-component="sa-overview-metrics"]')?.getClientRects().length,{},{timeout:30000});
 await editor.getByRole('combobox',{name:'Bagian yang diedit'}).selectOption('component');
 await editor.getByRole('combobox',{name:'Komponen halaman'}).selectOption('sa-overview-metrics');
 await page.evaluate(()=>window.originalStudioMetric=document.querySelector('[data-f4-studio-component="sa-overview-metrics"]'));
 const target=page.locator('[data-f4-studio-component="sa-overview-metrics"]');
 await editor.getByRole('slider',{name:'Padding',exact:true}).fill('18');
 assert.equal(await target.evaluate(n=>n.style.getPropertyValue('--f4-component-padding')),'18px');
 assert.equal(await target.evaluate(n=>getComputedStyle(n).paddingTop),'18px');
 await editor.getByRole('button',{name:'Urungkan',exact:true}).click();
 assert.equal(await target.evaluate(n=>n.style.getPropertyValue('--f4-component-padding')),'');
 await editor.getByRole('button',{name:'Ulangi',exact:true}).click();
 assert.equal(await target.evaluate(n=>n.style.getPropertyValue('--f4-component-padding')),'18px');
 assert.equal(await page.evaluate(()=>window.originalStudioMetric===document.querySelector('[data-f4-studio-component="sa-overview-metrics"]')),true);
 assert.equal(await page.locator('iframe').count(),0);
 assert.equal(writes.length,0,JSON.stringify(writes));
 await editor.getByRole('button',{name:'Simpan draf',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.f4-live-notice')?.textContent==='Draf tersimpan.');
 assert.equal(entry.draft.components['sa-overview-metrics'].padding,18);assert.equal(entry.published,null);assert.equal(writes.length,1,JSON.stringify(writes));
 await editor.getByRole('button',{name:'Tutup',exact:true}).click();
 await page.getByRole('tab',{name:'Editor visual',exact:true}).click({timeout:30000});
 await page.getByRole('button',{name:'Mulai edit langsung',exact:true}).click();
 await editor.waitFor({state:'visible',timeout:30000});
 await page.waitForFunction(()=>document.querySelector('[data-f4-studio-component="sa-overview-metrics"]')?.style.getPropertyValue('--f4-component-padding')==='18px',{},{timeout:30000});
 assert.equal(writes.length,1,JSON.stringify(writes));
 await page.evaluate(()=>{window.nativeEditorIdentity=document.querySelector('.f4-live-studio');window.nativeDockIdentity=document.getElementById('f4-direct-dock');window.nativeShellIdentity=document.getElementById('f4-direct-bar')});
 await editor.getByRole('combobox',{name:'Portal yang diedit'}).selectOption('bank');
 await page.waitForFunction(()=>location.pathname==='/bank-sampah/'&&window.F4PortalRuntime?.ready()&&!document.documentElement.hasAttribute('data-f4-swapping'),{},{timeout:45000});
 await editor.getByRole('combobox',{name:'Bagian yang diedit'}).selectOption('theme');
 await editor.getByRole('slider',{name:'Lebar konten PC'}).fill('1080');
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--f4-studio-content-width')),'1080px');
 await editor.getByRole('combobox',{name:'Portal yang diedit'}).selectOption('superadmin');
 await page.waitForFunction(()=>location.pathname==='/superadmin/'&&window.F4PortalRuntime?.ready()&&!document.documentElement.hasAttribute('data-f4-swapping'),{},{timeout:45000});
 assert.equal(await page.evaluate(()=>window.nativeEditorIdentity===document.querySelector('.f4-live-studio')&&window.nativeDockIdentity===document.getElementById('f4-direct-dock')&&window.nativeShellIdentity===document.getElementById('f4-direct-bar')),true);
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--f4-studio-content-width')),'');
 await editor.getByRole('combobox',{name:'Bagian yang diedit'}).selectOption('menu');
 await editor.getByRole('combobox',{name:'Area navigasi'}).selectOption('superadmin');
 await editor.getByRole('textbox',{name:'Nama Ringkasan Sistem'}).fill('Ringkasan Sistem Uji');
 await page.waitForFunction(()=>document.querySelector('#f4-sa-sidebar [data-sa-group="overview"]')?.textContent.includes('Ringkasan Sistem Uji'));
 await editor.getByRole('combobox',{name:'Bagian yang diedit'}).selectOption('settings');
 await editor.getByRole('textbox',{name:'Judul website'}).fill('Flamboyan 4 Uji');
 await editor.getByRole('button',{name:'Simpan draf',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.f4-live-notice')?.textContent==='Draf tersimpan.');
 assert.equal(entry.draft.design.bank.contentWidth,1080);assert.equal(entry.draft.components['sa-overview-metrics'].padding,18);assert.equal(entry.draft.title,'Flamboyan 4 Uji');assert.equal(entry.draft.menus.superadmin[0].label,'Ringkasan Sistem Uji');assert.equal(entry.published,null);
 assert.equal(writes.length,2,JSON.stringify(writes));
 assert.equal(await page.locator('iframe').count(),0);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('CMS_NATIVE_CROSS_PORTAL_EDITOR_MENU_SETTINGS_DRAFT_OK');
 console.log('CMS_NATIVE_SUPERADMIN_ENTRY_NULL_PUBLISHED_DRAFT_UNDO_REDO_OK');
}finally{await browser.close()}

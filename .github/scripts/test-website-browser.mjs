import {chromium} from 'playwright-core';
import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1366,height:800}});
const files=['website-studio.js','website-renderer.js','website-studio.css'];
let data=[],lastPayload=null;
const defaults={title:'Flamboyan 4',description:'',nav:['beranda','keuangan','kalender','projek','komentar','dokumentasi','inventaris'].map(key=>({key,label:'',visible:true}))};
try{
 await page.route('https://flamboyan4.web.id/**',route=>{
  const name=new URL(route.request().url()).pathname.split('/').at(-1);
  if(files.includes(name))return route.fulfill({contentType:name.endsWith('.css')?'text/css':'application/javascript',body:readFileSync('portal-live/'+name,'utf8')});
  if(name==='site-dialog.js')return route.fulfill({contentType:'application/javascript',body:'export const confirmDialog=async()=>true;'});
  return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/portal-live/website-studio.css"><main id="studio" class="f4-cms"></main>'});
 });
 await page.goto('https://flamboyan4.web.id/');
 await page.evaluate(async defaults=>{
  window.cmsEntries=[];window.cmsWrites=[];
  const {mountStudio}=await import('/portal-live/website-studio.js');
  await mountStudio(document.querySelector('#studio'),{send:async(url,options={})=>{
   if(url.includes('/public/'))return {ok:true,agenda:[{title:'Agenda dinamis'}]};
   if(options.method==='POST'){
    const p=JSON.parse(options.body);window.cmsWrites.push(p);
    const previous=window.cmsEntries.find(x=>x.id===p.id);
    const entry={id:p.id,kind:p.id==='site'?'site':'page',revision:(previous?.revision||0)+1,draft:p.value,published:p.action==='publish'?p.value:p.action==='unpublish'?null:previous?.published||null,updatedAt:'2026-12-03'};
    window.cmsEntries=window.cmsEntries.filter(x=>x.id!==p.id).concat(entry);return {entry};
   }
   if(url.includes('?id='))return {entry:window.cmsEntries.find(x=>x.id===new URL(url).searchParams.get('id')),versions:[]};
   return {entries:window.cmsEntries,siteDefault:defaults};
  }});
 },defaults);
 await page.getByRole('button',{name:'Laman baru'}).click();
 await page.getByRole('textbox',{name:'Judul laman',exact:true}).fill('Informasi Lingkungan');
 await page.getByRole('combobox',{name:'Tambah blok'}).selectOption('text');
 await page.getByRole('textbox',{name:'Isi teks'}).fill('<img src=x onerror=alert(1)>Konten uji');
 assert.equal(await page.locator('.f4-cms-preview-frame img').count(),0);
 assert.ok((await page.locator('.f4-cms-preview-frame').textContent()).includes('Konten uji'));
 await page.getByRole('combobox',{name:'Tambah blok'}).selectOption('module');
 await page.waitForFunction(()=>document.querySelector('.f4-cms-preview-frame')?.textContent.includes('Agenda dinamis'));
 await page.getByRole('checkbox',{name:'Tampilkan pada menu Portal Utama'}).check();
 await page.getByRole('button',{name:'Simpan draf'}).click();
 await page.waitForFunction(()=>window.cmsEntries[0]?.revision===1);
 assert.equal(await page.evaluate(()=>window.cmsEntries[0].published),null);
 await page.getByRole('button',{name:'Publikasikan'}).click();
 await page.waitForFunction(()=>window.cmsEntries[0]?.published?.title==='Informasi Lingkungan');
 await page.getByRole('button',{name:'Semua laman'}).click();
 await page.getByRole('tab',{name:'Menu',exact:true}).click();
 await page.getByRole('textbox',{name:'Nama menu (opsional)'}).first().fill('Beranda uji');
 await page.getByRole('button',{name:'Simpan draf'}).click();
 await page.waitForFunction(()=>window.cmsEntries.some(x=>x.id==='site'));
 await page.getByRole('tab',{name:'Editor visual'}).click();
 await page.getByRole('slider',{name:'Lebar konten PC'}).fill('1100');
 await page.getByRole('button',{name:'Reset Lebar konten PC'}).click();
 await page.getByRole('slider',{name:'Lebar konten PC'}).fill('1100');
 await page.getByRole('button',{name:'Simpan draf'}).click();
 await page.waitForFunction(()=>window.cmsEntries.find(x=>x.id==='site')?.draft?.design?.global?.contentWidth===1100);
 await page.getByRole('button',{name:'Reset Lebar konten PC'}).click();
 await page.getByRole('button',{name:'Publikasikan'}).click();
 await page.waitForFunction(()=>window.cmsEntries.find(x=>x.id==='site')?.published?.design?.global===undefined);
 await page.setViewportSize({width:390,height:780});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const shell=readFileSync('portal-live/direct-shell.js','utf8');
 const fields=shell.slice(shell.indexOf('const cmsDesignFields='),shell.indexOf('const cmsPreviewMode='));
 const apply=shell.slice(shell.indexOf('function applyCmsDesign('),shell.indexOf('async function refreshCmsDesign('));
 const result=await page.evaluate(({fields,apply})=>{
  const test=new Function('document',fields+'let activePortalKey="bank";'+apply+'return {apply:applyCmsDesign,scope:k=>activePortalKey=k}');
  const engine=test(document);const count=document.querySelectorAll('style,link[rel=stylesheet]').length;
  engine.apply({global:{contentWidth:1100},bank:{primary:'#43A047'}});
  const style=document.documentElement.style;
  if(style.getPropertyValue('--f4-studio-primary')!=='#43A047')return false;
  engine.scope('book');engine.apply({global:{contentWidth:1120},bank:{primary:'#43A047'}});
  if(style.getPropertyValue('--f4-studio-primary')!==''||style.getPropertyValue('--f4-studio-content-width')!=='1120px')return false;
  for(let i=0;i<20;i++)engine.apply({global:{controlRadius:10+i%10}});
  engine.apply({});
  return document.querySelectorAll('style,link[rel=stylesheet]').length===count&&[...style].every(k=>!k.startsWith('--f4-studio-'));
 },{fields,apply});
 assert.equal(result,true);
 console.log('CMS_BROWSER_TOKEN_REPLACE_NO_STYLESHEET_GROWTH_OK');
 console.log('CMS_BROWSER_EDITOR_PREVIEW_MENU_OK');
}finally{await browser.close()}

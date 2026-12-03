import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const {f4GalleryAdmin}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {f4GalleryAdmin};').toString('base64'));
const who={role:'superadmin',id:'test'},url='https://api.flamboyan4.web.id/api/v2/gallery/admin';
const upload={id:'f4photo:fixture',albumId:'galbum:fixture',driveId:'fixture-image',caption:'Foto warga',date:'2026-12-03',uploader:'Warga uji',status:'baru',category:'kegiatan'};
const album={id:'galbum:fixture',title:'Album warga',created_at:'2026-12-03',uploader:'Warga uji',status:'aktif',category:'kegiatan'};
let queries=0;
const env={DB:{prepare(sql){queries++;return {bind(){return this},async all(){if(sql.includes('FROM album_media m JOIN albums'))throw Error('simulated bank media read failure');if(sql.includes('FROM f4_gallery_photos p'))return {results:[upload]};if(sql.includes('FROM f4_gallery_albums g'))return {results:[album]};return {results:[]}}}}}};
assert.equal((await f4GalleryAdmin(new Request(url),env,null)).status,401);
assert.equal((await f4GalleryAdmin(new Request(url),env,{role:'anggota'})).status,403);assert.equal(queries,0);
let result=await(await f4GalleryAdmin(new Request(url),env,who)).json();
assert.equal(result.partial,true);assert.equal(result.photos.length,1);assert.equal(result.albums.length,1);assert.ok(result.errors.bankMedia);assert.ok(!Object.hasOwn(result,'bankMedia'));
result=await(await f4GalleryAdmin(new Request(url+'?section=photos'),env,who)).json();
assert.equal(result.partial,false);assert.equal(result.photos[0].uploader,'Warga uji');
assert.equal((await f4GalleryAdmin(new Request(url+'?section=__proto__'),env,who)).status,400);
console.log('ADMIN_PARTIAL_READ_AUTH_OK');
const browser=await chromium.launch({headless:true,executablePath:['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync),args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:800}});
 await page.route('https://flamboyan4.web.id/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(path.endsWith('superadmin-documentation.js'))return r.fulfill({contentType:'application/javascript',body:readFileSync('portal-live/superadmin-documentation.js','utf8')});
  if(path.endsWith('.css'))return r.fulfill({contentType:'text/css',body:readFileSync('portal-live/superadmin-documentation.css','utf8')});
  if(path.endsWith('.json'))return r.fulfill({json:{folders:{}}});
  return r.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/portal-live/superadmin-documentation.css"><main style="max-width:995px;margin:auto"><section class="f4-unified-docs" id="root"></section></main>'});
 });
 await page.goto('https://flamboyan4.web.id/');
 await page.evaluate(async({album,upload})=>{
  const {mountDocumentation}=await import('/portal-live/superadmin-documentation.js');
  window.calls=[];window.failPhotos=false;
  await mountDocumentation(document.querySelector('#root'),{initialPortal:'portal',base:'https://api.test/content/',bankApi:'https://api.test/bank/',current:()=>true,bankScoped:()=>false,bankFolderLink:()=>'',create:()=>{},edit:()=>{},confirm:async()=>false,
   send:async url=>{
    window.calls.push(url);
    if(url.endsWith('/admin'))return {ok:true,albums:[album],comments:[],reports:[],errors:{photos:'temporary',bankMedia:'temporary'}};
    if(url.endsWith('section=photos')){if(window.failPhotos)throw Error('temporary outage');return {ok:true,photos:[{...upload,url:'https://example.invalid/photo.jpg'}]}}
    if(url.endsWith('section=bankMedia'))throw Error('bank unavailable');
    return {ok:true,data:[]};
   }});
 },{album,upload});
 await page.getByText('Album warga',{exact:true}).first().waitFor();
 const search=page.getByRole('searchbox',{name:'Cari dokumentasi'});
 assert.equal(await search.evaluate(e=>getComputedStyle(e).height),'44px');
 assert.equal(await search.evaluate(e=>getComputedStyle(e).borderRadius),'10px');
 await search.fill('tidak ditemukan');assert.equal(await page.locator('tbody tr').count(),0);
 await search.clear();
 const row=page.locator('tbody tr').first();
 assert.equal(await page.locator('thead th').first().textContent(),'No');
 assert.equal(await row.locator('td').first().textContent(),'1');
 const spacing=await page.locator('.f4-unified-docs').evaluate(e=>{const a=e.querySelector('.f4-doc-toolbar').getBoundingClientRect(),b=e.querySelector('.f4-admin-note').getBoundingClientRect(),c=e.querySelector('.f4-doc-table').getBoundingClientRect();return [b.top-a.bottom,c.top-b.bottom]});
 assert.ok(spacing.every(x=>x>=0&&x<=12),'compact list spacing');assert.ok((await row.textContent()).includes('Warga uji'));
 const actions=row.locator('.f4-doc-actions');assert.equal(await actions.locator('svg').count(),3);
 assert.equal(await actions.evaluate(e=>getComputedStyle(e).flexWrap),'nowrap');
 const bounds=await actions.locator('button').evaluateAll(nodes=>nodes.map(n=>({w:n.getBoundingClientRect().width,y:n.getBoundingClientRect().y})));
 assert.ok(bounds.every(b=>b.w===34&&Math.abs(b.y-bounds[0].y)<1));
 await row.getByRole('button',{name:'Lihat media'}).click();
 await page.getByText('Foto warga',{exact:true}).first().waitFor();
 assert.equal(await page.locator('tbody tr').count(),1);
 await page.evaluate(()=>window.failPhotos=true);
 await page.getByRole('button',{name:'Muat ulang'}).click();
 await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('Foto warga belum dapat dimuat'));
 assert.equal(await page.locator('tbody tr').count(),1,'retain successful photo during refresh failure');
 assert.ok(await page.evaluate(()=>window.calls.some(x=>x.endsWith('section=photos'))));
 console.log('ADMIN_DOCS_UPLOAD_RETRY_AND_COMPACT_ACTIONS_OK');
}finally{await browser.close()}

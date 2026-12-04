import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const source=readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const {f4CmsPublic,f4CmsAdmin,f4CmsArchiveDispatch}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {f4CmsPublic,f4CmsAdmin,f4CmsArchiveDispatch};').toString('base64'));
const sqlite=new DatabaseSync(':memory:');
sqlite.exec('CREATE TABLE audit_log(id TEXT PRIMARY KEY,actor_account_id TEXT,scope TEXT,action TEXT,target_type TEXT,target_id TEXT,before_json TEXT,after_json TEXT)');
const db={
 prepare(sql){let args=[];return {bind(...next){args=next;return this},async first(){return sqlite.prepare(sql).get(...args)||null},async all(){return {results:sqlite.prepare(sql).all(...args)}},async run(){const r=sqlite.prepare(sql).run(...args);return {meta:{changes:r.changes}}}}},
 async batch(statements){sqlite.exec('BEGIN');try{const out=[];for(const stmt of statements)out.push(await stmt.run());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}
};
const env={DB:db},admin={id:'test-admin',role:'superadmin'},url=new URL('https://api.flamboyan4.web.id/api/v2/admin/website');
const req=(value,origin='https://flamboyan4.web.id')=>new Request(url,{method:'POST',headers:{'content-type':'application/json',Origin:origin},body:JSON.stringify(value)});
const read=slug=>f4CmsPublic(db,new URL('https://api.flamboyan4.web.id/api/v2/public/website'+(slug?'?slug='+slug:'')));
const write=(p,who=admin,origin)=>f4CmsAdmin(req(p,origin),env,who,url);
const initial=await (await read()).json();assert.deepEqual(initial.menu,[]);assert.equal(initial.site,null);assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='f4_cms_entries'").get().n,0);
const page={title:'Laman uji',description:'Deskripsi',layout:'article',menu:true,menuLabel:'Uji',menuOrder:10,blocks:[{type:'heading',text:'Subjudul'},{type:'text',text:'Isi draf'},{type:'image',url:'https://example.com/image.jpg',text:'Foto'},{type:'button',text:'Buka',url:'/dokumentasi/'},{type:'module',module:'agenda',text:''}]};
let p={id:'uji-cms',revision:0,action:'save',value:page};
assert.equal((await write(p,null)).status,401);
assert.equal((await write(p,{id:'w',role:'anggota'})).status,403);
assert.equal((await write(p,admin,'https://evil.invalid')).status,403);
assert.equal((await write(p)).status,200);
assert.equal((await read('uji-cms')).status,404);assert.deepEqual((await (await read()).json()).menu,[]);
assert.equal((await write({...p,action:'publish'})).status,409);
assert.equal((await write({...p,revision:1,action:'publish'})).status,200);
assert.equal((await (await read('uji-cms')).json()).page.blocks[1].text,'Isi draf');assert.equal((await (await read()).json()).menu[0].slug,'uji-cms');
const changed={...page,title:'Draf baru',blocks:[{type:'text',text:'Belum terbit'}]};
assert.equal((await write({...p,revision:2,value:changed})).status,200);
assert.equal((await (await read('uji-cms')).json()).page.title,'Laman uji');
assert.equal((await write({...p,revision:3,action:'restore',restoreRevision:1})).status,200);
const restored=await (await f4CmsAdmin(new Request(url+'?id=uji-cms'),env,admin,new URL(url+'?id=uji-cms'))).json();
assert.equal(restored.entry.draft.title,'Laman uji');assert.equal(restored.versions.length,4);
assert.equal((await write({...p,revision:4,action:'unpublish'})).status,200);
assert.equal((await read('uji-cms')).status,404);
assert.equal((await write({...p,revision:5,value:{...page,blocks:[{type:'button',text:'Bad',url:'javascript:alert(1)'}]}})).status,400);
const defaults=(await (await f4CmsAdmin(new Request(url),env,admin,url)).json()).siteDefault;
defaults.nav[0].visible=false;defaults.title='Judul situs baru';
assert.equal((await write({id:'site',revision:0,action:'save',value:defaults})).status,200);
assert.equal((await (await read()).json()).site,null);
assert.equal((await write({id:'site',revision:1,action:'publish',value:defaults})).status,200);
assert.equal((await (await read()).json()).site.title,'Judul situs baru');
assert.equal((await (await read()).json()).site.nav[0].visible,true);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM audit_log").get().n,7);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM f4_cms_versions").get().n,7);
console.log('CMS_DRAFT_PUBLISH_AUTH_REVISIONS_SQLITE_OK');

const design={global:{contentWidth:1120,controlRadius:12},bank:{primary:'#43a047'}};
assert.equal((await write({id:'site',revision:2,action:'save',value:{...defaults,design}})).status,200);
assert.equal((await (await read()).json()).site.design.global,undefined);
assert.equal((await write({id:'site',revision:3,action:'publish',value:{...defaults,design}})).status,200);
assert.deepEqual((await (await read()).json()).site.design,{global:{contentWidth:1120,controlRadius:12},bank:{primary:'#43A047'}});
assert.equal((await write({id:'site',revision:4,action:'publish',value:{...defaults,design:{bank:{primary:'red;position:fixed'}}}})).status,400);
assert.equal((await write({id:'site',revision:4,action:'publish',value:{...defaults,design:{global:{contentWidth:99999}}}})).status,400);
assert.equal((await write({id:'site',revision:4,action:'publish',value:{...defaults,design:{global:{css:'body{}'}}}})).status,400);
assert.equal((await write({id:'site',revision:4,action:'publish',value:{...defaults,design:{bank:{primary:'#009788'}}}})).status,200);
assert.deepEqual((await (await read()).json()).site.design,{bank:{primary:'#009788'}});
assert.equal((await write({id:'site',revision:5,action:'publish',value:{...defaults,design:{}}})).status,200);
assert.deepEqual((await (await read()).json()).site.design,{});
console.log('CMS_DESIGN_REPLACE_VALIDATE_RESET_OK');

const menuBook={book:['home','monitor','inputdata','bookcash','laporan','riwayat','dataacuan'].map(key=>({key,label:key==='monitor'?'Pantau Iuran':''}))};
const homeOrder=['cash','banner','agenda','arisan','projects','stories','chat'];
assert.equal((await write({id:'site',revision:6,action:'save',value:{...defaults,menus:menuBook,homeOrder}})).status,200);
assert.equal((await (await read()).json()).site.homeOrder,null);
assert.equal((await write({id:'site',revision:7,action:'publish',value:{...defaults,menus:menuBook,homeOrder}})).status,200);
assert.deepEqual((await (await read()).json()).site.homeOrder,homeOrder);
assert.deepEqual((await (await read()).json()).site.menus,menuBook);
assert.equal((await write({id:'site',revision:8,action:'publish',value:{...defaults,menus:{book:menuBook.book.slice(1)},homeOrder}})).status,400);
assert.equal((await write({id:'site',revision:8,action:'publish',value:{...defaults,homeOrder:['cash','cash','agenda','arisan','projects','stories','chat']}})).status,400);
assert.equal((await write({id:'site',revision:8,action:'publish',value:{...defaults,menus:{book:[...menuBook.book.slice(0,4),menuBook.book[5],menuBook.book[4],menuBook.book[6]]}}})).status,400);
assert.equal((await write({id:'site',revision:8,action:'publish',value:{...defaults,homeOrder:null,menus:{}}})).status,200);
assert.deepEqual((await (await read()).json()).site.menus,{});
assert.equal((await (await read()).json()).site.homeOrder,null);
console.log('CMS_MENU_LAYOUT_VALIDATION_PUBLISH_RESET_OK');

const pageStyle={...page,style:{background:'#ffffff',accent:'#5145cd',titleSize:32},blocks:[{type:'text',text:'Styled',style:{align:'center',padding:12}}]};
assert.equal((await write({id:'style-cms',revision:0,action:'publish',value:pageStyle})).status,200);
const styled=(await (await read('style-cms')).json()).page;
assert.equal(styled.style.accent,'#5145CD');assert.deepEqual(styled.blocks[0].style,{align:'center',padding:12});
assert.equal((await write({id:'style-cms',revision:1,action:'publish',value:{...pageStyle,style:{background:'url(https://evil.invalid)'}}})).status,400);
assert.equal((await write({id:'site',revision:9,action:'publish',value:{...defaults,options:{logo:'/assets/logo-flamboyan.svg',favicon:'/assets/logo-flamboyan.svg',entrance:false}}})).status,200);
assert.equal((await (await read()).json()).site.options.entrance,false);
assert.equal((await write({id:'site',revision:10,action:'publish',value:{...defaults,options:{logo:'javascript:alert(1)'}}})).status,400);
console.log('CMS_PAGE_STYLE_SITE_OPTIONS_OK');

const settings={...defaults,components:{cash:{background:'#fafafa',padding:8,radius:10},banner:{hidden:true}},report:{margin:26,brand:'Flamboyan 4',approval:'Humas Flamboyan 4',accent:'#5145cd'},menus:{book:menuBook.book.map((x,i)=>({...x,...(i===0?{icon:'home'}:{})}))}};
assert.equal((await write({id:'site',revision:10,action:'save',value:settings})).status,200);
assert.equal((await (await read()).json()).site.report?.margin,undefined);
assert.equal((await write({id:'site',revision:11,action:'publish',value:settings})).status,200);
const liveSettings=(await (await read()).json()).site;
assert.deepEqual(liveSettings.components,{cash:{background:'#FAFAFA',padding:8,radius:10},banner:{hidden:true}});
assert.equal(liveSettings.report.margin,26);assert.equal(liveSettings.menus.book[0].icon,'home');
for(const bad of [{components:{cash:{hidden:true}}},{components:{cash:{background:'url(x)'}}},{report:{margin:12}},{report:{accent:'red;'}} ,{menus:{book:settings.menus.book.map(x=>({...x,icon:'<svg>'}))}}]){
 assert.equal((await write({id:'site',revision:12,action:'publish',value:{...settings,...bad}})).status,400);
}
assert.equal((await write({id:'site',revision:12,action:'publish',value:defaults})).status,200);
const resetSettings=(await (await read()).json()).site;assert.deepEqual(resetSettings.components,{});assert.deepEqual(resetSettings.report,{});
console.log('CMS_NATIVE_COMPONENT_ICON_PDF_SETTINGS_OK');

const extraComponents={...defaults,components:{'bank-admin-balance':{radius:12},'book-payments':{padding:16},'sa-accounts-panel':{background:'#ffffff'}}};
assert.equal((await write({id:'site',revision:13,action:'save',value:extraComponents})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{});
assert.equal((await write({id:'site',revision:14,action:'publish',value:extraComponents})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{'bank-admin-balance':{radius:12},'book-payments':{padding:16},'sa-accounts-panel':{background:'#FFFFFF'}});
assert.equal((await write({id:'site',revision:15,action:'publish',value:{...defaults,components:{'book-payments':{hidden:true}}}})).status,400);
assert.equal((await write({id:'site',revision:15,action:'publish',value:{...defaults,components:{'body *':{padding:3}}}})).status,400);
assert.equal((await write({id:'site',revision:15,action:'publish',value:defaults})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{});
console.log('CMS_CROSS_PORTAL_COMPONENTS_VALIDATED_OK');

const privateFinance={...defaults,components:{'cash-private':{padding:12},'cash-private-summary':{radius:16},'cash-private-activity':{background:'#ffffff'}}};
assert.equal((await write({id:'site',revision:16,action:'publish',value:privateFinance})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{'cash-private':{padding:12},'cash-private-summary':{radius:16},'cash-private-activity':{background:'#FFFFFF'}});
assert.equal((await write({id:'site',revision:17,action:'publish',value:{...privateFinance,components:{'cash-private':{hidden:true}}}})).status,400);
assert.equal((await write({id:'site',revision:17,action:'publish',value:defaults})).status,200);
console.log('CMS_AUTHENTICATED_FINANCE_COMPONENTS_OK');

const responsive={...defaults,components:{'cash-private-activity':{padding:12,responsive:{phone:{padding:4,background:'#e5e5e5'},tablet:{padding:8},desktop:{radius:16}}}}};
assert.equal((await write({id:'site',revision:18,action:'save',value:responsive})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{});
for(const invalid of [{watch:{padding:2}},{phone:{padding:33}},{tablet:{background:'url(x)'}},{desktop:{hidden:true}},{phone:{responsive:{phone:{padding:4}}}}]){
 assert.equal((await write({id:'site',revision:19,action:'publish',value:{...defaults,components:{banner:{responsive:invalid}}}})).status,400);
}
assert.equal((await write({id:'site',revision:19,action:'publish',value:responsive})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{'cash-private-activity':{padding:12,responsive:{phone:{padding:4,background:'#E5E5E5'},tablet:{padding:8},desktop:{radius:16}}}});
assert.equal((await write({id:'site',revision:20,action:'publish',value:{...defaults,components:{banner:{responsive:{phone:{}}}}}})).status,200);
assert.deepEqual((await (await read()).json()).site.components,{});
console.log('CMS_RESPONSIVE_COMPONENTS_VALIDATED_OK');

const gridConfig={...defaults,components:{'sa-overview-metrics':{columns:2,gap:16,responsive:{phone:{columns:1,gap:8}}}}};
for(const components of [{'sa-overview-metrics':{columns:0}},{'sa-overview-metrics':{columns:4}},{'sa-overview-metrics':{gap:33}},{'book-input-panel':{columns:2}},{'cash-private':{responsive:{phone:{gap:8}}}}]){
 assert.equal((await write({id:'site',revision:21,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:21,action:'publish',value:gridConfig})).status,200);
assert.deepEqual((await (await read()).json()).site.components,gridConfig.components);
console.log('CMS_SCOPED_GRID_VALIDATED_OK');

const metricConfig={...defaults,components:{'sa-overview-metrics':{metricFont:26,metricAlign:'center',responsive:{phone:{metricFont:18,metricAlign:'left'}}}}};
for(const components of [{'sa-overview-metrics':{metricFont:15}},{'sa-overview-metrics':{metricFont:37}},{'sa-overview-metrics':{metricAlign:'justify'}},{'sa-overview-metrics':{responsive:{phone:{metricAlign:'center;display:none'}}}},{'book-input-panel':{metricFont:26}}]){
 assert.equal((await write({id:'site',revision:22,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:22,action:'publish',value:metricConfig})).status,200);
assert.deepEqual((await (await read()).json()).site.components,metricConfig.components);
console.log('CMS_SCOPED_TYPOGRAPHY_VALIDATED_OK');

const boundPage={title:'Binding uji',blocks:[{type:'module',module:'agenda',text:'Agenda',binding:{fields:['location','status'],limit:3,layout:'grid'}}]};
for(const binding of [{fields:['saldoRp']},{fields:['stage']},{fields:['date','date']},{limit:13},{limit:0},{layout:'html'},{url:'https://example.com'}]){
 assert.equal((await write({id:'binding-uji',revision:0,action:'save',value:{...boundPage,blocks:[{...boundPage.blocks[0],binding}]}})).status,400);
}
assert.equal((await write({id:'binding-uji',revision:0,action:'save',value:boundPage})).status,200);
assert.equal((await read('binding-uji')).status,404);
assert.equal((await write({id:'binding-uji',revision:1,action:'publish',value:boundPage})).status,200);
assert.deepEqual((await (await read('binding-uji')).json()).page.blocks[0].binding,boundPage.blocks[0].binding);
console.log('CMS_PUBLIC_MODULE_BINDING_VALIDATED_OK');

const bookNative={...defaults,components:{'book-balance':{metricFont:38,metricAlign:'center',responsive:{phone:{metricFont:28,metricAlign:'left'}}},'book-actions':{columns:2,gap:14,responsive:{phone:{columns:3,gap:8}}}}};
for(const components of [{'book-balance':{metricFont:23}},{'book-balance':{metricFont:45}},{'book-balance':{columns:2}},{'book-actions':{metricAlign:'center'}},{'book-actions':{responsive:{phone:{columns:4}}}}]){
 assert.equal((await write({id:'site',revision:23,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:23,action:'publish',value:bookNative})).status,200);
assert.deepEqual((await (await read()).json()).site.components,bookNative.components);
console.log('CMS_NATIVE_BOOK_GRID_TYPOGRAPHY_VALIDATED_OK');

const bankNative={...defaults,components:{'bank-admin-balance':{metricFont:36,metricAlign:'center',responsive:{phone:{metricFont:28}}},'bank-admin-operations':{columns:1,gap:12,responsive:{desktop:{columns:2,gap:16}}}}};
for(const components of [{'bank-admin-balance':{metricFont:23}},{'bank-admin-balance':{metricFont:45}},{'bank-admin-operations':{columns:3}},{'bank-admin-operations':{responsive:{phone:{columns:3}}}},{'bank-member-balance':{metricFont:23}},{'bank-admin-operations':{metricAlign:'center'}}]){
 assert.equal((await write({id:'site',revision:24,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:24,action:'publish',value:bankNative})).status,200);
assert.deepEqual((await (await read()).json()).site.components,bankNative.components);
console.log('CMS_NATIVE_BANK_GRID_TYPOGRAPHY_VALIDATED_OK');

const portalNative={...defaults,components:{cash:{metricFont:32,metricAlign:'center'},'cash-private-summary':{metricFont:34,metricAlign:'right',responsive:{phone:{metricFont:26}}},arisan:{metricFont:22,metricAlign:'left'},stories:{columns:2,gap:12,responsive:{phone:{columns:1,gap:8}}}}};
for(const components of [{cash:{metricFont:23}},{arisan:{metricFont:33}},{stories:{columns:4}},{stories:{metricFont:30}},{'cash-private-summary':{columns:2}},{arisan:{responsive:{phone:{metricAlign:'justify'}}}}]){
 assert.equal((await write({id:'site',revision:25,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:25,action:'publish',value:portalNative})).status,200);
assert.deepEqual((await (await read()).json()).site.components,portalNative.components);
console.log('CMS_NATIVE_PORTAL_TYPOGRAPHY_GRID_VALIDATED_OK');

const contentNative={...defaults,components:{agenda:{titleFont:19,gap:8,responsive:{phone:{titleFont:17,gap:12}}},projects:{titleFont:18,gap:20,projectColumns:2,responsive:{tablet:{projectColumns:1},phone:{gap:8}}}}};
for(const components of [{agenda:{titleFont:13}},{agenda:{gap:33}},{agenda:{projectColumns:2}},{projects:{projectColumns:4}},{projects:{responsive:{phone:{projectColumns:2}}}},{stories:{titleFont:20}}]){
 assert.equal((await write({id:'site',revision:26,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:26,action:'publish',value:contentNative})).status,200);
assert.deepEqual((await (await read()).json()).site.components,contentNative.components);
console.log('CMS_NATIVE_AGENDA_PROJECT_CONTROLS_VALIDATED_OK');

const bookTypography={...defaults,components:{'book-payments':{titleFont:21,metricFont:28,responsive:{phone:{titleFont:16,metricFont:20}}},'book-recent':{titleFont:19},'book-attention':{titleFont:18}}};
for(const components of [{'book-payments':{metricFont:15}},{'book-payments':{metricFont:33}},{'book-payments':{metricAlign:'center'}},{'book-recent':{metricFont:22}},{'book-attention':{titleFont:25}},{'book-actions':{titleFont:20}},{'book-payments':{responsive:{phone:{metricFont:33}}}},{'book-recent':{responsive:{tablet:{gap:8}}}}]){
 assert.equal((await write({id:'site',revision:27,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:27,action:'publish',value:bookTypography})).status,200);
assert.deepEqual((await (await read()).json()).site.components,bookTypography.components);
console.log('CMS_NATIVE_BOOK_SECTION_TYPOGRAPHY_VALIDATED_OK');

const workLayout={...defaults,components:{'sa-overview-menu':{titleFont:20,gap:18,workColumns:3,responsive:{phone:{gap:10,titleFont:16},tablet:{workColumns:2}}}}};
for(const components of [{'sa-overview-menu':{workColumns:0}},{'sa-overview-menu':{workColumns:4}},{'sa-overview-menu':{titleFont:25}},{'sa-overview-menu':{gap:33}},{'sa-overview-menu':{responsive:{phone:{workColumns:2}}}},{'sa-overview-menu':{metricAlign:'center'}},{'sa-overview-metrics':{workColumns:2}}]){
 assert.equal((await write({id:'site',revision:28,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:28,action:'publish',value:workLayout})).status,200);
assert.deepEqual((await (await read()).json()).site.components,workLayout.components);
console.log('CMS_NATIVE_SUPERADMIN_WORK_LAYOUT_VALIDATED_OK');

const memberTypography={...defaults,components:{'bank-member-balance':{metricFont:36,responsive:{phone:{metricFont:28}}},'bank-saving-balance':{metricFont:38}}};
for(const components of [{'bank-member-balance':{metricFont:45}},{'bank-saving-balance':{metricFont:23}},{'bank-saving-balance':{metricAlign:'center'}},{'bank-member-balance':{responsive:{phone:{metricFont:45}}}},{'bank-member-card':{metricFont:30}}]){
 assert.equal((await write({id:'site',revision:29,action:'publish',value:{...defaults,components}})).status,400);
}
assert.equal((await write({id:'site',revision:29,action:'publish',value:memberTypography})).status,200);
assert.deepEqual((await (await read()).json()).site.components,memberTypography.components);
console.log('CMS_NATIVE_MEMBER_BALANCE_TYPOGRAPHY_VALIDATED_OK');

// Isolated archive verification: use the real published response and no network.
const archiveSite=(await (await read()).json()).site;
const archiveCanonical=v=>Array.isArray(v)?v.map(archiveCanonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,archiveCanonical(v[k])])):v;
const archiveBytes=JSON.stringify(archiveCanonical(archiveSite));
const archiveHash=createHash('sha256').update(archiveBytes).digest('hex');
const archiveDir=mkdtempSync(join(tmpdir(),'f4-archive-'));
const previousCwd=process.cwd(),previousFetch=globalThis.fetch,previousExpected=process.env.EXPECTED_SHA256,previousArgv=process.argv.slice();
try{
 mkdirSync(join(archiveDir,'cloudflare'));
 writeFileSync(join(archiveDir,'cloudflare/worker-terpadu-operasional-teruji.js'),source);
 process.chdir(archiveDir);
 process.argv.push('--snapshot');
 globalThis.fetch=async url=>{
  if(url==='https://api.flamboyan4.web.id/api/v2/public/website')return Response.json({ok:true,site:archiveSite});
  if(url==='https://flamboyan4.web.id/portal-live/direct-shell.js')return new Response('F4LiveStudio');
  throw Error('Unexpected network request');
 };
 process.env.EXPECTED_SHA256='0'.repeat(64);
 await assert.rejects(import('./verify-website-release.mjs?mismatch'),/Published digest does not match/);
 assert.equal(existsSync('website-design/published.json'),false);
 process.env.EXPECTED_SHA256=archiveHash;
 await import('./verify-website-release.mjs?match');
 assert.equal(readFileSync('website-design/published.json','utf8'),archiveBytes+'\n');
 console.log('CMS_GITHUB_ARCHIVE_DIGEST_GUARD_OK');
}finally{
 process.chdir(previousCwd);globalThis.fetch=previousFetch;process.argv.splice(0,process.argv.length,...previousArgv);
 if(previousExpected===undefined)delete process.env.EXPECTED_SHA256;else process.env.EXPECTED_SHA256=previousExpected;
 rmSync(archiveDir,{recursive:true,force:true});
}

const importPayload={id:'site',revision:31,action:'import',value:archiveSite,archiveDigest:archiveHash};
assert.equal((await write({id:'site',revision:30,action:'save',value:{...archiveSite,title:'Draf berbeda'}})).status,200);
assert.equal((await write({...importPayload,archiveDigest:'0'.repeat(64)})).status,400);
assert.equal((await write({...importPayload,revision:30})).status,409);
assert.equal((await write(importPayload,{id:'w',role:'warga'})).status,403);
const malformedArchive={...archiveSite,unexpected:'not part of schema'};
assert.equal((await write({...importPayload,value:malformedArchive,archiveDigest:createHash('sha256').update(JSON.stringify(archiveCanonical(malformedArchive))).digest('hex')})).status,400);
assert.deepEqual((await (await read()).json()).site,archiveSite);
const imported=await write(importPayload);assert.equal(imported.status,200);
const importedEntry=(await imported.json()).entry;
assert.equal(importedEntry.revision,32);assert.deepEqual(importedEntry.draft,archiveSite);assert.deepEqual(importedEntry.published,archiveSite);
assert.deepEqual((await (await read()).json()).site,archiveSite);
assert.equal((await (await f4CmsAdmin(new Request(url+'?id=site'),env,admin,new URL(url+'?id=site'))).json()).versions[0].action,'import');
console.log('CMS_GITHUB_ARCHIVE_IMPORT_DRAFT_ONLY_OK');

const dispatch=(hash=archiveHash,who=admin,origin='https://flamboyan4.web.id',token='fixture-only-token')=>f4CmsArchiveDispatch(req({sha256:hash},origin),{DB:db,F4_GITHUB_ARCHIVE_TOKEN:token},who);
const dispatchCalls=[];const fetchBeforeDispatch=globalThis.fetch;
let dispatchHttpStatus=204;
try{
 globalThis.fetch=async (url,options)=>{dispatchCalls.push({url,options});return new Response(null,{status:dispatchHttpStatus})};
 assert.equal((await dispatch(archiveHash,null)).status,401);
 assert.equal((await dispatch(archiveHash,{id:'member',role:'warga'})).status,403);
 assert.equal((await dispatch(archiveHash,admin,'https://evil.invalid')).status,403);
 assert.equal((await dispatch('wrong')).status,400);
 assert.equal((await dispatch('0'.repeat(64))).status,409);
 assert.equal((await dispatch(archiveHash,admin,'https://flamboyan4.web.id','')).status,503);
 assert.equal(dispatchCalls.length,0);
 const accepted=await dispatch();
 assert.equal(accepted.status,200);assert.equal((await accepted.json()).status,'requested');
 assert.equal(dispatchCalls.length,1);
 assert.equal(dispatchCalls[0].url,'https://api.github.com/repos/Flamboyan4/flamboyan4.github.io/actions/workflows/website-design-archive.yml/dispatches');
 assert.deepEqual(JSON.parse(dispatchCalls[0].options.body),{ref:'main',inputs:{expected_sha256:archiveHash}});
 assert.equal(dispatchCalls[0].options.headers.Authorization,'Bearer fixture-only-token');
 dispatchHttpStatus=403;const refused=await dispatch();assert.equal(refused.status,502);
 assert.ok(!(await refused.text()).includes('fixture-only-token'));
 assert.deepEqual((await (await read()).json()).site,archiveSite);
 assert.equal((await (await f4CmsAdmin(new Request(url+'?id=site'),env,admin,new URL(url+'?id=site'))).json()).entry.revision,32);
 console.log('CMS_ARCHIVE_DISPATCH_AUTH_HASH_SECRET_AND_READONLY_OK');
}finally{globalThis.fetch=fetchBeforeDispatch}

// Compile from real repository HTML and CSS variable contract, never from a mock page.
const {buildDesign,entryPoints}=await import('./build-website-design.mjs');
const buildRoot=mkdtempSync(join(tmpdir(),'f4-design-build-'));
try{
 const buildInput=join(buildRoot,'input'),out=join(buildRoot,'output'),again=join(buildRoot,'again');
 const paths=['cloudflare/worker-terpadu-operasional-teruji.js','portal-live/direct-shell.js',...entryPoints];
 for(const path of paths){const dest=join(buildInput,path);mkdirSync(join(dest,'..'),{recursive:true});writeFileSync(dest,readFileSync(path))}
 const buildSite={...archiveSite,design:{global:{primary:'#123456',contentWidth:1120},bank:{primary:'#43A047',gutter:24},book:{contentWidth:1040}}};
 const buildBytes=JSON.stringify(archiveCanonical(buildSite)),buildHash=createHash('sha256').update(buildBytes).digest('hex');
 mkdirSync(join(buildInput,'website-design'),{recursive:true});
 writeFileSync(join(buildInput,'website-design/published.json'),buildBytes+'\n');
 const options={root:buildInput,expected:buildHash,sourceCommit:'a'.repeat(40)};
 await assert.rejects(buildDesign({...options,expected:'0'.repeat(64),outputDir:out}),/Snapshot digest mismatch/);
 assert.equal(existsSync(out),false);
 const manifest=await buildDesign({...options,outputDir:out});
 assert.equal(manifest.designSha256,buildHash);assert.equal(manifest.sourceCommit,'a'.repeat(40));assert.equal(manifest.scope,'startup-theme-only');
 const css=readFileSync(join(out,'portal-live/website-design-build.css'),'utf8');
 assert.match(css,/html\[data-f4-starting\]\[data-f4-shell="bank"\]\{[^}]*--f4-studio-primary:#43A047;[^}]*--f4-studio-content-width:1120px;[^}]*--f4-studio-gutter:24px/);
 assert.match(css,/html\[data-f4-starting\]\[data-f4-shell="book"\]\{[^}]*--f4-studio-content-width:1040px/);
 assert.ok(!css.includes('!important'));
 for(const path of entryPoints){
  const built=readFileSync(join(out,path),'utf8'),original=readFileSync(path,'utf8');
  assert.equal(built.replace(/\n<link rel="stylesheet" href="\/portal-live\/website-design-build\.css\?v=[a-f0-9]{64}" data-f4-design-build data-f4-persistent="shell">/,''),original);
  assert.equal(createHash('sha256').update(built).digest('hex'),manifest.files[path]);
 }
 assert.deepEqual(await buildDesign({...options,outputDir:again}),manifest);
 for(const path of Object.keys(manifest.files))assert.deepEqual(readFileSync(join(out,path)),readFileSync(join(again,path)));
 assert.equal(existsSync(join(out,'cloudflare')),false);
 console.log('CMS_NATIVE_DESIGN_BUILD_DETERMINISTIC_OVERLAY_OK');
}finally{rmSync(buildRoot,{recursive:true,force:true})}

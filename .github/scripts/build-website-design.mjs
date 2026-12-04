import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';

export const entryPoints=['index.html','agenda/index.html','bank-sampah/index.html','dokumentasi/index.html','keuangan/index.html','laman/index.html','pembukuan/index.html','profil/index.html','rapat/index.html','superadmin/index.html'];
const fields={primary:['--f4-studio-primary','color'],tint:['--f4-studio-tint','color'],line:['--f4-studio-line','color'],contentWidth:['--f4-studio-content-width','px'],gutter:['--f4-studio-gutter','px'],controlRadius:['--f4-studio-control-radius','px'],controlHeight:['--f4-studio-control-height','px'],inputFont:['--f4-studio-input-font','px'],panelRadius:['--f4-studio-panel-radius','px'],sideIcon:['--f4-studio-side-icon','px'],sideRow:['--f4-studio-side-row','px'],gridGap:['--f4-studio-grid-gap','px']};
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const sha256=v=>createHash('sha256').update(v).digest('hex');
export async function buildDesign({root=process.cwd(),expected,sourceCommit,outputDir}){
 assert.match(expected,/^[a-f0-9]{64}$/);
 assert.match(sourceCommit,/^[a-f0-9]{40}$/);
 const site=JSON.parse(readFileSync(resolve(root,'website-design/published.json'),'utf8'));
 const bytes=JSON.stringify(canonical(site));
 assert.equal(sha256(bytes),expected,'Snapshot digest mismatch');
 const worker=readFileSync(resolve(root,'cloudflare/worker-terpadu-operasional-teruji.js'),'utf8');
 const {f4CmsNormalize}=await import('data:text/javascript;base64,'+Buffer.from(worker+'\nexport {f4CmsNormalize};').toString('base64'));
 assert.equal(JSON.stringify(canonical(f4CmsNormalize('site',site))),bytes,'Snapshot is not normalized for this source revision');
 const shell=readFileSync(resolve(root,'portal-live/direct-shell.js'),'utf8');
 for(const [key,[property]] of Object.entries(fields))assert.ok(shell.includes(key+":['"+property+"'"),'Native field mapping changed: '+key);
 const css=['/* Generated from verified public CMS design. Startup-only; live CMS remains authoritative. */'];
 for(const scope of ['portal','bank','book','superadmin']){
  const values={...site.design?.global,...site.design?.[scope]};
  const declarations=Object.entries(fields).flatMap(([key,[property,unit]])=>{
   const value=values[key];
   if(value===undefined)return [];
   assert.ok(unit==='color'?typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value):Number.isInteger(value),'Invalid design value');
   return [property+':'+value+(unit==='px'?'px':'')];
  });
  if(declarations.length){const selector='html[data-f4-starting][data-f4-shell="'+scope+'"]'+(scope==='portal'?',html[data-f4-starting][data-f4-shell="simple"]':'');css.push(selector+'{'+declarations.join(';')+'}');}
 }
 const sheet=css.join('\n')+'\n',asset='portal-live/website-design-build.css';
 const files=new Map([[asset,sheet]]);
 for(const entry of entryPoints){
  const html=readFileSync(resolve(root,entry),'utf8');
  assert.ok(!html.includes('data-f4-design-build'),'Source already contains build stylesheet');
  const marker='<head>';
  assert.equal(html.split(marker).length,2,'Head not unique: '+entry);
  const link='<link rel="stylesheet" href="/'+asset+'?v='+expected+'" data-f4-design-build data-f4-persistent="shell">';
  files.set(entry,html.replace(marker,marker+'\n'+link));
 }
 const manifest={kind:'f4-native-design-build',sourceCommit,designSha256:expected,scope:'startup-theme-only',runtime:'Native CMS remains authoritative; this is an overlay for the checked-out source, not a standalone site.',files:Object.fromEntries([...files].map(([path,text])=>[path,sha256(text)]))};
 files.set('website-design/build-manifest.json',JSON.stringify(manifest,null,2)+'\n');
 for(const [path,text] of files){const destination=resolve(outputDir,path);mkdirSync(dirname(destination),{recursive:true});writeFileSync(destination,text,'utf8')}
 return manifest;
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){
 const outputDir=process.env.BUILD_OUTPUT;
 assert.ok(outputDir,'BUILD_OUTPUT required');
 const result=await buildDesign({expected:String(process.env.EXPECTED_SHA256||'').toLowerCase(),sourceCommit:process.env.SOURCE_COMMIT,outputDir});
 console.log('NATIVE_DESIGN_BUILD_OK '+result.designSha256);
}

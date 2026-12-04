import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const expected=String(process.env.EXPECTED_SHA256||'').trim().toLowerCase();
assert.match(expected,/^[0-9a-f]{64}$/,'Expected SHA-256 must be a 64-character hex digest');
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const digest=v=>createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
const source=readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const {f4CmsNormalize}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {f4CmsNormalize};').toString('base64'));
const response=await fetch('https://api.flamboyan4.web.id/api/v2/public/website',{headers:{Origin:'https://flamboyan4.web.id','Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000),redirect:'error'});
assert.equal(response.status,200,'Public CMS API not healthy');
const data=await response.json();
assert.equal(data.ok,true);assert.ok(data.site,'No published site design');
const actual=digest(data.site);
assert.equal(actual,expected,'Published digest does not match expected design');
f4CmsNormalize('site',data.site);
const shell=await fetch('https://flamboyan4.web.id/portal-live/direct-shell.js',{signal:AbortSignal.timeout(20000),redirect:'error'});
assert.equal(shell.status,200,'Apex shell not available');
assert.ok((await shell.text()).includes('F4LiveStudio'),'Apex shell lacks native builder bridge');
if(process.argv.includes('--snapshot')){
 mkdirSync('website-design',{recursive:true});
 writeFileSync('website-design/published.json',JSON.stringify(canonical(data.site))+'\n',{encoding:'utf8'});
 console.log('Verified public design snapshot written locally.');
}
console.log('PUBLIC_DESIGN_SHA256='+actual);
console.log('REPOSITORY_SCHEMA_AND_PUBLIC_API_OK; read-only verification, no deployment');

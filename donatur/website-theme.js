/* Published presentation only. Donor login and data access stay in the existing API. */
(()=>{
'use strict';
const scope=document.documentElement.dataset.f4DonorTheme;
if(!['donasi','donatur'].includes(scope))return;
const API='https://api.flamboyan4.web.id/api/v2/public/website';
const fields={primary:['primary','color'],tint:['tint','color'],line:['line','color'],contentWidth:['width',760,1440],gutter:['gutter',8,40],controlRadius:['control-radius',4,24],controlHeight:['control-height',36,56],inputFont:['input-font',13,18],panelRadius:['panel-radius',4,28],gridGap:['grid-gap',8,32]};
const defaults={program:['Program','project'],transaction:['Keuangan','cash'],update:['Perkembangan','clock'],partnership:['Kemitraan','donor'],report:['Laporan','book']};
const allowed=new Set(['home','bank','book','cash','cash-out','calendar','clock','image','inventory','project','message','meeting','pay','user','superadmin','donor']);
function safeUrl(value){try{const u=new URL(value,location.origin);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
function icon(button,key){
 const holder=button.querySelector('.donor-tab-icon');if(!holder)return;
 const current=allowed.has(key)?key:defaults[button.dataset.page]?.[1];
 holder.replaceChildren();
 if(current==='cash-out'){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');
   const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M6 12H4V4h16v8h-2M6 7h12M8 7v14h8V7M10 15h4');svg.append(path);holder.append(svg);holder.style.removeProperty('--donor-tab-icon');
 }else{holder.style.setProperty('--donor-tab-icon',"url('/assets/icons/"+current+".svg')")}
}
const originals=new Map();
function applyMenu(site){
 const nav=document.querySelector('.tabs');if(!nav)return;
 const nodes=[...nav.querySelectorAll('button[data-page]')];if(!nodes.length)return;
 for(const n of nodes)if(!originals.has(n.dataset.page))originals.set(n.dataset.page,n);
 const proposed=site?.menus?.donorDashboard;
 const rows=Array.isArray(proposed)&&proposed.length===5&&new Set(proposed.map(r=>r.key)).size===5&&proposed.every(r=>Object.hasOwn(defaults,r.key))?proposed:Object.keys(defaults).map(key=>({key}));
 for(const row of rows){const b=originals.get(row.key);if(!b)continue;const label=typeof row.label==='string'&&row.label.trim()?row.label:defaults[row.key][0];b.querySelector('.donor-tab-label').textContent=label;b.setAttribute('aria-label',label);icon(b,row.icon);nav.append(b)}
}
const brandDefaults=new WeakMap();
const componentKeys=new Set(['donor-intro','donor-summary','donor-program','donor-transaction','donor-receipts','donor-updates','donor-partnership','donor-report']);
const devices=[matchMedia('(min-width: 1024px)'),matchMedia('(min-width: 768px)')];
let publishedSite=null;
function applyComponents(site){
 const device=devices[0].matches?'desktop':devices[1].matches?'tablet':'phone';
 for(const node of document.querySelectorAll('.f4-donor-ui [data-f4-studio-component]')){
  const key=node.dataset.f4StudioComponent;if(!componentKeys.has(key))continue;
  const config=site?.components?.[key]||{},values={...config,...(config.responsive?.[device]||{})};
  for(const field of ['background','padding','radius']){
   const val=values[field],valid=field==='background'?typeof val==='string'&&/^#[0-9a-f]{6}$/i.test(val):Number.isInteger(val)&&val>=0&&val<=32;
   node.toggleAttribute('data-f4-studio-'+field,valid);
   const property='--f4-component-'+field;
   if(valid)node.style.setProperty(property,field==='background'?val:val+'px');else node.style.removeProperty(property);
  }
 }
}
for(const device of devices)device.addEventListener('change',()=>applyComponents(publishedSite));
function apply(site){
 publishedSite=site;
 applyComponents(site);
 const values={...(site?.design?.global||{}),...(site?.design?.[scope]||{})},root=document.documentElement;
 for(const [key,[name,min,max]] of Object.entries(fields)){
   const value=values[key],valid=min==='color'?typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value):Number.isInteger(value)&&value>=min&&value<=max;
   if(valid)root.style.setProperty('--f4-donor-'+name,min==='color'?value:value+'px');else root.style.removeProperty('--f4-donor-'+name);
 }
 for(const [selector,attr,key] of [['.brand img','src','logo'],['link[rel="icon"]','href','favicon']])for(const n of document.querySelectorAll(selector)){
   if(!brandDefaults.has(n))brandDefaults.set(n,n.getAttribute(attr));
   const value=site?.options?.[key];const url=value?safeUrl(value):null;
   const next=url||brandDefaults.get(n);if(next)n.setAttribute(attr,next);
 }
 applyMenu(site);
}
let latest=0;
async function refresh(){
 const version=++latest;
 try{const r=await fetch(API,{credentials:'omit',cache:'no-store'}),d=await r.json();if(version===latest&&r.ok&&d.ok===true)apply(d.site)}catch{}
}
apply(null);void refresh();
if(typeof BroadcastChannel==='function'){
 const channel=new BroadcastChannel('f4-website-presentation-v1');
 channel.addEventListener('message',e=>{if(e.data==='published')void refresh()});
}
window.addEventListener('pageshow',e=>{if(e.persisted)void refresh()});
})();
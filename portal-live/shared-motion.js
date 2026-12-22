/* Shared, presentation-only motion for Flamboyan 4.
   The actual financial text and application state are never replaced. */
(()=>{
 'use strict';
 if(window.F4SharedMotion)return;

 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const canAnimate=typeof Element.prototype.animate==='function';
 const ease='cubic-bezier(.2,.7,.25,1)';
 const amounts=[
  '#sisa-saldo','#saldo-bulan','#bh-balance','#bh-in','#bh-out','#pm-balance',
  '#f4BankAppBalance','#f4BankAdminHeroWarga','#f4BankAdminHeroLingkungan','#f4BankSavingsBalance',
  '.f4-bank-member-balance-value','.rp-bank .rp-saldo','.rp-bank [data-amount]',
  '.rp-cash-main-value strong','.rp-cash-metric strong','.tc-overview .tc-stat strong',
  'body[data-personal-loading] #total','#dashboard #total','#dashboard #income','#dashboard #expense','#wallet-total'
 ].join(',');
 const interactive='button,a[href],[role="button"],[role="tab"],[data-bank-app-route],.media-album-card,.f4g-feed-card,.f4g-album-card';
 const excluded='[disabled],[aria-disabled="true"],[inert],input,select,textarea,[contenteditable],.no-print,.f4-pdf-render-frame,.f4-sheet-handle,.f4-sheet-grip,.personal-sheet-grip';
 const lists='.f4g-home-card,.f4g-feed-card,.f4g-album-card,.media-album-card,.v22-doc-card,.v22-member-feed-post,#home-wallets>.wallet-card';
 const style=document.createElement('style');style.dataset.f4Persistent='shell';
 style.textContent='[data-f4-count-visual]{position:relative;color:transparent;-webkit-text-fill-color:transparent;font-variant-numeric:tabular-nums}[data-f4-count-visual]::after{content:attr(data-f4-count-visual);position:absolute;inset:0;color:var(--f4-count-color);-webkit-text-fill-color:var(--f4-count-color);font:inherit;font-variant-numeric:tabular-nums;white-space:inherit;text-align:inherit;pointer-events:none}';
 document.head.append(style);
 const seen=new WeakSet(),seenKeys=new Set(),running=new Map(),entered=new WeakSet(),pressed=new Map(),pressAnimations=new WeakMap();
 const formatter=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0});
 let queued=false,observer;
 function shown(node){
  if(!node.isConnected||node.closest('[hidden],.hidden,[inert],[aria-hidden="true"]'))return false;
  const r=node.getBoundingClientRect(),v=getComputedStyle(node);
  return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight+40&&v.visibility!=='hidden'&&v.display!=='none'&&v.opacity!=='0';
 }
 function enabled(){return canAnimate&&!reduced.matches&&!document.hidden&&!document.documentElement.hasAttribute('data-f4-studio-no-entrance')}
 function finish(node){const state=running.get(node);if(!state)return;cancelAnimationFrame(state.raf);running.delete(node);node.removeAttribute('data-f4-count-visual');node.style.removeProperty('--f4-count-color')}
 function parseMoney(text){
  // Only explicitly identified balance values with an exact Rupiah format.
  const m=text.match(/^([+−-]?\s*Rp\s*)([−-]?)(\d{1,3}(?:\.\d{3})+|\d+)(\s*)$/i);
  if(!m)return null;const n=Number(m[3].replace(/\./g,''));if(!Number.isSafeInteger(n)||n===0)return null;
  return {n,prefix:m[1]+m[2],suffix:m[4]};
 }
 function amountKey(node){
  const route=location.pathname+'?'+(new URLSearchParams(location.search).get('halaman')||'');
  if(node.id)return route+'#'+node.id;
  const group=node.closest('.tc-stat,.rp-cash-main-value,.rp-cash-metric,.rp-bank');
  const label=node.dataset.amount||group?.querySelector('small')?.textContent||node.className;
  return route+'|'+String(label||'').trim();
 }
 function count(node){
  if(seen.has(node)||running.has(node)||node.children.length||!shown(node)||!enabled())return;
  const final=node.textContent,parsed=parseMoney(final.trim());if(!parsed)return;
  const key=amountKey(node);if(seenKeys.has(key))return;
  // Retain the full amount in the original text node (including for screen
  // readers/copying). Mask changes cancel presentation before another paint.
  seen.add(node);seenKeys.add(key);const s={final,raf:0};running.set(node,s);
  const color=getComputedStyle(node).color;
  node.style.setProperty('--f4-count-color',color);node.dataset.f4CountVisual=parsed.prefix+'0'+parsed.suffix;
  const start=performance.now();
  function tick(now){
   if(node.textContent!==final||!shown(node)||!enabled()){finish(node);return}
   const t=Math.min(1,(now-start)/500);if(t===1){finish(node);return}
   node.dataset.f4CountVisual=parsed.prefix+formatter.format(Math.round(parsed.n*(1-Math.pow(1-t,3))))+parsed.suffix;
   s.raf=requestAnimationFrame(tick);
  }
  s.raf=requestAnimationFrame(tick);
 }
 function scan(){
  queued=false;for(const [node,state] of running)if(node.textContent!==state.final||!shown(node)||!enabled())finish(node);
  if(!enabled())return;
  document.querySelectorAll(amounts).forEach(count);
 }
 // Observe content blocks, never navigation rails, sticky controls or whole routes.
 // The implicit viewport also clips against the shell's nested scroll container.
 const blocks=[
  lists,'#f4-portal-home-main>section:not(#keuangan,#rencana,#cerita-warga),#cerita-warga>.f4g-home-options,#keuangan>.f4-cash-section-title',
  '#keuangan>.f4-cash-overview,#f4-private-transactions,#calendar-wrapper,#f4-agenda-panel>.f4-agenda-desktop-heading,#f4-mobile-agenda,#f4-upcoming-agenda,#container-rencana',
  '#f4BankAppHome>*:not(#f4MemberContent,#f4MemberAside,#f4BankAdminInsights,#f4BankAdminOperations,#f4BankAdminShortcuts)',
  '#f4BankAdminOperations>button,#f4BankAdminShortcuts>h2,.f4-bank-admin-shortcut-grid>button,.f4-bank-admin-insight-panel',
  '#f4MemberContent>.v14-panel,#f4MemberAside>*,.f4-bank-screen>*,#v12Private>*,#v11Public .v17-public-main>:not(.f4-public-editorial,.f4-public-detail-grid),.f4-public-introduction>*,.f4-public-editorial>section,.f4-public-detail-grid>*',
  '#dashboardView .section>[id^="page"]:not(#pageDashboard,#pagePribadi)>:is(h2,.toolbar,.desc,.stats,.tablewrap,.f4-bank-own-mode-tabs,.f4-analisis-card)',
  '#pageSetoran .f4-weight-line,#pageSetoran .f4-entry-top-fields,#setoranForm .f4-entry-goods-heading,#saleForm>.f4-sale-top-fields,#saleForm>.f4-sale-main',
  '#page-heading,.f4-book-workspace>.tab-panel>:not(.bh-grid),#tab-home .bh-main>section,#tab-home .bh-secondary>section,#tab-home .bh-action,#f4-account-page main>:is(section,div,h1):not(.sa-overview-grid),.sa-overview-grid>.sa-card',
  '#f4-resident-content>:not(.rp-agenda-layout,.rp-personal-layout,.rp-finance-body,.rp-finance-header),.rp-finance-body [data-f4-finance-enter],.rp-agenda-calendar,.rp-agenda-list-head,.rp-event,body.f4-direct-simple>main>:is(section,div):not(#f4-resident-content,#media-albums-section),.f4g-album-tools,.f4-rapat-file-card',
  '#dashboard>.intro,#dashboard>.summary-grid>.summary-card,#dashboard>.tab-panel',
  '#dashboard .balance,#dashboard .quick-actions,#dashboard .free-overview,#dashboard .dashboard-section,#app>section:not(#dashboard)>:is(section,article,.card)'
 ].join(',');
 const omit='dialog,[role="dialog"],[aria-modal="true"],[data-f4-persistent],#f4-shell-top,#f4-shell-bottom,#f4-resident-tools,nav:not(.bh-actions),#f4-sa-sidebar,#sideNav,#side-drawer,.f4-sheet-overlay-root,.f4-sheet-draggable,.f4-loading-skeleton,.f4-pdf-render-frame';
 const pending=new Set(),entrances=new Map();
 // Replacing the catalog for the next resident must not replay the same rows.
 const weighed=new WeakMap();
 const step=95;
 let viewport,stageFrame=0,nextStart=0;
 function covered(){
  return document.documentElement.matches('[data-f4-starting],[data-f4-swapping],.f4-bank-auth-pending')||
   !!document.querySelector('#f4-route-loading:not([hidden]),body[data-personal-loading]');
 }
 // Keep layout and the intersection rectangle stable. Print all pending content.
 style.textContent+='@media screen and (prefers-reduced-motion:no-preference){[data-f4-await-view]:not(:focus-within){opacity:0}}';
 function releaseBlock(node){
  pending.delete(node);viewport?.unobserve(node);node.removeAttribute('data-f4-await-view');
 }
 function stopStage(){
  viewport?.disconnect();nextStart=0;
  for(const node of pending)releaseBlock(node);
  for(const animation of entrances.values())animation.cancel();
  entrances.clear();
 }
 function reveal(entries){
  if(!enabled()||covered()){stopStage();return}
  const batch=entries.filter(e=>pending.has(e.target)&&e.isIntersecting&&e.intersectionRatio>=0.001&&e.intersectionRect.height>0&&e.intersectionRect.width>0)
   .sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top||a.boundingClientRect.left-b.boundingClientRect.left);
  const now=performance.now();
  let delay=Math.max(0,nextStart-now);
  // Shorten the intervals on dense screens without making the tail appear together.
  // Data can arrive just after its heading. Start behind the preceding batch,
  // then tighten intervals on long lists so a fast scroll stays responsive.
  const budget=Math.max(240,Math.min(620,880-delay));
  const spacing=Math.min(step,budget/Math.max(1,batch.length-1));
  for(const {target:node} of batch){
   if(!node.isConnected){releaseBlock(node);continue}
   if(node.closest('[hidden],.hidden,[inert],[aria-hidden="true"]')||getComputedStyle(node).visibility==='hidden'){
    releaseBlock(node);continue;
   }
   releaseBlock(node);entered.add(node);
   if(node.matches('.f4-weight-line')){
    const host=node.parentElement;
    if(!weighed.has(host))weighed.set(host,new Set());
    weighed.get(host).add(node.querySelector('input')?.dataset.item||node.textContent);
   }
   if(node.matches(':focus-within')||node.closest(omit))continue;
   const a=node.animate([{opacity:0,translate:'0 18px'},{opacity:1,translate:'0 0'}],
    {duration:460,delay,easing:'cubic-bezier(.22,.68,.28,1)',fill:'backwards'});
   entrances.set(node,a);
   a.onfinish=a.oncancel=()=>entrances.delete(node);
   delay+=spacing;
  }
  if(batch.length)nextStart=now+Math.min(delay,700);
 }
 function shouldTrack(node){
  if(entered.has(node)||pending.has(node)||node.matches('script,style,link,nav,header,dialog,form,input,textarea,template')||node.closest(omit))return;
  if(node.closest('[hidden],.hidden,[inert],[aria-hidden="true"]'))return;
  if(node.matches('.f4-weight-line')&&weighed.get(node.parentElement)?.has(node.querySelector('input')?.dataset.item||node.textContent)){
   entered.add(node);return;
  }
  const css=getComputedStyle(node);
  if(css.visibility==='hidden'||css.display==='none'||css.display==='contents'||css.position==='fixed'||css.position==='sticky'||css.opacity==='0')return;
  // Do not translate a container with a fixed dialog or cover interactive overlays.
  if(node.querySelector('dialog,[aria-modal="true"],#sideNav,#f4-direct-sidebar,#f4-sa-sidebar'))return;
  return true;
 }
 function stage(){
  if(stageFrame)cancelAnimationFrame(stageFrame);stageFrame=0;
  if(!enabled()||covered()||!window.IntersectionObserver){stopStage();return}
  viewport??=new IntersectionObserver(reveal,{threshold:[0,0.001]});
  for(const node of pending)if(!node.isConnected||node.closest('[hidden],.hidden,[inert],[aria-hidden="true"]'))releaseBlock(node);
  for(const [node,animation] of entrances)if(!node.isConnected){animation.cancel();entrances.delete(node)}
  if(!pending.size&&!entrances.size)nextStart=0;
  // Read layout first, then mark the new batch without a layout flush per item.
  const targets=[];
  document.querySelectorAll(blocks).forEach(node=>{if(shouldTrack(node))targets.push(node)});
  for(const node of targets){
   pending.add(node);node.setAttribute('data-f4-await-view','');viewport.observe(node);
  }
 }
 function requestStage(){if(!stageFrame)stageFrame=requestAnimationFrame(stage)}
 function skipStage(event){
  for(let n=event.target;n instanceof Element;n=n.parentElement){
   if(pending.has(n)){releaseBlock(n);entered.add(n)}
   entrances.get(n)?.cancel();
  }
 }
 // Dropdown geometry and focus remain owned by the caller. Animate only the surface.
 function surface(panel,closing=false,kind='dropdown'){
  if(!enabled()||!panel?.isConnected)return null;
  const start=kind==='sheet'?{transform:'translateY(calc(100% + 12px))'}:
   {opacity:0,translate:kind==='dialog'?'0 12px':'0 -5px'};
  const end=kind==='sheet'?{transform:'translateY(0)'}:{opacity:1,translate:'0 0'};
  return panel.animate(closing?[end,start]:[start,end],{
   duration:kind==='sheet'?245:kind==='dialog'?(closing?170:265):(closing?125:205),
   easing:closing?'cubic-bezier(.4,0,.68,.5)':ease,fill:'backwards'
  });
 }
 window.F4SharedMotion={stage,surface};
 function schedule(){if(!queued){queued=true;requestAnimationFrame(scan)}}
 function startPress(event){
  if(!enabled()||event.button!==0||!event.isPrimary)return;
  const node=event.target instanceof Element?event.target.closest(interactive):null;
  if(!node||node.closest(excluded)||node.matches('[aria-disabled="true"]'))return;
  pressAnimations.get(node)?.cancel();
  const animation=node.animate([{scale:'1'},{scale:'.975'}],{duration:100,easing:ease,fill:'forwards'});
  pressAnimations.set(node,animation);pressed.set(event.pointerId,{node,x:event.clientX,y:event.clientY});
 }
 function release(id){
  const item=pressed.get(id);if(!item)return;pressed.delete(id);const node=item.node;pressAnimations.get(node)?.cancel();
  if(enabled()&&node.isConnected){const animation=node.animate([{scale:'.975'},{scale:'1'}],{duration:200,easing:ease});pressAnimations.set(node,animation)}
 }
 function setup(){
  document.addEventListener('focusin',skipStage,true);
  document.addEventListener('pointerdown',skipStage,true);
  stage();
  observer=new MutationObserver(records=>{
   for(const [node,state] of running)if(node.textContent!==state.final||!node.isConnected)finish(node);
   if(records.some(r=>r.attributeName==='data-f4-starting'||r.attributeName==='data-f4-swapping'||r.attributeName==='data-personal-loading'))stage();
   else if(records.some(r=>r.type==='attributes'&&(
     r.attributeName!=='class'||r.target.matches('body,html,.hidden,.tab-panel,.f4-bank-screen,[id^="page"]')||r.oldValue?.split(' ').includes('hidden')
    )||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('svg,path,use,option'))))requestStage();
   if(records.some(r=>r.type==='childList'||r.type==='characterData'||r.type==='attributes'))schedule();
  });
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,
   attributeFilter:['class','hidden','open','aria-hidden','inert','data-f4-starting','data-f4-swapping','data-personal-loading','data-f4-studio-no-entrance']});
  document.addEventListener('pointerdown',startPress,{passive:true,capture:true});
  document.addEventListener('pointerup',e=>release(e.pointerId),{passive:true,capture:true});
  document.addEventListener('pointercancel',e=>release(e.pointerId),{passive:true,capture:true});
  document.addEventListener('pointermove',e=>{const p=pressed.get(e.pointerId);if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>10)release(e.pointerId)},{passive:true,capture:true});
  document.addEventListener('f4:portal-changed',()=>{for(const node of running.keys())finish(node);requestStage();schedule()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopStage();for(const node of running.keys())finish(node);for(const id of pressed.keys())release(id)}else{requestStage();schedule()}});
  window.addEventListener('pageshow',()=>{requestStage();schedule()});
  reduced.addEventListener?.('change',()=>{for(const node of running.keys())finish(node);requestStage();schedule()});
  // Balance changes and staged content have separate lifecycles.
  window.addEventListener('scroll',schedule,{passive:true,capture:true});
  schedule();
 }
 if(document.body)setup();else document.addEventListener('DOMContentLoaded',setup,{once:true});
})();

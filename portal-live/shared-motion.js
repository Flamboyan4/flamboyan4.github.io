/* Shared, presentation-only motion for Flamboyan 4.
   The actual financial text and application state are never replaced. */
(()=>{
 'use strict';
 if(window.F4SharedMotion)return;
 window.F4SharedMotion=true;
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
  const lists='.f4g-feed-card,.f4g-album-card,.media-album-card,.v22-doc-card,.v22-member-feed-post,#home-wallets>.wallet-card';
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
 // New list items are staged in the mutation microtask, before their first
 // paint. Existing items (including those revealed by scrolling) never replay.
 // The shared mobile sheet controller and native dialog CSS own their own
 // entrance/drag transforms. Do not place another animation on their panels.
 function stageNewItems(records){
  const candidates=new Set();
  for(const record of records)for(const node of record.addedNodes||[]){
   if(node.nodeType!==1)continue;
   if(node.matches(lists))candidates.add(node);
   for(const child of node.querySelectorAll(lists))candidates.add(child);
  }
  const covered=document.documentElement.matches('[data-f4-starting],[data-f4-swapping]')||
   !!document.querySelector('#f4-route-loading:not([hidden]),body[data-personal-loading]');
  let index=0;
  for(const node of candidates){
   if(entered.has(node))continue;entered.add(node);
   if(covered||!enabled()||!shown(node)||index>=6||node.closest('dialog,.f4-sheet-draggable,.f4-sheet-overlay-root'))continue;
   if([...candidates].some(parent=>parent!==node&&parent.contains(node)))continue;
   node.animate([{translate:'0 16px'},{translate:'0 0'}],{duration:280,delay:index++*45,easing:ease,fill:'backwards'});
  }
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(scan)}}
 function startPress(event){
  if(!enabled()||event.button!==0||!event.isPrimary)return;
  const node=event.target instanceof Element?event.target.closest(interactive):null;
  if(!node||node.closest(excluded)||node.matches('[aria-disabled="true"]'))return;
  pressAnimations.get(node)?.cancel();
  const animation=node.animate([{scale:'1'},{scale:'.96'}],{duration:100,easing:ease,fill:'forwards'});
  pressAnimations.set(node,animation);pressed.set(event.pointerId,{node,x:event.clientX,y:event.clientY});
 }
 function release(id){
  const item=pressed.get(id);if(!item)return;pressed.delete(id);const node=item.node;pressAnimations.get(node)?.cancel();
  if(enabled()&&node.isConnected){const animation=node.animate([{scale:'.96'},{scale:'1.012',offset:.68},{scale:'1'}],{duration:200,easing:ease});pressAnimations.set(node,animation)}
 }
 function setup(){
  document.querySelectorAll(lists).forEach(n=>entered.add(n));
  observer=new MutationObserver(records=>{
   for(const [node,state] of running)if(node.textContent!==state.final||!node.isConnected)finish(node);
   stageNewItems(records);
   if(records.some(r=>r.type==='childList'||r.type==='characterData'||r.type==='attributes'))schedule();
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','hidden','open','aria-hidden','inert']});
  document.addEventListener('pointerdown',startPress,{passive:true,capture:true});
  document.addEventListener('pointerup',e=>release(e.pointerId),{passive:true,capture:true});
  document.addEventListener('pointercancel',e=>release(e.pointerId),{passive:true,capture:true});
  document.addEventListener('pointermove',e=>{const p=pressed.get(e.pointerId);if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>10)release(e.pointerId)},{passive:true,capture:true});
  document.addEventListener('f4:portal-changed',()=>{for(const node of running.keys())finish(node);schedule()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const node of running.keys())finish(node);for(const id of pressed.keys())release(id)}else schedule()});
  window.addEventListener('pageshow',schedule);
  reduced.addEventListener?.('change',()=>{for(const node of running.keys())finish(node);schedule()});
  // Money may enter the viewport on scroll; list entrances only run on insertion.
  window.addEventListener('scroll',schedule,{passive:true,capture:true});
  schedule();
 }
 if(document.body)setup();else document.addEventListener('DOMContentLoaded',setup,{once:true});
})();

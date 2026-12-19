/* Shared, presentation-only motion for Flamboyan 4.
   The actual financial text and application state are never replaced. */
(()=>{
 'use strict';
 if(window.F4SharedMotion)return;
 window.F4SharedMotion=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const canAnimate=typeof Element.prototype.animate==='function';
 const ease='cubic-bezier(.22,.72,.24,1)';
 const amounts=[
  '#sisa-saldo','#saldo-bulan','#bh-balance','#bh-in','#bh-out','#pm-balance',
  '#f4BankAppBalance','#f4BankAdminHeroWarga','#f4BankAdminHeroLingkungan','#f4BankSavingsBalance',
  '.f4-bank-member-balance-value','.rp-bank .rp-saldo','.rp-bank [data-amount]',
  '.rp-cash-main-value strong','.rp-cash-metric strong','.tc-overview .tc-stat strong',
  'body[data-personal-loading] #total','#dashboard #total','#dashboard #income','#dashboard #expense','#wallet-total'
 ].join(',');
 const interactive='button,a[href],[role="button"],[role="tab"],[data-bank-app-route],.media-album-card,.f4g-feed-card,.f4g-album-card';
 const excluded='[disabled],[aria-disabled="true"],[inert],input,select,textarea,[contenteditable],.no-print,.f4-pdf-render-frame';
 const panels='dialog[open],#f4-direct-dialog > section,#f4-chat-sheet > .f4-chat-sheet-panel,#f4-resident-sheet .f4-resident-sheet-panel,#credentialModal > .f4-bank-credential-panel,.edit-modal:not(.hidden) .edit-modal-card,.f4-ui-dialog .f4-ui-dialog-panel,.f4-control-overlay > .f4-control-panel,#f4-superadmin-confirm .f4-sa-confirm-panel,.f4-pm-shade .f4-pm-dialog,#modal-rekening > .f4-account-dialog,.f4g-overlay > .f4g-panel,.f4-kas-action-sheet > .f4-kas-sheet-panel,#f4-direct-account-menu:not([hidden])';
 const lists='.f4g-feed-card,.f4g-album-card,.media-album-card,.v22-doc-card,.v22-member-feed-post,#home-wallets>.wallet-card';
 const style=document.createElement('style');style.dataset.f4Persistent='shell';
 style.textContent='[data-f4-count-visual]{position:relative;color:transparent;-webkit-text-fill-color:transparent;font-variant-numeric:tabular-nums}[data-f4-count-visual]::after{content:attr(data-f4-count-visual);position:absolute;inset:0;color:var(--f4-count-color);-webkit-text-fill-color:var(--f4-count-color);font:inherit;font-variant-numeric:tabular-nums;white-space:inherit;text-align:inherit;pointer-events:none}';
 document.head.append(style);
 const seen=new WeakSet(),seenKeys=new Set(),running=new Map(),entered=new WeakSet(),visiblePanels=new Set(),panelAnimations=new WeakMap(),pressed=new Map(),pressAnimations=new WeakMap();
 const formatter=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0});
 let queued=false,lastOrigin=null,observer;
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
  const candidates=[...document.querySelectorAll(panels)].filter(shown);
  const active=new Set(candidates.filter(n=>!candidates.some(parent=>parent!==n&&parent.contains(n))));
  for(const old of visiblePanels)if(!active.has(old)){visiblePanels.delete(old);panelAnimations.get(old)?.cancel()}
  for(const panel of active){
   if(visiblePanels.has(panel))continue;visiblePanels.add(panel);
   const rect=panel.getBoundingClientRect(),sheet=rect.bottom>=innerHeight-12&&rect.width>=innerWidth*.82;
   const source=lastOrigin&&performance.now()-lastOrigin.time<700?lastOrigin:null;
   const origin=source?Math.round(Math.max(0,Math.min(rect.width,source.x-rect.left)))+'px '+Math.round(Math.max(0,Math.min(rect.height,source.y-rect.top)))+'px':'50% 50%';
   // The existing sheet uses its own drag geometry. Individual transform
   // properties are additive to its original transform, not a replacement.
   const animation=panel.animate(sheet?[{opacity:.55,translate:'0 16px'},{opacity:1,translate:'0 0'}]:[{opacity:.2,scale:'.97',transformOrigin:origin},{opacity:1,scale:'1',transformOrigin:origin}],{duration:250,easing:ease});
   panelAnimations.set(panel,animation);
  }
  const fresh=[...document.querySelectorAll(lists)].filter(n=>!entered.has(n)&&shown(n)).slice(0,8);
  fresh.forEach((n,i)=>{entered.add(n);n.animate([{opacity:.4,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:220,delay:i*50,easing:ease,fill:'backwards'})});
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(scan)}}
 function startPress(event){
  if(!enabled()||event.button!==0||!event.isPrimary)return;
  const node=event.target instanceof Element?event.target.closest(interactive):null;
  if(!node||node.closest(excluded)||node.matches('[aria-disabled="true"]'))return;
  lastOrigin={x:event.clientX,y:event.clientY,time:performance.now()};
  pressAnimations.get(node)?.cancel();
  const animation=node.animate([{scale:'1'},{scale:'.96'}],{duration:100,easing:ease,fill:'forwards'});
  pressAnimations.set(node,animation);pressed.set(event.pointerId,{node,x:event.clientX,y:event.clientY});
 }
 function release(id){
  const item=pressed.get(id);if(!item)return;pressed.delete(id);const node=item.node;pressAnimations.get(node)?.cancel();
  if(enabled()&&node.isConnected){const animation=node.animate([{scale:'.96'},{scale:'1.012',offset:.68},{scale:'1'}],{duration:200,easing:ease});pressAnimations.set(node,animation)}
 }
 function setup(){
  observer=new MutationObserver(records=>{
   for(const [node,state] of running)if(node.textContent!==state.final||!node.isConnected)finish(node);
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
  // When a previously loaded card becomes visible, play once without
  // restarting on every scroll or every fresh data response.
  window.addEventListener('scroll',schedule,{passive:true,capture:true});
  schedule();
 }
 if(document.body)setup();else document.addEventListener('DOMContentLoaded',setup,{once:true});
})();

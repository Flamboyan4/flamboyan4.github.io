/* Flamboyan 4 staging — reusable request-bound status lifecycle.
   Does not intercept fetch, does not use arbitrary hide timers,
   and never substitutes a successful/empty response for an API error. */
(function(){
 'use strict';
 const sequences=new WeakMap();
 const find=target=>typeof target==='string'?document.getElementById(target):target;
 function mark(target,state,text,token){
   const node=find(target);
   if(!node)return false;
   if(token!=null&&sequences.get(node)!==token)return false;
   node.dataset.f4State=state;
   node.hidden=state==='success';
   // The older portals also use Tailwind's .hidden class; keep both states aligned.
   node.classList?.toggle('hidden',state==='success');
   if(state==='success'){node.textContent='';node.removeAttribute('aria-busy');return true}
   node.textContent=String(text||'');
   node.setAttribute('role',state==='error'?'alert':'status');
   if(state==='loading')node.setAttribute('aria-busy','true');
   else node.removeAttribute('aria-busy');
   return true;
 }
 function begin(target,text){
   const node=find(target);
   if(!node)return null;
   const token=(sequences.get(node)||0)+1;
   sequences.set(node,token);
   mark(node,'loading',text,token);
   return token;
 }
 const success=(target,token)=>mark(target,'success','',token);
 const empty=(target,text,token)=>mark(target,'empty',text,token);
 const error=(target,text,token)=>mark(target,'error',text,token);
 async function run(target,message,request,{isEmpty,onSuccess,onEmpty,onError}={}){
   const token=begin(target,message);
   try{
     const result=await(typeof request==='function'?request():request);
     if(isEmpty?.(result)){empty(target,onEmpty||'Belum ada data.',token)}
     else{success(target,token);onSuccess?.(result)}
     return result;
   }catch(ex){
     if(ex?.name==='AbortError'){success(target,token);throw ex}
     error(target,typeof onError==='function'?onError(ex):onError||ex.message||'Gagal mengambil data.',token);
     throw ex;
   }
 }
 // For module-owned placeholders only. No interception of financial values,
 // writes, user input, or arbitrary user-generated text.
 const placeholderSelector=[
   '.rp-empty','.sa-metric-hint','.f4-admin-note','.bh-muted',
   '#bh-balance-note','#bh-pay-note','#bh-recent','#bh-due-list',
   '#bh-fines','#bh-loans','#bh-advances','#v17PublicMetrics',
   '#v17Inventory','#v17Albums','#v22DocList','#f4-project-empty',
   '#kas-tbody-belum td[colspan]','#kas-tbody-batch td[colspan]',
   '#admin-state','#startup','#admin-state>p','#startup>p','[data-f4-placeholder]'
 ].join(',');
 const loadingText=/^(?:Memuat|Memeriksa)(?:\s+[^\n]{1,120})?(?:…|\.{3})$/i;
 const eligible=node=>node instanceof Element&&node.matches(placeholderSelector)&&!node.closest('button,input,select,textarea,nav,header,[contenteditable],#f4-startup-screen,#f4-route-loading')&&node.childElementCount===0;
 function sync(node){
   if(!(node instanceof Element))return;
   if(eligible(node)&&loadingText.test(node.textContent.trim()))node.setAttribute('data-f4-placeholder','shimmer');
   else if(node.getAttribute('data-f4-placeholder')==='shimmer')node.removeAttribute('data-f4-placeholder');
 }
 function scan(root=document){
   if(root instanceof Element)sync(root);
   root.querySelectorAll?.(placeholderSelector).forEach(sync);
 }
 // Observe local text replacement, not requests or whole-document polling.
 // A skeleton disappears as soon as the owning renderer provides its result.
 const pending=new Set();let queued=false;
 const flush=()=>{queued=false;for(const node of pending){if(node.isConnected)scan(node)}pending.clear()};
 function schedule(node){if(!(node instanceof Element))return;pending.add(node);if(!queued){queued=true;queueMicrotask(flush)}}
 function start(){
   scan();
   new MutationObserver(records=>{
     for(const record of records){
       const target=record.target.nodeType===1?record.target:record.target.parentElement;
       if(target?.matches(placeholderSelector))schedule(target);
       for(const node of record.addedNodes||[])if(node.nodeType===1)schedule(node);
     }
   }).observe(document.body,{childList:true,characterData:true,subtree:true});
 }
 if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
 // Explicit region state for numeric cards, charts and tables. Callers own
 // the data and must provide the correct empty/error state on completion.
 function section(target,loading){
   const node=find(target);if(!node)return;
   if(loading){node.setAttribute('aria-busy','true');node.setAttribute('data-f4-section-loading','')}
   else{node.removeAttribute('aria-busy');node.removeAttribute('data-f4-section-loading')}
 }
 window.F4Loading=Object.freeze({begin,success,empty,error,run,section,scan});
})();
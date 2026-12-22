/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/ui-dialog.js",function(__f4){


/* Flamboyan 4 — website-owned asynchronous dialogs, mobile and desktop.
   Never intercept native window.confirm/alert/prompt globally. */
(()=>{
'use strict';
if(__f4.window.f4UiDialog)return;
const style=__f4.globals.document.createElement('style');
style.textContent=`
.f4-ui-dialog{position:fixed;inset:0;z-index:2147483000;
 background:rgba(18,32,44,.54);display:flex;align-items:center;
 justify-content:center;padding:18px;box-sizing:border-box;
 font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.f4-ui-dialog[hidden]{display:none}
.f4-ui-dialog *{box-sizing:border-box}
.f4-ui-dialog-panel{width:min(100%,440px);max-height:min(90dvh,700px);overflow-y:auto;
 background:#fff;border:1px solid #dce8e4;border-radius:20px;padding:24px;
 box-shadow:0 24px 70px rgba(12,27,23,.25)}
.f4-ui-dialog-header{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.f4-ui-dialog-icon{display:grid;place-items:center;width:42px;height:42px;flex:none;
 border-radius:13px;background:var(--f4-color-blue-soft,#F2F6FF);color:var(--f4-color-blue,#2451B8)}
.f4-ui-dialog[data-portal=superadmin] .f4-ui-dialog-icon{background:var(--f4-color-blue-soft,#F2F6FF);color:var(--f4-color-blue,#2451B8)}
.f4-ui-dialog-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.f4-ui-dialog h2{margin:0;font-size:19px;line-height:1.35;font-weight:750;color:#213b36}
.f4-ui-dialog p{margin:12px 0 20px;white-space:pre-line;overflow-wrap:anywhere;
 font-size:14px;line-height:1.55;color:#5a6e69}
.f4-ui-dialog input{display:block;width:100%;padding:12px 14px;margin:10px 0 20px;
 border:1px solid #ccdcd5;border-radius:11px;background:#fff;color:#263d34;font-size:15px}
.f4-ui-dialog-footer{display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap}
.f4-ui-dialog button{min-width:100px;min-height:43px;padding:10px 15px;border:1px solid #dce7e1;
 border-radius:11px;font-size:13px;font-weight:700;cursor:pointer}
.f4-ui-dialog-cancel{background:#f5f7f7;color:#4b625c}
.f4-ui-dialog-accept{background:var(--f4-color-blue,#2451B8);border-color:var(--f4-color-blue,#2451B8);color:white}
.f4-ui-dialog[data-portal=superadmin] .f4-ui-dialog-accept{background:var(--f4-color-blue,#2451B8);border-color:var(--f4-color-blue,#2451B8)}
.f4-ui-dialog[data-danger=true] .f4-ui-dialog-accept{background:var(--f4-color-red);border-color:var(--f4-color-red)}
.f4-ui-dialog button:focus-visible,.f4-ui-dialog input:focus-visible{outline:3px solid #a8c2f7;outline-offset:2px}
@media(max-width:500px){.f4-ui-dialog{padding:14px}.f4-ui-dialog-panel{padding:20px;border-radius:17px}.f4-ui-dialog-footer button{flex:1}}

@media(max-width:767px){
 .f4-ui-dialog{align-items:flex-end;justify-content:stretch;padding:0;background:rgba(16,29,36,.52)}
 .f4-ui-dialog-panel{width:100%;max-height:min(88dvh,770px);padding:18px 20px calc(20px + env(safe-area-inset-bottom,0px));border:0;border-radius:22px 22px 0 0;box-shadow:0 -14px 38px rgba(10,27,25,.22)}
 .f4-ui-dialog-panel:before{content:"";display:block;margin:-8px auto 14px;width:42px;height:4px;border-radius:10px;background:#d6dfda}
 .f4-ui-dialog-footer{flex-wrap:nowrap}
 .f4-ui-dialog-footer button{flex:1;min-height:47px}
 .f4-ui-dialog h2{font-size:18px}
}

@media(prefers-reduced-motion:reduce){.f4-ui-dialog-panel{animation:none}}
`;
__f4.globals.document.head.append(style);
let queue=__f4.globals.Promise.resolve(),alive=true,cancelOpen=null;
__f4.cleanup?.(()=>{alive=false;cancelOpen?.()});
function openDialog({kind,message,title,danger=false,initial='',okText}){
 return new __f4.globals.Promise(resolve=>{
  const portal=__f4.globals.location.pathname.startsWith('/superadmin')?'superadmin':'bank';
  const overlay=__f4.globals.document.createElement('div');
  overlay.className='f4-ui-dialog';overlay.dataset.portal=portal;
  overlay.dataset.danger=(0,__f4.globals.String)(!!danger);
  const panel=__f4.globals.document.createElement('section');panel.className='f4-ui-dialog-panel';
  panel.setAttribute('role',kind==='alert'?'alertdialog':'dialog');
  panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','f4-ui-dialog-h');
  panel.setAttribute('aria-describedby','f4-ui-dialog-p');
  const head=__f4.globals.document.createElement('div');head.className='f4-ui-dialog-header';
  const pict=__f4.globals.document.createElement('div');pict.className='f4-ui-dialog-icon';
  pict.innerHTML=danger?'<svg viewBox="0 0 24 24"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3v.1"/></svg>'
   :'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/></svg>';
  const h=__f4.globals.document.createElement('h2');h.id='f4-ui-dialog-h';
  h.textContent=title||(kind==='prompt'?'Isi keterangan':kind==='alert'?'Pemberitahuan':danger?'Konfirmasi tindakan':'Konfirmasi');
  head.append(pict,h);
  const p=__f4.globals.document.createElement('p');p.id='f4-ui-dialog-p';p.textContent=(0,__f4.globals.String)(message||'');
  panel.append(head,p);
  let field=null;
  if(kind==='prompt'){
   field=__f4.globals.document.createElement('input');field.type='text';field.value=(0,__f4.globals.String)(initial??'');
   field.setAttribute('aria-label','Jawaban');field.autocomplete='off';
   panel.append(field);
  }
  const footer=__f4.globals.document.createElement('div');footer.className='f4-ui-dialog-footer';
  let done=false;const last=__f4.globals.document.activeElement;
  const close=value=>{
   if(done)return;done=true;cancelOpen=null;
   __f4.globals.document.removeEventListener('keydown',onKey,true);
   const finish=()=>{overlay.remove();if(last?.isConnected)last.focus({preventScroll:true});resolve(value)};
   const mobile=__f4.window.matchMedia('(max-width:1023px)').matches;
   const exit=alive&&!panel.classList.contains('f4-sheet-dismissing')&&__f4.window.F4SharedMotion?.surface?.(panel,true,mobile?'sheet':'dialog');
   if(exit){overlay.inert=true;exit.finished.then(finish,finish)}else finish();
  };
  const onKey=e=>{
   if(!overlay.isConnected)return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(kind==='confirm'?false:null);return}
   if(e.key==='Tab'){
    const items=[...panel.querySelectorAll('input,button')].filter(n=>!n.disabled);
    const first=items[0],last=items.at(-1),focused=__f4.globals.document.activeElement;
    if(e.shiftKey&&(focused===first||!panel.contains(focused))){e.preventDefault();last?.focus()}
    else if(!e.shiftKey&&(focused===last||!panel.contains(focused))){e.preventDefault();first?.focus()}
   }
   if(e.key==='Enter'&&kind==='prompt'&&e.target===field){
    e.preventDefault();close(field.value);
   }
  };
  if(kind!=='alert'){
   const cancel=__f4.globals.document.createElement('button');cancel.type='button';cancel.className='f4-ui-dialog-cancel';cancel.textContent='Batal';
   cancel.onclick=()=>close(kind==='confirm'?false:null);footer.append(cancel);
  }
  const accept=__f4.globals.document.createElement('button');accept.type='button';accept.className='f4-ui-dialog-accept';
  accept.textContent=okText||(kind==='alert'?'Tutup':danger?'Ya, lanjutkan':'Oke');
  accept.onclick=()=>close(kind==='confirm'?true:kind==='prompt'?field.value:__f4.globals.undefined);
  footer.append(accept);panel.append(footer);overlay.append(panel);
  overlay.onclick=e=>{if(e.target===overlay)close(kind==='confirm'?false:null)};
  cancelOpen=()=>close(kind==='confirm'?false:null);
  __f4.globals.document.body.append(overlay);
  if(!__f4.window.matchMedia('(max-width:1023px)').matches)__f4.window.F4SharedMotion?.surface?.(panel,false,'dialog');
  __f4.globals.document.addEventListener('keydown',onKey,true);
  (field||(kind==='confirm'?footer.firstElementChild:accept)).focus({preventScroll:true});
 });
}
function enqueue(options){
 const p=queue.then(()=>alive?openDialog(options):options.kind==='confirm'?false:null);queue=p.then(()=>{},()=>{});
 return p;
}
__f4.window.f4UiDialog={
 confirm:(message,options={})=>enqueue({kind:'confirm',message,...options}),
 prompt:(message,initial='',options={})=>enqueue({kind:'prompt',message,initial,...options}),
 alert:(message,options={})=>enqueue({kind:'alert',message,...options})
};
})();

});

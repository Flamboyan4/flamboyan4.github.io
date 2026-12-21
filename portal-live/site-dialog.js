/* Website-owned dialogs. No global browser alert/confirm/prompt interception. */
let queue=Promise.resolve();
function style(){
 if(document.getElementById('f4-site-dialog-style'))return;
 const s=document.createElement('style');s.id='f4-site-dialog-style';
 s.textContent=`
 dialog.f4-site-dialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(440px,calc(100% - 32px));max-width:100%;max-height:85dvh;overflow:auto;padding:22px;border:1px solid #e2e8f0;border-radius:18px;background:#fff;color:#243047;box-shadow:0 16px 48px #17233c30;font:15px/1.5 system-ui,sans-serif}
 dialog.f4-site-dialog::backdrop{background:#17203380}
 dialog.f4-site-dialog *{box-sizing:border-box}
 dialog.f4-site-dialog h2{display:flex;align-items:center;gap:10px;margin:0 0 10px;color:#243047;font-size:20px;line-height:1.35}
 dialog.f4-site-dialog h2 svg{width:24px;height:24px;flex:none;fill:none;stroke:var(--f4-dialog-accent,#2451B8);stroke-width:1.8}
 dialog.f4-site-dialog p{margin:0 0 18px;white-space:pre-wrap;overflow-wrap:anywhere;color:#475569}
 dialog.f4-site-dialog input{box-sizing:border-box;display:block;width:100%;min-width:0;height:44px;padding:10px 12px;margin:0 0 16px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#243047;font:15px system-ui}
 dialog.f4-site-dialog footer{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
 dialog.f4-site-dialog button{min-height:44px;padding:10px 18px;border:0;border-radius:10px;background:var(--f4-dialog-accent,#2451B8);color:#fff;font:650 14px system-ui;cursor:pointer}
 dialog.f4-site-dialog button.f4-site-cancel{background:#f1f5f9;color:#334155}
 dialog.f4-site-dialog button:focus-visible,dialog.f4-site-dialog input:focus-visible{outline:2px solid var(--f4-dialog-accent,#2451B8);outline-offset:2px}
 @media(max-width:600px){dialog.f4-site-dialog{inset:auto 0 0;margin:0;width:100%;max-width:100%;padding:20px 18px calc(20px + env(safe-area-inset-bottom,0px));border-radius:20px 20px 0 0;max-height:85dvh}dialog.f4-site-dialog footer button{flex:1}}
 `;document.head.append(s);
}
function show(kind,message,initial,options){
 return new Promise(resolve=>{
  style();const d=document.createElement('dialog');d.className='f4-site-dialog';
  d.setAttribute('aria-labelledby','f4-site-dialog-title');d.setAttribute('aria-describedby','f4-site-dialog-message');
  d.style.setProperty('--f4-dialog-accent',/^#[0-9a-f]{6}$/i.test(options.accent||'')?options.accent:location.pathname.startsWith('/bank-sampah')?'#087c6c':'#2451B8');
  const title=document.createElement('h2');title.id='f4-site-dialog-title';
  title.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/></svg>';
  title.append(document.createTextNode(options.title||(kind==='confirm'?'Konfirmasi':kind==='prompt'?'Isi keterangan':kind==='copy'?'Salin tautan':'Pemberitahuan')));
  const p=document.createElement('p');p.id='f4-site-dialog-message';p.textContent=String(message??'');
  d.append(title,p);let input;
  if(kind==='prompt'||kind==='copy'){input=document.createElement('input');input.value=String(initial??'');input.readOnly=kind==='copy';input.setAttribute('aria-label',kind==='copy'?'Tautan':'Keterangan');d.append(input);}
  const footer=document.createElement('footer'),last=document.activeElement;
  let done=false;const cancelValue=kind==='confirm'?false:kind==='prompt'?null:undefined;
  const mobile=matchMedia('(max-width:600px)').matches;
  function finish(value){
   if(done)return;done=true;window.removeEventListener('popstate',cancel);
   const complete=()=>{if(d.open)d.close();d.remove();if(last?.isConnected)last.focus({preventScroll:true});resolve(value)};
   const exit=d.open&&window.F4SharedMotion?.surface?.(d,true,mobile?'sheet':'dialog');
   if(exit){d.inert=true;exit.finished.then(complete,complete)}else complete();
  }
  function cancel(){finish(cancelValue)}
  const button=(label,fn,secondary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(secondary)b.className='f4-site-cancel';b.onclick=fn;return b};
  if(kind!=='alert')footer.append(button(kind==='copy'?'Tutup':'Batal',cancel,true));
  const accept=button(options.okText||(kind==='copy'?'Salin':kind==='alert'?'Tutup':'Lanjutkan'),async()=>{
   if(kind==='copy'){try{await navigator.clipboard.writeText(input.value);finish(true)}catch{input.focus();input.select();p.textContent='Tekan dan tahan tautan untuk menyalinnya.'}return}
   finish(kind==='confirm'?true:kind==='prompt'?input.value:undefined)
  });
  footer.append(accept);d.append(footer);
  d.addEventListener('cancel',e=>{e.preventDefault();cancel()});d.addEventListener('close',cancel);
  if(options.dismissOutside){let down=false;const outside=e=>{const r=d.getBoundingClientRect();return e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};d.addEventListener('pointerdown',e=>{down=outside(e)});d.addEventListener('pointercancel',()=>{down=false});d.addEventListener('click',e=>{if(down&&outside(e)){e.preventDefault();e.stopPropagation();cancel()}down=false})}
  input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();accept.click()}});
  document.body.append(d);window.addEventListener('popstate',cancel);d.showModal();
  if(!mobile)window.F4SharedMotion?.surface?.(d,false,'dialog');
  if(input){input.focus({preventScroll:true});if(kind==='copy')input.select()}else (kind==='confirm'?footer.firstElementChild:accept).focus({preventScroll:true});
 })
}
function enqueue(kind,message,initial='',options={}){const p=queue.then(()=>show(kind,message,initial,options));queue=p.catch(()=>{});return p}
export const notify=(message,options={})=>enqueue('alert',message,'',options);
export const confirmDialog=(message,options={})=>enqueue('confirm',message,'',options);
export const promptDialog=(message,initial='',options={})=>enqueue('prompt',message,initial,options);
export const copyDialog=(value,message='Salin tautan untuk dibagikan.')=>enqueue('copy',message,value);

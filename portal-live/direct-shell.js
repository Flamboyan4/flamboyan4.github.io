/* Flamboyan 4 — native navigation and shared Cloudflare session, no portal iframe. */
(()=>{
'use strict';
// Shared waste-type colors: names are stable across aggregate and personal datasets.
function f4WasteColor(name){
 const key=String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const known={kardus:'#009788',kd:'#009788',botolaquabodong:'#43A047',bd:'#43A047',gelasplastikbersih:'#FDC010',bpk:'#FDC010',aluminiumkaleng:'#09BCD3',al:'#09BCD3',gabruk:'#EB6A48',gb:'#EB6A48',besi:'#277FC6',be:'#277FC6',duplex:'#8BC24A',du:'#8BC24A',gelasplastikkotor:'#B452BA',gl:'#B452BA',kaleng:'#CA8B22',kl:'#CA8B22',botolberwarna:'#D94880',br:'#D94880',galon:'#368EAA',ga:'#368EAA'};
 if(Object.hasOwn(known,key))return known[key];
 let hash=0;for(const ch of key)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;
 return 'hsl('+((hash%360+360)%360)+' 64% 43%)';
}
window.F4WasteColor=f4WasteColor;
const motionScript=document.createElement('script');motionScript.src='/portal-live/shared-motion.js?v=20261220-motion-skeleton-v2';motionScript.dataset.f4Persistent='shell';document.head.append(motionScript);
// The API total includes unsold items from partially confirmed deposits.
// Older responses can be summed only with complete, unambiguous estimates.
window.F4BankPendingEstimate=data=>{
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 if(!data)return null;
 if('estimasiMenungguRp' in data)return valid(data.estimasiMenungguRp)?data.estimasiMenungguRp:null;
 if(data.riwayatLengkap!==true||!Array.isArray(data.setoran))return null;
 let amount=0;
 for(const row of data.setoran){
  if(row?.status==='dibatalkan')continue;
  if(row?.status!=='estimasi'||!valid(row.estimasiRp))return null;
  amount+=row.estimasiRp;
 }
 return valid(amount)?amount:null;
};
/* Touch-only selection guard for dynamic clickable cards. Does not cancel
   pointer/touch events, scroll, pinch zoom, typing, or normal text selection. */
if(window.matchMedia('(pointer:coarse)').matches){
 const tappable='button,a[href],summary,[role="button"],[role="link"],[role="tab"],'+
  '[role="menuitem"],[onclick],.cursor-pointer,.media-album-card,.media-inventory-item,'+
  '.f4g-feed-card,.f4g-album-card,.v22-doc-card,.v22-member-feed-post,[data-bank-app-route]';
 document.addEventListener('selectstart',event=>{
  const node=event.target?.nodeType===1?event.target:event.target?.parentElement;
  if(!node?.closest||node.closest('input,textarea,select,[contenteditable],[data-allow-selection]'))return;
  if(node.closest(tappable)){event.preventDefault();return}
  /* Some legacy cards are assigned onclick in JS without an HTML attribute.
     Only guard an ancestor that behaves as a clickable control. */
  for(let el=node,depth=0;el&&el!==document.body&&depth<6;el=el.parentElement,depth++){
   if(typeof el.onclick==='function'&&getComputedStyle(el).cursor==='pointer'){
    event.preventDefault();return;
   }
  }
 },true);
}
const API='https://api.flamboyan4.web.id';
// Single lazy PDF preview service. Capture report content before any portal
// mutation, then load the renderer only when a user requests an export.
let pdfLoad=null,pdfRequest=0;
function loadPdf(){if(window.F4PdfEngine)return Promise.resolve(window.F4PdfEngine);if(!pdfLoad)pdfLoad=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/portal-live/pdf-export.js?v=20261220-vector-motion-v1';script.onload=()=>window.F4PdfEngine?resolve(window.F4PdfEngine):reject(Error('Pustaka PDF tidak tersedia.'));script.onerror=()=>reject(Error('Pustaka PDF belum dapat dimuat.'));document.head.append(script)}).catch(e=>{pdfLoad=null;throw e});return pdfLoad}
function pdfRun(method,args){const token=++pdfRequest;return loadPdf().then(engine=>{if(token===pdfRequest)return engine[method](...args)}).catch(e=>{if(token===pdfRequest){if(window.f4UiDialog?.alert)window.f4UiDialog.alert(e.message);else alert(e.message)}})}
const pdfEsc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.F4Pdf={
 openHTML:(html,options)=>pdfRun('openHTML',[String(html),options]),
 openImage:(blob,filename)=>pdfRun('openImage',[blob,filename]),
 openCensus:(data,options)=>pdfRun('openCensus',[data,options]),
 openElement(node,options={}){if(!node){alert('Data laporan belum tersedia.');return Promise.resolve()}const css=[];for(const sheet of document.styleSheets){try{for(const r of sheet.cssRules)css.push(r.cssText)}catch{}}const clone=node.cloneNode(true);const originals=[...node.querySelectorAll('canvas')];[...clone.querySelectorAll('canvas')].forEach((canvas,i)=>{const original=originals[i],image=document.createElement('img');image.src=original.toDataURL('image/png');image.width=original.width;image.height=original.height;image.className=canvas.className;image.style.cssText=canvas.style.cssText;canvas.replaceWith(image)});clone.hidden=false;clone.classList.remove('hidden');clone.style.removeProperty('display');return pdfRun('openHTML',['<!doctype html><html><head><title>'+pdfEsc(options.title||document.title)+'</title><style>'+css.join('\n')+'</style></head><body class="'+pdfEsc(document.body.className)+'">'+clone.outerHTML+'</body></html>',options])},
 close(){pdfRequest++;window.F4PdfEngine?.close()}
};
document.addEventListener('f4:portal-changed',()=>window.F4Pdf.close());
const paths={portal:'/',bank:'/bank-sampah/',book:'/pembukuan/',superadmin:'/superadmin/',donor:'/donatur/',rapat:'/rapat/',dokumentasi:'/dokumentasi/',finance:'/keuangan/',agenda:'/agenda/',profile:'/profil/',cms:'/laman/'};
const residentKeys=['finance','agenda','profile'];
const pathname=location.pathname;
const portalKey=path=>Object.keys(paths).find(key=>paths[key]===path.replace(/index\.html$/i,'').replace(/\/?$/,'/'))||null;
// The address bar and shareable links carry routes only. Cache revisions
// belong to portal-runtime's internal fetch and versioned static assets.
const shellRelease=document.documentElement.dataset.f4Release||'20261127-stable-bank-navbar-v8';
const technicalUrlParams=['f4ui','f4content','f4recover'];
function shellUrl(path){const u=new URL(path,location.origin);if(u.origin!==location.origin)return u.href;const canonical=u.pathname.replace(/index\.html$/i,'').replace(/\/?$/,'/');if(Object.values(paths).filter(p=>p!==paths.donor).includes(canonical)){u.pathname=canonical;for(const name of technicalUrlParams)u.searchParams.delete(name);}return u.pathname+u.search+u.hash;}
function cleanVisibleUrl(){const before=location.pathname+location.search+location.hash,after=shellUrl(location.href);if(after!==before)history.replaceState(history.state,'',after);return after;}
// Clean old shared URLs and completed recovery requests without reloading.
cleanVisibleUrl();
// Normalize ordinary portal links too, including legacy links not built by navButton.
document.addEventListener('click',event=>{const a=event.target?.closest?.('a[href]');if(!a||a.hasAttribute('download'))return;const u=new URL(a.href,location.origin);const canonical=u.pathname.replace(/index\.html$/i,'').replace(/\/?$/,'/');if(u.origin===location.origin&&canonical!==location.pathname.replace(/index\.html$/i,'').replace(/\/?$/,'/')&&Object.values(paths).filter(p=>p!==paths.donor).includes(canonical))a.href=shellUrl(u.href);},true);
const initialKey=portalKey(pathname)||'portal';
let portal=['rapat','dokumentasi','cms',...residentKeys].includes(initialKey)?'simple':initialKey;
function applyPortalTheme(next){
 document.body.classList.remove('f4-direct-portal','f4-direct-simple','f4-direct-bank','f4-direct-book','f4-direct-superadmin','portal-mode','bank-mode','book-mode','superadmin-mode');
 document.body.classList.add('f4-direct-'+next,next==='book'?'book-mode':next==='bank'?'bank-mode':next==='superadmin'?'superadmin-mode':'portal-mode');
}
applyPortalTheme(portal);
// All navigation pictograms are locally hosted SVG files, never Unicode symbols.
const svg=name=>'<span class="f4-svg-icon f4-svg-'+name+'" aria-hidden="true"></span>';
const el=(tag,cl)=>{const n=document.createElement(tag);if(cl)n.className=cl;return n};
const bar=el('div');bar.id='f4-direct-bar';bar.dataset.f4Persistent='shell';
const hamburger=el('button');hamburger.id='f4-mobile-menu';hamburger.type='button';hamburger.innerHTML=svg('menu');hamburger.setAttribute('aria-label','Buka menu halaman');
const links=el('nav','f4-nav-links');links.setAttribute('aria-label','Pindah portal');
// Navbar uses the same silhouettes as the mobile dock for cross-portal destinations.
const navbarPaths={"bank":"<path d=\"M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5\"/><path d=\"M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12\"/><path d=\"m14 16-3 3 3 3\"/><path d=\"M8.293 13.596 7.196 9.5 3.1 10.598\"/><path d=\"m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843\"/><path d=\"m13.378 9.633 4.096 1.098 1.097-4.096\"/>","book":"<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\"/>","superadmin":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>"};
const navbarIcon=key=>navbarPaths[key]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'+navbarPaths[key]+'</svg>':svg(key);
function appendNavLabel(node,label){const text=el('span','f4-navbar-label');text.textContent=label;node.append(text)}
function navButton(key,url,label){
 const a=el('a');a.dataset.f4PortalTarget=key==='home'?'portal':key;a.href=shellUrl(url);a.title=label;a.setAttribute('aria-label',label);a.innerHTML=navbarIcon(key);appendNavLabel(a,label);
 const selected=(key==='home'?'portal':key)===(['dokumentasi','cms',...residentKeys].includes(initialKey)?'portal':initialKey);
 a.classList.toggle('f4-selected',selected);if(selected)a.setAttribute('aria-current','page');
 links.append(a);return a;
}
const portalMainLink=navButton('home',paths.portal,'Portal Utama');
// One shared Portal Utama icon on every portal and for every role:
// exactly the globe pictogram used by Bank Sampah; not the Beranda house.
portalMainLink.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"></path></svg>';
appendNavLabel(portalMainLink,'Portal Utama');
navButton('bank',paths.bank,'Bank Sampah');
const bookLink=navButton('book',paths.book,'Pembukuan');const adminLink=navButton('superadmin',paths.superadmin,'Superadmin');const donorLink=navButton('donor',paths.donor,'Laporan Donatur');
// Restricted destinations are not mounted until the server has verified the role.
// CSS display rules must never be able to expose unauthorized navigation.
for(const item of [bookLink,adminLink,donorLink])item.remove();
function syncRestrictedPortalLinks(){
 for(const [key,item] of [['book',bookLink],['superadmin',adminLink],['donor',donorLink]]){
  const allowed=canAccessPortal(key);
  item.hidden=!allowed;
  if(!allowed){item.remove();continue}
  if(item.parentNode!==links)links.append(item);
  const selected=activePortalKey===key;
  item.classList.toggle('f4-selected',selected);
  if(selected)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
 }
}
const login=el('button','f4-direct-login');login.type='button';login.textContent='LOGIN';
const avatar=el('button');avatar.id='f4-direct-avatar';avatar.type='button';avatar.innerHTML=svg('user');avatar.hidden=true;avatar.setAttribute('aria-label','Buka menu akun');
const menu=el('div');menu.id='f4-direct-account-menu';menu.hidden=true;
let accountMenuAnchor=null;
const menuName=el('div','f4-nav-account-name');
const socialProfile=el('button');socialProfile.type='button';socialProfile.textContent='Profil Saya';socialProfile.dataset.accountAction='profile';socialProfile.hidden=true;
const settings=el('button');settings.type='button';settings.textContent='Pengaturan Akun';settings.dataset.accountAction='settings';
const logout=el('button');logout.type='button';logout.textContent='Keluar';logout.dataset.accountAction='logout';
const personal=el('button');personal.type='button';personal.textContent='Keuangan Pribadi';personal.dataset.accountAction='personal';personal.hidden=true;
menu.append(menuName,socialProfile,personal,settings,logout);
const identity=el('div','f4-direct-identity');identity.id='f4-direct-identity';identity.hidden=true;
const identityName=el('strong');identity.append(identityName);
const meeting=el('a');meeting.id='f4-direct-meeting';meeting.href=shellUrl(paths.rapat);meeting.title='Rapat & hasil rapat';meeting.setAttribute('aria-label','Rapat dan hasil rapat');
 meeting.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></svg>';
 appendNavLabel(meeting,'Rapat');
 meeting.setAttribute('aria-current',initialKey==='rapat'?'page':'false');meeting.classList.toggle('f4-selected',initialKey==='rapat');
 bar.append(hamburger,identity,links,meeting,login,avatar,menu);
 const barHost=el('div');barHost.id='f4-shell-top';barHost.dataset.f4Persistent='shell';
 barHost.append(bar);document.body.prepend(barHost);
// One scroll API for original page scripts and the persistent shell.
const mobileFrame=matchMedia('(max-width:1023px)');
function closeAccountMenu(){
 menu.hidden=true;
 accountMenuAnchor?.setAttribute('aria-expanded','false');accountMenuAnchor=null;
 if(menu.parentElement!==bar){menu.classList.remove('f4-mobile-account-menu');bar.append(menu);}
}
function openSidebarAccount(profile){
 if(!session?.account||!mobileFrame.matches)return;
 if(accountMenuAnchor===profile&&!menu.hidden){closeAccountMenu();return}
 closeAccountMenu();
 const footer=profile.parentElement;
 if(!footer?.classList.contains('f4-mobile-account-footer'))return;
 accountMenuAnchor=profile;profile.setAttribute('aria-expanded','true');
 menu.classList.add('f4-mobile-account-menu');footer.append(menu);menu.hidden=false;
}
// Reorder the existing controls only when crossing the desktop breakpoint.
// DOM and keyboard order follow the visual order; no duplicated navbar.
function layoutNavbar(){
 closeAccountMenu();avatar.disabled=mobileFrame.matches;
 const bell=document.getElementById('f4-tag-bell');
 const focused=bar.contains(document.activeElement)?document.activeElement:null;
 const controls=mobileFrame.matches?[avatar,identity,links,meeting,login,bell,hamburger,menu]:[hamburger,identity,links,meeting,login,bell,avatar,menu];
 bar.append(...controls.filter(Boolean));
 if(focused?.isConnected)focused.focus({preventScroll:true});
}
layoutNavbar();
mobileFrame.addEventListener('change',()=>{layoutNavbar();syncAccountMenu();updateAccountIdentity()});
function pageScrollElement(){
 if(mobileFrame.matches&&!document.body.classList.contains('f4-denied')){
  const root=document.querySelector('body.f4-direct-bank>.shell,body.f4-direct-superadmin>#f4-account-page:not([hidden]),body:is(.f4-direct-portal,.f4-direct-simple,.f4-direct-book)>main');
  if(root&&root.getClientRects().length)return root;
 }
 return document.scrollingElement||document.documentElement;
}
function scrollPage(method,...args){
 const root=pageScrollElement();
 if(root===document.scrollingElement||root===document.documentElement)window[method](...args);
 else root[method](...args);
}
const shellScroll={
 element:pageScrollElement,
 get y(){return pageScrollElement().scrollTop||0},
 get x(){return pageScrollElement().scrollLeft||0},
 scrollTo:(...args)=>scrollPage('scrollTo',...args),
 scrollBy:(...args)=>scrollPage('scrollBy',...args)
};
window.F4ShellScroll=shellScroll;
// Native element scroll events do not bubble to window. Forward only the
// active page root's scroll, once per frame, for existing scroll observers.
let scrollNotification=0;
document.addEventListener('scroll',event=>{
 if(event.target!==pageScrollElement()||event.target===document.scrollingElement||scrollNotification)return;
 scrollNotification=requestAnimationFrame(()=>{scrollNotification=0;window.dispatchEvent(new Event('scroll'))});
},{capture:true,passive:true});

// Persistent loading surface; navbar and dock are never replaced.
const routeLoading=el('div');routeLoading.id='f4-route-loading';routeLoading.dataset.f4Persistent='shell';routeLoading.hidden=true;
routeLoading.setAttribute('role','status');routeLoading.setAttribute('aria-live','polite');
routeLoading.setAttribute('aria-label','Memuat halaman');
// One persistent skeleton for route loading and the pre-style fallback.
function mountLoadingSkeleton(surface){surface.innerHTML=`<div class="f4-loading-skeleton" data-f4-skeleton="portal" aria-hidden="true"><div class="f4-sk-title f4-sk-fill"></div><div class="f4-sk-hero"><div class="f4-sk-fill"></div><div class="f4-sk-fill"></div><div class="f4-sk-fill"></div></div><div class="f4-sk-metrics"><div><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></div><div><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></div><div><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></div></div><div class="f4-sk-section f4-sk-fill"></div><div class="f4-sk-list"><div class="f4-sk-row"><i class="f4-sk-fill"></i><span><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></span><i class="f4-sk-fill"></i></div><div class="f4-sk-row"><i class="f4-sk-fill"></i><span><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></span><i class="f4-sk-fill"></i></div><div class="f4-sk-row"><i class="f4-sk-fill"></i><span><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></span><i class="f4-sk-fill"></i></div><div class="f4-sk-row"><i class="f4-sk-fill"></i><span><i class="f4-sk-fill"></i><i class="f4-sk-fill"></i></span><i class="f4-sk-fill"></i></div></div></div>`;}
function updateLoadingSkeleton(key){
 const kind=['portal','bank','book','superadmin'].includes(key)?key:'simple';
 for(const surface of [routeLoading,swapFallback]){const skeleton=surface.querySelector('.f4-loading-skeleton');if(skeleton)skeleton.dataset.f4Skeleton=kind;}
}
mountLoadingSkeleton(routeLoading);document.body.append(routeLoading);
const swapFallback=el('div');swapFallback.id='f4-swap-fallback';swapFallback.dataset.f4Persistent='shell';swapFallback.setAttribute('aria-hidden','true');mountLoadingSkeleton(swapFallback);document.body.append(swapFallback);
// Shared resident notification component for all native portals.
const notificationStyle=el('link');notificationStyle.dataset.f4Persistent='shell';notificationStyle.rel='stylesheet';notificationStyle.href='/portal-live/gallery-tag-notifications.css?v=20261218-red-v1';document.head.append(notificationStyle);
const notificationScript=el('script');notificationScript.src='/portal-live/gallery-tag-notifications.js?v=20261217-finance-sync-v1';document.head.append(notificationScript);
const dialog=el('div');dialog.id='f4-direct-dialog';dialog.hidden=true;
dialog.innerHTML='<section role="dialog" aria-modal="true" aria-label="Login Flamboyan 4"><h2>Login Flamboyan 4</h2><form id="f4-direct-login-form"><label for="f4-direct-username">Username</label><input id="f4-direct-username" required autocomplete="username"><label for="f4-direct-password">Password</label><div class="f4-direct-password-field"><input id="f4-direct-password" type="password" required autocomplete="current-password"><button type="button" id="f4-direct-show-password" aria-label="Tampilkan password" title="Tampilkan password" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><p class="f4-login-error" id="f4-direct-login-error" role="status"></p><div class="f4-login-actions"><button type="button" id="f4-direct-close-login"><span>Batal</span></button><button type="submit"><span>Masuk</span></button></div></form></section>';
document.body.append(dialog);
const password=dialog.querySelector('#f4-direct-password');
const showPassword=dialog.querySelector('#f4-direct-show-password');
showPassword.addEventListener('click',()=>{
 const visible=password.type==='text';
 password.type=visible?'password':'text';
 showPassword.setAttribute('aria-pressed',String(!visible));
 const label=visible?'Tampilkan password':'Sembunyikan password';
 showPassword.setAttribute('aria-label',label);showPassword.title=label;
 showPassword.innerHTML=visible?
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg>':
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 6.1A11 11 0 0 1 12 6c6.5 0 10 6 10 6a13.9 13.9 0 0 1-3.2 3.7M6.1 8C3.5 9.7 2 12 2 12a15 15 0 0 0 7 5.4"/><path d="M10 10a3 3 0 0 0 4 4"/></svg>';
 password.focus({preventScroll:true});
});
const gate=el('div');gate.id='f4-direct-gate';gate.hidden=true;document.body.append(gate);
function openLogin(){dialog.hidden=false;closeAccountMenu();updateLoginViewport();dialog.querySelector('#f4-direct-username').focus({preventScroll:true});}
function closeLogin(){dialog.hidden=true;dialog.style.removeProperty('--f4-login-visible-height');dialog.style.removeProperty('--f4-login-visible-top');}
function updateLoginViewport(){if(dialog.hidden)return;const v=window.visualViewport;if(!v||v.scale!==1)return;dialog.style.setProperty('--f4-login-visible-height',Math.round(v.height)+'px');dialog.style.setProperty('--f4-login-visible-top',Math.round(v.offsetTop)+'px');}
window.visualViewport?.addEventListener('resize',updateLoginViewport,{passive:true});window.visualViewport?.addEventListener('scroll',updateLoginViewport,{passive:true});
// Permanent Android shell viewport rule survives SPA attribute replacement.
if(/Android/i.test(navigator.userAgent)&&window.visualViewport){
 const viewportStyle=document.createElement('style');viewportStyle.dataset.f4Persistent='shell';viewportStyle.id='f4-android-viewport';document.head.append(viewportStyle);
 const mobile=matchMedia('(max-width:1023px)');let frame=0,lastHeight=0,lastTop=0;
 function updateShell(){
  frame=0;const v=window.visualViewport;
  if(!mobile.matches){lastHeight=0;lastTop=0;viewportStyle.textContent='';return}
  if(!v||Math.abs(v.scale-1)>.01)return;
  const editing=document.activeElement?.matches('input:not([type=button]):not([type=submit]),textarea,[contenteditable=true]');
  if(window.innerHeight-v.height>160||(editing&&lastHeight&&lastHeight-v.height>160))return;
  const h=Math.round(v.height),top=Math.max(0,Math.round(v.offsetTop));
  if(h<200||(h===lastHeight&&top===lastTop))return;
  lastHeight=h;lastTop=top;
  viewportStyle.textContent='html[data-f4-shell]{--f4-shell-viewport:'+h+'px;--f4-shell-offset-top:'+top+'px}';
 }
 const queue=()=>{if(!frame)frame=requestAnimationFrame(updateShell)};
 window.visualViewport?.addEventListener('resize',queue,{passive:true});window.visualViewport?.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue,{passive:true});document.addEventListener('focusout',queue);document.addEventListener('f4:portal-changed',queue);queue();
}
login.addEventListener('click',openLogin);
dialog.querySelector('#f4-direct-close-login').addEventListener('click',closeLogin);
dialog.addEventListener('click',e=>{if(e.target===dialog)closeLogin()});
window.f4ShowLogin=openLogin;
let session=null,role='public';

/* One permanent action rail. Payment and feedback belong only to Portal Utama, for every role. */
const residentTools=(()=>{
 const accounts=Object.freeze([
  Object.freeze({key:'mandiri',bank:'Mandiri',number:'1330022606479',owner:'ROSALINDA'}),
  Object.freeze({key:'seabank',bank:'SeaBank',number:'901493321399',owner:'HERI JUWANDI'})
 ]);
 const qris='/assets/qris-flamboyan4.jpg';
 const icons={
  wallet:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m0 3h-5a2 2 0 0 0 0 4h5"/><path d="M16 14h.01"/>',
  feedback:'<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5H5l1.4-3.7a8.5 8.5 0 1 1 14.1-4.8Z"/><path d="M12 8v7m-3.5-3.5h7"/>',
  up:'<path d="M12 19V5m-6 6 6-6 6 6"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  qr:'<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M15 15h3v3h3m-6 3h3m3-6v-3m-9-9v3m0 6h-3m3 0v3"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>'
 };
 const glyph=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
 const qrisMini='<svg class="f4-qris-mini-art" viewBox="0 0 76 88" fill="none" aria-hidden="true"><rect width="76" height="88" rx="11" fill="#fff"/><path d="M0 11A11 11 0 0 1 11 0H25L0 25Z" fill="#d71920"/><path d="M76 12V0H62Z" fill="#b90e18"/><path d="M0 44L8 36V59L0 67Z" fill="#e3222b"/><path d="M76 39L68 47V65L76 57Z" fill="#d71920"/><text x="38" y="23" text-anchor="middle" font-size="16" font-family="Arial,sans-serif" font-weight="900" font-style="italic" fill="#171717">QRIS</text><g transform="translate(20 30)" stroke="#202020" stroke-width="2.8"><path d="M0 13V0H13V13H0ZM23 0H36V13H23ZM0 23H13V36H0Z"/><path d="M5 5H8V8H5ZM28 5H31V8H28ZM5 28H8V31H5Z" fill="#202020" stroke="none"/><path d="M18 1V7M18 12V20H26V17H36M1 18H12M17 25H24V32H30V26H36M18 36H24M33 18V22M36 32V36H30" stroke-linecap="square"/></g><path d="M0 70H76V77A11 11 0 0 1 65 88H11A11 11 0 0 1 0 77Z" fill="#d71920"/><text x="38" y="82.5" text-anchor="middle" fill="white" font-size="10.5" font-family="Arial,sans-serif" font-weight="700">Bayar</text></svg>';
 const root=el('div');root.id='f4-resident-tools';root.dataset.f4Persistent='shell';root.hidden=true;
 root.setAttribute('aria-label','Akses cepat');root.dataset.toolsVisible='false';root.inert=true;
 root.innerHTML='<button type="button" id="f4-resident-top" aria-label="Kembali ke atas" hidden>'+glyph('up')+'</button><div id="f4-resident-edge" hidden><button type="button" class="f4-resident-edge-btn" data-action="payment" data-expanded="false" aria-label="Bayar dengan QRIS" aria-expanded="false">'+qrisMini+'</button></div><button type="button" id="f4-resident-saran-tab" aria-label="Buka kotak saran" aria-haspopup="dialog" aria-controls="f4-resident-feedback" tabindex="-1">'+glyph('feedback')+'<span>Saran</span></button><section id="f4-resident-pay-panel" aria-label="Metode pembayaran" hidden><div class="f4-resident-pay-head"><strong>Pembayaran</strong><button type="button" data-close-payment aria-label="Tutup pembayaran">'+glyph('close')+'</button></div><div class="f4-resident-qris-preview"><a href="'+qris+'" target="_blank" rel="noopener" aria-label="Lihat QRIS pembayaran ukuran penuh"><img src="'+qris+'" loading="lazy" alt="QRIS pembayaran Flamboyan 4"></a></div><a class="f4-resident-qr" href="'+qris+'" download="QRIS_Flamboyan4.jpg">'+glyph('qr')+'Unduh QRIS</a><div class="f4-resident-pay-accounts"></div><p class="f4-resident-pay-status" role="status" aria-live="polite"></p></section>';
 document.body.append(root);
 const edge=root.querySelector('#f4-resident-edge'),top=root.querySelector('#f4-resident-top'),pay=root.querySelector('#f4-resident-pay-panel'),payStatus=pay.querySelector('.f4-resident-pay-status');
 const paymentButton=edge.querySelector('[data-action="payment"]'),feedbackButton=root.querySelector('#f4-resident-saran-tab');
 for(const account of accounts){
  const row=el('div','f4-resident-pay-row'),info=el('div','f4-resident-pay-info'),name=el('strong'),number=el('span'),owner=el('small'),copy=el('button','f4-resident-pay-copy');
  name.textContent=account.bank;number.textContent=account.number;owner.textContent='a.n. '+account.owner;
  info.append(name,number,owner);copy.type='button';copy.setAttribute('aria-label','Salin rekening '+account.bank);copy.innerHTML=glyph('copy')+'<span>Salin</span>';
  copy.addEventListener('click',async()=>{copy.disabled=true;let ok=false;try{ok=await copyNumber(account.number)}finally{copy.disabled=false}payStatus.textContent=ok?'Nomor '+account.bank+' berhasil disalin.':'Gagal menyalin. Tekan lama nomor rekening.';copy.querySelector('span').textContent=ok?'Tersalin':'Salin';setTimeout(()=>{copy.querySelector('span').textContent='Salin'},1800)});
  row.append(info,copy);pay.querySelector('.f4-resident-pay-accounts').append(row);
 }
 const suggestion=el('dialog');suggestion.id='f4-resident-feedback';suggestion.dataset.f4Persistent='shell';suggestion.setAttribute('aria-labelledby','f4-resident-feedback-title');
 suggestion.innerHTML='<div class="f4-resident-feedback-head"><h2 id="f4-resident-feedback-title">Kotak Saran</h2><button type="button" data-close-feedback aria-label="Tutup">'+glyph('close')+'</button></div><form><p>Saran dikirim ke pengurus. Tak perlu nama atau data pribadi.</p><textarea name="pesan" rows="5" minlength="5" maxlength="2000" required placeholder="Tulis saran atau keluhan..."></textarea><div class="f4-resident-feedback-trap" aria-hidden="true"><label>Website (kosongkan)<input name="website" tabindex="-1" autocomplete="off"></label></div><button type="submit">'+glyph('send')+'Kirim Saran</button><p class="f4-resident-feedback-status" role="status" aria-live="polite"></p></form>';
 document.body.append(suggestion);
 const form=suggestion.querySelector('form'),send=form.querySelector('[type="submit"]'),feedbackStatus=form.querySelector('.f4-resident-feedback-status');
 let enabled=false,portalActions=false,toolsIdentity='',lastRoute='',drag=null,suppressClickUntil=0,lastSuggestionAt=0,sending=false,scrollFrame=0,activityTimer=0,exitTimer=0,topScrollY=0,topScrollRoot=null,scrollIntentUntil=0;
 const idleMs=2000,exitMs=400;
 edge.hidden=false;top.hidden=false;top.dataset.available='false';top.tabIndex=-1;
 function closePayment(){pay.hidden=true;paymentButton.setAttribute('aria-expanded','false');payStatus.textContent=''}
 const edgeButtons=[paymentButton];
 const isExpanded=button=>button.dataset.expanded==='true';
 function setExpanded(value,only=null){
  for(const button of edgeButtons){
   if(only&&only!==button)continue;
   const expanded=!!value;
   button.dataset.expanded=String(expanded);button.style.removeProperty('--f4-edge-drag-width');
   button.setAttribute('aria-label',expanded?'Bayar dengan QRIS':'Tampilkan QRIS');
  }
 }
 function resetShortcuts(){setExpanded(false)}
 function openPayment(){
  if(!enabled||!portalActions)return false;
  wakeTools();setExpanded(true,paymentButton);pay.hidden=false;paymentButton.setAttribute('aria-expanded','true');return true;
 }
 function openFeedback(){
  if(!enabled||!portalActions)return false;
  wakeTools();closePayment();
  if(!suggestion.open){feedbackStatus.textContent='';suggestion.showModal()}
  return true;
 }
 async function copyNumber(value){
  if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(value);return true}catch{}}
  const input=el('textarea');input.value=value;input.readOnly=true;input.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.append(input);input.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}input.remove();return ok;
 }
 // Keep the rail mounted. One continuous slide; idle timers are cancellable.
 const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const overlaySelector='.f4-control-overlay,.f4-bank-select-popover,.f4-bank-calendar-popover,[role="dialog"],dialog[open],[aria-modal="true"],[role="menu"],[role="listbox"],#f4-direct-sideback,#f4-direct-dialog,.f4g-overlay,.v21-modal,.f4-sheet-overlay';
 const interactiveSelector='button,a,input,textarea,select,label,summary,option,[role="button"],[role="link"],[role="tab"],[role="combobox"],[role="option"],[role="menuitem"],[role="switch"],[role="checkbox"],[role="radio"],[contenteditable]:not([contenteditable="false"]),[onclick],[tabindex]:not([tabindex="-1"]),[aria-haspopup],[aria-controls],[data-action],#f4-direct-bar,#f4-direct-dock,#f4-direct-sidebar,'+overlaySelector;
 function eventMatches(event,selector){
  return event.composedPath().some(node=>node instanceof Element&&node.matches(selector));
 }
 function clearIdle(){
  clearTimeout(activityTimer);activityTimer=0;
 }
 function hideTools(immediate=false){
  clearIdle();
  closePayment();
  if(root.dataset.toolsVisible==='false'&&!immediate)return;
  clearTimeout(exitTimer);exitTimer=0;
  // Keep the card artwork and its expanded state intact throughout the slide.
  root.dataset.toolsVisible='false';
  top.tabIndex=-1;
  for(const button of [...edgeButtons,feedbackButton])button.tabIndex=-1;
  const finish=()=>{exitTimer=0;if(root.dataset.toolsVisible==='false'){root.inert=true;resetShortcuts()}};
  if(immediate||!enabled||reducedMotion()||document.hidden){finish();return}
  exitTimer=setTimeout(finish,exitMs);
 }
 function queueIdle(){
  clearIdle();
  activityTimer=setTimeout(()=>{
   activityTimer=0;
   // Only an active gesture or an actually open panel suspends auto-hide.
   // Browser focus can stay on a button indefinitely after a click.
   if(drag||!pay.hidden||suggestion.open){queueIdle();return}
   hideTools();
  },idleMs);
 }
 function wakeTools(){
  if(!enabled||document.hidden||(!portalActions&&mobileFrame.matches))return;
  if(portalActions&&root.dataset.toolsVisible!=='true')setExpanded(true,paymentButton);
  clearTimeout(exitTimer);exitTimer=0;
  top.hidden=mobileFrame.matches;
  top.dataset.available=String(!mobileFrame.matches&&shellScroll.y>0);
  top.tabIndex=!mobileFrame.matches&&shellScroll.y>0?0:-1;
  for(const button of [...edgeButtons,feedbackButton])button.tabIndex=portalActions?0:-1;
  root.inert=false;root.dataset.toolsVisible='true';
  queueIdle();
 }
 function markScrollIntent(event){
  if(root.contains(event.target)||suggestion.open||!pay.hidden||eventMatches(event,overlaySelector))return;
  scrollIntentUntil=performance.now()+900;
 }
 function syncScroll(reset=false){
  if(!enabled)return;
  const scroller=shellScroll.element(),y=Math.max(0,shellScroll.y);
  top.hidden=mobileFrame.matches;
  top.dataset.available=String(!mobileFrame.matches&&y>0);
  top.tabIndex=!mobileFrame.matches&&y>0&&root.dataset.toolsVisible==='true'?0:-1;
  if(reset||scroller!==topScrollRoot){
   topScrollRoot=scroller;topScrollY=y;scrollIntentUntil=0;hideTools(true);return;
  }
  if(y===topScrollY)return;
  topScrollY=y;
  // Only user scrolling reveals the rail. Dropdown/layout/programmatic scroll
  // changes still update the arrow's availability but cannot wake shortcuts.
  if(performance.now()>scrollIntentUntil||!pay.hidden||suggestion.open)return;
  scrollIntentUntil=performance.now()+900;
  wakeTools();
  if(portalActions&&!drag&&!isExpanded(paymentButton))setExpanded(true,paymentButton);
 }
 function scheduleScroll(){
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;syncScroll()});
 }
 function syncRole(next){
  // The desktop scroll-to-top remains independent. Payment and feedback
  // are reachable only from Portal Utama, irrespective of account role.
  const allowed=canAccessPortal(activePortalKey),mainActions=allowed&&activePortalKey==='portal';
  const identity=String(session?.account?.id||'public')+':'+String(next||'public');
  document.body.classList.toggle('f4-resident-tools-active',allowed);
  root.hidden=!allowed;edge.hidden=!mainActions;feedbackButton.hidden=!mainActions;
  if(enabled===allowed&&portalActions===mainActions&&toolsIdentity===identity)return;
  window.F4Pdf.close();toolsIdentity=identity;enabled=allowed;portalActions=mainActions;resetShortcuts();lastRoute='';drag=null;
  delete paymentButton.dataset.dragging;
  if(suggestion.open)suggestion.close();form.reset();feedbackStatus.textContent='';
  if(!enabled){hideTools(true);topScrollRoot=null;topScrollY=0}
  else {syncScroll(true);scheduleScroll();}
 }
 top.addEventListener('click',()=>{scrollIntentUntil=0;hideTools();shellScroll.scrollTo({top:0,behavior:reducedMotion()?'instant':'smooth'})});
 // Scroll reveals the QRIS card and the full-size Saran tab.
 // Right swipe dismisses the rail in one continuous motion.
 for(const button of edgeButtons){
  button.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary)return;
   const minimum=21,full=76;
   drag={id:e.pointerId,x:e.clientX,start:isExpanded(button)?full:minimum,minimum,full,moved:false,button};
   queueIdle();
   button.setPointerCapture?.(e.pointerId);
  });
  button.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=drag.x-e.clientX;
   if(Math.abs(dx)>5)drag.moved=true;
   if(drag.moved){button.dataset.dragging='true';button.style.setProperty('--f4-edge-drag-width',Math.max(drag.minimum,Math.min(drag.full,drag.start+dx))+'px')}
  });
  button.addEventListener('pointerup',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const d=drag;drag=null;
   delete button.dataset.dragging;
   const dx=e.clientX-d.x;
   if(d.moved){
    suppressClickUntil=Date.now()+350;
    button.style.removeProperty('--f4-edge-drag-width');
    if(Math.abs(dx)<12){queueIdle();return}
    if(dx>0){
     closePayment();
     if(d.start===d.minimum){hideTools();return}
     hideTools();return;
    }
    wakeTools();setExpanded(true,button);
   }else{button.style.removeProperty('--f4-edge-drag-width');queueIdle()}
  });
  button.addEventListener('pointercancel',()=>{drag=null;delete button.dataset.dragging;button.style.removeProperty('--f4-edge-drag-width');queueIdle()});
  button.addEventListener('click',e=>{
   if(Date.now()<suppressClickUntil){e.preventDefault();return}
   if(!isExpanded(button)){wakeTools();setExpanded(true,button);return}
   if(pay.hidden)openPayment();else{closePayment();hideTools()}
  });
 }
 feedbackButton.addEventListener('click',openFeedback);
 pay.querySelector('[data-close-payment]').onclick=()=>{closePayment();hideTools()};
 suggestion.querySelector('[data-close-feedback]').onclick=()=>suggestion.close();
 suggestion.addEventListener('click',e=>{if(e.target===suggestion){const r=suggestion.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)suggestion.close()}});
 suggestion.addEventListener('close',()=>{if(enabled)hideTools()});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!enabled||!portalActions||!suggestion.open||sending||form.elements.website.value)return;
  if(Date.now()-lastSuggestionAt<60000){feedbackStatus.textContent='Saran baru dapat dikirim lagi setelah satu menit.';return}
  const pesan=String(form.elements.pesan.value||'').trim();
  if(pesan.length<5||pesan.length>2000){feedbackStatus.textContent='Saran harus berisi 5–2000 karakter.';return}
  sending=true;send.disabled=true;feedbackStatus.textContent='Mengirim…';
  try{
   const response=await fetch(API+'/api/v2/public/portal/suggestions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pesan})});
   const result=await response.json();if(!response.ok||result.ok===false)throw Error(result.error||'HTTP '+response.status);
   lastSuggestionAt=Date.now();form.reset();feedbackStatus.textContent='Terima kasih! Pesan Anda telah terkirim.';
  }catch(error){feedbackStatus.textContent='Saran belum berhasil disimpan: '+error.message}
  finally{sending=false;send.disabled=false}
 });
 // Capture before a dropdown/overlay can remove its own target from the DOM.
 document.addEventListener('click',e=>{
  if(!enabled||(!portalActions&&mobileFrame.matches)||suggestion.open||Date.now()<suppressClickUntil||root.contains(e.target)||suggestion.contains(e.target))return;
  const interactive=eventMatches(e,interactiveSelector);
  if(!pay.hidden){closePayment();hideTools();return}
  if(interactive||!(e.target instanceof Element)||window.getSelection()?.toString())return;
  if(root.dataset.toolsVisible==='true'&&(!portalActions||edgeButtons.some(isExpanded))){hideTools();return}
  // Restore the original empty-area shortcut: payment opens fully, feedback
  // remains a preview. Unlike the former manual mode, it always times out.
  wakeTools();if(portalActions)setExpanded(true,paymentButton);
 },true);
 document.addEventListener('pointerdown',e=>{
  // Any tap ends a prior wheel/touch scroll intent before a control can
  // trigger a programmatic scroll. Empty taps own their own visibility state.
  scrollIntentUntil=0;
  if(eventMatches(e,interactiveSelector))return;
  const scroller=shellScroll.element();
  if((e.target===scroller||e.target===document.documentElement||e.target===document.body)&&e.clientX>=document.documentElement.clientWidth-16)markScrollIntent(e);
 },{capture:true,passive:true});
 document.addEventListener('wheel',markScrollIntent,{capture:true,passive:true});
 document.addEventListener('touchmove',markScrollIntent,{capture:true,passive:true});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!pay.hidden){closePayment();hideTools();return}
  if(eventMatches(e,interactiveSelector)){scrollIntentUntil=0;return}
  if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))markScrollIntent(e);
 },true);
 document.addEventListener('focusin',e=>{if(root.dataset.toolsVisible==='true'&&root.contains(e.target)&&e.target.matches(':focus-visible'))queueIdle()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!suggestion.open&&pay.hidden)hideTools(true)});
 window.addEventListener('scroll',scheduleScroll,{passive:true});
 document.addEventListener('scroll',e=>{if(e.target===shellScroll.element())scheduleScroll()},{capture:true,passive:true});
 window.addEventListener('resize',scheduleScroll,{passive:true});
 window.visualViewport?.addEventListener('resize',scheduleScroll,{passive:true});
 if(window.ResizeObserver){const observer=new ResizeObserver(scheduleScroll);observer.observe(document.body);observer.observe(document.documentElement)}
 document.addEventListener('f4:portal-changed',()=>{lastRoute='';if(suggestion.open)suggestion.close();syncScroll(true);scheduleScroll()});
 window.addEventListener('f4-shared-bank-route',e=>{if(lastRoute===e.detail)return;lastRoute=e.detail;syncScroll(true);scheduleScroll()});
 return {syncRole,openPayment,copyNumber,accounts,qris,isBusy:()=>sending,refresh:()=>syncScroll()};
})();
window.F4ResidentTools=residentTools;

// The persistent navbar owns its own menu state; mounted pages only report routes.
function syncPageMenu(){
 if(hamburger.dataset.f4MenuMode!=='menu'){
  hamburger.dataset.f4MenuMode='menu';hamburger.innerHTML=svg('menu');
 }
 if(!document.body.classList.contains('f4-account-open')){
  hamburger.title='Buka menu halaman';hamburger.setAttribute('aria-label','Buka menu halaman');
 }
}
syncPageMenu();
/* Shared dock presentation is mounted at the beginning of the document.
   Keep authentication and navigation dispatch here, not in the presentation. */
const dock=window.F4MobileDock;
let queuedDockAction=null,bankNavigationObserver=null,bankNavigationTimer=null;
const validDockRole=value=>dock?.validRole(value)||false;
const rememberDockHint=value=>dock?.remember(value);
function updateSharedDock(next=session?.account&&validDockRole(role)?role:''){
 const presentation=next||(!session?.account&&['portal','bank','rapat','dokumentasi','cms'].includes(activePortalKey)?'public':'');
 dock?.update(presentation);residentTools.syncRole(next);
}
function closeDockMenu(focus=false){dock?.closeMenu(focus)}
function cancelBankNavigation(){
 bankNavigationObserver?.disconnect();bankNavigationObserver=null;
 if(bankNavigationTimer){clearTimeout(bankNavigationTimer);bankNavigationTimer=null}
}
/* The production shell is the sole entry point for cross-portal navigation.
   A content adapter must provide both prepare and dispose before it can be
   switched in the same document. Never replay unscoped classic scripts. */
let activePortalKey=initialKey,lastActiveUrl=location.pathname+location.search+location.hash;
function rememberActiveUrl(){if(portalKey(location.pathname)===activePortalKey)lastActiveUrl=cleanVisibleUrl();}
function restoreActiveUrl(){if(portalKey(location.pathname)!==activePortalKey)history.replaceState({f4PortalKey:activePortalKey},'',lastActiveUrl);}
const contentAdapters=new Map();
let mountedContent=null,navigationPending=false,viewSequence=0;
let sidebarHold=null;
// The portal-native menus have independent owners. Keep only their painted,
// non-interactive presentation through the disposal/mount gap on desktop.
const sidebarSources='#f4-direct-sidebar,#f4-sa-sidebar,#v18PublicSide,#sideNav.side,#side-drawer .drawer-panel,#f4-account-page > aside';
function clearSidebarHold(){sidebarHold?.node.remove();sidebarHold=null;}
function visibleSidebar(){
 const visible=node=>{
  const r=node.getBoundingClientRect();
  if(r.width<30||r.height<100||r.left>10||r.right<30)return false;
  for(let p=node;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}
  return true;
 };
 return [...document.querySelectorAll(sidebarSources)].find(visible)||null;
}
function holdSidebar(){
 clearSidebarHold();
 if(!matchMedia('(min-width:1024px)').matches)return;
 const source=visibleSidebar();
 if(!source)return;
 const rect=source.getBoundingClientRect(),copy=source.cloneNode(true),nodes=[source,...source.querySelectorAll('*')],clones=[copy,...copy.querySelectorAll('*')];
 for(let i=0;i<nodes.length;i++){
  const original=nodes[i],clone=clones[i],style=getComputedStyle(original);
  if(!clone.style)continue;
  for(let j=0;j<style.length;j++){const prop=style.item(j),value=style.getPropertyValue(prop);if(value)clone.style.setProperty(prop,value);}
  clone.style.setProperty('animation','none');clone.style.setProperty('transition','none');clone.style.setProperty('pointer-events','none');
  clone.removeAttribute('id');clone.removeAttribute('autofocus');clone.removeAttribute('data-f4-persistent');
  for(const attr of [...clone.attributes])if(/^(?:on|data-)/i.test(attr.name))clone.removeAttribute(attr.name);
 }
 copy.inert=true;
 Object.assign(copy.style,{position:'absolute',inset:'0',width:'100%',height:'100%',minWidth:'0',maxWidth:'none',minHeight:'0',maxHeight:'none',margin:'0',transform:'none',translate:'none',boxSizing:'border-box'});
 const hold=el('div');hold.dataset.f4Persistent='shell';hold.setAttribute('aria-hidden','true');
 Object.assign(hold.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',zIndex:'220',overflow:'hidden',background:'#fff',pointerEvents:'auto'});
 // Isolate the frozen paint from both the old and incoming portal styles.
 // Otherwise class-based rules, observers and global opacity changes can
 // modify the copy while the SPA disposes and mounts the native rails.
 hold.style.opacity='1';hold.style.visibility='visible';
 hold.attachShadow({mode:'closed'}).append(copy);document.body.append(hold);
 for(let i=0;i<nodes.length;i++){clones[i].scrollTop=nodes[i].scrollTop;clones[i].scrollLeft=nodes[i].scrollLeft;}
 sidebarHold={node:hold,accountId:session?.account?.id||null,role};
}
document.addEventListener('f4:sidebar-identity',()=>{if(sidebarHold&&(sidebarHold.accountId!==(session?.account?.id||null)||sidebarHold.role!==role))clearSidebarHold()});
matchMedia('(min-width:1024px)').addEventListener('change',clearSidebarHold);
function beginView(destination){
 if(navigationPending)return null;
 clearSidebarHold();
 const token=++viewSequence;updateLoadingSkeleton(destination||activePortalKey);routeLoading.hidden=false;return token;
}
function afterPaint(){
 if(document.hidden)return Promise.resolve();
 return new Promise(resolve=>{
  const timer=setTimeout(resolve,120);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}));
 });
}
// Stage the freshly mounted content while the loading surface still covers it.
// Never fade or restart an already-painted view.
function animatePageEntrance(){
 // Both initial load and portal swaps reach this point after the shell has
 // reset its scroll position. Resolve the section only after layout is ready.
 if(activePortalKey==='portal'){
  const section=new URLSearchParams(location.search).get('halaman');
  if(['keuangan','kas-warga','projek','kalender','arisan','pembayaran','komentar'].includes(section)){
   window.f4PortalSelectPanel?.(section,false,true);
  }
 }
 if(document.hidden||document.documentElement.hasAttribute('data-f4-studio-no-entrance')||matchMedia('(prefers-reduced-motion: reduce)').matches||typeof Element.prototype.animate!=='function')return;
 const roots={
  portal:'#f4-portal-home-main>section,#f4-portal-home-main>div',
  bank:'#f4BankAppHome>*:not(#f4MemberContent):not(#f4MemberAside),#f4MemberContent>.v14-panel,#f4MemberAside,.f4-bank-screen:not(.hidden)>*,#v12Private:not(.hidden)>*,#v11Public:not(.hidden) .v17-public-main>*',
  book:'#page-heading,.f4-book-workspace>.tab-panel:not(.hidden)>*',
  superadmin:'#f4-account-page main>*',
  agenda:'#f4-resident-content>.rp-heading,#f4-resident-content>.rp-agenda-layout>*',
  finance:'#f4-resident-content>*',
  profile:'#f4-resident-content>*',
  rapat:'main>section,main>div',
  dokumentasi:'main>section,main>div',
  cms:'main>section,main>div'
 };
 const selector=roots[activePortalKey];if(!selector)return;
 const viewport=window.visualViewport?.height||window.innerHeight;
 const candidates=[...document.querySelectorAll(selector)].filter(n=>{
  if(n.closest('[hidden],.hidden,dialog,[data-f4-persistent],#f4-shell-top,#f4-shell-bottom,#f4-resident-tools')||n.closest(sidebarSources)||n.querySelector(sidebarSources)||n.matches('script,style,link,nav,header,dialog,form,input,button,textarea'))return false;
  const rect=n.getBoundingClientRect(),style=getComputedStyle(n);
  return rect.width>1&&rect.height>12&&rect.bottom>0&&rect.top<viewport+40&&style.visibility!=='hidden'&&style.display!=='contents'&&style.position!=='fixed'&&style.opacity!=='0';
 });
 const chosen=candidates.filter(n=>!candidates.some(parent=>parent!==n&&parent.contains(n))).slice(0,7);
 chosen.forEach((n,i)=>n.animate([{translate:'0 14px'},{translate:'0 0'}],{duration:280,delay:Math.min(i*42,168),easing:'cubic-bezier(.2,.7,.25,1)',fill:'backwards'}));
}
// Every destination must have its actual, authorized rail ready. A generic
// data-loading timeout is not evidence that navigation has been painted.
function waitForDestinationSidebar(token){
 if(!matchMedia('(min-width:1024px)').matches)return Promise.resolve();
 const started=performance.now(),key=activePortalKey;
 let last=null,stableSince=0;
 return new Promise(resolve=>{
  const check=()=>{
   if(token!==viewSequence||key!==activePortalKey||!matchMedia('(min-width:1024px)').matches){resolve();return}
   const side=visibleSidebar();
   const expected=key==='bank'?(session?.account?'#sideNav.side':'#v18PublicSide'):key==='book'?'#side-drawer .drawer-panel':key==='superadmin'?'#f4-sa-sidebar':'#f4-direct-sidebar';
   const items=side?.querySelectorAll(key==='bank'?(session?.account?'#v16NavList button':'[data-public-menu]'):key==='book'?'.drawer-item':key==='superadmin'?'[data-sa-group]':'[data-f4-panel]');
   const painted=side?.matches(expected)&&!document.documentElement.classList.contains('f4-bank-auth-pending')&&side.querySelector('.f4-premium-sidebar-toggle')&&items?.length&&(!session?.account||side.id==='v18PublicSide'||side.querySelector('.f4-premium-sidebar-profile:not([hidden])'));
   const visibleItems=painted?[...items].filter(n=>n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0):[];
   const signature=visibleItems.length?JSON.stringify([side.getBoundingClientRect().toJSON(),...visibleItems.map(n=>[n.getAttribute('aria-label'),n.getBoundingClientRect().toJSON()])]):null;
   const now=performance.now();
   if(signature&&signature===last){if(now-stableSince>=160){resolve();return}}
   else{last=signature;stableSince=now}
   const guard=document.getElementById('guard');
   if((key==='superadmin'&&guard&&!guard.hidden&&guard.querySelector('button'))||now-started>=600){resolve();return}
   setTimeout(check,40);
  };check();
 });
}
async function endView(token,animate=false){
 if(token===null||token!==viewSequence)return;
 try{
  await Promise.resolve(window.F4PortalRuntime?.waitForView?.()).catch(()=>{});
  if(token!==viewSequence)return;
  // The content is mounted and authorized. Sidebar stabilization must not
  // hold the entire content overlay or the navigation lock.
  if(animate)animatePageEntrance();
  document.documentElement.removeAttribute('data-f4-swapping');
  routeLoading.hidden=true;
  await afterPaint();
 }finally{
  if(token===viewSequence){
   document.documentElement.removeAttribute('data-f4-swapping');routeLoading.hidden=true;
   // Keep the old rail only as a short visual bridge. Do not await it.
   if(animate&&sidebarHold)void waitForDestinationSidebar(token).finally(()=>{if(token===viewSequence)clearSidebarHold()});
   else clearSidebarHold();
   residentTools.refresh();
  }
 }
}
function canAccessPortal(key){
 if(key==='book'||key==='superadmin')return sessionCheckCompleted&&!!session?.account&&role==='superadmin';
 if(key==='donor')return sessionCheckCompleted&&!!session?.account&&role==='donatur';
 if(key==='profile')return sessionCheckCompleted&&!!session?.account&&['warga','admin','superadmin'].includes(role);
 if(residentKeys.includes(key))return sessionCheckCompleted&&!!session?.account&&role==='warga';
 return ['portal','bank','rapat','dokumentasi','cms'].includes(key);
}
function updatePortalChrome(key){
 activePortalKey=key;
 portal=['rapat','dokumentasi','cms',...residentKeys].includes(key)?'simple':key;
 document.documentElement.dataset.f4Shell=portal;
 applyPortalTheme(portal);hamburger.removeAttribute('aria-controls');hamburger.setAttribute('aria-expanded','false');syncPageMenu();dock?.setPortal(residentKeys.includes(key)?key:portal);updateSharedDock();if(sessionCheckCompleted)document.documentElement.classList.remove('f4-auth-pending');
 const selectedPortal=['dokumentasi','cms',...residentKeys].includes(key)?'portal':key;
 for(const a of links.querySelectorAll('[data-f4-portal-target]')){const selected=a.dataset.f4PortalTarget===selectedPortal;a.classList.toggle('f4-selected',selected);if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 meeting.setAttribute('aria-current',key==='rapat'?'page':'false');meeting.classList.toggle('f4-selected',key==='rapat');
 syncAccountMenu();
 if(portal==='portal'||portal==='simple')makePortalSide();
 else{document.getElementById('f4-direct-sidebar')?.remove();document.getElementById('f4-direct-sideback')?.remove();}
 document.dispatchEvent(new CustomEvent('f4:portal-changed',{detail:{key,portal}}));
}
async function navigatePortal(path,{replace=false,pop=false}={}){
 let target=new URL(shellUrl(path),location.origin);
 if(target.origin===location.origin&&portalKey(target.pathname)==='dokumentasi'&&target.searchParams.get('halaman')==='profil')target=new URL(paths.profile,location.origin);
 if(target.origin===location.origin&&portalKey(target.pathname)==='bank'&&target.searchParams.get('halaman')==='profile')target=new URL(paths.profile+'?halaman=edit',location.origin);
 const key=portalKey(target.pathname);
 if(target.origin!==location.origin||!key)return false;
 if(navigationPending){if(pop)restoreActiveUrl();return false;}
 if(!canAccessPortal(key)){
  if(pop)restoreActiveUrl();
  if(!session?.account)openLogin();
  else showSessionNotice('Akun ini tidak memiliki akses ke portal tersebut.','Tutup',()=>{sessionNotice.hidden=true});
  return false;
 }
 const route=target.searchParams.get('halaman');
 const here=activePortalKey===key;
 if(here&&!target.hash){
  if(key==='profile'){
   if(mountedContent?.canLeave&&!mountedContent.canLeave()){if(pop)history.replaceState(history.state,'',lastActiveUrl);return false;}
   const edit=route==='edit'||role!=='warga',dest=paths.profile+(edit?'?halaman=edit':'');
   if(dest!==location.pathname+location.search)history[replace||pop?'replaceState':'pushState']({f4PortalKey:key},'',dest);
   window.f4ProfileSetMode?.(edit?'edit':'social');rememberActiveUrl();dock?.refresh?.();shellScroll.scrollTo({top:0,left:0,behavior:'instant'});return true;
  }
  if(residentKeys.includes(key)){dock?.refresh?.();return true;}
  if(key==='portal'&&typeof window.f4PortalSelectPanel==='function'&&(!route||['beranda','keuangan','kas-warga','projek','kalender','arisan','pembayaran','komentar'].includes(route))){
   window.f4PortalSelectPanel(route||'beranda',!pop);dock?.refresh?.();return true;
  }
  if(key==='bank'&&session?.account&&(!route||/^(?:dashboard|profile|pribadi|setoran|penjualan|tabungan|laporan|riwayat|riwayatJual|rekonsiliasi|master|admin|bank-[a-z-]+)$/.test(route))){openBankRoute(route||'dashboard');return true}
  if(key==='book'&&typeof window.pilihMenu==='function'&&(!route||['home','monitor','inputdata','input','transaksi','kas','pinjaman','importbulk','talangan','denda','laporan','riwayat','dashboard','rumah','warga','config'].includes(route))){window.pilihMenu(route||'home',{month:target.searchParams.get('bulan'),year:target.searchParams.get('tahun'),historyType:target.searchParams.get('jenis'),paymentStatus:target.searchParams.get('statusIuran'),period:target.searchParams.get('periode'),all:target.searchParams.get('semua')==='1',search:target.searchParams.get('transaksi'),reportMode:target.searchParams.get('laporan'),scope:target.searchParams.get('lingkup'),cashKind:target.searchParams.get('arus')});return true}
  if(key==='superadmin'&&!route)return true;
 }
 const current=mountedContent,next=contentAdapters.get(key);
 // Existing pages stay operational until their own lifecycle is migrated.
 if(!current||!next){
  const url=shellUrl(target.href);
  if(replace||pop)location.replace(url);else location.assign(url);return true;
 }
 const viewToken=beginView(key);navigationPending=true;
 try{holdSidebar()}catch(error){clearSidebarHold();console.warn('Sidebar transition:',error)}
 document.documentElement.setAttribute('data-f4-swapping','');
 const accountId=session?.account?.id||null,requestedRole=role;
 const stillAllowed=()=>accountId===(session?.account?.id||null)&&requestedRole===role&&canAccessPortal(key);
 let prepared=null,detached=false,entered=false;
 try{
  if(current.canLeave&&!(await current.canLeave())){if(pop)restoreActiveUrl();showSessionNotice('Konten atau transaksi masih diproses.','Tutup',()=>{sessionNotice.hidden=true});return false;}
  prepared=await next.prepare(target);
  if(!prepared||typeof prepared.mount!=='function'||typeof prepared.dispose!=='function')throw Error('Lifecycle konten tidak lengkap.');
  if(!stillAllowed()){await prepared.dispose();if(pop)restoreActiveUrl();return false}
  if(current.canLeave&&!(await current.canLeave())){await prepared.dispose();if(pop)restoreActiveUrl();showSessionNotice('Transaksi masih diproses.','Tutup',()=>{sessionNotice.hidden=true});return false;}
  closeSide();closeDockMenu();closeAccountMenu();cancelBankNavigation();
  // Ensure the persistent loading surface has painted before disposing content.
  await afterPaint();
  if(!stillAllowed()){await prepared.dispose();if(pop)restoreActiveUrl();return false}
  if(current.canLeave&&!(await current.canLeave())){await prepared.dispose();if(pop)restoreActiveUrl();showSessionNotice('Transaksi masih diproses.','Tutup',()=>{sessionNotice.hidden=true});return false;}
  await current.dispose();mountedContent=null;detached=true;
  if(!stillAllowed()){await prepared.dispose();location.replace(shellUrl('/'));return false;}
  history[replace||pop?'replaceState':'pushState'](pop?{...history.state,f4PortalKey:key}:{f4PortalKey:key},'',target.pathname+target.search+target.hash);
  await prepared.mount();mountedContent=prepared;if(!stillAllowed()){location.replace(shellUrl('/'));return false;}rememberActiveUrl();shellScroll.scrollTo({top:0,left:0,behavior:'instant'});entered=true;return true;
 }catch(error){
  try{await prepared?.dispose?.()}catch{}
  console.error('Navigasi portal:',error);
  if(error?.code==='F4_RELEASE_MISMATCH'&&(!current.canLeave||await current.canLeave())&&stillAllowed()){
   const fresh=new URL(target.href);fresh.searchParams.delete('f4ui');fresh.searchParams.delete('f4content');fresh.searchParams.set('f4recover',String(Date.now()));location.replace(fresh.href);return false;
  }
  if(!detached){
   // Use a normal document navigation only after SPA preparation has failed.
   // Recheck account and unfinished writes; never bounce to the old portal
   // just because a stylesheet or script failed to preload.
   if(stillAllowed()&&(!current.canLeave||await current.canLeave())){
    const fresh=new URL(target.href);fresh.searchParams.delete('f4ui');fresh.searchParams.delete('f4content');
    if(replace||pop)location.replace(fresh.href);else location.assign(fresh.href);
    return false;
   }
   if(pop)restoreActiveUrl();showSessionNotice('Portal belum dapat dimuat.','Coba Lagi',()=>{void navigatePortal(target.href,{replace})});return false;
  }
  // A hard reload is only an error recovery after the old content has been disposed.
  location.replace(shellUrl(canAccessPortal(key)?target.href:'/'));return false;
 }finally{try{await endView(viewToken,entered)}finally{navigationPending=false}}
}
window.F4PortalNavigation={
 go:navigatePortal,current:()=>activePortalKey,recordUrl:rememberActiveUrl,beginView,endView,animatePageEntrance,
 activate:updatePortalChrome,
 contentReady(){
  if(portal==='portal'){window.f4GoBank=()=>navigatePortal(paths.bank);if(typeof window.openModalDokumentasi==='function')window.openModalDokumentasi=()=>navigatePortal(paths.dokumentasi)}
  if(portal==='bank')window.v11ShowLogin=()=>openLogin();
  if(sessionCheckCompleted)notifyRole();rememberActiveUrl();
  // Section order belongs to the home content, not the shared navigation shell.
  window.F4MobileSheets?.refresh?.();
  if(cmsPreviewMode){cmsPreviewMounted=true;window.parent.postMessage({type:'f4:studio-ready'},location.origin)}
 },
 register(key,factory,{mounted}={}){
  if(!['portal','bank','book','superadmin','rapat','dokumentasi','cms',...residentKeys].includes(key)||typeof factory?.prepare!=='function')throw Error('Factory konten harus memiliki prepare.');
  if(mounted&&(key!==activePortalKey||typeof mounted.dispose!=='function'||mountedContent))throw Error('Lifecycle konten aktif tidak valid.');
  contentAdapters.set(key,factory);if(mounted)mountedContent=mounted;
 }
};

/* One pull-to-refresh controller for the active mobile content root.
   Never move the frame or intercept ordinary horizontal/vertical scrolling. */
(()=>{
 const indicator=el('div');indicator.id='f4-pull-refresh';indicator.dataset.f4Persistent='shell';indicator.hidden=true;
 indicator.setAttribute('aria-hidden','true');
 indicator.innerHTML='<svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="12" stroke="#e2e8f0" stroke-width="3"/><path d="M16 4a12 12 0 0 1 12 12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
 barHost.append(indicator);
 const dirty=new WeakSet(),threshold=72;
 let gesture=null,refreshing=false;
 const overlay='dialog[open],#f4-account-page.f4-sa-drawer-open,#f4-direct-dialog:not([hidden]),#f4-direct-sideback:not([hidden]),#f4-direct-account-menu:not([hidden]),#f4-resident-pay-panel:not([hidden]),#f4-resident-sheet:not([hidden]),#modal-saran:not(.hidden),#modal-event-detail:not(.hidden),#modal-keuangan:not(.hidden),#modal-cetak-kas:not(.hidden),#modal-arisan:not(.hidden),#modal-jersey:not(.hidden),#modal-dokumentasi:not(.hidden),#modal-gallery-grid:not(.hidden),#lightbox-modal:not(.hidden),.v21-modal:not(.hidden),.f4g-overlay:not([hidden])';
 const editing='input,textarea,select,[contenteditable]:not([contenteditable="false"])';
 function blocked(){
  return refreshing||unavailable();
 }
 function unavailable(){
  return !mobileFrame.matches||unsafeToReload();
 }
 function unsafeToReload(){
  return navigationPending||!routeLoading.hidden||
   !mountedContent||!sessionCheckCompleted||residentTools.isBusy()||
   document.documentElement.matches('[data-f4-starting],[data-f4-swapping],.f4p-overlay-active')||
   document.body.matches('.f4-denied,.f4-account-open')||
   Array.from(document.querySelectorAll(overlay)).some(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');
 }
 function hideIndicator(){
  indicator.hidden=true;indicator.removeAttribute('data-loading');indicator.style.removeProperty('--f4-pull-angle');
 }
 function reset(){gesture=null;if(!refreshing)hideIndicator();}
 function cancelReload(){refreshing=false;reset();}
 function noticeBusy(){showSessionNotice('Transaksi atau konten masih diproses.','Tutup',()=>{sessionNotice.hidden=true});}
 function canReload(){return !mountedContent?.canLeave||mountedContent.canLeave();}
 async function reloadDocument(root){
  if(!canReload()){reset();noticeBusy();return;}
  if(dirty.has(root)&&!await (await import('/portal-live/site-dialog.js?v=20261202-share-repair-v1')).confirmDialog('Muat ulang halaman? Isian formulir yang belum disimpan dapat hilang.')){reset();return;}
  const url=location.href;
  refreshing=true;gesture=null;indicator.hidden=false;indicator.setAttribute('data-loading','');
  // Paint the request-bound refresh placeholder before native document reload.
  await Promise.all([afterPaint(),new Promise(resolve=>setTimeout(resolve,260))]);
  if(!refreshing||unavailable()||root!==shellScroll.element()||url!==location.href){cancelReload();return;}
  if(!canReload()){cancelReload();noticeBusy();return;}
  try{sessionStorage.setItem('f4-pull-reload',JSON.stringify({url:location.pathname+location.search+location.hash,at:Date.now()}));}catch{}
  try{location.reload();}catch(error){
   try{sessionStorage.removeItem('f4-pull-reload')}catch{}
   cancelReload();showSessionNotice('Halaman belum dapat dimuat ulang.','Tutup',()=>{sessionNotice.hidden=true});
  }
 }
 function nestedScroller(node,root){
  for(let n=node;n&&n!==root;n=n.parentElement){
   if(n.scrollHeight>n.clientHeight+2&&/^(auto|scroll)$/.test(getComputedStyle(n).overflowY))return true;
  }
  return false;
 }
 function markDirty(e){
  const node=e.target;
  if(!e.isTrusted||!node?.matches?.(editing)||node.matches('input[type="search"],input[type="button"],input[type="submit"],input[type="reset"]')||!node.closest('form'))return;
  const root=shellScroll.element();if(root.contains(node))dirty.add(root);
 }
 document.addEventListener('input',markDirty,true);
 document.addEventListener('change',markDirty,true);
 // Check the deployed HTML, not repository HEAD: publishing and CDN propagation
 // must finish before a browser is asked to load the new release.
 let checkingRelease=false,releasePending=false,lastReleaseCheck=Date.now(),lastInteraction=Date.now(),autoReloading=false;
 const autoDirty=new WeakSet();
 function noteEdit(e){
  lastInteraction=Date.now();
  const n=e.target;if(e.isTrusted&&n?.matches?.(editing)&&!n.matches('input[type="search"],input[type="button"],input[type="submit"],input[type="reset"]'))autoDirty.add(shellScroll.element());
 }
 document.addEventListener('input',noteEdit,true);document.addEventListener('change',noteEdit,true);
 for(const event of ['pointerdown','keydown','touchstart','wheel'])document.addEventListener(event,()=>{lastInteraction=Date.now()},{capture:true,passive:true});
 async function readRelease(path){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
  try{
   const response=await fetch(path,{cache:'no-cache',credentials:'omit',signal:ctrl.signal,headers:{Accept:'text/html'}});
   if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return;
   const html=await response.text();if(!html.includes('data-f4-release='))return;
   return html.match(/data-f4-release=["']([^"']+)["']/)?.[1]||null;
  }catch{}finally{clearTimeout(timer)}
 }
 // A release is ready only when the root and current SPA route advertise
 // the same new version. Mixed CDN versions must never trigger a reload loop.
 function coherentRelease(releases,current){
  return releases.length>0&&releases.every(v=>v&&v===releases[0])&&releases[0]!==current;
 }
 async function checkRelease(){
  if(document.hidden||window.parent!==window||!navigator.onLine||checkingRelease||releasePending||!window.F4PortalRuntime?.ready?.()||unsafeToReload()||Date.now()-lastInteraction<5000||Date.now()-lastReleaseCheck<60000)return;
  checkingRelease=true;lastReleaseCheck=Date.now();
  const key=activePortalKey;
  try{
   const releases=await Promise.all([...new Set(['/',paths[key]||'/'])].map(readRelease));
   if(key===activePortalKey&&coherentRelease(releases,shellRelease))releasePending=true;
  }finally{checkingRelease=false}
  void applyRelease();
 }
 async function applyRelease(){
  if(!releasePending||autoReloading||refreshing||document.hidden||unsafeToReload()||Date.now()-lastInteraction<5000||document.activeElement?.matches?.(editing))return;
  const root=shellScroll.element(),url=location.href;
  if(dirty.has(root)||autoDirty.has(root)||!await canReload())return;
  if(document.hidden||unsafeToReload()||dirty.has(root)||autoDirty.has(root)||url!==location.href||Date.now()-lastInteraction<5000)return;
  autoReloading=true;
  try{const next=new URL(url);next.searchParams.delete('f4ui');next.searchParams.delete('f4content');next.searchParams.set('f4recover',String(Date.now()));location.replace(next.href)}catch{autoReloading=false}
 }
 window.setInterval(()=>{void checkRelease();void applyRelease()},5000);
 // Returning from a screenshot, another application or a tab is not a
 // refresh gesture. Check in the background; defer genuine updates to idle.
 function resumeReleaseCheck(){lastInteraction=Date.now();void checkRelease();}
 window.addEventListener('focus',resumeReleaseCheck);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeReleaseCheck()});
 window.addEventListener('online',()=>{void checkRelease()});
 
 document.addEventListener('touchstart',e=>{
  reset();
  if(e.touches.length!==1||blocked())return;
  const root=shellScroll.element(),node=e.target?.nodeType===1?e.target:e.target?.parentElement;
  if(root===document.scrollingElement||root===document.documentElement||root.scrollTop>1||
    !/^(auto|scroll)$/.test(getComputedStyle(root).overflowY)||!node||!root.contains(node)||
    node.closest(editing)||nestedScroller(node,root))return;
  const t=e.touches[0];gesture={root,id:t.identifier,x:t.clientX,y:t.clientY,vertical:false,distance:0};
 },{capture:true,passive:true});
 document.addEventListener('touchmove',e=>{
  if(!gesture)return;
  const g=gesture;
  if(e.touches.length!==1||blocked()||g.root!==shellScroll.element()||g.root.scrollTop>1){reset();return}
  const t=e.touches[0];if(t.identifier!==g.id){reset();return}
  const dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.vertical){
   if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
   if(dy<=0||Math.abs(dx)>dy*.75){reset();return}
   g.vertical=true;
  }
  if(dy<=0||!e.cancelable){reset();return}
  e.preventDefault();g.distance=dy;
  indicator.hidden=false;indicator.style.setProperty('--f4-pull-angle',Math.min(1,dy/threshold)*360+'deg');
 },{capture:true,passive:false});
 document.addEventListener('touchend',e=>{
  const g=gesture;gesture=null;
  if(!g?.vertical||g.distance<threshold||e.touches.length||!Array.from(e.changedTouches).some(t=>t.identifier===g.id)||
    blocked()||g.root!==shellScroll.element()||g.root.scrollTop>1){reset();return;}
  void reloadDocument(g.root);
 },{capture:true,passive:true});
 document.addEventListener('touchcancel',reset,{capture:true,passive:true});
 document.addEventListener('f4:portal-changed',cancelReload);
 mobileFrame.addEventListener('change',cancelReload);
 window.addEventListener('pageshow',event=>{if(event.persisted)cancelReload();});
})();

window.addEventListener('popstate',()=>{
 const key=portalKey(location.pathname);
 if(key&&(key!==activePortalKey||key==='profile'))void navigatePortal(location.href,{pop:true});
});
document.addEventListener('click',event=>{
 const a=event.target?.closest?.('a[href]');
 if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.target==='_blank'||a.hasAttribute('download'))return;
 const u=new URL(a.href,location.href);const key=portalKey(u.pathname);if(u.origin!==location.origin||!key||key==='donor'||(key===activePortalKey&&!a.hasAttribute('data-f4-portal-target')))return;
 event.preventDefault();void navigatePortal(u.href);
});
function openBankRoute(route){
 if(!session?.account)return;
 if(route==='profile'){openAccountProfile();return;}
 if(portal!=='bank'){void navigatePortal(paths.bank+'?halaman='+encodeURIComponent(route));return;}
 cancelBankNavigation();
 const accountId=session.account.id,requestedRole=role;
 function tryRoute(){
  if(!session?.account||session.account.id!==accountId||role!==requestedRole){cancelBankNavigation();return true}
  if(!document.body.classList.contains('f4-bank-app-private'))window.f4BankRevealPrivateForHistory?.();
  if(document.body.classList.contains('f4-bank-app-private')&&typeof window.goPage==='function'){
   cancelBankNavigation();window.goPage(route);return true;
  }
  return false;
 }
 if(tryRoute())return;
 // The verified account may arrive before the Bank Sampah view has mounted.
 // Wait for the original view, never reload the same document just to open a tab.
 bankNavigationObserver=new MutationObserver(tryRoute);
 bankNavigationObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
 bankNavigationTimer=setTimeout(()=>{cancelBankNavigation();if(session?.account?.id===accountId)showSessionNotice('Halaman Bank Sampah belum siap.','Coba Lagi',()=>openBankRoute(route));},5000);
}
function openBookRoute(route){
 if(role!=='superadmin')return;
 if(portal==='book'&&typeof window.pilihMenu==='function'){window.pilihMenu(route);return;}
 void navigatePortal(paths.book+(route&&route!=='home'?'?halaman='+encodeURIComponent(route):''));
}
function dockAction(key){
 if(!session?.account){
  if(dock?.getRole()==='public'&&['home','bank'].includes(key)){
   closeDockMenu();
   if(key==='home'&&portal==='portal'&&typeof window.f4PortalSelectPanel==='function'){window.f4PortalSelectPanel('beranda');dock?.refresh?.();return;}
   if(key==='bank'&&portal==='bank'){shellScroll.scrollTo({top:0,behavior:'instant'});return;}
   void navigatePortal(key==='home'?paths.portal:paths.bank);return;
  }
  const hintedRole=dock?.getRole();
  if(!sessionCheckCompleted&&hintedRole&&dock.allowed(hintedRole,key))queuedDockAction={key,role:hintedRole};
  return;
 }
 if(!dock?.allowed(role,key))return;
 if(key==='input'){
  if(portal==='bank'){openBankRoute('setoran');return;}
  if(portal==='book'){openBookRoute('input');return;}
  dock.toggleMenu();return;
 }
 closeDockMenu();
 if(key==='input-deposit'){openBankRoute('setoran');return}
 if(key==='input-iuran'){openBookRoute('input');return}
 if(key==='home'){
  if(portal==='portal'&&typeof window.f4PortalSelectPanel==='function'){window.f4PortalSelectPanel('beranda');dock?.refresh?.();return;}
  void navigatePortal(paths.portal);return;
 }
 if(role==='warga'&&['finance','agenda','profile'].includes(key)){
  void navigatePortal(paths[key]);return;
 }
 if(key==='book'){openBookRoute('home');return;}
 if(key==='superadmin'){void navigatePortal(paths.superadmin);return;}
 const route={bank:'dashboard',deposit:'setoran',sale:'penjualan',payout:'bank-payout',history:'bank-history',report:role==='warga'?'pribadi':'laporan'}[key];
 if(route)openBankRoute(route);
}
let sessionCheckCompleted=false,sessionRetryTimer=null,sessionRetryCount=0;
let logoutPending=false,returningAfterLogout=false;
// Only paint non-sensitive navigation labels before re-verifying the session.
if(dock?.getRole()&&dock.getRole()!=='public')login.hidden=true;
dock?.bind(dockAction);
let lastSessionRenewed=0,lastRenewAttempt=0,renewalPending=false;
const SESSION_RENEW_INTERVAL=15*60*1000;
const sessionChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('f4-session'):null;
const sessionNotice=el('aside');sessionNotice.id='f4-session-notice';
sessionNotice.hidden=true;sessionNotice.setAttribute('role','status');
const sessionNoticeText=el('span'),sessionNoticeAction=el('button'),sessionNoticeClose=el('button');
sessionNoticeAction.type='button';
sessionNoticeClose.type='button';sessionNoticeClose.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';sessionNoticeClose.setAttribute('aria-label','Tutup pemberitahuan');
sessionNoticeClose.onclick=()=>{sessionNotice.hidden=true};
sessionNotice.append(sessionNoticeText,sessionNoticeAction,sessionNoticeClose);
document.body.append(sessionNotice);
const sessionNoticeStyle=document.createElement('style');sessionNoticeStyle.dataset.f4Persistent='shell';
sessionNoticeStyle.textContent='#f4-session-notice:not([hidden]){position:fixed;right:14px;bottom:18px;z-index:10010;display:flex;align-items:center;gap:12px;max-width:min(460px,calc(100vw - 28px));padding:12px 14px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#22344b;box-shadow:0 8px 30px #0f172a26;font:13px/1.4 system-ui,sans-serif}#f4-session-notice span{flex:1;min-width:0}#f4-session-notice button{font:inherit;cursor:pointer;border:1px solid #cbd5e1;border-radius:8px;background:#eef2ff;color:#312e81;padding:6px 8px;white-space:nowrap}#f4-session-notice button:last-child{border:0;background:transparent;color:#475569;font-size:20px;padding:2px 4px}';
document.head.append(sessionNoticeStyle);
function showSessionNotice(message,actionLabel,action){
 sessionNoticeText.textContent=message;
 sessionNoticeAction.textContent=actionLabel;
 sessionNoticeAction.onclick=action;
 sessionNotice.hidden=false;
}
function clearSessionRetry(){
 if(sessionRetryTimer){clearTimeout(sessionRetryTimer);sessionRetryTimer=null}
 sessionRetryCount=0;
}
function scheduleSessionRetry(){
 if(sessionRetryTimer)return;
 const delay=Math.min(60000,6000*Math.pow(2,Math.min(sessionRetryCount++,4)));
 sessionRetryTimer=setTimeout(()=>{sessionRetryTimer=null;void refreshSession()},delay);
}
async function api(path,options){
 const r=await fetch(API+path,{credentials:'include',cache:'no-store',...options});
 const d=await r.json().catch(()=>({}));
 if(!r.ok||d.ok===false){
  const error=new Error(d.error||'HTTP '+r.status);
  error.status=r.status;
  throw error;
 }
 return d;
}
function notifyRole(){
 window.F4LiveStudio?.checkAccess?.();
 syncPageMenu();
 syncResidentSide();
 syncAccountMenu();
 if(portal==='bank'||portal==='portal'||activePortalKey==='dokumentasi'||residentKeys.includes(activePortalKey)){
  const member=session?.member||{};
  const data={type:'f4:demo-role',role,identity:{accountId:session?.account?.id||'',nama:session?.account?.displayName||member.nama||session?.account?.username||'',rumah:member.rumah||'',wargaId:member.id||''}};
  if(portal==='portal'||activePortalKey==='dokumentasi'||residentKeys.includes(activePortalKey))window.dispatchEvent(new MessageEvent('message',{data,origin:location.origin,source:window}));
  else window.postMessage(data,location.origin);
 }
}
function displayAccountName(){return String(session?.account?.displayName||session?.member?.nama||session?.account?.username||'Pengguna')}
function residentGreetingName(raw){
 const full=String(raw||'').trim().replace(/\s+/g,' ');
 if(!full)return 'Anggota';
 if(/^(?:nama (?:warga|anggota) (?:belum|tidak) tersedia|warga (?:tidak|belum) tersedia|anggota(?: bank sampah)?|—)$/i.test(full))return full;
 const words=full.split(' ');let title='Pak';
 while(words.length&&/^(?:pak|bapak|bpk|bp|bu|ibu)\.?$/i.test(words[0])){
  if(/^(?:bu|ibu)\.?$/i.test(words[0]))title='Bu';
  words.shift();
 }
 return words.length?title+' '+words[0]:full;
}
function updateAccountIdentity(){
 const name=displayAccountName();
 const show=Boolean(session?.account)&&['warga','admin','superadmin'].includes(role);
 identity.hidden=!show;
 const greeting=show?'Halo, '+(role==='warga'?residentGreetingName(name):name):'';
 identityName.textContent=greeting;identityName.title=greeting;
 menuName.textContent=name+' · '+(role==='warga'?'Anggota':role==='superadmin'?'Superadmin':role==='admin'?'Admin':role==='donatur'?'Donatur':'Publik');
 avatar.title=name;avatar.setAttribute('aria-label',mobileFrame.matches?'Foto profil '+name:'Buka menu akun: '+name);
 if(!session?.account)closeAccountMenu();
 document.dispatchEvent(new Event('f4:sidebar-identity'));
}
window.addEventListener('f4-account-profile-updated',event=>{
 const nama=String(event.detail?.nama||'').trim();
 if(!session?.account||!nama)return;
 session.account.displayName=nama;updateAccountIdentity();notifyRole();
});
window.f4RefreshDirectAvatar=()=>avatarLoad();
function avatarLoad(){
 const img=el('img');img.alt='Foto profil';img.width=40;img.height=40;img.src=API+'/api/member/avatar?v='+Date.now();
 img.onerror=()=>{avatar.innerHTML=svg('user')};avatar.replaceChildren(img);
}
async function refreshSession(){
 if(logoutPending||returningAfterLogout)return;
 const previousAccountId=session?.account?.id||null;
 let verified;
 try{
  verified=await api('/api/v2/auth/session');
  if(logoutPending||returningAfterLogout)return;
  session=verified;
  sessionCheckCompleted=true;
  clearSessionRetry();
  sessionNotice.hidden=true;
  // A different user logged in from another tab of this browser.
  // Reload once to avoid retaining any data belonging to the prior account.
  if(previousAccountId&&verified.account?.id&&previousAccountId!==verified.account.id){
   location.reload();return;
  }
 }catch(error){
  if(logoutPending||returningAfterLogout)return;
  if(error.status!==401){
   showSessionNotice('Koneksi ke server terganggu. Sesi tidak dihapus; pemeriksaan akan dicoba lagi.','Coba Lagi',()=>{void refreshSession()});
   scheduleSessionRetry();
   // Do not turn an authenticated account into a guest on a transient failure.
   // On first load keep protected pages pending until the server responds.
   if(!sessionCheckCompleted){
    queuedDockAction=null;updateSharedDock('');
    // Public Bank Sampah must not be trapped behind the startup overlay
    // when the first session request times out. Reveal only PUBLIC data;
    // keep retrying and restore the verified account on reconnect.
    if(portal==='bank'){
     login.hidden=false;
     if(document.documentElement.classList.contains('f4-bank-auth-pending'))notifyRole();
    }else{
     login.hidden=true;
     if(portal==='book'||portal==='superadmin')document.documentElement.classList.add('f4-auth-pending');
    }
   }
   return;
  }
  const wasSignedIn=!!session?.account;
  session=null;
  sessionCheckCompleted=true;
  clearSessionRetry();
  if(wasSignedIn){
   showSessionNotice('Sesi login telah berakhir. Silakan login kembali.','Login',openLogin);
  }else{
   sessionNotice.hidden=true;
  }
 }
 role=String(session?.account?.role||'public').toLowerCase();
 if(role==='anggota')role='warga';
 const authed=!!session?.account;
 const tagAccount=authed&&['warga','admin','superadmin'].includes(role)?String(session.account.id||''):'';
 if(avatar.dataset.f4TagRole!==role)avatar.dataset.f4TagRole=role;
 if(avatar.dataset.f4TagAccount!==tagAccount)avatar.dataset.f4TagAccount=tagAccount;
 login.hidden=authed;if(avatar.hidden===authed)avatar.hidden=!authed;syncRestrictedPortalLinks();
 updateAccountIdentity();rememberDockHint(authed?role:'');updateSharedDock();
 syncAccountMenu();
 if(authed&&role!=='donatur')avatarLoad();
 notifyRole();
 if(portal==='book'||portal==='superadmin'){
  if(role!=='superadmin'){
   document.body.classList.add('f4-denied');
   gate.hidden=false;
   gate.replaceChildren();
   gate.setAttribute('role','main');
   gate.setAttribute('aria-label','Akses ditolak');
   const panel=el('section','f4-access-denied-panel');
   const symbol=el('div','f4-access-denied-symbol');
   symbol.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 8v5M12 17h.01"/></svg>';
   const heading=el('h1');
   heading.textContent='Akses Ditolak';
   const message=el('p');
   message.textContent='Portal '+(portal==='book'?'Pembukuan':'Superadmin')+' hanya dapat diakses oleh akun Superadmin yang memiliki izin.';
   const info=el('p','f4-access-denied-hint');
   info.textContent=authed?'Akun yang sedang digunakan tidak memiliki akses ke halaman ini.':'Silakan masuk melalui Portal Utama menggunakan akun yang memiliki izin.';
   const back=el('a','f4-access-denied-back');
   back.href='/';back.textContent='Kembali ke Portal Utama';
   panel.append(symbol,heading,message,info,back);
   gate.appendChild(panel);
  }else{
   document.body.classList.remove('f4-denied');gate.hidden=true;gate.replaceChildren();
  }
 }
 document.documentElement.classList.remove('f4-auth-pending');
 const queued=queuedDockAction;queuedDockAction=null;
 if(queued&&authed&&queued.role===role&&!document.body.classList.contains('f4-denied')){
  dockAction(queued.key);
 }
}
dialog.querySelector('form').addEventListener('submit',async e=>{
 e.preventDefault();const b=dialog.querySelector('[type=submit]');const status=dialog.querySelector('#f4-direct-login-error');
 b.disabled=true;status.textContent='';
 try{
  await api('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:dialog.querySelector('#f4-direct-username').value.trim(),password:dialog.querySelector('#f4-direct-password').value})});
  closeLogin();lastSessionRenewed=Date.now();await refreshSession();
  sessionChannel?.postMessage({type:'login'});
  if(portal==='book'||portal==='superadmin')location.reload();
 }catch(err){status.textContent='Login gagal: '+err.message}
 finally{b.disabled=false;dialog.querySelector('#f4-direct-password').value=''}
});
avatar.onclick=()=>{if(mobileFrame.matches)return;if(menu.hidden){accountMenuAnchor=avatar;avatar.setAttribute('aria-expanded','true');menu.hidden=false}else closeAccountMenu()};
function syncAccountMenu(){
 personal.hidden=!(sessionCheckCompleted&&session?.account&&session.capabilities?.personalFinance===true);
 socialProfile.hidden=mobileFrame.matches||!(sessionCheckCompleted&&session?.account&&role==='warga');
 settings.textContent=role==='donatur'?'Dashboard Donatur':mobileFrame.matches||role==='warga'?'Pengaturan Akun':['admin','superadmin'].includes(role)?'Profil Pengurus':'Kartu & Profil';
}
socialProfile.onclick=()=>{closeAccountMenu();if(canAccessPortal('profile')&&role==='warga')void navigatePortal(paths.profile);};
function openAccountProfile(){
 closeAccountMenu();
 if(role==='donatur'){location.assign(paths.donor);return}
 if(!session?.account){openLogin();return}
 if(!['warga','admin','superadmin'].includes(role))return;
 void navigatePortal(paths.profile+'?halaman=edit');
}
window.f4OpenAccountProfile=openAccountProfile;
settings.onclick=openAccountProfile;
personal.onclick=async()=>{
 if(personal.hidden||logoutPending||returningAfterLogout||navigationPending)return;
 closeAccountMenu();
 const current=mountedContent,accountId=session?.account?.id;
 // Preserve pending operations; private vault has its own document lifecycle and CSP.
 if(current?.canLeave&&!(await current.canLeave())){showSessionNotice('Konten atau transaksi masih diproses.','Tutup',()=>{sessionNotice.hidden=true});return}
 if(session?.account?.id===accountId&&session.capabilities?.personalFinance===true&&!logoutPending&&!returningAfterLogout&&!navigationPending&&mountedContent===current)location.assign('/pribadi/');
};
// A verified logout returns straight to the public home. Do not refresh the
// old private route: its access guard is intentionally retained for direct links.
function returnToPublicHome({share=true}={}){
 if(returningAfterLogout)return;
 returningAfterLogout=true;logoutPending=false;
 clearSessionRetry();closeAccountMenu();closeLogin();
 cancelBankNavigation();session=null;role='public';queuedDockAction=null;
 rememberDockHint('');
 if(share)sessionChannel?.postMessage({type:'logout'});
 // Replace the current private history entry and start a fresh public document.
 location.replace(shellUrl(paths.portal));
}
logout.onclick=async()=>{
 if(logoutPending||returningAfterLogout)return;
 logoutPending=true;closeAccountMenu();
 try{await api('/api/auth/logout',{method:'POST'})}
 catch(e){
  if(e.status!==401){
   logoutPending=false;
   if(window.f4UiDialog)await window.f4UiDialog.alert('Gagal keluar: '+e.message);else alert('Gagal keluar: '+e.message);
   return;
  }
 }
 returnToPublicHome();
};
// Password changes revoke the current session on the server, too.
function syncAfterSessionRevoked(share=true){
 // Ignore another tab's logout in an already-public direct-link visitor.
 if(!share&&!session?.account&&!logoutPending)return;
 returnToPublicHome({share});
}
window.addEventListener('f4-account-password-updated',()=>{syncAfterSessionRevoked()});
if(sessionChannel)sessionChannel.onmessage=event=>{
 const type=event.data?.type;
 if(type==='logout')syncAfterSessionRevoked(false);
 else if(type==='login'&&!returningAfterLogout)void refreshSession();
};
async function renewActiveSession(){
 if(logoutPending||returningAfterLogout||!session?.account||renewalPending||document.visibilityState==='hidden')return;
 const now=Date.now();
 if(now-lastSessionRenewed<SESSION_RENEW_INTERVAL||now-lastRenewAttempt<60000)return;
 lastRenewAttempt=now;
 renewalPending=true;
 try{
  await api('/api/v2/auth/renew',{method:'POST'});
  if(logoutPending||returningAfterLogout)return;
  lastSessionRenewed=Date.now();
  sessionNotice.hidden=true;
 }catch(error){
  if(logoutPending||returningAfterLogout)return;
  if(error.status===401){
   await refreshSession();
  }else{
   showSessionNotice('Koneksi ke server terganggu. Sesi tetap dipertahankan; akan dicoba lagi.','Coba Lagi',()=>{void refreshSession()});
   scheduleSessionRetry();
  }
 }finally{renewalPending=false}
}
const noteUserActivity=()=>{void renewActiveSession()};
document.addEventListener('pointerdown',noteUserActivity,{passive:true});
document.addEventListener('keydown',noteUserActivity);
document.addEventListener('scroll',noteUserActivity,{capture:true,passive:true});
document.addEventListener('touchstart',noteUserActivity,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')noteUserActivity()});
window.addEventListener('online',()=>{void refreshSession()});
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!accountMenuAnchor?.contains(e.target)&&!bar.contains(e.target))closeAccountMenu()});
window.addEventListener('popstate',closeAccountMenu);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAccountMenu();closeLogin()}});
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==window||!e.data)return;
 const data=e.data;
 if(data.type==='f4:auth-changed'){void syncAfterSessionRevoked()}
 if(data.type==='f4:logout-request'){logout.click()}
 if(data.type==='f4:show-login')openLogin();
 if(data.type==='f4:bank-avatar-updated')avatarLoad();
 if(data.type==='f4:go-portal'||data.type==='f4:navigate'){
  const target=data.portal||data.target;
  if(Object.hasOwn(paths,target))void navigatePortal(paths[target]);
 }
 if(data.type==='f4:manage-home')void navigatePortal(paths.superadmin);
 if(data.type==='f4:portal-visible-panel'&&portal==='portal'){highlight(data.panel);dock?.refresh?.();}
});
// Presentation settings never change access permissions or protected portal routes.
let cmsMenuSnapshot=null,cmsMenuLoadedAt=0,cmsMenuPending=null;
async function readCmsMenu(){
 if(cmsMenuSnapshot&&Date.now()-cmsMenuLoadedAt<30000)return cmsMenuSnapshot;
 if(cmsMenuPending)return cmsMenuPending;
 cmsMenuPending=fetch(API+'/api/v2/public/website',{credentials:'omit',cache:'no-store'}).then(async r=>{
  if(!r.ok)throw Error('CMS menu unavailable');
  const data=await r.json();if(data.ok!==true||!Array.isArray(data.menu))throw Error('Invalid CMS menu');
  cmsMenuLoadedAt=Date.now();cmsMenuSnapshot=data;return data;
 }).catch(()=>null).finally(()=>{cmsMenuPending=null});
 return cmsMenuPending;
}
function applyCmsMeta(data){
 if(activePortalKey!=='portal'||!data?.site)return;
 document.title=data.site.title;
 const description=document.querySelector('meta[name="description"]');
 if(description)description.content=data.site.description;
}
async function configureCmsSide(side){
 const data=await readCmsMenu();
 if(!data||!side.isConnected||side!==document.getElementById('f4-direct-sidebar'))return;
 const other=[...side.querySelectorAll('.f4-direct-group-label')].find(n=>n.textContent==='LAINNYA');
 const resident=side.querySelector('.f4-direct-group-label[data-f4-resident-side]');
 for(const node of side.querySelectorAll('[data-f4-cms-menu]'))node.remove();
 if(data.site&&Array.isArray(data.site.nav)){
  for(const item of data.site.nav){
   const b=[...side.querySelectorAll('[data-f4-panel]')].find(n=>n.dataset.f4Panel===item.key);
   if(!b)continue;
   const caption=b.querySelector('.f4-direct-menu-label');
   if(item.label&&caption){caption.textContent=item.label;b.setAttribute('aria-label',item.label)}
   if(item.key!=='beranda')b.classList.toggle('f4-cms-menu-hidden',!item.visible);
   // Keep the existing primary/other groups and resident access boundaries.
   const anchor=['dokumentasi','inventaris'].includes(item.key)?resident:other;
   if(anchor)anchor.before(b);
  }
 }
 for(const item of data.menu){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)||!item.label)continue;
  const b=el('button');b.type='button';b.dataset.f4CmsMenu=item.slug;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h5"/></svg>';const label=el('span','f4-direct-menu-label');label.textContent=item.label;b.append(label);
  b.setAttribute('aria-label',item.label);
  b.setAttribute('aria-current',activePortalKey==='cms'&&new URLSearchParams(location.search).get('slug')===item.slug?'page':'false');
  b.onclick=()=>{closeSide();void navigatePortal('/laman/?slug='+encodeURIComponent(item.slug))};
  if(other)other.before(b);else side.append(b);
 }
 applyCmsMeta(data);
 cmsApplyPresentation(cmsLiveSession?.site||cmsPreviewSite||data.site);
}
function invalidateCmsMenu(){cmsMenuSnapshot=null;cmsMenuLoadedAt=0}
const cmsPublicationChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('f4-website-presentation-v1'):null;
document.addEventListener('f4:website-published',()=>{invalidateCmsMenu();cmsPublicationChannel?.postMessage('published')});
cmsPublicationChannel?.addEventListener('message',event=>{if(event.data==='published'){invalidateCmsMenu();void refreshCmsDesign();const side=document.querySelector('#f4-direct-sidebar:not([data-bank-drawer])');if(side)void configureCmsSide(side)}});


// Presentation only: operate on existing route nodes; never create an access route.
const cmsMenuRegistry={"bankPublic":{"label":"Bank Sampah · Publik","groups":[{"label":"Menu","items":[["dashboard","Beranda"],["setoran","Setoran"],["kegiatan","Kegiatan"],["informasi","Informasi"]]}]},"bankMember":{"label":"Bank Sampah · Anggota","groups":[{"label":"Menu","items":[["home","Beranda"],["saving","Tabungan"],["withdrawal","Pencairan"],["statement","Riwayat"]]},{"label":"Lainnya","items":[["memberinfo","Info Bank Sampah"],["memberdocs","Dokumentasi"]]}]},"bankAdmin":{"label":"Bank Sampah · Pengelola","groups":[{"label":"Menu","items":[["home","Beranda"],["rekonsiliasi","Cek & Sahkan"],["bank-admin-history","Riwayat"],["bank-admin-cash","Debit/Kredit"],["bank-payout-admin","Pencairan"]]},{"label":"Lainnya","items":[["master","Harga Barang"],["admin","Data Anggota"],["tabungan","Saldo Warga"],["laporan","Laporan"],["bank-admin-docs","Dokumentasi"],["deposit","Setoran"],["sale","Penjualan"]]}]},"book":{"label":"Pembukuan","groups":[{"label":"Menu","items":[["home","Beranda"],["monitor","Iuran"],["inputdata","Input Data"],["bookcash","Batch Kas"],["laporan","Laporan & Rekap"]]},{"label":"Lainnya","items":[["riwayat","Semua riwayat"],["dataacuan","Data Acuan"]]}]},"superadmin":{"label":"Superadmin","groups":[{"label":"Menu","items":[["overview","Ringkasan Sistem"],["website","Website"],["treasury","Pusat Keuangan"],["accounts","Akun & Hak Akses"],["content","Portal Utama"],["bank","Bank Sampah"],["masters","Data & Aturan"],["audit","Pengaturan & Audit"]]}]},"navbar":{"label":"Navbar lintas portal","groups":[{"label":"Portal","items":[["portal","Portal Utama"],["bank","Bank Sampah"],["book","Pembukuan"],["superadmin","Superadmin"],["donor","Laporan Donatur"]]}]},"dockPublic":{"label":"Menu bawah · Publik","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"]]}]},"dockWarga":{"label":"Menu bawah · Warga","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"],["finance","Keuangan"],["agenda","Agenda"],["profile","Profil"]]}]},"dockAdmin":{"label":"Menu bawah · Pengelola","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"],["deposit","Input"],["sale","Penjualan"],["report","Laporan"]]}]},"dockSuperadmin":{"label":"Menu bawah · Superadmin","fixed":true,"groups":[{"label":"Menu","items":[["home","Beranda"],["bank","Bank Sampah"],["input","Input"],["book","Buku Kas"],["superadmin","Superadmin"]]}]}};
const cmsHomeRegistry=[["banner","Banner utama"],["cash","Kas lingkungan"],["agenda","Kalender & agenda"],["arisan","Arisan"],["projects","Projek"],["stories","Dokumentasi warga"],["chat","Obrolan warga"]];

const cmsAllowedIcons=new Set(["home","bank","book","cash","cash-out","calendar","clock","image","inventory","project","message","meeting","pay","user","superadmin","donor"]);
const cmsIconDefaults=new WeakMap();
function cmsCreateMenuIcon(wanted){
 if(!cmsAllowedIcons.has(wanted))return null;
 let replacement;
 if(wanted==='cash-out'){
  replacement=document.createElementNS('http://www.w3.org/2000/svg','svg');
  replacement.setAttribute('viewBox','0 0 24 24');replacement.setAttribute('fill','none');replacement.setAttribute('stroke','currentColor');replacement.setAttribute('stroke-width','1.8');
  replacement.innerHTML='<path d="M6 12H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1M6 7h12M8 7v13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V7"/><circle cx="12" cy="15" r="2"/>';
 }else if(wanted){
  // Shared mask icons keep the original active/hover text colour.
  replacement=document.createElement('span');replacement.className='f4-svg-icon f4-svg-'+wanted+' f4-studio-menu-icon';
 }
 if(wanted){replacement.setAttribute('aria-hidden','true');replacement.classList.add('f4-studio-menu-icon')}
 return replacement||null;
}
function cmsReplaceIcon(node,caption,key){
 if(!caption)return;
 const dock=node.querySelector('.f4-direct-dock-icon');
 const parent=dock||node;
 let item=cmsIconDefaults.get(node);
 if(!item){
  const original=dock?dock.firstElementChild:caption.previousElementSibling;
  if(!original)return;
  item={original,current:original,key:''};cmsIconDefaults.set(node,item);
 }
 // Native navigation may rebuild a button in place; recapture its new icon.
 if(item.current.parentNode!==parent){
  const original=dock?dock.firstElementChild:caption.previousElementSibling;
  if(!original)return;
  item={original,current:original,key:''};cmsIconDefaults.set(node,item);
 }
 const wanted=cmsAllowedIcons.has(key)?key:'';
 if(item.key===wanted)return;
 const replacement=cmsCreateMenuIcon(wanted)||item.original;
 item.current.replaceWith(replacement);item.current=replacement;item.key=wanted;
}
const cmsDesktopMedia=matchMedia('(min-width: 1024px)'),cmsTabletMedia=matchMedia('(min-width: 768px)');
const cmsDevice=()=>cmsDesktopMedia.matches?'desktop':cmsTabletMedia.matches?'tablet':'phone';
function cmsComponentStyle(node,key,config){
 node.dataset.f4StudioComponent=key;
 const values={...(config||{}),...(config?.responsive?.[cmsDevice()]||{})},fields={background:['--f4-component-background','color'],padding:['--f4-component-padding','number'],radius:['--f4-component-radius','number']};
 for(const [field,[variable,type]] of Object.entries(fields)){
  const val=values[field],valid=type==='color'?typeof val==='string'&&/^#[0-9a-f]{6}$/i.test(val):Number.isInteger(val)&&val>=0&&val<=32;
  node.toggleAttribute('data-f4-studio-'+field,valid);
  if(valid)node.style.setProperty(variable,type==='color'?val:val+'px');else node.style.removeProperty(variable);
 }
 const scopedFields=[...(['agenda','projects','sa-overview-menu'].includes(key)?[['gap',0,32,'px']]:[]),...(key==='sa-overview-menu'?[['workColumns',1,3,'']]:[]),...(['agenda','projects','book-payments','book-recent','book-attention','sa-overview-menu'].includes(key)?[['titleFont',14,24,'px']]:[]),...(key==='book-payments'?[['metricFont',16,32,'px']]:[]),...(['bank-member-balance','bank-saving-balance'].includes(key)?[['metricFont',24,44,'px']]:[]),...(key==='projects'?[['projectColumns',1,3,'']]:[]),...(['sa-overview-metrics','book-actions','bank-admin-operations','stories'].includes(key)?[['columns',1,key==='bank-admin-operations'?2:3,''],['gap',0,32,'px']]:[]),...(['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(key)?[['metricFont',['sa-overview-metrics','arisan'].includes(key)?16:24,key==='arisan'?32:key==='sa-overview-metrics'?36:44,'px']]:[])];
 for(const [field,min,max,unit] of scopedFields){
  const value=values[field],property='--f4-component-'+field;
  if(Number.isInteger(value)&&value>=min&&value<=max)node.style.setProperty(property,value+unit);else node.style.removeProperty(property);
 }
 if(['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(key)){const align=values.metricAlign;if(['left','center','right'].includes(align))node.style.setProperty('--f4-component-metricAlign',align);else node.style.removeProperty('--f4-component-metricAlign')}
 node.toggleAttribute('data-f4-studio-hidden',['banner','stories'].includes(key)&&values.hidden===true);
}

const cmsOriginalLabels=new WeakMap(),cmsOriginalOrders=new WeakMap();
let cmsActiveSite=null,cmsPreviewSite=null,cmsPresentationQueued=false;
function cmsMoveSlots(parent,nodes,ordered){
 if(nodes.length!==ordered.length||nodes.every((node,i)=>node===ordered[i]))return;
 const moving=new Set(nodes);let index=0;
 const target=[...parent.children].map(node=>moving.has(node)?ordered[index++]:node);
 let anchor=null;
 for(let i=target.length-1;i>=0;i--){const node=target[i];if(moving.has(node)&&node.nextElementSibling!==anchor)parent.insertBefore(node,anchor);anchor=node}
}
function cmsMenuApply(parent,scope,selector,keyFor,labelSelector,site){
 if(!parent||!cmsMenuRegistry[scope])return;
 const spec=cmsMenuRegistry[scope],rows=site?.menus?.[scope],registry=spec.groups.flatMap(g=>g.items);
 const supported=new Set(registry.map(x=>x[0]));
 const nodes=[...parent.children].filter(n=>n.matches(selector)&&supported.has(keyFor(n)));
 let orders=cmsOriginalOrders.get(parent);if(!orders){orders={};cmsOriginalOrders.set(parent,orders)}
 if(!orders[scope]||nodes.some(n=>!orders[scope].includes(keyFor(n))))orders[scope]=nodes.map(keyFor);
 const labels=new Map(Array.isArray(rows)?rows.map(x=>[x.key,x.label]):[]),iconMap=new Map(Array.isArray(rows)?rows.map(x=>[x.key,x.icon]):[]);
 for(const node of nodes){
  const caption=[...node.querySelectorAll(labelSelector)].find(n=>!n.matches('.f4-svg-icon,.f4-studio-menu-icon,.f4-direct-dock-icon')&&!n.closest('.f4-direct-dock-icon'));if(!caption)continue;
  if(!cmsOriginalLabels.has(node))cmsOriginalLabels.set(node,{text:caption.textContent,aria:node.getAttribute('aria-label'),title:node.getAttribute('title')});
  const original=cmsOriginalLabels.get(node),label=labels.get(keyFor(node))||original.text;
  if(caption.textContent!==label)caption.textContent=label;
  if(node.getAttribute('aria-label')!==(labels.get(keyFor(node))||original.aria)){if(labels.get(keyFor(node))||original.aria)node.setAttribute('aria-label',labels.get(keyFor(node))||original.aria);else node.removeAttribute('aria-label')}
  if(original.title!==null)node.title=labels.get(keyFor(node))||original.title;
  cmsReplaceIcon(node,caption,iconMap.get(keyFor(node)));
 }
 if(spec.fixed)return;
 // Respect actual group boundaries even when a role has fewer available routes.
 const rank=new Map((Array.isArray(rows)?rows.map(x=>x.key):orders[scope]).map((k,i)=>[k,i]));
 for(const group of spec.groups){
  const keys=new Set(group.items.map(x=>x[0])),part=nodes.filter(n=>keys.has(keyFor(n)));
  const ordered=part.slice().sort((a,b)=>(rank.get(keyFor(a))??999)-(rank.get(keyFor(b))??999));
  cmsMoveSlots(parent,part,ordered);
 }
}
function cmsPortalMenu(site){
 const side=document.querySelector('#f4-direct-sidebar:not([data-bank-drawer])');
 if(!side)return;
 const labels={beranda:'Beranda',keuangan:'Kas Warga',kalender:'Kalender',projek:'Projek',komentar:'Obrolan',dokumentasi:'Dokumentasi',inventaris:'Inventaris'};
 const rows=Array.isArray(site?.nav)?site.nav:Object.keys(labels).map(key=>({key,label:'',visible:true}));
 const nodes=[...side.querySelectorAll(':scope > [data-f4-panel]')].filter(n=>Object.hasOwn(labels,n.dataset.f4Panel));
 for(const node of nodes){
  const key=node.dataset.f4Panel,item=rows.find(x=>x.key===key),caption=node.querySelector('.f4-direct-menu-label'),label=item?.label||labels[key];
  if(caption&&caption.textContent!==label)caption.textContent=label;
  if(node.getAttribute('aria-label')!==label)node.setAttribute('aria-label',label);
  node.classList.toggle('f4-cms-menu-hidden',key!=='beranda'&&item?.visible===false);
  cmsReplaceIcon(node,caption,item?.icon);
 }
 const rank=new Map(rows.map((r,i)=>[r.key,i]));
 for(const group of [['beranda','keuangan','kalender','projek','komentar'],['dokumentasi','inventaris']]){
  const part=nodes.filter(n=>group.includes(n.dataset.f4Panel));
  cmsMoveSlots(side,part,part.slice().sort((a,b)=>(rank.get(a.dataset.f4Panel)??999)-(rank.get(b.dataset.f4Panel)??999)));
 }
}
const cmsExtraComponents={"cash-private":"#keuangan","cash-private-summary":"#f4-cash-summary-slides","cash-private-activity":"#f4-private-transactions","bank-public-banner":".v17-public-main > .v17-public-banner","bank-public-schedule":".v17-public-main > .bank-public-schedule","bank-public-metrics":"#v17PublicMetrics","bank-public-waste":"#v17WasteTypes","bank-public-guide":"#v17Program","bank-public-trend":".f4-public-insight[aria-labelledby='f4PubTrendTitle']","bank-public-types":".f4-public-insight[aria-labelledby='f4PubTypesTitle']","bank-member-card":"#f4BankMemberCard","bank-member-balance":"#f4BankAppMemberBalance","bank-admin-balance":"#f4BankAppAdminHero","bank-admin-chart":"#f4BankAdminDepositChart","bank-admin-schedule":"#f4BankAdminScheduleCard","bank-admin-operations":"#f4BankAdminOperations","bank-admin-shortcuts":"#f4BankAdminShortcuts","bank-saving-balance":"#f4BankSavingsHero","bank-saving-chart":"#f4BankSavingsChart","bank-saving-history":"#f4BankSavingsHistoryPanel","bank-deposit-form":"#pageSetoran","bank-sale-form":"#pagePenjualan","bank-report-overview":"#f4BankAdminReportOverview","bank-report-controls":"#v33ReportControls","bank-report-results":"#f4BankReportResults","book-balance":"#tab-home .bh-balance","book-actions":"#tab-home .bh-actions","book-payments":"#tab-home .bh-pay","book-recent":"#tab-home .bh-recent","book-attention":"#tab-home .bh-attention","book-monitor-panel":"#tab-monitor","book-input-panel":"#tab-input","book-cash-panel":"#tab-kas","book-report-panel":"#tab-laporan","book-history-panel":"#tab-riwayat","sa-overview-metrics":"#f4-account-page .sa-overview-grid","sa-overview-menu":"#f4-account-page .sa-work-menu","sa-accounts-panel":"#f4-account-page .sa-accounts-shell","sa-accounts-filters":"#f4-account-page .sa-account-filters"};
function cmsExtraComponentLayout(site){
 for(const [key,selector] of Object.entries(cmsExtraComponents))for(const node of document.querySelectorAll(selector))cmsComponentStyle(node,key,site?.components?.[key]);
}
function cmsHomeLayout(site){
 const main=document.getElementById('f4-portal-home-main');if(!main)return;
 const mapping={banner:document.getElementById('banner-slider-container')?.closest('section'),cash:document.getElementById('f4-public-cash'),agenda:document.getElementById('rencana'),arisan:document.getElementById('arisan'),projects:document.getElementById('projek'),stories:document.getElementById('cerita-warga'),chat:document.getElementById('komentar-warga')};
 const privateCash=document.getElementById('keuangan'),banner=mapping.banner;
 const phone=!cmsTabletMedia.matches;
 const overview=privateCash?.querySelector('.f4-cash-overview'),activity=privateCash?.querySelector('#f4-private-transactions');
 // On phones, keep the original single banner immediately after the visible
 // cash summary, before the activity list. On desktop restore Studio order.
 const inPrivateCash=phone&&privateCash&&!privateCash.hidden&&!privateCash.classList.contains('hidden')&&!privateCash.classList.contains('f4-finance-personal-active')&&overview&&activity?.parentElement===overview;
 if(banner&&main.contains(banner)){
  if(inPrivateCash&&(banner.parentElement!==overview||banner.nextElementSibling!==activity))overview.insertBefore(banner,activity);
  else if(!inPrivateCash&&banner.parentElement!==main)main.insertBefore(banner,main.firstElementChild);
 }
 for(const [key,node] of Object.entries(mapping))if(node?.parentElement===main||(key==='banner'&&node&&main.contains(node)))cmsComponentStyle(node,key,site?.components?.[key]);
 const defaults=cmsHomeRegistry.map(x=>x[0]),configured=Array.isArray(site?.homeOrder)?site.homeOrder:defaults;
 const order=phone?['cash','banner',...configured.filter(k=>k!=='cash'&&k!=='banner')]:configured;
 const wanted=order.flatMap(k=>k==='cash'?[mapping[k],privateCash]:[mapping[k]]).filter(n=>n?.parentElement===main);
 const nodes=[...main.children].filter(n=>wanted.includes(n));
 if(defaults.every(k=>k==='banner'?mapping[k]&&main.contains(mapping[k]):mapping[k]?.parentElement===main))cmsMoveSlots(main,nodes,wanted);
}
window.F4WebsitePresentation={report:()=>({...cmsActiveSite?.report})};
const cmsBrandDefaults=new WeakMap();
function cmsBrand(site){
 const options=site?.options||{};
 const safe=raw=>{try{if(!raw)return '';const url=new URL(raw,location.origin);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}};
 for(const [selector,property,value] of [
  ['#f4-direct-sidebar .f4-direct-brand img,#f4-sa-sidebar .f4-direct-brand img,#v16Brand img,#v18PublicSide .v17-public-logo img,#side-drawer .f4-book-brand-logo','src',safe(options.logo)],
  ['link[rel="icon"],link[rel="shortcut icon"]','href',safe(options.favicon)]
 ]){
  for(const node of document.querySelectorAll(selector)){
   if(!cmsBrandDefaults.has(node))cmsBrandDefaults.set(node,node.getAttribute(property));
   const next=value||cmsBrandDefaults.get(node);
   if(next&&node.getAttribute(property)!==next)node.setAttribute(property,next);
  }
 }
 document.documentElement.toggleAttribute('data-f4-studio-no-entrance',options.entrance===false);
}
function cmsApplyPresentation(site){
 cmsActiveSite=site||null;
 cmsBrand(site);
 cmsPortalMenu(site);
 cmsHomeLayout(site);
 cmsExtraComponentLayout(site);
 const apply=(query,scope,selector,key,caption)=>cmsMenuApply(document.querySelector(query),scope,selector,key,caption,site);
 apply('#v18PublicSide','bankPublic','button[data-public-menu]',n=>n.dataset.publicMenu,'.f4-bank-nav-label');
 const bankRole=(document.body.dataset.f4BankRole||'').toLowerCase();
 const admin=['admin','superadmin'].includes(bankRole);
 const memberKeys={dashboard:'home',pribadi:'saving','bank-payout':'withdrawal','bank-history':'statement','bank-member-info':'memberinfo','bank-member-docs':'memberdocs'};
 const adminKeys={dashboard:'home',setoran:'deposit',penjualan:'sale'};
 const bankKey=n=>n.dataset.group||(admin?adminKeys[n.dataset.bankAppRoute]:memberKeys[n.dataset.bankAppRoute])||n.dataset.bankAppRoute;
 if(admin||['warga','anggota'].includes(bankRole)){
  apply('#v16NavList',admin?'bankAdmin':'bankMember','button[data-group],button[data-bank-app-route]',bankKey,'.f4-bank-nav-label');
  apply('#f4-direct-sidebar[data-bank-drawer]',admin?'bankAdmin':'bankMember','button[data-bank-app-route]',bankKey,'.f4-direct-menu-label');
 }
 apply('#side-drawer .f4-book-menu-list','book','button[data-menu-group]',n=>n.dataset.menuGroup,':scope > span:not(.f4-svg-icon):not(.f4-studio-menu-icon)');
 apply('#f4-sa-sidebar','superadmin','button[data-sa-group]',n=>n.dataset.saGroup,'.f4-direct-menu-label');
 apply('#f4-direct-bar .f4-nav-links','navbar','a[data-f4-portal-target]',n=>n.dataset.f4PortalTarget,'.f4-navbar-label');
 const dock=document.getElementById('f4-direct-dock'),dockScope={public:'dockPublic',warga:'dockWarga',admin:'dockAdmin',superadmin:'dockSuperadmin'}[dock?.dataset.role];
 if(dockScope)cmsMenuApply(dock,dockScope,'button[data-dock-key]',n=>n.dataset.dockKey,'.f4-direct-dock-label',site);
}
for(const media of [cmsDesktopMedia,cmsTabletMedia])media.addEventListener('change',()=>{cmsHomeLayout(cmsActiveSite);cmsExtraComponentLayout(cmsActiveSite)});
function cmsSchedulePresentation(){
 if(cmsPresentationQueued)return;cmsPresentationQueued=true;
 queueMicrotask(()=>{cmsPresentationQueued=false;cmsApplyPresentation(cmsActiveSite)});
}
// Reposition synchronously when the permission-driven cash section changes.
document.addEventListener('f4:cash-access-change',()=>cmsHomeLayout(cmsActiveSite));
cmsHomeLayout(cmsActiveSite);
const cmsManagedParents=['#f4-portal-home-main','#f4-direct-sidebar','#v18PublicSide','#v16NavList','#side-drawer .f4-book-menu-list','#f4-sa-sidebar','#f4-direct-bar .f4-nav-links','#f4-direct-dock',...Object.values(cmsExtraComponents)].join(',');
if(window.MutationObserver){
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.target.matches?.(cmsManagedParents)||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(cmsManagedParents)||n.querySelector(cmsManagedParents)))))cmsSchedulePresentation();
 });
 observer.observe(document.body,{childList:true,subtree:true});
}

// One managed set of variables on the document root; no stylesheet injection.
const cmsDesignFields={primary:['--f4-studio-primary','color'],tint:['--f4-studio-tint','color'],line:['--f4-studio-line','color'],contentWidth:['--f4-studio-content-width',760,1440],gutter:['--f4-studio-gutter',8,40],controlRadius:['--f4-studio-control-radius',4,24],controlHeight:['--f4-studio-control-height',36,56],inputFont:['--f4-studio-input-font',13,18],panelRadius:['--f4-studio-panel-radius',4,28],sideIcon:['--f4-studio-side-icon',16,26],sideRow:['--f4-studio-side-row',36,56],gridGap:['--f4-studio-grid-gap',8,32]};
const cmsPreviewMode=window.parent!==window&&new URLSearchParams(location.search).get('f4studio')==='preview';
let cmsPreviewDesign=null,cmsPreviewMounted=false;
let cmsLiveSession=null;
const cmsLiveAllowed=()=>sessionCheckCompleted&&!!session?.account&&role==='superadmin';
function applyCmsDesign(design){
 const scope=['bank','book','superadmin'].includes(activePortalKey)?activePortalKey:'portal';
 const values={...(design?.global||{}),...(design?.[scope]||{})};
 const style=document.documentElement.style;
 for(const [key,[property,min,max]] of Object.entries(cmsDesignFields)){
  let val=values[key];
  // Migrate known obsolete built-in UI colours on read; preserve other custom Studio choices.
  if(min==='color'&&typeof val==='string'&&scope==='bank'){
   const retired={primary:['#087c6c'],tint:['#e3f6f1'],line:['#b9e7dc']};
   if(retired[key]?.includes(val.toLowerCase()))val={primary:'#07875E',tint:'#EFFAF5',line:'#CDEADF'}[key];
  }
  if(min==='color'&&typeof val==='string'&&scope!=='bank'){
   const old=val.toLowerCase();
   const retired={primary:['#5145cd','#4f46e5','#7035c9','#6650cc'],tint:['#edebfa','#eee7ff','#f1edff','#eef2ff'],line:['#dcd8f5','#e5dafa','#e4dff4','#e0e7ff']};
   if(retired[key]?.includes(old))val={primary:'#2451B8',tint:'#F2F6FF',line:'#DFE9FC'}[key];
  }
  const valid=min==='color'?typeof val==='string'&&/^#[0-9a-f]{6}$/i.test(val):Number.isInteger(val)&&val>=min&&val<=max;
  if(valid)style.setProperty(property,min==='color'?val:val+'px');
  else style.removeProperty(property);
 }
}
async function refreshCmsDesign(){
 if(cmsLiveSession){if(cmsLiveAllowed()){applyCmsDesign(cmsLiveSession.site.design);cmsApplyPresentation(cmsLiveSession.site);return}await cmsLiveSession.close?.(false);return}
 if(cmsPreviewDesign!==null){applyCmsDesign(cmsPreviewDesign);cmsApplyPresentation(cmsPreviewSite);return}
 if(cmsMenuSnapshot){applyCmsDesign(cmsMenuSnapshot.site?.design);cmsApplyPresentation(cmsMenuSnapshot.site)}
 else if(cmsActiveSite){applyCmsDesign(cmsActiveSite.design);cmsApplyPresentation(cmsActiveSite)}
 else applyCmsDesign(undefined);
 const data=await readCmsMenu();
 if(data&&cmsPreviewDesign===null&&!cmsLiveSession){applyCmsDesign(data.site?.design);cmsApplyPresentation(data.site)}
}
window.F4LiveStudio={
 isActive:()=>!!cmsLiveSession,
 checkAccess(){if(cmsLiveSession&&!cmsLiveAllowed())void cmsLiveSession.close?.(false)},
 async open({site,revision,dirty=false,mode='theme'}){
  if(cmsPreviewMode||!cmsLiveAllowed())throw Error('Editor hanya tersedia untuk Superadmin terverifikasi.');
  if(cmsLiveSession)return;
  if(!mountedContent||navigationPending||!window.F4PortalRuntime?.ready())throw Error('Halaman belum siap untuk diedit. Coba lagi setelah pemuatan selesai.');
  const snapshot=await readCmsMenu();
  if(!snapshot)throw Error('Konfigurasi publik gagal dimuat. Coba lagi.');
  // An unpublished site is a valid state: use native defaults, not the draft.
  const published=snapshot.site??null;
  if(!cmsLiveAllowed())throw Error('Sesi tidak lagi memiliki akses.');
  const module=await import('/portal-live/website-live-editor.js?v=20261209-color-system-v2');
  if(!cmsLiveAllowed()||cmsLiveSession)throw Error('Sesi editor tidak tersedia.');
  const state={site:structuredClone(site),published,close:null};
  const bridge={
   allowed:cmsLiveAllowed,
   current:()=>activePortalKey,
   menus:()=>structuredClone(cmsMenuRegistry),
   menuIcon:cmsCreateMenuIcon,
   apply(next){if(!cmsLiveAllowed()||cmsLiveSession!==state)return false;state.site=next;applyCmsDesign(next.design);cmsApplyPresentation(next);return true},
   async navigate(path){
    if(!cmsLiveAllowed()||cmsLiveSession!==state||navigationPending)return false;
    const url=new URL(path,location.origin),key=portalKey(url.pathname);
    if(url.origin!==location.origin||!['portal','bank','book','superadmin'].includes(key)||!mountedContent||!contentAdapters.has(key))return false;
    const ok=await navigatePortal(url.href);
    if(ok&&cmsLiveSession===state){await window.F4PortalRuntime?.waitForView?.();bridge.apply(state.site);}
    return ok;
   },
   async history(){
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    return api('/api/v2/admin/website?id=site');
   },
   async persist(action,value,rev,extra={}){
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    const result=await api('/api/v2/admin/website',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:'site',revision:rev,action,value,...(action==='restore'?{restoreRevision:extra.restoreRevision}:action==='import'?{archiveDigest:extra.archiveDigest}:{})})});
    if(action==='publish'){state.published=result.entry.published;document.dispatchEvent(new CustomEvent('f4:website-published'))}
    return result.entry;
   },
   async verify(){
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    const expected=state.published;
    if(!expected)throw Error('Belum ada desain yang diterbitkan.');
    const response=await fetch(API+'/api/v2/public/website',{credentials:'omit',cache:'no-store'});
    if(!response.ok)throw Error('API publik belum dapat diperiksa.');
    const actual=await response.json();
    const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
    const content=JSON.stringify(canonical(expected));
    if(actual.ok!==true||JSON.stringify(canonical(actual.site))!==content)throw Error('Konfigurasi publik belum sama dengan versi yang disimpan.');
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content));
    return [...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
   },
   async requestArchive(hash){
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    if(!/^[a-f0-9]{64}$/.test(hash)||await bridge.verify()!==hash)throw Error('Desain publik berubah. Verifikasi ulang.');
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    const result=await api('/api/v2/admin/website/archive',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sha256:hash})});
    if(result.status!=='requested'||result.sha256!==hash)throw Error('Permintaan arsip belum dapat dikonfirmasi.');
    return result;
   },
   async verifyArchive(hash){
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    if(!/^[a-f0-9]{64}$/.test(hash))throw Error('SHA-256 tidak valid.');
    if(await bridge.verify()!==hash)throw Error('Desain publik berubah. Periksa kembali desain publik.');
    const response=await fetch('https://raw.githubusercontent.com/Flamboyan4/flamboyan4.github.io/refs/heads/website-design/'+hash+'/website-design/published.json',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    if(response.status===404)return {status:'unavailable'};
    if(!response.ok)throw Error('GitHub tidak dapat diperiksa (HTTP '+response.status+').');
    const raw=await response.text();
    if(new TextEncoder().encode(raw).length>262144)throw Error('Ukuran arsip melampaui batas.');
    const value=JSON.parse(raw),canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(value))));
    const actual=[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
    if(actual!==hash)throw Error('Isi arsip tidak cocok dengan SHA-256 desain publik.');
    if(!cmsLiveAllowed()||cmsLiveSession!==state)throw Error('Sesi editor berakhir.');
    if(await bridge.verify()!==hash)throw Error('Desain publik berubah saat diperiksa.');
    return {status:'verified'};
   },
   async finish(back){
    if(cmsLiveSession!==state)return;
    cmsLiveSession=null;cmsActiveSite=state.published;
    applyCmsDesign(state.published?.design);cmsApplyPresentation(state.published);invalidateCmsMenu();void refreshCmsDesign();
    if(back&&cmsLiveAllowed()&&!navigationPending)await navigatePortal('/superadmin/?halaman=website');
   }
  };
  cmsLiveSession=state;
  try{const live=module.mountLiveEditor({site:state.site,revision,bridge,initialDirty:dirty,initialMode:mode});state.close=live.close;await live.start()}catch(e){if(state.close)await state.close(false);else await bridge.finish(false);throw e}
 }
};
if(cmsPreviewMode){
 window.F4StudioPreview={ready:()=>cmsPreviewMounted&&!!mountedContent&&sessionCheckCompleted&&!navigationPending,async navigate(path){
  const url=new URL(path,location.origin),key=portalKey(url.pathname);
  if(url.origin!==location.origin||!['portal','bank','book','superadmin'].includes(key)||!cmsPreviewMounted||!mountedContent||!contentAdapters.has(key)||!sessionCheckCompleted||navigationPending)return false;
  url.searchParams.set('f4studio','preview');
  return navigatePortal(url.href,{replace:true});
 }};
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='f4:studio-design')return;
  if(!event.data.design||typeof event.data.design!=='object')return;
  cmsPreviewDesign=event.data.design;cmsPreviewSite=event.data.site||{design:cmsPreviewDesign};applyCmsDesign(cmsPreviewDesign);cmsApplyPresentation(cmsPreviewSite);
 });
 document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
 window.parent.postMessage({type:'f4:studio-ready'},location.origin);
}
document.addEventListener('f4:portal-changed',()=>void refreshCmsDesign());
window.addEventListener('f4-shared-bank-route',cmsSchedulePresentation);
window.addEventListener('f4-shared-book-route',cmsSchedulePresentation);
document.addEventListener('f4:website-published',()=>void refreshCmsDesign());
window.addEventListener('focus',()=>void refreshCmsDesign());
void refreshCmsDesign();

function refreshPortalSide(){
 syncResidentSide();
 const query=new URLSearchParams(location.search);
 highlight(residentKeys.includes(activePortalKey)?activePortalKey:activePortalKey==='dokumentasi'?(query.get('halaman')==='inventaris'?'inventaris':'dokumentasi'):portal==='portal'?'beranda':'');
 document.querySelectorAll('#f4-direct-sidebar [data-f4-cms-menu]').forEach(node=>node.setAttribute('aria-current',activePortalKey==='cms'&&query.get('slug')===node.dataset.f4CmsMenu?'page':'false'));
}
function makePortalSide(){
 if(portal!=='portal'&&portal!=='simple')return;
 if(document.getElementById('f4-direct-sidebar')){refreshPortalSide();return;}
 const side=el('aside');side.id='f4-direct-sidebar';side.dataset.f4Persistent='shell';
 const brand=el('div','f4-direct-brand');
 const logo=el('img');logo.src='https://flamboyan4.web.id/assets/logo-flamboyan.svg?v=official-20261027-v2';logo.alt='Logo Flamboyan 4';
 const brandName=el('div');const h=el('h2');h.textContent='Portal Utama';
 const sub=el('small');sub.textContent='Flamboyan 4';brandName.append(h,sub);brand.append(logo,brandName);side.append(brand);
 const groupHead=el('div','f4-direct-group-label');groupHead.textContent='MENU';side.append(groupHead);
 // Dokumentasi and Inventaris are two tabs of the same page.
 // Payments remain in the shortcut; Rapat belongs to the shared navbar.
 const items=[
  ['beranda','Beranda','home'],['keuangan','Kas Warga','cash'],['kalender','Kalender','calendar'],
  ['projek','Projek','project'],['komentar','Obrolan','message'],
  ['dokumentasi','Dokumentasi','image'],['inventaris','Inventaris','inventory'],
  ['finance','Keuangan Saya','pay'],['agenda','Agenda','clock'],['profile','Profil Saya','user']
 ];
 for(const [key,label,iconName] of items){
  if(key==='dokumentasi'){const group=el('div','f4-direct-group-label f4-direct-other-pages');group.textContent='LAINNYA';side.append(group);}
  if(key==='finance'){const group=el('div','f4-direct-group-label f4-direct-other-pages');group.textContent='AKUN WARGA';group.dataset.f4ResidentSide='';group.hidden=true;side.append(group);}
  const b=el('button');b.type='button';b.dataset.f4Panel=key;
  if(residentKeys.includes(key)){b.dataset.f4ResidentSide='';b.hidden=true;}
  b.innerHTML=svg(iconName);
  b.setAttribute('aria-label',label);
  const labelEl=el('span','f4-direct-menu-label');labelEl.textContent=label;b.append(labelEl);
  b.addEventListener('click',()=>{
   closeSide();
   if(residentKeys.includes(key)){if(canAccessPortal(key))void navigatePortal(paths[key]);return;}
   if(key==='dokumentasi'||key==='inventaris'){
    const inv=key==='inventaris';
    if(activePortalKey==='dokumentasi'){
     const tab=document.getElementById(inv?'media-tab-inventory':'media-tab-albums');
     if(tab){tab.click();highlight(key);shellScroll.scrollTo({top:0,behavior:'instant'});return}
    }
    void navigatePortal(paths.dokumentasi+(inv?'?halaman=inventaris':''));return;
   }
   if(portal==='simple'){void navigatePortal('/?halaman='+encodeURIComponent(key==='keuangan'?'kas-warga':key));return}
   try{window.f4PortalSelectPanel?.(key==='keuangan'?'kas-warga':key)}catch(err){console.warn('Panel:',err)}
   highlight(key);
  });
  side.append(b);
 }
 document.body.append(side);void configureCmsSide(side);
 const backdrop=el('button');backdrop.id='f4-direct-sideback';backdrop.dataset.f4Persistent='shell';backdrop.type='button';backdrop.hidden=true;
 backdrop.setAttribute('aria-label','Tutup menu');backdrop.onclick=closeSide;document.body.append(backdrop);
 refreshPortalSide();
}
function syncResidentSide(){
 const allowed=sessionCheckCompleted&&!!session?.account&&role==='warga';
 document.querySelectorAll('#f4-direct-sidebar [data-f4-resident-side]').forEach(node=>{node.hidden=!allowed});
}
function highlight(key){document.querySelectorAll('#f4-direct-sidebar [data-f4-panel]').forEach(x=>x.setAttribute('aria-current',x.dataset.f4Panel===key?'page':'false'))}
 document.addEventListener('f4:documentation-tab',event=>{if(activePortalKey==='dokumentasi')highlight(event.detail==='inventaris'?'inventaris':'dokumentasi')});
function closeSide(){closeAccountMenu();document.querySelector('#f4-direct-sidebar')?.classList.remove('f4-open');const b=document.getElementById('f4-direct-sideback');if(b)b.hidden=true;hamburger.setAttribute('aria-expanded','false')}
hamburger.addEventListener('click',()=>{
 closeAccountMenu();
 if(portal==='portal'||portal==='simple'){
  const side=document.getElementById('f4-direct-sidebar');if(!side){location.assign(shellUrl('/'));return}
  const opened=side.classList.toggle('f4-open');document.getElementById('f4-direct-sideback').hidden=!opened;hamburger.setAttribute('aria-expanded',String(opened));
 }else if(portal==='bank'){
  if(window.f4BankHandleNavbarMenu?.())return;
  // Verified private accounts must never open the legacy public menu during mounting.
  if(role==='admin'||role==='superadmin'||role==='warga')return;
  window.f4ToggleBankMenu?.();
 }
 else if(portal==='book'){const opened=document.getElementById('side-drawer')?.classList.contains('open');if(opened)window.tutupMenu?.();else window.bukaMenu?.();hamburger.setAttribute('aria-expanded',String(!opened));}
 else if(portal==='superadmin')window.f4ToggleSuperadminMenu?.();
});
makePortalSide();
/* One desktop sidebar controller: explicit toggle, saved mode, keyboard tooltip,
   and role-aware account footer. Dynamic legacy navigation may rebuild its DOM. */
(()=>{
 const html=document.documentElement,media=matchMedia('(min-width:1024px)'),key='f4-premium-sidebar-mode';
 const sideSelector='#f4-direct-sidebar,#f4-sa-sidebar,#v18PublicSide,#sideNav.side,#side-drawer';
 const brandSelector='.f4-direct-brand,.f4-sa-brand,#v16Brand,.v17-public-logo,.f4-book-brand';
 let mode='compact',queued=false,tooltip=null,anchor=null;
 try{if(localStorage.getItem(key)==='expanded')mode='expanded'}catch{}
 const expanded=()=>mode==='expanded';
 const toggleIcon=()=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m'+(expanded()?'7-11-3 3 3 3':'4-11 3 3-3 3')+'"/></svg>';
 function hideTip(){if(tooltip)tooltip.hidden=true;anchor=null}
 function renderToggle(button){
  const label=expanded()?'Ringkas menu':'Buka menu';
  button.setAttribute('aria-label',label);button.setAttribute('aria-expanded',String(expanded()));
  button.innerHTML=toggleIcon()+'<span>'+label+'</span>';
 }
 function setMode(next){
  mode=next;html.dataset.f4SidebarMode=mode;hideTip();
  try{localStorage.setItem(key,mode)}catch{}
  document.querySelectorAll('.f4-premium-sidebar-toggle').forEach(renderToggle);
 }
 function labelOf(node){
  return (node.getAttribute('aria-label')||node.querySelector('.f4-direct-menu-label,.f4-bank-nav-label,.f4-premium-profile-copy strong')?.textContent||node.textContent||node.title||'').trim().replace(/\s+/g,' ');
 }
 function syncProfile(host,mobile){
  let footer=host.querySelector(':scope > .f4-mobile-account-footer');
  if(mobile&&!footer){
   footer=document.createElement('div');footer.className='f4-mobile-account-footer';footer.hidden=true;host.append(footer);
  }
  if(!mobile&&footer){if(footer.contains(menu))closeAccountMenu();footer.remove();}
  const owner=mobile?footer:host;
  let profile=owner.querySelector(':scope > .f4-premium-sidebar-profile');
  if(!profile){
   profile=document.createElement('button');profile.type='button';profile.className='f4-premium-sidebar-profile';profile.hidden=true;
   profile.innerHTML='<span class="f4-premium-profile-icon">'+svg('user')+'</span><span class="f4-premium-profile-copy"><strong></strong><small></small></span>';
   profile.addEventListener('click',()=>{if(!session?.account)return;if(mobileFrame.matches)openSidebarAccount(profile);else if(!avatar.hidden)avatar.click()});owner.append(profile);
  }
  if(mobile){profile.setAttribute('aria-controls',menu.id);if(!profile.hasAttribute('aria-expanded'))profile.setAttribute('aria-expanded','false');}
  profile.classList.remove('hidden');profile.hidden=!session?.account;
  if(mobile)footer.hidden=profile.hidden;
  const name=session?.account?displayAccountName():'';
  const roleName=({warga:'Anggota',admin:'Admin',superadmin:'Superadmin',donatur:'Donatur'})[role]||'';
  const title=profile.querySelector('strong'),subtitle=profile.querySelector('small');
  if(title.textContent!==name)title.textContent=name;
  if(subtitle.textContent!==roleName)subtitle.textContent=roleName;
  profile.setAttribute('aria-label','Menu akun'+(name?': '+name:''));
 }
 function sync(){
  queued=false;html.dataset.f4SidebarMode=mode;
  const drawer=document.getElementById('side-drawer');
  if(drawer){
   const hidden=String(!media.matches&&!drawer.classList.contains('open'));
   if(drawer.getAttribute('aria-hidden')!==hidden)drawer.setAttribute('aria-hidden',hidden);
  }
  if(accountMenuAnchor&&mobileFrame.matches&&!accountMenuAnchor.isConnected)closeAccountMenu();
  if(!media.matches){
   hideTip();document.querySelectorAll('.f4-premium-sidebar-toggle').forEach(n=>n.remove());
   document.querySelectorAll('.f4-premium-sidebar-profile').forEach(n=>{if(!n.closest('.f4-mobile-account-footer'))n.remove()});
   for(const side of document.querySelectorAll('#f4-direct-sidebar,#f4-sa-sidebar,#side-drawer')){
    const host=side.id==='side-drawer'?side.querySelector('.drawer-panel'):side;
    if(host)syncProfile(host,true);
   }
   return;
  }
  for(const side of document.querySelectorAll(sideSelector)){
   const host=side.id==='side-drawer'?side.querySelector('.drawer-panel'):side;
   if(!host)continue;
   const brand=host.querySelector(brandSelector);
   if(!brand)continue;
   const menu=side.id==='side-drawer'?host.querySelector('.f4-book-menu-wrap'):side.id==='sideNav'?host.querySelector('#v16Navigation'):null;
   if(side.id==='sideNav'&&!menu)continue;
   let toggle=host.querySelector('.f4-premium-sidebar-toggle');
   if(!toggle){
    toggle=document.createElement('button');toggle.type='button';toggle.className='f4-premium-sidebar-toggle';
    toggle.setAttribute('aria-controls',side.id);
    renderToggle(toggle);
    toggle.addEventListener('click',()=>setMode(expanded()?'compact':'expanded'));
    if(menu)menu.prepend(toggle);else brand.after(toggle);
   }
   if(menu&&toggle.parentElement!==menu){menu.prepend(toggle);toggle.classList.remove('hidden')}
   host.querySelectorAll('button.drawer-item,button[data-sa-group],button[data-group],button[data-public-menu],button[data-f4-panel],.sa-donor-link').forEach(node=>{if(!node.hasAttribute('aria-label')){const name=labelOf(node);if(name)node.setAttribute('aria-label',name)}});
   if(!side.matches('#v18PublicSide'))syncProfile(host,false);
  }
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(sync)}}
 function showTip(event){
  if(!media.matches||!(event.target instanceof Element))return;
  const node=event.target.closest('button,a[href]');if(!node||!node.closest(sideSelector)||node.hidden||node.disabled)return;
  if(expanded()&&!node.classList.contains('f4-premium-sidebar-toggle'))return;
  if(anchor===node)return;
  const label=labelOf(node);if(!label)return;
  if(!tooltip||!tooltip.isConnected){tooltip=document.createElement('div');tooltip.id='f4-premium-sidebar-tooltip';tooltip.dataset.f4Persistent='shell';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;document.body.append(tooltip)}
  anchor=node;tooltip.textContent=label;tooltip.hidden=false;
  const rect=node.getBoundingClientRect(),tip=tooltip.getBoundingClientRect();
  tooltip.style.left=Math.min(innerWidth-tip.width-8,rect.right+10)+'px';
  tooltip.style.top=Math.max(8,Math.min(innerHeight-tip.height-8,rect.top+(rect.height-tip.height)/2))+'px';
 }
 function leaveTip(event){if(anchor&&(!event.relatedTarget||!anchor.contains(event.relatedTarget)))hideTip()}
 document.addEventListener('pointerover',showTip,{passive:true});
 document.addEventListener('pointerout',leaveTip,{passive:true});
 document.addEventListener('focusin',showTip);
 document.addEventListener('focusout',leaveTip);
 document.addEventListener('scroll',hideTip,{capture:true,passive:true});
 window.addEventListener('resize',hideTip,{passive:true});
 media.addEventListener('change',schedule);
 document.addEventListener('f4:portal-changed',()=>{html.dataset.f4SidebarMode=mode;hideTip();schedule()});
 document.addEventListener('f4:sidebar-identity',schedule);
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.target instanceof Element&&(r.target.closest(sideSelector)||[...r.addedNodes].some(n=>n instanceof Element&&(n.matches(sideSelector)||n.querySelector(sideSelector))))))schedule();
 });
 observer.observe(document.body,{childList:true,subtree:true});
 sync();
})();
// Home section order is owned by index.html, including Kalender before Projek.
// Utility bar is transparent at the top and becomes solid when scrolling.
// Bank memakai header solid, tanpa render ulang untuk setiap scroll.
const syncBarScroll=()=>bar.classList.toggle('f4-scrolled',portal!=='bank'&&shellScroll.y>12);
window.addEventListener('scroll',syncBarScroll,{passive:true});
document.addEventListener('f4:portal-changed',syncBarScroll);
syncBarScroll();
// Existing original page integration uses direct window messages instead of parent iframe.
if(portal==='portal'){
 window.f4GoBank=()=>navigatePortal(paths.bank);
 const original=window.openModalDokumentasi;
 if(typeof original==='function')window.openModalDokumentasi=()=>navigatePortal(paths.dokumentasi);
}
if(portal==='bank'){
 const old=window.v11ShowLogin;
 window.v11ShowLogin=()=>openLogin();
}
const legacy=new URLSearchParams(location.search).get('halaman');
if(initialKey==='bank'&&legacy==='profile'){location.replace(shellUrl(paths.profile+'?halaman=edit'));return;}
if(initialKey==='dokumentasi'&&legacy==='profil'){location.replace(shellUrl(paths.profile));return;}
if(portal==='portal'&&legacy){
 const key=String(legacy).split('/')[0];
 if(key==='bank-sampah'||key==='pembukuan'||key==='superadmin'||key==='rapat'||key==='dokumentasi'||key==='inventaris'){
  const destination=key==='bank-sampah'?paths.bank:key==='pembukuan'?paths.book:key==='superadmin'?paths.superadmin:key==='inventaris'?'/dokumentasi/?halaman=inventaris':paths[key];
  const docId=key==='rapat'?new URLSearchParams(location.search).get('doc'):null;
  location.replace(shellUrl(docId?destination+'?doc='+encodeURIComponent(docId):destination));
  return;
 }
}
try{sessionStorage.removeItem('f4-native-account-refresh')}catch{}
window.F4PortalNavigation.initialSession=refreshSession().then(()=>{
 if(cmsPreviewMode)window.parent.postMessage({type:'f4:studio-ready'},location.origin);
 if(location.hash==='#akun'){
  history.replaceState(history.state,'',location.pathname+location.search);
  if(role!=='public')openAccountProfile();
 }
});
/* Pair search and reload in native search toolbars on every portal.
   Preserve original input and button listeners; only move their DOM nodes. */
(()=>{
 const css=document.createElement('style');css.id='f4-search-reload-layout';
 css.textContent=[
  '.f4-inline-search-refresh{display:flex;align-items:center;gap:8px;flex:1 1 230px;min-width:0;max-width:100%;width:auto}',
  '.f4-inline-search-refresh>input{flex:1 1 auto;width:100%;min-width:0;max-width:none;margin:0}',
  '.f4-inline-search-refresh>.f4-search-refresh-button{display:inline-flex;align-items:center;justify-content:center;flex:0 0 42px;width:42px;min-width:42px;max-width:42px;height:42px;min-height:42px;max-height:42px;padding:0;margin:0;border-radius:11px;line-height:1}',
  '.f4-inline-search-refresh>.f4-search-refresh-button .f4-action-symbol{display:grid;place-items:center;width:100%;height:100%;margin:0;padding:0}',
  '.f4-inline-search-refresh>.f4-search-refresh-button svg{display:block;width:20px;height:20px;margin:auto}',
  '.f4-inline-search-refresh>.f4-search-refresh-button .f4-action-label{display:none}',
  '@media(max-width:760px){#f4-account-page .f4-admin-controls:has(.f4-inline-search-refresh),#f4-account-page .sa-controls:has(.f4-inline-search-refresh){display:flex;flex-wrap:wrap;align-items:center;gap:6px}#f4-account-page .f4-inline-search-refresh{flex:1 1 96px;width:auto}#f4-account-page .sa-account-filters .f4-inline-search-refresh{flex:1 1 100%}#f4-account-page .sa-account-filters select{min-width:0;max-width:100%}}'
 ].join('\n');
 css.textContent+=[
  'button.f4-global-refresh{display:inline-grid;place-items:center;flex:0 0 42px;width:42px;min-width:42px;max-width:42px;height:42px;min-height:42px;max-height:42px;padding:0;margin:0;border-radius:10px;line-height:1;vertical-align:middle}',
  'button.f4-global-refresh>svg{display:block;width:20px;height:20px;max-width:20px;max-height:20px;margin:0;padding:0;fill:none;stroke:currentColor}',
  'button.f4-global-refresh>.f4-refresh-label{display:none}',
  '@media(max-width:760px){button.f4-global-refresh{flex-basis:40px;width:40px;min-width:40px;max-width:40px;height:40px;min-height:40px;max-height:40px}}'
 ].join('\n');
 document.head.append(css);
 const containers='.f4-admin-controls,.sa-controls,.sa-resident-controls,.sa-account-filters,.search-toolbar,.search-bar,.filter-bar,.f4-search-controls,.toolbar';
 function enhance(){
  document.querySelectorAll(containers).forEach(bar=>{
   if(bar.closest('.f4-inline-search-refresh'))return;
   const children=[...bar.children],search=children.find(node=>
    node.matches?.('input:not([type="hidden"])')&&
    /cari|search|filter/i.test([node.placeholder,node.getAttribute('aria-label'),node.type].join(' ')));
   if(!search)return;
   const reload=children.find(node=>node.matches?.('button')&&
    /muat\s*ulang|perbarui|refresh/i.test([node.textContent,node.title,node.getAttribute('aria-label'),node.dataset.f4ActionOriginal].join(' ')));
   if(!reload)return;
   const pair=document.createElement('div');pair.className='f4-inline-search-refresh';
   bar.insertBefore(pair,search);
   pair.append(search,reload);
   reload.classList.add('f4-search-refresh-button');
   reload.setAttribute('aria-label',reload.getAttribute('aria-label')||reload.title||'Muat ulang');
   reload.title=reload.title||'Muat ulang';
   if(!reload.querySelector('svg')){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');
    svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
    svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<path d="M20 11a8 8 0 1 0-2.1 5.5"/><path d="M20 4v7h-7"/>';
    const symbol=document.createElement('span');symbol.className='f4-action-symbol';symbol.append(svg);
    const label=document.createElement('span');label.className='f4-action-label';label.textContent=reload.textContent.trim()||'Muat ulang';
    reload.replaceChildren(symbol,label);reload.classList.add('f4-icon-action');
   }
  });
  // Icon-only Muat ulang/Perbarui in all three portals, without altering callbacks.
  document.querySelectorAll('button').forEach(button=>{
   if(button.dataset.f4RefreshIconified==='1')return;
   const label=String(button.dataset.f4ActionOriginal||button.textContent||'').trim();
   if(!/^(muat\s*ulang|perbarui|refresh)$/i.test(label))return;
   button.dataset.f4RefreshIconified='1';
   button.setAttribute('aria-label',label);button.title=label;
   button.classList.remove('f4-icon-action');button.classList.add('f4-global-refresh');
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
   svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');
   svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
   svg.setAttribute('aria-hidden','true');
   svg.innerHTML='<path d="M20 11a8 8 0 1 0-2.1 5.5"/><path d="M20 4v7h-7"/>';
   const caption=document.createElement('span');caption.className='f4-refresh-label';caption.textContent=label;
   button.replaceChildren(svg,caption);
  });
 }
 let scheduled=false;
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;enhance()})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
 new MutationObserver(mutations=>{
  if(mutations.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&
   (n.matches?.(containers)||n.querySelector?.(containers)||n.matches?.('button')||n.querySelector?.('button')))))schedule();
 }).observe(document.body,{childList:true,subtree:true});
})();


/* Shared placeholder-only field labels. Preserve native values, constraints,
   accessible names and form listeners; never replace a form control. */
(()=>{
 const controls='input:not([type]),input[type=text],input[type=number],input[type=email],input[type=tel],input[type=url],input[type=password],input[type=search],input[type=date],input[type=month],textarea,select';
 const scope='form,.f4-field-stack,.f4g-field,.f4-pm-field,.sa-weighing-field,.sa-account-modal,.f4-ui-dialog-panel,.edit-modal-card,.kas-batch-card,.tc-field,#f4-account-page';
 const excluded='.f4-control-overlay,.f4-resident-feedback-trap,[aria-hidden=true],[data-f4-keep-label],.f4-admin-controls,.sa-controls,.sa-resident-controls,.sa-account-filters,.filter-bar,.search-toolbar,.toolbar,#tab-laporan';
 let seq=0,queued=false;
 function candidate(label){
  if(label.closest(excluded)||!label.closest(scope))return null;
  const nested=[...label.querySelectorAll(controls)];
  if(nested.length>1)return null;
  if(nested.length===1)return nested[0];
  if(label.control)return label.control.matches(controls)?label.control:null;
  const next=label.nextElementSibling;
  if(!next)return null;
  if(next.matches(controls))return next;
  const list=[...next.querySelectorAll(controls)];
  return list.length===1?list[0]:null;
 }
 function caption(label,field){
  const copy=label.cloneNode(true);
  copy.querySelectorAll('input,textarea,select,button,svg,i,.f4-control-trigger,[aria-hidden=true]').forEach(n=>n.remove());
  return copy.textContent.replace(/\s+/g,' ').trim();
 }
 function enhance(label){
  const field=candidate(label);
  if(!field||field.parentElement?.closest(excluded)||field.matches('[aria-hidden=true]:not([data-f4-modern-picker]),[data-f4-keep-label]')||field.multiple||field.readOnly||field.type==='search')return;
  const name=caption(label,field);
  if(!name||name.length>100||/\b(?:bulan|tahun|tanggal|periode)\s+(?:awal|akhir|dari|sampai|mulai|hingga)\b/i.test(name)&&field.id!=='inp-bulan')return;
  // Custom/native date controls must have a visible placeholder-capable trigger.
  const picker=field.matches('select,input[type=date],input[type=month]');
  if(picker&&field.dataset.f4ModernPicker!=='1')return;
  if(!picker&&!('placeholder' in field))return;
  if(label.dataset.f4CompactLabel==='1'&&field.dataset.f4FieldLabel===name)return;
  if(!field.id){let id;do{id='f4-field-label-'+(++seq)}while(document.getElementById(id));field.id=id;}
  if(!label.contains(field)&&!label.htmlFor)label.htmlFor=field.id;
  if(!field.hasAttribute('aria-label')&&!field.hasAttribute('aria-labelledby'))field.setAttribute('aria-label',name);
  if(!picker){
   if(field.placeholder&&field.placeholder!==name&&!field.title)field.title=field.placeholder;
   field.placeholder=name;
  }
  field.dataset.f4FieldLabel=name;
  if(label.contains(field)){
   // Keep the enclosing label in the layout; clip only its caption.
   for(const node of [...label.childNodes]){
    if(node.nodeType===3&&node.textContent.trim()){
     const span=document.createElement('span');span.textContent=node.textContent;span.dataset.f4CompactCaption='1';node.replaceWith(span);
    }else if(node.nodeType===1&&!node.contains(field)&&!node.matches('input,textarea,select,button,.f4-control-trigger,.custom-select-wrap,.mdc-wrap,svg,i')){
     node.dataset.f4CompactCaption='1';
    }
   }
  }else label.dataset.f4CompactCaption='1';
  label.dataset.f4CompactLabel='1';
 }
 function scan(){
  queued=false;document.querySelectorAll('label').forEach(enhance);
  document.querySelectorAll(controls+',.f4-control-trigger,.custom-select-btn,.mdc-btn,.tc-date-trigger,.f4-warga-picker-open').forEach(node=>{
   if(node.closest(scope)&&!node.closest(excluded)&&!node.matches('.f4-modern-native-hidden,[type=hidden],[type=file]')&&!node.hasAttribute('data-f4-form-control'))node.setAttribute('data-f4-form-control','');
  });
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(scan)}}
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.type==='attributes'||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('label,input,select,textarea,.f4-control-trigger')||n.querySelector?.('label,input,select,textarea,.f4-control-trigger')))))schedule();
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-f4-modern-picker']});
 document.addEventListener('f4:portal-changed',schedule);
 schedule();
})();

})();
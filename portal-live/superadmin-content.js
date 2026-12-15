/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/superadmin-content.js",function(__f4){



(()=>{
'use strict';
const API='https://api.flamboyan4.web.id',root=__f4.globals.document.getElementById('f4-account-page'),side=root.querySelector('aside'),main=root.querySelector('main'),guard=__f4.globals.document.getElementById('guard');
const saBackdrop=__f4.globals.document.createElement('div');
saBackdrop.className='f4-sa-mobile-backdrop';saBackdrop.hidden=true;saBackdrop.setAttribute('aria-hidden','true');root.append(saBackdrop);
const saEmbedded=__f4.window.parent!==window;
const standaloneButton=__f4.globals.document.createElement('button');
standaloneButton.type='button';standaloneButton.className='f4-sa-standalone-menu';
standaloneButton.setAttribute('aria-label','Buka menu Superadmin');
standaloneButton.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
if(!saEmbedded){__f4.globals.document.body.append(standaloneButton);standaloneButton.onclick=()=>__f4.window.f4ToggleSuperadminMenu();}
const saMobile=()=>!(0,__f4.globals.matchMedia)('(min-width:1024px)').matches;
// Keep the drawer in one DOM host while opening/closing on phones. Only
// reparent at a breakpoint change, never during its transform transition.
function saSyncDrawerHost(){
 const host=saMobile()?__f4.globals.document.body:root;
 if(side.parentElement!==host){if(host===root)root.prepend(side);else host.append(side);}
 if(saBackdrop.parentElement!==host)host.append(saBackdrop);
}
saSyncDrawerHost();
function saMenuOpened(){return root.classList.contains('f4-sa-drawer-open')}
function saNotifyMenu(open){
 if(saEmbedded)__f4.window.parent.postMessage({type:'f4:sidebar-state',portal:'superadmin',open},__f4.globals.location.origin);
 const expanded=(0,__f4.globals.String)(open);
 standaloneButton.setAttribute('aria-expanded',expanded);
 __f4.globals.document.getElementById('f4-mobile-menu')?.setAttribute('aria-expanded',expanded);
}
function saCloseDrawer(fromHistory=false){
 if(!saMenuOpened())return;
 if(!fromHistory&&__f4.globals.history.state?.f4SaDrawer){__f4.globals.history.back();return}
 root.classList.remove('f4-sa-drawer-open');
 side.classList.remove('f4-open');saBackdrop.hidden=true;
 main.inert=false;
 __f4.globals.document.documentElement.classList.remove('f4-sa-drawer-lock');
 saNotifyMenu(false);
}
__f4.window.f4ToggleSuperadminMenu=()=>{
 if(saMenuOpened()){saCloseDrawer();return}
 if(!saMobile()||root.hidden)return;
 __f4.globals.history.pushState({...__f4.globals.history.state,f4SaDrawer:true},'',__f4.globals.location.href);
 root.classList.add('f4-sa-drawer-open');
 side.classList.add('f4-open');saBackdrop.hidden=false;
 main.inert=true;
 __f4.globals.document.documentElement.classList.add('f4-sa-drawer-lock');
 saNotifyMenu(true);
};
__f4.cleanup(()=>{saCloseDrawer(true);root.prepend(side);root.append(saBackdrop)});
saBackdrop.addEventListener('click',()=>saCloseDrawer());
__f4.window.addEventListener('popstate',()=>{if(!__f4.globals.history.state?.f4SaDrawer)saCloseDrawer(true)});
__f4.globals.document.addEventListener('keydown',e=>{if(e.key==='Escape'&&saMenuOpened()){e.preventDefault();saCloseDrawer()}});
__f4.window.addEventListener('resize',()=>{if(!saMobile())saCloseDrawer(true);saSyncDrawerHost()});
const groups=[['overview','Ringkasan Sistem'],['website','Website'],['treasury','Pusat Keuangan'],['accounts','Akun & Hak Akses'],['content','Portal Utama'],['bank','Bank Sampah'],['masters','Data & Aturan'],['audit','Pengaturan & Audit']];
const submenu={
 content:[['projects','Projek'],['agenda','Rencana Kegiatan'],['documentation','Dokumentasi'],['inventory','Inventaris'],['banners','Banner'],['meetings','Hasil Rapat'],['arisan','Jadwal Arisan'],['jersey','Pesanan Jersey']],
 bank:[['bank_progress','Kegiatan'],['bank_albums','Dokumentasi'],['bank_inventory','Inventaris'],['bankcatalog','Jenis & Harga'],['bank_weighing','Jadwal Timbang']],
 masters:[['residents','Data Warga & Rumah'],['obligations','Kewajiban Iuran'],['tariffs','Tarif Iuran'],['settings','Aturan Tanggal']]
};
// Kelompok navigasi ringkas; kunci modul lama tetap digunakan oleh API dan tautan.
const moduleGroups={
 content:[
  {id:'publikasi',label:'Publikasi',items:['projects','banners','documentation']},
  {id:'kegiatan',label:'Kegiatan & Arsip',items:['agenda','meetings','inventory']},
  {id:'program',label:'Program Warga',items:['arisan','jersey']}
 ],
 bank:[
  {id:'publikasi',label:'Publikasi',items:['bank_progress','bank_albums','bank_inventory']},
  {id:'pengaturan',label:'Pengaturan',items:['bankcatalog','bank_weighing']}
 ]
};
let role='public',group='overview',active='',accounts=[],accountSearch='',residentRows=[],personalLinked=false;
const el=(tag,text,cls)=>{const v=__f4.globals.document.createElement(tag);if(text!==__f4.globals.undefined)v.textContent=(0,__f4.globals.String)(text);if(cls)v.className=cls;return v};
const button=(label,on,cls)=>{const short={'Siapkan semua akun':'Aktifkan semua','Simpan Perubahan':'Simpan','Periksa ulang koneksi':'Cek ulang','Periksa layanan':'Cek layanan','Kembali ke Portal Utama':'Kembali'}[label]||label;const b=el('button',short,cls);b.type='button';b.onclick=on;if(short!==label){b.title=label;b.setAttribute('aria-label',label)}return b};
// A module switch replaces only the working content, never the desktop rail.
function resetModuleWorkspace(name,desc){
 rememberTabScroll();
 const moduleName=submenu[group]?.find(([key])=>key===active)?.[1];
 const rail=main.querySelector(':scope > .sa-desktop-module-nav');
 const keep=!!moduleName&&rail?.dataset.group===group;
 const persistent=keep?new Set([rail,main.querySelector(':scope > .f4-work-heading'),main.querySelector(':scope > .sa-desktop-module-heading')]):new Set();
 for(const child of [...main.children])if(!persistent.has(child))child.remove();
 const category=moduleName?groups.find(([key])=>key===group)?.[1]:'';
 let h=main.querySelector(':scope > .f4-work-heading');
 if(!h){h=el('header',__f4.globals.undefined,'f4-work-heading');h.append(el('h2',category||name));main.prepend(h)}
 else if(h.querySelector('h2')?.textContent!==(category||name))h.querySelector('h2').textContent=category||name;
 if(!moduleName&&name==='Memuat Modul'&&desc)h.append(el('p',desc));
 renderTabs();
}
__f4.window.f4SuperadminResetWorkspace=resetModuleWorkspace;
const title=(name,desc)=>{
 resetModuleWorkspace(name,desc);
 // The active submenu tab already names the module. Do not repeat
 // its title/description beneath the tab navigation.
};
const section=(label)=>{const s=el('section',__f4.globals.undefined,'sa-section');s.append(el('h3',label));main.append(s);return s};
const value=(o,keys)=>{for(const k of keys)if(o&&o[k]!==__f4.globals.undefined&&o[k]!==null)return (0,__f4.globals.String)(o[k]);return ''};
const rows=(o)=>__f4.globals.Array.isArray(o)?o:__f4.globals.Array.isArray(o?.rows)?o.rows:__f4.globals.Array.isArray(o?.data)?o.data:__f4.globals.Array.isArray(o?.accounts)?o.accounts:__f4.globals.Array.isArray(o?.akun)?o.akun:[];
const notice=(text)=>{const n=el('p',text,'f4-admin-note');main.append(n);return n};
const safe=(error)=>(0,__f4.globals.String)(error&&error.message||error);
async function get(path){const res=await (0,__f4.globals.fetch)(API+path,{credentials:'include',cache:'no-store'});const d=await res.json().catch(()=>({}));if(!res.ok||d.ok===false)throw (0,__f4.globals.Error)(d.error||('HTTP '+res.status));return d}
function saSidebarIcon(key){
 const paths={
 website:'<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 21h8M12 16.5V21m-3.5-13-2.5 2.5 2.5 2.5m7-5 2.5 2.5-2.5 2.5"/>',
 overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 treasury:'<path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 8h17"/><path d="M21 8h-5a4 4 0 0 0 0 8h5a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1Z"/><path d="M16 12h.01"/>',
 accounts:'<circle cx="9" cy="7" r="3.5"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M16 4a3.5 3.5 0 0 1 0 7m3 3a5 5 0 0 1 3 4.6V21"/>',
 content:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 bank:'<path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5"/><path d="M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12"/><path d="m14 16-3 3 3 3"/><path d="M8.293 13.596 7.196 9.5 3.1 10.598"/><path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843"/><path d="m13.378 9.633 4.096 1.098 1.097-4.096"/>',
 masters:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
 audit:'<path d="M12 2.5 21 6v6c0 5-4 8-9 10-5-2-9-5-9-10V6l9-3.5Z"/><path d="m8 12 2.5 2.5L16 9"/>',

 houses:'<path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8"/>',
 projects:'<path d="M3 21V4m0 1h12l-2 4 2 4H3m13 4h5m-2.5-2.5V19.5"/>',
 personal:'<path d="M11 3a9 9 0 1 0 10 10H11V3Z"/><path d="M15 2v7h7a8 8 0 0 0-7-7Z"/>',
 censusBook:'<path d="M12 7C9 4 6 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 2Zm0 0v14"/>',
 censusReport:'<path d="M3 3v18h18M8 16v-4m5 4V7m5 9v-6"/>',
 censusExcel:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 12h8M8 16h8M12 12v8M8 20h8"/>',
 censusPrint:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 censusEdit:'<path d="m14 5 5 5M4 20l1-5L16 4a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19z"/>',
 censusAdd:'<path d="M12 5v14M5 12h14"/>',
 donor:'<path d="M2 16h3l4 3h6l7-4-1-2a2 2 0 0 0-2.5-.5L15 14m-10 2v-5h4l3 2h3a2 2 0 0 1 0 4h-4M12 5.5a2.5 2.5 0 0 1 4-2 2.5 2.5 0 0 1 4 2c0 2-4 5-4 5s-4-3-4-5Z"/>'
 };
 const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.innerHTML=paths[key]||paths.overview;return svg;
}
function sidebar(g=group){
 group=g;
 // Keep the same sidebar nodes across route changes. Rebuilding them makes
 // the logo, icons and active state visibly jump while modules load.
 const existing=[...side.querySelectorAll('button[data-sa-group]')];
 if(existing.length===groups.length&&side.querySelector('.f4-direct-brand')&&side.querySelector('.sa-donor-link')){
  for(const b of existing){
   const selected=b.dataset.saGroup===g;
   b.classList.toggle('active',selected);
   b.setAttribute('aria-current',selected?'page':'false');
  }
  __f4.globals.document.body.dataset.saArea=g;
  __f4.window.f4SuperadminArea=g;
  return;
 }
 side.replaceChildren();
 const brand=el('div',__f4.globals.undefined,'f4-direct-brand');const img=el('img');img.src='/assets/logo-flamboyan.svg?v=official-20261027-v2';img.alt='Logo Flamboyan 4';img.className='f4-sa-logo';
 const text=el('div');text.append(el('h2','Superadmin'),el('small','Flamboyan 4'));brand.append(img,text);side.append(brand);
 side.append(el('div','MENU','f4-direct-group-label'));
 for(const [key,label] of groups){
  const b=button('',()=>open(key),g===key?'active':'');
  b.dataset.saGroup=key;
  const icon=saSidebarIcon(key);const caption=el('span',label,'f4-direct-menu-label');
  b.setAttribute('aria-label',label);b.title=label;b.append(icon,caption);
  b.setAttribute('aria-current',g===key?'page':'false');side.append(b);
 }
 side.append(el('div','LAINNYA','f4-direct-group-label f4-direct-other-pages'));
 if(personalLinked){const link=el('a',__f4.globals.undefined,'sa-donor-link sa-personal-link');link.href='/pribadi/';link.setAttribute('aria-label','Keuanganku');link.title='Keuanganku';link.append(saSidebarIcon('personal'),el('span','Keuanganku','f4-direct-menu-label'));side.append(link);}
 const donorLink=el('a',__f4.globals.undefined,'sa-donor-link');donorLink.href='/donatur/admin.html';
 const donorIcon=saSidebarIcon('donor');donorLink.setAttribute('aria-label','Donatur & Pendanaan');donorLink.title='Donatur & Pendanaan';
 donorLink.append(donorIcon,el('span','Donatur & Pendanaan','f4-direct-menu-label'));side.append(donorLink);
 __f4.globals.document.body.dataset.saArea=g;
 __f4.window.f4SuperadminArea=g;

}
const tabScrollPositions={content:0,bank:0,masters:0};
function rememberTabScroll(){
 const existing=main.querySelector('.sa-tabbar');
 const previousGroup=existing?.dataset.group;
 if(previousGroup&&__f4.globals.Object.hasOwn(tabScrollPositions,previousGroup))
  tabScrollPositions[previousGroup]=existing.scrollLeft;
}
__f4.window.f4SuperadminRememberTabScroll=rememberTabScroll;
function renderTabs(){
 const current=submenu[group];
 if(!current||!active||!current.some(([key])=>key===active))return;
 main.querySelector('.sa-tabbar')?.remove();
 main.querySelector('.sa-module-nav')?.remove();
 const existingDesktop=main.querySelector(':scope > .sa-desktop-module-nav');
 const existingHeading=main.querySelector(':scope > .sa-desktop-module-heading');
 if(existingDesktop&&existingDesktop.dataset.group!==group){existingDesktop.remove();existingHeading?.remove()}
 const grouped=moduleGroups[group];
 const activeGroup=grouped?.find(item=>item.items.includes(active));
 const options=grouped
  ?grouped.map(item=>[item.id,item.label,item.items[0]])
  :current.map(([key,label])=>[key,label,key]);
 const tabs=el('nav',__f4.globals.undefined,'sa-tabbar');
 tabs.dataset.group=group;
 tabs.setAttribute('role','tablist');
 tabs.setAttribute('aria-label',group==='content'?'Kelompok Portal Utama':group==='bank'?'Kelompok Bank Sampah':'Menu Data & Aturan');
 for(const [key,label,first] of options){
  const selected=grouped?activeGroup?.id===key:active===key;
  const tab=button(label,()=>openEditor(first));
  tab.setAttribute('role','tab');
  tab.setAttribute('aria-selected',(0,__f4.globals.String)(selected));
  tab.tabIndex=selected?0:-1;
  tab.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   event.preventDefault();
   const index=options.findIndex(option=>option[0]===key);
   const next=event.key==='Home'?0:event.key==='End'?options.length-1:
    (index+(event.key==='ArrowRight'?1:-1)+options.length)%options.length;
   openEditor(options[next][2]);
   main.querySelectorAll('.sa-tabbar [role="tab"]')[next]?.focus({preventScroll:true});
  });
  tabs.append(tab);
 }
 main.querySelector('.f4-work-heading')?.after(tabs);
 tabs.scrollLeft=tabScrollPositions[group]||0;
 const currentTab=tabs.querySelector('[aria-selected="true"]');
 if(currentTab){
  const currentRect=currentTab.getBoundingClientRect(),railRect=tabs.getBoundingClientRect();
  if(currentRect.right>railRect.right)tabs.scrollLeft+=currentRect.right-railRect.right+8;
  if(currentRect.left<railRect.left)tabs.scrollLeft-=railRect.left-currentRect.left+8;
 }
 tabScrollPositions[group]=tabs.scrollLeft;
 if(activeGroup){
  const moduleNav=el('nav',__f4.globals.undefined,'sa-module-nav');
  moduleNav.setAttribute('aria-label','Pilih fitur '+activeGroup.label);
  for(const key of activeGroup.items){
   const entry=current.find(([id])=>id===key);
   if(!entry)continue;
   const chosen=key===active;
   const item=button(entry[1],()=>openEditor(key),chosen?'is-active':'');
   if(chosen)item.setAttribute('aria-current','page');
   moduleNav.append(item);
  }
  tabs.after(moduleNav);
 }
 // All multi-module Superadmin areas share the desktop navigation component.
 if(current.length>1){
  const desktopGroups=grouped||(group==='masters'?[
   {label:'Data Warga',items:['residents']},
   {label:'Iuran & Aturan',items:['obligations','tariffs','settings']}
  ]:[{label:'Pengelolaan',items:current.map(([key])=>key)}]);
  let desktop=main.querySelector(':scope > .sa-desktop-module-nav');
  let heading=main.querySelector(':scope > .sa-desktop-module-heading');
  if(!desktop){
   desktop=el('nav',__f4.globals.undefined,'sa-desktop-module-nav');
   desktop.dataset.group=group;
   desktop.setAttribute('aria-label','Pengelolaan '+(groups.find(([key])=>key===group)?.[1]||''));
   for(const section of desktopGroups){
    const part=el('section',__f4.globals.undefined,'sa-desktop-module-group');
    part.append(el('h3',section.label));
    for(const key of section.items){
     const entry=current.find(([id])=>id===key);if(!entry)continue;
     const item=button(entry[1],()=>openEditor(key));item.dataset.moduleKey=key;
     part.append(item);
    }
    desktop.append(part);
   }
   (main.querySelector('.sa-module-nav')||tabs).after(desktop);
  }
  for(const item of desktop.querySelectorAll('button[data-module-key]')){
   const selected=item.dataset.moduleKey===active;
   item.classList.toggle('is-active',selected);
   if(selected)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
  }
  if(!heading){heading=el('div',__f4.globals.undefined,'sa-desktop-module-heading');heading.append(el('h3',''));desktop.after(heading)}
  const label=current.find(([id])=>id===active)?.[1]||'Pengelolaan';
  if(heading.firstElementChild.textContent!==label)heading.firstElementChild.textContent=label;
 }
}
__f4.window.f4SuperadminRenderTabs=renderTabs;
__f4.window.f4RenderManagementSidebar=(origin)=>{
 const g=origin==='portal'?'content':origin==='bank'?'bank':origin==='book'?'masters':group;
 sidebar(g);
};
const f4SaNav={ready:false,restoring:false};
function f4SaRememberRoute(replace=false){
 if(!f4SaNav.ready||f4SaNav.restoring)return;
 const route={group,kind:active};
 const previous=__f4.globals.history.state?.f4SaRoute;
 if(previous?.group===route.group&&previous?.kind===route.kind)return;
 const state={...__f4.globals.history.state,f4SaDrawer:false,f4SaRoute:route};
 const url=new __f4.globals.URL(__f4.globals.location.href);url.searchParams.set('halaman',group+(active?'/'+active:''));url.hash='';
 __f4.globals.history[replace?'replaceState':'pushState'](state,'',url.pathname+url.search);
}
__f4.window.addEventListener('popstate',()=>{
 const route=__f4.globals.history.state?.f4SaRoute;
 if(!f4SaNav.ready||!route||!groups.some(([id])=>id===route.group))return;
 if(group===route.group&&(!route.kind||active===route.kind))return;
 f4SaNav.restoring=true;
 try{
  saCloseDrawer(true);
  open(route.group,false);
  if(route.kind&&submenu[route.group]?.some(([id])=>id===route.kind)&&active!==route.kind)
   openEditor(route.kind);
 }finally{f4SaNav.restoring=false}
});
function open(name,push=true){
 if(role!=='superadmin'||!groups.some(([key])=>key===name))return;
 // Internal navigation keeps the mounted shell visible; each module owns its request status.
 saCloseDrawer(true);
 if(__f4.globals.history.state?.f4SaDrawer)__f4.globals.history.replaceState({...__f4.globals.history.state,f4SaDrawer:false},'',__f4.globals.location.href);
 __f4.window.f4CancelSuperadminEditor?.();
 active='';sidebar(name);
 if(push&&__f4.window.parent!==window)
  __f4.window.parent.postMessage({type:'f4:superadmin-section',section:name},__f4.globals.location.origin);
 if(name==='overview')overview();
 if(name==='website')websiteStudio();
 if(name==='treasury')__f4.window.f4OpenTreasuryCenter?.();
 if(name==='accounts')accountsPage();
 if(name==='content'||name==='bank'||name==='masters'){
   openEditor(submenu[name][0][0]);
   return;
 }
 if(name==='audit')auditPage();
 if(!submenu[name])f4SaRememberRoute();

}
async function websiteStudio(){
 title('Website','Pengelolaan laman dan tampilan');
 const mount=el('section',__f4.globals.undefined,'f4-cms');main.append(mount);
 mount.append(el('p','Memuat Website Studio…','f4-admin-note'));
 try{
  const mod=await import('/portal-live/website-studio.js?v=20261210-sa-dialog-v1');
  if(!mount.isConnected)return;
  await mod.mountStudio(mount,{send:async(url,options={})=>{
   const response=await (0,__f4.globals.fetch)(url,{credentials:'include',cache:'no-store',...options});
   const data=await response.json();if(!response.ok||data.ok===false)throw Error(data.error||'HTTP '+response.status);return data;
  }});
 }catch(e){if(mount.isConnected)mount.replaceChildren(el('p','Website Studio belum tersedia: '+safe(e),'f4-admin-note'),button('Coba lagi',websiteStudio,'sa-action'))}
}
function bankWeighingPage(){
 title('Jadwal Penimbangan');
 const panel=section('Jadwal rutin'),form=el('form',undefined,'sa-weighing-form');
 const field=(label,id,control)=>{const wrap=el('div',undefined,'sa-weighing-field');const lab=el('label',label,'sa-weighing-label');lab.htmlFor=id;control.id=id;wrap.append(lab,control);return wrap};
 const select=(pairs)=>{const n=el('select');for(const [value,label] of pairs)n.add(new __f4.globals.Option(label,String(value)));return n};
 const frequency=select([['monthly','Setiap bulan'],['weekly','Setiap minggu'],['biweekly','Setiap 2 minggu']]);
 const weekday=select(['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].map((label,i)=>[i,label]));
 const ordinal=select([[1,'Minggu pertama'],[2,'Minggu kedua'],[3,'Minggu ketiga'],[4,'Minggu keempat'],[-1,'Minggu terakhir']]);
 const anchor=el('input');anchor.type='date';
 const fDay=field('Hari penimbangan','saBankWeighingDay',weekday),fWeek=field('Urutan Minggu','saBankWeighingWeek',ordinal),fAnchor=field('Tanggal pertama','saBankWeighingAnchor',anchor);
 const preview=el('p','','sa-weighing-preview'),status=el('p','Memuat jadwal…','sa-weighing-status');
 status.setAttribute('role','status');
 const save=el('button','Simpan jadwal rutin','sa-action sa-action-primary');save.type='submit';save.disabled=true;
 const actions=el('div',undefined,'sa-weighing-actions');actions.append(save);
 form.append(field('Frekuensi','saBankWeighingFrequency',frequency),fDay,fWeek,fAnchor,preview,actions,status);panel.append(form);
 const upcoming=section('Jadwal terdekat'),next=el('p','Memuat…','sa-weighing-preview'),change=el('div',undefined,'sa-weighing-actions'),exceptions=el('div',undefined,'sa-list');
 upcoming.append(next,change,exceptions);
 const today=()=>new __f4.globals.Date(__f4.globals.Date.now()+7*3600000).toISOString().slice(0,10);
 const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&Number.isFinite(Date.parse(v+'T00:00:00Z'));
 const fmt=v=>validDate(v)?new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z')):'Belum tersedia';
 let data=null,busy=false;
 const mounted=()=>main.contains(panel);
 function sync(){
  fDay.hidden=frequency.value!=='weekly';fWeek.hidden=frequency.value!=='monthly';fAnchor.hidden=frequency.value!=='biweekly';
  save.disabled=busy||!data||data.supportsMonthlyWeekday!==true||(frequency.value==='biweekly'&&!validDate(anchor.value));
  for(const n of [frequency,weekday,ordinal,anchor])n.disabled=busy||!data;
  preview.textContent=data?.dayOfMonth&&!data.weekOfMonth&&data.frequency==='monthly'?'Jadwal lama memakai tanggal '+data.dayOfMonth+'. Pilih urutan Minggu sebelum menyimpan.':'Perubahan jadwal rutin berlaku untuk kejadian berikutnya.';
  for(const n of change.querySelectorAll('button'))n.disabled=busy||!data?.supportsExceptions;
  for(const n of exceptions.querySelectorAll('button'))n.disabled=busy||!data?.supportsExceptions;
 }
 async function write(payload){
  if(busy||!data||!mounted())return;
  busy=true;sync();status.textContent='Menyimpan…';
  try{
   const res=await (0,__f4.globals.fetch)(API+'/api/superadmin/bank/weighing-schedule',{method:'POST',credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const result=await res.json();if(!res.ok||result.ok===false||result.supportsMonthlyWeekday!==true)throw Error(result.error||'Server belum mengonfirmasi perubahan.');
   if(mounted()){data=result;paint();status.textContent='Jadwal tersimpan.'}
  }catch(error){if(mounted())status.textContent='Gagal menyimpan: '+safe(error)}
  finally{busy=false;if(mounted())sync()}
 }
 async function confirmChange(message,payload){
  if(busy||!mounted())return;
  if(await __f4.window.f4UiDialog.confirm(message)&&mounted())await write(payload);
 }
 async function moveDate(original){
  if(busy||!mounted())return;
  const dialog=el('dialog',undefined,'f4-project-detail-dialog'),form=el('form',undefined,'sa-weighing-form');
  const heading=el('h3','Ubah satu jadwal'),date=el('input');date.type='date';date.required=true;date.min=today();date.max=data.scheduleThrough;date.value=original;
  const footer=el('div',undefined,'sa-weighing-actions'),cancel=button('Batal',()=>dialog.close(),'sa-action'),submit=el('button','Simpan','sa-action sa-action-primary');submit.type='submit';
  footer.append(cancel,submit);form.append(heading,field('Tanggal pengganti','saWeighingExceptionDate',date),footer);dialog.append(form);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity()||date.value===original)return;const newDate=date.value;dialog.close();void confirmChange('Pindahkan jadwal '+fmt(original)+' ke '+fmt(newDate)+'? Jadwal rutin tidak berubah.',{action:'move',originalDate:original,date:newDate})};
  __f4.globals.document.body.append(dialog);dialog.showModal();
 }
 function paint(){
  frequency.value=data.frequency||'monthly';weekday.value=String(data.weekday??0);ordinal.value=String(data.weekOfMonth||1);anchor.value=data.anchorDate||today();
  next.textContent=fmt(data.nextOccurrence);
  change.replaceChildren();exceptions.replaceChildren();
  const original=data.routineOccurrences?.[0];
  if(original){
   const existing=data.exceptions?.find(e=>e.originalDate===original&&e.action!=='add');
   if(!existing){
    change.append(button('Ubah tanggal',()=>moveDate(original),'sa-action'),button('Batalkan jadwal',()=>confirmChange('Batalkan penimbangan '+fmt(original)+' saja?',{action:'cancel',originalDate:original}),'sa-action sa-account-warning'));
   }
  }
  for(const item of data.exceptions||[]){
   const row=el('div',undefined,'sa-item'),copy=el('div');
   copy.append(el('strong',item.action==='cancel'?'Dibatalkan':item.action==='move'?'Dipindahkan':'Tambahan'),el('small',fmt(item.originalDate)+(item.action==='move'?' → '+fmt(item.date):'')));
   row.append(copy,button('Pulihkan',()=>confirmChange('Pulihkan perubahan jadwal ini?',{action:'restore',originalDate:item.originalDate,kind:item.action}),'sa-action'));exceptions.append(row);
  }
  sync();
 }
 form.oninput=sync;form.onchange=sync;
 form.onsubmit=e=>{
  e.preventDefault();if(save.disabled||busy)return;
  const payload={frequency:frequency.value,weekday:frequency.value==='monthly'?0:frequency.value==='biweekly'?new Date(anchor.value+'T00:00:00Z').getUTCDay():Number(weekday.value)};
  if(payload.frequency==='monthly')payload.weekOfMonth=Number(ordinal.value);
  if(payload.frequency==='biweekly')payload.anchorDate=anchor.value;
  void confirmChange('Simpan perubahan jadwal rutin?',payload);
 };
 sync();
 get('/api/public/bank/weighing-schedule').then(result=>{if(!mounted())return;data=result;paint();status.textContent=result.supportsMonthlyWeekday===true?'':'Layanan jadwal baru belum tersedia.'}).catch(e=>{if(mounted())status.textContent='Gagal memuat jadwal: '+safe(e)});
}

function openEditor(kind){
 if(role!=='superadmin')return;
 const target=__f4.globals.Object.entries(submenu).find(([,items])=>items.some(([key])=>key===kind));
 if(!target)return;
 // Internal navigation keeps the mounted shell visible; each module owns its request status.
 const switched=active!==kind,priorGroup=group;
 active=kind;group=target[0];
 if(priorGroup!==group||!side.querySelector('button.active'))sidebar(group);
 if(kind==='residents'||kind==='bankcatalog')__f4.window.f4CancelSuperadminEditor?.();
 if(kind==='residents')__f4.window.openWarga();
 else if(kind==='bankcatalog')catalogPage();
 else if(kind==='bank_weighing')bankWeighingPage();
 else if(typeof __f4.window.openSuperadminEditor==='function')__f4.window.openSuperadminEditor(kind);
 else title('Memuat Modul','Editor sedang disiapkan…');
 if(switched){
  const smooth=!saMobile()||(0,__f4.globals.matchMedia)('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
  const scroll=__f4.globals.F4ShellScroll;
  if(scroll)scroll.scrollTo({top:0,left:0,behavior:smooth});
  else main.scrollTo?.({top:0,left:0,behavior:smooth});
 }
 f4SaRememberRoute();

}
__f4.window.f4SuperadminSwitchModule=openEditor;
function overview(){
 title('Ringkasan Sistem','Pusat kendali administrasi Flamboyan 4');
 const cards=el('div',__f4.globals.undefined,'sa-grid sa-overview-grid');main.append(cards);
 for(const [key,label,icon,go] of [
  ['accounts','Akun terdaftar','accounts',()=>open('accounts')],
  ['houses','Unit rumah','houses',()=>openEditor('residents')],
  ['projects','Projek portal','projects',()=>openEditor('projects')]
 ]){
  const item=button('',go,'sa-card');
  const symbol=el('span',__f4.globals.undefined,'sa-metric-icon');symbol.append(saSidebarIcon(icon));
  const copy=el('div',__f4.globals.undefined,'sa-metric-copy');
  copy.append(el('small',label),el('strong','—'),el('span','Memuat…','sa-metric-hint'));
  item.append(symbol,copy);
  item.dataset.card=key;cards.append(item);
 }
 const status=el('div',__f4.globals.undefined,'sa-overview-status');status.setAttribute('role','status');
 const state=el('span','Memeriksa koneksi…','sa-overview-state is-loading');
 status.append(state);main.querySelector('.f4-work-heading').append(status);
 const workspace=el('section',__f4.globals.undefined,'sa-work-menu');
 const head=el('header'),intro=el('div');intro.append(el('h3','Ruang kerja'));head.append(intro);
 const search=el('input');search.type='search';search.placeholder='Cari fitur…';search.setAttribute('aria-label','Cari menu pengelolaan');
 head.append(search);workspace.append(head);main.append(workspace);
 const list=el('div',__f4.globals.undefined,'sa-work-groups');
 const empty=el('p','Menu tidak ditemukan.');empty.hidden=true;
 workspace.append(list,empty);
 const workflows=[
  ['Warga & akses','accounts',[['Data warga dan rumah','residents'],['Akun & hak akses','accounts'],['Kewajiban iuran','obligations']]],
  ['Keuangan & aturan','treasury',[['Posisi kas lintas program','treasury'],['Tarif iuran','tariffs'],['Aturan tanggal','settings']]],
  ['Bank Sampah','bank',[['Jadwal timbang','bank_weighing'],['Jenis sampah & harga','bankcatalog'],['Kegiatan Bank Sampah','bank_progress'],['Dokumentasi Bank Sampah','bank_albums'],['Inventaris Bank Sampah','bank_inventory']]],
  ['Pembangunan website','website',[['Laman, menu & pengaturan','website']]],
  ['Publikasi & kegiatan','content',submenu.content.map(([id,label])=>[label,id])],
  ['Sistem','audit',[['Pengaturan & audit','audit']]]
 ];
 for(const [label,icon,destinations] of workflows){
  const area=el('details',__f4.globals.undefined,'sa-work-group');
  area.open=(0,__f4.globals.matchMedia)('(min-width: 768px)').matches;
  const heading=el('summary'),glyph=el('span',__f4.globals.undefined,'sa-group-icon');
  glyph.append(saSidebarIcon(icon));
  heading.append(glyph,el('strong',label),el('small',(0,__f4.globals.String)(destinations.length)+' fitur','sa-group-count'));
  area.append(heading);
  for(const [name,id] of destinations){
   const action=button(name,()=>groups.some(([key])=>key===id)?open(id):openEditor(id),'sa-work-link');
   action.dataset.search=(label+' '+name).toLocaleLowerCase('id');area.append(action);
  }
  list.append(area);
 }
 let searching=false;const previousOpen=new __f4.globals.Map();
 search.oninput=()=>{
  const term=search.value.trim().toLocaleLowerCase('id'),words=term.split(/\s+/);
  if(term&&!searching)for(const area of list.children)previousOpen.set(area,area.open);
  for(const area of list.children){
   for(const action of area.querySelectorAll('button'))action.hidden=!words.every(word=>action.dataset.search.includes(word));
   area.hidden=!area.querySelector('button:not([hidden])');
   if(term&&!area.hidden)area.open=true;
   else if(!term&&searching)area.open=previousOpen.get(area)??area.open;
  }
  searching=!!term;if(!searching)previousOpen.clear();
  empty.hidden=!!list.querySelector('.sa-work-group:not([hidden])');
 };
 const pulls=[['accounts','/api/superadmin/accounts/preview'],['houses','/api/v2/admin/residents'],['projects','/api/v2/admin/content/projects']];
 __f4.globals.Promise.allSettled(pulls.map(async ([id,path])=>{
  const card=cards.querySelector('[data-card="'+id+'"]');
  try{
   const result=rows(await get(path));
   if(!card?.isConnected)return;
   const count=id==='houses'?new __f4.globals.Set(result.map(r=>r.household_id).filter(__f4.globals.Boolean)).size:result.length;
   card.querySelector('strong').textContent=(0,__f4.globals.String)(count);
   card.querySelector('.sa-metric-hint').textContent={accounts:'Kelola akses',houses:'Lihat data warga',projects:'Kelola projek'}[id];
  }catch(error){
   if(card?.isConnected){
    card.querySelector('strong').textContent='—';
    card.querySelector('.sa-metric-hint').textContent='Gagal dimuat';
    card.title=safe(error);
   }
   throw error;
  }
 })).then(results=>{
  if(!status.isConnected)return;
  const failed=results.filter(result=>result.status==='rejected').length;
  state.className='sa-overview-state'+(failed?' is-warning':'');
  state.textContent=failed?failed+' dari 3 layanan perlu diperiksa':'3 layanan terhubung';
  if(failed){
   const link=button('Periksa layanan',()=>open('audit'),'sa-action');
   status.append(link);
  }
 });
}
// Match original Bank Sampah account-management table, add centralized role.
let accountRoleFilter='',accountStatusFilter='',accountRequestSerial=0;
const normalizedRole=(value)=>{
 const role=(0,__f4.globals.String)(value||'').trim().toLowerCase();
 if(['warga','anggota','member','resident'].includes(role))return 'anggota';
 if(['superadmin','super_admin','super-admin'].includes(role))return 'superadmin';
 if(['admin','administrator'].includes(role))return 'admin';
 return role||'publik';
};
function accountName(a){return value(a,['nama','name','display_name','full_name','username'])||'Tanpa nama'}
function accountHouse(a){return value(a,['rumah','house','house_code','nomor_rumah','unit'])}
function accountUser(a){return value(a,['username','user_name','login'])}
function accountId(a){return value(a,['wargaId','warga_id','member_id','payer_id','resident_id'])}
function accountStatus(a){
 const enabled=a.aktif??a.active??a.is_active;
 if(enabled===false||enabled===0||enabled==='0')return 'Nonaktif';
 const state=(0,__f4.globals.String)(a.status||a.account_status||'').trim();
 if(/nonaktif|inactive|disabled|suspend/i.test(state))return 'Nonaktif';
 if(a.perluAktivasi||/pending|belum/i.test(state))return 'Belum aktif';
 if(enabled===true||enabled===1||enabled==='1'||/aktif|active/i.test(state))return 'Aktif';
 // Display status only when an explicit account status is available from API.
 return '—';
}

async function manageAccount(a,action){
 const old=accountName(a),house=accountHouse(a),username=accountUser(a);
 const shade=el('div',__f4.globals.undefined,'sa-account-shade'),panel=el('section',__f4.globals.undefined,'sa-account-modal');
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
 const heading=el('h3',action==='edit'?'Edit nama warga':action==='deactivate'?'Nonaktifkan akun':'Pergantian penghuni');heading.id='sa-account-dialog-title';panel.setAttribute('aria-labelledby',heading.id);
 const subtitle=el('p',old+' · '+house+' · '+username,'sa-account-subtitle');
 const msg=el('p',action==='handover'?'Penghuni lama tetap tercatat dalam riwayat keuangan dan tabungan. Penghuni baru mendapat ID serta akun terpisah.':action==='deactivate'?'Akun dinonaktifkan tanpa menghapus transaksi dan riwayatnya.':'Hanya untuk koreksi nama pemilik yang sama. Jika orangnya berubah, pilih Ganti penghuni.','sa-account-info');
 const form=el('form');
 let name,user;
 if(action!=='deactivate'){
  const label=el('label','Nama lengkap');name=el('input');name.required=true;name.minLength=2;name.maxLength=160;name.value=action==='edit'?old:'';
  label.append(name);form.append(label);
 }
 if(action==='handover'){
  const label=el('label','Username baru (berbeda dari pemilik lama)');
  user=el('input');user.required=true;user.pattern='[a-z0-9][a-z0-9-]{3,39}';user.placeholder=(username||'warga')+'-2';
  label.append(user);form.append(label);
 }
 const feedback=el('p','','sa-account-feedback');feedback.setAttribute('role','status');
 const buttons=el('div',__f4.globals.undefined,'sa-account-modal-actions');
 let saving=false,completed=false;
 const last=__f4.globals.document.activeElement;
 const close=()=>{if(saving)return;__f4.globals.document.removeEventListener('keydown',onKey,true);shade.remove();if(last?.isConnected)last.focus({preventScroll:true});if(completed&&group==='accounts')accountsPage()};
 const onKey=e=>{if(!shade.isConnected)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}else if(e.key==='Tab'){const focusable=[...panel.querySelectorAll('input,button')].filter(n=>!n.disabled&&!n.hidden);if(!focusable.length){e.preventDefault();return}const first=focusable[0],last=focusable.at(-1),focus=__f4.globals.document.activeElement;if(e.shiftKey&&(focus===first||!panel.contains(focus))){e.preventDefault();last.focus()}else if(!e.shiftKey&&(focus===last||!panel.contains(focus))){e.preventDefault();first.focus()}}};
 __f4.globals.document.addEventListener('keydown',onKey,true);
 const cancel=button('Batal',close,'sa-account-reset');
 const save=button(action==='handover'?'Ganti penghuni':action==='deactivate'?'Ya, Nonaktifkan':'Simpan',()=>{},action==='deactivate'?'sa-action f4-admin-danger':'sa-action sa-action-primary');
 save.type='submit';buttons.append(cancel,save);form.append(feedback,buttons);panel.append(heading,subtitle,msg,form);shade.append(panel);__f4.globals.document.body.append(shade);
 shade.onclick=e=>{if(e.target===shade)close()};
 form.onsubmit=async e=>{
  e.preventDefault();if(saving||completed)return;saving=true;save.disabled=true;cancel.disabled=true;feedback.textContent='Memproses perubahan…';
  const payload={action,accountId:a.id};
  if(name)payload.name=name.value.trim();
  if(user){payload.username=user.value.trim().toLowerCase();payload.confirmation='GANTI PENGHUNI'}
  if(action==='deactivate')payload.confirmation='NONAKTIFKAN AKUN';
  try{
   const r=await (0,__f4.globals.fetch)(API+'/api/superadmin/accounts/manage-member',{method:'POST',credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(payload)});
   const data=await r.json().catch(()=>({}));if(!r.ok||data.ok===false)throw (0,__f4.globals.Error)(data.error||'HTTP '+r.status);
   feedback.textContent=action==='handover'?'Selesai. Username baru: '+data.username+' · Password awal: '+data.passwordAwal+'. Berikan secara pribadi.':
    action==='deactivate'?'Akun lama nonaktif; riwayatnya tetap disimpan.':'Nama berhasil diperbarui.';
   completed=true;save.textContent='Tutup';cancel.hidden=true;
   form.onsubmit=e=>{e.preventDefault();close()};
  }catch(error){feedback.textContent='Gagal: '+error.message}
  finally{saving=false;save.disabled=false;cancel.disabled=false}
 };
 if(name)name.focus();else cancel.focus();
}
async function accountRequest(a,operation){
 const id=(0,__f4.globals.String)(a?.id||'');
 if(!/^account:[A-Za-z0-9_-]{1,100}$/.test(id)||(0,__f4.globals.String)(a?.role)!=='anggota')
   throw (0,__f4.globals.Error)('Akun anggota tidak valid.');
 const activation=operation==='activate';
 const path=activation?'/api/superadmin/accounts/activate-member':'/api/superadmin/accounts/reset-member';
 const payload={accountId:id,confirmation:activation?'AKTIFKAN AKUN WARGA':'RESET PASSWORD WARGA'};
 const res=await (0,__f4.globals.fetch)(API+path,{method:'POST',credentials:'include',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(payload)});
 const result=await res.json().catch(()=>({}));
 if(!res.ok||result.ok===false)throw (0,__f4.globals.Error)(result.error||'HTTP '+res.status);
 return result;
}
async function accountSingleAction(a,operation,control){
 const activation=operation==='activate',username=accountUser(a);
 if(control.disabled)return;control.disabled=true;
 if(!await __f4.window.f4UiDialog.confirm((activation?'Aktifkan akun ':'Reset password akun ')+username+'? Password awal akan menjadi 1234'+(activation?'.':', dan semua sesi lama akan dikeluarkan.'),{danger:!activation})){control.disabled=false;return}
 if(!control.isConnected){control.disabled=false;return}
 try{
  const result=await accountRequest(a,operation);
  await __f4.window.f4UiDialog.alert((activation?'Akun aktif.':'Password direset.')+'\nUsername: '+(result.username||username)+'\nPassword awal: '+(result.passwordAwal||'1234')+'\nSampaikan secara pribadi kepada warga.');
  if(group==='accounts'&&control.isConnected)accountsPage();
 }catch(e){await __f4.window.f4UiDialog.alert('Perubahan akun gagal: '+safe(e));control.disabled=false}
}
function accountsPage(){
 title('Akun & Hak Akses','Kelola identitas dan hak akses akun Flamboyan 4.');
 const pageHeading=main.querySelector('.f4-work-heading');if(pageHeading){pageHeading.classList.replace('f4-work-heading','sa-accounts-page-heading');}
 const panel=el('section',__f4.globals.undefined,'sa-accounts-shell');
 const heading=el('div',__f4.globals.undefined,'sa-account-head'),head=el('div');
 head.append(el('h3','Daftar Akun'));
 const actions=el('div',__f4.globals.undefined,'sa-account-actions');
 const prepare=button('Siapkan semua akun',async()=>{
  const pending=accounts.filter(a=>a.role==='anggota'&&a.perluAktivasi===true);
  if(!pending.length)return;
  if(prepare.disabled)return;prepare.disabled=true;
  if(!await __f4.window.f4UiDialog.confirm('Aktifkan '+pending.length+' akun anggota yang belum aktif? Password awal setiap akun: 1234. Akun yang sudah aktif tidak berubah.')){prepare.disabled=false;return}
  if(!prepare.isConnected)return;
  let made=0;
  try{
   for(const a of pending){await accountRequest(a,'activate');made++}
   await __f4.window.f4UiDialog.alert(made+' akun berhasil diaktifkan. Berikan username dan password awal 1234 langsung kepada warga.');
  }catch(error){await __f4.window.f4UiDialog.alert(made+' akun berhasil diaktifkan sebelum proses berhenti: '+safe(error))}
  if(group==='accounts'&&prepare.isConnected)accountsPage();
 },'sa-action sa-action-primary');
 prepare.disabled=true;prepare.title='Memeriksa akun yang belum aktif';
 actions.append(prepare);
 heading.append(head);panel.append(heading);
 const noticeBox=el('p','Hak akses pengurus dikelola terpisah.','sa-account-note');
 panel.append(noticeBox);
 const listWrap=el('div',__f4.globals.undefined,'sa-account-table');
 const filters=el('div',__f4.globals.undefined,'sa-account-filters');
 const input=el('input');input.placeholder='Cari nama, rumah atau username…';
 input.setAttribute('aria-label','Cari akun warga');input.value=accountSearch;
 input.oninput=()=>{accountSearch=input.value;paintAccounts()};
 const filter=el('select');filter.id='sa-role-filter';filter.setAttribute('aria-label','Filter peran akun');
 for(const [v,label] of [['','Semua peran'],['anggota','Anggota'],['admin','Admin'],['superadmin','Superadmin']])
   filter.add(new __f4.globals.Option(label,v));
 filter.value=accountRoleFilter;
 filter.onchange=()=>{accountRoleFilter=filter.value;paintAccounts()};
 const accountReload=button('Muat ulang',()=>accountsPage(),'sa-action');accountReload.title='Muat ulang daftar akun';accountReload.setAttribute('aria-label','Muat ulang');
 const searchRow=el('div',__f4.globals.undefined,'sa-account-search-row');
 searchRow.append(input,accountReload);
 const filterRow=el('div',__f4.globals.undefined,'sa-account-filter-row');
 const roleSlot=el('div',__f4.globals.undefined,'sa-account-filter-slot');roleSlot.append(filter);
 const statusSlot=el('div',__f4.globals.undefined,'sa-account-filter-slot');
 const stats=el('p','', 'sa-account-count');stats.id='sa-account-count';stats.dataset.f4Count='accounts';
 const statusFilter=el('select');statusFilter.id='sa-status-filter';statusFilter.setAttribute('aria-label','Filter status akun');
 for(const [key,label] of [['','Semua status'],['Aktif','Aktif'],['Belum aktif','Belum aktif'],['Nonaktif','Nonaktif'],['—','Status belum tercatat']]){
  statusFilter.add(new __f4.globals.Option(label,key));
 }
 statusFilter.value=accountStatusFilter;
 statusFilter.onchange=()=>{accountStatusFilter=statusFilter.value;paintAccounts()};
 statusSlot.append(statusFilter);filterRow.append(roleSlot,statusSlot,actions,stats);filters.append(searchRow,filterRow);
 const loadState=el('p',__f4.globals.undefined,'f4-admin-note');panel.append(loadState);
 const loadToken=__f4.globals.F4Loading.begin(loadState,'Memuat daftar akun…');
 listWrap.append(filters);
 const scroll=el('div',__f4.globals.undefined,'sa-account-scroll');
 const table=el('table',__f4.globals.undefined,'sa-account-grid');
 const thead=el('thead'),tr=el('tr');
 for(const name of ['No','Nama warga','Rumah','Username','Peran','Status','Aksi'])tr.append(el('th',name,name==='No'?'f4-admin-row-no':''));
 thead.append(tr);table.append(thead);
 const tbody=el('tbody');tbody.id='sa-accounts';table.append(tbody);scroll.append(table);listWrap.append(scroll);
 panel.append(listWrap);main.append(panel);
 accounts=[];input.disabled=true;filter.disabled=true;statusFilter.disabled=true;
 const serial=++accountRequestSerial;
 get('/api/superadmin/accounts/preview').then(data=>{
  if(serial!==accountRequestSerial||!main.contains(panel))return;
  accounts=rows(data);input.disabled=false;filter.disabled=false;statusFilter.disabled=false;
  const counts=new __f4.globals.Map();
  for(const account of accounts){
   const state=accountStatus(account);
   counts.set(state,(counts.get(state)||0)+1);
  }
  for(const option of statusFilter.options){
   option.textContent+=' ('+(option.value?(counts.get(option.value)||0):accounts.length)+')';
  }
  const pending=accounts.filter(a=>a.role==='anggota'&&a.perluAktivasi===true);
  prepare.disabled=!pending.length;
  prepare.title=pending.length?'Aktifkan '+pending.length+' akun anggota yang belum aktif':'Tidak ada akun anggota yang perlu diaktifkan';
  __f4.globals.F4Loading.success(loadState,loadToken);
  paintAccounts();
 }).catch(error=>{
  if(serial!==accountRequestSerial||!main.contains(panel))return;
  __f4.globals.F4Loading.error(loadState,'Daftar akun belum dapat dibaca: '+safe(error),loadToken);
  stats.textContent='';
  tbody.replaceChildren(el('tr',__f4.globals.undefined,'sa-account-error'));
  const cell=el('td','Sambungan akun perlu diperiksa.');cell.colSpan=7;tbody.lastChild.append(cell);
 });
}
function compactAccountAction(control,kind){
 // Unmodified Lucide 0.456.0 SVG geometry (lucide-icons/lucide, ISC/MIT).
 const icons={
  "activate": "<path d=\"M2 21a8 8 0 0 1 13.292-6\" /><circle cx=\"10\" cy=\"8\" r=\"5\" /><path d=\"m16 19 2 2 4-4\" />",
  "reset": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\" /><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />",
  "edit": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /><path d=\"m15 5 4 4\" />",
  "deactivate": "<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"m15 9-6 6\" /><path d=\"m9 9 6 6\" />",
  "handover": "<path d=\"m16 3 4 4-4 4\" /><path d=\"M20 7H4\" /><path d=\"m8 21-4-4 4-4\" /><path d=\"M4 17h16\" />"
};
 const label=control.textContent;
 const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','24');svg.setAttribute('height','24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 svg.innerHTML=icons[kind];
 control.setAttribute('aria-label',label);if(!control.title)control.title=label;
 // This action already owns its SVG. Opt out of the global table icon rewriter.
 control.setAttribute('data-f4-keep-label','');
 control.classList.add('sa-account-icon-action');control.replaceChildren(svg);return control;
}
function paintAccounts(){
 const tbody=__f4.globals.document.getElementById('sa-accounts');
 const count=__f4.globals.document.getElementById('sa-account-count');
 if(!tbody||!count)return;
 const term=accountSearch.trim().toLowerCase(),roleFilter=accountRoleFilter;
 const filtered=accounts.filter(a=>{
  const role=normalizedRole(a.role||a.peran||a.account_role);
  if(roleFilter&&role!==roleFilter)return false;
  if(accountStatusFilter&&accountStatus(a)!==accountStatusFilter)return false;
  return [accountName(a),accountHouse(a),accountUser(a),accountId(a),role]
    .join(' ').toLowerCase().includes(term);
 });
 count.textContent=filtered.length+' dari '+accounts.length+' akun';
 tbody.replaceChildren();
 for(const a of filtered){
  const tr=el('tr');
  const name=el('td'),namelabel=el('strong',accountName(a));
  name.append(namelabel);
  // Account/member IDs remain internal for editing and audits; no IDs on list cards.
  const house=el('td',accountHouse(a)||'—');
  const user=el('td',accountUser(a)||'—');
  const role=el('td'),tag=el('span',({anggota:'Anggota',admin:'Admin',superadmin:'Superadmin'})[normalizedRole(a.role||a.peran||a.account_role)]||'Publik','sa-account-role');
  tag.dataset.role=normalizedRole(a.role||a.peran||a.account_role);role.append(tag);
  const status=el('td',__f4.globals.undefined,'sa-account-status'),statusLabel=el('span',accountStatus(a));
  statusLabel.dataset.status=accountStatus(a);status.append(statusLabel);
  const action=el('td');
  const member=normalizedRole(a.role||a.peran||a.account_role)==='anggota';
  const canActivate=member&&a.perluAktivasi===true;
  const canReset=member&&accountStatus(a)==='Aktif';
  if(canActivate||canReset){
   const operation=canActivate?'activate':'reset';
   const control=button(canActivate?'Aktifkan':'Reset password',()=>accountSingleAction(a,operation,control),'sa-account-reset');
   control.title=canActivate?'Aktifkan akun anggota':'Reset password anggota ke 1234 dan putuskan sesi lama';
   action.append(compactAccountAction(control,operation));
  }
  if(member&&accountStatus(a)==='Aktif'){
   action.append(compactAccountAction(button('Edit',()=>manageAccount(a,'edit'),'sa-account-manage'),'edit'));
   action.append(compactAccountAction(button('Nonaktifkan',()=>manageAccount(a,'deactivate'),'sa-account-manage sa-account-warning'),'deactivate'));
   action.append(compactAccountAction(button('Ganti penghuni',()=>manageAccount(a,'handover'),'sa-account-manage'),'handover'));
  }
  if(!action.children.length)action.append(el('span','—'));
  tr.append(el('td',(0,__f4.globals.String)(tbody.rows.length+1),'f4-admin-row-no'),name,house,user,role,status,action);
  tbody.append(tr);
 }
 if(!filtered.length){
  const tr=el('tr'),cell=el('td','Tidak ada akun yang cocok.');cell.colSpan=7;tr.append(cell);tbody.append(tr);
 }
}
async function catalogPage(){
 title('Harga Sampah');
 const info=notice('');const loadingToken=__f4.globals.F4Loading.begin(info,'Memuat daftar jenis dan harga…');
 const wrap=el('div',undefined,'f4-obligation-scroll');
 const table=el('table',undefined,'f4-obligation-grid');table.dataset.module='bankcatalog';
 const head=el('thead'),tr=el('tr');
 for(const label of ['No','Jenis barang','Harga/kg','Status'])tr.append(el('th',label,label==='No'?'f4-admin-row-no':''));
 head.append(tr);table.append(head);
 const body=el('tbody');table.append(body);wrap.append(table);main.append(wrap);
 const priceOf=x=>{for(const key of ['harga_lapak','harga','harga_per_kg','harga_lapak_rp','price_per_kg_rp','price_rp','price_per_kg','price','unit_price_rp','buy_price_rp'])if(x[key]!=null&&x[key]!=='')return x[key];return null};
 const money=n=>n!=null&&String(n).trim()!==''&&Number.isFinite(Number(n))?'Rp '+Number(n).toLocaleString('id-ID'):'—';
 const render=saved=>{
  body.replaceChildren();
  for(const x of saved){
   const current=priceOf(x),row=el('tr');
   const inactive=x.active===0||x.active===false||x.active==='0'||x.aktif===0||x.aktif===false||x.aktif==='0'||/nonaktif|inactive|arsip/i.test(String(x.status||''));
   row.append(el('td',String(body.rows.length+1),'f4-admin-row-no'),el('td',value(x,['nama','nama_barang','jenis','name','item_name'])||'Jenis tanpa nama'),el('td',money(current)),el('td',inactive?'Nonaktif':current==null?'Harga belum tersedia':'Tercatat'));
   body.append(row);
  }
 };
 try{
  const d=await get('/api/v2/admin/bank/catalog');
  if(active!=='bankcatalog'||!main.contains(info))return;
  const saved=rows(d);render(saved);
  if(saved.length)__f4.globals.F4Loading.success(info,loadingToken);
  else __f4.globals.F4Loading.empty(info,'Belum ada jenis sampah tercatat.',loadingToken);
  main.append(el('p','Harga berdasarkan data tercatat. Pengaturan harga tersedia di pengelolaan Bank Sampah.','f4-admin-note'));
 }catch(e){if(active==='bankcatalog'&&main.contains(info))__f4.globals.F4Loading.error(info,'Daftar harga belum dapat dibaca: '+safe(e),loadingToken)}
}

function wargaForm(mode,row={}){
 if(role!=='superadmin')return;
 const isHouse=mode.endsWith('house'),isNew=mode.startsWith('add_');
 const form=el('form',__f4.globals.undefined,'f4-admin-editor'),grid=el('div',__f4.globals.undefined,'f4-admin-fields');
 const popup=__f4.window.f4MountAdminFormPopup?.(form,(isNew?'Tambah ':'Edit ')+(isHouse?'Rumah':'Warga'));if(!popup)return;
 const houseFields=[['rumah','Nomor rumah','text',true],['nama_pemilik','Nama pemilik','text'],['kontak_pemilik','Nomor HP pemilik','tel'],['status_rumah','Status rumah','text'],['tipe_unit','Tipe unit','text'],['keterangan_rumah','Keterangan','textarea']];
 const residentFields=[['nama','Nama warga','text',true],['status_tinggal','Status tinggal','text'],['status_aktif','Status aktif','text'],['nomor_hp','Nomor HP','tel'],['keterangan_warga','Keterangan','textarea']];
 const fields=isHouse?houseFields:residentFields;
 if(!isHouse&&isNew){
  const outer=el('label');outer.append(el('span','Pilih rumah'));
  const select=el('select');select.name='household_id';select.required=true;select.append(new __f4.globals.Option('Pilih rumah',''));
  for(const [id,code] of new __f4.globals.Map(residentRows.map(x=>[x.household_id,x.rumah]))){if(id&&code)select.append(new __f4.globals.Option(code,id))}
  outer.append(select);grid.append(outer);
 }
 for(const [key,label,type,required] of fields){
  const outer=el('label');outer.append(el('span',label));
  const control=el(type==='textarea'?'textarea':'input');
  if(type!=='textarea')control.type=type;
  control.name=key;control.required=!!required;control.value=(0,__f4.globals.String)(row[key]??'');
  const examples={rumah:'Contoh: A5/41',nama_pemilik:'Contoh: Pak Heri',kontak_pemilik:'Contoh: 081234567890',status_rumah:'Contoh: Dihuni / Kosong / Disewakan',tipe_unit:'Contoh: Rumah tinggal',keterangan_rumah:'Contoh: Rumah kosong, pemilik tinggal di luar kota',nama:'Contoh: Pak Heri (Ali)',status_tinggal:'Contoh: Pemilik / Penyewa / Penghuni',status_aktif:'Contoh: Aktif',nomor_hp:'Contoh: 081234567890',keterangan_warga:'Contoh: Humas / Ketua RT / Kebersihan 2x'};
  control.placeholder=examples[key]||'Isi '+label.toLowerCase();
  if(type==='textarea')control.rows=3;
  outer.append(control);grid.append(outer);
 }
 grid.dataset.saLayout='rows';
 const groups=isHouse?[[['rumah',1],['nama_pemilik',2]],['kontak_pemilik','status_rumah'],['tipe_unit'],['keterangan_rumah']]:[[['nama',2],['household_id',1]],['status_tinggal','status_aktif'],['nomor_hp'],['keterangan_warga']];
 const map=new __f4.globals.Map([...grid.children].map(w=>[w.querySelector('[name]')?.name,w]));
 for(const spec of groups){const line=el('div',__f4.globals.undefined,'sa-form-row');for(const item of spec){const [key,weight]=__f4.globals.Array.isArray(item)?item:[item,1];const field=map.get(key);if(field){field.style.flexGrow=(0,__f4.globals.String)(weight);line.append(field);map.delete(key);}}if(line.childElementCount)grid.append(line);}
 for(const field of map.values()){const line=el('div',__f4.globals.undefined,'sa-form-row');line.append(field);grid.append(line);}
 form.append(grid);const note=el('p','','f4-admin-note'),actions=el('div',__f4.globals.undefined,'f4-warga-form-actions');
 const save=button(isNew?'Tambah':'Simpan Perubahan',()=>{if(form.reportValidity())form.dispatchEvent(new __f4.globals.Event('submit',{bubbles:true,cancelable:true}))},'f4-admin-primary');
 actions.append(button('Batal',()=>popup.close(),'sa-action'),save);form.append(note,actions);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(save.disabled||!form.isConnected||active!=='residents')return;
  const data={action:mode};
  for(const control of form.querySelectorAll('[name]')){
   const val=(0,__f4.globals.String)(control.value||'').trim();
   if(control.required&&!val){note.textContent=control.name+' wajib diisi.';control.focus();return}
   data[control.name]=val;
  }
  if(mode==='edit_house')data.household_id=row.household_id;
  if(mode==='edit_resident'){data.payer_id=row.payer_id;data.active=row.active!==0}
  save.disabled=true;form.dataset.f4Saving='1';note.textContent='Menyimpan perubahan…';
  try{
   const response=await (0,__f4.globals.fetch)(API+'/api/v2/admin/residents',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(data)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.ok===false)throw (0,__f4.globals.Error)(result.error||'HTTP '+response.status);
   if(!form.isConnected||active!=='residents')return;
   popup.close(true);await openPayerDirectory();
   if(active!=='residents'||!main.querySelector('.sa-resident-controls'))return;
   const message=el('p','Data berhasil disimpan.','sa-chip');main.insertBefore(message,main.children[1]||null);
  }catch(e){note.textContent='Gagal menyimpan: '+safe(e)}
  finally{save.disabled=false;delete form.dataset.f4Saving}
 });
 __f4.window.f4ModernControls?.scan(form);
}
async function openPayerDirectory(){
 active='residents';group='masters';
 if(!side.querySelector('button.active'))sidebar('masters');
 title('Data Warga & Rumah','Master lintas portal — identitas dan nomor rumah dikelola satu kali');
 const bar=el('div',__f4.globals.undefined,'sa-controls sa-resident-controls f4-controls'),search=el('input');search.placeholder='Cari warga atau rumah';
 const houseButton=button('Tambah Rumah',()=>wargaForm('add_house'),'sa-action sa-resident-icon-action');
 houseButton.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6"/><path d="M18 12v7m-3-3h6"/></svg>';
 houseButton.title='Tambah Rumah';houseButton.setAttribute('aria-label','Tambah Rumah');
 const residentButton=button('Tambah Warga',()=>wargaForm('add_resident'),'sa-action sa-resident-icon-action');
 residentButton.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 12-5M19 14v7m-3.5-3.5h7"/></svg>';
 residentButton.title='Tambah Warga';residentButton.setAttribute('aria-label','Tambah Warga');
 const reloadButton=button('Muat ulang',openPayerDirectory,'sa-action sa-resident-icon-action');
 reloadButton.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.1 5.4M20 4v7h-7"/></svg>';
 reloadButton.title='Muat ulang';reloadButton.setAttribute('aria-label','Muat ulang');
 // Pencarian dan tiga aksi berada pada SATU baris di HP.
 const searchAndReload=el('div',__f4.globals.undefined,'f4-inline-search-refresh');
 reloadButton.classList.add('f4-search-refresh-button');
 searchAndReload.append(search,reloadButton);
 bar.append(searchAndReload,houseButton,residentButton,button('Profil keluarga',openWarga,'sa-action'));
 main.append(bar);const info=notice(''),list=el('div',__f4.globals.undefined,'sa-list');main.append(list);
 const loadToken=__f4.globals.F4Loading.begin(info,'Memuat data warga…');
 const render=()=>{list.replaceChildren();const q=search.value.toLowerCase();
  const wrap=el('div',__f4.globals.undefined,'sa-resident-scroll'),table=el('table',__f4.globals.undefined,'sa-resident-grid');
  const head=el('thead'),headrow=el('tr');
  for(const name of ['No','Nama warga','Nomor rumah','Status tinggal / rumah','Keterangan rumah','Kontak pemilik','Aksi'])headrow.append(el('th',name,name==='No'?'f4-admin-row-no':''));
  head.append(headrow);table.append(head);
  const body=el('tbody');let count=0;
  for(const o of residentRows.filter(x=>__f4.globals.JSON.stringify(x).toLowerCase().includes(q))){
   count++;
   const tr=el('tr');
   const values=[value(o,['nama','nama_warga','nama_pemilik'])||('Rumah '+(value(o,['rumah'])||'belum bernomor')+' • Kosong'),
     value(o,['rumah'])||'—',
     value(o,['status_tinggal','status_rumah'])||'—',
     value(o,['keterangan_rumah','deskripsi_rumah'])||'—',
     value(o,['kontak_pemilik'])||'—'];
   tr.append(el('td',(0,__f4.globals.String)(count),'f4-admin-row-no'));for(const val of values)tr.append(el('td',val));
   const actions=el('td');actions.append(button('Edit',()=>wargaForm(o.payer_id?'edit_resident':'edit_house',o),'sa-action'));
   tr.append(actions);body.append(tr);
  }
  if(!count){const tr=el('tr'),td=el('td','Belum ada data yang cocok.');td.colSpan=7;tr.append(td);body.append(tr)}
  table.append(body);wrap.append(table);list.append(wrap);
 };search.oninput=render;
 residentRows=[];search.disabled=true;houseButton.disabled=true;residentButton.disabled=true;
 try{const result=await get('/api/v2/admin/residents');if(!main.contains(list)||active!=='residents')return;residentRows=rows(result);search.disabled=false;houseButton.disabled=false;residentButton.disabled=false;render();if(residentRows.length)__f4.globals.F4Loading.success(info,loadToken);else __f4.globals.F4Loading.empty(info,'Belum ada data warga/rumah.',loadToken);}
 catch(e){__f4.globals.F4Loading.error(info,'Tidak dapat memuat data acuan: '+safe(e),loadToken)}
}

const familyEndpoint='/api/v2/admin/resident-families';
const familyBlank=()=>({name:'',job:'',job_status:'',phone:'',dob:'',gender:'',education:''});
const familyJobStatuses=["PNS / ASN","Honorer / Non-ASN","TNI / Polri","Karyawan BUMN / BUMD","Karyawan swasta","Wiraswasta","Freelance","Pekerja harian","Relawan","Mengurus rumah tangga","Pelajar / Mahasiswa","Pensiunan","Tidak bekerja","Pegawai (belum spesifik)","Lainnya","Tidak ingin menyebutkan"];
const familyJobKey=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('id');
const familyJobAliases=new Map(Object.entries({'pns':'PNS / ASN','asn':'PNS / ASN','pegawai negeri':'PNS / ASN','honorer':'Honorer / Non-ASN','non asn':'Honorer / Non-ASN','non-asn':'Honorer / Non-ASN','tenaga honorer':'Honorer / Non-ASN','relawan':'Relawan','volunteer':'Relawan','tni':'TNI / Polri','polri':'TNI / Polri','bumn':'Karyawan BUMN / BUMD','bumd':'Karyawan BUMN / BUMD','pegawai swasta':'Karyawan swasta','karyawan':'Pegawai (belum spesifik)','pegawai':'Pegawai (belum spesifik)','wiraswasta':'Wiraswasta','wirausaha':'Wiraswasta','freelancer':'Freelance','pekerja lepas':'Freelance','irt':'Mengurus rumah tangga','ibu rumah tangga':'Mengurus rumah tangga','pelajar':'Pelajar / Mahasiswa','mahasiswa':'Pelajar / Mahasiswa','pensiun':'Pensiunan','belum bekerja':'Tidak bekerja'}));
const familyProfessionAliases=new Map(Object.entries({'satpam':'Satpam / Security','security':'Satpam / Security','satuan pengamanan':'Satpam / Security','petugas keamanan':'Satpam / Security','satpam / security':'Satpam / Security','graphic designer':'Graphic Designer','desainer grafis':'Graphic Designer','desain grafis':'Graphic Designer','grafik desainer':'Graphic Designer'}));
const familyJobInfo=p=>{
 const raw=String(p?.job||'').trim(),key=familyJobKey(raw);
 const generic=familyJobStatuses.find(v=>familyJobKey(v)===key)||familyJobAliases.get(key)||'';
 const savedStatus=String(p?.job_status||'').trim();
 const status=familyJobAliases.get(familyJobKey(savedStatus))||savedStatus||generic;
 return {status,profession:generic?'':raw};
};
// Keep the existing API enum compatible while presenting the new label everywhere in the census UI.
const familyJobStoredStatus=v=>v==='Mengurus rumah tangga'?'Ibu rumah tangga':v;
const familyProfession=v=>familyProfessionAliases.get(familyJobKey(v))||String(v||'').trim().replace(/\s+/g,' ');
const familyChildActivity=c=>{const edu=(c.education||'').trim(),j=familyJobInfo(c);
 if(/^tidak bekerja$/i.test(edu))return 'Tidak bekerja';
 if(/^kerja$/i.test(edu))return 'Kerja';
 if(j.profession||j.status&&!['Mengurus rumah tangga','Pelajar / Mahasiswa','Pensiunan','Tidak bekerja','Tidak ingin menyebutkan'].includes(j.status))return 'Kerja';
 if(/^(belum\s*sekolah|pra[ -]?sekolah|prasekolah)$/i.test(edu))return 'Belum sekolah';
 if(edu)return 'Sekolah';
 return j.status==='Tidak bekerja'?'Tidak bekerja':'Belum diisi';
};
const familyProfessionSeeds=['Satpam / Security','Guru','Teknisi','Graphic Designer','Pengemudi','Perawat','Dokter','Pedagang','Programmer','Tukang listrik','Tukang bangunan','Akuntan'];
const familyMembers=p=>p?[p.husband,p.wife,...p.children,...p.others].filter(v=>v?.name):[];
const familyStatus=['Pemilik rumah','Penyewa / Kontrak','Penghuni lainnya','Rumah kosong'];
const familyPurposes=['Tempat tinggal','Fasilitas pendidikan','Fasilitas lingkungan','Tempat usaha','Rumah kosong','Lainnya'];
const familyPurpose=p=>p?.purpose||(p?.status==='Rumah kosong'?'Rumah kosong':'Tempat tinggal');
const familyInhabited=p=>!!p&&(typeof p.inhabited==='boolean'?p.inhabited:p.status!=='Rumah kosong');
const familySpecial=purpose=>purpose!=='Tempat tinggal'&&purpose!=='Rumah kosong';
const familyStatusLabel=v=>v==='Penghuni lainnya'?'Ditempati kerabat / menumpang':v;
const familyAge=dob=>{if(!dob)return null;const b=new Date(dob+'T00:00:00'),n=new Date();const a=n.getFullYear()-b.getFullYear()-(n.getMonth()<b.getMonth()||(n.getMonth()===b.getMonth()&&n.getDate()<b.getDate())?1:0);return Number.isFinite(a)&&a>=0?a:null};
const familyAgeBand=age=>age===null||!Number.isFinite(age)||age<0?'Usia belum diketahui':age<1?'Bayi (<1 tahun)':age<5?'Balita (1–4 tahun)':age<13?'Anak-anak (5–12 tahun)':age<18?'Remaja (13–17 tahun)':age<60?'Dewasa (18–59 tahun)':'Lansia (60+ tahun)';
function familyEmployment(person){
 const info=familyJobInfo(person),edu=familyJobKey(person.education),age=familyAge(person.dob);
 return info.status||(edu==='tidak bekerja'?'Tidak bekerja':/^(paud|tk|sd|smp|sma|kuliah)$/i.test(edu)?'Pelajar / Mahasiswa':'')||(age!==null&&age>=18?'Belum diisi (usia 18+)':'');
}
function familyFilterMembers(rows,filters){
 const q=familyJobKey(filters.q),age=filters.age||'',employment=filters.employment||'',profession=filters.profession||'';
 return rows.filter(r=>{
  const years=familyAge(r[5]);
  return (!q||familyJobKey(r.slice(1).join(' ')).includes(q))&&(!age||(age==='Balita (0–4 tahun)'?years!==null&&years<5:familyAgeBand(years)===age))&&(!employment||r[6]===employment)&&(!profession||familyJobKey(r[7])===familyJobKey(profession));
 }).map((r,i)=>[i+1,...r.slice(1),familyAge(r[5])??'']);
}
const familyDisplayUse=p=>!p?'Belum diisi':familySpecial(familyPurpose(p))?[p.purpose_name||familyPurpose(p),familyInhabited(p)?familyStatusLabel(p.status):'Tidak dihuni'].filter(Boolean).join(' · '):familyStatusLabel(p.status)||familyPurpose(p);
function familyHeadDisplay(p){
 if(!p)return {label:'Belum diisi',kind:'missing'};
 const purpose=familyPurpose(p);
 if(purpose==='Rumah kosong'){
  const owner=p.owner_name?.trim()||'';
  return {label:owner&&!/^[-–—]+$/.test(owner)?'Pemilik: '+owner:'—',kind:'vacant'};
 }
 if(familySpecial(purpose)&&!familyInhabited(p))return {label:p.purpose_name?.trim()||purpose,kind:'facility',icon:purpose==='Fasilitas pendidikan'||/\btpq\b/i.test(p.purpose_name||'')?'censusBook':'houses'};
 return p.husband?.name?.trim()?{label:p.husband.name.trim(),kind:'resident'}:{label:'Belum diisi',kind:'missing'};
}
function familyHeadCell(display){
 const td=el('td');
 if(display.kind==='resident'||display.kind==='vacant'){td.textContent=display.label;return td;}
 const label=el('span',undefined,'sa-family-head-label is-'+display.kind);
 if(display.icon)label.append(saSidebarIcon(display.icon));
 label.append(el('span',display.label));td.append(label);
 return td;
}
function familyForm(house,record,educationReady=false,professionSuggestions=[],extendedEmploymentReady=false){
 if(role!=='superadmin')return;
 const existing=record?.profile;
 const p=existing||{status:'',husband:familyBlank(),wife:familyBlank(),children:[],others:[],owner_name:house.nama_pemilik||'',owner_phone:house.kontak_pemilik||'',emergency:'',note:''};
 const form=el('form',undefined,'f4-admin-editor sa-family-form');form.noValidate=true;form.setAttribute('data-f4-keep-label','');
 let dirty=false;
 form.addEventListener('input',()=>{dirty=true});form.addEventListener('change',()=>{dirty=true});
 const popup=__f4.window.f4MountAdminFormPopup?.(form,'Profil rumah · '+house.rumah,{beforeClose:()=>!dirty||__f4.window.f4UiDialog.confirm('Perubahan belum disimpan. Tutup profil tanpa menyimpan?',{title:'Perubahan belum disimpan',okText:'Tutup tanpa menyimpan',danger:true})});if(!popup)return;
 popup.panel.classList.add('sa-family-panel');
 const modalHead=popup.panel.querySelector('.f4-meeting-head'),modalTitle=modalHead?.querySelector('h3');
 if(modalTitle){const titleBox=el('div',undefined,'sa-family-title');modalTitle.before(titleBox);titleBox.append(modalTitle,el('p','Data kependudukan · akses pengurus'))}
 const tabs=el('div',undefined,'sa-family-tabs');tabs.setAttribute('aria-label','Bagian profil rumah');form.append(tabs);
 const grid=el('div',undefined,'f4-admin-fields');form.append(grid);
 const panels=['Rumah','Keluarga','Tambahan'].map((label,i)=>{const panel=el('div',undefined,'sa-family-tab-panel');panel.id='sa-family-step-'+i;grid.append(panel);return panel});
 const tabButtons=[];let step=0;
 const showStep=(i,scroll=true)=>{step=i;panels.forEach((panel,j)=>{panel.hidden=j!==i;tabButtons[j]?.setAttribute('aria-pressed',String(j===i))});if(scroll)grid.scrollTop=0;};
 ['Rumah','Keluarga','Tambahan'].forEach((label,i)=>{const tab=button((i+1)+' · '+label,()=>showStep(i),'sa-family-tab');tab.setAttribute('aria-controls',panels[i].id);tabs.append(tab);tabButtons.push(tab)});
 const listId='f4-family-profession-options';const suggestions=el('datalist');suggestions.id=listId;for(const value of professionSuggestions){const option=el('option');option.value=value;suggestions.append(option)}form.append(suggestions);
 const line=(parent,...fields)=>{const r=el('div',undefined,'sa-form-row');r.append(...fields);parent.append(r);return r};
 const field=(label,val='',type='text',options=null,required=false)=>{
  const wrap=el('label',undefined,'sa-family-field'),input=el(options?'select':type==='textarea'?'textarea':'input');
  const caption=el('span',label,'sa-family-caption');wrap.append(caption);
  if(options){const hidePlaceholder=['Peruntukan rumah','Status hunian','Jenjang pendidikan'].includes(label);const placeholder=new Option(hidePlaceholder?'Pilih':'Belum diisi','');placeholder.hidden=hidePlaceholder;input.append(placeholder);input.dataset.f4HidePlaceholder=hidePlaceholder?'1':'0';for(const [v,t] of options)input.append(new Option(t,v))}
  else if(type!=='textarea')input.type=type;
  input.setAttribute('aria-label',label);input.dataset.f4FieldLabel=options?'Pilih':type==='date'?'Pilih tanggal':label;input.placeholder='';input.value=val||'';input.required=required;if(type==='date')input.max=new Date().toISOString().slice(0,10);
  const mark=el('span',' *','sa-family-required');caption.append(mark);
  const syncRequired=()=>{mark.hidden=!input.required||input.disabled};new __f4.globals.MutationObserver(syncRequired).observe(input,{attributes:true,attributeFilter:['required','disabled']});syncRequired();
  if(type==='textarea')input.rows=3;
  if(type==='tel'){input.inputMode='tel';input.maxLength=40;const original=String(val||'').trim();const validatePhone=()=>{const v=input.value.trim(),digits=v.replace(/[^0-9]/g,'');input.setCustomValidity(!v||v===original||(/^\+?[0-9][0-9 ().-]*$/.test(v)&&digits.length>=8&&digits.length<=15)?'':'Masukkan nomor telepon yang valid (8–15 digit).')};input.addEventListener('input',validatePhone);input.addEventListener('change',validatePhone)}
  wrap.append(input);
  const syncFloating=()=>{wrap.dataset.filled=String(input.value!==''&&input.value!=null)};
  input.addEventListener('input',syncFloating);input.addEventListener('change',syncFloating);syncFloating();
  return {wrap,input,caption,mark};
 };
 const heading=(parent,name)=>parent.append(el('h3',name,'sa-family-heading'));
 const housing=el('section',undefined,'sa-family-section');panels[0].append(housing);heading(housing,'Informasi rumah');
 const purpose=field('Peruntukan rumah',existing?familyPurpose(p):'','text',familyPurposes.filter(v=>v!=='Fasilitas pendidikan'||educationReady||familyPurpose(p)===v).map(v=>[v,v]),true);
 const status=field('Status hunian',p.status==='Rumah kosong'?'':p.status,'text',familyStatus.filter(v=>v!=='Rumah kosong').map(v=>[v,familyStatusLabel(v)]));
 const purposeName=field('Nama fasilitas / peruntukan',p.purpose_name);
 const mixedWrap=el('label'),mixed=el('input');mixed.type='checkbox';mixed.checked=!!existing&&familyInhabited(p);mixed.setAttribute('aria-label','Juga dipakai tempat tinggal');mixedWrap.append(mixed,el('span','Juga dipakai tempat tinggal'));
 purpose.wrap.classList.add('sa-family-housing');status.wrap.classList.add('sa-family-housing');purposeName.wrap.classList.add('sa-family-purpose-name');mixedWrap.classList.add('sa-family-mixed');
 const usageRow=line(housing,purpose.wrap,purposeName.wrap,mixedWrap,status.wrap);usageRow.classList.add('sa-family-usage-row');
 const owner=field('Nama pemilik rumah',p.owner_name),ownerPhone=field('Kontak pemilik',p.owner_phone,'tel');
 const ownerSection=el('section',undefined,'sa-family-section');housing.append(ownerSection);heading(ownerSection,'Pemilik rumah');line(ownerSection,owner.wrap,ownerPhone.wrap);
 const responsible=field('Nama penanggung jawab',p.responsible_name),responsiblePhone=field('Kontak penanggung jawab',p.responsible_phone,'tel');
 const responsibleSection=el('section',undefined,'sa-family-section');housing.append(responsibleSection);heading(responsibleSection,'Penanggung jawab');line(responsibleSection,responsible.wrap,responsiblePhone.wrap);
 const inhabited=()=>purpose.input.value==='Tempat tinggal'||(!!purpose.input.value&&familySpecial(purpose.input.value)&&mixed.checked);
 const familyEmpty=el('p','Rumah ini tidak digunakan sebagai tempat tinggal. Data keluarga tidak diperlukan.','sa-family-empty');panels[1].append(familyEmpty);
 const occupants=el('div',undefined,'sa-family-occupants');panels[1].append(occupants);
 const memberGlyph=(child,other)=>{const icon=el('span',undefined,'sa-family-avatar');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(child?'<circle cx="12" cy="8" r="3"/><path d="M7 20v-3a5 5 0 0 1 10 0v3M9 13l-4-2m10 2 4-2"/>':'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>')+'</svg>';return icon};
 const genderSegment=control=>{
  control.input.dataset.noCustom='1';control.input.hidden=true;control.input.tabIndex=-1;control.wrap.classList.add('sa-family-segment-field');
  const segment=el('div',undefined,'sa-family-segment');segment.setAttribute('role','group');segment.setAttribute('aria-label','Jenis kelamin');
  const buttons=[['L','Laki-laki'],['P','Perempuan']].map(([v,t])=>{const b=button(t,()=>{control.input.value=control.input.value===v?'':v;control.input.dispatchEvent(new Event('change',{bubbles:true}));sync()},'sa-family-segment-btn');segment.append(b);return [v,b]});
  const sync=()=>buttons.forEach(([v,b])=>{b.setAttribute('aria-pressed',String(control.input.value===v));b.disabled=control.input.disabled});
  control.input.addEventListener('change',sync);new __f4.globals.MutationObserver(sync).observe(control.input,{attributes:true,attributeFilter:['disabled']});control.wrap.append(segment);sync();
 };
 const person=(parent,title,initial,child=false,other=false)=>{
  const block=el('section',undefined,'sa-family-person');parent.append(block);
  const header=el('div',undefined,'sa-family-person-head'),identity=el('div',undefined,'sa-family-identity'),titles=el('div',undefined,'sa-family-member-titles'),memberTitle=el('h3',title),memberSummary=el('p','','sa-family-member-summary');titles.append(memberTitle,memberSummary);identity.append(memberGlyph(child,other),titles);header.append(identity);block.append(header);
  const name=field('Nama lengkap',initial.name,'text',null,child),dob=field('Tanggal lahir',initial.dob,'date'),gender=field('Jenis kelamin',initial.gender,'text',[['L','Laki-laki'],['P','Perempuan']]),job=field('Profesi (opsional)',familyJobInfo(initial).profession),jobStatus=field('Status pekerjaan',familyJobInfo(initial).status,'text',familyJobStatuses.filter(v=>extendedEmploymentReady||!['Honorer / Non-ASN','Relawan'].includes(v)).map(v=>[v,v])),phone=field('Nomor kontak',initial.phone,'tel'),education=field('Sekolah / pendidikan',initial.education),relation=field('Hubungan keluarga',initial.relation);
  genderSegment(gender);name.wrap.classList.add('sa-family-name');dob.wrap.classList.add('sa-family-date');gender.wrap.classList.add('sa-family-gender');job.wrap.classList.add('sa-family-job');jobStatus.wrap.classList.add('sa-family-job-status');job.input.setAttribute('list',listId);job.input.maxLength=120;phone.wrap.classList.add('sa-family-phone');
  const fields=line(block,name.wrap,dob.wrap,gender.wrap);fields.classList.add('sa-family-person-fields');
  let childStatus=null,schoolLevel=null;
  if(child&&!other){
   const previousEducation=(initial.education||'').trim(),levels=['PAUD','TK','SD','SMP','SMA','Kuliah'];
   const noSchool=/^(belum\s*sekolah|pra[ -]?sekolah|prasekolah)$/i.test(previousEducation);
   const previousLevel=levels.find(v=>v.toLowerCase()===previousEducation.toLowerCase());
   const oldActivity=familyChildActivity(initial);
   const initialStatus=oldActivity==='Belum diisi'?'':oldActivity;
   const initialLevel=initialStatus==='Sekolah'?(previousLevel||previousEducation):'';
   const levelOptions=levels.map(v=>[v,v]);
   if(initialLevel&&!levels.includes(initialLevel))levelOptions.push([initialLevel,initialLevel+' (data lama)']);
   childStatus=field('Status anak',initialStatus,'text',[['Belum sekolah','Belum sekolah'],['Sekolah','Sekolah'],['Kerja','Kerja'],['Tidak bekerja','Tidak bekerja']]);
   schoolLevel=field('Jenjang pendidikan',initialLevel,'text',levelOptions);
   childStatus.wrap.classList.add('sa-family-activity');schoolLevel.wrap.classList.add('sa-family-level');
   fields.classList.add('sa-family-child-fields');fields.append(childStatus.wrap,schoolLevel.wrap,jobStatus.wrap,job.wrap,phone.wrap);
   const syncChild=()=>{
    const v=childStatus.input.value;
    schoolLevel.wrap.hidden=v!=='Sekolah';schoolLevel.input.required=v==='Sekolah';
    jobStatus.wrap.hidden=v!=='Kerja';job.wrap.hidden=v!=='Kerja';job.input.required=false;jobStatus.input.required=false;
    fields.classList.toggle('sa-family-child-working',v==='Kerja');
    phone.wrap.hidden=v!=='Kerja'&&!phone.input.value.trim();
   };
   childStatus.input.addEventListener('change',syncChild);syncChild();
  }else if(other){
   fields.classList.add('sa-family-other-fields');relation.wrap.classList.add('sa-family-relation');
   fields.replaceChildren(name.wrap,relation.wrap,dob.wrap,gender.wrap,phone.wrap,jobStatus.wrap,job.wrap);
  }else{
   fields.classList.add('sa-family-adult-fields');fields.replaceChildren(name.wrap,phone.wrap,dob.wrap,gender.wrap,jobStatus.wrap,job.wrap);
  }
  const refreshSummary=()=>{const age=familyAge(dob.input.value);dob.caption.firstChild.textContent='Tanggal lahir'+(age!==null?' · '+age+' th':'');const v=[name.input.value.trim(),age!==null?age+' tahun':'',childStatus?.input.value==='Sekolah'?schoolLevel.input.value:job.input.value.trim()].filter(Boolean);memberSummary.textContent=v.join(' · ')||'Belum diisi'};
  const toggle=button('',()=>setExpanded(fields.hidden),'sa-family-add');header.append(toggle);
  const setExpanded=open=>{fields.hidden=!open;toggle.textContent=open?'Ringkas':name.input.value.trim()?'Ubah':'Isi data';toggle.setAttribute('aria-expanded',String(open));memberSummary.hidden=open;refreshSummary()};
  block.f4Reveal=()=>setExpanded(true);
  block.addEventListener('input',refreshSummary);block.addEventListener('change',refreshSummary);
  setExpanded(title==='Kepala keluarga'||child&&!initial.name);refreshSummary();
  return {block,header,read:()=>{
   const activity=childStatus?.input.value;
   return {name:name.input.value.trim(),dob:dob.input.value,gender:gender.input.value,
    job:childStatus&&activity!=='Kerja'?'':job.input.value.trim(),job_status:childStatus&&activity!=='Kerja'?'':familyJobStoredStatus(jobStatus.input.value),phone:phone.input.value.trim(),
    education:childStatus?(activity==='Sekolah'?schoolLevel.input.value:activity||''):education.input.value.trim(),
    ...(other?{relation:relation.input.value.trim()}:{})};
  }};
 };
 const husband=person(occupants,'Kepala keluarga',p.husband||familyBlank()),wife=person(occupants,'Pasangan',p.wife||familyBlank());
 const repeat=(title,label,initial,other=false)=>{
  const region=el('section',undefined,'sa-family-repeat'),list=el('div',undefined,'sa-family-repeat-list'),groupHead=el('div',undefined,'sa-family-person-head');heading(groupHead,title);region.append(groupHead,list);occupants.append(region);
  const items=[];
  const add=v=>{
   if(items.length>=40)return;
   const item=person(list,label+' '+(items.length+1),v||familyBlank(),true,other);items.push(item);
   const remove=button('',()=>{const i=items.indexOf(item);if(i<0)return;dirty=true;items.splice(i,1);item.block.remove();items.forEach((x,j)=>x.header.querySelector('h3').textContent=label+' '+(j+1))},'sa-family-remove');
   remove.setAttribute('aria-label','Hapus '+label.toLowerCase());remove.title='Hapus '+label.toLowerCase();remove.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg>';item.header.append(remove);
  };
  for(const v of initial||[])add(v);
  const addButton=button('Tambah '+label.toLowerCase(),()=>{dirty=true;add();__f4.window.f4ModernControls?.scan(form)},'sa-family-add');addButton.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>');groupHead.append(addButton);
  return ()=>items.map(x=>x.read());
 };
 const children=repeat('Anak','Anak',p.children),others=repeat('Penghuni lainnya','Anggota',p.others,true);
 const extra=el('section',undefined,'sa-family-section');panels[2].append(extra);
 const extraHead=el('div',undefined,'sa-family-person-head');heading(extraHead,'Informasi tambahan');extra.append(extraHead);
 const emergency=field('Kontak darurat',p.emergency),note=field('Keterangan keluarga',p.note,'textarea');
 emergency.wrap.classList.add('sa-family-phone');
 const emergencyRow=line(extra,emergency.wrap);emergencyRow.id='f4-family-emergency-fields';emergencyRow.hidden=true;
 const emergencyToggle=button('',()=>{emergencyRow.hidden=!emergencyRow.hidden;syncEmergency();if(!emergencyRow.hidden)emergency.input.focus()},'sa-family-add');
 emergencyToggle.setAttribute('aria-controls',emergencyRow.id);extraHead.append(emergencyToggle);
 const syncEmergency=()=>{
  const open=!emergencyRow.hidden,filled=!!emergency.input.value.trim();
  const icon=el('span');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(open?'m6 15 6-6 6 6':filled?'m6 9 6 6 6-6':'M12 5v14M5 12h14')+'"/></svg>';
  emergencyToggle.replaceChildren(icon,el('span',open?'Tutup kontak darurat':filled?'Kontak darurat (terisi)':'Tambah kontak darurat'));
  emergencyToggle.setAttribute('aria-expanded',String(open));
 };
 syncEmergency();line(extra,note.wrap);
 const sync=()=>{
  const special=!!purpose.input.value&&familySpecial(purpose.input.value),live=inhabited();
  purposeName.wrap.hidden=!special;mixedWrap.hidden=!special;purposeName.input.required=special;purposeName.input.disabled=!special;mixed.disabled=!special;usageRow.classList.toggle('sa-family-special-use',special);
  status.wrap.hidden=!live;status.input.disabled=!live;status.input.required=live;
  const ownerOccupies=live&&status.input.value==='Pemilik rumah',hideOwner=!purpose.input.value||ownerOccupies;
  ownerSection.hidden=hideOwner;owner.input.disabled=hideOwner;ownerPhone.input.disabled=hideOwner;
  responsibleSection.hidden=!special;responsible.input.disabled=!special;responsiblePhone.input.disabled=!special;
  familyEmpty.hidden=live;occupants.hidden=!live;tabButtons[1].disabled=!live;
  for(const input of occupants.querySelectorAll('input,select'))input.disabled=!live;
  const noteLabel=live?'Keterangan keluarga':'Keterangan rumah';note.caption.firstChild.textContent=noteLabel;note.input.setAttribute('aria-label',noteLabel);note.input.dataset.f4FieldLabel=noteLabel;
  if(!live&&step===1)showStep(0);
 };
 purpose.input.addEventListener('change',sync);status.input.addEventListener('change',sync);mixed.addEventListener('change',sync);sync();showStep(existing&&inhabited()?1:0,false);
 const message=el('p','','f4-admin-note');message.setAttribute('role','status');const actions=el('div',undefined,'f4-warga-form-actions'),footer=el('div',undefined,'sa-family-footer');
 const showInvalid=field=>{const i=panels.findIndex(panel=>panel.contains(field));if(i>=0)showStep(i);field.closest('.sa-family-person')?.f4Reveal?.();if(emergencyRow.contains(field)){emergencyRow.hidden=false;syncEmergency()}const visible=field.nextElementSibling?.classList.contains('f4-control-trigger')?field.nextElementSibling:field;message.textContent=field.getAttribute('aria-label')+': '+field.validationMessage;visible.focus();visible.scrollIntoView({block:'nearest'});};
 const validate=()=>{for(const field of grid.querySelectorAll('input,select,textarea')){if(field.disabled)continue;const wrap=field.closest('.sa-family-field');if(wrap?.hidden)continue;if(!field.checkValidity()){showInvalid(field);return false}}return true};
 const save=button('Simpan',()=>form.requestSubmit(),'f4-admin-primary');actions.append(button('Batal',()=>popup.close(),'sa-action'),save);footer.append(message,actions);form.append(footer);
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(save.disabled||!form.isConnected||active!=='residents'||!validate())return;
  const use=purpose.input.value,special=familySpecial(use),live=inhabited();
  const peopleDraft={husband:husband.read(),wife:wife.read(),children:children(),others:others()};
  if(!live&&(familyMembers(p).length||familyMembers(peopleDraft).length)){
   save.disabled=true;
   let accepted=false;try{accepted=await __f4.window.f4UiDialog.confirm('Peruntukan ini tidak dihuni. Daftar anggota keluarga pada profil rumah akan dihapus jika disimpan. Lanjutkan?',{danger:true})}finally{save.disabled=false}
   if(!accepted||!form.isConnected||active!=='residents')return;
  }
  const profile={employment_version:1,purpose:use,inhabited:live,purpose_name:special?purposeName.input.value.trim():'',responsible_name:special?responsible.input.value.trim():'',responsible_phone:special?responsiblePhone.input.value.trim():'',status:live?status.input.value:use==='Rumah kosong'?'Rumah kosong':'',husband:live?peopleDraft.husband:familyBlank(),wife:live?peopleDraft.wife:familyBlank(),children:live?peopleDraft.children:[],others:live?peopleDraft.others:[],owner_name:ownerSection.hidden?(p.owner_name||''):owner.input.value.trim(),owner_phone:ownerSection.hidden?(p.owner_phone||''):ownerPhone.input.value.trim(),emergency:emergency.input.value.trim(),note:note.input.value.trim()};
  save.disabled=true;form.dataset.f4Saving='1';message.textContent='Menyimpan…';
  try{const res=await (0,__f4.globals.fetch)(API+familyEndpoint,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({household_id:house.household_id,revision:record?.revision||0,profile})});const result=await res.json();if(!res.ok||result.ok!==true)throw Error(result.error||'Gagal menyimpan profil.');if(form.isConnected&&active==='residents'){dirty=false;popup.close(true);await openWarga()}}
  catch(e){message.textContent='Gagal menyimpan: '+safe(e)}finally{save.disabled=false;delete form.dataset.f4Saving}
 });
 __f4.window.f4ModernControls?.scan(form);
}
function familySummary(houses,profiles){
 const recorded=houses.map(h=>profiles.get(h.household_id)?.profile).filter(Boolean);
 const inhabitedProfiles=recorded.filter(familyInhabited),people=inhabitedProfiles.flatMap(familyMembers),age={'Bayi (<1 tahun)':0,'Balita (1–4 tahun)':0,'Anak-anak (5–12 tahun)':0,'Remaja (13–17 tahun)':0,'Dewasa (18–59 tahun)':0,'Lansia (60+ tahun)':0,'Usia belum diketahui':0},jobs=new Map(),employment=new Map();
 let adultJobUnknown=0;
 for(const person of people){
  const info=familyJobInfo(person),job=familyProfession(info.profession),jobKey=familyJobKey(job);
  if(job){const entry=jobs.get(jobKey)||[job,0];entry[1]++;jobs.set(jobKey,entry)}
  const b=person.dob?new Date(person.dob+'T00:00:00'):null,n=new Date();
  let a=b?n.getFullYear()-b.getFullYear()-(n.getMonth()<b.getMonth()||(n.getMonth()===b.getMonth()&&n.getDate()<b.getDate())?1:0):NaN;
  age[!Number.isFinite(a)||a<0?'Usia belum diketahui':a<1?'Bayi (<1 tahun)':a<5?'Balita (1–4 tahun)':a<13?'Anak-anak (5–12 tahun)':a<18?'Remaja (13–17 tahun)':a<60?'Dewasa (18–59 tahun)':'Lansia (60+ tahun)']++;
  const edu=familyJobKey(person.education);const inferred=edu==='tidak bekerja'?'Tidak bekerja':/^(paud|tk|sd|smp|sma|kuliah)$/i.test(edu)?'Pelajar / Mahasiswa':'';const employmentStatus=info.status||inferred;
  if(employmentStatus)employment.set(employmentStatus,(employment.get(employmentStatus)||0)+1);else if(a>=18){adultJobUnknown++;employment.set('Belum diisi (usia 18+)',(employment.get('Belum diisi (usia 18+)')||0)+1)}
 }
 return {houses:houses.length,recorded:recorded.length,kk:inhabitedProfiles.length,people:people.length,male:people.filter(p=>p.gender==='L').length,female:people.filter(p=>p.gender==='P').length,unknown:people.filter(p=>!p.gender).length,status:familyStatus.map(s=>[familyStatusLabel(s)+' (unit)',recorded.filter(p=>p.status===s).length]),occupancy:familyStatus.filter(s=>s!=='Rumah kosong').map(s=>[familyStatusLabel(s)+' (jiwa)',inhabitedProfiles.filter(p=>p.status===s).flatMap(familyMembers).length]),purpose:familyPurposes.map(v=>[v+' (unit)',recorded.filter(p=>familyPurpose(p)===v).length]),mixed:recorded.filter(p=>familySpecial(familyPurpose(p))&&familyInhabited(p)).length,childActivity:['Belum sekolah','Sekolah','Kerja','Tidak bekerja','Belum diisi'].map(v=>[v,inhabitedProfiles.flatMap(p=>p.children).filter(c=>familyChildActivity(c)===v).length]),age:Object.entries(age),adultJobUnknown,employment:[...employment].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'id')),jobs:[...jobs.values()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'id'))};
}
function familyReportRows(houses,profiles){
 const sum=familySummary(houses,profiles),summary=[['Keterangan','Jumlah'],['Unit rumah',sum.houses],['Profil terisi',sum.recorded],['KK tercatat',sum.kk],['Jiwa tercatat',sum.people],['Laki-laki',sum.male],['Perempuan',sum.female],['Jenis kelamin belum diisi',sum.unknown],['Profil belum diisi',sum.houses-sum.recorded],...sum.status,...sum.occupancy,...sum.purpose,['Fasilitas/usaha/lainnya yang juga dihuni (unit)',sum.mixed],...sum.age,...sum.childActivity.map(([k,v])=>['Status anak: '+k,v]),...sum.employment.map(([k,v])=>['Status pekerjaan: '+k,v])];
 const units=[['No','Rumah','Status hunian','Nama kepala keluarga','Jumlah jiwa','Pemilik rumah','Kontak pemilik','Kontak darurat','Keterangan','Peruntukan rumah','Nama fasilitas / peruntukan','Dihuni','Penanggung jawab','Kontak penanggung jawab']];
 const members=[['No','Rumah','Hubungan','Nama lengkap','Jenis kelamin','Tanggal lahir','Status pekerjaan','Profesi','Kontak','Sekolah / pendidikan']];
 for(const h of houses){const p=profiles.get(h.household_id)?.profile;units.push([units.length,h.rumah,p? familyStatusLabel(p.status)||'Tidak dihuni':'Belum diisi',p?.husband?.name||p?.wife?.name||'',p?familyMembers(p).length:'',p?.owner_name||'',p?.owner_phone||'',p?.emergency||'',p?.note||'',p?familyPurpose(p):'',p?.purpose_name||'',p?(familyInhabited(p)?'Ya':'Tidak'):'',p?.responsible_name||'',p?.responsible_phone||'']);if(!familyInhabited(p))continue;
  const people=[[p.husband,'Kepala keluarga'],[p.wife,'Pasangan'],...p.children.map(v=>[v,'Anak']),...p.others.map(v=>[v,v.relation||'Penghuni lain'])];
  for(const [v,r] of people)if(v?.name)members.push([members.length,h.rumah,r,v.name,v.gender==='L'?'Laki-laki':v.gender==='P'?'Perempuan':'',v.dob,familyEmployment(v),familyProfession(familyJobInfo(v).profession),v.phone,v.education]);
 }
 return {summary,units,members,employment:[['Status pekerjaan','Jumlah'],...sum.employment],jobs:[['Profesi','Jumlah'],...sum.jobs]};
}
async function familyExcel(houses,profiles,selection=null){
 const Zip=window.JSZip;if(!Zip)throw Error('Mesin Excel belum tersedia.');
 const zip=new Zip(),data=familyReportRows(houses,profiles);
 const grouped=[{values:['DATA KELUARGA FLAMBOYAN 4'],style:1,merge:true},{values:['Anggota keluarga dikelompokkan berdasarkan nomor rumah.'],style:2,merge:true}];
 const byHouse=new Map();for(const row of data.members.slice(1)){if(!byHouse.has(row[1]))byHouse.set(row[1],[]);byHouse.get(row[1]).push(row)}
 for(const [house,members] of byHouse){
  grouped.push({values:[house+'  |  '+members.length+' jiwa'],style:3,merge:true});
  grouped.push({values:['No','Hubungan','Nama lengkap','Jenis kelamin','Tanggal lahir','Status pekerjaan','Profesi','Kontak','Sekolah / pendidikan'],style:4});
  members.forEach((r,i)=>grouped.push({values:[i+1,...r.slice(2)],style:5}));
  grouped.push({values:[],style:0});
 }
 if(!byHouse.size)grouped.push({values:['Belum ada anggota keluarga tercatat.'],style:2,merge:true});
 const standard=(rows)=>rows.map((values,i)=>({values,style:i===0?4:5}));
 const sheets=selection?[
  {name:'Hasil filter',rows:standard([['No','Rumah','Hubungan','Nama lengkap','Jenis kelamin','Tanggal lahir','Status pekerjaan','Profesi','Kontak','Sekolah / pendidikan','Usia (tahun)'],...selection.rows]),widths:[6,12,21,31,16,15,26,24,19,25,13],filter:true},
  {name:'Keterangan',rows:standard([['Filter','Nilai'],['Kriteria',selection.label],['Jumlah warga',selection.rows.length]]),widths:[19,72]}
 ]:[
  {name:'Ringkasan',rows:standard(data.summary),widths:[54,15],filter:true},
  {name:'Rumah',rows:standard(data.units),widths:[6,12,29,29,12,29,20,25,36,24,29,10,29,20],filter:true},
  {name:'Data keluarga',rows:grouped,widths:[6,21,31,16,15,26,24,19,25],grouped:true},
  {name:'Data warga',rows:standard(data.members),widths:[6,12,21,31,16,15,26,24,19,25],filter:true},
  {name:'Status pekerjaan',rows:standard(data.employment),widths:[35,14],filter:true},
  {name:'Profesi',rows:standard(data.jobs),widths:[35,14],filter:true}
 ];
 const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',decl='<?xml version="1.0" encoding="UTF-8"?>';
 zip.file('[Content_Types].xml',decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
 zip.file('_rels/.rels',decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 zip.file('xl/workbook.xml',decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="'+(selection?0:2)+'"/></bookViews><sheets>'+sheets.map(({name},i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 zip.file('xl/_rels/workbook.xml.rels',decl+'<Relationships xmlns="'+pkg+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>');
 const font=(size,color,bold=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="Calibri"/><family val="2"/></font>';
 const fill=c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>';
 const xf=(fontId,fillId,borderId=0)=>'<xf numFmtId="0" fontId="'+fontId+'" fillId="'+fillId+'" borderId="'+borderId+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>';
 zip.file('xl/styles.xml',decl+'<styleSheet xmlns="'+ns+'"><fonts count="4">'+font(11,'172033')+font(16,'2451B8',true)+font(10,'475569')+font(11,'FFFFFF',true)+'</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fill('2451B8')+fill('EAF1FF')+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">'+xf(0,0)+xf(1,0)+xf(2,0)+xf(3,2)+xf(0,3,1)+xf(0,0,1)+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 sheets.forEach(({rows,widths,grouped,filter},i)=>{
  const last=String.fromCharCode(64+widths.length),merges=[];
  const body=rows.map(({values,style,merge},j)=>{
   const rn=j+1;if(merge)merges.push('A'+rn+':'+last+rn);
   const height=style===1?28:style===3?24:style===4?26:values.length?23:9;
   return '<row r="'+rn+'" ht="'+height+'" customHeight="1">'+values.map((v,k)=>{const ref=String.fromCharCode(65+k)+rn,attr=' r="'+ref+'" s="'+style+'"';return typeof v==='number'?'<c'+attr+'><v>'+v+'</v></c>':'<c'+attr+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'}).join('')+'</row>';
  }).join('');
  const top=grouped?2:1;
  zip.file('xl/worksheets/sheet'+(i+1)+'.xml',decl+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="'+top+'" topLeftCell="A'+(top+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>'+widths.map((w,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData>'+(filter&&rows.length>1?'<autoFilter ref="A1:'+last+rows.length+'"/>':'')+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'</worksheet>');
 });
 const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const u=URL.createObjectURL(blob),a=el('a');a.href=u;a.download=selection?'Data-Warga-Filter-Flamboyan4.xlsx':'Data-Warga-Flamboyan4.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function familyPrint(houses,profiles,selection=null){
 const engine=__f4.window.F4Pdf;
 if(typeof engine?.openCensus!=='function')throw Error('Pembaruan mesin PDF belum dimuat. Muat ulang halaman.');
 const printed=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date());
 if(selection)return engine.openCensus({selection,printed},{title:'Data Warga - Hasil Filter'});
 const data=familyReportRows(houses,profiles);
 return engine.openCensus({sum:familySummary(houses,profiles),units:data.units,members:data.members,jobs:data.jobs,printed:new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date())},{title:'Rekap Kependudukan Flamboyan 4'});
}
function renderCensusDashboard(detail,sum){
 const number=v=>Math.max(0,Number(v)||0),fmt=v=>number(v).toLocaleString('id-ID');
 const kpis=el('div',undefined,'sa-census-dashboard-kpis');
 for(const [label,value] of [['Unit rumah',sum.houses],['Profil terisi',sum.recorded],['KK tercatat',sum.kk],['Jiwa tercatat',sum.people]]){
  const cell=el('div',undefined,'sa-census-dashboard-kpi');cell.append(el('span',label),el('strong',fmt(value)));kpis.append(cell);
 }
 detail.append(kpis);
 const completion=el('section',undefined,'sa-census-completion'),top=el('div',undefined,'sa-census-completion-top'),percent=sum.houses?Math.min(100,Math.round(100*number(sum.recorded)/number(sum.houses))):0,track=el('progress');
 top.append(el('span',fmt(sum.recorded)+' dari '+fmt(sum.houses)+' rumah sudah didata'),el('strong',percent+'%'));
 track.max=Math.max(1,number(sum.houses));track.value=Math.min(track.max,number(sum.recorded));track.setAttribute('aria-label','Progres pendataan rumah');
 completion.append(top,track,el('small',fmt(Math.max(0,number(sum.houses)-number(sum.recorded)))+' rumah belum didata'));detail.append(completion);
 const grid=el('div',undefined,'sa-census-dashboard-grid'),left=el('div',undefined,'sa-census-dashboard-col'),right=el('div',undefined,'sa-census-dashboard-col');grid.append(left,right);detail.append(grid);
 const clean=rows=>rows.map(([label,value])=>[label.replace(/ \((unit|jiwa)\)$/,''),number(value)]).filter(([,n])=>n>0);
 const palette={blue:'#2451B8',cyan:'#0891B2',green:'#15803D',red:'#DC2626',muted:'#94A3B8',pink:'#DB2777'};
 function block(parent,title,unit){
  const section=el('section',undefined,'sa-census-chart'),head=el('div',undefined,'sa-census-chart-head');
  head.append(el('h4',title),el('span',unit));section.append(head);parent.append(section);return section;
 }
 function empty(section){section.append(el('p','Belum ada data','sa-census-chart-empty'))}
 function bars(parent,title,unit,rows,color='blue',colors={}){
  const section=block(parent,title,unit),visible=clean(rows),max=Math.max(1,...visible.map(r=>r[1]));
  if(!visible.length){empty(section);return}
  for(const [label,value] of visible){
   const row=el('div',undefined,'sa-census-chart-row'),copy=el('div',undefined,'sa-census-chart-copy'),rail=el('div',undefined,'sa-census-chart-rail'),fill=el('span');
   copy.append(el('span',label),el('strong',fmt(value)));
   rail.setAttribute('aria-hidden','true');fill.style.width=(value/max*100)+'%';fill.style.background=palette[colors[label]||color]||palette.blue;rail.append(fill);row.append(copy,rail);section.append(row);
  }
 }
 const sex=block(left,'Jenis kelamin','Jiwa'),sexRows=clean([['Laki-laki',sum.male],['Perempuan',sum.female],['Belum diisi',sum.unknown]]),sexColors={'Laki-laki':'blue','Perempuan':'pink','Belum diisi':'muted'},sexTotal=sexRows.reduce((n,r)=>n+r[1],0);
 if(sexTotal){
  const strip=el('div',undefined,'sa-census-sex-strip'),legend=el('div',undefined,'sa-census-sex-legend');strip.setAttribute('aria-hidden','true');
  for(const [label,value] of sexRows){
   const color=palette[sexColors[label]],seg=el('span'),item=el('div',undefined,'sa-census-sex-item'),dot=el('span',undefined,'sa-census-sex-dot');
   seg.style.flexGrow=String(value);seg.style.background=color;strip.append(seg);dot.style.background=color;item.append(dot,el('span',label),el('strong',fmt(value)));legend.append(item);
  }
  sex.append(strip,legend);
 }else empty(sex);
 bars(left,'Kelompok usia','Jiwa',sum.age,'cyan',{'Usia belum diketahui':'muted'});
 bars(left,'Status anak','Jiwa',sum.childActivity,'blue',{'Belum diisi':'muted'});
 bars(right,'Peruntukan rumah','Unit',sum.purpose,'green',{'Rumah kosong':'red','Tempat tinggal':'blue'});
 bars(right,'Status hunian','Unit',sum.status.filter(([label])=>!label.startsWith('Rumah kosong')));
 bars(right,'Penghuni menurut hunian','Jiwa',sum.occupancy,'cyan');
 const jobs=el('div',undefined,'sa-census-dashboard-grid');detail.append(jobs);
 bars(jobs,'Status pekerjaan','Jiwa',sum.employment,'blue',{'Belum diisi (usia 18+)':'muted'});
 bars(jobs,'Profesi warga','Jiwa',sum.jobs,'green');
 const note=el('p','Jumlah KK dan jiwa berdasarkan profil yang sudah diisi. Kategori bernilai 0 tidak ditampilkan.'+(number(sum.mixed)?' Fasilitas/usaha yang juga dihuni: '+fmt(sum.mixed)+' unit.':''),'sa-census-dashboard-note');detail.append(note);
}
async function openWarga(){
 active='residents';group='masters';if(!side.querySelector('button.active'))sidebar('masters');title('Data Warga & Rumah','Profil keluarga');
 const workspace=el('section',undefined,'sa-census-workspace');main.append(workspace);
 const head=el('div',undefined,'sa-census-head'),heading=el('h3','Data Warga & Rumah'),legacy=button('Data iuran & rumah',openPayerDirectory,'sa-action');head.append(heading,legacy);workspace.append(head);
 const info=el('p','','f4-admin-note');workspace.append(info);
 const summary=el('div',undefined,'sa-family-summary'),progress=el('div',undefined,'sa-census-progress'),bar=el('div',undefined,'sa-census-toolbar'),search=el('input');search.type='search';search.placeholder='Cari nama atau nomor rumah';search.setAttribute('aria-label','Cari keluarga');
 const list=el('div',undefined,'sa-list');bar.append(search);workspace.append(summary,progress,bar,list);
 const token=__f4.globals.F4Loading.begin(info,'Memuat profil keluarga…');search.disabled=true;
 try{
  const [raw,families]=await Promise.all([get('/api/v2/admin/residents'),get(familyEndpoint)]);
  if(!main.contains(list)||active!=='residents')return;
  if(families.version!==1||!Array.isArray(families.profiles))throw Error('Layanan profil keluarga belum tersedia.');
  residentRows=rows(raw);
  const houses=[...new Map(residentRows.filter(r=>r.household_id).map(r=>[r.household_id,r])).values()];
  const profiles=new Map(families.profiles.map(r=>[r.household_id,r]));
  const sum=familySummary(houses,profiles);
  const suggestions=[...new Map([...familyProfessionSeeds,...sum.jobs.map(r=>r[0])].map(v=>[familyJobKey(v),v])).values()].sort((a,b)=>a.localeCompare(b,'id'));
  for(const [name,n,icon] of [['Unit rumah',sum.houses,'houses'],['KK tercatat',sum.kk,'accounts'],['Jiwa tercatat',sum.people,'personal']]){const c=el('div',undefined,'sa-census-stat'),glyph=el('span',undefined,'sa-census-glyph'),copy=el('div');glyph.append(saSidebarIcon(icon));copy.append(el('small',name),el('strong',n));c.append(glyph,copy);summary.append(c)}
  const track=el('progress');track.max=Math.max(1,sum.houses);track.value=sum.recorded;track.setAttribute('aria-label','Kelengkapan profil keluarga');progress.append(el('span',sum.recorded+' dari '+sum.houses+' rumah sudah didata'),track,el('strong',sum.houses?Math.round(100*sum.recorded/sum.houses)+'%':'0%'));
  const decorate=(control,key)=>{control.prepend(saSidebarIcon(key));return control};
 const tools=el('div',undefined,'sa-family-tools');const report=button('Rekap',()=>{
  const detail=el('div',undefined,'sa-census-dashboard');
  const popup=__f4.window.f4MountAdminFormPopup?.(detail,'Rekap kependudukan',{wide:true});if(!popup)return;
  popup.panel.classList.add('sa-census-dashboard-panel');renderCensusDashboard(detail,sum);
 },'sa-action sa-action-primary');decorate(report,'censusReport');
  let mode='houses';
  const members=familyReportRows(houses,profiles).members.slice(1);
  const tabs=el('div',undefined,'sa-census-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tampilan data kependudukan');
  const tabHouse=button('Rumah',()=>switchMode('houses'),'sa-census-tab'),tabPeople=button('Warga',()=>switchMode('people'),'sa-census-tab');
  tabs.append(tabHouse,tabPeople);workspace.insertBefore(tabs,bar);
  const filters=el('div',undefined,'sa-census-filters');filters.hidden=true;workspace.insertBefore(filters,list);
  const makeFilter=(label,first,values)=>{
   const wrap=el('label',undefined,'sa-census-filter'),select=el('select');wrap.append(el('span',label),select);select.setAttribute('aria-label',label);
   for(const [value,text] of [['',first],...values.map(v=>[v,v])]){const op=el('option',text);op.value=value;select.append(op)}
   filters.append(wrap);select.addEventListener('change',()=>render());return select;
  };
  const age=makeFilter('Kelompok usia','Semua usia',['Balita (0–4 tahun)',...sum.age.map(r=>r[0])]);
  const employment=makeFilter('Status pekerjaan','Semua status',[...new Set([...familyJobStatuses,...members.map(r=>r[6]).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'id')));
  const profession=makeFilter('Profesi','Semua profesi',[...new Set(members.map(r=>r[7]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id')));
  const reset=button('Reset filter',()=>{age.value=employment.value=profession.value=search.value='';render()},'sa-action');filters.append(reset);
  const result=el('div',undefined,'sa-census-result');result.hidden=true;result.setAttribute('aria-live','polite');workspace.insertBefore(result,list);
  function selection(){
   const q=search.value.trim(),parts=[age.value,employment.value,profession.value,q?'Pencarian: '+q:''].filter(Boolean);
   return {label:parts.join(' · ')||'Semua warga',rows:familyFilterMembers(members,{q,age:age.value,employment:employment.value,profession:profession.value})};
  }
  function showError(e){info.hidden=false;info.textContent=safe(e)}
  const excel=button('Excel',async()=>{excel.disabled=true;try{await familyExcel(houses,profiles,mode==='people'?selection():null)}catch(e){showError(e)}finally{excel.disabled=mode==='people'&&!selection().rows.length}},'sa-action');
  const pdf=button('Unduh PDF',async()=>{try{await familyPrint(houses,profiles,mode==='people'?selection():null)}catch(e){showError(e)}},'sa-action');decorate(excel,'censusExcel');decorate(pdf,'censusPrint');tools.append(report,excel,pdf);bar.append(tools);
  function switchMode(next){
   if(next!==mode)search.value='';mode=next;
   tabHouse.setAttribute('aria-pressed',String(mode==='houses'));tabPeople.setAttribute('aria-pressed',String(mode==='people'));
   filters.hidden=result.hidden=mode!=='people';search.placeholder=mode==='people'?'Cari nama warga atau nomor rumah':'Cari nama atau nomor rumah';
   search.setAttribute('aria-label',mode==='people'?'Cari warga':'Cari keluarga');render();
  }
  function renderPeople(){
   const data=selection();result.textContent=data.rows.length+' dari '+members.length+' warga tercatat · '+data.label;
   excel.disabled=pdf.disabled=!data.rows.length;
   list.replaceChildren();
   const wrap=el('div',undefined,'sa-resident-scroll'),table=el('table',undefined,'sa-resident-grid sa-census-people-grid'),head=el('thead'),hr=el('tr'),body=el('tbody');
   for(const label of ['No','Nama warga','Rumah','Usia','Status pekerjaan / profesi','Aksi'])hr.append(el('th',label,label==='No'?'f4-admin-row-no':''));head.append(hr);table.append(head);
   for(const row of data.rows){
    const tr=el('tr'),name=el('td'),job=el('td'),action=el('td');
    name.append(el('strong',row[3]),el('small',[row[2],row[4]].filter(Boolean).join(' · '),'sa-census-secondary'));
    job.append(el('span',row[6]||'—'));if(row[7])job.append(el('small',row[7],'sa-census-secondary'));
    const h=houses.find(v=>v.rumah===row[1]),record=h&&profiles.get(h.household_id);
    if(h&&record){const edit=decorate(button('Profil',()=>familyForm(h,record,families.property_education===true,suggestions,families.employment_extended===true),'sa-census-row-action'),'censusEdit');edit.disabled=families.property_usage!==true||families.employment_fields!==true||families.employment_extended!==true;action.append(edit)}
    tr.append(el('td',row[0],'f4-admin-row-no'),name,el('td',row[1]),el('td',row[10]===''?'—':row[10]),job,action);body.append(tr);
   }
   if(!data.rows.length){const tr=el('tr'),td=el('td','Tidak ada warga yang sesuai dengan filter.');td.colSpan=6;tr.append(td);body.append(tr)}
   table.append(body);wrap.append(table);list.append(wrap);
  }
  const render=()=>{if(mode==='people'){renderPeople();return}excel.disabled=pdf.disabled=false;const q=search.value.trim().toLocaleLowerCase('id');list.replaceChildren();const wrap=el('div',undefined,'sa-resident-scroll'),table=el('table',undefined,'sa-resident-grid sa-family-grid'),head=el('thead'),hr=el('tr'),body=el('tbody');
   for(const v of ['No','Rumah','Kepala keluarga','Jiwa','Status / peruntukan','Aksi'])hr.append(el('th',v,v==='No'?'f4-admin-row-no':''));head.append(hr);table.append(head);
   let n=0;for(const h of houses){const record=profiles.get(h.household_id),p=record?.profile,people=familyMembers(p),payers=residentRows.filter(v=>v.household_id===h.household_id&&v.payer_id);if(q&&![h.rumah,p?.purpose_name,p?.responsible_name,p?.owner_name,familyDisplayUse(p),familyHeadDisplay(p).label,...people.map(v=>v.name),...payers.map(v=>v.nama)].join(' ').toLocaleLowerCase('id').includes(q))continue;
    const display=familyHeadDisplay(p),tr=el('tr',undefined,display.kind==='vacant'?'sa-family-row-vacant':'');tr.append(el('td',++n,'f4-admin-row-no'),el('td',h.rumah||'—'),familyHeadCell(display),el('td',p?people.length:'—'),el('td',familyDisplayUse(p)));
    const action=el('td');const edit=decorate(button(p?'Profil':'Isi profil',()=>familyForm(h,record,families.property_education===true,suggestions,families.employment_extended===true),'sa-census-row-action '+(p?'is-recorded':'is-unrecorded')),p?'censusEdit':'censusAdd');edit.setAttribute('aria-label',(p?'Edit profil ':'Isi profil ')+h.rumah);edit.title=(p?'Edit profil ':'Isi profil ')+h.rumah;if(families.property_usage!==true||families.employment_fields!==true||families.employment_extended!==true){edit.disabled=true;edit.title='Layanan peruntukan rumah belum tersedia'}action.append(edit);tr.append(action);body.append(tr);
   }if(!n){const tr=el('tr'),td=el('td','Tidak ada rumah yang cocok.');td.colSpan=6;tr.append(td);body.append(tr)}
   table.append(body);wrap.append(table);list.append(wrap);
  };search.oninput=render;search.disabled=false;switchMode('houses');__f4.globals.F4Loading.success(info,token);if(families.property_usage!==true||families.employment_fields!==true||families.employment_extended!==true){info.hidden=false;info.textContent='Pembaruan layanan profil rumah dan pekerjaan belum tersedia. Penyimpanan sementara dinonaktifkan untuk melindungi data.'}
 }catch(e){if(main.contains(list)){__f4.globals.F4Loading.error(info,'Profil keluarga belum tersedia: '+safe(e),token);info.append(button('Coba lagi',openWarga,'sa-action'));}}
}

function auditPage(){
 title('Pengaturan & Audit','Pemeriksaan layanan, kontrol dan jejak perubahan');
 const root=el('div',__f4.globals.undefined,'sa-audit');
 main.append(root);
 const make=(tag,cls,text)=>el(tag,text,cls);
 const fmt=n=>n.toLocaleString('id-ID');
 const valid=n=>typeof n==='number'&&__f4.globals.Number.isFinite(n)&&n>=0;
 const icon=(key)=>{
  const paths={
   activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
   database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
   shield:'<path d="m12 3 8 3v6c0 5-3 8-8 10-5-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-4"/>',
   refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
   external:'<path d="M13 5h6v6m0-6-9 9M19 13v6H5V5h6"/>',
   check:'<path d="m5 12 4 4L19 6"/>',
   alert:'<circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/>',
   lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
   archive:'<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M3 3h18v4H3zM9 12h6"/>',
   user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
   cloud:'<path d="M6 19a4 4 0 0 1-1-8 7 7 0 0 1 13-2 5 5 0 0 1 0 10z"/>'
  };
  const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.innerHTML=paths[key]||paths.activity;return svg;
 };
 const toolbar=make('div','sa-audit-toolbar');
 const intro=make('div','sa-audit-intro');
 const overall=make('div','sa-audit-overall','Memeriksa sistem…');overall.setAttribute('role','status');overall.dataset.tone='neutral';
 const updated=make('div','sa-audit-secondary','Belum diperiksa');
 intro.append(overall,updated);
 const refresh=button('Cek infrastruktur',()=>void checkAll(),'sa-action sa-action-primary sa-audit-button');
 refresh.prepend(icon('refresh'));
 const cloud=make('a','sa-action sa-audit-button','Cloudflare');cloud.href='https://dash.cloudflare.com/';cloud.target='_blank';cloud.rel='noopener noreferrer';cloud.append(icon('external'));
 const actions=make('div','sa-audit-actions');actions.append(refresh,cloud);toolbar.append(intro,actions);root.append(toolbar);
 const layout=make('div','sa-audit-layout');root.append(layout);
 const left=make('div','sa-audit-column'),right=make('div','sa-audit-column');layout.append(left,right);
 function panel(parent,label,key,description){
  const s=make('section','sa-audit-panel'),head=make('div','sa-audit-panel-head'),text=make('div','sa-audit-panel-title'),glyph=make('span','sa-audit-glyph');
  glyph.append(icon(key));text.append(make('h3','sa-audit-heading',label));
  if(description)text.append(make('div','sa-audit-secondary',description));
  head.append(glyph,text);s.append(head);parent.append(s);return s;
 }
 const usagePanel=panel(left,'Pemakaian Cloudflare','cloud','Seluruh akun · pembanding batas harian Free');
 const usagePeriod=make('div','sa-audit-period','Memuat periode analitik…');
 const metrics=make('div','sa-audit-metrics');
 const usageNote=make('div','sa-audit-secondary','Analitik dapat tertunda atau disampling. Paket aktual belum diverifikasi.');
 const errorLine=make('div','sa-audit-error-line');
 usagePanel.append(usagePeriod,metrics,errorLine,usageNote);
 const budgetPanel=panel(left,'Kuota Keuangan Pribadi','shield','Batas internal aplikasi, terpisah dari Cloudflare');
 const budget=make('div','sa-audit-metrics');budgetPanel.append(budget);
 const healthPanel=panel(right,'Kesehatan sistem','activity','Koneksi layanan dan database');
 const health=make('div','sa-audit-status-list');healthPanel.append(health);
 const accessPanel=panel(right,'Akses Keuangan Pribadi','lock','Aktivasi dan akses terbatas');
 const access=make('div','sa-audit-status-list');accessPanel.append(access);
 const servicePanel=panel(right,'Koneksi modul','database','Pemeriksaan akses baca');
 const services=make('div','sa-audit-status-list');servicePanel.append(services);
 const log=panel(root,'Audit & Cadangan','archive','Belum terhubung ke layanan riwayat audit dan cadangan.');
 const empty=make('div','sa-audit-empty');empty.append(icon('archive'),make('div','sa-audit-secondary','Status belum terverifikasi. Tidak ada klaim cadangan berhasil.'));log.append(empty);
 const reasons={redirect_blocked:'Pengalihan API diblokir',authentication:'Autentikasi ditolak',permission:'Izin analitik ditolak',dataset_access:'Dataset tidak tersedia untuk akun/paket',dataset_limit:'Batas dataset',rate_limit:'Batas permintaan API',service:'Layanan Cloudflare bermasalah',query:'Query GraphQL tidak diterima',account_response:'Respons akun tidak sesuai',response_shape:'Format metrik tidak sesuai',timeout:'Waktu tunggu habis',connection:'Koneksi gagal',upstream:'API mengembalikan kesalahan'};
 const metricState=m=>m?.status==='no_data'?'Belum ada data':reasons[m?.reason]||'Belum tersedia';
 const statusLabels={ready:'Terhubung',unbound:'Belum dipasang',schema_missing:'Skema belum tersedia',unavailable:'Perlu diperiksa',enabled:'Aktif',disabled:'Nonaktif',configured:'Dikonfigurasi',not_configured:'Belum dikonfigurasi',loading:'Memeriksa…'};
 function statusRow(label,key,state){
  const row=make('div','sa-audit-status'),name=make('span','sa-audit-status-name',label),glyph=make('span','sa-audit-status-icon'),s=make('span','sa-audit-state',statusLabels[state]||'Tidak diketahui');
  glyph.append(icon(key));s.dataset.tone=['ready','enabled','configured'].includes(state)?'good':['unavailable','unbound','schema_missing'].includes(state)?'warning':'neutral';
  row.append(glyph,name,s);return row;
 }
 function meter(label,used,limit,unit,unavailable){
  const row=make('div','sa-audit-meter'),top=make('div','sa-audit-meter-top'),name=make('div','sa-audit-meter-name',label),pct=make('strong','sa-audit-percent');
  const available=valid(used)&&valid(limit)&&limit>0,ratio=available?used/limit*100:0;
  const tone=!available?'neutral':ratio>=90?'danger':ratio>=70?'warning':'good';
  pct.textContent=available?ratio.toLocaleString('id-ID',{maximumFractionDigits:2})+'%':'—';pct.dataset.tone=tone;
  top.append(name,pct);
  const numbers=make('div','sa-audit-numbers');
  numbers.append(make('strong','sa-audit-number',available?fmt(used):'—'),make('span','sa-audit-limit',valid(limit)?' / '+fmt(limit)+' '+unit:''));
  const track=make('div','sa-audit-track'),fill=make('span','sa-audit-fill');fill.dataset.tone=tone;fill.style.width=(available?__f4.globals.Math.min(100,ratio):0)+'%';track.append(fill);
  if(available){track.setAttribute('role','progressbar');track.setAttribute('aria-label',label);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',(0,__f4.globals.String)(limit));track.setAttribute('aria-valuenow',(0,__f4.globals.String)(__f4.globals.Math.min(limit,used)));track.setAttribute('aria-valuetext',fmt(used)+' dari '+fmt(limit)+' '+unit);}
  const hint=make('div','sa-audit-meter-hint',available?(used>limit?'Melebihi batas pembanding '+fmt(used-limit):'Sisa '+fmt(limit-used)+' '+unit):unavailable||'Belum tersedia');
  row.append(top,numbers,track,hint);return row;
 }
 function showUsage(u){
  const w=u?.workers,d=u?.d1;
  const connected=u?.status==='ready'||u?.status==='partial';
  const unavailable=u?.status==='not_connected'?'Token analitik belum terhubung':null;
  usagePeriod.textContent=u?.day?'Periode '+u.day.split('-').reverse().join('/')+' UTC · reset 07.00 WIB':'Periode belum tersedia';
  metrics.replaceChildren(
   meter('Permintaan Worker',w?.status==='ready'?w.requests:null,100000,'request',unavailable||metricState(w)),
   meter('Pembacaan database',d?.status==='ready'?d.rowsRead:null,5000000,'baris',unavailable||metricState(d)),
   meter('Penulisan database',d?.status==='ready'?d.rowsWritten:null,100000,'baris',unavailable||metricState(d))
  );
  const known=w?.status==='ready'&&valid(w.errors);
  errorLine.replaceChildren(icon(known&&w.errors===0?'check':'alert'),make('span','sa-audit-status-name','Worker error'),make('strong','sa-audit-error-number',known?fmt(w.errors):'—'));
  errorLine.dataset.tone=known?(w.errors===0?'good':'warning'):'neutral';
  const tokenLabels={active:'Token aktif',rejected:'Token ditolak',expired:'Token kedaluwarsa',disabled:'Token dinonaktifkan',unverified:'Status token belum terverifikasi'};
  usageNote.textContent=(connected?'Analitik dapat tertunda atau disampling. Paket aktual belum diverifikasi.':(unavailable||tokenLabels[u?.tokenStatus]||'Analitik belum tersedia')+'. '+ 'Batas Free hanya pembanding.');
 }
 function showInfrastructure(data){
  const s=data?.services||{},p=data?.personalFinance||{},q=p.budget;
  health.replaceChildren(statusRow('Worker API','activity',s.worker||'unavailable'),statusRow('Database lingkungan','database',s.mainDatabase||'unavailable'),statusRow('Database pribadi','database',s.personalDatabase||'unavailable'));
  access.replaceChildren(statusRow('Aktivasi fitur','lock',p.enabled===true?'enabled':p.enabled===false?'disabled':'unavailable'),statusRow(p.rolloutMode==='residents'?'Akses akun warga otomatis':'Akses terbatas','user',p.rolloutConfigured===true?'configured':p.rolloutConfigured===false?'not_configured':'unavailable'));
  budget.replaceChildren(meter('Penggunaan hari ini',q&&['ready','exhausted'].includes(q.status)?q.used:null,q?.limit,'unit','Kuota belum dapat dibaca'),make('div','sa-audit-secondary','Reset 07.00 WIB · tidak membaca transaksi pribadi.'));
  showUsage(data?.usage);
  const ready=[s.worker,s.mainDatabase,s.personalDatabase].every(x=>x==='ready');
  overall.replaceChildren(icon(ready?'check':'alert'),make('span','',ready?'Infrastruktur terhubung':'Infrastruktur perlu diperiksa'));
  overall.dataset.tone=ready?'good':'warning';
  updated.textContent=data?.checkedAt?'Diperiksa '+new __f4.globals.Date(data.checkedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB.':'Waktu pemeriksaan belum tersedia';
 }
 const endpoints=[['Sesi autentikasi','user','/api/v2/auth/session'],['Master warga','database','/api/v2/admin/residents'],['Konten projek','archive','/api/v2/admin/content/projects']];
 health.replaceChildren(statusRow('Worker API','activity','loading'),statusRow('Database lingkungan','database','loading'),statusRow('Database pribadi','database','loading'));
 access.replaceChildren(statusRow('Aktivasi fitur','lock','loading'),statusRow('Akses terbatas','user','loading'));
 services.replaceChildren(...endpoints.map(([name,key])=>statusRow(name,key,'loading')));
 showUsage(null);budget.append(meter('Penggunaan hari ini',null,null,'unit','Memeriksa…'));
 let lastData=null;
 async function checkAll(){
  if(refresh.disabled||!root.isConnected)return;
  refresh.disabled=true;root.setAttribute('aria-busy','true');updated.textContent='Memeriksa…';
  try{
   const [infra,...checks]=await __f4.globals.Promise.allSettled([get('/api/v2/admin/infrastructure'),...endpoints.map(x=>get(x[2]))]);
   if(!root.isConnected)return;
   services.replaceChildren(...endpoints.map(([name,key],i)=>statusRow(name,key,checks[i].status==='fulfilled'?'ready':'unavailable')));
   if(infra.status==='fulfilled'){lastData=infra.value;showInfrastructure(lastData)}
   else{
    if(lastData){showInfrastructure(lastData);updated.textContent+=' · pembaruan gagal (data terakhir).'}
    else{showInfrastructure(null);updated.textContent='Pemeriksaan gagal. Coba lagi.'}
    overall.dataset.tone='warning';overall.replaceChildren(icon('alert'),make('span','','Pemeriksaan belum berhasil'));
   }
  }finally{refresh.disabled=false;root.setAttribute('aria-busy','false')}
 }
 void checkAll();
}
__f4.window.openWarga=openWarga;
__f4.window.f4SuperadminNavigate=open;
async function boot(){
 try{
  const s=await get('/api/v2/auth/session');
  role=(0,__f4.globals.String)(s?.account?.role||s?.role||'').toLowerCase();
  if(role!=='superadmin')throw (0,__f4.globals.Error)('Hanya role Superadmin yang memiliki izin masuk. Silakan login dengan akun berwenang.');
  personalLinked=s.capabilities?.personalFinance===true&&typeof s.capabilities?.personalFinanceOwner==='string'&&s.capabilities.personalFinanceOwner.length>0;
  __f4.globals.document.body.classList.add('role-superadmin');guard.hidden=true;root.hidden=false;
  const own=new __f4.globals.URLSearchParams(__f4.globals.location.search).get('halaman')||__f4.globals.location.hash.replace(/^#sa-/,'');
  let requested=own.split('/')[0],initialModule=own.split('/')[1]||'';
  // Existing bookmarks to the removed duplicate Bagi Hasil open the restored schedule.
  if(requested==='bank'&&initialModule==='bank_split')initialModule='bank_weighing';
  // Match the parent URL before first paint; do not paint Overview and then
  // immediately replace it with Content/Data Acuan (visible as a flash).
  if(__f4.window.parent!==window){
   try{
    const parentFragment=new __f4.globals.URLSearchParams(__f4.window.parent.location.search).get('halaman')||__f4.window.parent.location.hash.match(/^#superadmin\/(overview|treasury|accounts|content|bank|masters|audit)$/)?.[1];
    if(parentFragment)requested=parentFragment;
   }catch{}
  }
  open(groups.some(x=>x[0]===requested)?requested:'overview',false);
  if(initialModule&&submenu[group]?.some(([key])=>key===initialModule))openEditor(initialModule);
  f4SaNav.ready=true;
  const canonical=new __f4.globals.URL(__f4.globals.location.href);canonical.searchParams.set('halaman',group+(active?'/'+active:''));canonical.hash='';
   __f4.globals.history.replaceState({...__f4.globals.history.state,f4SaDrawer:false,f4SaRoute:{group,kind:active}},'',canonical.pathname+canonical.search);
  if(__f4.window.parent!==window)__f4.window.parent.postMessage({type:'f4:ready',portal:'superadmin'},__f4.globals.location.origin);
 }catch(e){guard.replaceChildren(el('h2','Akses Portal Superadmin ditolak'),el('p',safe(e)));guard.append(button('Kembali ke Portal Utama',()=>{
   if(__f4.window.parent!==window)__f4.window.parent.postMessage({type:'f4:go-portal',portal:'portal'},__f4.globals.location.origin);
   else __f4.globals.location.href='/';
 },'sa-action'));}
}
__f4.window.addEventListener('message',e=>{
 if(e.origin!==__f4.globals.location.origin||e.source!==__f4.window.parent)return;
 if(e.data?.type==='f4:superadmin-open-section'&&e.data.section!==group)open(e.data.section);
});
boot();
})();

});

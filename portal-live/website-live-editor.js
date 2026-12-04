const designFields=[
  ['primary','Warna utama','color'],['tint','Warna latar aktif','color'],['line','Warna garis','color'],
  ['contentWidth','Lebar konten PC','number',760,1440,1008],['gutter','Margin konten PC','number',8,40,16],
  ['controlRadius','Sudut field','number',4,24,10],['controlHeight','Tinggi field','number',36,56,44],['inputFont','Ukuran teks input','number',13,18,14],
  ['panelRadius','Sudut panel','number',4,28,12],['sideIcon','Ukuran ikon sidebar','number',16,26,18],['sideRow','Tinggi menu sidebar','number',36,56,43],['gridGap','Jarak grid','number',8,32,16]
 ];
const labels={"cash-private":"Keuangan lingkungan (akun)","cash-private-summary":"Kartu saldo dan ringkasan","cash-private-activity":"Aktivitas kas terbaru","cash":"Ringkasan kas publik","banner":"Banner","agenda":"Agenda","arisan":"Arisan","projects":"Projek","stories":"Dokumentasi","chat":"Obrolan"};

const portals={portal:['Portal Utama','/'],bank:['Bank Sampah','/bank-sampah/'],book:['Pembukuan','/pembukuan/'],superadmin:['Superadmin','/superadmin/']};
const pages={portal:[['','Beranda'],['?halaman=kas-warga','Kas warga'],['?halaman=kalender','Kalender'],['?halaman=projek','Projek'],['?halaman=komentar','Obrolan']],bank:[['?halaman=dashboard','Beranda'],['?halaman=setoran','Setoran'],['?halaman=penjualan','Penjualan'],['?halaman=laporan','Laporan'],['?halaman=pribadi','Tabungan']],book:[['','Beranda'],['?halaman=monitor','Iuran'],['?halaman=input','Input'],['?halaman=kas','Batch kas'],['?halaman=laporan','Laporan'],['?halaman=riwayat','Riwayat']],superadmin:[['?halaman=overview','Ringkasan sistem'],['?halaman=accounts','Akun & hak akses'],['?halaman=treasury','Pusat keuangan'],['?halaman=content','Portal Utama']]};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function button(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b}
function select(label,choices,value,onchange){const s=el('select');s.setAttribute('aria-label',label);for(const [key,name] of choices){const o=el('option',name);o.value=key;s.append(o)}s.value=value;s.onchange=()=>onchange(s.value);return s}
export function mountLiveEditor({site,revision,bridge,initialDirty=false}){
 let draft=structuredClone(site),rev=revision,portal='portal',page='',global=false,selected='',dirty=initialDirty,busy=false,closed=false;
 const panel=el('aside',undefined,'f4-live-studio');panel.dataset.f4Persistent='studio';panel.setAttribute('aria-label','Editor website langsung');
 const head=el('div',undefined,'f4-live-head'),controls=el('div',undefined,'f4-live-controls'),fields=el('div',undefined,'f4-live-fields'),notice=el('p','Draf · belum berlaku untuk warga','f4-live-notice');notice.setAttribute('role','status');
 const title=el('strong','Edit website langsung'),minimize=button('Ringkas',()=>{const hidden=panel.toggleAttribute('data-minimized');minimize.textContent=hidden?'Buka editor':'Ringkas'}),exit=button('Tutup',()=>void requestClose());
 head.append(title,minimize,exit);panel.append(head,controls);
 const portalSelect=select('Portal yang diedit',Object.entries(portals).map(([k,v])=>[k,v[0]]),portal,v=>void navigate(v,''));
 const pageSelect=select('Laman',pages[portal],page,v=>void navigate(portal,v));
 const globalLabel=el('label',undefined,'f4-live-check'),globalCheck=el('input');globalCheck.type='checkbox';globalCheck.onchange=()=>{global=globalCheck.checked;render()};globalLabel.append(globalCheck,document.createTextNode(' Terapkan ke semua portal'));
 const mode=select('Bagian yang diedit',[['theme','Desain portal'],['component','Komponen terpilih']],'theme',v=>{if(v==='theme'){selected='';clearOutline()}else if(!selected)selected=visibleComponents()[0]?.dataset.f4StudioComponent||'';render()});
 const picker=el('select');picker.setAttribute('aria-label','Komponen halaman');picker.onchange=()=>{selected=picker.value;render();mark(true)};
 const save=button('Simpan draf',()=>void persist('save')),publish=button('Publikasikan',()=>void persist('publish'));publish.className='f4-live-primary';
 const actions=el('div',undefined,'f4-live-actions');actions.append(save,publish);
 controls.append(portalSelect,pageSelect,globalLabel,mode,picker,notice,fields,actions);
 function status(text,error=false){notice.textContent=text;notice.dataset.error=String(error)}
 function visibleComponents(){return [...document.querySelectorAll('[data-f4-studio-component]')].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden')}
 function clearOutline(){for(const n of document.querySelectorAll('[data-f4-studio-selected]'))n.removeAttribute('data-f4-studio-selected')}
 function mark(scroll=false){clearOutline();const node=visibleComponents().find(n=>n.dataset.f4StudioComponent===selected);if(node){node.setAttribute('data-f4-studio-selected','');if(scroll)node.scrollIntoView({block:'center',behavior:'instant'})}}
 function refreshPicker(){const nodes=visibleComponents(),keys=[...new Set(nodes.map(n=>n.dataset.f4StudioComponent))];picker.replaceChildren();for(const key of keys){const o=el('option',labels[key]||key.replaceAll('-',' '));o.value=key;picker.append(o)}picker.value=selected;picker.hidden=!selected;mark()}
 function syncRouteFields(){portalSelect.value=portal;pageSelect.replaceChildren();for(const [k,l] of pages[portal]){const o=el('option',l);o.value=k;pageSelect.append(o)}pageSelect.value=page}
 function render(){
  if(closed)return;fields.replaceChildren();mode.value=selected?'component':'theme';globalLabel.hidden=!!selected;refreshPicker();
  const scope=global?'global':portal,config=selected?(draft.components?.[selected]||{}):(draft.design?.[scope]||{});
  const heading=el('p',selected?(labels[selected]||selected):global?'Global · desain khusus portal tetap diutamakan':'Hanya '+portals[portal][0],'f4-live-note');fields.append(heading);
  const base=portal==='bank'?['#087c6c','#e3f6f1','#b9e7dc']:portal==='book'?['#7035c9','#eee7ff','#e5dafa']:portal==='superadmin'?['#6650cc','#f1edff','#e4dff4']:['#5145cd','#edebfa','#dcd8f5'];
  const options=selected?[['background','Warna latar','color'],['padding','Padding','number',0,32,0],['radius','Sudut','number',0,32,0]]:designFields;
  for(const [i,[key,label,type,min,max,fallback]] of options.entries()){
   const row=el('div',undefined,'f4-live-field'),input=el('input'),display=el('small'),caption=el('label',label);
   input.type=type==='color'?'color':'range';input.setAttribute('aria-label',label);
   if(type==='number'){input.min=String(min);input.max=String(max);input.step='1'}
   const inherited=!selected&&!global?draft.design?.global?.[key]:undefined,own=config[key],override=!selected&&global&&draft.design?.[portal]?.[key]!==undefined;
   input.value=own??inherited??(type==='color'?(selected?'#ffffff':base[i]):fallback);
   display.textContent=override?'Ditimpa portal':own===undefined?(inherited===undefined?'Bawaan':'Global'):String(own)+(type==='number'?' px':'');
   const reset=button('Reset',()=>{write(key,null);render()});reset.setAttribute('aria-label','Reset '+label);reset.disabled=own===undefined;
   input.oninput=()=>{const val=type==='color'?input.value:Number(input.value);write(key,val);display.textContent=override?'Ditimpa portal':String(val)+(type==='number'?' px':'');reset.disabled=false};
   row.append(caption,display,input,reset);fields.append(row);
  }
  if(selected&&['banner','stories'].includes(selected)){const l=el('label',undefined,'f4-live-check'),c=el('input');c.type='checkbox';c.checked=!config.hidden;c.onchange=()=>write('hidden',c.checked?null:true);l.append(c,document.createTextNode(' Tampilkan bagian'));fields.append(l)}
  fields.append(button('Reset bagian ini',()=>{if(selected)delete draft.components?.[selected];else delete draft.design?.[scope];changed();render()}));
 }
 function changed(){dirty=true;if(bridge.apply(draft))status('Perubahan belum disimpan.');else status('Sesi editor tidak tersedia.',true)}
 function write(key,val){const parent=selected?(draft.components||={}):(draft.design||={}),scope=selected|| (global?'global':portal);parent[scope]||={};if(val===null)delete parent[scope][key];else parent[scope][key]=val;if(!Object.keys(parent[scope]).length)delete parent[scope];changed()}
 function setBusy(value){busy=value;for(const n of [portalSelect,pageSelect,globalCheck,mode,picker,save,publish,exit])n.disabled=value;fields.inert=value}
 async function navigate(key,route){
  if(busy||closed)return;setBusy(true);status('Membuka laman asli…');
  try{if(!await bridge.navigate(portals[key][1]+route))throw Error('Laman belum dapat dibuka. Periksa akses akun.');portal=key;page=route;selected='';clearOutline();syncRouteFields();bridge.apply(draft);render();status(dirty?'Perubahan belum disimpan.':'Draf · belum berlaku untuk warga')}catch(e){syncRouteFields();status(e.message,true)}finally{setBusy(false)}
 }
 async function persist(action){
  if(busy||closed)return;if(action==='publish'&&!window.confirm('Publikasikan perubahan desain ke website aktif?'))return;setBusy(true);
  try{const entry=await bridge.persist(action,draft,rev);rev=entry.revision;draft=structuredClone(entry.draft);dirty=false;bridge.apply(draft);render();status(action==='publish'?'Desain sudah dipublikasikan.':'Draf tersimpan.')}catch(e){status(e.message,true)}finally{setBusy(false)}
 }
 function outside(e){return !panel.contains(e.target)}
 function block(e){if(!outside(e))return;e.preventDefault();e.stopImmediatePropagation()}
 function click(e){if(!outside(e))return;block(e);const component=e.target.closest?.('[data-f4-studio-component]');if(component&&visibleComponents().includes(component)){selected=component.dataset.f4StudioComponent;render();mark();}}
 function keydown(e){if(!outside(e))return;if(['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(e.key)&&!e.target.matches?.('input,select,textarea,button'))return;block(e)}
 function beforeUnload(e){if(dirty){e.preventDefault();e.returnValue=''}}
 const listeners=[['click',click],['dblclick',block],['auxclick',block],['submit',block],['change',block],['input',block],['keydown',keydown],['pointerdown',block]];
 for(const [type,handler] of listeners)window.addEventListener(type,handler,true);
 window.addEventListener('beforeunload',beforeUnload);
 let queued=0;const observer=new MutationObserver(records=>{if(records.every(r=>panel.contains(r.target))||queued)return;queued=requestAnimationFrame(()=>{queued=0;if(!closed)refreshPicker()})});
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-f4-studio-component','hidden']});
 document.body.append(panel);
 async function close(back=true){if(closed)return;closed=true;observer.disconnect();cancelAnimationFrame(queued);clearOutline();for(const [type,handler] of listeners)window.removeEventListener(type,handler,true);window.removeEventListener('beforeunload',beforeUnload);panel.remove();await bridge.finish(back)}
 async function requestClose(){if(busy)return;if(dirty&&!window.confirm('Buang perubahan yang belum disimpan?'))return;await close(true)}
 return {close,async start(){if(!bridge.allowed())throw Error('Akses editor ditolak.');bridge.apply(draft);render();await navigate('portal','')}};
}

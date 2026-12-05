const designFields=[
  ['primary','Warna utama','color'],['tint','Warna latar aktif','color'],['line','Warna garis','color'],
  ['contentWidth','Lebar konten PC','number',760,1440,1008],['gutter','Margin konten PC','number',8,40,16],
  ['controlRadius','Sudut field','number',4,24,10],['controlHeight','Tinggi field','number',36,56,44],['inputFont','Ukuran teks input','number',13,18,14],
  ['panelRadius','Sudut panel','number',4,28,12],['sideIcon','Ukuran ikon sidebar','number',16,26,18],['sideRow','Tinggi menu sidebar','number',36,56,43],['gridGap','Jarak grid','number',8,32,16]
 ];
const labels={"donor-intro":"Identitas donatur","donor-summary":"Ringkasan dana","donor-program":"Program","donor-transaction":"Riwayat keuangan","donor-receipts":"Resi donasi","donor-updates":"Perkembangan","donor-partnership":"Kemitraan","donor-report":"Laporan","donation-hero":"Banner donasi","donation-programs":"Program donasi","donation-form":"Form pengajuan","donation-trust":"Transparansi","bank-public-banner":"Banner publik","bank-public-schedule":"Jadwal penimbangan","bank-public-metrics":"Ringkasan hasil","bank-public-waste":"Jenis sampah","bank-public-guide":"Cara menyetor","bank-public-trend":"Grafik setoran","bank-public-types":"Grafik jenis sampah","bank-member-card":"Kartu anggota","bank-member-balance":"Total saldo anggota","bank-admin-balance":"Ringkasan kas bank sampah","bank-admin-chart":"Grafik setoran","bank-admin-schedule":"Jadwal pengelola","bank-admin-operations":"Aksi pengelola","bank-admin-shortcuts":"Pintasan pengelola","bank-saving-balance":"Saldo tabungan","bank-saving-chart":"Grafik tabungan","bank-saving-history":"Riwayat tabungan","bank-deposit-form":"Form setoran","bank-sale-form":"Form penjualan","bank-report-overview":"Ringkasan laporan","bank-report-controls":"Filter laporan","bank-report-results":"Hasil laporan","book-balance":"Saldo kas lorong","book-actions":"Aksi utama","book-payments":"Pembayaran warga","book-recent":"Transaksi terakhir","book-attention":"Perlu perhatian","book-monitor-panel":"Pantauan iuran","book-input-panel":"Input iuran","book-cash-panel":"Batch kas","book-report-panel":"Laporan","book-history-panel":"Riwayat","sa-overview-metrics":"Ringkasan sistem","sa-overview-menu":"Daftar fitur","sa-accounts-panel":"Data akun","sa-accounts-filters":"Filter akun","cash-private":"Keuangan lingkungan (akun)","cash-private-summary":"Kartu saldo dan ringkasan","cash-private-activity":"Aktivitas kas terbaru","cash":"Ringkasan kas publik","banner":"Banner","agenda":"Agenda","arisan":"Arisan","projects":"Projek","stories":"Dokumentasi","chat":"Obrolan"};

const portals={portal:['Portal Utama','/'],bank:['Bank Sampah','/bank-sampah/'],book:['Pembukuan','/pembukuan/'],superadmin:['Superadmin','/superadmin/'],donasi:['Donasi publik','/donasi/'],donatur:['Dashboard Donatur · simulasi','/donatur/preview/']};
const pages={portal:[['','Beranda'],['?halaman=kas-warga','Kas warga'],['?halaman=kalender','Kalender'],['?halaman=projek','Projek'],['?halaman=komentar','Obrolan']],bank:[['','Beranda'],['?halaman=setoran','Setoran'],['?halaman=penjualan','Penjualan'],['?halaman=laporan','Laporan'],['?halaman=pribadi','Tabungan']],book:[['','Beranda'],['?halaman=monitor','Iuran'],['?halaman=input','Input'],['?halaman=kas','Batch kas'],['?halaman=laporan','Laporan'],['?halaman=riwayat','Riwayat']],superadmin:[['?halaman=overview','Ringkasan sistem'],['?halaman=accounts','Akun & hak akses'],['?halaman=treasury','Pusat keuangan'],['?halaman=content','Portal Utama']],donasi:[['','Program donasi'],['?halaman=form','Form pengajuan']],donatur:[['','Program'],['?halaman=transaction','Keuangan & resi'],['?halaman=update','Perkembangan'],['?halaman=partnership','Kemitraan'],['?halaman=report','Laporan']]};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function button(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b}
function select(label,choices,value,onchange){const s=el('select');s.setAttribute('aria-label',label);for(const [key,name] of choices){const o=el('option',name);o.value=key;s.append(o)}s.value=value;s.onchange=()=>onchange(s.value);return s}
const roleMenus={public:{label:'Publik',scopes:['bankPublic','dockPublic']},warga:{label:'Warga / anggota',scopes:['bankMember','dockWarga']},admin:{label:'Pengelola',scopes:['bankAdmin','dockAdmin']},superadmin:{label:'Superadmin',scopes:['superadmin','book','bankAdmin','dockSuperadmin']},donatur:{label:'Donatur',scopes:['donorDashboard']}};
const memberComponents=['bank-member-balance','bank-saving-balance'];
const homeOrder=['banner','cash','agenda','arisan','projects','stories','chat'];
const portalMenu={label:'Portal Utama',groups:[{label:'Menu',items:[['beranda','Beranda'],['keuangan','Kas Warga'],['kalender','Kalender'],['projek','Projek'],['komentar','Obrolan'],['donasi','Donasi']]},{label:'Lainnya',items:[['dokumentasi','Dokumentasi'],['inventaris','Inventaris']]}]};
function normalizeDonationNav(site){
 const copy=structuredClone(site),keys=portalMenu.groups.flatMap(g=>g.items.map(x=>x[0]));
 if(Array.isArray(copy.nav)&&!copy.nav.some(x=>x.key==='donasi')&&copy.nav.length===keys.length-1){const at=copy.nav.findIndex(x=>x.key==='dokumentasi');copy.nav.splice(at<0?copy.nav.length:at,0,{key:'donasi',label:'',visible:true})}
 return copy;
}
const iconChoices=[['','Bawaan'],['home','Rumah'],['bank','Daur ulang'],['book','Buku kas'],['cash','Dompet'],['cash-out','Tarik tunai'],['calendar','Kalender'],['clock','Riwayat'],['image','Foto'],['inventory','Inventaris'],['project','Projek'],['message','Obrolan'],['meeting','Rapat'],['pay','Pembayaran'],['user','Akun'],['superadmin','Perisai'],['donor','Pendanaan']];
const navScopePortal=key=>key.startsWith('bank')?'bank':key==='book'?'book':key==='superadmin'?'superadmin':key==='donorDashboard'?'donatur':'portal';
const portalMenuScope=key=>key==='bank'?'bankAdmin':key==='book'?'book':key==='superadmin'?'superadmin':key==='donatur'?'donorDashboard':'portal';
const defaultRoute=key=>key==='superadmin'?'?halaman=overview':'';
const deviceNames={all:'Semua perangkat',phone:'HP',tablet:'Tablet',desktop:'PC'};
const deviceMedia=[matchMedia('(min-width: 1024px)'),matchMedia('(min-width: 768px)')];
const actualDevice=()=>deviceMedia[0].matches?'desktop':deviceMedia[1].matches?'tablet':'phone';
export function mountLiveEditor({site,revision,bridge,initialDirty=false,initialMode='theme'}){
 let draft=normalizeDonationNav(site),saved=initialDirty?null:JSON.stringify(normalizeDonationNav(site)),rev=revision,portal='portal',page='',global=false,selected='',section=initialMode,dirty=initialDirty,busy=false,closed=false,preview=false;
 const past=[],future=[];let gesture=null,menuScope='portal',rolePreview='public',roleComponent=memberComponents[0],deviceScope='all',releaseRows=[],releaseDigest='',releaseMessage='',releaseError=false,archiveStatus='',archiveMessage='';const menus={portal:portalMenu,...(bridge.menus?.()||{})};
 function checkpoint(){past.push(structuredClone(draft));if(past.length>100)past.shift();future.length=0;syncHistory()}
 function syncHistory(){undo.disabled=busy||!past.length;redo.disabled=busy||!future.length}
 function travel(from,to){if(busy||!from.length)return;gesture=null;to.push(structuredClone(draft));draft=from.pop();changed();render();syncHistory()}
 const panel=el('aside',undefined,'f4-live-studio');panel.dataset.f4Persistent='studio';panel.dataset.f4PickerSkip='';panel.setAttribute('aria-label','Editor website langsung');
 const head=el('div',undefined,'f4-live-head'),controls=el('div',undefined,'f4-live-controls'),fields=el('div',undefined,'f4-live-fields'),notice=el('p','Draf · belum berlaku untuk warga','f4-live-notice');notice.setAttribute('role','status');
 const title=el('strong','Edit website langsung'),minimize=button('Ringkas',()=>{const hidden=panel.toggleAttribute('data-minimized');minimize.textContent=hidden?'Buka editor':'Ringkas';if(!hidden&&preview){preview=false;panel.removeAttribute('data-preview');previewButton.textContent='Pratinjau bersih';mark()}}),exit=button('Tutup',()=>void requestClose());
 const side=button('Pindah panel',()=>{const left=panel.toggleAttribute('data-left');side.setAttribute('aria-pressed',String(left));side.title=left?'Pindah ke kanan':'Pindah ke kiri'});side.setAttribute('aria-pressed','false');side.title='Pindah ke kiri';
 head.append(title,side,minimize,exit);panel.append(head,controls);
 const portalSelect=select('Portal yang diedit',Object.entries(portals).map(([k,v])=>[k,v[0]]),portal,v=>void navigate(v,defaultRoute(v)));
 const pageSelect=select('Laman',pages[portal],page,v=>void navigate(portal,v));
 const viewport=el('span',undefined,'f4-live-viewport');viewport.setAttribute('aria-label','Ukuran viewport asli');
 const resize=()=>{viewport.textContent=window.innerWidth+' × '+window.innerHeight+' px · '+deviceNames[actualDevice()]+' · viewport asli'};resize();window.addEventListener('resize',resize);
 const deviceChanged=()=>{resize();if(!closed&&section==='component'){gesture=null;render()}};
 for(const media of deviceMedia)media.addEventListener('change',deviceChanged);
 const globalLabel=el('label',undefined,'f4-live-check'),globalCheck=el('input');globalCheck.type='checkbox';globalCheck.onchange=()=>{global=globalCheck.checked;render()};globalLabel.append(globalCheck,document.createTextNode(' Terapkan ke semua portal'));
 const mode=select('Bagian yang diedit',[['theme','Desain portal'],['component','Komponen'],['layout','Susunan beranda'],['menu','Navigasi'],['roles','Pratinjau peran'],['role-components','Komponen anggota'],['donor-theme','Desain Donasi & Donatur'],['settings','Identitas website'],['release','Riwayat publikasi']],'theme',v=>{section=v;inspector.scrollTop=0;if(v==='role-components'){selected=roleComponent;clearOutline()}else if(v!=='component'){selected='';clearOutline()}else if(!selected)selected=editableComponents()[0]?.dataset.f4StudioComponent||'';if(v==='menu'&&navScopePortal(menuScope)!==portal)menuScope=portalMenuScope(portal);render()});
 const layers=el('nav',undefined,'f4-live-layers');layers.setAttribute('aria-label','Struktur komponen');
 const picker=el('select');picker.setAttribute('aria-label','Komponen halaman');picker.className='f4-live-picker';picker.onchange=()=>{selected=picker.value;render();mark(true)};
 const save=button('Simpan draf',()=>void persist('save')),publish=button('Publikasikan',()=>void persist('publish'));publish.className='f4-live-primary';
 const publishArchive=button('Publikasikan & arsipkan',()=>void persist('publish',undefined,true));
 const undo=button('Urungkan',()=>travel(past,future)),redo=button('Ulangi',()=>travel(future,past)),previewButton=button('Pratinjau bersih',()=>{preview=!preview;panel.toggleAttribute('data-preview',preview);previewButton.textContent=preview?'Kembali mengedit':'Pratinjau bersih';if(preview){clearOutline();panel.setAttribute('data-minimized','');minimize.textContent='Buka editor'}else mark()});
 const history=el('div',undefined,'f4-live-actions');history.append(undo,redo,previewButton);
 const actions=el('div',undefined,'f4-live-actions');actions.append(save,publish,publishArchive);
 const toolbar=el('div',undefined,'f4-live-toolbar'),routes=el('div',undefined,'f4-live-routes'),inspector=el('div',undefined,'f4-live-inspector'),footer=el('div',undefined,'f4-live-footer');
 routes.append(portalSelect,pageSelect);toolbar.append(routes,viewport,history,mode);
 inspector.setAttribute('aria-label','Pengaturan editor');inspector.append(globalLabel,layers,picker,fields);
 footer.append(notice,actions);controls.append(toolbar,inspector,footer);syncHistory();
 function status(text,error=false){notice.textContent=text;notice.dataset.error=String(error)}
 function visibleComponents(){return [...document.querySelectorAll('[data-f4-studio-component]')].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden')}
 function editableComponents(){const visible=new Set(visibleComponents());return [...document.querySelectorAll('[data-f4-studio-component]')].filter(n=>visible.has(n)||(['banner','stories'].includes(n.dataset.f4StudioComponent)&&draft.components?.[n.dataset.f4StudioComponent]?.hidden===true&&n.hasAttribute('data-f4-studio-hidden')))}
 function clearOutline(){for(const n of document.querySelectorAll('[data-f4-studio-selected]'))n.removeAttribute('data-f4-studio-selected')}
 function mark(scroll=false){clearOutline();if(preview)return;const node=visibleComponents().find(n=>n.dataset.f4StudioComponent===selected);if(node){node.setAttribute('data-f4-studio-selected','');if(scroll)node.scrollIntoView({block:'center',behavior:'instant'})}}
 let layerSignature='';
 function refreshPicker(){const nodes=editableComponents(),keys=[...new Set(nodes.map(n=>n.dataset.f4StudioComponent))],previous=selected;if(section==='component'&&!keys.includes(selected))selected=keys[0]||'';const signature=JSON.stringify([keys,selected,section,keys.map(k=>draft.components?.[k]?.hidden===true)]);picker.hidden=section!=='component';layers.hidden=section!=='component';if(signature!==layerSignature){layerSignature=signature;picker.replaceChildren();layers.replaceChildren();for(const key of keys){const label=(labels[key]||key.replaceAll('-',' '))+(draft.components?.[key]?.hidden?' · disembunyikan':''),o=el('option',label);o.value=key;picker.append(o);const node=nodes.find(n=>n.dataset.f4StudioComponent===key),depth=node?.parentElement?.closest('[data-f4-studio-component]')?1:0;const b=button(label,()=>{selected=key;section='component';render();mark(true)});b.dataset.depth=String(depth);b.setAttribute('aria-pressed',String(selected===key));layers.append(b)}if(!keys.length)layers.append(el('p','Belum ada komponen terdaftar yang terlihat pada laman ini.','f4-live-note'));picker.value=selected;}mark();return previous!==selected}
 function syncRouteFields(){portalSelect.value=portal;pageSelect.replaceChildren();for(const [k,l] of pages[portal]){const o=el('option',l);o.value=k;pageSelect.append(o)}pageSelect.value=page}
 function render(){
  if(closed)return;fields.replaceChildren();mode.value=section;globalLabel.hidden=section!=='theme';refreshPicker();
  if(section==='release'){renderRelease();return}
  if(section==='layout'){renderLayout();return}
  if(section==='menu'){renderMenu();return}
  if(section==='roles'){renderRolePreview();return}
  if(section==='settings'){renderSettings();return}
  if(section==='donor-theme'){renderDonorTheme();return}
  if(section==='role-components'){selected=roleComponent;fields.append(select('Komponen anggota',memberComponents.map(key=>[key,labels[key]]),roleComponent,v=>{roleComponent=v;selected=v;gesture=null;render()}),el('p','Pengaturan komponen asli Bank Sampah. Halaman akun anggota belum dapat dipratinjau langsung dari sesi Superadmin. Nilai hanya disimpan ke draf sampai dipublikasikan.','f4-live-note'))}
  if(section==='component'&&!selected){fields.append(el('p','Pilih bagian pada halaman atau struktur komponen.','f4-live-note'));return}
  const scope=global?'global':portal,component=selected?(draft.components?.[selected]||{}):null,device=selected?deviceScope:'all';
  const config=selected?(device==='all'?component:component.responsive?.[device]||{}):(draft.design?.[scope]||{});
  if(selected){
   fields.append(select('Perangkat yang diedit',Object.entries(deviceNames),deviceScope,v=>{gesture=null;deviceScope=v;render()}));
   const message=device==='all'?'Nilai dasar berlaku untuk semua perangkat, kecuali pengaturan khusus.':device===actualDevice()?(section==='role-components'?'Pengaturan khusus '+deviceNames[device]+' · tanpa pratinjau langsung.':'Pengaturan khusus '+deviceNames[device]+' · perubahan langsung terlihat.'):'Mengedit '+deviceNames[device]+', tetapi layar saat ini '+deviceNames[actualDevice()]+'. Ubah ukuran jendela untuk melihat hasil asli.';
   fields.append(el('p',message,'f4-live-note'));
  }
  const heading=el('p',selected?(labels[selected]||selected):global?'Global · desain khusus portal tetap diutamakan':'Hanya '+portals[portal][0],'f4-live-note');fields.append(heading);
  const base=portal==='bank'?['#087c6c','#e3f6f1','#b9e7dc']:portal==='book'?['#7035c9','#eee7ff','#e5dafa']:portal==='superadmin'?['#6650cc','#f1edff','#e4dff4']:['#5145cd','#edebfa','#dcd8f5'];
  const node=selected?editableComponents().find(n=>n.dataset.f4StudioComponent===selected):null;
  const computed=node&&(device==='all'||device===actualDevice())?getComputedStyle(node):null,gridComputed=selected==='stories'&&computed&&node.querySelector('#f4g-home-grid')?getComputedStyle(node.querySelector('#f4g-home-grid')):computed;
  const actual=(key,type,min,max)=>{if(!computed)return undefined;if(key==='titleFont'){const title=[...node.querySelectorAll(selected==='agenda'?'.f4-agenda-title,.f4-agenda-preview-title':selected==='projects'?'.f4c-heading h4,.f4-project-card h4':selected==='sa-overview-menu'?'header h3':'.bh-heading h2')].find(n=>n.getClientRects().length);const v=title?Math.round(parseFloat(getComputedStyle(title).fontSize)):NaN;return Number.isFinite(v)&&v>=min&&v<=max?v:undefined}if(key==='workColumns'){const grid=node.querySelector('.sa-work-groups');return grid?getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length:undefined}if(key==='projectColumns'){const track=node.querySelector('#slider-projek');return track?Number(getComputedStyle(track).getPropertyValue('--project-columns'))||undefined:undefined}if(key==='gap'&&['agenda','projects','sa-overview-menu'].includes(selected)){const track=node.querySelector(selected==='sa-overview-menu'?'.sa-work-groups':selected==='agenda'?(actualDevice()==='phone'?'#f4-upcoming-agenda':'#container-rencana'):'#slider-projek');const v=track?parseFloat(getComputedStyle(track).gap):NaN;return Number.isFinite(v)?v:undefined}if(key==='metricFont'){const metric=node.querySelector(selected==='bank-member-balance'?'.f4-bank-member-balance-value':selected==='bank-saving-balance'?'#f4BankSavingsBalance':selected==='book-payments'?'.bh-payment-groups .bh-count strong':selected==='book-balance'?'#bh-balance':selected==='bank-admin-balance'?'#f4BankAppBalance':selected==='cash'?'[data-public-cash-value="saldoRp"]':selected==='cash-private-summary'?'#sisa-saldo':selected==='arisan'?'#arisan-bulan-ini-nama':'.sa-metric-copy strong');const value=metric?Math.round(parseFloat(getComputedStyle(metric).fontSize)):NaN;return Number.isFinite(value)&&value>=min&&value<=max?value:undefined}if(key==='columns'){const columns=gridComputed.gridTemplateColumns.trim().split(/\s+/).length;return columns>=1&&columns<=3?columns:undefined}const property={background:'backgroundColor',padding:'paddingTop',radius:'borderTopLeftRadius',gap:'columnGap'}[key],raw=(key==='gap'?gridComputed:computed)[property];if(type==='number'){const n=Math.round(parseFloat(raw));return Number.isFinite(n)&&n>=min&&n<=max?n:undefined}const match=raw.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);return match?'#'+match.slice(1).map(x=>Number(x).toString(16).padStart(2,'0')).join(''):undefined};
  const options=selected?[...(['agenda','projects'].includes(selected)?[['titleFont','Ukuran judul','number',14,24,selected==='agenda'?15:14],['gap',selected==='agenda'?'Jarak antaragenda':'Jarak antarprojek','number',0,32,selected==='agenda'?0:16]]:[]),...(['book-payments','book-recent','book-attention'].includes(selected)?[['titleFont','Ukuran judul','number',14,24,16]]:[]),...(selected==='book-payments'?[['metricFont','Ukuran angka','number',16,32,24]]:[]),... (memberComponents.includes(selected)?[['metricFont','Ukuran angka','number',24,44,32]]:[]),...(selected==='sa-overview-menu'?[['titleFont','Ukuran judul','number',14,24,18],['gap','Jarak kelompok','number',0,32,16]]:[]),...(selected==='sa-overview-menu'&&device!=='phone'?[['workColumns','Kolom fitur (PC/tablet)','number',1,3,2]]:[]),...(selected==='projects'&&device!=='phone'?[['projectColumns','Card per layar (PC/tablet)','number',1,3,actualDevice()==='tablet'?2:3]]:[]),['background','Warna latar','color'],['padding','Padding','number',0,32,0],['radius','Sudut','number',0,32,0],...(['sa-overview-metrics','book-actions','bank-admin-operations','stories'].includes(selected)?[['columns','Jumlah kolom','number',1,selected==='bank-admin-operations'?2:3,selected==='bank-admin-operations'?2:3],['gap','Jarak grid','number',0,32,selected==='book-actions'?10:12]]:[]),...(['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(selected)?[['metricFont',selected==='arisan'?'Ukuran nama':'Ukuran angka','number',['sa-overview-metrics','arisan'].includes(selected)?16:24,selected==='arisan'?32:selected==='sa-overview-metrics'?36:44,selected==='arisan'?22:selected==='sa-overview-metrics'?22:selected==='book-balance'?36:30]]:[])]:designFields;
  for(const [i,[key,label,type,min,max,fallback]] of options.entries()){
   if(section==='role-components'&&key!=='metricFont')continue;
   const row=el('div',undefined,'f4-live-field'),input=el('input'),display=el('small'),caption=el('label',label);
   input.type=type==='color'?'color':'range';input.setAttribute('aria-label',label);
   if(type==='number'){input.min=String(min);input.max=String(max);input.step='1'}
   const inherited=selected&&device!=='all'?component[key]:!selected&&!global?draft.design?.global?.[key]:undefined,own=config[key],override=selected?device==='all'&&component.responsive?.[actualDevice()]?.[key]!==undefined:global&&draft.design?.[portal]?.[key]!==undefined;
   input.value=own??inherited??(!override?actual(key,type,min,max):undefined)??(type==='color'?(selected?'#ffffff':base[i]):fallback);
   const unit=type==='number'&&!['columns','projectColumns','workColumns'].includes(key)?' px':'';
   const overrideText=selected?'Ditimpa '+deviceNames[actualDevice()]:'Ditimpa portal';
   display.textContent=override?overrideText:own===undefined?(inherited===undefined?'Bawaan':selected?'Nilai dasar':'Global'):String(own)+unit;
   const reset=button('Reset',()=>{write(key,null);render()});reset.setAttribute('aria-label','Reset '+label);reset.disabled=own===undefined;
   input.oninput=()=>{const val=type==='color'?input.value:Number(input.value);if(gesture!==input){checkpoint();gesture=input}write(key,val,false);display.textContent=override?overrideText:String(val)+unit;reset.disabled=false};
   input.onchange=()=>{gesture=null};input.onblur=()=>{gesture=null};row.append(caption,display,input,reset);fields.append(row);
  }
  if(['sa-overview-metrics','book-balance','bank-admin-balance','cash','cash-private-summary','arisan'].includes(selected)){
   const row=el('div',undefined,'f4-live-field'),caption=el('label',selected==='arisan'?'Perataan nama':'Perataan angka'),display=el('small');
   const own=config.metricAlign,inherited=device!=='all'?component.metricAlign:undefined,overridden=device==='all'&&component.responsive?.[actualDevice()]?.metricAlign!==undefined;
   display.textContent=overridden?'Ditimpa '+deviceNames[actualDevice()]:own?'Khusus':inherited?'Nilai dasar':'Bawaan';
   const input=select(selected==='arisan'?'Perataan nama':'Perataan angka',[['','Bawaan / warisan'],['left','Kiri'],['center','Tengah'],['right','Kanan']],own||'',v=>{write('metricAlign',v||null);render()});
   const reset=button('Reset',()=>{write('metricAlign',null);render()});reset.setAttribute('aria-label',selected==='arisan'?'Reset Perataan nama':'Reset Perataan angka');reset.disabled=!own;
   row.append(caption,display,input,reset);fields.append(row);
  }
  if(selected&&device==='all'&&['banner','stories'].includes(selected)){const l=el('label',undefined,'f4-live-check'),c=el('input');c.type='checkbox';c.checked=!config.hidden;c.onchange=()=>write('hidden',c.checked?null:true);l.append(c,document.createTextNode(' Tampilkan bagian'));fields.append(l)}
  fields.append(button('Reset bagian ini',()=>{checkpoint();if(selected){const current=draft.components?.[selected];if(current){if(device==='all'){for(const field of Object.keys(current))if(field!=='responsive')delete current[field]}else if(current.responsive)delete current.responsive[device];pruneComponent(selected)}}else delete draft.design?.[scope];changed();render()}));
 }
 function editText(label,value,callback,max=1200,area=false){
  const field=el('label',undefined,'f4-live-text-field');field.append(el('span',label));const input=el(area?'textarea':'input');input.setAttribute('aria-label',label);input.maxLength=max;input.value=value??'';input.placeholder=label;
  input.oninput=()=>{if(gesture!==input){checkpoint();gesture=input}callback(input.value);changed()};input.onchange=input.onblur=()=>{gesture=null};field.append(input);return field;
 }
 function renderSettings(){
  fields.append(el('h3','Identitas website'),el('p','Judul dan deskripsi berlaku pada Portal Utama. Logo, favicon dan animasi memakai pengaturan website bersama.','f4-live-note'));
  fields.append(editText('Judul website',draft.title,v=>draft.title=v,100),editText('Deskripsi website',draft.description,v=>draft.description=v,300,true));
  const option=(key,v)=>{draft.options||={};if(v===''||v===null)delete draft.options[key];else draft.options[key]=v};
  fields.append(editText('Alamat logo (HTTPS / path)',draft.options?.logo,v=>option('logo',v)),editText('Alamat favicon (HTTPS / path)',draft.options?.favicon,v=>option('favicon',v)));
  const l=el('label',undefined,'f4-live-check'),c=el('input');c.type='checkbox';c.checked=draft.options?.entrance!==false;c.onchange=()=>{checkpoint();option('entrance',c.checked);changed()};l.append(c,document.createTextNode(' Animasi kemunculan halaman'));fields.append(l,button('Reset identitas visual',()=>{checkpoint();delete draft.options;changed();render()}));
 }
 function menuPreview(scope){
  const spec=menus[scope]||portalMenu,original=spec.groups.flatMap(g=>g.items),rows=scope==='portal'?draft.nav:(draft.menus?.[scope]||original.map(([key])=>({key,label:''})));
  const box=el('section',undefined,'f4-live-menu-preview');box.setAttribute('aria-label','Pratinjau '+spec.label);box.dataset.previewScope=scope;
  box.append(el('strong',spec.label));
  for(const group of spec.groups){
   const keys=new Set(group.items.map(([key])=>key)),list=el('ul',undefined,spec.fixed?'f4-live-menu-preview-dock':'f4-live-menu-preview-list');
   if(!spec.fixed)box.append(el('small',group.label));
   for(const item of rows||[]){
    if(!keys.has(item.key)||(scope==='portal'&&item.visible===false&&item.key!=='beranda'))continue;
    const li=el('li');li.dataset.previewKey=item.key;
    const name=group.items.find(([key])=>key===item.key)?.[1]||item.key;
    const icon=bridge.menuIcon?.(item.icon);
    if(icon)li.append(icon);
    li.append(el('span',item.label||name));list.append(li);
   }
   if(spec.fixed)list.style.setProperty('--f4-preview-menu-count',String(Math.max(1,list.children.length)));
   box.append(list);
  }
  return box;
 }
 let donorThemeScope='donatur';
 function renderDonorTheme(){
  fields.append(button('Edit halaman Donasi asli',()=>{section='theme';selected='';void navigate('donasi','')}),button('Edit dashboard Donatur asli (data simulasi)',()=>{section='theme';selected='';void navigate('donatur','')}),el('h3','Desain dashboard Donatur'),select('Modul yang diatur',[['donatur','Dashboard dan pengelolaan donatur']],donorThemeScope,v=>{donorThemeScope=v;render()}));
  fields.append(el('p','Pengaturan ini diterapkan pada halaman asli saat dipublikasikan. Pratinjau di sini hanya contoh token desain, bukan data akun donatur atau seluruh laman asli.','f4-live-note'));
  const defaults={primary:'#5145CD',tint:'#F2F0FF',line:'#E2E5EE',contentWidth:1160,gutter:24,controlRadius:10,controlHeight:44,inputFont:14,panelRadius:14,gridGap:16};
  const scope=donorThemeScope,config=draft.design?.[scope]||{},read=k=>config[k]??draft.design?.global?.[k]??defaults[k];
  const preview=el('section',undefined,'f4-live-menu-preview'),heading=el('strong',scope==='donasi'?'Program donasi':'Program didukung'),caption=el('p','Contoh tampilan warna, sudut dan tombol.'),sample=el('button','Tombol utama');
  sample.type='button';sample.disabled=true;
  const paint=()=>{preview.style.background=read('tint');preview.style.border='1px solid '+read('line');preview.style.borderRadius=read('panelRadius')+'px';preview.style.padding='16px';heading.style.color=read('primary');sample.style.background=read('primary');sample.style.color='white';sample.style.border='0';sample.style.borderRadius=read('controlRadius')+'px';sample.style.minHeight=read('controlHeight')+'px';sample.style.fontSize=read('inputFont')+'px';sample.style.padding='8px 14px'};
  preview.append(heading,caption,sample);paint();fields.append(preview);
  for(const [key,label,type,min,max] of designFields.filter(f=>Object.hasOwn(defaults,f[0]))){
   const wrap=el('label',undefined,'f4-live-field'),input=el('input');input.type=type;input.value=read(key);
   if(type==='number'){input.min=min;input.max=max;input.step='1'}
   wrap.append(el('span',label),input);
   input.onchange=()=>{const val=type==='number'?Number(input.value):input.value;if(type==='number'&&(!Number.isInteger(val)||val<min||val>max)){input.value=read(key);return}checkpoint();draft.design||={};draft.design[scope]||={};draft.design[scope][key]=val;changed();render()};
   fields.append(wrap);
  }
  fields.append(button('Reset desain modul',()=>{checkpoint();if(draft.design)delete draft.design[scope];changed();render()}),button('Edit menu dashboard donatur',()=>{menuScope='donorDashboard';section='menu';render()}));
 }
 function renderRolePreview(){
  fields.append(el('h3','Pratinjau navigasi per peran'),select('Peran pratinjau',Object.entries(roleMenus).map(([key,value])=>[key,value.label]),rolePreview,v=>{rolePreview=v;render()}));
  fields.append(el('p','Skema menu dari draf, bukan halaman akun asli. Ikon bawaan tidak disimulasikan; ikon pilihan ditampilkan. Tidak membuka data pribadi, mengubah login, atau memberikan hak akses.','f4-live-note'));
  if(rolePreview==='warga')fields.append(button('Atur saldo & tabungan anggota',()=>{section='role-components';selected=roleComponent;render()}));
  for(const scope of roleMenus[rolePreview].scopes){if(!menus[scope])continue;fields.append(menuPreview(scope),button('Edit '+menus[scope].label,()=>{menuScope=scope;section='menu';render()}))}
 }
 function renderMenu(){
  const spec=menus[menuScope]||portalMenu;
  const scope=select('Area navigasi',Object.entries(menus).map(([key,item])=>[key,item.label]),menuScope,v=>{menuScope=v;render();const target=navScopePortal(v);if(target!==portal)void navigate(target,defaultRoute(target))});
  fields.append(scope,el('p',spec.fixed?'Posisi dan jumlah menu bawah tetap.':'Urutkan menu dalam kelompoknya. Akses dan tujuan asli tetap dilindungi.','f4-live-note'));
  const expected=navScopePortal(menuScope);if(expected!==portal||['bankPublic','bankMember','dockPublic','dockWarga','dockAdmin'].includes(menuScope))fields.append(el('p','Sebagian menu hanya terlihat pada hak akses yang sesuai. Editor tidak mengganti identitas akun.','f4-live-note'));
  const previewBox=el('div');const refreshPreview=()=>previewBox.replaceChildren(menuPreview(menuScope));refreshPreview();fields.append(el('p','Pratinjau susunan menu dari draf; ikon bawaan tidak disimulasikan.','f4-live-note'),previewBox);
  const original=spec.groups.flatMap(g=>g.items),rows=structuredClone(menuScope==='portal'?draft.nav:(draft.menus?.[menuScope]||original.map(([key])=>({key,label:''}))));
  const update=()=>{if(menuScope==='portal')draft.nav=structuredClone(rows);else{draft.menus||={};draft.menus[menuScope]=structuredClone(rows)}refreshPreview()};
  let offset=0;
  for(const group of spec.groups){
   fields.append(el('h3',group.label));
   for(let j=0;j<group.items.length;j++){
    const i=offset+j,item=rows[i];if(!item)continue;const name=original.find(x=>x[0]===item.key)?.[1]||item.key;
    const row=el('div',undefined,'f4-live-menu-row');row.append(el('strong',name),editText('Nama '+name,item.label,v=>{item.label=v;update()},40));
    row.append(select('Ikon '+name,iconChoices,item.icon||'',v=>{checkpoint();if(v)item.icon=v;else delete item.icon;update();changed()}));
    if(menuScope==='portal'){const l=el('label',undefined,'f4-live-check'),c=el('input');c.type='checkbox';c.checked=item.visible!==false;c.disabled=item.key==='beranda';c.onchange=()=>{checkpoint();item.visible=c.checked;update();changed()};l.append(c,document.createTextNode(' Tampilkan menu'));row.append(l)}
    if(!spec.fixed){const actions=el('div',undefined,'f4-live-actions'),move=d=>{checkpoint();[rows[i],rows[i+d]]=[rows[i+d],rows[i]];update();changed();render()};const up=button('Naik',()=>move(-1)),down=button('Turun',()=>move(1));up.setAttribute('aria-label','Naik '+name);down.setAttribute('aria-label','Turun '+name);up.disabled=j===0;down.disabled=j===group.items.length-1;actions.append(up,down);row.append(actions)}
    fields.append(row);
   }
   offset+=group.items.length;
  }
  fields.append(button('Reset menu',()=>{checkpoint();if(menuScope==='portal')draft.nav=original.map(([key])=>({key,label:'',visible:true}));else delete draft.menus?.[menuScope];changed();render()}));
 }
 function renderLayout(){
  if(portal!=='portal'||page!==''){fields.append(el('p','Susunan yang tersedia saat ini adalah beranda Portal Utama.','f4-live-note'),button('Buka beranda Portal Utama',()=>void navigate('portal','')));return}
  const order=draft.homeOrder||homeOrder;let dragging='';
  fields.append(el('p','Seret bagian untuk mengatur urutan, atau gunakan tombol Naik dan Turun. Data dan fungsi asli tetap terhubung.','f4-live-note'));
  const move=(from,to)=>{if(busy||from===to||from<0||to<0||to>=order.length)return;const next=order.slice();next.splice(to,0,next.splice(from,1)[0]);checkpoint();draft.homeOrder=next;changed();render()};
  for(const [i,key] of order.entries()){
   const row=el('div',undefined,'f4-live-order'),label=el('span',labels[key]||key);
   row.dataset.layoutKey=key;
   const handle=el('span',undefined,'f4-live-drag');handle.draggable=true;handle.title='Seret '+(labels[key]||key);handle.setAttribute('aria-label',handle.title);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   for(const x of [9,15])for(const y of [5,12,19]){const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r','1.6');svg.append(dot)}handle.append(svg);
   handle.ondragstart=e=>{if(busy){e.preventDefault();return}dragging=key;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',key);row.dataset.dragging='true'};
   const clear=()=>{dragging='';for(const n of fields.querySelectorAll('[data-dragging],[data-drop]')){delete n.dataset.dragging;delete n.dataset.drop}};
   handle.ondragend=clear;
   row.ondragover=e=>{if(!dragging||dragging===key)return;e.preventDefault();e.dataTransfer.dropEffect='move';row.dataset.drop='true'};
   row.ondragleave=e=>{if(!row.contains(e.relatedTarget))delete row.dataset.drop};
   row.ondrop=e=>{if(!dragging)return;e.preventDefault();const from=order.indexOf(dragging);clear();move(from,i)};
   const up=button('Naik',()=>move(i,i-1)),down=button('Turun',()=>move(i,i+1));up.setAttribute('aria-label','Naik '+(labels[key]||key));down.setAttribute('aria-label','Turun '+(labels[key]||key));up.disabled=i===0;down.disabled=i===order.length-1;
   row.append(handle,label,up,down);fields.append(row);
  }
  fields.append(button('Reset susunan',()=>{checkpoint();delete draft.homeOrder;changed();render()}))
 }
 function changed(){dirty=saved===null||JSON.stringify(draft)!==saved;if(bridge.apply(draft))status(dirty?'Perubahan belum disimpan.':'Draf tersimpan.');else status('Sesi editor tidak tersedia.',true);syncHistory()}
 function pruneComponent(key){
  const config=draft.components?.[key];if(!config)return;
  if(config.responsive){for(const [device,values] of Object.entries(config.responsive))if(!Object.keys(values).length)delete config.responsive[device];if(!Object.keys(config.responsive).length)delete config.responsive}
  if(!Object.keys(config).length)delete draft.components[key];
 }
 function write(key,val,record=true){if(record){gesture=null;checkpoint()}const parent=selected?(draft.components||={}):(draft.design||={}),scope=selected|| (global?'global':portal);parent[scope]||={};let target=parent[scope];if(selected&&deviceScope!=='all'){target.responsive||={};target.responsive[deviceScope]||={};target=target.responsive[deviceScope]}if(val===null)delete target[key];else target[key]=val;if(selected)pruneComponent(scope);else if(!Object.keys(parent[scope]).length)delete parent[scope];changed()}
 function setBusy(value){busy=value;for(const n of [portalSelect,pageSelect,globalCheck,mode,picker,save,publish,publishArchive,exit,previewButton])n.disabled=value;fields.inert=value;layers.inert=value;syncHistory()}
 async function navigate(key,route){
  if(busy||closed)return;setBusy(true);status('Membuka laman asli…');
  try{if(!await bridge.navigate(portals[key][1]+route))throw Error('Laman belum dapat dibuka. Periksa akses akun.');portal=key;page=route;inspector.scrollTop=0;if(section==='menu'&&navScopePortal(menuScope)!==key)menuScope=portalMenuScope(key);selected=section==='role-components'?roleComponent:section==='component'?editableComponents()[0]?.dataset.f4StudioComponent||'':'';clearOutline();syncRouteFields();bridge.apply(draft);render();status(dirty?'Perubahan belum disimpan.':'Draf · belum berlaku untuk warga')}catch(e){syncRouteFields();status(e.message,true)}finally{setBusy(false)}
 }
 function renderRelease(){
  fields.append(el('h3','Riwayat publikasi'),el('p','Revisi draf: '+rev+'. Pemulihan versi hanya mengubah draf, bukan desain yang sedang terbit.','f4-live-note'));
  fields.append(button('Muat riwayat versi',()=>void loadRelease()),button('Periksa desain publik',()=>void verifyRelease()));
  if(releaseMessage)fields.append(el('p',releaseMessage,'f4-live-note'));
  if(releaseDigest){
   const hash=el('input');hash.readOnly=true;hash.value=releaseDigest;hash.setAttribute('aria-label','SHA-256 desain publik');fields.append(hash);
   fields.append(button('Salin SHA-256',async()=>{try{await navigator.clipboard.writeText(releaseDigest);status('SHA-256 disalin.')}catch{status('Salin SHA-256 dari kolom di atas.',true)}}));
   const github=el('a','Buka pemeriksaan GitHub');github.href='https://github.com/Flamboyan4/flamboyan4.github.io/actions/workflows/website-release-verification.yml';github.target='_blank';github.rel='noopener noreferrer';fields.append(github,el('p','Jalankan Run workflow menggunakan SHA-256 ini. Pemeriksaan tidak mengubah website.','f4-live-note'));
   fields.append(button('Periksa arsip GitHub',()=>void checkArchive()),button('Minta arsip GitHub',()=>void requestArchive()));
   if(archiveMessage){const result=el('p',archiveMessage,'f4-live-note');result.dataset.archiveStatus=archiveStatus;result.setAttribute('role','status');fields.append(result)}
   if(archiveStatus==='verified'){const snapshot=el('a','Buka arsip terverifikasi');snapshot.href='https://github.com/Flamboyan4/flamboyan4.github.io/blob/website-design/'+releaseDigest+'/website-design/published.json';snapshot.target='_blank';snapshot.rel='noopener noreferrer';fields.append(snapshot)}
   const archive=el('a','Arsipkan desain ke GitHub');archive.href='https://github.com/Flamboyan4/flamboyan4.github.io/actions/workflows/website-design-archive.yml';archive.target='_blank';archive.rel='noopener noreferrer';fields.append(archive,el('p','Jalankan Run workflow dari main dengan SHA-256 di atas. Desain publik disimpan sebagai commit pada branch arsip terpisah. Tidak mengubah main, kode halaman, atau data warga.','f4-live-note'));
  }
  const importFields=el('div',undefined,'f4-live-fields');
  const fileLabel=el('label',undefined,'f4-live-text-field'),file=el('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','File arsip desain');fileLabel.append(el('span','File published.json'),file);
  const digestLabel=el('label',undefined,'f4-live-text-field'),digest=el('input');digest.type='text';digest.maxLength=64;digest.autocomplete='off';digest.spellcheck=false;digest.setAttribute('aria-label','SHA-256 arsip');digest.placeholder='64 karakter SHA-256';digestLabel.append(el('span','SHA-256 arsip'),digest);
  importFields.append(el('h3','Impor arsip GitHub'),el('p','Pilih published.json dari branch arsip dan masukkan SHA-256 pada nama branch. Arsip yang valid mengganti draf tersimpan saja; desain publik tetap utuh.','f4-live-note'),fileLabel,digestLabel,button('Impor sebagai draf',()=>void importArchive(file.files?.[0],digest.value)));
  fields.append(importFields);
  for(const item of releaseRows){
   const row=el('div',undefined,'f4-live-release-row');
   row.append(el('strong','v'+item.revision+' · '+({save:'Draf',publish:'Publikasi',restore:'Pemulihan',import:'Impor arsip',unpublish:'Tarik publikasi'}[item.action]||item.action)),el('small',String(item.created_at||'').slice(0,16)));
   const restore=button('Pulihkan v'+item.revision,()=>void persist('restore',item.revision));restore.disabled=item.revision===rev;row.append(restore);fields.append(row);
  }
 }
 async function loadRelease(){
  if(busy||closed||!bridge.history)return;setBusy(true);status('Memuat riwayat…');
  try{const result=await bridge.history();releaseRows=result.versions||[];status(result.entry?.revision===rev?'Riwayat dimuat.':'Revisi server sudah berubah. Muat ulang editor sebelum menyimpan.',result.entry?.revision!==rev);render()}
  catch(e){status(e.message,true)}finally{setBusy(false)}
 }
 async function checkPublic(){
  releaseDigest='';releaseMessage='';archiveStatus='';archiveMessage='';
  try{releaseDigest=await bridge.verify();releaseMessage='Konfigurasi publik cocok dengan versi yang diterbitkan.';releaseError=false}
  catch(e){releaseMessage='Verifikasi publik belum berhasil: '+e.message;releaseError=true}
  status(releaseMessage,releaseError);if(section==='release')render();
 }
 async function verifyRelease(){
  if(busy||closed||!bridge.verify)return;setBusy(true);
  try{await checkPublic()}finally{setBusy(false)}
 }
 async function checkArchive(){
  if(busy||closed||!releaseDigest||!bridge.verifyArchive)return;
  setBusy(true);archiveStatus='';archiveMessage='';status('Memeriksa arsip GitHub…');
  try{
   const result=await bridge.verifyArchive(releaseDigest);
   archiveStatus=result.status;
   archiveMessage=result.status==='verified'?'Arsip GitHub terverifikasi · sesuai desain publik.':'Arsip GitHub belum tersedia atau tidak dapat diakses secara publik.';
  }catch(e){archiveStatus='error';archiveMessage='Verifikasi arsip gagal: '+e.message}
  status(archiveMessage,archiveStatus==='error');render();setBusy(false);
 }
 async function dispatchArchive(){
  archiveStatus='';archiveMessage='';
  try{
   if(!releaseDigest||!bridge.requestArchive)throw Error('Verifikasi publik diperlukan.');
   await bridge.requestArchive(releaseDigest);
   archiveStatus='requested';archiveMessage='Permintaan arsip diterima GitHub. Hasil commit belum terverifikasi.';
  }catch(e){archiveStatus='error';archiveMessage='Arsip belum dikonfirmasi: '+e.message}
  status(archiveMessage,archiveStatus==='error');if(section==='release')render();
 }
 async function requestArchive(){
  if(busy||closed||!releaseDigest)return;
  if(!window.confirm('Kirim permintaan arsip desain publik ke GitHub?'))return;
  setBusy(true);try{await dispatchArchive()}finally{setBusy(false)}
 }
 async function importArchive(file,hash){
  if(busy||closed)return;
  hash=String(hash||'').trim().toLowerCase();
  if(!file||file.size>262144||!(/^[a-f0-9]{64}$/.test(hash))){status('Pilih JSON maksimal 256 KB dan SHA-256 yang valid.',true);return}
  setBusy(true);
  try{
   const value=JSON.parse(await file.text());
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Arsip bukan objek desain.');
   const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(value))));
   const actual=[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
   if(actual!==hash)throw Error('SHA-256 arsip tidak cocok.');
   if(!window.confirm('Impor arsip sebagai draf tersimpan? '+(dirty?'Perubahan belum tersimpan akan diganti. ':'')+'Desain publik tidak berubah.'))return;
   const entry=await bridge.persist('import',value,rev,{archiveDigest:hash});
   rev=entry.revision;draft=normalizeDonationNav(entry.draft);saved=JSON.stringify(draft);dirty=false;gesture=null;past.length=0;future.length=0;
   bridge.apply(draft);releaseRows=[];render();status('Arsip dipulihkan sebagai draf.');
  }catch(e){status('Impor gagal: '+e.message,true)}finally{setBusy(false)}
 }
 async function persist(action,restoreRevision,withArchive=false){
  if(busy||closed)return;
  if(action==='publish'&&!window.confirm(withArchive?'Publikasikan desain ke CMS dan minta arsip GitHub? Desain berlaku bagi warga meskipun pengarsipan gagal.':'Publikasikan desain melalui CMS? Perubahan langsung berlaku bagi warga, bukan commit GitHub.'))return;
  if(action==='restore'&&!window.confirm('Pulihkan v'+restoreRevision+' sebagai draf? '+(dirty?'Perubahan belum tersimpan akan diganti. ':'')+'Desain publik tidak berubah.'))return;
  setBusy(true);
  try{
   const entry=await bridge.persist(action,draft,rev,{restoreRevision});rev=entry.revision;draft=normalizeDonationNav(entry.draft);saved=JSON.stringify(draft);dirty=false;gesture=null;
   if(action==='restore'){past.length=0;future.length=0}
   bridge.apply(draft);releaseRows=[];render();
   if(action==='publish'){status('Publikasi tersimpan. Memeriksa konfigurasi publik…');if(bridge.verify){await checkPublic();if(withArchive&&releaseDigest){section='release';selected='';clearOutline();await dispatchArchive();status('Publikasi berhasil. '+archiveMessage,archiveStatus==='error')}else if(withArchive){section='release';selected='';render();status('Publikasi tersimpan, tetapi verifikasi publik gagal. Arsip tidak diminta.',true)}}else status('Publikasi tersimpan; verifikasi publik belum tersedia.',true)}
   else status(action==='restore'?'Versi dipulihkan sebagai draf.':'Draf tersimpan.');
  }catch(e){status(e.message,true)}finally{setBusy(false)}
 }
 function outside(e){return !panel.contains(e.target)}
 function block(e){if(!outside(e))return;e.preventDefault();e.stopImmediatePropagation()}
 function click(e){if(!outside(e))return;block(e);if(preview||busy)return;const component=e.target.closest?.('[data-f4-studio-component]');if(component&&visibleComponents().includes(component)){section='component';selected=component.dataset.f4StudioComponent;render();mark();}}
 function keydown(e){if(!outside(e))return;if(['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(e.key)&&!e.target.matches?.('input,select,textarea,button'))return;block(e)}
 function beforeUnload(e){if(dirty){e.preventDefault();e.returnValue=''}}
 const listeners=[['click',click],['dblclick',block],['auxclick',block],['submit',block],['change',block],['input',block],['keydown',keydown],['pointerdown',block]];
 for(const [type,handler] of listeners)window.addEventListener(type,handler,true);
 window.addEventListener('beforeunload',beforeUnload);
 let queued=0;const observer=new MutationObserver(records=>{if(records.every(r=>panel.contains(r.target))||queued)return;queued=requestAnimationFrame(()=>{queued=0;if(!closed&&!busy&&refreshPicker()){gesture=null;render()}})});
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-f4-studio-component','hidden']});
 document.body.append(panel);
 async function close(back=true){if(closed)return;closed=true;observer.disconnect();cancelAnimationFrame(queued);clearOutline();for(const [type,handler] of listeners)window.removeEventListener(type,handler,true);window.removeEventListener('beforeunload',beforeUnload);window.removeEventListener('resize',resize);for(const media of deviceMedia)media.removeEventListener('change',deviceChanged);panel.remove();await bridge.finish(back)}
 async function requestClose(){if(busy)return;if(dirty&&!window.confirm('Buang perubahan yang belum disimpan?'))return;await close(true)}
 return {close,async start(){if(!bridge.allowed())throw Error('Akses editor ditolak.');bridge.apply(draft);render();const key=['layout','menu','settings'].includes(initialMode)?'portal':bridge.current()==='superadmin'?'superadmin':'portal';await navigate(key,key==='superadmin'?'?halaman=overview':'')}};
}

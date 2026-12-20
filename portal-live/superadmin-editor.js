/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/superadmin-editor.js",function(__f4){


/* Editor Superadmin — edit data asli (bukan dashboard ringkasan / data contoh). */
(()=>{
'use strict';
const page=__f4.globals.document.getElementById('f4-account-page'),resident=__f4.globals.document.getElementById('f4-warga-panel');
if(!page)return;
const main=page.querySelector('main'),side=page.querySelector('aside');
const base='https://api.flamboyan4.web.id/api/v2/admin/content/';
const types={
 arisan:{label:'Jadwal Arisan',section:'portal',columns:[['period_on','Tanggal pelaksanaan','date',true],['host_name','Tuan rumah dan nomor rumah','text',true],['status','Status','text']]},
 jersey:{label:'Pesanan Jersey',section:'portal',columns:[['group_key','Kelompok pemesan','text',true],['package_type','Jenis pesanan','text',true],['resident','Nama dan rumah','text',true],['sort_order','Nomor urut','number'],['sleeves','Lengan','text'],['size','Ukuran','text'],['back_name','Nama Punggung','text'],['back_number','Nomor Punggung','text'],['nominal_rp','Harga (Rp)','number'],['payment_status','Status pembayaran','text'],['method','Metode','text']]},
 projects:{label:'Project Card',section:'portal',columns:[['title','Nama projek','text',true],['description','Deskripsi','textarea'],['image_ref','Foto / gambar Google Drive','url'],['target_url','Link tujuan / #bagian','text'],['project_kind','Jenis proyek','projectKind',true],['fund_source','Kategori kas terkait','text'],['fund_target_rp','Target dana (Rp)','number'],['linked_key','Portal / modul terhubung','projectModule'],['display_source','Sumber data kartu','projectDisplay'],['photo_source','Sumber foto','projectPhoto'],['display_fields','Data yang ditampilkan','projectFields'],['finance_source','Sumber keuangan','projectFinance'],['sort_order','Urutan','number'],['active','Aktif','boolean']]},
 agenda:{label:'Rencana Kegiatan',section:'portal',columns:[['title','Nama kegiatan','text',true],['starts_on','Tanggal kegiatan','date'],['ends_on','Tanggal selesai','date'],['event_time','Jam kegiatan (WIB)','time'],['location','Lokasi','text'],['description','Deskripsi','textarea'],['status','Status kegiatan','text'],['visibility','Tampilkan ke publik','visibility'],['sort_order','Urutan','number']]},
 documentation:{label:'Dokumentasi',section:'portal',columns:[['title','Judul dokumentasi','text',true],['event_on','Tanggal','date'],['description','Deskripsi','textarea'],['drive_url','Tautan album/folder Google Drive (foto dan video)','url'],['category','Kategori dokumentasi','category'],['sort_order','Urutan','number'],['visibility','Akses','visibility'],['active','Aktif','boolean']]},
 inventory:{label:'Inventaris',section:'portal',columns:[['name','Nama barang','text',true],['quantity','Jumlah','number'],['unit','Satuan','text'],['description','Kondisi, lokasi dan keterangan barang','textarea'],['category','Kategori barang','text'],['photo_ref','Tautan foto barang (Google Drive)','url'],['visibility','Akses','visibility']]},
 banners:{label:'Banner Slider',section:'portal',columns:[['title','Judul banner','text'],['image_ref','URL gambar Google Drive','url',true],['target_url','URL tujuan atau #bagian','text'],['sort_order','Urutan tampil','number'],['active','Aktif','boolean']]},
 meetings:{label:'Hasil Rapat',section:'portal',columns:[['title','Judul rapat','text',true],['meeting_on','Tanggal rapat','date'],['summary','Ringkasan rapat','textarea'],['document_ref','URL hasil rapat Google Docs / Drive','url'],['visibility','Akses','visibility']]},
 tariffs:{label:'Tarif Iuran',section:'book',key:'contribution_type',columns:[['contribution_type','Jenis Iuran','readonly'],['amount_rp','Tarif / iuran (Rp)','number',true]]},
 settings:{label:'Aturan Tanggal',section:'book',key:'setting_key',columns:[['setting_key','Aturan','readonly'],['setting_value','Tanggal (1–31)','number',true],['description','Keterangan','readonly']]},
 bank_progress:{label:'Kegiatan Bank Sampah',section:'bank',columns:[]},
 bank_albums:{label:'Dokumentasi Bank Sampah',section:'bank',columns:[]},
 bank_inventory:{label:'Inventaris Bank Sampah',section:'bank',columns:[]},
 obligations:{label:'Kewajiban Iuran',section:'book',key:'payer_id',columns:[['nama','Nama warga','readonly'],['rumah','Rumah','readonly'],['qty_iuran_bulanan','Iuran bulanan (x)','number',true],['qty_kebersihan','Kebersihan (x)','number',true],['qty_kas_lorong','Kas lorong (x)','number',true],['qty_arisan','Arisan (x)','number',true]]}
};

/* Jersey transitional storage in the existing D1 method field. This is a
   structured amount, not a new backend column or a new transaction record. */
const JERSEY_PAY_TAG=/\s*\[F4BAYAR:(\d{1,12})\]/g;
const JERSEY_SPLIT_TAG=/\s*\[F4SPLIT:(\d{1,12}):(\d{1,12})\]/g;
function plainJerseyMethod(value){return (0,__f4.globals.String)(value||'').replace(JERSEY_PAY_TAG,'').replace(JERSEY_SPLIT_TAG,'').trim()}
function jerseySplitExact(row){
 const tagged=[...(0,__f4.globals.String)(row?.method||'').matchAll(/\[F4SPLIT:(\d{1,12}):(\d{1,12})\]/g)];
 if(!tagged.length)return null;
 return {qris:(0,__f4.globals.Number)(tagged[tagged.length-1][1]),cash:(0,__f4.globals.Number)(tagged[tagged.length-1][2])};
}
function jerseyMethodKind(value){
 const method=plainJerseyMethod(value).toLowerCase();
 if(!method)return '';
 const qr=/(^|[^a-z])(qris|qr[ -]?code|qr)(?=$|[^a-z])/.test(method);
 const cash=/(^|[^a-z])(cash|tunai|kontan)(?=$|[^a-z])/.test(method);
 if(qr&&cash)return 'Campuran';
 if(qr)return 'QRIS';
 if(cash)return 'Cash';
 return 'Lainnya';
}
function jerseyMethodNote(value,kind){
 const method=plainJerseyMethod(value);
 if(!method)return '';
 if(kind==='Lainnya')return method;
 const leading=kind==='Campuran'?/^(?:qris\s*(?:\+|dan|&)\s*(?:cash|tunai)|(?:cash|tunai)\s*(?:\+|dan|&)\s*qris)/i:
  kind==='QRIS'?/^(?:qris|qr[ -]?code|qr)/i:/^(?:cash|tunai|kontan)/i;
 return method.replace(leading,'').replace(/^[\s:;|,./+–—-]+/,'').trim();
}
function paidJerseyExact(row){
 const tags=[...(0,__f4.globals.String)(row?.method||'').matchAll(/\[F4BAYAR:(\d{1,12})\]/g)];
 return tags.length?(0,__f4.globals.Number)(tags[tags.length-1][1]):null;
}
function paidJerseyAmount(row){
 const exact=paidJerseyExact(row);if(exact!==null)return exact;
 const price=__f4.globals.Math.max(0,(0,__f4.globals.Number)(row?.nominal_rp)||0);
 const st=(0,__f4.globals.String)(row?.payment_status||'').toLowerCase();
 if(st.includes('lunas')&&!/\b(belum|blm|tidak|non)\s*lunas\b/.test(st))return price;
 if(!/dp|cicil/.test(st))return 0;
 const m=st.match(/(?:rp\s*)?(\d[\d.,]*)/i);
 if(!m)return 0;
 let sum=(0,__f4.globals.Number)(m[1].replace(/[.,]/g,''));
 if(sum>0&&sum<1000)sum*=1000;
 return __f4.globals.Number.isFinite(sum)?sum:0;
}
function jerseyBackParts(row){
 const ownName=(0,__f4.globals.String)(row?.back_name??'').trim(),ownNumber=(0,__f4.globals.String)(row?.back_number??'').trim();
 if(row?.back_name!=null||row?.back_number!=null)return {name:ownName,number:ownNumber};
 const old=(0,__f4.globals.String)(row?.printed_name||'').trim();
 if(!old||/^\(?tanpa\s+nama\s*(?:\/\s*(?:no|nomor))?\)?$/i.test(old))return {name:'',number:''};
 const numberOnly=old.match(/^(\d{1,3})\s*\(\s*tanpa\s+nama\s*\)$/i);
 if(numberOnly)return {name:'',number:numberOnly[1]};
 const trailing=old.match(/^(.+?)\s+(\d{1,3})$/);
 if(trailing)return {name:trailing[1].trim(),number:trailing[2]};
 return {name:old,number:''};
}
const jerseyRp=value=>'Rp '+((0,__f4.globals.Number)(value)||0).toLocaleString('id-ID');
const jerseyPackageLabel=value=>value==='atasan'?'Atasan saja':value==='set'?'Atasan + Celana':'Belum ditentukan';
/* Summary for the existing Jersey data, shared by Superadmin and print.
   Only explicit [F4BAYAR] amounts can be assigned to a payment channel.
   Historical status-derived amounts remain unclassified by payment method. */
function jerseyPaymentSummary(rows){
 const total={lunas:0,belumLunas:0,dp:0,belumBayar:0,hargaBelumAda:0,
  qris:0,cash:0,belumDirinci:0,nominalLama:0,perluRinci:0,danaMasuk:0,
  rincianBelumJelas:[]};
 for(const row of rows||[]){
  const price=__f4.globals.Math.max(0,(0,__f4.globals.Number)(row.nominal_rp)||0);
  const paid=__f4.globals.Math.max(0,paidJerseyAmount(row));
  const exact=paidJerseyExact(row);
  if(price>0&&paid>=price)total.lunas++;
  else{
   total.belumLunas++;
   if(price===0)total.hargaBelumAda++;
   if(paid>0)total.dp++;else total.belumBayar++;
  }
  total.danaMasuk+=paid;
  if(exact===null){
   // Includes legacy "Lunas" amounts derived from nominal_rp and old DP statuses.
   total.nominalLama+=paid;
   total.belumDirinci+=paid;
   if(paid>0)total.rincianBelumJelas.push({row,amount:paid,
    reason:'Nilai dihitung dari status lama; uang diterima dan metode belum dikonfirmasi.'});
   continue;
  }
  const split=jerseySplitExact(row);
  if(split){
   if(__f4.globals.Number.isSafeInteger(split.qris)&&__f4.globals.Number.isSafeInteger(split.cash)&&split.qris>=0&&split.cash>=0&&split.qris+split.cash===exact){
    total.qris+=split.qris;total.cash+=split.cash;
   }else{
    total.belumDirinci+=paid;total.perluRinci+=paid;
    if(paid>0)total.rincianBelumJelas.push({row,amount:paid,
     reason:'Rincian QRIS dan Cash tidak sesuai total uang diterima.'});
   }
   continue;
  }
  const kind=jerseyMethodKind(row.method);
  if(kind==='QRIS')total.qris+=paid;
  else if(kind==='Cash')total.cash+=paid;
  else{
   total.belumDirinci+=paid;total.perluRinci+=paid;
   if(paid>0)total.rincianBelumJelas.push({row,amount:paid,
    reason:kind==='Campuran'?'Pembayaran campuran belum memiliki pembagian nominal QRIS/Cash.':
     kind==='Lainnya'?'Metode lain belum dimasukkan ke kelompok QRIS atau Cash.':
     'Nominal sudah dicatat, tetapi metode pembayarannya belum diisi.'});
  }
 }
 return total;
}


const categories={
 portal:[['projects','Project Card'],['agenda','Rencana Kegiatan'],['documentation','Dokumentasi'],['inventory','Inventaris'],['banners','Banner Slider'],['meetings','Hasil Rapat'],['arisan','Jadwal Arisan'],['jersey','Pesanan Jersey']],
 bank:[['bank_progress','Kegiatan'],['bank_albums','Dokumentasi'],['bank_inventory','Inventaris']],
 book:[['residents','Data Warga & Rumah'],['obligations','Kewajiban Iuran'],['tariffs','Tarif Iuran'],['settings','Aturan Tanggal']]
};
let active='',records=[],filter='',requestSerial=0,editing=false,lastSavedJerseyId=null,showZeroObligations=false;
const node=(tag,text,cls)=>{const n=__f4.globals.document.createElement(tag);if(text!==__f4.globals.undefined)n.textContent=(0,__f4.globals.String)(text??'');if(cls)n.className=cls;return n};
function btn(text,fn,cls='f4-admin-btn'){const short={'Simpan Perubahan':'Simpan','Simpan Pembayar':'Simpan','Cetak Laporan Jersey':'Cetak PDF','Buka tautan media':'Buka media','Buka Tabel Jersey Lama':'Tabel jersey','Buka Tabel Pesanan':'Pesanan','Buka Tabel Kontribusi':'Kontribusi','Tambah Pesanan':'Tambah','Tambah Warga/TPQ':'Tambah','Kelola Pesanan':'Pesanan','Kelola Kontribusi':'Kontribusi','Kelola Jersey':'Jersey'}[text]||text;const b=node('button',short,cls);b.type='button';b.onclick=fn;if(short!==text){b.title=text;b.setAttribute('aria-label',text)}return b;}
/* Only real SVG paths are used for controls, never + or arrow characters. */
function btnIcon(text,icon,fn,cls='f4-admin-btn'){
 const button=btn(icon==='plus'?'Tambah':text,fn,cls);
 if(icon==='plus'&&text!=='Tambah'){button.title=text;button.setAttribute('aria-label',text)}
 const paths={plus:['M12 5v14','M5 12h14'],'arrow-left':['m12 19-7-7 7-7','M5 12h14'],print:['M6 9V3h12v6','M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2','M6 15h12v6H6z']};
 const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','17');svg.setAttribute('height','17');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
 svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');
 svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 for(const d of (paths[icon]||[])){const path=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);svg.append(path)}
 if(!svg.childElementCount)throw (0,__f4.globals.Error)('Unknown Superadmin icon');
 button.classList.add('f4-admin-icon-label');const caption=node('span',button.textContent,'f4-admin-button-caption');button.replaceChildren(svg,caption);return button;
}
function inContext(){return __f4.globals.document.body.classList.contains('role-superadmin')}
function gotoOriginal(){if(__f4.window.f4SuperadminNavigate)__f4.window.f4SuperadminNavigate('overview');else __f4.window.openManagementHub?.();}
function nav(kind){
 if(kind==='residents'){if(!__f4.window.f4SuperadminNavigate)page.hidden=true;__f4.window.openWarga?.();return}
 __f4.window.openSuperadminEditor(kind);
}
function sideMenu(){
 const tab=types[active]?.section||'portal',group=categories[tab];
 // Within the dedicated fourth portal the native five-item Superadmin sidebar
 // owns all navigation. Never overwrite it with the legacy 4-item management UI.
 if(__f4.window.f4SuperadminNavigate&&__f4.window.f4RenderManagementSidebar){
   __f4.window.f4RenderManagementSidebar(tab);
   return;
 }
 __f4.globals.document.body.classList.remove('f4-manage-book','f4-manage-portal','f4-manage-bank');
 __f4.globals.document.body.classList.add(tab==='book'?'f4-manage-book':'f4-manage-portal');
 // Keep the four Superadmin root links and page title above the active sub-menu.
 if(typeof __f4.window.f4RenderManagementSidebar==='function')
   __f4.window.f4RenderManagementSidebar(tab==='book'?'book':'portal');
 else side.replaceChildren(node('strong','Pengelolaan Superadmin','f4-work-brand'));
 const subheading=node('strong',tab==='book'?'Kelola Pembukuan':'Kelola Portal Utama','f4-work-brand f4-submenu-heading');
 side.append(subheading);
 for(const [id,label] of group)side.append(btn(label,()=>nav(id),id===active?'f4-admin-nav active':'f4-admin-nav'));
 side.append(btnIcon('Menu Pengelolaan','arrow-left',gotoOriginal,'f4-admin-nav'));
}
async function send(url,options={}){
 const res=await (0,__f4.globals.fetch)(url,{credentials:'include',cache:'no-store',...options});
 const d=await res.json().catch(()=>({error:'Respons API tidak dapat dibaca'}));
 if(!res.ok||d.ok===false)throw (0,__f4.globals.Error)(d.error||'HTTP '+res.status);
 return d;
}

// Dialog HTML milik website, tidak menggunakan window.confirm() yang dapat diblokir browser.
// One shared confirmation component for account, treasury and content actions.
async function f4ContentDialog(title,description,acceptLabel='Ya, Hapus',danger=true,hasCancel=true){
 const dialog=__f4.window.f4UiDialog;
 if(!dialog)return false;
 if(!hasCancel){await dialog.alert(description,{title,okText:acceptLabel,danger});return true}
 return dialog.confirm(description,{title,okText:acceptLabel,danger});
}
function isLegacyJerseyProject(record){
 return (0,__f4.globals.String)(record?.linked_key||'')==='jersey'||(!record?.linked_key&&/^(pemesanan\s*)?jersey$/i.test((0,__f4.globals.String)(record?.title||'').trim()));
}
function deletionActions(record,kind=active){
 const wrap=node('span',__f4.globals.undefined,'f4-admin-action-set');
 wrap.append(btn('Edit',()=>showForm(record)));
 if(kind==='projects'&&isLegacyJerseyProject(record)){
  wrap.append(btn('Kelola Jersey',()=>__f4.window.openSuperadminEditor?.('jersey'),'f4-admin-btn f4-admin-primary'));
 }else if(kind==='projects'&&['pesanan','penggalangan'].includes(record.project_kind)){
  wrap.append(btn(record.project_kind==='pesanan'?'Kelola Pesanan':'Kelola Kontribusi',
   ()=>__f4.window.F4ProjectModule?.open(record),'f4-admin-btn f4-admin-primary'));
 }
 if(!(kind==='projects'&&(0,__f4.globals.Number)(record.active)===0)){
  const del=btn(kind==='projects'?'Arsipkan':'Hapus',()=>removeContentRecord(record,kind,del),'f4-admin-btn f4-admin-danger');
  wrap.append(del);
 }
 return wrap;
}
async function removeContentRecord(record,kind,button){
 if(!inContext())return;
 const scope=kind.startsWith('bank_')?kind:record._f4_bank_kind;
 const bankType=scope==='bank_albums'?'albums':scope==='bank_inventory'?'inventory':scope==='bank_progress'?'progress':null;
 const label=(0,__f4.globals.String)(record.title||record.name||record.resident||record.host_name||record.id||'konten');
 const archived=bankType==='inventory'||kind==='projects';
 if(button.disabled)return;
 button.disabled=true;
 const approved=await f4ContentDialog(
  archived?(kind==='projects'?'Arsipkan proyek?':'Arsipkan inventaris?'):'Hapus konten ini?',
  '"'+label+'"\n\n'+(archived?'Kartu proyek tidak lagi tampil, tetapi daftar pesanan, dana, dan riwayat tetap tersimpan.':
  'Konten akan dihapus permanen, salinan data sebelum penghapusan tercatat di audit.'),
  archived?'Arsipkan':'Ya, Hapus');
 if(!approved){button.disabled=false;return}
 button.setAttribute('aria-busy','true');
 try{
  const url=bankType?bankApi+bankType+'/delete':base+kind;
  const payload=bankType?{id:record.id}:{action:'delete',id:record.id};
  await send(url,{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(payload)});
  if(kind.startsWith('bank_'))await openBankAdminEditor(kind);
  else await __f4.window.openSuperadminEditor(kind);
 }catch(error){
  button.disabled=false;button.removeAttribute('aria-busy');
  await f4ContentDialog('Penghapusan gagal','Konten belum dihapus. '+error.message,'Tutup',false,false);
 }
}
function header(label,description){
 adminFormPopup?.close(true);
 const def=types[active];
 const category=def?.section==='bank'?'Bank Sampah':def?.section==='portal'?'Portal Utama':'Data & Aturan';
 if(typeof __f4.window.f4SuperadminResetWorkspace==='function'){
  __f4.window.f4SuperadminResetWorkspace(category);
 }else{
  __f4.window.f4SuperadminRememberTabScroll?.();
  main.replaceChildren();
  const h=node('header',__f4.globals.undefined,'f4-work-heading');
  h.append(node('h2',category));main.append(h);
  __f4.window.f4SuperadminRenderTabs?.();
 }
 if(editing&&/^(Tambah|Edit)\b/.test(label))main.append(node('h3',label.replace('Project Card','Projek').replace('Banner Slider','Banner'),'sa-editor-title'));
 // Nama modul sudah ditampilkan oleh tab aktif; jangan ulangi
 // judul dan deskripsi di bawah navigasi pada semua editor Superadmin.
}
/* Explicit field rows: short values share a row; long text spans the available width. */
function arrangeAdminFields(grid,rows){
 const fields=new __f4.globals.Map([...grid.children].map(w=>[w.querySelector('[name]')?.name,w]));
 grid.dataset.saLayout='rows';
 for(const spec of rows){
  const row=node('div',__f4.globals.undefined,'sa-form-row');
  for(const entry of spec){
   const [key,weight]=__f4.globals.Array.isArray(entry)?entry:[entry,1];
   const field=fields.get(key);if(!field)continue;
   field.style.flexGrow=(0,__f4.globals.String)(weight);row.append(field);fields.delete(key);
  }
  if(row.childElementCount)grid.append(row);
 }
 for(const field of fields.values()){const row=node('div',__f4.globals.undefined,'sa-form-row');row.append(field);grid.append(row);}
}
const OBLIGATION_KEYS=['qty_iuran_bulanan','qty_kebersihan','qty_kas_lorong','qty_arisan'];
function f4ObligationActionIcon(kind,handler){
 const dangerous=kind==='hapus';
 const action=btn('',handler,'f4-obligation-icon-btn'+(dangerous?' f4-obligation-icon-danger':''));
 const label=dangerous?'Hentikan kewajiban untuk pembayaran belum dicatat':'Edit kewajiban';
 action.title=label;action.setAttribute('aria-label',label);
 const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','16');svg.setAttribute('height','16');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
 svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
 const paths=dangerous?['M3 6h18','M8 6V4h8v2','M5 6l1 14h12l1-14','M10 10v6','M14 10v6']:
   ['M12 20h9','M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4 10.5-10.5z'];
 for(const d of paths){const path=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);svg.append(path);}
 action.append(svg);return action;
}
const obligationActive=r=>OBLIGATION_KEYS.some(k=>(0,__f4.globals.Number)(r?.[k]||0)>0);
async function removeObligation(record){
 if(active!=='obligations'||!record?.payer_id||!obligationActive(record))return;
 const agreed=await f4ContentDialog('Hentikan kewajiban?',
   'Kewajiban '+(0,__f4.globals.String)(record.nama||'')+' ('+(0,__f4.globals.String)(record.rumah||'')+') dihentikan untuk pembayaran yang BELUM dicatat. Pembayaran yang sudah masuk tidak diubah.',
   'Ya, Hentikan',true,true);
 if(!agreed)return;
 try{
   await send(base+'obligations',{method:'POST',headers:{'Content-Type':'application/json'},
     body:__f4.globals.JSON.stringify({action:'save',payer_id:record.payer_id,
       qty_iuran_bulanan:0,qty_kebersihan:0,qty_kas_lorong:0,qty_arisan:0})});
   const refreshed=await fetchData('obligations');
   const saved=refreshed.find(x=>(0,__f4.globals.String)(x.payer_id)===(0,__f4.globals.String)(record.payer_id));
   if(!saved||OBLIGATION_KEYS.some(k=>(0,__f4.globals.Number)(saved[k])!==0))
     throw (0,__f4.globals.Error)('Kewajiban belum terverifikasi dari D1. Periksa dahulu sebelum mencoba lagi.');
   records=refreshed;viewList();
   const info=main.querySelector('.f4-admin-note');
   if(info)info.textContent='Kewajiban '+(0,__f4.globals.String)(record.nama||'')+' dihentikan untuk pembayaran yang belum dicatat. Riwayat tetap.';
 }catch(error){await f4ContentDialog('Belum dapat mengubah kewajiban',error.message,'Tutup',false,false)}
}
function f4ObligationControl(key,title,{type='number',value='0',required=true}={}){
 const wrap=node('label',__f4.globals.undefined,'f4-obligation-field');
 wrap.append(node('span',title));
 const field=node(type==='select'?'select':'input');
 field.name=key;field.required=required;
 if(type!=='select'){
   field.type=type;field.value=value;
   if(type==='number'){field.min='0';field.max='100';field.step='1';field.inputMode='numeric';}
   if(type==='text'){field.maxLength=160;field.placeholder='Nama warga / TPQ';}
 }
 wrap.append(field);return {wrap,field};
}
async function showAddObligationPayer(){
 if(active!=='obligations'||!inContext()||adminFormPopup||meetingPopupClose)return;
 const serial=requestSerial;
 editing=true;
 const form=node('form',__f4.globals.undefined,'f4-admin-editor f4-obligation-form');form.noValidate=true;
 const popup=mountAdminFormPopup(form,'Tambah Pembayar',{onClose:()=>{editing=false}});if(!popup){editing=false;return}
 const identity=node('div',__f4.globals.undefined,'f4-obligation-identity');
 const {wrap:houseWrap,field:house}=f4ObligationControl('household_id','Rumah',{type:'select'});
 house.append(new __f4.globals.Option('Memuat rumah…',''));
 const {wrap:nameWrap,field:name}=f4ObligationControl('nama','Nama pembayar',{type:'text',value:''});
 identity.append(houseWrap,nameWrap);form.append(identity);
 const noteWrap=node('label',__f4.globals.undefined,'f4-obligation-field f4-obligation-note');
 noteWrap.append(node('span','Keterangan (opsional)'));
 const payerNote=node('input');payerNote.name='keterangan';payerNote.type='text';
 payerNote.maxLength=500;payerNote.placeholder='Contoh: Iuran kebersihan TPQ';
 noteWrap.append(payerNote);form.append(noteWrap);
 const amountHead=node('div',__f4.globals.undefined,'f4-obligation-section-title');
 amountHead.append(node('strong','Kewajiban / bulan'),node('span','Isi 0 jika tidak ikut'));
 form.append(amountHead);
 const quantityGrid=node('div',__f4.globals.undefined,'f4-obligation-amounts');
 const labels=[['qty_iuran_bulanan','Bulanan'],['qty_kebersihan','Kebersihan'],['qty_kas_lorong','Kas Lorong'],['qty_arisan','Arisan']];
 const amounts=labels.map(([key,label])=>{const control=f4ObligationControl(key,label);quantityGrid.append(control.wrap);return control.field;});
 form.append(quantityGrid);
 const notice=node('p','','f4-admin-message');notice.setAttribute('role','status');form.append(notice);
 const actions=node('div',__f4.globals.undefined,'f4-warga-form-actions f4-obligation-actions');
 const submit=btn('Simpan Pembayar',()=>{if(form.reportValidity())form.requestSubmit()},'f4-admin-primary');
 actions.append(btn('Batal',()=>popup.close()),submit);form.append(actions);submit.disabled=true;
 try{
   const data=await send('https://api.flamboyan4.web.id/api/v2/admin/residents');
   const unique=new __f4.globals.Map();
   for(const row of data.rows||[])if(row.household_id&&!unique.has((0,__f4.globals.String)(row.household_id)))
     unique.set((0,__f4.globals.String)(row.household_id),(0,__f4.globals.String)(row.rumah||'Rumah tanpa nomor'));
   house.replaceChildren(new __f4.globals.Option('Pilih rumah…',''));
   for(const [id,label] of [...unique].sort((a,b)=>a[1].localeCompare(b[1],'id',{numeric:true})))
     house.append(new __f4.globals.Option(label,id));
   submit.disabled=!unique.size;
   if(!unique.size){notice.textContent='Belum ada rumah. Tambah rumah dahulu di Data Warga & Rumah.';}
 }catch(error){notice.textContent='Gagal memuat rumah: '+error.message;submit.disabled=true;}
 form.addEventListener('submit',async event=>{
   event.preventDefault();if(submit.disabled||!form.isConnected||serial!==requestSerial||active!=='obligations')return;
   const nama=name.value.trim(),household_id=house.value,keterangan=payerNote.value.trim();
   const qty=__f4.globals.Object.fromEntries(labels.map(([key],i)=>[key,(0,__f4.globals.Number)(amounts[i].value)]));
   if(!household_id||!nama||
      __f4.globals.Object.values(qty).some(n=>!__f4.globals.Number.isInteger(n)||n<0||n>100)||!__f4.globals.Object.values(qty).some(n=>n>0)){
     notice.textContent='Pilih rumah, nama, dan minimal satu kewajiban lebih dari 0.';return;
   }
   submit.disabled=true;form.dataset.f4Saving='1';notice.textContent='Menyimpan…';
   try{
     const created=await send(base+'obligations',{method:'POST',headers:{'Content-Type':'application/json'},
       body:__f4.globals.JSON.stringify({action:'add_payer',household_id,nama,keterangan,...qty})});
     const refreshed=await fetchData('obligations'),saved=refreshed.find(x=>(0,__f4.globals.String)(x.payer_id)===(0,__f4.globals.String)(created.id));
     if(!saved||(0,__f4.globals.String)(saved.nama)!==nama||(0,__f4.globals.String)(saved.keterangan||'')!==keterangan||labels.some(([key])=>(0,__f4.globals.Number)(saved[key])!==qty[key])){
       notice.textContent='Data mungkin sudah tersimpan tetapi belum terbaca kembali. Jangan simpan dua kali. Periksa daftar dahulu.';return;
     }
     if(!form.isConnected||serial!==requestSerial||active!=='obligations')return;
     records=refreshed;filter=nama;showZeroObligations=false;viewList();
     const info=main.querySelector('.f4-admin-note');
     if(info)info.textContent=nama+' tersimpan. Kewajiban aktif untuk pembayaran yang belum dicatat.';
   }catch(error){notice.textContent='Belum tersimpan: '+error.message}
   finally{submit.disabled=false;delete form.dataset.f4Saving}
 });
 if(form.isConnected)__f4.window.f4ModernControls?.scan(form);
}

let arisanRoundSelection=null;
const arisanRoundOf=id=>Number(String(id||'').match(/^arisan:round:(\d+):/)?.[1]||1);
const arisanRowsFor=round=>records.filter(r=>arisanRoundOf(r.id)===round);
const arisanMonthAfter=month=>{
 const d=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),1));return d.toISOString().slice(0,7);
};
function arisanRounds(){
 const groups=[...new Set(records.map(r=>arisanRoundOf(r.id)))].sort((a,b)=>a-b);
 if(!groups.length)groups.push(1);
 if(!groups.includes(arisanRoundSelection))arisanRoundSelection=groups.at(-1);
 return groups;
}
function arisanRoundLabel(round){
 const dates=arisanRowsFor(round).map(r=>String(r.period_on||'').slice(0,7)).filter(Boolean).sort();
 const label=v=>new Date(v+'-01T00:00:00Z').toLocaleDateString('id-ID',{month:'short',year:'numeric',timeZone:'UTC'});
 return 'Putaran '+round+(dates.length?' · '+label(dates[0])+' – '+label(dates.at(-1)):'');
}
async function openArisanRoundBuilder(){
 if(active!=='arisan'||!inContext())return;
 const serial=requestSerial;
 if(arisanInlineSerial===serial&&[...arisanInlineDrafts.values()].some(d=>d.busy||d.uncertain)){
  await f4ContentDialog('Periksa perubahan jadwal','Selesaikan penyimpanan atau muat ulang jadwal sebelum membuat putaran baru.','Tutup',false,false);return;
 }
 if(arisanInlineSerial===serial&&[...arisanInlineDrafts].some(([id,d])=>{const row=records.find(r=>String(r.id)===id);return row&&(d.period_on!==String(row.period_on||'').slice(0,10)||d.status!==String(row.status??''))})){
  await f4ContentDialog('Perubahan belum disimpan','Simpan atau batalkan perubahan tanggal dan status terlebih dahulu agar tidak hilang ketika daftar dimuat ulang.','Tutup',false,false);return;
 }
 if(serial!==requestSerial||active!=='arisan')return;
 const groups=arisanRounds(),last=records.length?groups.at(-1):0;
 const previousLastMonth=records.map(r=>String(r.period_on||'').slice(0,7)).filter(Boolean).sort().at(-1)||'';
 const seed=[...new Set(arisanRowsFor(last).map(r=>String(r.host_name||'').trim()).filter(Boolean))];
 const names=seed.slice(),existing=[...new Set(records.map(r=>String(r.host_name||'').trim()).filter(Boolean))];
 editing=true;header('Tambah Putaran Arisan','');
 const root=node('section',undefined,'f4-arisan-round-builder');main.append(root);
 const toolbar=node('div',undefined,'f4-admin-controls f4-arisan-round-toolbar');
 const back=btnIcon('Kembali','arrow-left',async()=>{if(!busy&&await f4ContentDialog('Batalkan putaran baru?','Daftar peserta yang belum disimpan akan dibuang.','Kembali',false))viewList()}),start=node('input');start.type='month';start.required=true;start.setAttribute('aria-label','Bulan mulai putaran');start.dataset.f4FormControl='1';
 const now=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Jakarta'}).formatToParts(new Date());
 start.value=previousLastMonth?arisanMonthAfter(previousLastMonth):now.find(x=>x.type==='year').value+'-'+now.find(x=>x.type==='month').value;
 if(previousLastMonth)start.min=arisanMonthAfter(previousLastMonth);
 const save=btn('Buat putaran',persist,'f4-admin-btn f4-admin-primary');
 toolbar.append(back,start,save);root.append(toolbar);
 const summary=node('p','', 'f4-admin-note'),note=node('p','','f4-admin-message');note.setAttribute('role','status');
 root.append(summary,node('p','Susun berdasarkan hasil kocokan. Pilih bulan mulai; setiap peserta mendapat satu bulan.','f4-admin-note'));
 const controls=node('div',undefined,'f4-admin-controls f4-arisan-round-toolbar');
 const input=node('input');input.type='text';input.maxLength=150;input.placeholder='Nama peserta dan nomor rumah';input.setAttribute('aria-label',input.placeholder);
 const choices=node('select');choices.setAttribute('aria-label','Pilih peserta lama');choices.append(new __f4.globals.Option('Pilih peserta lama',''));
 const add=btnIcon('Tambah peserta','plus',()=>{const name=input.value.trim();if(!name){input.focus();return}if(names.some(n=>n.toLowerCase()===name.toLowerCase())){note.textContent='Peserta sudah ada.';return}names.push(name);input.value='';note.textContent='';draw()},'f4-admin-btn');
 choices.onchange=()=>{if(choices.value){input.value=choices.value;choices.value='';input.focus()}};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add.click()}};
 controls.append(input,choices,add);root.append(controls);
 const wrap=node('div',undefined,'f4-obligation-scroll'),table=node('table',undefined,'f4-obligation-grid f4-arisan-round-grid'),head=node('thead'),hr=node('tr'),body=node('tbody');
 for(const h of ['No','Peserta','Bulan','Urutan / Aksi'])hr.append(node('th',h,h==='No'?'f4-admin-row-no':''));
 head.append(hr);table.append(head,body);wrap.append(table);root.append(wrap,note);
 let busy=false;
 function control(label,path,handler,danger=false){
  const b=btn(label,handler,'f4-admin-btn f4-arisan-action'+(danger?' f4-admin-danger':''));
  b.title=label;b.setAttribute('aria-label',label);b.dataset.iconOnly='';b.setAttribute('data-f4-keep-label','');
  const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const p=__f4.globals.document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);b.replaceChildren(svg);return b;
 }
 function dateFor(index){if(!/^\d{4}-\d{2}$/.test(start.value))return '—';return new Date(Date.UTC(Number(start.value.slice(0,4)),Number(start.value.slice(5,7))-1+index,1)).toLocaleDateString('id-ID',{month:'short',year:'numeric',timeZone:'UTC'})}
 function draw(){
  body.replaceChildren();
  choices.replaceChildren(new __f4.globals.Option('Pilih peserta lama',''),...existing.filter(n=>!names.includes(n)).map(n=>new __f4.globals.Option(n,n)));
  summary.textContent='Putaran '+(last+1)+' · '+names.length+' peserta';
  for(const [i,name] of names.entries()){
   const tr=node('tr'),nameCell=node('td'),field=node('input');field.type='text';field.value=name;field.maxLength=150;field.setAttribute('aria-label','Peserta '+(i+1));field.oninput=()=>{names[i]=field.value;note.textContent=''};
   nameCell.append(field);
   const ops=node('td'),buttons=node('div',undefined,'f4-arisan-actions');
   const move=d=>{const j=i+d;if(j<0||j>=names.length)return;[names[i],names[j]]=[names[j],names[i]];draw()};
   const up=control('Pindah ke atas','m6 14 6-6 6 6',()=>move(-1)),down=control('Pindah ke bawah','m6 10 6 6 6-6',()=>move(1)),del=control('Keluarkan peserta','M18 6 6 18M6 6l12 12',()=>{names.splice(i,1);draw()},true);
   up.disabled=i===0;down.disabled=i===names.length-1;
   buttons.append(up,down,del);ops.append(buttons);tr.append(node('td',String(i+1),'f4-admin-row-no'),nameCell,node('td',dateFor(i)),ops);body.append(tr);
  }
  if(!names.length){const tr=node('tr'),cell=node('td','Tambahkan peserta.');cell.colSpan=4;tr.append(cell);body.append(tr)}
  save.disabled=busy||!names.length||names.length>100||!start.value;
  add.disabled=busy||names.length>=100;
  __f4.window.f4ModernControls?.scan(root);
 }
 start.onchange=draw;
 async function persist(){
  if(busy||serial!==requestSerial||!root.isConnected)return;
  const participants=names.map(n=>n.trim());
  if(!start.value||participants.some(n=>!n)||new Set(participants.map(n=>n.toLowerCase().replace(/\s+/g,' '))).size!==participants.length){note.textContent='Periksa bulan mulai, nama kosong, atau peserta ganda.';return}
  if(previousLastMonth&&start.value<=previousLastMonth){note.textContent='Mulai setelah bulan terakhir putaran lama.';return}
  if(!await f4ContentDialog('Buat putaran '+(last+1)+'?',participants.length+' jadwal akan ditambahkan. Putaran sebelumnya tetap tersimpan.','Buat putaran',false))return;
  if(serial!==requestSerial||!root.isConnected)return;
  busy=true;root.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);note.textContent='Menyimpan putaran…';
  try{
   const result=await send(base+'arisan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create_round',startMonth:start.value,participants,previousRound:last,previousLastMonth})});
   if(serial!==requestSerial||!root.isConnected)return;
   arisanRoundSelection=result.round;
   await __f4.window.openSuperadminEditor('arisan');
  }catch(e){if(root.isConnected){busy=false;note.textContent='Belum terverifikasi: '+e.message;root.querySelectorAll('button,input,select').forEach(x=>x.disabled=false);draw()}}
 }
 draw();
}

function viewList(){
 const def=types[active];if(!def)return;
 editing=false;
 header(def.label,active==='obligations'?'Perubahan berlaku pada pembayaran yang belum dicatat. Riwayat pembayaran tetap.':'Pilih Edit untuk memperbarui data tanpa mengubah transaksi warga.');
 const tools=node('div',__f4.globals.undefined,'f4-admin-controls'+(active==='obligations'?' f4-obligation-toolbar':''));
 if(def.section==='portal')tools.dataset.portalToolbar=active;
 if(active==='projects'||active==='banners')tools.dataset.publicationToolbar=active;
 const search=node('input');search.placeholder=({projects:'Cari projek',banners:'Cari banner',agenda:'Cari kegiatan',arisan:'Cari tuan rumah',jersey:'Cari pemesan',documentation:'Cari dokumentasi',inventory:'Cari inventaris',meetings:'Cari hasil rapat'}[active]||'Cari data');search.value=filter;search.oninput=()=>{filter=search.value;populate();};
 tools.append(search);
 if(active==='arisan'){
  const groups=arisanRounds(),pick=node('select');pick.setAttribute('aria-label','Putaran arisan');pick.dataset.f4FormControl='1';
  for(const n of groups)pick.append(new __f4.globals.Option(arisanRoundLabel(n)+(n===groups.at(-1)?' · Terbaru':''),String(n)));
  pick.value=String(arisanRoundSelection);pick.onchange=()=>{arisanRoundSelection=Number(pick.value);const note=main.querySelector('.f4-admin-note');if(note)note.textContent=arisanRowsFor(arisanRoundSelection).length+' data';populate()};
  tools.append(pick,btnIcon('Tambah peserta','plus',()=>showForm(null),'f4-admin-btn'),btn('Putaran baru',openArisanRoundBuilder,'f4-admin-btn f4-admin-primary'));
 }else if(def.section==='portal')tools.append(btnIcon('Tambah '+def.label,'plus',()=>showForm(null),'f4-admin-btn f4-admin-primary'));
 if(active==='obligations'){
   tools.append(btnIcon('Tambah Warga/TPQ','plus',showAddObligationPayer,'f4-admin-btn f4-admin-primary'));
   tools.append(btn(showZeroObligations?'Lihat Aktif':'Tanpa Kewajiban',()=>{
     showZeroObligations=!showZeroObligations;viewList();
   }));
 }
 if(active==='jersey'){const print=btnIcon('Cetak Laporan Jersey','print',()=>printJerseyReport());print.dataset.saCompactAction='1';print.setAttribute('data-f4-keep-label','');tools.append(print);}
 tools.append(btn('Muat Ulang',()=>__f4.window.openSuperadminEditor(active)));
 main.append(tools);
 const obligationCount=records.filter(obligationActive).length;
 const summary=active==='obligations'
   ?obligationCount+' aktif · '+(records.length-obligationCount)+' tanpa kewajiban'
   :active==='arisan'?arisanRowsFor(arisanRoundSelection).length+' data':records.length+' data';
 const info=node('p',summary,'f4-admin-note');
 if(active==='projects'||active==='banners'){info.dataset.publicationCount='';info.textContent=records.length+' '+(active==='projects'?'projek':'banner');tools.insertBefore(info,tools.children[1]||null)}else main.append(info);
 if(active==='jersey'){
  const t=jerseyPaymentSummary(records);
  const panel=node('section',__f4.globals.undefined,'f4-jersey-payment-snapshot');
  panel.setAttribute('aria-label','Ringkasan status dan cara bayar jersey');
  const statuses=node('p');
  statuses.append(node('strong','Status: '),
   node('span','Lunas '+t.lunas+' • Belum lunas '+t.belumLunas+' (DP '+t.dp+' • Belum bayar '+t.belumBayar+')'));
  const methods=node('p');
  methods.append(node('strong','Rekap pembayaran: '),
   node('span','QRIS '+jerseyRp(t.qris)+' • Cash '+jerseyRp(t.cash)+
    ' • Metode belum jelas '+jerseyRp(t.perluRinci)+
    ' • Berdasarkan status lama '+jerseyRp(t.nominalLama)));
  panel.append(statuses,methods);
  if(t.nominalLama>0)panel.append(node('small',
   'Status lama '+jerseyRp(t.nominalLama)+' adalah nilai perkiraan dari status Lunas/DP, bukan penerimaan yang sudah diverifikasi. Jangan gabungkan ke QRIS atau Cash sebelum dikonfirmasi.'));
  if(t.rincianBelumJelas.length){
   const detail=node('details',__f4.globals.undefined,'f4-jersey-payment-reconciliation');
   const head=node('summary');
   head.append(node('strong','Lihat rincian '+jerseyRp(t.belumDirinci)),
    node('span',t.rincianBelumJelas.length+' pemesan membutuhkan pemeriksaan'));
   detail.append(head);
   const list=node('div',__f4.globals.undefined,'f4-jersey-unclassified-list');
   for(const entry of t.rincianBelumJelas){
    const line=node('div',__f4.globals.undefined,'f4-jersey-unclassified-row');
    const info=node('div');
    info.append(node('strong',(0,__f4.globals.String)(entry.row.resident||'Pemesan tidak bernama')),
     node('span',entry.reason),
     node('small','Catatan metode: '+(plainJerseyMethod(entry.row.method)||'—')+
      ' • Status: '+(0,__f4.globals.String)(entry.row.payment_status||'—')));
    line.append(info,node('b',jerseyRp(entry.amount)),
     btn('Edit',()=>showForm(entry.row),'f4-admin-btn'));
    list.append(line);
   }
   detail.append(list);panel.append(detail);
  }
  main.append(panel);
 }
 const container=node('div',__f4.globals.undefined,'f4-admin-list');container.id='f4-admin-list';container.dataset.editorModule=active;main.append(container);
 populate();
}
// Publication administration: same cover sources as the public portal.
function publicationBannerImage(raw){
 const value=String(raw||'').trim();
 if(!value)return '';
 try{
  const u=new URL(value,location.origin);
  if(u.origin===location.origin&&u.pathname.startsWith('/assets/'))return u.href;
  if(u.protocol!=='https:')return '';
  if(['drive.google.com','lh3.googleusercontent.com'].includes(u.hostname)){
   const id=u.pathname.match(/\/d\/([A-Za-z0-9_-]+)/)?.[1]||u.searchParams.get('id');
   const mirrors={'1nOxXTLBEFCCYFD_t29ldzIDxpeJFWlZm':'/assets/banner-jersey.jpg','1B6TIRYqGoNFN7tr78e-yhssvDK71cRRZ':'/assets/banner-gapura.jpg','1DoYOS0C1Evu43mwJEnpohcos-Kj0a0-L':'/assets/banner-bank-sampah.jpg'};
   if(id&&/^[A-Za-z0-9_-]+$/.test(id))return mirrors[id]||'https://lh3.googleusercontent.com/d/'+encodeURIComponent(id);
   return '';
  }
  return u.href;
 }catch{return ''}
}
function publicationProjectImage(row){
 return import('/portal-live/project-card-source.js?v=20261209-project-card-structure-v1').then(adapter=>adapter.projectPhoto(row)||adapter.resolveProjectCover(row)).catch(()=>'');
}
function mountPublicationCover(cell,row,isProject){
 if(isProject&&row.photo_source==='none')return;
 const task=isProject?publicationProjectImage(row):Promise.resolve(publicationBannerImage(row.image_ref));
 task.then(src=>{
  if(!src||!cell.isConnected)return;
  const img=node('img',undefined,'f4-pub-cover');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
  img.onload=()=>{if(cell.isConnected)cell.prepend(img)};
  img.onerror=()=>img.remove();img.src=src;
 }).catch(()=>{});
}
function populatePublications(rows,list){
 const isProject=active==='projects';
 const count=list.parentElement?.querySelector('[data-publication-count]');if(count)count.textContent=rows.length+' '+(isProject?'projek':'banner');
 const scroll=node('div',undefined,'f4-publication-scroll');
 const table=node('table',undefined,'f4-publication-table');table.dataset.kind=active;
 table.setAttribute('aria-label',isProject?'Daftar projek':'Daftar banner');
 const head=node('thead'),header=node('tr'),body=node('tbody');
 for(const name of ['No',isProject?'Nama projek':'Nama banner',...(isProject?['Jenis']:[]),'Status','Aksi']){
  const th=node('th',name);th.scope='col';header.append(th)
 }
 head.append(header);table.append(head);
 for(const [index,x] of rows.entries()){
  const tr=node('tr');
  const title=node('td',undefined,'f4-pub-name');
  const identity=node('div',undefined,'f4-pub-identity');
  const name=node('span',x.title||'Tanpa judul','f4-pub-title');
  const text=node('div',undefined,'f4-pub-copy');text.append(name);
  if(!isProject&&x.sort_order!=null&&String(x.sort_order).trim()!=='')text.append(node('small','Urutan '+x.sort_order));
  identity.append(text);title.append(identity);mountPublicationCover(identity,x,isProject);
  const state=x.active==null||x.active===''?'Belum diketahui':Number(x.active)===0?'Nonaktif':'Aktif';
  const status=node('td',state,'f4-pub-status');status.dataset.state=state;
  tr.append(node('td',String(index+1),'f4-pub-no'),title);
  if(isProject){
   const kind=({portal:'Portal',penggalangan:'Penggalangan dana',pesanan:'Pemesanan',kegiatan:'Kegiatan',fundraising:'Penggalangan dana',kas:'Dana / kas',informasi:'Informasi'}[x.project_kind]||'Projek');
   tr.append(node('td',kind,'f4-pub-kind'));
  }
  tr.append(status);
  const cell=node('td',undefined,'f4-pub-action-cell');
  const actions=deletionActions(x,active);
  actions.className='f4-pub-actions';
  for(const button of actions.querySelectorAll('button')){
   const label=button.textContent.trim();
   if(!/^(Edit|Hapus|Arsipkan)$/.test(label)){
    button.className='f4-pub-module';button.setAttribute('data-f4-keep-label','');
    button.title=label;button.setAttribute('aria-label',label);
    const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const p=__f4.globals.document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d','M4 4h16v16H4zM4 10h16M10 10v10');svg.append(p);
    button.replaceChildren(svg,node('span',label,'f4-pub-module-label'));continue;
   }
   const danger=label!=='Edit';
   button.className='f4-pub-action'+(danger?' is-danger':'');
   button.title=label;button.setAttribute('aria-label',label+' '+(x.title||'konten'));button.setAttribute('data-f4-keep-label','');
   const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   const paths=label==='Edit'?['M12 20h9','M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4 10.5-10.5z']:label==='Arsipkan'?['M3 4h18v5H3z','M5 9v11h14V9','M10 13h4']:['M3 6h18','M8 6V4h8v2','M5 6l1 14h12l1-14','M10 10v6','M14 10v6'];
   for(const d of paths){const path=__f4.globals.document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path)}
   button.replaceChildren(svg);
  }
  cell.append(actions);tr.append(cell);body.append(tr);
 }
 if(!rows.length){const tr=node('tr'),td=node('td','Tidak ada data yang cocok.','f4-pub-empty');td.colSpan=isProject?5:4;tr.append(td);body.append(tr)}
 table.append(body);scroll.append(table);list.append(scroll);
}
function jerseyDesktopTable(members){
 const scroll=node('div',undefined,'f4-jersey-desktop-table');
 const table=node('table',undefined,'f4-jersey-table'),head=node('thead'),tr=node('tr'),body=node('tbody');
 for(const label of ['No','Pemesan','Pesanan','Punggung','Pembayaran','Status / metode','Aksi']){const th=node('th',label);th.scope='col';tr.append(th)}
 head.append(tr);table.append(head);
 const pair=(primary,secondary)=>{const td=node('td');td.append(node('strong',primary||'—'));if(secondary)td.append(node('small',secondary));return td};
 for(const [i,x] of members.entries()){
  const row=node('tr'),back=jerseyBackParts(x),exact=paidJerseyExact(x),price=Number(x.nominal_rp)||0;
  if(String(x.id)===String(lastSavedJerseyId))row.classList.add('f4-jersey-desktop-saved');
  const paid=exact===null?'Belum dicatat':jerseyRp(exact);
  const payment=node('td',undefined,'f4-jersey-payment-cell');
  payment.append(node('small','Harga '+jerseyRp(price)),node('strong',exact===null?paid:'Terima '+paid));
  if(exact!==null&&exact>price)payment.append(node('small','Titipan '+jerseyRp(exact-price)));
  row.append(node('td',String(x.sort_order??i+1)),pair(x.resident||'Nama belum tercatat',''),pair(jerseyPackageLabel(x.package_type),[x.size?'Ukuran '+x.size:'',x.sleeves?'Lengan '+x.sleeves:''].filter(Boolean).join(' · ')),pair(back.name,back.number?'No. '+back.number:''),payment,pair(x.payment_status||'Belum bayar',plainJerseyMethod(x.method)));
  const action=node('td'),controls=node('div',undefined,'f4-jersey-row-actions');
  const makeAction=(label,danger,handler)=>{
   const b=node('button',undefined,'f4-jersey-row-button'+(danger?' is-danger':''));b.type='button';b.title=label;b.setAttribute('aria-label',label);b.setAttribute('data-f4-keep-label','');
   const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   for(const d of danger?['M3 6h18','M8 6V4h8v2','M5 6l1 14h12l1-14','M10 10v6','M14 10v6']:['M12 20h9','M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4 10.5-10.5z']){const p=__f4.globals.document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);svg.append(p)}
   b.append(svg);b.onclick=()=>handler(b);return b;
  };
  controls.append(makeAction('Edit pesanan '+(x.resident||''),false,()=>showForm(x)),makeAction('Hapus pesanan '+(x.resident||''),true,b=>removeContentRecord(x,'jersey',b)));
  action.append(controls);row.append(action);body.append(row);
 }
 if(!members.length){const row=node('tr'),cell=node('td','Belum ada pesanan.');cell.colSpan=7;row.append(cell);body.append(row)}
 table.append(body);scroll.append(table);return scroll;
}
function populateJersey(rows,list,query){
 const groups=[['bapak','Bapak-bapak'],['ibu','Ibu-ibu'],['anak','Anak-anak']];
 const normalized=value=>(0,__f4.globals.String)(value||'').trim().toLowerCase().replace(/[^a-z]/g,'');
 const groupOf=value=>{
  const code=normalized(value);
  if(/^(bapak|bapakbapak|pria|laki|laki2|putra)$/.test(code))return 'bapak';
  if(/^(ibu|ibuibu|wanita|perempuan|putri)$/.test(code))return 'ibu';
  if(/^(anak|anakanak|kids|child)$/.test(code))return 'anak';
  return '';
 };
 const formatCurrency=n=>'Rp '+(0,__f4.globals.Number)(n||0).toLocaleString('id-ID');
 const wrap=node('div',__f4.globals.undefined,'f4-jersey-groups');
 for(const [key,label] of groups){
  const members=rows.filter(row=>groupOf(row.group_key)===key).sort((a,b)=>(0,__f4.globals.Number)(a.sort_order||0)-(0,__f4.globals.Number)(b.sort_order||0)||
    (0,__f4.globals.String)(a.resident||'').localeCompare((0,__f4.globals.String)(b.resident||''),'id'));
  const group=node('details',__f4.globals.undefined,'f4-jersey-group');
  group.open=(0,__f4.globals.matchMedia)('(min-width: 1000px)').matches||!!query||members.some(x=>(0,__f4.globals.String)(x.id)===(0,__f4.globals.String)(lastSavedJerseyId));
  const summary=node('summary',__f4.globals.undefined,'f4-jersey-group-head');
  const left=node('span',__f4.globals.undefined,'f4-jersey-group-title');
  left.append(node('strong',label),node('small',members.length+' pesanan'));
  const total=members.reduce((n,x)=>n+(0,__f4.globals.Number)(x.nominal_rp||0),0);
  summary.append(left,node('span',formatCurrency(total),'f4-jersey-group-total'));
  group.append(summary);
  const content=node('div',__f4.globals.undefined,'f4-jersey-group-body');
  if(!members.length)content.append(node('p',query?'Tidak ada hasil pencarian di kelompok ini.':'Belum ada pesanan.','f4-admin-note'));
  for(const x of members){
   const item=node('details',__f4.globals.undefined,'f4-jersey-person');
   if((0,__f4.globals.String)(x.id)===(0,__f4.globals.String)(lastSavedJerseyId)){item.open=true;item.classList.add('f4-jersey-saved')}
   const head=node('summary',__f4.globals.undefined,'f4-jersey-person-head');
   const text=node('span',__f4.globals.undefined,'f4-jersey-person-identity');
   text.append(node('strong',(0,__f4.globals.String)(x.resident||'').trim()||'Nama warga belum tercatat'));
   const paid=paidJerseyAmount(x),price=__f4.globals.Math.max(0,(0,__f4.globals.Number)(x.nominal_rp)||0);
   const sub=[x.package_type?jerseyPackageLabel(x.package_type):'',x.size?'Ukuran '+x.size:'',x.payment_status||'Belum bayar',
    paidJerseyExact(x)!==null?'Diterima '+jerseyRp(paid):''].filter(__f4.globals.Boolean).join(' • ');
   if(sub)text.append(node('small',sub));
   const actions=deletionActions(x,'jersey');
   actions.addEventListener('click',event=>{event.stopPropagation();event.preventDefault()});
   head.append(text,actions);item.append(head);
   const body=node('div',__f4.globals.undefined,'f4-jersey-person-detail');
   const back=jerseyBackParts(x);
   const fields=[['Nomor urut',x.sort_order],['Pesanan',jerseyPackageLabel(x.package_type)],['Lengan',x.sleeves],
    ['Ukuran',x.size],['Nama Punggung',back.name],['Nomor Punggung',back.number],
    ['Harga pesanan',jerseyRp(price)],
    ['Status pembayaran',x.payment_status||'Belum bayar'],
    ['Uang diterima',paidJerseyExact(x)===null?'Belum dicatat nominalnya':jerseyRp(paid)],
    ['Titipan kelebihan',paidJerseyExact(x)===null?'—':jerseyRp(__f4.globals.Math.max(0,paid-price))],
    ['Metode / keterangan',plainJerseyMethod(x.method)]];
   for(const [caption,raw] of fields){
    const line=node('div',__f4.globals.undefined,'f4-jersey-person-field');
    line.append(node('small',caption),node('span',raw===__f4.globals.undefined||raw===null||(0,__f4.globals.String)(raw).trim()===''?'—':(0,__f4.globals.String)(raw)));
    body.append(line);
   }
   item.append(body);content.append(item);
  }
  group.append(jerseyDesktopTable(members),content);wrap.append(group);
 }
 const recognized=rows.filter(row=>groups.some(([key])=>groupOf(row.group_key)===key));
 if(recognized.length!==rows.length){
  const other=node('details',__f4.globals.undefined,'f4-jersey-group');
  const missing=rows.filter(row=>!recognized.includes(row));
  const title=node('summary',__f4.globals.undefined,'f4-jersey-group-head');title.append(node('strong','Belum dikelompokkan'),node('small',missing.length+' pesanan'));other.append(title);
  const body=node('div',__f4.globals.undefined,'f4-jersey-group-body');
  for(const x of missing){
   const line=node('article',__f4.globals.undefined,'f4-jersey-person f4-jersey-ungrouped');
   line.append(node('strong',x.resident||'Nama warga belum tercatat'),deletionActions(x,'jersey'));body.append(line);
  }
  other.open=(0,__f4.globals.matchMedia)('(min-width: 1000px)').matches||!!query;other.append(jerseyDesktopTable(missing),body);wrap.append(other);
 }
 list.append(wrap);
}
// Inline arisan edits share the existing audited partial-save API.
// Drafts are local to this loaded list, including when search redraws it.
let arisanInlineSerial=-1;
const arisanInlineDrafts=new Map();
function mountArisanInline(tr,record,action){
 if(arisanInlineSerial!==requestSerial){arisanInlineDrafts.clear();arisanInlineSerial=requestSerial}
 const serial=requestSerial,id=String(record.id),dateCell=tr.cells[3],statusCell=tr.cells[4];
 const original={period_on:String(record.period_on||'').slice(0,10),status:String(record.status??'')};
 let draft=arisanInlineDrafts.get(id);
 if(!draft){draft={...original,busy:false,uncertain:false,message:''};arisanInlineDrafts.set(id,draft)}
 const date=node('input');date.type='date';date.value=draft.period_on;date.required=true;date.setAttribute('aria-label','Jadwal '+record.host_name);date.dataset.f4FormControl='1';
 const status=node('select');status.setAttribute('aria-label','Status '+record.host_name);status.dataset.f4FormControl='1';
 const choices=[...new Set(['Sudah','Belum',...records.map(r=>String(r.status??'')).filter(Boolean),original.status].filter(Boolean))];
 if(!original.status)status.append(new __f4.globals.Option('Pilih status',''));
 for(const value of choices)status.append(new __f4.globals.Option(value,value));
 status.value=draft.status;
 dateCell.replaceChildren(date);statusCell.replaceChildren(status);
 const controls=node('div',undefined,'f4-arisan-actions');
 function icon(label,path,handler,danger=false){
  const b=btn(label,handler,'f4-admin-btn f4-arisan-action'+(danger?' f4-admin-danger':''));
  b.title=label;b.setAttribute('aria-label',label);b.dataset.iconOnly='';b.setAttribute('data-f4-keep-label','');
  const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const p=__f4.globals.document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);b.replaceChildren(svg);return b;
 }
 const save=icon('Simpan perubahan arisan','m5 12 4 4L19 6',persist);
 const cancel=icon('Batalkan perubahan arisan','M18 6 6 18M6 6l12 12',()=>{draft.period_on=original.period_on;draft.status=original.status;draft.message='';date.value=draft.period_on;status.value=draft.status;date.dispatchEvent(new __f4.globals.Event('input'));status.dispatchEvent(new __f4.globals.Event('change'));sync()});
 const del=icon('Hapus jadwal arisan','M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 10v7m4-7v7',()=>removeContentRecord(record,'arisan',del),true);
 const note=node('small',undefined,'f4-arisan-inline-note');note.setAttribute('role','status');
 controls.append(save,cancel,del);action.append(controls,note);
 const dirty=()=>draft.period_on!==original.period_on||draft.status!==original.status;
 function sync(){
  const changed=dirty();
  save.disabled=!changed||!draft.period_on||!draft.status||draft.busy||draft.uncertain;
  cancel.hidden=!changed||draft.uncertain;cancel.disabled=draft.busy;
  del.hidden=changed||draft.uncertain;del.disabled=draft.busy;
  date.disabled=status.disabled=draft.busy||draft.uncertain;
  note.textContent=draft.message;
 }
 function change(){draft.period_on=date.value;draft.status=status.value;draft.message='';sync()}
 date.addEventListener('change',change);date.addEventListener('input',change);status.addEventListener('change',change);
 async function persist(){
  if(save.disabled||serial!==requestSerial||active!=='arisan'||!inContext())return;
  const values={};
  if(draft.period_on!==original.period_on)values.period_on=draft.period_on;
  if(draft.status!==original.status)values.status=draft.status;
  if(!Object.keys(values).length||!date.value||!status.value)return;
  draft.busy=true;draft.message='Menyimpan…';sync();
  let written=false;
  try{
   await send(base+'arisan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',id,values})});
   written=true;
   const fresh=await fetchData('arisan');
   if(serial!==requestSerial||active!=='arisan')return;
   const confirmed=fresh.find(r=>String(r.id)===id);
   if(!confirmed||Object.entries(values).some(([key,value])=>String(confirmed[key]??'')!==value))throw Error('Baca ulang belum sesuai.');
   arisanInlineDrafts.delete(id);
   // Merge only this confirmed record, preserving unsaved edits in other rows.
   records=records.map(r=>String(r.id)===id?confirmed:r).sort((a,b)=>String(a.period_on||'').localeCompare(String(b.period_on||''))||String(a.id).localeCompare(String(b.id)));
   populate();
   const info=main.querySelector('.f4-admin-note');if(info)info.textContent=arisanRowsFor(arisanRoundSelection).length+' data · Jadwal tersimpan';
  }catch(error){
   if(serial!==requestSerial||active!=='arisan')return;
   draft.uncertain=written;
   draft.message=written?'Tersimpan; muat ulang untuk verifikasi.':'Gagal menyimpan: '+error.message;
  }finally{
   draft.busy=false;
   if(serial===requestSerial&&active==='arisan'){
    if(tr.isConnected)sync();
    else if(arisanInlineDrafts.get(id)===draft)populate();
   }
  }
 }
 sync();
}
// Inline agenda editor: keep full edit available for the other activity fields.
const agendaStatuses=['Direncanakan','Berlangsung','Selesai','Batal'];
function agendaRangeText(start,end){
 const format=s=>new Date(s+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 if(!start)return '—';
 if(!end||end<=start)return format(start);
 if(start.slice(0,7)===end.slice(0,7))return Number(start.slice(8))+'–'+format(end);
 return format(start)+' – '+format(end);
}
let agendaInlineSerial=-1;
const agendaInlineDrafts=new Map();
function mountAgendaInline(tr,record,action){
 if(agendaInlineSerial!==requestSerial){agendaInlineDrafts.clear();agendaInlineSerial=requestSerial}
 const serial=requestSerial,id=String(record.id);
 const keys=['starts_on','ends_on','event_time','location','status'];
 const original=Object.fromEntries(keys.map(k=>[k,String(record[k]??'')]));
 let draft=agendaInlineDrafts.get(id);
 if(!draft){draft={values:{...original},busy:false,uncertain:false,message:''};agendaInlineDrafts.set(id,draft)}
 const fields={};
 const captions={starts_on:'Tanggal',ends_on:'Tanggal selesai',event_time:'Jam',location:'Lokasi',status:'Status kegiatan'};
 const multi=!!original.starts_on&&original.ends_on>original.starts_on;
 for(const [i,key] of keys.entries()){
  const field=node(key==='status'?'select':'input');
  if(key==='status'){
   field.append(new __f4.globals.Option('Pilih status',''));
   for(const option of [...new Set([...agendaStatuses,original.status].filter(Boolean))])field.append(new __f4.globals.Option(option,option));
  }else{field.type=key==='location'?'text':key==='event_time'?'time':'date';if(key==='location')field.maxLength=500}
  field.value=draft.values[key];field.placeholder=captions[key];field.dataset.f4FieldLabel=captions[key];field.dataset.f4FormControl='1';
  if(key==='location')field.title=field.value;
  field.setAttribute('aria-label',captions[key]+' '+record.title);fields[key]=field;
  if(key==='ends_on'){field.hidden=true;continue}
  const cell=tr.cells[i+(i>1?1:2)];cell.replaceChildren(field);
  if(key==='starts_on'&&multi){field.hidden=true;cell.append(node('span',agendaRangeText(original.starts_on,original.ends_on),'f4-agenda-range-text'));}

 }
 const controls=node('div',undefined,'f4-arisan-actions');
 function icon(label,path,handler,danger=false){
  const b=btn(label,handler,'f4-admin-btn f4-arisan-action'+(danger?' f4-admin-danger':''));
  b.title=label;b.setAttribute('aria-label',label);b.dataset.iconOnly='';b.setAttribute('data-f4-keep-label','');
  const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const p=__f4.globals.document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);b.replaceChildren(svg);return b;
 }
 const save=icon('Simpan perubahan kegiatan','m5 12 4 4L19 6',persist);
 const cancel=icon('Batalkan perubahan kegiatan','M18 6 6 18M6 6l12 12',()=>{draft.values={...original};draft.message='';for(const key of keys){fields[key].value=original[key];fields[key].dispatchEvent(new __f4.globals.Event('change'))}sync()});
 const edit=icon('Edit detail kegiatan','M4 20l4-1 12-12-4-4L4 15zM14 5l5 5',()=>showForm(record));
 const del=icon('Hapus kegiatan','M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 10v7m4-7v7',()=>removeContentRecord(record,'agenda',del),true);
 const note=node('small',undefined,'f4-arisan-inline-note');note.setAttribute('role','status');controls.append(save,cancel,edit,del);action.append(controls,note);
 const dirty=()=>keys.some(k=>draft.values[k]!==original[k]);
 function problem(){
  const {starts_on:a,ends_on:b}=draft.values;
  return b&&!a?'Isi tanggal mulai terlebih dahulu.':a&&b&&b<a?'Tanggal selesai sebelum tanggal mulai.':'';
 }
 function sync(){
  const changed=dirty(),invalid=problem(),locked=draft.busy||draft.uncertain;
  save.hidden=!changed||draft.uncertain;save.disabled=locked||!changed||!!invalid;
  cancel.hidden=!changed||draft.uncertain;cancel.disabled=locked;
  edit.hidden=del.hidden=changed||draft.uncertain;edit.disabled=del.disabled=locked;
  for(const field of Object.values(fields))field.disabled=locked;
  note.textContent=draft.message||(changed?invalid:'');
 }
 for(const key of keys){const field=fields[key];const change=()=>{draft.values[key]=field.value;if(key==='location')field.title=field.value;if(key==='starts_on'&&!multi){draft.values.ends_on=original.ends_on&&original.ends_on===original.starts_on?field.value:'';fields.ends_on.value=draft.values.ends_on;}draft.message='';sync()};field.addEventListener('input',change);field.addEventListener('change',change)}
 async function persist(){
  if(save.disabled||serial!==requestSerial||active!=='agenda'||!inContext())return;
  const values=Object.fromEntries(keys.filter(k=>draft.values[k]!==original[k]).map(k=>[k,draft.values[k].trim()]));
  if(!Object.keys(values).length||problem())return;
  draft.busy=true;draft.message='Menyimpan…';sync();
  let written=false;
  try{
   await send(base+'agenda',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',id,values})});written=true;
   const fresh=await fetchData('agenda');if(serial!==requestSerial||active!=='agenda')return;
   const confirmed=fresh.find(r=>String(r.id)===id);
   if(!confirmed||Object.entries(values).some(([k,v])=>String(confirmed[k]??'')!==v))throw Error('Baca ulang belum sesuai.');
   agendaInlineDrafts.delete(id);records=records.map(r=>String(r.id)===id?confirmed:r).sort((a,b)=>String(b.starts_on||'').localeCompare(String(a.starts_on||''))||String(b.id).localeCompare(String(a.id)));
   populate();const info=main.querySelector('.f4-admin-note');if(info)info.textContent=records.length+' data · Kegiatan tersimpan';
  }catch(error){if(serial!==requestSerial||active!=='agenda')return;draft.uncertain=written;draft.message=written?'Tersimpan; muat ulang untuk verifikasi.':'Gagal menyimpan: '+error.message}
  finally{draft.busy=false;if(serial===requestSerial&&active==='agenda'){if(tr.isConnected)sync();else if(agendaInlineDrafts.get(id)===draft)populate()}}
 }
 sync();
}

// Keep the existing mobile inline controls; desktop starts in a readable
// state and opens the existing validated editor only when requested.
function mountScheduleDesktopRead(tr,record,action,kind){
 const agenda=kind==='agenda';
 const value=(v)=>String(v??'').trim()||'—';
 const date=(v)=>agendaRangeText(String(v||'').slice(0,10),'');
 const values=agenda?[
  [2,agendaRangeText(String(record.starts_on||'').slice(0,10),String(record.ends_on||'').slice(0,10))],
  [3,value(record.event_time).replace(/^(\d\d:\d\d):\d\d$/,'$1')],
  [4,value(record.location)],[5,value(record.status)]
 ]:[[3,date(record.period_on)],[4,value(record.status)]];
 for(const [index,text] of values){
  const cell=tr.cells[index],inline=node('div',undefined,'f4-schedule-inline');
  inline.append(...cell.childNodes);cell.append(inline);
  const read=node('span',text,'f4-schedule-read');
  if(index===(agenda?5:4))read.dataset.state=String(record.status||'');
  cell.append(read);
 }
 const inline=node('div',undefined,'f4-schedule-inline');
 inline.append(...action.childNodes);action.append(inline);
 const controls=node('div',undefined,'f4-schedule-read f4-schedule-read-actions');
 function icon(label,path,handler,danger=false){
  const b=btn(label,handler,'f4-pub-action'+(danger?' is-danger':''));
  b.title=label;b.setAttribute('aria-label',label);b.setAttribute('data-f4-keep-label','');
  const svg=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const p=__f4.globals.document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);b.replaceChildren(svg);return b;
 }
 const edit=icon(agenda?'Edit kegiatan':'Edit jadwal arisan','M4 20l4-1 12-12-4-4L4 15zM14 5l5 5',()=>{
  if(agenda)agendaInlineDrafts.delete(String(record.id));else arisanInlineDrafts.delete(String(record.id));
  showForm(record);
 });
 const del=icon(agenda?'Hapus kegiatan':'Hapus jadwal arisan','M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 10v7m4-7v7',()=>removeContentRecord(record,kind,del),true);
 controls.append(edit,del);action.append(controls);
}
function populate(){
 const list=__f4.globals.document.getElementById('f4-admin-list');if(!list)return;
 list.replaceChildren();
 const query=filter.trim().toLowerCase();
 const def=types[active];
 const rows=records.filter(x=>(active!=='arisan'||arisanRoundOf(x.id)===arisanRoundSelection)&&(active!=='obligations'||showZeroObligations||obligationActive(x))&&(!query||__f4.globals.JSON.stringify(x).toLowerCase().includes(query)));
 if(active==='jersey'){populateJersey(rows,list,query);return;}
 if(active==='projects'||active==='banners'){populatePublications(rows,list);return;}
 if(['arisan','agenda','documentation','inventory','meetings','obligations'].includes(active)){
  const fields={
   arisan:[['host_name','Nama tuan rumah'],['house_arisan','No. rumah'],['period_on','Jadwal'],['status','Status']],
   agenda:[['title','Nama kegiatan'],['starts_on','Tanggal'],['event_time','Jam (WIB)'],['location','Lokasi'],['status','Status']],
   documentation:[['title','Judul dokumentasi'],['event_on','Tanggal'],['category','Kategori'],['drive_url','Album / Drive'],['visibility','Akses']],
   inventory:[['name','Nama barang'],['quantity','Jumlah'],['unit','Satuan'],['category','Kategori'],['description','Kondisi / Keterangan']],
   meetings:[['title','Judul rapat'],['meeting_on','Tanggal'],['summary','Ringkasan'],['document_ref','Dokumen']],
   obligations:[['nama','Nama warga'],['rumah','Rumah'],['qty_iuran_bulanan','Iuran bulanan'],['qty_kebersihan','Kebersihan'],['qty_kas_lorong','Kas lorong'],['qty_arisan','Arisan']],
   jersey:[['group_key','Kelompok'],['package_type','Pesanan'],['sort_order','No'],['resident','Nama & Rumah'],['sleeves','Lengan'],['size','Ukuran'],['back_name','Nama Punggung'],['back_number','Nomor Punggung'],['nominal_rp','Nilai Pesanan'],['payment_status','Status Pembayaran'],['method','Keterangan']]
  }[active];
  const scroll=node('div',__f4.globals.undefined,'f4-obligation-scroll');
  const table=node('table',__f4.globals.undefined,'f4-obligation-grid'),thead=node('thead'),head=node('tr');table.dataset.module=active;
  head.append(node('th','No','f4-admin-row-no'));for(const [,label] of fields)head.append(node('th',label));
  head.append(node('th','Aksi'));thead.append(head);table.append(thead);
  const body=node('tbody');
  const dateText=v=>{const raw=(0,__f4.globals.String)(v||'');const m=raw.match(/^(\d{4})-(\d\d)-(\d\d)/);return m?m[3]+'/'+m[2]+'/'+m[1]:raw};
  const showValue=(x,key)=>{
   const raw=x[key];
   if(active==='arisan'&&(key==='host_name'||key==='house_arisan')){
    const full=(0,__f4.globals.String)(x.host_name||'').trim(),match=full.match(/\b([A-Z]\d{1,2}\s*\/\s*\d{1,3})\s*$/i);
    const storedHouse=(0,__f4.globals.String)(x.house_arisan||x.rumah||'').trim();
    const house=storedHouse|| (match?match[1].replace(/\s/g,'').toUpperCase():'—');
    const name=match?full.slice(0,match.index).replace(/[—,\s]+$/,'').trim()||full:full;
    if(key==='house_arisan')return node('span',house);
    const host=node('div',undefined,'f4-arisan-host');
    const status=String(x.status??'').trim();
    const marker=node('span',status||'Belum diatur','f4-arisan-mobile-status');
    marker.dataset.state=status.toLowerCase()==='sudah'?'done':status.toLowerCase()==='belum'?'pending':'other';
    marker.title='Status arisan: '+(status||'Belum diatur');
    host.append(node('span',name,'f4-arisan-host-name'),marker);
    return host;
   }
   if(key==='drive_url'||key==='document_ref'){
    if(!raw)return node('span','Belum ada','f4-admin-muted');
    try{const url=new __f4.globals.URL(raw);if(!['https:','http:'].includes(url.protocol))throw (0,__f4.globals.Error)();
     const a=node('a','Buka tautan ↗');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.className='f4-admin-source-link';return a;}
    catch{return node('span','Tautan perlu diperiksa','f4-admin-muted')}
   }
   const v=key==='category'&&x._f4_bank_kind
    ?(bankScoped(x)?'Bank Sampah':'Belum ditentukan')+' • '+bankCategoryLabel(raw)
    :raw==null||raw===''?'—':(0,__f4.globals.String)(raw);
   const formatted=key==='nominal_rp'?'Rp '+(0,__f4.globals.Number)(raw||0).toLocaleString('id-ID'):/(_on|starts_on|ends_on)$/.test(key)?dateText(v):v;
   const cell=node('span',formatted);if(key==='description'||key==='summary')cell.className='f4-admin-truncate';
   return cell;
  };
  for(const x of rows){
   const tr=node('tr');tr.append(node('td',(0,__f4.globals.String)(body.rows.length+1),'f4-admin-row-no'));
   for(const [key] of fields){
     const td=node('td');
     td.append(showValue(x,key));
     tr.append(td);
   }
   const action=node('td');
   if(active==='arisan')mountArisanInline(tr,x,action);
   else if(active==='agenda')mountAgendaInline(tr,x,action);
   else if(active==='obligations'){
     const controls=node('div',__f4.globals.undefined,'f4-obligation-row-actions');
     controls.append(f4ObligationActionIcon('edit',()=>showForm(x)));
     if(obligationActive(x))controls.append(f4ObligationActionIcon('hapus',()=>removeObligation(x)));
     action.append(controls);
   }else action.append(def.section==='portal'?deletionActions(x):btn('Edit',()=>showForm(x)));
   if(active==='arisan'||active==='agenda')mountScheduleDesktopRead(tr,x,action,active);
   tr.append(action);body.append(tr);
  }
  if(!rows.length){const tr=node('tr'),td=node('td','Tidak ada data yang cocok.');td.colSpan=fields.length+2;tr.append(td);body.append(tr)}
  table.append(body);scroll.append(table);list.append(scroll);return;
 }
 for(const x of rows){
  const item=node('article',__f4.globals.undefined,'f4-admin-item');
  const info=node('div');
  const title=x.title||x.name||x.nama||x.contribution_type||x.setting_key||x.id;
  info.append(node('strong',active==='tariffs'?({IURAN_BULANAN:'Setoran RT',KEBERSIHAN:'Kebersihan',KAS_LORONG:'Kas Lorong',ARISAN:'Arisan'}[title]||title):title||'Tanpa judul'));
  const detail=active==='tariffs'
    ?['Rp '+(0,__f4.globals.Number)(x.amount_rp||0).toLocaleString('id-ID'),title==='KEBERSIHAN'?'Rp20.000 s.d. Nov 2026 · Rp25.000 mulai Des 2026':''].filter(__f4.globals.Boolean).join(' · ')
    :[x.starts_on||x.event_on||x.meeting_on||x.rumah||'',x.status||x.visibility||''].filter(__f4.globals.Boolean).join(' • ');
  if(detail)info.append(node('small',detail));
  else item.classList.add('f4-inline-record');
  item.append(info);if(!(active==='tariffs'&&title==='KEBERSIHAN'))item.append(def.section==='portal'?deletionActions(x):btn('Edit',()=>showForm(x)));list.append(item);
 }
 if(!rows.length)list.append(node('p','Tidak ada data yang cocok.','f4-admin-note'));
}
function jerseyPrintOrderRecap(rows,esc){
 const groupSizes={dewasa:new __f4.globals.Map(),anak:new __f4.globals.Map()};
 const sleeves={pendek:0,panjang:0,belum:0};
 const packages={atasan:0,set:0,belum:0};
 const validGroups=new __f4.globals.Set(['bapak','ibu','anak']);
 const included=(rows||[]).filter(row=>validGroups.has((0,__f4.globals.String)(row.group_key||'').trim().toLowerCase()));
 for(const row of included){
  const group=(0,__f4.globals.String)(row.group_key||'').trim().toLowerCase()==='anak'?'anak':'dewasa';
  const rawSize=(0,__f4.globals.String)(row.size||'').trim().replace(/\s*\((?:kids?|anak(?:-anak)?)\)\s*/ig,'').trim();
  const size=rawSize&&!/^(?:-|—|tidak ada)$/i.test(rawSize)?rawSize.toUpperCase():'Belum diisi';
  const sizes=groupSizes[group];
  sizes.set(size,(sizes.get(size)||0)+1);
  const sleeve=(0,__f4.globals.String)(row.sleeves||'').trim().toLowerCase();
  if(sleeve.includes('panjang'))sleeves.panjang++;
  else if(sleeve.includes('pendek'))sleeves.pendek++;
  else sleeves.belum++;
  const packageType=(0,__f4.globals.String)(row.package_type||'').trim().toLowerCase();
  if(packageType==='set')packages.set++;
  else if(packageType==='atasan')packages.atasan++;
  else packages.belum++;
 }
 const order=['XXS','XS','S','M','L','XL','XXL','2XL','XXXL','3XL','XXXXL','4XL','5XL','6XL','BELUM DIISI'];
 const indexOf=size=>{const i=order.indexOf(size.toUpperCase());return i<0?order.length:i};
 const sizeLine=group=>{
  const items=__f4.globals.Array.from(groupSizes[group].entries()).sort((a,b)=>indexOf(a[0])-indexOf(b[0])||a[0].localeCompare(b[0],'id'));
  return items.length?items.map(([size,n])=>esc(size)+' <b>'+n+'</b>').join(' &nbsp;•&nbsp; '):'—';
 };
 const row=(name,details)=>'<div class="f4-jersey-recap-item"><strong>'+name+':</strong> <span>'+details+'</span></div>';
 const missingSleeves=sleeves.belum?' &nbsp;•&nbsp; Belum diisi <b>'+sleeves.belum+'</b>':'';
 const missingPackage=packages.belum?' &nbsp;•&nbsp; Belum ditentukan <b>'+packages.belum+'</b>':'';
 return '<section class="f4-jersey-order-recap"><h2>Ringkasan Pesanan</h2>'+
  '<div class="f4-jersey-recap-grid">'+
   row('Ukuran Dewasa',sizeLine('dewasa'))+
   row('Ukuran Anak',sizeLine('anak'))+
   row('Lengan','Pendek <b>'+sleeves.pendek+'</b> &nbsp;•&nbsp; Panjang <b>'+sleeves.panjang+'</b>'+missingSleeves)+
   row('Jenis Pesanan','Atasan saja <b>'+packages.atasan+'</b> &nbsp;•&nbsp; Atasan + Celana <b>'+packages.set+'</b>'+missingPackage)+
  '</div></section>';
}
function readJerseyAppendixPhoto(file){
 return new __f4.globals.Promise((resolve,reject)=>{
  const reader=new __f4.globals.FileReader();
  reader.onload=()=>resolve({name:file.name||'Foto desain',src:(0,__f4.globals.String)(reader.result||'')});
  reader.onerror=()=>reject(new __f4.globals.Error('Foto desain gagal dibaca: '+file.name));
  reader.readAsDataURL(file);
 });
}
function printJerseyReport(includeFunds=null,designPhotos=[]){
 if(active!=='jersey'||!__f4.globals.Array.isArray(records)||!records.length){
  __f4.window.f4UiDialog.alert('Belum ada pesanan Jersey untuk dicetak.');return;
 }

 if(includeFunds===null){
  __f4.globals.document.getElementById('f4-jersey-print-options')?.remove();
  const veil=node('div',__f4.globals.undefined,'f4-jersey-print-veil');veil.id='f4-jersey-print-options';
  const dialog=node('section',__f4.globals.undefined,'f4-jersey-print-dialog');
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
  dialog.setAttribute('aria-labelledby','f4-jersey-print-title');
  const title=node('h3','Cetak Laporan Jersey');title.id='f4-jersey-print-title';
  dialog.append(title,node('p','Pilih laporan dengan format A4 portrait.','f4-jersey-print-hint'));
  const choices=node('div',__f4.globals.undefined,'f4-jersey-print-choices');
  for(const [value,label,desc] of [
   ['all','Laporan lengkap','Data pesanan dan rincian dana pembayaran.'],
   ['no-funds','Tanpa laporan dana','Hanya nama pemesan, paket, ukuran, lengan, dan nama/nomor punggung.']]){
   const item=node('label',__f4.globals.undefined,'f4-jersey-print-choice');
   const radio=__f4.globals.document.createElement('input');radio.type='radio';radio.name='f4-jersey-print-mode';radio.value=value;radio.checked=value==='all';
   const detail=node('span');detail.append(node('strong',label),node('small',desc));
   item.append(radio,detail);choices.append(item);
  }
  const attach=node('label',__f4.globals.undefined,'f4-jersey-print-choice');
  const includeAppendix=__f4.globals.document.createElement('input');includeAppendix.type='checkbox';
  const attachText=node('span');attachText.append(node('strong','Lampiran Foto Desain'),
    node('small','Foto dicetak di halaman terpisah setelah laporan, bukan di dalam tabel.'));
  attach.append(includeAppendix,attachText);
  const photoInput=__f4.globals.document.createElement('input');
  photoInput.type='file';photoInput.accept='image/png,image/jpeg,image/webp';photoInput.multiple=true;
  photoInput.setAttribute('aria-label','Pilih foto desain jersey untuk lampiran');
  photoInput.style.width='100%';photoInput.style.marginTop='8px';photoInput.hidden=true;
  const photoHint=node('p','Pilih hingga 4 foto JPG, PNG, atau WebP (maksimal 8 MB per foto).','f4-jersey-print-hint');
  photoHint.hidden=true;photoHint.style.margin='6px 0 0';
  includeAppendix.onchange=()=>{photoInput.hidden=!includeAppendix.checked;photoHint.hidden=!includeAppendix.checked};
  photoInput.onchange=()=>{if(photoInput.files?.length)includeAppendix.checked=true};
  const actions=node('div',__f4.globals.undefined,'f4-jersey-print-actions');
  actions.append(btn('Batal',()=>veil.remove(),'f4-jersey-print-cancel'),btn('Pratinjau PDF',async()=>{
   const choice=choices.querySelector('input:checked')?.value;
   let photos=[];
   if(includeAppendix.checked){
    const files=__f4.globals.Array.from(photoInput.files||[]);
    if(!files.length){__f4.window.f4UiDialog.alert('Pilih foto desain untuk halaman lampiran.');return}
    if(files.length>4||files.some(f=>f.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))){
     __f4.window.f4UiDialog.alert('Maksimal 4 foto JPG/PNG/WebP, masing-masing hingga 8 MB.');return;
    }
    try{photos=await __f4.globals.Promise.all(files.map(readJerseyAppendixPhoto))}
    catch(error){__f4.window.f4UiDialog.alert(error.message);return}
   }
   veil.remove();printJerseyReport(choice!=='no-funds',photos);
  },'f4-jersey-print-submit'));
  dialog.append(choices,attach,photoInput,photoHint,actions);veil.append(dialog);
  veil.onclick=e=>{if(e.target===veil)veil.remove()};
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();veil.remove()}});
  __f4.globals.document.body.append(veil);choices.querySelector('input:checked')?.focus();return;
 }

 const esc=v=>(0,__f4.globals.String)(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>'Rp '+(0,__f4.globals.Number)(v||0).toLocaleString('id-ID');
 const sections=[];
 let allOrders=0,allTotal=0,allReceived=0,allTitipan=0,allOutstanding=0;
 const paymentReport=jerseyPaymentSummary(records);
 const orderRecap=jerseyPrintOrderRecap(records,esc);
 for(const [kind,label] of [['bapak','Bapak-Bapak'],['ibu','Ibu-Ibu'],['anak','Anak-anak']]){
  const people=records.filter(x=>(0,__f4.globals.String)(x.group_key||'').toLowerCase()===kind)
   .sort((a,b)=>(0,__f4.globals.Number)(a.sort_order||0)-(0,__f4.globals.Number)(b.sort_order||0));
  let total=0,received=0,titipan=0,outstanding=0;
  const rows=people.map(x=>{
   const invoice=(0,__f4.globals.Number)(x.nominal_rp||0),paid=paidJerseyAmount(x),back=jerseyBackParts(x);
   total+=invoice;received+=paid;outstanding+=__f4.globals.Math.max(0,invoice-paid);titipan+=__f4.globals.Math.max(0,paid-invoice);
   return '<tr><td class="center">'+esc(x.sort_order??'-')+'</td><td>'+esc(x.resident)+'</td>'+
    '<td>'+esc(jerseyPackageLabel(x.package_type))+'</td><td>'+esc(x.sleeves||'-')+'</td><td>'+esc(x.size||'-')+'</td>'+
    '<td>'+esc(back.name||'-')+'</td><td class="center">'+esc(back.number||'-')+'</td>'+
    (includeFunds?'<td class="number">'+money(invoice)+'</td>'+
      '<td class="number">'+money(paid)+'</td><td>'+esc(x.payment_status||'-')+'</td>':'')+'</tr>';
  }).join('');
  allOrders+=people.length;allTotal+=total;allReceived+=received;allOutstanding+=outstanding;allTitipan+=titipan;
  sections.push('<section><h2>Pesanan '+label+' ('+people.length+' orang)</h2>'+
   '<table><thead><tr><th>No</th><th>Nama & Rumah</th><th>Pesanan</th><th>Lengan</th><th>Ukuran</th>'+
   '<th>Nama Punggung</th><th>No. Punggung</th>'+
   (includeFunds?'<th>Nilai</th><th>Masuk</th><th>Status</th>':'')+'</tr></thead>'+
   '<tbody>'+(rows||'<tr><td colspan="'+(includeFunds?10:7)+'">Belum ada pesanan.</td></tr>')+'</tbody></table>'+
   (includeFunds?'<p class="sub">Nilai pesanan: '+money(total)+' &nbsp;|&nbsp; Dana masuk: '+money(received)+
   ' &nbsp;|&nbsp; Kekurangan: '+money(outstanding)+' &nbsp;|&nbsp; Titipan: '+money(titipan)+'</p>':'')+'</section>');
 }
 const date=new __f4.globals.Date().toLocaleDateString('id-ID',{dateStyle:'long'});
 const appendixPages=[];
 if(__f4.globals.Array.isArray(designPhotos)){
  const photos=designPhotos.filter(p=>p&&/^data:image\/(?:png|jpeg|webp);base64,/i.test(p.src)).slice(0,4);
  for(let i=0;i<photos.length;i+=2){
   const group=photos.slice(i,i+2);
   appendixPages.push('<section class="f4-jersey-appendix">'+
    '<header><h1>LAMPIRAN — FOTO DESAIN JERSEY</h1>'+
    '<p class="meta">Flamboyan 4 • '+esc(date)+' • Halaman Lampiran '+(__f4.globals.Math.floor(i/2)+1)+'</p></header>'+
    '<div class="f4-jersey-appendix-grid">'+group.map((p,index)=>
     '<figure><img src="'+esc(p.src)+'" alt="Foto desain jersey '+(i+index+1)+'">'+
     '<figcaption>'+esc(p.name||'Desain Jersey '+(i+index+1))+'</figcaption></figure>').join('')+
    '</div></section>');
  }
 }
 // Inline SVG is printable *content*, not a browser-suppressed CSS background.
 // It preserves the blue table headers even when Firefox's "Print backgrounds"
 // option is disabled when the Superadmin saves the report as PDF.
 const paintedSections=sections.join('').replace(/<th>([^<]*)<\/th>/g,(_tag,label)=>
  '<th><svg class="f4-print-th-fill" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 10 10" preserveAspectRatio="none">'+
  '<rect x="0" y="0" width="10" height="10" fill="#E8F0FA"/></svg>'+
  '<span class="f4-print-th-label">'+label+'</span></th>');
 const html='<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Jersey Flamboyan 4</title>'+
 '<style>@page{size:A4 portrait;margin:8mm 10mm 9mm}*{box-sizing:border-box}body{font:8.7px/1.22 Arial,sans-serif;color:#17223b;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}'+
 'h1{font-size:15px;margin:0 0 3px}h2{font-size:10.5px;margin:8px 0 4px;break-after:avoid}header{border-bottom:1.5px solid #000;padding-bottom:6px;margin-bottom:7px}section{break-inside:auto}'+
 'p{margin:3px 0}.meta{color:#475569;font-size:8px}.summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:6px 0;break-inside:avoid}.box{border:1px solid #000;min-width:0;padding:4px 4px;border-radius:4px}'+
 '.box strong{display:block;font-size:10px;margin-top:2px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 4px}thead{display:table-header-group}'+
 'th{background:#e8f0fa;position:relative;isolation:isolate;-webkit-print-color-adjust:exact;print-color-adjust:exact}'+
 '.f4-print-th-fill{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}'+
 '.f4-print-th-label{position:relative;z-index:1}'+
 'th,td{border:1px solid #000;padding:2px 2px;vertical-align:middle;overflow-wrap:anywhere;font-size:8.4px;line-height:1.14}'+
 'tr{break-inside:avoid}th{text-align:left}.number{text-align:right;white-space:normal}.center{text-align:center}.sub{font-weight:bold;margin:3px 0 5px;font-size:8px}'+
 '.approval{text-align:right;margin-top:12px;break-inside:avoid;font-size:8px}.approval strong{display:block;margin-top:22px}'+
 '.foot{font-size:8px;color:#64748b;border-top:1px solid #000;margin-top:8px;padding-top:4px}'+
 '.f4-jersey-order-recap{border-top:1px solid #cbd5e1;border-bottom:1px solid #cbd5e1;padding:4px 0;margin:5px 0 6px;break-inside:avoid}'+
 '.f4-jersey-order-recap h2{font-size:10.5px;margin:0 0 3px}'+
 '.f4-jersey-recap-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:2px 10px}'+
 '.f4-jersey-recap-item{min-width:0;font-size:9px;line-height:1.25;overflow-wrap:break-word}'+
 '.f4-jersey-recap-item strong{white-space:nowrap}'+
 "@media screen{body{max-width:850px;margin:16px auto;padding:0 12px}}\n@media print{\nbody.no-funds{font-size:11.5px;line-height:1.3}\nbody.with-funds{font-size:10.1px;line-height:1.22}\nbody h1{font-size:16px;line-height:1.25;margin:0 0 4px}\nbody h2{font-size:12px;line-height:1.25;margin:10px 0 5px}\nbody .meta{font-size:9.5px;line-height:1.3}\nbody .summary{margin:7px 0;gap:5px}\nbody .box{padding:5px;font-size:10px}\nbody .box strong{font-size:11px}\nbody table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 7px}\nbody.no-funds th,body.no-funds td{\nfont-size:11.5px;line-height:1.25;padding:4px 4px}\nbody.with-funds th,body.with-funds td{\nfont-size:10.1px;line-height:1.19;padding:3px 3px}\nbody tr{break-inside:avoid}\nbody .sub{font-size:9.5px;line-height:1.3;margin:4px 0 5px}\nbody .approval{margin-top:15px;font-size:10px;line-height:1.3;break-inside:avoid}\nbody .approval strong{margin-top:25px;font-size:10px}\nbody .foot{font-size:9px;margin-top:9px;padding-top:5px}\nbody th{background:#e8f0fa;-webkit-print-color-adjust:exact;print-color-adjust:exact}\n}\n\n@media print{\n  body.no-funds th,body.no-funds td{\n    font-size:11.5px;line-height:1.22;padding:3.5px 4px\n  }\n  body.with-funds th,body.with-funds td{\n    font-size:10.8px;line-height:1.2;padding:3.2px\n  }\n  body.no-funds table :is(th,td):nth-child(1){width:5%}\n  body.no-funds table :is(th,td):nth-child(2){width:32%}\n  body.no-funds table :is(th,td):nth-child(3){width:17%}\n  body.no-funds table :is(th,td):nth-child(4){width:9%}\n  body.no-funds table :is(th,td):nth-child(5){width:9%}\n  body.no-funds table :is(th,td):nth-child(6){width:18%}\n  body.no-funds table :is(th,td):nth-child(7){width:10%}\n  body.with-funds table :is(th,td):nth-child(1){width:4%}\n  body.with-funds table :is(th,td):nth-child(2){width:19%}\n  body.with-funds table :is(th,td):nth-child(3){width:11%}\n  body.with-funds table :is(th,td):nth-child(4){width:7%}\n  body.with-funds table :is(th,td):nth-child(5){width:7%}\n  body.with-funds table :is(th,td):nth-child(6){width:15%}\n  body.with-funds table :is(th,td):nth-child(7){width:8%}\n  body.with-funds table :is(th,td):nth-child(8){width:10%}\n  body.with-funds table :is(th,td):nth-child(9){width:9%}\n  body.with-funds table :is(th,td):nth-child(10){width:10%}\n  body.no-funds table th:nth-child(7),body.with-funds table th:nth-child(7){text-align:center}\n}\n\n@media print{\n .f4-jersey-finance-compact{font-size:9px;line-height:1.25;margin:5px 0 7px;padding:4px 6px;border:1px solid #000;break-inside:avoid}\n .f4-jersey-finance-compact>div+div{margin-top:2px}\n .f4-jersey-finance-compact strong{color:#263650}\n}\n\n.f4-jersey-appendix{break-before:page;page-break-before:always;padding-top:0}\n.f4-jersey-appendix header{margin-bottom:12px}\n.f4-jersey-appendix-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:9mm}\n.f4-jersey-appendix figure{margin:0;min-width:0;break-inside:avoid;display:flex;flex-direction:column;align-items:center}\n.f4-jersey-appendix img{display:block;width:100%;height:auto;max-height:113mm;object-fit:contain}\n.f4-jersey-appendix figcaption{text-align:center;font-size:10px;margin-top:6px;overflow-wrap:anywhere}\n</style></head><body class=\""+(includeFunds?'with-funds':'no-funds')+'">'+
 '<header><h1>LAPORAN PESANAN JERSEY WARGA FLAMBOYAN 4</h1>'+
 '<p class="meta">RT 001 RW 026 Pesona Kahuripan 2 • Dicetak '+esc(date)+' • A4 Portrait • '+(includeFunds?'Lengkap':'Tanpa dana')+'</p></header>'+
 (includeFunds?'<div class="summary"><div class="box">Jumlah Pemesan<strong>'+allOrders+' orang</strong></div>'+
 '<div class="box">Nilai Seluruh Pesanan<strong>'+money(allTotal)+'</strong></div>'+
 '<div class="box">Dana Terkumpul<strong>'+money(allReceived)+'</strong></div>'+
 '<div class="box">Sisa Kekurangan<strong>'+money(allOutstanding)+'</strong></div></div><p class="meta"><strong>Titipan sementara: '+money(allTitipan)+'</strong> — sudah termasuk uang diterima, belum dihitung sebagai pesanan celana</p>':
 '<p class="meta">Total pemesan: <strong>'+allOrders+' orang</strong></p>')+
 (includeFunds?
  '<div class="f4-jersey-finance-compact">'+
    '<div><strong>Status pembayaran:</strong> Lunas <b>'+paymentReport.lunas+'</b> • Belum lunas <b>'+paymentReport.belumLunas+
       '</b> (DP '+paymentReport.dp+' • Belum bayar '+paymentReport.belumBayar+')</div>'+
    '<div><strong>Dana menurut metode:</strong> QRIS <b>'+money(paymentReport.qris)+
       '</b> • Cash <b>'+money(paymentReport.cash)+
       '</b> • Metode belum jelas <b>'+money(paymentReport.perluRinci)+
       '</b> • Berdasarkan status lama <b>'+money(paymentReport.nominalLama)+'</b></div>'+
  '</div>':'')+
 orderRecap+
 paintedSections+
 (includeFunds?'<p class="meta">Catatan: nilai dari status pembayaran lama ('+money(paymentReport.nominalLama)+') masih perkiraan, belum termasuk nominal penerimaan terkonfirmasi. Metode belum jelas ('+money(paymentReport.perluRinci)+') harus ditelusuri sebelum diklasifikasikan sebagai QRIS/Cash. Titipan tidak mengurangi kekurangan pemesan lain.</p>':'')+
 '<div class="approval">Mengetahui, Humas Flamboyan 4<strong>Heri Juwandi</strong></div>'+
 '<p class="foot">Sumber: data pesanan Jersey pada flamboyan4.web.id</p>'+
 appendixPages.join('')+
 '</body></html>';
 __f4.globals.F4Pdf.openHTML(html);
}
// One layout and destination selector for both content collections.
// A destination change uses the audited atomic transfer API; no local copying.
function showUnifiedForm(kind,record=null,defaultDestination='portal'){
 if(!inContext()||adminFormPopup||meetingPopupClose)return;
 editing=true;
 const isDoc=kind==='documentation';
 const source=record?record._f4_bank_kind?'bank-sampah':'portal':defaultDestination;
 const listKind=source==='bank-sampah'?(isDoc?'bank_albums':'bank_inventory'):kind;
 const originalKind=active,formSerial=requestSerial;
 const returnToList=()=>{popup.close(true);return __f4.window.f4SuperadminSwitchModule?__f4.window.f4SuperadminSwitchModule(originalKind):__f4.window.openSuperadminEditor(originalKind)};
 const label=isDoc?'Dokumentasi':'Inventaris';
 const form=node('form',__f4.globals.undefined,'f4-admin-editor');
 const popup=mountAdminFormPopup(form,(record?'Edit ':'Tambah ')+label,{onClose:()=>{editing=false}});if(!popup){editing=false;return}
 const scopeWrap=node('label',__f4.globals.undefined,'f4-content-destination'),scopeLabel=node('span','Tujuan publikasi'),
  scope=node('select');
 scope.name='destination';
 scope.append(new __f4.globals.Option('Portal Utama','portal'),new __f4.globals.Option('Bank Sampah','bank-sampah'));
 scope.value=source;
 scopeWrap.append(scopeLabel,scope);
 if(record){
  const transfer=node('details',__f4.globals.undefined,'f4-transfer-options');
  transfer.append(node('summary','Pindahkan ke portal lain'),scopeWrap);form.append(transfer);
 }else{scope.disabled=true;form.append(scopeWrap)}
 const grid=node('div',__f4.globals.undefined,'f4-admin-fields');form.append(grid);
 const fields={},formField=(key,label,type='text',val='',required=false)=>{
  const input=bankField(grid,key,label,type,val,required);fields[key]=input;return input;
 };
 const legacyInventoryCategory=record?._f4_bank_kind==='bank_inventory'
  ?(0,__f4.globals.String)(record.condition||'').match(/^Kategori:\s*([^\n]+)/i)?.[1]||'' : '';
 const rawCategory=legacyInventoryCategory||(0,__f4.globals.String)(record?.category||'').replace(/^(?:Bank Sampah|Portal Utama)\s*[:/]\s*/i,'');
 let fromUrl=(0,__f4.globals.String)(record?.drive_url||record?.photo_ref||'');
 const descRaw=(0,__f4.globals.String)(record?.description||record?.condition||'');
 const folderLine=descRaw.match(/(?:^|\n)Tautan folder:\s*(https:\/\/\S+)/i);
 if(!fromUrl&&folderLine)fromUrl=folderLine[1];
 const cleanDesc=folderLine?descRaw.replace(folderLine[0],'').trim():descRaw.replace(/^Kategori:\s*[^\n]+\n?/i,'');
 if(isDoc){
  formField('title','Judul dokumentasi','text',record?.title||'',true);
  formField('event_on','Tanggal kegiatan','date',record?.event_on||'');
  formField('description','Deskripsi','textarea',cleanDesc);
  formField('url','Tautan album/folder Google Drive (foto dan video)','url',fromUrl);
  formField('category','Kategori dokumentasi','select');
  formField('sort_order','Urutan','number',record?.sort_order??0).min='0';
  formField('visibility','Akses','select');
  formField('active','Aktif','select');
 }else{
  const condition=(0,__f4.globals.String)(record?.condition||'');
  const parsedCategory=condition.match(/^Kategori:\s*([^\n]+)/i)?.[1]||'';
  formField('name','Nama barang','text',record?.name||'',true);
  const amount=formField('quantity','Jumlah','number',record?.quantity??1,true);amount.min='0.001';amount.step='0.001';
  formField('unit','Satuan','text',record?.unit||'unit');
  formField('description','Kondisi, lokasi dan keterangan barang','textarea',record?._f4_bank_kind?condition.replace(/^Kategori:\s*[^\n]+\n?/i,'').trim()||record?.location||'':record?.description||'');
  formField('category','Kategori barang','select');
  formField('url','Tautan foto barang (Google Drive)','url',fromUrl);
  formField('visibility','Akses','select');
  if(parsedCategory)fields.category.dataset.originalCategory=parsedCategory;
 }
 arrangeAdminFields(grid,isDoc?[['title'],[['event_on',2],['category',2]],['description'],['url'],[['sort_order',1],['visibility',2],['active',2]]]:[[['name',3],['quantity',1],['unit',1]],['description'],['url'],[['category',2],['visibility',1]]]);
 const hint=node('p','','f4-admin-note');form.append(hint);
 const media=btn('Buka tautan media',()=>{
  const url=(0,__f4.globals.String)(fields.url.value||'').trim();
  try{const parsed=new __f4.globals.URL(url);if(!['https:','http:'].includes(parsed.protocol))throw (0,__f4.globals.Error)();
   __f4.window.open(parsed.href,'_blank','noopener,noreferrer');
  }catch{hint.textContent='Masukkan tautan Google Drive HTTPS terlebih dahulu.'}
 });
 form.append(media);
 const note=node('p','','f4-admin-message');note.setAttribute('role','status');form.append(note);
 const actions=node('div',__f4.globals.undefined,'f4-warga-form-actions');
 const save=btn('Simpan Perubahan',()=>form.requestSubmit(),'f4-admin-primary');
 actions.append(btn('Batal',()=>popup.close()),save);form.append(actions);
 const categories=()=>{
  const selected=(0,__f4.globals.String)(fields.category.value||'').trim()||rawCategory||(0,__f4.globals.String)(fields.category.dataset.originalCategory||'');
  const portal=isDoc?['Kerja Bakti','Arisan','Acara','Lainnya']:['Peralatan','Perlengkapan','Fasilitas','Lainnya'];
  const bank=isDoc?['Kerja Bakti','Penimbangan','Acara','Lainnya']:['Alat Timbang','Peralatan','Perlengkapan','Drop Point','Lainnya'];
  const values=scope.value==='bank-sampah'?bank:portal;
  fields.category.replaceChildren();
  const keepLegacy=scope.value===source&&!isDoc&&rawCategory&&!values.includes(rawCategory);
  for(const option of [...new __f4.globals.Set([...values,...(keepLegacy?[rawCategory]:[])])])
   fields.category.add(new __f4.globals.Option(option,option));
  fields.category.value=values.includes(selected)?selected:keepLegacy?rawCategory:
   values.includes(rawCategory)?rawCategory:values[0];
 };
 const updateOptions=()=>{
  categories();
  fields.visibility.replaceChildren(new __f4.globals.Option('Publik','publik'),new __f4.globals.Option('Privat','privat'));
  fields.visibility.value=record?.visibility||'publik';
  if(scope.value==='bank-sampah'&&!isDoc){
   fields.visibility.value='publik';fields.visibility.disabled=true;
   hint.textContent='Inventaris Bank Sampah ditampilkan sebagai inventaris program. Pilih Portal Utama untuk pengaturan akses publik/privat.';
  }else{
   fields.visibility.disabled=false;
   hint.textContent=scope.value==='bank-sampah'&&isDoc
    ?'Gunakan tautan foto/video langsung agar tampil dalam galeri. Tautan folder tetap disimpan sebagai referensi album.'
    :isDoc?'Untuk banyak foto/video, gunakan satu tautan folder atau album Google Drive.':'Gunakan tautan Google Drive untuk foto barang.';
  }
  if(isDoc){
   const bank=scope.value==='bank-sampah';
   fields.sort_order.disabled=bank;
   fields.active.replaceChildren(new __f4.globals.Option('Ya / aktif','1'),new __f4.globals.Option('Tidak / nonaktif','0'));
   fields.active.value=record?.active===0?'0':'1';
   fields.active.disabled=bank;
  }
 };
 scope.onchange=updateOptions;updateOptions();
 form.onsubmit=async e=>{
  e.preventDefault();if(!form.isConnected||requestSerial!==formSerial||active!==originalKind||form.dataset.f4Saving==='1')return;note.textContent='';
  if(!form.reportValidity())return;
  const value=key=>(0,__f4.globals.String)(fields[key]?.value||'').trim();
  const dest=scope.value;
  const data={category:value('category'),description:value('description'),
   visibility:value('visibility')||'publik',url:value('url')};
  if(isDoc){__f4.globals.Object.assign(data,{title:value('title'),event_on:value('event_on'),
    sort_order:(0,__f4.globals.Number)(value('sort_order')||0),active:fields.active.value==='1'});}
  else{__f4.globals.Object.assign(data,{name:value('name'),quantity:(0,__f4.globals.Number)(value('quantity')),
    unit:value('unit')||'unit',location:''});}
  save.disabled=true;form.dataset.f4Saving='1';note.textContent='Menyimpan perubahan…';
  try{
   const post=(endpoint,obj)=>send(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(obj)});
   if(record&&source!==dest){
    if(!await f4ContentDialog('Konfirmasi pemindahan', 'Pindahkan '+label+' dari '+(source==='portal'?'Portal Utama':'Bank Sampah')+
     ' ke '+(dest==='portal'?'Portal Utama':'Bank Sampah')+'? Data asal tetap disimpan sebagai arsip.','Ya, Pindahkan',false)){note.textContent='Pemindahan dibatalkan.';return;}
    await post(base+'transfer',{kind,source,destination:dest,id:record.id,values:data});
   }else if(dest==='portal'){
    const values=isDoc?{
     title:data.title,event_on:data.event_on,description:data.description,drive_url:data.url,
     category:data.category,sort_order:data.sort_order,visibility:data.visibility,
     active:data.active?1:0
    }:{
     name:data.name,quantity:data.quantity,unit:data.unit,description:data.description,
     category:data.category,photo_ref:data.url,visibility:data.visibility
    };
    if(record){
     const changed={};
     for(const [key,val] of __f4.globals.Object.entries(values))
      if((0,__f4.globals.String)(record[key]??'')!==(0,__f4.globals.String)(val))changed[key]=val;
     if(!__f4.globals.Object.keys(changed).length){note.textContent='Tidak ada perubahan untuk disimpan.';return;}
     await post(base+kind,{action:'save',id:record.id,values:changed});
    }else await post(base+kind,{action:'save',values});
   }else if(isDoc){
    const category=bankCategory(data.category);
    const folder=/drive\.google\.com\/drive\/folders\//i.test(data.url);
    const desc=data.description+(folder&&data.url?'\nTautan folder: '+data.url:'');
    if(record){
     await post(bankApi+'albums/edit',{id:record.id,title:data.title,eventOn:data.event_on,
      description:desc,category,visibility:data.visibility});
     if(data.url&&!folder){
      await post(bankApi+'media-link',{requestKey:'media_'+__f4.globals.crypto.randomUUID().replace(/-/g,''),
       albumId:record.id,mediaType:/\.(mp4|webm)(\?|$)|youtu|youtube/i.test(data.url)?'video':'foto',
       url:data.url,caption:data.title});
     }
    }else{
     const made=await post(bankApi+'albums',{title:data.title,eventOn:data.event_on,
      description:desc,category,visibility:data.visibility});
     if(data.url&&!folder){
      try{await post(bankApi+'media-link',{requestKey:'media_'+__f4.globals.crypto.randomUUID().replace(/-/g,''),
       albumId:made.id,mediaType:/\.(mp4|webm)(\?|$)|youtu|youtube/i.test(data.url)?'video':'foto',
       url:data.url,caption:data.title});}
      catch(error){note.textContent='Album sudah tersimpan tetapi media gagal ditambahkan: '+error.message+'. Periksa daftar sebelum membuat ulang.';return;}
     }
    }
    // Existing media are retained; supplied new links are added, not replaced.
   }else if(record){
    await post(base+'transfer',{kind,source,destination:dest,id:record.id,values:data});
   }else{
    await post(bankApi+'inventory',{requestKey:'stock_'+__f4.globals.crypto.randomUUID().replace(/-/g,''),
     name:data.name,quantity:data.quantity,unit:data.unit,subcategory:data.category,
     location:data.location,description:data.description,photoUrl:data.url});
   }
   if(form.isConnected&&requestSerial===formSerial&&active===originalKind)await returnToList();
  }catch(error){note.textContent='Gagal menyimpan: '+error.message;}
  finally{save.disabled=false;delete form.dataset.f4Saving;}
 };
 __f4.window.f4ModernControls?.scan(form);
}

// Standard compact data editor. Reuse the same modal styling as Hasil Rapat.
let adminFormPopup=null;
function mountAdminFormPopup(form,title,{wide=false,onClose=()=>{},beforeClose=null}={}){
 if(adminFormPopup||meetingPopupClose)return null;
 const doc=__f4.globals.document,previous=doc.activeElement;
 const shade=node('div',undefined,'f4-meeting-shade f4-admin-popup-shade'),panel=node('section',undefined,'f4-meeting-panel'+(wide?' f4-admin-popup-wide':''));
 shade.dataset.action='admin-form-popup';
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','f4-admin-popup-title');
 const head=node('header',undefined,'f4-meeting-head'),heading=node('h3',title);heading.id='f4-admin-popup-title';
 const close=btn('',()=>finish(),'f4-meeting-close');close.title='Tutup';close.setAttribute('aria-label','Tutup');close.dataset.iconOnly='';close.setAttribute('data-f4-keep-label','');
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=doc.createElementNS(svg.namespaceURI,'path');p.setAttribute('d','M18 6 6 18M6 6l12 12');svg.append(p);close.append(svg);
 head.append(heading,close);form.classList.add('f4-meeting-form');panel.append(head,form);shade.append(panel);
 const previousInert=[...main.children].map(n=>[n,n.inert]);for(const [n] of previousInert)n.inert=true;
 const root=main.closest('#f4-account-page');
 root?.classList.add('f4-admin-popup-open');
 main.append(shade);
 let done=false,confirming=false;
 const isBusy=()=>form.dataset.f4Saving==='1';
 function finish(force=false){
  if(done||isBusy()&&!force)return false;
  if(!force&&beforeClose){if(confirming)return false;confirming=true;Promise.resolve().then(beforeClose).then(ok=>{if(ok&&!done&&!isBusy())finish(true)}).catch(()=>{}).finally(()=>{confirming=false});return false;}
  done=true;doc.removeEventListener('keydown',key,true);observer.disconnect();
  if(shade.isConnected)__f4.window.f4ModernControls?.close();
  shade.remove();for(const [n,inert] of previousInert)n.inert=inert;
  root?.classList.remove('f4-admin-popup-open');
  if(adminFormPopup?.form===form)adminFormPopup=null;
  onClose();
  if(previous?.isConnected)previous.focus({preventScroll:true});
  return true;
 }
 function key(e){
  if(done||confirming||!shade.isConnected||doc.body.classList.contains('f4-custom-picker-open')||doc.querySelector('.f4-control-overlay'))return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();return}
  if(e.key!=='Tab')return;
  const items=[...panel.querySelectorAll('button,input,textarea,select,a[href],summary,[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length);
  if(!items.length)return;const first=items[0],last=items.at(-1),focused=doc.activeElement;
  if(e.shiftKey&&(focused===first||!panel.contains(focused))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(focused===last||!panel.contains(focused))){e.preventDefault();first.focus()}
 }
 const observer=new __f4.globals.MutationObserver(()=>{if(!shade.isConnected)finish(true)});
 observer.observe(main,{childList:true});
 doc.addEventListener('keydown',key,true);shade.addEventListener('click',e=>{if(e.target===shade)finish()});
 // Avoid starting a background scroll when using the modal.
 shade.addEventListener('wheel',e=>{if(e.target===shade)e.preventDefault()},{passive:false});
 adminFormPopup={form,close:finish,panel};
 close.focus({preventScroll:true});
 return adminFormPopup;
}
__f4.window.f4MountAdminFormPopup=mountAdminFormPopup;

// Meeting results are short forms: keep the filtered list mounted underneath.
let meetingPopupClose=null;
function showMeetingPopup(record){
 if(!inContext()||active!=='meetings'||meetingPopupClose||adminFormPopup)return;
 const serial=requestSerial,doc=__f4.globals.document,previous=doc.activeElement;
 const shade=node('div',undefined,'f4-meeting-shade'),panel=node('section',undefined,'f4-meeting-panel');
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','f4-meeting-title');
 const head=node('header',undefined,'f4-meeting-head'),title=node('h3',record?'Edit hasil rapat':'Tambah hasil rapat');title.id='f4-meeting-title';
 const close=btn('',()=>dismiss(),'f4-meeting-close');close.title='Tutup';close.setAttribute('aria-label','Tutup');close.dataset.iconOnly='';
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=doc.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M18 6 6 18M6 6l12 12');svg.append(path);close.append(svg);
 head.append(title,close);panel.append(head);shade.append(panel);
 const form=node('form',undefined,'f4-admin-editor f4-meeting-form'),grid=node('div',undefined,'f4-admin-fields');
 const fields={},labels={title:'Judul rapat',meeting_on:'Tanggal rapat',visibility:'Akses',summary:'Ringkasan rapat',document_ref:'URL Google Docs / Drive'};
 const original={};
 for(const key of ['title','meeting_on','visibility','summary','document_ref']){
  const wrap=node('label'),input=node(key==='summary'?'textarea':key==='visibility'?'select':'input');
  if(key==='visibility'){for(const [v,t] of [['publik','Publik'],['privat','Privat']])input.append(new __f4.globals.Option(t,v));}
  else if(key==='summary')input.rows=4;
  else input.type=key==='meeting_on'?'date':key==='document_ref'?'url':'text';
  input.name=key;input.placeholder=labels[key];input.setAttribute('aria-label',labels[key]);input.dataset.f4FieldLabel=labels[key];input.dataset.f4FormControl='1';
  input.required=key==='title';if(key==='title')input.maxLength=500;if(key==='summary')input.maxLength=5000;if(key==='document_ref')input.maxLength=500;
  const raw=String(record?.[key]??(key==='visibility'?'publik':''));original[key]=raw;input.value=raw;fields[key]=input;wrap.append(input);grid.append(wrap);
 }
 arrangeAdminFields(grid,[['title'],['meeting_on','visibility'],['summary'],['document_ref']]);
 const note=node('p','','f4-admin-message');note.setAttribute('role','status');
 const actions=node('div',undefined,'f4-warga-form-actions');
 const cancel=btn('Batal',()=>dismiss()),save=btn('Simpan',()=>{if(form.reportValidity())form.dispatchEvent(new __f4.globals.Event('submit',{bubbles:true,cancelable:true}))},'f4-admin-primary');
 actions.append(cancel,save);form.append(grid,note,actions);panel.append(form);
 let busy=false,committed=false,done=false;
 const previousInert=[...main.children].map(n=>[n,n.inert]);for(const [n] of previousInert)n.inert=true;
 main.append(shade);
 const current=()=>!done&&shade.isConnected&&serial===requestSerial&&active==='meetings'&&inContext();
 function finish(force=false){
  if(done||busy&&!force)return;done=true;
  doc.removeEventListener('keydown',onKey,true);observer.disconnect();
  if(shade.isConnected)__f4.window.f4ModernControls?.close();
  shade.remove();for(const [n,inert] of previousInert)n.inert=inert;
  if(meetingPopupClose===finish)meetingPopupClose=null;
  if(previous?.isConnected)previous.focus({preventScroll:true});
 }
 function dismiss(){if(!busy)finish()}
 function onKey(e){
  if(!current()||doc.body.classList.contains('f4-custom-picker-open'))return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();return}
  if(e.key!=='Tab')return;
  const items=[...panel.querySelectorAll('button,input,textarea,select,a[href]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length);
  if(!items.length)return;
  const first=items[0],last=items.at(-1),focused=doc.activeElement;
  if(e.shiftKey&&(focused===first||!panel.contains(focused))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(focused===last||!panel.contains(focused))){e.preventDefault();first.focus()}
 }
 const observer=new __f4.globals.MutationObserver(()=>{if(!shade.isConnected)finish(true)});
 observer.observe(main,{childList:true});meetingPopupClose=finish;
 doc.addEventListener('keydown',onKey,true);
 shade.addEventListener('click',e=>{if(e.target===shade)dismiss()});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!current()||busy||committed||!form.reportValidity())return;
  const values={};
  for(const [key,field] of Object.entries(fields)){const v=field.value.trim();if(!record||v!==original[key])values[key]=v}
  if(!fields.title.value.trim()){note.textContent='Judul rapat wajib diisi.';return}
  if(fields.document_ref.value&&!/^https:\/\//i.test(fields.document_ref.value)){note.textContent='Gunakan tautan dokumen HTTPS.';return}
  if(!Object.keys(values).length){finish();return}
  busy=true;save.disabled=cancel.disabled=close.disabled=true;for(const field of Object.values(fields))field.disabled=true;note.textContent='Menyimpan…';
  try{
   const result=await send(base+'meetings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',...(record?{id:record.id}:{}),values})});
   committed=true;if(!current())return;
   const next=await fetchData('meetings');if(!current())return;
   const id=String(record?.id||result.id||''),confirmed=next.find(x=>String(x.id)===id);
   if(!confirmed||Object.entries(values).some(([key,v])=>String(confirmed[key]??'')!==v))throw Error('Baca ulang belum sesuai.');
   records=next;finish(true);populate();const info=main.querySelector('.f4-admin-note');if(info)info.textContent=records.length+' data · Hasil rapat tersimpan';
  }catch(error){
   if(!current())return;
   note.textContent=committed?'Data diterima server, tetapi belum terverifikasi. Muat ulang daftar; jangan simpan dua kali.':'Gagal menyimpan: '+error.message;
   if(committed){save.textContent='Muat ulang daftar';save.onclick=()=>{finish(true);void __f4.window.openSuperadminEditor('meetings')}}
  }finally{
   busy=false;if(current()){save.disabled=cancel.disabled=close.disabled=false;for(const field of Object.values(fields))field.disabled=committed}
  }
 });
 __f4.window.f4ModernControls?.scan(panel);
 // Focus the close control, not a text input: avoid automatically opening the mobile keyboard.
 close.focus({preventScroll:true});
}

function showForm(record){
 let collectProjectOrderFields=null,agendaPhotoInput=null;
 if(!inContext()||adminFormPopup||meetingPopupClose)return;
 if(active==='meetings')return showMeetingPopup(record);
 if(active==='documentation'||active==='inventory')return showUnifiedForm(active,record);
 editing=true;
 if(record?._f4_bank_kind)return showBankForm(record._f4_bank_kind,record);
 const def=types[active],isNew=!record,formKind=active,formSerial=requestSerial,usePopup=active!=='projects';
 let popup=null;
 if(!usePopup)header((isNew?'Tambah ':'Edit ')+def.label,active==='obligations'?'Perubahan berlaku untuk pembayaran yang belum dicatat. Riwayat lama tetap.':active==='jersey'?'Isi data pemesan, ukuran, nama dan nomor punggung, serta pembayaran.':'Formulir ini mengubah data master yang ditampilkan di portal. Tautan foto/video tetap berada di Google Drive.');
 const form=node('form',__f4.globals.undefined,'f4-admin-editor'+(active==='obligations'?' f4-obligation-form':active==='jersey'?' f4-jersey-order-form':active==='projects'?' f4-project-editor':''));form.noValidate=true;
 if(usePopup){popup=mountAdminFormPopup(form,(isNew?'Tambah ':'Edit ')+def.label.replace('Banner Slider','Banner'),{wide:active==='jersey',onClose:()=>{editing=false}});if(!popup){editing=false;return}}else main.append(form);
 if(active==='documentation'||active==='inventory'){
  const scopeField=node('label'),caption=node('span','Tujuan publikasi'),scope=node('select');
  scope.append(new __f4.globals.Option('Portal Utama','portal'),new __f4.globals.Option('Bank Sampah','bank-sampah'));
  scope.value='portal';scope.disabled=!!record&&!record._f4_bank_record;
  scope.onchange=()=>{
   if(scope.value!=='bank-sampah')return;
   if(active==='documentation'&&record?._f4_bank_record)showBankForm('bank_albums',record._f4_bank_record);
   else showBankForm(active==='documentation'?'bank_albums':'bank_inventory',null);
  };
  scopeField.append(caption,scope);form.append(scopeField);
 }
 const grid=node('div',__f4.globals.undefined,'f4-admin-fields'+(active==='obligations'?' f4-obligation-edit-fields':''));form.append(grid);
 for(const [key,label,type,required] of def.columns){
  const field=node('label');
  const jerseyLabels={group_key:'Kategori',package_type:'Paket',resident:'Nama & rumah',sort_order:'Urut',sleeves:'Lengan',size:'Ukuran',back_name:'Nama punggung',back_number:'No. punggung',nominal_rp:'Harga (Rp)',payment_status:'Status bayar',method:'Metode'};
  if(active==='jersey')field.dataset.jerseyField=key;
  else if(active==='projects')field.dataset.projectField=key;
  else if(active==='agenda'){field.dataset.agendaField=key;field.setAttribute('data-f4-keep-label','');field.append(node('span',label));}
  else if(active==='arisan'){field.setAttribute('data-f4-keep-label','');field.append(node('span',label));}
  else field.append(node('span',label));
  let input;
  if(type==='textarea'&&active==='projects'&&key==='description'){input=node('input');input.type='text';}
  else if(type==='textarea'){input=node('textarea');input.rows=3;}
  else if(active==='jersey'&&key==='group_key'){
   input=node('select');
   input.append(new __f4.globals.Option('Bapak','bapak'),new __f4.globals.Option('Ibu','ibu'),new __f4.globals.Option('Anak','anak'));
  }
  else if(active==='jersey'&&key==='package_type'){
   input=node('select');
   input.append(new __f4.globals.Option('Pilih jenis pesanan',''),new __f4.globals.Option('Atasan','atasan'),new __f4.globals.Option('Set','set'));
  }
  else if(active==='projects'&&key==='project_kind'){
   input=node('select');
   for(const [value,caption] of [
    ['informasi','Informasi / kegiatan'],['kas','Dana dari Pembukuan / Kas'],
    ['penggalangan','Penggalangan Dana'],['pesanan','Pemesanan Barang'],
    ['portal','Terhubung portal lain']])input.add(new __f4.globals.Option(caption,value));
  }
  else if(active==='projects'&&['display_source','photo_source','finance_source','display_fields'].includes(key)){
   input=node('select');
   const options={
    display_source:[['','Otomatis (sesuai modul)'],['summary','Ringkasan modul proyek'],['information','Informasi tanpa statistik'],['bank-progress','Ringkasan laporan Bank Sampah']],
    photo_source:[['','Otomatis'],['manual','Foto pilihan'],['latest','Foto perkembangan terbaru'],['none','Tanpa foto']],
    finance_source:[['','Otomatis (sesuai jenis)'],['none','Tanpa keuangan'],['category','Kategori kas Pembukuan'],['total','Saldo seluruh Kas Lorong']],
    display_fields:[['','Otomatis'],['latest,stage,status,next,count,date','Perkembangan lengkap'],['latest,stage,status','Judul, tahap, status'],['latest,count,date','Judul, jumlah, tanggal'],['orders,paid,received,remaining','Pesanan lengkap'],['orders,paid','Jumlah pesanan dan lunas'],['balance,target,remaining','Saldo, target, kekurangan'],['received,contributors,target,remaining','Penggalangan lengkap'],['balance','Saldo saja']]
   };
   for(const [value,label] of options[key])input.add(new __f4.globals.Option(label,value));
   if(record?.[key]&&!options[key].some(x=>x[0]===record[key]))input.add(new __f4.globals.Option(record[key],record[key]));
  }
  else if(active==='projects'&&key==='fund_source'){
   input=node('select');
   input.add(new __f4.globals.Option('Pilih kategori kas Pembukuan',''));
   if(record?.fund_source)input.add(new __f4.globals.Option(record.fund_source,record.fund_source));
  }
  else if(active==='projects'&&key==='linked_key'){
   input=node('select');
   for(const [value,caption] of [
    ['project','Modul proyek sendiri'],['','Otomatis (proyek lama)'],['bank-sampah','Data Bank Sampah'],['jersey','Data pesanan Jersey lama']])
    input.add(new __f4.globals.Option(caption,value));
   if(record?.linked_key&&![...input.options].some(o=>o.value===record.linked_key))input.add(new __f4.globals.Option('Sumber tersimpan',record.linked_key));
  }
  else if(active==='agenda'&&key==='status'){
   input=node('select');input.append(new __f4.globals.Option('Status kegiatan',''));for(const v of [...new Set([...agendaStatuses,record?.status].filter(Boolean))])input.append(new __f4.globals.Option(v,v));
  }
  else if(active==='arisan'&&key==='status'){
   input=node('select');for(const v of [...new Set(['Belum','Sudah',record?.status].filter(Boolean))])input.append(new __f4.globals.Option(v,v));
  }
  else if(active==='jersey'&&key==='payment_status'){
   input=node('select');
   for(const [v,l] of [['','Pilih status'],['Belum bayar','Belum bayar'],['DP','DP'],['Lunas','Lunas']])input.add(new __f4.globals.Option(l,v));
  }
  else if(active==='jersey'&&key==='method'){
   input=node('select');
   for(const [value,caption] of [['','Metode'],['QRIS','QRIS'],['Cash','Cash'],
    ['Campuran','Campuran'],['Lainnya','Lainnya']]){
    input.append(new __f4.globals.Option(caption,value));
   }
  }
  else if(type==='category'){
   input=node('select');
   const cats=['Kerja Bakti','Arisan','Acara','Lainnya'];
   if(record?.[key]&&!cats.includes(record[key]))cats.unshift(record[key]);
   for(const c of cats)input.append(new __f4.globals.Option(c,c));
  }
  else if(type==='boolean'||type==='visibility'){
   input=node('select');
   const values=type==='boolean'?[['1','Ya / aktif'],['0','Tidak / nonaktif']]:[['publik','Publik'],['privat','Privat']];
   for(const [v,l] of values)input.append(new __f4.globals.Option(l,v));
  }else{
   input=node('input');
   input.type=type==='readonly'?'text':type==='number'?'number':type==='date'?'date':type==='time'?'time':'text';
   if(type==='number')input.min='0';
   if(type==='readonly')input.readOnly=true;
  }
  input.name=key;input.required=!!required;
  if(active==='projects')input.setAttribute('aria-label',key==='description'?'Status atau keterangan singkat':key==='sort_order'?'Urutan kartu':label);
  const examples={title:'Contoh: Kerja Bakti Lingkungan',description:'Contoh: Kegiatan membersihkan lorong bersama warga',drive_url:'Contoh: https://drive.google.com/drive/folders/...',photo_ref:'Contoh: https://drive.google.com/file/d/.../view',rumah:'Contoh: A5/41',nama:'Contoh: Pak Heri',qty_iuran_bulanan:'Contoh: 1 (kali)',qty_kebersihan:'Contoh: 1 (kali)',qty_kas_lorong:'Contoh: 1 (kali)',qty_arisan:'Contoh: 0 (tidak ikut)',setting_value:'Contoh: 10 (tanggal setiap bulan)',amount_rp:'Contoh: 25000',summary:'Contoh: Hasil kesepakatan rapat warga',event_on:'Pilih tanggal kegiatan',back_name:'Contoh: H.J.',back_number:'Contoh: 29'};
  if(input.tagName!=='SELECT'&&type!=='readonly')input.placeholder=examples[key]||'Isi '+label.toLowerCase();
  if(active==='jersey'&&record&&(key==='back_name'||key==='back_number'))input.value=jerseyBackParts(record)[key==='back_name'?'name':'number'];
  else if(record&&record[key]!=null)input.value=(0,__f4.globals.String)(record[key]);
  else if(active==='arisan'&&key==='period_on'){
   const last=arisanRowsFor(arisanRoundSelection).map(r=>String(r.period_on||'').slice(0,7)).filter(Boolean).sort().at(-1);if(last)input.value=arisanMonthAfter(last)+'-01';
  }
  else if(active==='arisan'&&key==='status')input.value='Belum';
  else if(type==='boolean')input.value='1';
  else if(type==='visibility')input.value='publik';
  else if(active==='projects'&&key==='linked_key')input.value='project';
  else if(type==='projectKind')input.value='informasi';
  else if(type==='number')input.value='0';
  if(active==='jersey'){const name=jerseyLabels[key]||label;input.setAttribute('aria-label',name);input.dataset.f4FieldLabel=name;if(input.tagName!=='SELECT')input.placeholder=key==='back_number'?'No. jersey':name;if(key==='payment_status'){const paid=paidJerseyAmount(record),price=(0,__f4.globals.Number)(record?.nominal_rp)||0,old=(0,__f4.globals.String)(record?.payment_status||'');input.value=paid>0?(price>0&&paid>=price?'Lunas':'DP'):!record||paidJerseyExact(record)===0||/^(belum bayar|blm bayar)$/i.test(old.trim())?'Belum bayar':'';if(record&&!input.value&&old.trim())input.options[0].textContent=old;input.options[0].disabled=true;}}
  if(active==='agenda'){
   input.setAttribute('aria-label',label);input.dataset.f4FieldLabel=label;input.dataset.f4FormControl='1';if(input.tagName!=='SELECT')input.placeholder=label;
   if(!record&&key==='status')input.value='Direncanakan';if(!record&&key==='sort_order')input.value='';
  }
  if(active==='jersey'&&key==='back_name')input.maxLength=80;
  if(active==='jersey'&&key==='back_number'){input.maxLength=3;input.inputMode='numeric';input.pattern='[0-9]{1,3}';}
  if(active==='jersey'&&key==='package_type'&&!record)input.value='atasan';
  if(active==='jersey'&&key==='package_type'&&record&&!record.package_type)input.required=false;
  field.append(input);grid.append(field);
 }
 const formRows={arisan:[['host_name'],['period_on','status']],projects:[[['title',2],['description',1]],['project_kind','linked_key'],['display_source'],['display_fields'],[['photo_source',1],['image_ref',2]],['finance_source','fund_source'],['fund_target_rp','sort_order','active'],['target_url']],agenda:[['title'],[['starts_on',2],['event_time',1]],['ends_on'],['location'],['description'],['status','visibility'],['sort_order']],banners:[['title'],['image_ref'],['target_url'],[['sort_order',1],['active',2]]],meetings:[['title'],['meeting_on','visibility'],['summary'],['document_ref']],tariffs:[[['contribution_type',2],['amount_rp',1]]],settings:[[['setting_key',2],['setting_value',1]],['description']]};
 if(formRows[active])arrangeAdminFields(grid,formRows[active]);
 let agendaMulti=null;
 if(active==='agenda'){
  const start=form.elements.namedItem('starts_on'),end=form.elements.namedItem('ends_on'),endRow=end.closest('.sa-form-row');
  const row=node('div',undefined,'sa-form-row f4-agenda-multi-row'),label=node('label',undefined,'f4-agenda-multi-label');
  agendaMulti=node('input');agendaMulti.type='checkbox';agendaMulti.checked=!!start.value&&end.value>start.value;
  label.append(agendaMulti,node('span','Kegiatan berlangsung beberapa hari'));row.append(label);endRow.before(row);
  const syncDuration=()=>{endRow.hidden=!agendaMulti.checked;end.required=agendaMulti.checked;end.min=start.value;if(!agendaMulti.checked)end.value='';end.dispatchEvent(new __f4.globals.Event('change',{bubbles:true}));};
  agendaMulti.addEventListener('change',syncDuration);start.addEventListener('change',()=>{end.min=start.value});syncDuration();
  const upload=node('section',undefined,'f4-agenda-upload');
  const labelPhoto=node('label',undefined,'f4-agenda-photo-label');labelPhoto.setAttribute('data-f4-keep-label','');
  labelPhoto.append(node('span','Foto undangan (opsional)'));
  agendaPhotoInput=node('input');agendaPhotoInput.type='file';agendaPhotoInput.accept='image/jpeg,image/png,image/webp';agendaPhotoInput.setAttribute('aria-label','Upload foto undangan');labelPhoto.append(agendaPhotoInput);
  const hint=node('small','JPG, PNG atau WebP · maksimal 5 MB. Disimpan ke Google Drive / Undangan Warga.');
  const ref=node('input');ref.type='hidden';ref.name='image_ref';ref.value=String(record?.image_ref||'');
  const existing=node('div',undefined,'f4-agenda-photo-existing');existing.hidden=!ref.value;
  if(ref.value&&/^https:\/\//i.test(ref.value)){const link=node('a','Lihat foto tersimpan');link.href=ref.value;link.target='_blank';link.rel='noopener noreferrer';existing.append(link)}
  const remove=btn('Lepas foto',()=>{ref.value='';agendaPhotoInput.value='';existing.hidden=true;hint.textContent='Foto dilepas dari agenda setelah disimpan. File Drive tidak dihapus.';});remove.type='button';existing.append(remove);
  agendaPhotoInput.onchange=()=>{const file=agendaPhotoInput.files?.[0];if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)){agendaPhotoInput.value='';hint.textContent='Pilih JPG, PNG atau WebP maksimal 5 MB.';return}hint.textContent=file?file.name+' · diunggah saat Simpan.':'JPG, PNG atau WebP · maksimal 5 MB. Disimpan ke Google Drive / Undangan Warga.'};
  upload.append(labelPhoto,hint,existing,ref);grid.append(upload);
 }
 if(active==='obligations'){
   const noteWrap=node('label',__f4.globals.undefined,'f4-obligation-field f4-obligation-note');
   noteWrap.append(node('span','Keterangan (opsional)'));
   const noteInput=node('input');
   noteInput.type='text';noteInput.name='keterangan';noteInput.maxLength=500;
   noteInput.value=(0,__f4.globals.String)(record?.keterangan||'');
   noteInput.placeholder='Keterangan pembayaran';
   noteWrap.append(noteInput);
   form.append(noteWrap);
   form.append(node('p','Aturan terbaru digunakan untuk pembayaran yang belum dicatat. Pembayaran lama tetap utuh.','f4-admin-note'));
 }
 if(active==='projects'){
  const typeField=form.elements.namedItem('project_kind');
  const category=form.elements.namedItem('fund_source');
  const goal=form.elements.namedItem('fund_target_rp');
  const linked=form.elements.namedItem('linked_key');
  const persistedLink=node('input');persistedLink.type='hidden';persistedLink.hidden=true;persistedLink.name='linked_key';persistedLink.value=linked.value;linked.removeAttribute('name');form.append(persistedLink);
  const selectionLabel=node('label'),selection=node('select');selection.setAttribute('aria-label','Pilih data dari sumber');selectionLabel.append(selection);const selectionRow=node('div',undefined,'sa-form-row');selectionRow.append(selectionLabel);linked.parentElement.parentElement.after(selectionRow);
  let savedSelection='',savedModule='',connectionTouched=false;
  const fields=form.elements.namedItem('display_fields');
  // Choose a designed card template first; no free-form layout or block editor.
  const source=form.elements.namedItem('display_source'),finance=form.elements.namedItem('finance_source'),photo=form.elements.namedItem('photo_source'),image=form.elements.namedItem('image_ref');
  const hide=(control,hidden)=>{if(control?.parentElement)control.parentElement.hidden=hidden};
  hide(typeField,true);hide(fields,true);hide(source,true);
  const picker=node('section',undefined,'f4-project-template-picker'),options=node('div',undefined,'f4-project-template-options');
  picker.append(node('h3','Pilih template kartu'),options);grid.before(picker);
  const templates=[
   ['pesanan','Pemesanan','Pemesan, lunas, DP dan dana masuk'],
   ['penggalangan','Pendanaan','Target, dana terkumpul dan sisa'],
   ['informasi','Kegiatan','Agenda, dokumentasi, rapat dan inventaris'],
   ['portal','Projek terhubung','Perkembangan dan data projek lain']
  ];
  let chosen=!!record;const buttons=[];const templateKey=()=>['kas','penggalangan'].includes(typeField.value)?'penggalangan':typeField.value;
  const previewWrap=node('section',undefined,'f4-project-template-preview'),preview=node('div');previewWrap.append(node('h3','Pratinjau kartu'),preview);const workspace=node('div',undefined,'f4-project-settings-layout');grid.before(workspace);workspace.append(grid,previewWrap);
  const note=node('p','', 'f4-admin-note');form.append(note);
  let adapter,renderer,portalData=null,cashData=null,bankData=null,bankTask=null,bankFailed=false,ready=false,coverKey='',cover='',coverSeq=0;
  const value=key=>form.elements.namedItem(key)?.value||'';
  const draftRow=()=>({...Object.fromEntries(['title','description','project_kind','linked_key','image_ref','photo_source','finance_source','fund_target_rp','fund_source','display_source','display_fields','target_url','active','sort_order'].map(k=>[k,value(k)])),id:record?.id||''});
  // Keep existing relations when opening an old record, not when choosing a different template.
  const knownBank=record&&(record.linked_key==='bank-sampah'||String(record.linked_key||'').startsWith('bank-sampah#')||record.display_source==='bank-progress'||(!record.linked_key&&/^bank sampah/i.test(record.title||'')));
  if(record&&typeField.value==='portal'&&/^portal:(agenda|documentation|meetings|inventory)(?:#|$)/.test(record.linked_key||''))typeField.value='informasi';
  if(knownBank){typeField.value='portal';persistedLink.value=String(record.linked_key||'').startsWith('bank-sampah#')?record.linked_key:'bank-sampah';linked.value='bank-sampah'}
  if(record&&isLegacyJerseyProject(record)){typeField.value='pesanan';linked.value='jersey'}
  if(record&&typeField.value==='kas'&&(!value('finance_source')||value('finance_source')==='auto')&&record.linked_key!=='project'&&String(record.title||'').trim().toLowerCase()==='gapura')finance.value='total';
  if(record&&typeField.value==='kas'&&(!finance.value||finance.value==='auto'))finance.value='category';
  const setOptions=(control,items,preferred)=>{if(!control)return;const same=control.options.length===items.length&&items.every(([v,l],i)=>control.options[i].value===v&&control.options[i].textContent===l);if(!same)control.replaceChildren(...items.map(([v,l])=>new __f4.globals.Option(l,v)));control.value=items.some(([v])=>v===preferred)?preferred:items[0][0]};
  const statusField=form.elements.namedItem('description'),statusLabel=statusField.parentElement,statusSelect=node('select');statusSelect.setAttribute('aria-label','Status / progres');statusSelect.dataset.f4FieldLabel='Status / progres';statusField.before(statusSelect);
  statusField.placeholder='Status atau keterangan singkat';statusField.setAttribute('aria-label','Status atau keterangan singkat');
  statusSelect.addEventListener('change',()=>{if(statusSelect.value==='__custom'){statusField.hidden=false;statusField.focus()}else{statusField.value=statusSelect.value;statusField.hidden=true}drawPreview()});
  const schemaSection=node('section',undefined,'f4-order-setup'),schemaHead=node('div',undefined,'f4-order-setup-head'),schemaRows=node('div',undefined,'f4-order-setup-rows'),schemaHint=node('small','Pemesan, barang, jumlah, harga, tagihan, pembayaran dan status tersedia otomatis.','f4-order-setup-hint');
  const columns=[];
  const schemaAdd=btn('Tambah kolom',()=>{if(columns.length>=20)return;columns.push({key:'x_'+__f4.globals.crypto.randomUUID().replaceAll('-','').slice(0,16),label:'',type:'text',options:[],required:false});paintColumns()},'f4-admin-btn');
  schemaHead.append(node('strong','Tabel pesanan'),schemaAdd);schemaSection.append(schemaHead,schemaHint,schemaRows);grid.append(schemaSection);
  const control=(tag,label)=>{const c=node(tag);c.setAttribute('aria-label',label);if(tag==='input')c.placeholder=label;return c};
  function paintColumns(){
   schemaRows.replaceChildren();
   for(const [i,f] of columns.entries()){
    const line=node('div',undefined,'f4-order-setup-row'),name=control('input','Nama kolom'),type=control('select','Jenis isian');
    name.type='text';name.maxLength=60;name.value=f.label;name.oninput=()=>f.label=name.value;
    for(const [v,l] of [['text','Teks'],['number','Angka'],['date','Tanggal'],['select','Dropdown']])type.add(new __f4.globals.Option(l,v));
    type.value=f.type;type.onchange=()=>{f.type=type.value;paintColumns()};
    const required=node('label',undefined,'f4-order-setup-required'),check=control('input','Wajib diisi');check.type='checkbox';check.checked=f.required;check.onchange=()=>f.required=check.checked;required.append(check,node('span','Wajib'));
    const remove=btn('Hapus',()=>{columns.splice(i,1);paintColumns()},'f4-admin-btn f4-order-remove');remove.setAttribute('aria-label','Hapus kolom '+(i+1));remove.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    line.append(name,type,required,remove);
    if(f.type==='select'){const choices=control('input','Pilihan dropdown, pisahkan dengan koma');choices.className='f4-order-setup-choices';choices.value=f.options.join(', ');choices.oninput=()=>f.options=choices.value.split(',').map(v=>v.trim()).filter(Boolean);line.append(choices)}
    schemaRows.append(line);
   }
   schemaAdd.disabled=columns.length>=20;
  }
  collectProjectOrderFields=()=>{
   if(record||typeField.value!=='pesanan'||linked.value!=='project')return null;
   return columns.map(f=>{const label=f.label.trim();if(!label)throw Error('Isi nama semua kolom tambahan.');const options=[...new Set(f.options)];if(f.type==='select'&&(!options.length||options.length>30||options.some(v=>v.length>80)))throw Error('Isi 1–30 pilihan dropdown untuk '+label+'.');return {...f,label,options:f.type==='select'?options:[]}});
  };
  const catalog=()=>adapter?.connectedModuleChoices(portalData,record?.id,typeField.value)||[];
  const recordChoices=()=>adapter?.connectedRecordChoices(linked.value,portalData,bankData,record?.id)||[];
  const restoreConnection=()=>{if(!adapter||!record||connectionTouched||!['portal','informasi'].includes(typeField.value))return;const split=adapter.splitConnectedKey(knownBank?(String(record.linked_key||'').startsWith('bank-sampah#')?record.linked_key:'bank-sampah'):record.linked_key);savedModule=split.module||'project';savedSelection=split.selection;};
  const targetField=form.elements.namedItem('target_url');
  const refreshKind=()=>{
   let kind=typeField.value;const oldLink=linked.value,oldFinance=finance.value,oldPhoto=photo.value;
   const order=kind==='pesanan',fund=kind==='kas'||kind==='penggalangan',connected=kind==='portal',activity=kind==='informasi',sourceEnabled=connected||activity;
   const sources=catalog(),legacyLink=!!record&&record.project_kind==='portal'&&(!record.linked_key||record.linked_key==='project');
   const connectedOptions=[activity?['project','Isi kegiatan sendiri']:['',adapter?'Pilih modul sumber':'Memuat sumber data…'],...sources.map(s=>[s.key,s.label])];
   if(connected&&legacyLink)connectedOptions.push(['project','Tautan saja (tanpa data)']);
   const preferred=sourceEnabled?(savedModule||(activity?'project':oldLink==='project'&&!legacyLink?'':oldLink)):oldLink;
   if(sourceEnabled&&record&&!connectionTouched&&preferred&&preferred!=='project'&&!connectedOptions.some(([v])=>v===preferred))connectedOptions.push([preferred,'Modul tersimpan · belum tersedia']);
   setOptions(linked,order?[['project','Pesanan proyek ini'],['jersey','Data pesanan Jersey yang sudah ada']]:sourceEnabled?connectedOptions:[['project','Data proyek ini']],preferred);
   linked.setAttribute('aria-label',activity?'Sumber kegiatan':connected?'Pilih modul sumber':'Modul pesanan');
   const selected=sources.find(s=>s.key===linked.value),instagram=connected&&linked.value===adapter?.instagramModule,needsRecord=sourceEnabled&&!!linked.value&&linked.value!=='project'&&!instagram;
   selectionRow.hidden=!needsRecord;selectionLabel.hidden=!needsRecord;selection.hidden=!needsRecord;selection.disabled=!needsRecord;
   if(sourceEnabled){
    const choices=recordChoices(),items=[['',choices.length?'Pilih data yang dihubungkan':linked.value==='bank-sampah'&&!bankFailed?'Memuat ringkasan laporan…':'Data belum tersedia'],...choices.map(x=>[x.value,x.label])];
    if(savedSelection&&savedModule===linked.value&&!items.some(([v])=>v===savedSelection))items.push([savedSelection,'Data tersimpan · belum tersedia']);
    setOptions(selection,items,instagram?'profile':savedModule===linked.value?savedSelection:'');
    if(linked.value==='project')persistedLink.value='project';else if(adapter)persistedLink.value=adapter.joinConnectedKey(linked.value,selection.value);
   }else{persistedLink.value=linked.value;setOptions(selection,[['','Pilih data yang dihubungkan']],'');}
   const connection=adapter?.connectedProjectData(draftRow(),portalData,bankData);
   targetField.placeholder=instagram?'URL profil Instagram atau @username':connection?.url?'Tautan tujuan (opsional) · '+connection.url:'Tautan tujuan (opsional)';
   targetField.setAttribute('aria-label',instagram?'Profil Instagram':'Tautan tujuan (opsional)');
   if(record&&kind==='kas'&&oldFinance==='total')finance.value='total';
   const bank=connected&&linked.value==='bank-sampah';
   source.value=bank?'bank-progress':kind==='informasi'||connected?'information':'summary';
   // Fixed templates always display their own prescribed summary, not old free-order presets.
   fields.value='';
   setOptions(finance,order?[['','Dana pesanan'],['none','Tanpa nominal']]:fund?[['','Penggalangan dana · kontribusi sendiri'],['category','Kas · kategori Pembukuan'],['total','Kas · saldo seluruh Kas Lorong'],['none','Tanpa nominal']]:[['none','Tanpa keuangan']],oldFinance==='auto'?'':oldFinance);
   if(fund&&finance.value!=='none'){kind=finance.value===''?'penggalangan':'kas';typeField.value=kind;}
   if(order){const aliases={'Pemesanan dibuka':'Pemesanan','Tahap DP':'DP','Tahap pencetakan':'Produksi','Cetak':'Produksi','Siap dibagikan':'Produksi'};statusField.value=aliases[statusField.value]||statusField.value;}
   const statuses=order?['Pemesanan','DP','Produksi','Selesai']:fund?['Penggalangan Dana','Persiapan','Dalam pengerjaan','Selesai']:connected?['Aktif','Dalam pengembangan','Selesai']:[];
   const existing=statusField.value,custom=statusSelect.value==='__custom'&&!statusSelect.hidden;statusSelect.hidden=!statuses.length;statusField.hidden=!!statuses.length&&!custom;
   if(statuses.length){if(!order&&existing&&!statuses.includes(existing)&&!custom)statuses.push(existing);setOptions(statusSelect,[['','Status / progres'],...statuses.map(x=>[x,x]),...(!order?[['__custom','Status lainnya…']]:[])],!order&&custom?'__custom':existing);if(order){statusField.hidden=true;statusField.value=statusSelect.value;}}
   statusLabel.dataset.projectStatus=statuses.length?'true':'false';
   statusLabel.hidden=sourceEnabled&&linked.value!=='project';
   setOptions(photo,[[ '',instagram?'Foto feed Instagram':'Otomatis'],['manual','Foto / folder pilihan'],...(bank?[['latest','Foto perkembangan terbaru']]:[]),['none','Tanpa foto']],oldPhoto==='auto'?'':oldPhoto);
   hide(linked,!order&&!sourceEnabled);hide(finance,!order&&!fund);hide(category,finance.value!=='category');hide(goal,!fund||finance.value==='none');hide(image,photo.value==='none'||instagram&&photo.value!=='manual');
   schemaSection.hidden=!!record||!order||linked.value!=='project';hide(form.elements.namedItem('target_url'),order);
   workspace.hidden=!chosen;grid.hidden=!chosen;previewWrap.hidden=!chosen;
   for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(chosen&&key===templateKey()));
   note.textContent=!chosen?'':instagram?'Foto feed di atas, nama akun di bawah. Tampilan feed mengikuti embed Instagram; gunakan foto manual jika embed tidak tersedia.':sourceEnabled?linked.value==='project'?(activity?'':'Tautan saja, tanpa data otomatis.'):selected&&selection.value&&recordChoices().some(x=>x.value===selection.value)?'Data terhubung · '+selected.label:selected?'Pilih data yang ingin dihubungkan.':adapter?'Pilih modul sumber.':'Memuat daftar sumber…':order&&linked.value==='jersey'?'Menggunakan tabel pesanan Jersey yang sudah ada.':order?'Tabel terhubung otomatis ke proyek ini. Tidak perlu tautan.':kind==='penggalangan'?'Kontribusi dikelola per proyek.':finance.value==='total'?'Menggunakan saldo Kas Lorong, bukan dana khusus proyek.':'';
  };
  for(const [key,label,details] of templates){const b=node('button',undefined,'f4-project-template-option');b.type='button';const mini=node('span',undefined,'f4-template-mini');mini.dataset.kind=key;mini.setAttribute('aria-hidden','true');mini.append(node('i'),node('b'),node('em'));b.append(mini,node('strong',label),node('small',details));b.onclick=()=>{const changed=!chosen||templateKey()!==key;chosen=true;if(changed){connectionTouched=true;typeField.value=key;linked.value='project';persistedLink.value='project';savedModule='';savedSelection='';finance.value='';source.value='';fields.value='';}refreshKind();drawPreview()};buttons.push([key,b]);options.append(b)}
  const drawPreview=()=>{
   if(!chosen||!form.isConnected)return;
   if(!adapter||!renderer){preview.replaceChildren(node('p','Memuat pratinjau…','f4-project-builder-caption'));return}
   const row=draftRow(),module=adapter.projectModule(row),financeMode=adapter.projectFinance(row),bank=typeField.value==='portal'&&linked.value==='bank-sampah';
   const saved=portalData?.projects?.find(p=>String(p.id)===String(row.id));
   row.ringkasan=saved?.project_kind===row.project_kind?saved.ringkasan:null;
   if(module==='jersey')row._orderSummary=adapter.jerseySummary(portalData);
   if(financeMode==='category'&&(saved?.fund_source!==row.fund_source||saved?.finance_source!==row.finance_source))row.ringkasan=null;
   if(!row.id&&portalData&&financeMode!=='category')row.ringkasan={jumlahPesanan:0,lunas:0,dp:0,totalTagihanRp:0,danaMasukRp:0,danaKeluarRp:0,jumlahKontributor:0};
   const key=[row.image_ref,row.photo_source,module].join('|');if(key!==coverKey){coverKey=key;cover=adapter.projectPhoto(row);const seq=++coverSeq;if(!cover&&row.photo_source!=='none')adapter.resolveProjectCover(row).then(url=>{if(seq!==coverSeq||!url)return;cover=url;drawPreview()}).catch(()=>{})}
   row._cover=cover;row._deferInstagramEmbed=linked.value===adapter.instagramModule&&targetField===targetField.ownerDocument.activeElement;
   preview.replaceChildren(renderer.renderProjectCard(row,{bankData,portalData,fullCash:cashData?.data?.saldoRp??null,canMoney:bank||financeMode!=='none',preview:true}));
   if(!ready)preview.append(node('p','Memuat sumber data…','f4-project-builder-caption'));
   else if(bank&&!bankData)preview.append(node('p',bankFailed?'Ringkasan laporan belum tersedia.':'Memuat ringkasan laporan…','f4-project-builder-caption'));
   if(bank&&!bankData&&!bankTask&&!bankFailed)bankTask=import('/portal-live/bank-progress-source.js?v=20261209-project-card-structure-v1').then(m=>m.readBankProjectSummary({includeFinance:true})).then(d=>{bankData=d}).catch(()=>{bankFailed=true}).finally(()=>{bankTask=null;refreshKind();drawPreview()});
  };
  linked.addEventListener('change',()=>{connectionTouched=true;savedModule=linked.value;savedSelection='';refreshKind();drawPreview()});
  selection.addEventListener('change',()=>{connectionTouched=true;savedModule=linked.value;savedSelection=selection.value;refreshKind();drawPreview()});
  for(const control of [finance,photo])control?.addEventListener('change',()=>{refreshKind();drawPreview()});
  targetField.addEventListener('blur',drawPreview);
  form.addEventListener('input',drawPreview);form.addEventListener('change',drawPreview);
  form.addEventListener('submit',event=>{const connected=typeField.value==='portal',activity=typeField.value==='informasi';const instagram=connected&&linked.value===adapter?.instagramModule,profile=instagram?adapter.instagramProfile(targetField.value):null;if(profile)targetField.value=profile.url;const invalidConnection=instagram?!profile:(connected||activity)&&(!linked.value||(linked.value==='project'?connected&&!targetField.value.trim():!catalog().some(s=>s.key===linked.value)||!recordChoices().some(x=>x.value===selection.value)));if(!chosen||invalidConnection){event.preventDefault();event.stopImmediatePropagation();note.textContent=!chosen?'Pilih template kartu terlebih dahulu.':instagram?'Isi URL profil Instagram atau @username yang valid.':linked.value==='project'?'Isi tautan tujuan.':'Pilih modul dan data yang ingin dihubungkan.';picker.scrollIntoView({block:'nearest'})}},true);
  refreshKind();
  Promise.allSettled([
   Promise.all([import('/portal-live/project-card-source.js?v=20261209-project-card-structure-v1'),import('/portal-live/project-card-renderer.js?v=20261209-bank-public-polish-v1')]).then(([a,r])=>{adapter=a;renderer=r;restoreConnection();refreshKind();drawPreview()}),
   send('https://api.flamboyan4.web.id/api/v2/public/portal').then(d=>{portalData=d;refreshKind();drawPreview()}),
   send('https://api.flamboyan4.web.id/api/v2/portal/cash-balance').then(d=>{cashData=d})
  ]).finally(()=>{ready=true;drawPreview()});
  send('https://api.flamboyan4.web.id/api/v2/admin/projects/categories').then(data=>{
   if(!form.isConnected||!category)return;
   const chosen=category.value,seen=new __f4.globals.Set();
   const labels=[];
   for(const label of (__f4.globals.Array.isArray(data.data)?data.data:[])){
    const item=(0,__f4.globals.String)(label||'').trim(),lower=item.toLowerCase();
    if(!item||seen.has(lower))continue;
    seen.add(lower);labels.push(item);
   }
   category.replaceChildren(new __f4.globals.Option('Pilih kategori kas',''));
   for(const item of labels)category.add(new __f4.globals.Option(item,item));
   if(chosen&&!labels.includes(chosen))category.add(new __f4.globals.Option(chosen+' (kategori lama)',chosen));
   category.value=chosen;
  }).catch(error=>{if(form.isConnected)note.textContent+=' Kategori kas tidak dapat dimuat: '+error.message});
  if(record&&isLegacyJerseyProject(record))
   form.append(btn('Buka Tabel Jersey Lama',()=>__f4.window.openSuperadminEditor?.('jersey'),'f4-admin-btn f4-admin-primary'));
  else if(record&&['pesanan','penggalangan'].includes(record.project_kind))
   form.append(btn(record.project_kind==='pesanan'?'Kelola Tabel & Laporan':'Kelola Kontribusi & Laporan',
    ()=>__f4.window.F4ProjectModule?.open(record,{configure:record.project_kind==='pesanan'}),'f4-admin-btn f4-admin-primary'));
 }
 if(active==='documentation'||active==='inventory'){
  const msg=node('p',active==='documentation'?'Gunakan tautan folder Google Drive untuk beberapa media.':'Gunakan tautan foto Google Drive.','f4-admin-note');
  form.append(msg);
  const valueInput=form.querySelector('[name="'+(active==='documentation'?'drive_url':'photo_ref')+'"]');
  const media=btn('Buka tautan media',()=>{
    const url=(0,__f4.globals.String)(valueInput?.value||'').trim();
    try{
      const parsed=new __f4.globals.URL(url);
      if(!['https:','http:'].includes(parsed.protocol))throw (0,__f4.globals.Error)();
      __f4.window.open(parsed.href,'_blank','noopener,noreferrer');
    }catch{msg.textContent='Masukkan URL Google Drive lengkap terlebih dahulu.'}
  },'f4-admin-btn');
  form.append(media);
 }

 // Jersey received cash is a separate visual field, encoded on save into the
 // supported method column with the F4BAYAR marker.
 let receivedField=null;
 let methodChoice=null,methodDetails=null,qrisSplitField=null,cashSplitField=null,statusChoice=null,statusChanged=false;
 if(active==='jersey'){
  const packageChoice=form.elements.namedItem('package_type');
  const priceChoice=form.elements.namedItem('nominal_rp');
  if(!record&&packageChoice&&priceChoice){
   const suggestPrice=()=>{
    if(packageChoice.value==='atasan'||packageChoice.value==='set'){
     priceChoice.value=packageChoice.value==='set'?'120000':'90000';
     priceChoice.dispatchEvent(new __f4.globals.Event('input',{bubbles:true}));
    }
   };
   packageChoice.addEventListener('change',suggestPrice);
   suggestPrice();
  }
  const label=node('label',__f4.globals.undefined,'f4-jersey-received-field');
  label.dataset.jerseyField='received';
  receivedField=node('input');receivedField.type='number';
  receivedField.min='0';receivedField.step='1';receivedField.inputMode='numeric';
  receivedField.placeholder='Diterima (Rp)';receivedField.setAttribute('aria-label','Uang diterima (Rp)');
  const exact=paidJerseyExact(record);
  if(exact!==null)receivedField.value=(0,__f4.globals.String)(exact);
  else if(!record)receivedField.value='0';
  receivedField.title='Uang yang benar-benar masuk. Jika lebih dari harga, selisihnya menjadi titipan, bukan otomatis celana.';
  label.append(receivedField);
  grid.append(label);
  const preview=node('div',__f4.globals.undefined,'f4-jersey-payment-preview');
  methodChoice=form.elements.namedItem('method');
  statusChoice=form.elements.namedItem('payment_status');
  const initialKind=jerseyMethodKind(record?.method);
  const initialNote=jerseyMethodNote(record?.method,initialKind);
  methodChoice.value=initialKind;
  const extraLabel=node('label',__f4.globals.undefined,'f4-jersey-method-details');
  extraLabel.dataset.jerseyField='method_details';
  methodDetails=node('input');methodDetails.type='text';
  methodDetails.placeholder='Keterangan metode';methodDetails.setAttribute('aria-label','Keterangan metode');
  methodDetails.value=initialNote;extraLabel.append(methodDetails);
  grid.append(extraLabel);
  const splitLabel=node('div',__f4.globals.undefined,'f4-jersey-split-fields');
  const priorSplit=jerseySplitExact(record);
  const qrLabel=node('label');
  qrisSplitField=node('input');qrisSplitField.type='number';qrisSplitField.min='0';qrisSplitField.step='1';
  qrisSplitField.inputMode='numeric';qrisSplitField.placeholder='QRIS (Rp)';qrisSplitField.setAttribute('aria-label','QRIS (Rp)');
  if(priorSplit)qrisSplitField.value=(0,__f4.globals.String)(priorSplit.qris);
  qrLabel.append(qrisSplitField);
  const cashLabel=node('label');
  cashSplitField=node('input');cashSplitField.type='number';cashSplitField.min='0';cashSplitField.step='1';
  cashSplitField.inputMode='numeric';cashSplitField.placeholder='Cash (Rp)';cashSplitField.setAttribute('aria-label','Cash (Rp)');
  if(priorSplit)cashSplitField.value=(0,__f4.globals.String)(priorSplit.cash);
  cashLabel.append(cashSplitField);splitLabel.append(qrLabel,cashLabel);
  grid.append(splitLabel);
  const update=()=>{
   const price=__f4.globals.Math.max(0,(0,__f4.globals.Number)(form.elements.namedItem('nominal_rp')?.value||0));
   const paid=receivedField.value.trim()===''?null:(0,__f4.globals.Number)(receivedField.value);
   const kind=methodChoice.value;
   const methodLabel=kind==='QRIS'?'QRIS':kind==='Cash'?'Cash':kind==='Campuran'?'Campuran QRIS + Cash':
    kind==='Lainnya'?'Metode lain':'Belum diketahui';
   const showPayment=statusChoice.value!=='Belum bayar'||kind!==''||!!methodDetails.value.trim();
   grid.dataset.jerseyPayment=showPayment?'paid':'unpaid';
   methodChoice.closest('label').hidden=!showPayment;
   label.hidden=!showPayment;
   splitLabel.hidden=kind!=='Campuran';
   extraLabel.hidden=kind!=='Lainnya'&&!methodDetails.value.trim();
   if(paid===null){
    preview.textContent='Metode: '+methodLabel+' • Nominal belum tercatat; pembayaran lama tetap mengikuti data tersimpan.';
    return;
   }
   const splitInfo=kind==='Campuran'&&qrisSplitField.value!==''&&cashSplitField.value!==''?
    ' • QRIS '+jerseyRp(qrisSplitField.value)+' + Cash '+jerseyRp(cashSplitField.value):'';
   preview.textContent='Metode: '+methodLabel+' • Harga '+jerseyRp(price)+' • Diterima '+jerseyRp(paid)+
    ' • Sisa '+jerseyRp(__f4.globals.Math.max(0,price-paid))+
    ' • Titipan '+jerseyRp(__f4.globals.Math.max(0,paid-price))+splitInfo;
  };
  const syncStatus=()=>{if(receivedField.value.trim()==='')return;const paid=(0,__f4.globals.Number)(receivedField.value),price=(0,__f4.globals.Number)(priceChoice.value)||0;statusChoice.value=paid>0?(price>0&&paid>=price?'Lunas':'DP'):'Belum bayar';statusChoice.dispatchEvent(new __f4.globals.Event('input',{bubbles:true}));};
  statusChoice.addEventListener('change',()=>{
   statusChanged=true;const price=(0,__f4.globals.Number)(priceChoice.value)||0,prior=receivedField.value.trim()===''?paidJerseyAmount(record):(0,__f4.globals.Number)(receivedField.value);
   if(statusChoice.value==='Belum bayar'){receivedField.value='0';if(methodChoice.value==='Campuran'){qrisSplitField.value='0';cashSplitField.value='0';}}
   else if(statusChoice.value==='Lunas'){receivedField.value=(0,__f4.globals.String)(__f4.globals.Math.max(price,prior));}
   else if(statusChoice.value==='DP'){receivedField.value=prior>0&&prior<price?(0,__f4.globals.String)(prior):'';}
   update();if(statusChoice.value==='DP'&&!receivedField.value)receivedField.focus();
  });
  receivedField.addEventListener('input',()=>{syncStatus();update()});
  priceChoice.addEventListener('input',()=>{syncStatus();update()});
  methodChoice.addEventListener('change',update);
  methodDetails.addEventListener('input',update);
  qrisSplitField.addEventListener('input',update);
  cashSplitField.addEventListener('input',update);
  const jerseyOrder=['resident','sort_order','group_key','package_type','sleeves','size','back_name','back_number','nominal_rp','payment_status','method'];
  for(const key of jerseyOrder){const field=grid.querySelector('[data-jersey-field="'+key+'"]');if(field)grid.append(field);}
  grid.append(label,extraLabel,splitLabel,preview);update();
 }
 const notice=node('p','','f4-admin-message');form.append(notice);
 const actions=node('div',__f4.globals.undefined,'f4-warga-form-actions');
 actions.append(btn('Batal',()=>popup?popup.close():viewList()),btn(record?'Simpan Perubahan':active==='projects'?'Simpan Proyek':active==='jersey'?'Tambah Pesanan':'Simpan',()=>{if(form.reportValidity())form.dispatchEvent(new __f4.globals.Event('submit',{bubbles:true,cancelable:true}))},'f4-admin-primary'));
 form.append(actions);
 form.addEventListener('submit',async(e)=>{
  e.preventDefault();
  if(usePopup&&(!form.isConnected||formSerial!==requestSerial||active!==formKind||form.dataset.f4Saving==='1'))return;
  const values={},obj={action:'save'};
  if(record)obj.id=record[def.key||'id'];
  else if(active==='arisan')obj.round=arisanRoundSelection||1;
  if(active==='agenda'){
   const from=form.elements.namedItem('starts_on').value,to=form.elements.namedItem('ends_on').value;
   if(agendaMulti?.checked&&(!from||!to||to<=from)){notice.textContent='Tanggal selesai harus setelah tanggal kegiatan.';return}
  }
  for(const input of form.querySelectorAll('[name]')){
   const value=input.value.trim();
   if(input.required&&!value){notice.textContent=input.name+' wajib diisi.';input.focus();return}
   // Picker tanggal membuat input readOnly untuk mencegah keyboard native.
   // Jangan abaikan tanggal yang telah dipilih dari kalender.
   if(input.readOnly && !['date','month','time'].includes(input.type))continue;
   if(active==='jersey'&&['method','payment_status'].includes(input.name))continue; // Serialized below with amount and audit markers.
   if(active==='jersey'&&['back_name','back_number'].includes(input.name))continue; // Write as a pair, preserving untouched legacy print.
   const next=input.type==='number'?(0,__f4.globals.Number)(value):input.name==='active'?(0,__f4.globals.Number)(value):value;
   // Edit parsial: jangan mengirim ulang kolom lama yang tidak disentuh.
   // Misalnya URL relatif pada data projek lama tetap utuh tanpa melewati validasi URL baru.
   if(record&&__f4.globals.Object.hasOwn(record,input.name)&&(0,__f4.globals.String)(record[input.name]??'')===(0,__f4.globals.String)(next))continue;
   values[input.name]=next;
  }
  if(active==='jersey'){
    const backName=(0,__f4.globals.String)(form.elements.namedItem('back_name')?.value||'').trim();
    const backNumber=(0,__f4.globals.String)(form.elements.namedItem('back_number')?.value||'').trim();
    if(backName.length>80||backNumber&&!/^\d{1,3}$/.test(backNumber)){
      notice.textContent='Nama punggung maksimal 80 karakter dan nomor punggung harus 1–3 angka.';
      form.elements.namedItem(backNumber&&!/^\d{1,3}$/.test(backNumber)?'back_number':'back_name')?.focus();return;
    }
    const oldBack=jerseyBackParts(record);
    if(!record||backName!==oldBack.name||backNumber!==oldBack.number){
      values.back_name=backName;
      values.back_number=backNumber;
      values.printed_name=[backName,backNumber].filter(__f4.globals.Boolean).join(' ');
    }
    const price=__f4.globals.Math.max(0,(0,__f4.globals.Number)(form.elements.namedItem('nominal_rp')?.value||0));
    const kind=methodChoice.value,remark=methodDetails.value.trim();
    const oldKind=jerseyMethodKind(record?.method),oldRemark=jerseyMethodNote(record?.method,oldKind);
    const sameBase=!!record&&kind===oldKind&&remark===oldRemark;
    const rootMethod=sameBase?plainJerseyMethod(record?.method):
      (kind==='Lainnya'?remark:(kind==='Campuran'?'QRIS + Cash':kind)+(remark?' — '+remark:''));
    const raw=receivedField?.value.trim()||'';
    if(statusChanged&&statusChoice.value==='DP'&&(raw===''||!(+raw>0&&+raw<price))){notice.textContent='Nominal DP harus lebih dari 0 dan kurang dari harga.';receivedField.focus();return;}
    if(statusChanged&&statusChoice.value==='Lunas'&&(!(price>0)||raw===''||+raw<price)){notice.textContent='Isi harga dan nominal pembayaran lunas.';receivedField.focus();return;}
    let splitTag='';
    if(kind==='Campuran'){
      const oldSplit=jerseySplitExact(record);
      const splitProvided=qrisSplitField.value.trim()!==''||cashSplitField.value.trim()!=='';
      if(splitProvided){
       const q=(0,__f4.globals.Number)(qrisSplitField.value||0),c=(0,__f4.globals.Number)(cashSplitField.value||0);
       if(!__f4.globals.Number.isSafeInteger(q)||!__f4.globals.Number.isSafeInteger(c)||q<0||c<0||q+c!==(0,__f4.globals.Number)(raw)){
        notice.textContent='Jumlah QRIS + Cash harus sama persis dengan uang diterima.';
        qrisSplitField.focus();return;
       }
       splitTag='[F4SPLIT:'+q+':'+c+']';
      }else if(raw!==''&&(!sameBase||!record)){
       notice.textContent='Untuk pembayaran campuran, isi nominal QRIS dan Cash agar laporan tepat.';
       qrisSplitField.focus();return;
      }else if(oldSplit&&sameBase&&raw!==''){
       splitTag='[F4SPLIT:'+oldSplit.qris+':'+oldSplit.cash+']';
      }
    }
    if(kind==='Lainnya'&&!remark){
      notice.textContent='Masukkan keterangan metode lain atau pilih QRIS/Cash.';
      methodDetails.focus();return;
    }
    if(raw!==''){
      const paid=(0,__f4.globals.Number)(raw);
      if(!__f4.globals.Number.isSafeInteger(paid)||paid<0||paid>999999999999){
        notice.textContent='Uang diterima harus berupa bilangan rupiah bulat, minimal nol.';
        receivedField.focus();return;
      }
      const stored=(rootMethod?rootMethod+' ':'')+
        (splitTag?splitTag+' ':'')+'[F4BAYAR:'+paid+']';
      if(!record||stored!==(0,__f4.globals.String)(record.method||''))values.method=stored;
      const status=price>0&&paid>=price?'Lunas':paid>0?'DP Rp'+paid:'Belum bayar';
      if(!record||status!==(0,__f4.globals.String)(record.payment_status||''))values.payment_status=status;
    }else if(record&&paidJerseyExact(record)!==null){
      notice.textContent='Uang yang sudah tercatat tidak boleh dikosongkan. Isi 0 hanya jika uang benar-benar dikembalikan, lalu konfirmasi koreksi.';
      receivedField.focus();return;
    }else{
      if(kind==='Campuran'&&splitTag){
       notice.textContent='Isi uang diterima sebelum merinci pembayaran campuran.';
       receivedField.focus();return;
      }
      if(!record||rootMethod!==(0,__f4.globals.String)(record.method||''))values.method=rootMethod;
    }
  }
  if(def.section==='book'){
   if(active==='tariffs'){obj.contribution_type=record.contribution_type;obj.amount_rp=values.amount_rp;}
   else if(active==='settings'){obj.setting_key=record.setting_key;obj.setting_value=values.setting_value;}
   else{
     obj.payer_id=record.payer_id;
     const remark=(0,__f4.globals.String)(form.elements.namedItem('keterangan')?.value||'').trim();
     if(remark!==(0,__f4.globals.String)(record?.keterangan||''))obj.keterangan=remark;
     // Worker requires the complete four-component obligation record.
     // Partial edit payloads previously sent Number(undefined) -> NaN -> HTTP 400.
     const keys=['qty_iuran_bulanan','qty_kebersihan','qty_kas_lorong','qty_arisan'];
     for(const key of keys){
       const control=form.elements.namedItem(key);
       const raw=(0,__f4.globals.String)(control?.value??'').trim(),amount=(0,__f4.globals.Number)(raw);
       if(!raw||!__f4.globals.Number.isInteger(amount)||amount<0||amount>100){
         notice.textContent='Periksa kewajiban '+key+' (angka 0–100).';
         control?.focus();return;
       }
       obj[key]=amount;
     }
   }
  }else {
   if(record&&!__f4.globals.Object.keys(values).length&&!agendaPhotoInput?.files?.length){notice.textContent='Belum ada perubahan untuk disimpan.';return;}
   obj.values=values;
  }
  if(active==='projects'&&collectProjectOrderFields){try{const schema=collectProjectOrderFields();if(schema!==null)obj.orderFields=schema}catch(error){notice.textContent=error.message;return}}
  const submit=actions.lastChild;if(submit.disabled)return;
  if(active==='jersey'&&record){
   const previous=paidJerseyExact(record)??paidJerseyAmount(record),nextRaw=receivedField?.value.trim()||'';
   if(previous!==null&&nextRaw!==''&&(0,__f4.globals.Number)(nextRaw)<previous){
    submit.disabled=true;
    const approved=await f4ContentDialog('Konfirmasi pengurangan uang diterima',
     'Nominal berubah dari '+jerseyRp(previous)+' menjadi '+jerseyRp((0,__f4.globals.Number)(nextRaw))+'. Pastikan pengembalian atau koreksi uang benar-benar terjadi. Riwayat perubahan tercatat di audit.',
     'Simpan Koreksi',false,true);
    submit.disabled=false;
    if(!approved){notice.textContent='Koreksi nominal dibatalkan.';return}
   }
  }
  submit.disabled=true;form.dataset.f4Saving='1';notice.textContent='Menyimpan…';
  try{
   let requestOptions={method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(obj)};
   if(formKind==='agenda'&&agendaPhotoInput?.files?.length){
    const file=agendaPhotoInput.files[0];
    if(file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Foto harus JPG, PNG atau WebP maksimal 5 MB.');
    const multipart=new __f4.globals.FormData();multipart.append('payload',__f4.globals.JSON.stringify(obj));multipart.append('photo',file,file.name);
    requestOptions={method:'POST',body:multipart};notice.textContent='Mengunggah foto undangan ke Google Drive dan menyimpan agenda…';
   }
   const saved=await send(base+formKind,requestOptions);
   let schemaWarning='';
   if(active==='projects'&&!record&&obj.orderFields&&saved?.orderFieldsSaved!==true){
    try{await send('https://api.flamboyan4.web.id/api/v2/admin/projects/orders?projectId='+encodeURIComponent(saved.id),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'schema',fields:obj.orderFields})})}catch(error){schemaWarning='Proyek tersimpan, tetapi struktur tabel belum tersimpan: '+error.message;}
   }
   if(usePopup&&(!form.isConnected||formSerial!==requestSerial||active!==formKind))return;
   const refreshed=await fetchData(formKind);
   if(usePopup&&(!form.isConnected||formSerial!==requestSerial||active!==formKind))return;
   records=refreshed;
   if(record&&active==='arisan')arisanInlineDrafts.delete(String(record.id));
   if(record&&active==='agenda')agendaInlineDrafts.delete(String(record.id));
   if(active==='obligations'){
     const latest=records.find(x=>(0,__f4.globals.String)(x.payer_id)===(0,__f4.globals.String)(obj.payer_id));
     if(!latest||OBLIGATION_KEYS.some(key=>(0,__f4.globals.Number)(latest[key])!==(0,__f4.globals.Number)(obj[key]))||
       __f4.globals.Object.hasOwn(obj,'keterangan')&&(0,__f4.globals.String)(latest.keterangan||'')!==obj.keterangan){
       notice.textContent='Perubahan belum terverifikasi dari D1. Periksa daftar sebelum menyimpan ulang.';
       return;
     }
   }
   if(active==='jersey'){
    const savedId=(0,__f4.globals.String)(record?.id||saved.id||'');
    const latest=records.find(x=>(0,__f4.globals.String)(x.id)===savedId);
    const mismatched=__f4.globals.Object.entries(obj.values||{}).filter(([key,value])=>(0,__f4.globals.String)(latest?.[key]??'')!==(0,__f4.globals.String)(value));
    if(!savedId||!latest||mismatched.length){
     notice.textContent='API menerima permintaan, tetapi baca ulang belum sesuai pada '+(mismatched.map(x=>x[0]).join(', ')||'ID pesanan')+'. Jangan input pesanan kedua; muat ulang dan periksa datanya.';
     return;
    }
    filter='';lastSavedJerseyId=savedId;
   }
   viewList();
   const info=main.querySelector('.f4-admin-note');
   if(info)info.textContent=active==='obligations'?'Kewajiban '+(0,__f4.globals.String)(record?.nama||'')+' diperbarui untuk pembayaran yang belum dicatat. Riwayat lama tetap.':'Data berhasil disimpan dan diverifikasi dari server. '+(active==='arisan'?arisanRowsFor(arisanRoundSelection).length:records.length)+' baris tersedia.';
   if(active==='projects'&&!record&&saved?.id){
    const newest=records.find(x=>(0,__f4.globals.String)(x.id)===(0,__f4.globals.String)(saved.id));
    if(newest&&['pesanan','penggalangan'].includes(newest.project_kind)){
     await __f4.window.F4ProjectModule?.open(newest,{configure:!!schemaWarning&&newest.project_kind==='pesanan'&&!isLegacyJerseyProject(newest)});
     if(schemaWarning){const warning=node('p',schemaWarning,'f4-admin-note');main.prepend(warning);}
    }
   }
   if(active==='jersey'){
    [...main.querySelectorAll('.f4-jersey-desktop-saved,.f4-jersey-saved')].find(n=>n.getClientRects().length)?.scrollIntoView({behavior:'smooth',block:'nearest'});
    lastSavedJerseyId=null;
   }
  }catch(err){notice.textContent='Gagal menyimpan: '+err.message}
  finally{submit.disabled=false;delete form.dataset.f4Saving}
 });
 if(usePopup)__f4.window.f4ModernControls?.scan(form);
}
async function fetchData(kind){
 const d=await send(base+kind);
 const portalRows=__f4.globals.Array.isArray(d.data)?d.data:[];
 if(kind!=='documentation'&&kind!=='inventory')return portalRows;
 // Portal Utama lists only its own publication scope.
 // Read legacy bank links to avoid showing an album twice across the two areas.
 try{
  const bank=await send(bankApi+(kind==='documentation'?'albums':'inventory')+'?limit=500');
  const bankRows=(__f4.globals.Array.isArray(bank.data)?bank.data:[])
   .filter(x=>kind==='documentation'?x.status==='aktif'&&!/^Portal Utama\s*[:/]/i.test(x.category||''):
    (0,__f4.globals.String)(x.category||'')==='bank_sampah'&&(0,__f4.globals.Number)(x.active)===1)
   .map(x=>({...x,_f4_bank_kind:kind==='documentation'?'bank_albums':'bank_inventory',
    drive_url:kind==='documentation'?bankFolderLink(x):'',
    photo_ref:kind==='inventory'?(0,__f4.globals.String)(x.photoUrl||''):''
   }));
  const bankById=new __f4.globals.Map(bankRows.map(x=>[(0,__f4.globals.String)(x.id),x]));
  if(kind==='inventory')return portalRows.filter(x=>!/^Pindah Bank Sampah\s*[:/]/i.test(x.category||'')&&!bankScoped(x));
  const linkedPortal=portalRows
   .filter(x=>!/^Pindah Bank Sampah\s*[:/]/i.test(x.category||'')&&!bankScoped(x)&&!bankScoped(bankById.get((0,__f4.globals.String)(x.id))||{}))
   .map(x=>({...x,_f4_bank_record:bankById.get((0,__f4.globals.String)(x.id))||null}));
  return linkedPortal;
 }catch(error){
  __f4.globals.console.warn('Dokumentasi Bank Sampah belum dapat ditampilkan:',error);
  return portalRows.filter(x=>!/^Pindah Bank Sampah\s*[:/]/i.test(x.category||'')&&!bankScoped(x));
 }
}

/* Bank Sampah mempunyai tabel D1 khusus: albums, inventory, progress_entries.
   Editor ini tidak mencampurkannya dengan portal_documentation/portal_inventory. */
const bankModules={
 bank_progress:{listKey:'progress',label:'Kegiatan Bank Sampah'},
 bank_albums:{listKey:'albums',label:'Dokumentasi Bank Sampah'},
 bank_inventory:{listKey:'inventory',label:'Inventaris Bank Sampah'}
};
const bankApi='https://api.flamboyan4.web.id/api/v2/admin/bank/';
const bankCategory=c=>/^Bank Sampah\s*[:/]/i.test((0,__f4.globals.String)(c||''))?(0,__f4.globals.String)(c):'Bank Sampah: '+(0,__f4.globals.String)(c||'Lainnya');
const bankCategoryLabel=c=>(0,__f4.globals.String)(c||'').replace(/^Bank Sampah\s*[:/]\s*/i,'')||'Lainnya';
const bankScoped=a=>{
 const category=(0,__f4.globals.String)(a.category||a.kategori||'');
 const scope=(0,__f4.globals.String)(a.portal_scope||a.source_portal||a.scope||a.portal||a.program||'')
  .replace(/[\s_-]+/g,'').toLowerCase();
 return a.bank_sampah===true||a.is_bank_sampah===true||
  ['banksampah','wastebank'].includes(scope)||
  /^Bank Sampah\s*[:/]/i.test(category)||/^(bank[_ -]?sampah|wastebank)$/i.test(category)||
  (/(gorol|drop point)/i.test((0,__f4.globals.String)(a.title||a.judul||a.name||''))&&
    (0,__f4.globals.String)(a.event_on||a.eventOn||a.tanggal||a.date||a.happened_on||'').startsWith('2026-10-11'));
};
const bankFolderLink=record=>{
 const description=(0,__f4.globals.String)(record?.description||'');
 const fromDescription=description.match(/(?:^|\n)\s*Tautan folder:\s*(https:\/\/drive\.google\.com\/drive\/folders\/[^\s]+)/i)?.[1]||'';
 const candidate=(0,__f4.globals.String)(record?.drive_url||record?.folderUrl||record?.sourceFolder||fromDescription||'').trim();
 if(candidate&&/^https:\/\/drive\.google\.com\/drive\/folders\/[\w-]+/i.test(candidate))return candidate;
 // Link arsip kegiatan Gorol yang telah diverifikasi dari metadata sumber.
 if(/gorol|drop point/i.test((0,__f4.globals.String)(record?.title||''))&&
    (0,__f4.globals.String)(record?.event_on||'').startsWith('2026-10-11'))
  return 'https://drive.google.com/drive/folders/1ywp2v8rUH-oAGcM91PQyVrO7Wx9iLdCA';
 return '';
};
function bankField(form,key,label,type='text',value='',required=false){
 const wrapper=node('label'),title=node('span',label);let input;
 if(type==='textarea'){input=node('textarea');input.rows=3}
 else if(type==='select'){input=node('select');}
 else{input=node('input');input.type=type}
 input.name=key;if(type!=='select')input.value=value==null?'':(0,__f4.globals.String)(value);
 input.required=required;
 if(type==='checkbox')wrapper.append(title,input);else{input.setAttribute('aria-label',label);input.dataset.f4FieldLabel=label;input.dataset.f4FormControl='1';if(type!=='select')input.placeholder=label;wrapper.append(input)}
 form.append(wrapper);return input;
}
async function openBankAdminEditor(kind,searchValue=''){
 if(!inContext()||!bankModules[kind])return;
 active=kind;filter='';page.hidden=false;if(resident)resident.hidden=true;
 const serial=++requestSerial;sideMenu();
 const def=bankModules[kind];
 header(def.label.replace(' Bank Sampah',''),'Data dan publikasi khusus Bank Sampah.');
 const tools=node('div',__f4.globals.undefined,'f4-admin-controls'),q=node('input');
 q.placeholder='Cari data Bank Sampah';q.value=searchValue;tools.append(q,btnIcon('Tambah '+({bank_albums:'album',bank_inventory:'barang',bank_progress:'kegiatan'}[kind]),'plus',()=>showBankForm(kind,null),'f4-admin-btn f4-admin-primary'),btn('Muat Ulang',()=>openBankAdminEditor(kind)));
 main.append(tools);
 const info=node('p','Memuat data Bank Sampah…','f4-admin-note');main.append(info);
 const box=node('div',__f4.globals.undefined,'f4-admin-list');main.append(box);
 try{
  const payload=await send(bankApi+(kind==='bank_albums'?'albums':def.listKey)+'?limit=500');
  if(active!==kind||serial!==requestSerial||!main.contains(box))return;
  let rows=__f4.globals.Array.isArray(payload.data)?payload.data:
   __f4.globals.Array.isArray(payload.rows)?payload.rows:
   __f4.globals.Array.isArray(payload.albums)?payload.albums:
   __f4.globals.Array.isArray(payload.data?.rows)?payload.data.rows:[];
  if(kind==='bank_inventory')rows=rows.filter(item=>(0,__f4.globals.String)(item.category||'')==='bank_sampah'&&(0,__f4.globals.Number)(item.active)===1);
  // Album tanpa penanda dipertahankan agar Superadmin dapat mengklasifikasikan
  // arsip lama secara eksplisit; tidak otomatis dijadikan album Bank Sampah.
  if(kind==='bank_albums')rows=rows.filter(bankScoped); // Retain legacy Gorol album without rewriting its D1 category.
  info.textContent=rows.length+' data tersedia';
  const draw=()=>{
   box.replaceChildren();const query=q.value.toLowerCase().trim(),found=rows.filter(x=>!query||__f4.globals.JSON.stringify(x).toLowerCase().includes(query));
   for(const record of found){
    const article=node('article',__f4.globals.undefined,'f4-admin-item'),text=node('div');
    text.append(node('strong',record.title||record.name||'Tanpa judul'));
    const detail=kind==='bank_progress'?[record.happened_on,record.stage,record.status].filter(__f4.globals.Boolean):
      kind==='bank_inventory'?[record.quantity,record.unit].filter(v=>v!==__f4.globals.undefined).concat(record.condition||''):
      [record.event_on,bankCategoryLabel(record.category),bankScoped(record)?'Bank Sampah':'Belum ditandai khusus Bank Sampah'].filter(__f4.globals.Boolean);
    text.append(node('small',detail.join(' • ')));article.append(text);
    const actions=node('span',__f4.globals.undefined,'f4-admin-action-set');
    if(kind==='bank_albums'){
     const sourceUrl=bankFolderLink(record);
     if(sourceUrl){
      const link=node('a','Buka folder foto/video','f4-admin-source-link');
      link.href=sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
      actions.append(link);
     }
    }
    actions.append(btn('Edit',()=>showBankForm(kind,record)));
    const del=btn('Hapus',()=>removeContentRecord(record,kind,del),'f4-admin-btn f4-admin-danger');
    actions.append(del);article.append(actions);box.append(article);
   }
   if(!found.length)box.append(node('p','Tidak ada data yang cocok.','f4-admin-note'));
  };
  q.oninput=draw;draw();
 }catch(e){if(serial===requestSerial&&main.contains(info))info.textContent='Gagal memuat konten Bank Sampah: '+e.message}
}
function showBankForm(kind,record){
 if(!inContext()||adminFormPopup||meetingPopupClose)return;
 if(kind==='bank_albums'||kind==='bank_inventory'){
  const module=kind==='bank_albums'?'documentation':'inventory';
  return showUnifiedForm(module,record?{...record,_f4_bank_kind:kind}:null,'bank-sampah');
 }
 const def=bankModules[kind];if(!def)return;
 const isEdit=!!record,serial=requestSerial,originalKind=active,searchValue=main.querySelector('.f4-admin-controls input')?.value||'';
 const form=node('form',__f4.globals.undefined,'f4-admin-editor'),grid=node('div',__f4.globals.undefined,'f4-admin-fields');
 const popup=mountAdminFormPopup(form,(isEdit?'Edit ':'Tambah ')+def.label);if(!popup)return;
 if(kind==='bank_albums'||kind==='bank_inventory'){
  const dest=node('label'),label=node('span','Tujuan publikasi'),select=node('select');
  select.append(new __f4.globals.Option('Bank Sampah','bank-sampah'),new __f4.globals.Option('Portal Utama','portal'));
  select.value='bank-sampah';select.disabled=!!record;
  select.onchange=()=>{if(select.value==='portal')showForm(null)};
  dest.append(label,select);form.append(dest);
 }
 form.append(grid);const controls={};
 const add=(key,label,type='text',value='',required=false)=>controls[key]=bankField(grid,key,label,type,value,required);
 if(kind==='bank_progress'){
  add('date','Tanggal kegiatan','date',record?.happened_on||'',true);
  add('title','Judul kegiatan','text',record?.title||'',true);
  add('stage','Tahap / langkah','text',record?.stage||'');
  add('description','Uraian perkembangan','textarea',record?.description||'');
  add('status','Status kegiatan','select','',true);
  for(const value of ['Perencanaan','Berjalan','Selesai'])controls.status.add(new __f4.globals.Option(value,value));
  const previous=record?.status||'Berjalan';
  if(![...controls.status.options].some(o=>o.value===previous))controls.status.add(new __f4.globals.Option(previous,previous));
  controls.status.value=previous;
  add('nextStep','Agenda berikutnya','text',record?.next_step||'');
  add('photoUrl','Tautan foto HTTPS (opsional)','url',record?.photoUrl||'');
  add('publicVisible','Tampilkan di portal publik','checkbox');
  controls.publicVisible.checked=record?.public_visible!==0;
 }else if(kind==='bank_albums'){
  add('title','Judul album','text',record?.title||'',true);
  add('eventOn','Tanggal kegiatan','date',record?.event_on||'');
  add('description','Deskripsi','textarea',record?.description||'');
  add('category','Kategori dokumentasi','select');
  for(const option of ['Kerja Bakti','Penimbangan','Arisan','Acara','Lainnya'])controls.category.add(new __f4.globals.Option(option,option));
  const legacy=bankCategoryLabel(record?.category);if(record&&legacy&&!__f4.globals.Array.from(controls.category.options).some(o=>o.value===legacy))controls.category.add(new __f4.globals.Option(legacy,legacy));
  controls.category.value=record?legacy:'Kerja Bakti';
  if(!record){
   add('mediaUrl','Tautan foto/video Google Drive HTTPS','url','');
   add('mediaType','Jenis media','select');controls.mediaType.add(new __f4.globals.Option('Foto','foto'),new __f4.globals.Option('Video','video'));
   add('visibility','Akses','select');controls.visibility.add(new __f4.globals.Option('Publik','publik'),new __f4.globals.Option('Privat','privat'));
  }else{
   add('visibility','Akses','select');controls.visibility.add(new __f4.globals.Option('Publik','publik'),new __f4.globals.Option('Privat','privat'));controls.visibility.value=record.visibility||'publik';
   add('mediaUrl','Tambah tautan foto/video baru (opsional)','url','');
   add('mediaType','Jenis media baru','select');controls.mediaType.add(new __f4.globals.Option('Foto','foto'),new __f4.globals.Option('Video','video'));
   form.append(node('p','Media baru ditambahkan tanpa menghapus media lama.','f4-admin-note'));
  }
 }else{
  add('name','Nama barang','text','',true);
  add('quantity','Jumlah','number','1',true);controls.quantity.min='0.001';controls.quantity.step='0.001';
  add('unit','Satuan','text','unit',true);add('subcategory','Kategori barang','text','');
  add('location','Lokasi','text','');add('photoUrl','Tautan foto HTTPS','url','');
 }
 arrangeAdminFields(grid,kind==='bank_progress'?[['title'],['date','status'],['stage','nextStep'],['description'],['photoUrl'],['publicVisible']]:kind==='bank_albums'?[['title'],['eventOn','category'],['description'],['mediaUrl'],['mediaType','visibility']]:[[['name',3],['quantity',1],['unit',1]],['subcategory','location'],['photoUrl']]);
 const note=node('p','','f4-admin-message');form.append(note);
 const actions=node('div',__f4.globals.undefined,'f4-warga-form-actions');
 actions.append(btn('Batal',()=>popup.close()));
 const save=btn('Simpan Perubahan',()=>{if(form.reportValidity())form.requestSubmit()},'f4-admin-primary');
 actions.append(save);form.append(actions);
 form.onsubmit=async e=>{
  e.preventDefault();if(!form.isConnected||serial!==requestSerial||active!==originalKind||form.dataset.f4Saving==='1'||save.disabled)return;
  if(!form.reportValidity())return;
  if(kind==='bank_progress'&&(controls.title.value.trim().length<3||controls.photoUrl.value&&!/^https:\/\//i.test(controls.photoUrl.value))){note.textContent='Judul minimal 3 karakter dan tautan foto harus HTTPS.';return}
  save.disabled=true;form.dataset.f4Saving='1';note.textContent='Menyimpan…';
  const get=key=>(0,__f4.globals.String)(controls[key]?.value||'').trim();
  try{
   if(kind==='bank_progress'){
    const p={date:get('date'),title:get('title'),stage:get('stage'),description:get('description'),
      status:get('status'),nextStep:get('nextStep'),photoUrl:get('photoUrl'),publicVisible:controls.publicVisible.checked};
    if(record)p.id=record.id;
    await send(bankApi+(record?'progress/edit':'progress'),{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify(p)});
   }else if(kind==='bank_albums'&&record){
    const category=bankCategory(get('category'));
    await send(bankApi+'albums/edit',{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify({
      id:record.id,title:get('title'),eventOn:get('eventOn'),description:get('description'),visibility:get('visibility'),category})});
    // Matching legacy Portal Utama record is reclassified too, when available.
    // Never create a duplicate or delete a historical album.
    const mediaUrl=get('mediaUrl');
    if(mediaUrl){
     await send(bankApi+'media-link',{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify({
      requestKey:'media_'+__f4.globals.crypto.randomUUID().replace(/-/g,''),albumId:record.id,mediaType:get('mediaType'),url:mediaUrl,caption:record.title||'Dokumentasi'})});
    }
    if((0,__f4.globals.String)(record.id).startsWith('portal:album:')){
     try{
      const d=await send(base+'documentation');
      if(d.data?.some(x=>(0,__f4.globals.String)(x.id)===(0,__f4.globals.String)(record.id))){
       await send(base+'documentation',{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify({action:'save',id:record.id,values:{category}})});
      }
     }catch(error){note.textContent='Kategori Bank Sampah tersimpan; penandaan album Portal Utama belum selesai: '+error.message;save.disabled=false;return}
    }
   }else if(kind==='bank_albums'){
    const item=await send(bankApi+'albums',{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify({
      title:get('title'),eventOn:get('eventOn'),description:get('description'),category:bankCategory(get('category')),visibility:get('visibility')})});
    const url=get('mediaUrl');
    if(url){
     await send(bankApi+'media-link',{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify({
      requestKey:'media_'+__f4.globals.crypto.randomUUID().replace(/-/g,''),albumId:item.id,mediaType:get('mediaType'),url,caption:get('title')})});
    }
   }else if(kind==='bank_inventory'){
    await send(bankApi+'inventory',{method:'POST',headers:{'Content-Type':'application/json'},body:__f4.globals.JSON.stringify({
     requestKey:'stock_'+__f4.globals.crypto.randomUUID().replace(/-/g,''),name:get('name'),quantity:(0,__f4.globals.Number)(get('quantity')),
     unit:get('unit'),subcategory:get('subcategory'),location:get('location'),photoUrl:get('photoUrl')})});
   }
   if(!form.isConnected||serial!==requestSerial||active!==originalKind)return;
   popup.close(true);
   if(['documentation','inventory'].includes(active))__f4.window.openSuperadminEditor(active);
   else openBankAdminEditor(kind,searchValue);
  }catch(error){note.textContent='Gagal menyimpan: '+error.message;
    if(kind==='bank_albums'&&!record)note.textContent+=' Jika album berhasil dibuat tetapi media gagal, periksa daftar sebelum membuat ulang.'}
  finally{save.disabled=false;delete form.dataset.f4Saving}
 };
 if(kind==='bank_progress'){
  for(const [key,max] of Object.entries({title:160,stage:100,description:4000,nextStep:1500,photoUrl:2000}))controls[key].maxLength=max;
 }
 __f4.window.f4ModernControls?.scan(form);
}

async function openUnifiedDocumentation(kind){
 active=kind;editing=false;filter='';page.hidden=false;if(resident)resident.hidden=true;
 const serial=++requestSerial;sideMenu();header('Dokumentasi','');
 const mount=node('section',undefined,'f4-unified-docs');main.append(mount);
 mount.append(node('p','Memuat dokumentasi…','f4-admin-note'));
 const current=()=>serial===requestSerial&&mount.isConnected;
 try{
  const mod=await import('/portal-live/superadmin-documentation.js?v=20261211-action-standard-v1');
  if(!current())return;
  await mod.mountDocumentation(mount,{send,base,bankApi,bankScoped,bankFolderLink,current,
   initialPortal:kind==='bank_albums'?'bank-sampah':'',
   confirm:f4ContentDialog,create:portal=>showUnifiedForm('documentation',null,portal==='bank-sampah'?'bank-sampah':'portal'),
   edit:row=>showUnifiedForm('documentation',row),
   reload:()=>openUnifiedDocumentation(kind)});
 }catch(error){if(current())mount.replaceChildren(node('p','Dokumentasi tidak dapat dimuat: '+error.message,'f4-admin-note'),btn('Muat Ulang',()=>openUnifiedDocumentation(kind)))}
}
__f4.window.f4CancelSuperadminEditor=()=>{adminFormPopup?.close(true);meetingPopupClose?.(true);requestSerial++;};
__f4.window.openSuperadminEditor=async(kind)=>{
 if(!inContext())return;
 adminFormPopup?.close(true);meetingPopupClose?.(true);
 if(kind==='residents'){nav(kind);return}
 if(['documentation','bank_albums'].includes(kind))return openUnifiedDocumentation(kind);
 if(bankModules[kind])return openBankAdminEditor(kind);
 if(!types[kind])return;
 active=kind;filter='';page.hidden=false;if(resident)resident.hidden=true;
 sideMenu();header(types[kind].label,'Kelola data acuan.');
 const serial=++requestSerial;
 const info=node('p','','f4-admin-note');main.append(info);
 const loadToken=__f4.window.F4Loading?.begin(info,'Memuat '+types[kind].label+'…');
 try{
  const nextRecords=await fetchData(kind);
  if(serial!==requestSerial||!main.contains(info))return;
  records=nextRecords;
  __f4.window.F4Loading?.success(info,loadToken);
  viewList();
 }
 catch(e){
  if(serial!==requestSerial||!main.contains(info))return;
  // Allow opening the real original create form even when a document collection
  // has not yet been populated. Save still uses Worker auth and must succeed.
  if(kind==='documentation'){
   records=[];viewList();
   const box=main.querySelector('.f4-admin-note');
   if(box)box.textContent='Daftar dokumentasi belum dapat dimuat ('+e.message+'). Periksa koneksi; data sebelumnya tetap tersimpan.';
  }else if(__f4.window.F4Loading)__f4.globals.F4Loading.error(info,'Tidak dapat membaca '+types[kind].label+': '+e.message,loadToken);
  else info.textContent='Tidak dapat membaca '+types[kind].label+': '+e.message;
 }
};
__f4.window.f4AdminEditorTypes=categories;
})();

});

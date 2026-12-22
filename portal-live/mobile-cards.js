/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/mobile-cards.js",function(__f4){


/* Flamboyan 4: compact mobile records, no changes to API or callbacks. */
(()=>{
'use strict';
const ico={
 detail:'<path d="m9 18 6-6-6-6"/>',
 edit:'<path d="m15.8 4.6 3.6 3.6"/><path d="M4 20l4.9-1.2L19.7 8a2.55 2.55 0 0 0-3.6-3.6L5.3 15.2 4 20Z"/>',
 reset:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7"/>',
 deactivate:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M17 8h5"/>',
 activate:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 10 2 2 4-4"/>',
 handover:'<path d="M16 3h5v5"/><path d="m21 3-6 6"/><path d="M8 7a4 4 0 1 0 0 8"/><path d="M2 21a6 6 0 0 1 9.8-4.6"/><path d="m16 16 3 3 3-3"/>',
 archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8M10 12h4"/>',
 delete:'<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5m4-5v5"/>',
 cancel:'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
 view:'<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>',
 external:'<path d="M14 3h7v7"/><path d="m10 14 11-11"/><path d="M21 13v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h7"/>',
 add:'<path d="M12 5v14m-7-7h14"/>',
 refresh:'<path d="M20 11a8 8 0 1 0-1.5 5"/><path d="M20 4v7h-7"/>',
 save:'<path d="M4 3h14l3 3v15H3V3h1"/><path d="M7 3v6h10V3"/><path d="M7 21v-8h10v8"/>',
 print:'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 15h12v6H6z"/>',
 download:'<path d="M12 3v12m-4-4 4 4 4-4"/><path d="M4 17v4h16v-4"/>',
 money:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 9h20"/><circle cx="12" cy="14" r="2"/>',
 chart:'<path d="M3 3v18h18"/><path d="M7 17v-5m5 5V7m5 10v-9"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>'
};
function svg(name){
 const s=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width','19');s.setAttribute('height','19');
 s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.9');
 s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');
 s.setAttribute('aria-hidden','true');s.innerHTML=ico[name]||ico.view;return s;
}
function nameFor(label){
 const l=(0,__f4.globals.String)(label||'').toLowerCase();
 if(/reset|password/.test(l))return'reset';
 if(/penghuni/.test(l))return'handover';
 if(/nonaktif|blokir/.test(l))return'deactivate';
 if(/aktifkan|siapkan akun/.test(l))return'activate';
 if(/arsipkan/.test(l))return'archive';
 if(/hapus|buang/.test(l))return'delete';
 if(/batalkan|pembatalan|batal/.test(l))return'cancel';
 if(/edit|ubah/.test(l))return'edit';
 if(/tarif|atur/.test(l))return'settings';
 if(/lihat rincian|tutup rincian|lihat detail|rincian|detail/.test(l))return'view';
 if(/muat ulang|perbarui|refresh/.test(l))return'refresh';
 if(/tambah|buat|input/.test(l))return'add';
 if(/simpan|catat|posting|penerimaan|bayar|cairkan/.test(l))return'money';
 if(/unduh|csv|download/.test(l))return'download';
 if(/cetak|print|pdf/.test(l))return'print';
 if(/sahkan|konfirmasi|setuju/.test(l))return'check';
 if(/laporan|rekap/.test(l))return'chart';
 if(/tutup|selesai/.test(l))return'close';
 return null;
}
function iconify(button){
 if(!button||button.classList.contains('f4-card-detail-toggle')||button.classList.contains('f4-bs-detail-button')||button.classList.contains('f4-global-refresh')||button.dataset.f4RefreshIconified==='1')return;
 // Focal-point navigation and financial actions must retain visible text.
 if(button.matches('#v14QuickAction,#v14AllDeposits,#v9Sync,.v14-action,.wide,.f4-primary-action,[data-f4-keep-label]')||
    button.closest('.f4-bank-quick,.f4-public-primary-actions')||
    (button.closest('form')&&!button.closest('td')))return;
 if(button.querySelector('.f4-action-symbol'))return;
 const label=button.textContent.trim().replace(/\s+/g,' ')||button.dataset.f4ActionOriginal||'';
 // Navigation, important forms and entry-point actions are labeled, not pictograms.
 if(/^(?:\+\s*)?tambah\b|^kelola\b|^lihat tabungan\b|^catat setoran\b|^siapkan semua akun\b|^catat penerimaan\b/i.test(label)||
    button.matches('.sa-action-primary,.f4-admin-primary'))return;
 const type=nameFor(label);
 if(!type)return;
 button.dataset.f4ActionOriginal=label;
 let wrap=__f4.globals.document.createElement('span');wrap.className='f4-action-symbol';wrap.append(svg(type));
 const text=__f4.globals.document.createElement('span');text.className='f4-action-label';text.textContent=label;
 button.replaceChildren(wrap,text);
 button.classList.add('f4-icon-action');
 if(button.closest('#f4-account-page')&&button.closest('.f4-admin-action-set,td,.f4-admin-item')&&['edit','delete','archive','view','external','settings','reset','activate','deactivate','handover'].includes(type)){
  button.classList.add('f4-sa-row-icon');
  if(['delete','archive','deactivate'].includes(type))button.classList.add('is-danger');
 }
 button.setAttribute('aria-label',label);button.title=label;
}
function toggle(container,after){
 const button=__f4.globals.document.createElement('button');button.type='button';
 button.className='f4-card-detail-toggle';button.append(svg('detail'));
 const update=()=>{
  const isOpen=container.classList.contains('f4-card-expanded');
  button.setAttribute('aria-expanded',(0,__f4.globals.String)(isOpen));
  button.setAttribute('aria-label',isOpen?'Tutup rincian':'Lihat rincian');
  button.title=isOpen?'Tutup rincian':'Lihat rincian';
 };
 button.onclick=e=>{
  e.stopPropagation();
  container.classList.toggle('f4-card-expanded');update();
  if(after)after(container.classList.contains('f4-card-expanded'));
 };
 update();return button;
}
function enrichTable(table){
 // Pusat Keuangan punya layout responsif tersendiri; jangan ubah tabel laporan menjadi kartu ganda.
 if(table.closest('.tc-center')||table.matches('.f4-jersey-table,.sa-family-grid,.sa-census-people-grid'))return;
 const superadmin=!!table.closest('#f4-account-page');
 const schedule=superadmin&&table.matches('[data-module="agenda"],[data-module="arisan"]');
 // Saldo Anggota punya tiga kolom ringkas, bukan kartu transaksi yang dapat diperluas.
 // Hindari enhancer global agar 33 saldo tidak menjadi kartu tinggi yang bertabrakan.
 if(table.closest('#v9List'))return;
 if(table.closest('#v10Print,#v27PrintReport,#v25PrintReport,#f4-superadmin-confirm,[data-print-only]'))return;
 // Rekap setoran berisi seluruh jenis barang sebagai kolom kode tetap.
 // Jangan disulap jadi kartu yang menyembunyikan berat tiap barang.
 if(table.dataset.reportKind==='setoran')return;
 // Do not collapse tabular data-entry forms or editable controls.
 if(!schedule&&table.querySelector('input:not([type=hidden]),select,textarea'))return;
 table.classList.add('f4-mobile-card-table');
 const headers=[...table.querySelectorAll(':scope > thead > tr:first-child > th')].map(n=>n.textContent.trim());
 const rows=table.tBodies[0]?.rows||[];
 for(const row of rows){
  if(row.dataset.f4CardEnhanced){
   for(const td of row.querySelectorAll(':scope > td.f4-card-title,:scope > td.f4-card-action'))td.removeAttribute('data-label');
   continue;
  }
  const cells=[...row.cells];
  if(cells.length<2||cells.some(td=>td.colSpan>1))continue;
  const explicitTitle=cells.findIndex(td=>td.matches('.f4-pub-name')||td.querySelector('.f4-doc-details,.f4-doc-media-name'));
  const titleIndex=headers.findIndex(h=>/^(nama(?: warga| kegiatan| projek| proyek| banner| barang| tuan rumah)?|judul(?: dokumentasi| rapat)?|jenis barang|anggota|warga|barang|lapak|album|foto\s*\/\s*video|laporan|pemesan)$/i.test(h));
  let first=explicitTitle>=0?explicitTitle:titleIndex>=0?titleIndex:0;
  if(/^(?:no\.?|nomor|id|kode)(?:\s|$)/i.test(headers[first]||'')){
   const n=headers.findIndex((h,i)=>i!==first&&!/^(?:no\.?|nomor|id|kode|aksi)(?:\s|$)/i.test(h));if(n>=0)first=n;
  }
  const last=cells.length-1;
  const actionIndex=/^(aksi|tindakan|actions?)$/i.test(headers[last]||'')?last:-1;
  cells.forEach((td,i)=>{
   // Only expanded detail fields have captions; a title or action is not a detail field.
   if(i===first){td.removeAttribute('data-label');td.classList.add('f4-card-title');return;}
   if(i===actionIndex){td.removeAttribute('data-label');td.classList.add('f4-card-action');td.querySelectorAll('button').forEach(iconify);return;}
   if(!td.dataset.label)td.dataset.label=headers[i]||'Rincian';
   td.classList.add('f4-card-secondary');
  });
  row.dataset.f4CardEnhanced='1';row.classList.add('f4-compact-record');
  if(superadmin&&actionIndex>=0)row.classList.add('sa-record-has-actions');
  const details=cells.some((cell,i)=>i!==first&&i!==actionIndex&&
   ((0,__f4.globals.String)(cell.textContent||'').trim().replace(/[—\s-]/g,'').length>0||
    cell.querySelector('a,button,img')));
  if(!details){
   row.classList.add('f4-card-no-detail');
   if(actionIndex>=0)cells[actionIndex].classList.add('f4-card-inline-actions');
   return;
  }
  if(superadmin){
   const title=__f4.globals.document.createElement('div');title.className='sa-record-title-copy';
   title.append(...cells[first].childNodes);cells[first].append(title);
  }
  cells[first].append(toggle(row));
  row.onclick=e=>{
   if(e.target.closest('button,a,input,select,textarea,summary,label'))return;
   if(e.target.closest('.f4-card-title'))cells[first].querySelector('.f4-card-detail-toggle')?.click();
  };
 }
}
function enrichBankCard(card){
 if(card.dataset.f4CompactCard)return;
 let header=card.querySelector(':scope > .toolbar');
 let title=header?.querySelector('strong');
 // Cash/expense activity has no toolbar; build a title bar without changing the record.
 if(!header){
  title=card.querySelector(':scope > strong');
  if(!title)return;
  header=__f4.globals.document.createElement('div');header.className='toolbar f4-bank-activity-head';
  card.insertBefore(header,title);header.append(title);
  const parts=(0,__f4.globals.String)(title.textContent||'').split(' • ');
  if(parts.length>1){
   title.textContent=parts[0];
   const other=__f4.globals.document.createElement('small');other.className='f4-bank-expanded-summary';
   other.textContent=parts.slice(1).join(' • ');
   header.after(other);
  }
 }
 if(!title)return;
 card.dataset.f4CompactCard='1';card.classList.add('f4-compact-bank-card');
 const btns=[...card.querySelectorAll('button')];
 btns.forEach(iconify);
 // The existing detailed API record is opened with the same tap when available.
 const detailed=btns.find(b=>/lihat rincian|tutup rincian/i.test(b.dataset.f4ActionOriginal||b.textContent));
 const hasMore=!!detailed||[...card.children].some(el=>el!==header&&
  (0,__f4.globals.String)(el.textContent||'').trim().length>0);
 if(!hasMore){
  card.classList.add('f4-card-no-detail');return;
 }
 const chevron=toggle(card,open=>{
  if(detailed&&!detailed.disabled){
   if(open&&!card.dataset.f4BankDetailsOpened){
    card.dataset.f4BankDetailsOpened='1';
    detailed.click();
   }
  }
 });
 header.append(chevron);
 header.onclick=e=>{if(e.target.closest('button,a'))return;chevron.click()};
 if(detailed){detailed.classList.add('f4-nested-detail-action');}
}
function enrichSuperItem(item){
 if(item.dataset.f4CompactCard)return;
 const text=item.querySelector(':scope > div:first-child'),strong=text?.querySelector('strong');
 if(!strong)return;
 item.dataset.f4CompactCard='1';item.classList.add('f4-compact-super-card');
 const small=text.querySelector('small');
 const hasDetail=!!small?.textContent.trim();
 item.querySelectorAll('button').forEach(iconify);
 const link=item.querySelector('a.f4-admin-source-link');
 if(link&&!link.querySelector('.f4-action-symbol')){
  const label=link.textContent.trim()||'Buka folder foto/video';
  const symbol=__f4.globals.document.createElement('span');symbol.className='f4-action-symbol';symbol.append(svg('external'));
  const caption=__f4.globals.document.createElement('span');caption.className='f4-action-label';caption.textContent=label;
  link.replaceChildren(symbol,caption);
  link.classList.add('f4-icon-action');link.title=label;link.setAttribute('aria-label',label);
 }
 if(item.querySelector(':scope > .f4-admin-action-set'))item.classList.add('sa-record-has-actions');
 if(!hasDetail){
   item.classList.add('f4-card-no-detail');
   return; // Title + action only: no pointless expansion arrow.
 }
 const btn=toggle(item);item.append(btn);
 text.onclick=e=>{if(e.target.closest('button,a,input'))return;btn.click()};
}
function run(){
 __f4.globals.document.querySelectorAll('#f4-account-page table,#dashboardView table,#v11Public table').forEach(enrichTable);
 __f4.globals.document.querySelectorAll('#dashboardView #riwayatList .stat,#dashboardView #riwayatJualList .stat,#dashboardView #v9History .stat,#dashboardView #v10History .stat').forEach(enrichBankCard);
 __f4.globals.document.querySelectorAll('#f4-account-page .f4-admin-item').forEach(enrichSuperItem);
 // Action buttons generated by other Bank Sampah screens need the same 19px pictograms.
 __f4.globals.document.querySelectorAll('#dashboardView .f4-compact-bank-card button,#dashboardView table.f4-mobile-card-table .f4-card-action button,#f4-account-page .f4-admin-action-set button,#f4-account-page .sa-resident-controls button,#f4-account-page .sa-account-actions button,#f4-account-page .f4-admin-controls button,#f4-account-page .f4-jersey-group .f4-admin-action-set button').forEach(iconify);
}
let scheduled=false;
function schedule(){if(scheduled)return;scheduled=true;(0,__f4.globals.requestAnimationFrame)(()=>{scheduled=false;run()})}
if(__f4.globals.document.readyState==='loading')__f4.globals.document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
new __f4.globals.MutationObserver(mutations=>{
 if(mutations.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&(
  n.matches?.('table,tr,td,button,.stat,.f4-admin-item,.f4-jersey-person,.f4-jersey-group,.f4-admin-list,#dashboardView,#f4-account-page')
   ||n.querySelector?.('table,.stat,.f4-admin-item,.f4-jersey-group,.f4-admin-action-set')))))schedule();
}).observe(__f4.globals.document.documentElement,{childList:true,subtree:true});
})();

});

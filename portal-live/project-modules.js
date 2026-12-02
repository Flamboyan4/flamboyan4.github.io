/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/project-modules.js",function(__f4){


/* Proyek dinamis Flamboyan 4: daftar pesanan / kontribusi terpisah per proyek.
 * Tidak pernah mengubah kas Pembukuan atau Jersey lama. Hanya Superadmin.
 */
(()=>{
'use strict';
const ORIGIN='https://api.flamboyan4.web.id/api/v2/admin/projects/';
const mount=__f4.globals.document.querySelector('#f4-account-page main');
if(!mount)return;
const rupiah=n=>'Rp '+(0,__f4.globals.Number)(n||0).toLocaleString('id-ID');
const el=(tag,cls,text)=>{const x=__f4.globals.document.createElement(tag);if(cls)x.className=cls;if(text!==__f4.globals.undefined)x.textContent=(0,__f4.globals.String)(text);return x};
const button=(label,cb,cls='f4-pm-btn')=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',cb);return b};
const text=(label,value)=>{const p=el('div','f4-pm-kpi');p.append(el('span','',label),el('strong','',value));return p};
const api=async(path,options={})=>{
 const response=await (0,__f4.globals.fetch)(ORIGIN+path,{credentials:'include',cache:'no-store',...options});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||data.ok===false)throw (0,__f4.globals.Error)(data.error||'HTTP '+response.status);
 return data;
};
const safeCsv=x=>{const v=(0,__f4.globals.String)(x??'');const x2=/^[=+@-]/.test(v)?'\''+v:v;return '"'+x2.replaceAll('"','""')+'"'};
function downloadCsv(title,rows,columns){
 const lines=[columns.map(c=>safeCsv(c[1])).join(','),...rows.map(r=>columns.map(([key])=>safeCsv(r[key])).join(','))];
 const blob=new __f4.globals.Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=__f4.globals.URL.createObjectURL(blob),link=el('a');
 link.href=url;link.download='Proyek_'+(0,__f4.globals.String)(title||'Data').replace(/[^a-z0-9_-]/gi,'_').slice(0,65)+'.csv';
 __f4.globals.document.body.append(link);link.click();link.remove();(0,__f4.globals.setTimeout)(()=>__f4.globals.URL.revokeObjectURL(url),1500);
}
let current=null;
function field(form,key,label,type='text',value='',required=false){
 const wrap=el('label','f4-pm-field');
 wrap.append(el('span','',label));
 let control;
 if(type==='select'){
  control=el('select');for(const [v,title] of [
   ['','Belum dicatat'],['QRIS','QRIS'],['Cash','Cash (tunai)'],
   ['Campuran','Campuran'],['Transfer','Transfer'],['Lainnya','Lainnya']
  ])control.add(new __f4.globals.Option(title,v));
 }else{
  control=el('input');control.type=type;
  if(type==='number'){control.min=key==='quantity'?'1':'0';control.step='1';control.inputMode='numeric'}
 }
 control.name=key;control.required=required;
 control.value=value==null?'':(0,__f4.globals.String)(value);
 wrap.append(control);form.append(wrap);
 return control;
}
async function confirmCancel(label){
 return new __f4.globals.Promise(resolve=>{
  const shade=el('div','f4-pm-shade');
  const box=el('section','f4-pm-dialog');
  box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');
  box.append(el('h3','','Batalkan catatan?'),el('p','','Catatan '+label+' tetap disimpan untuk audit dan tidak dihitung dalam ringkasan.'));
  const controls=el('div','f4-pm-actions');
  const done=approved=>{shade.remove();resolve(approved)};
  controls.append(button('Kembali',()=>done(false)),button('Ya, batalkan',()=>done(true),'f4-pm-btn f4-pm-danger'));
  box.append(controls);shade.append(box);__f4.globals.document.body.append(shade);
  shade.addEventListener('click',e=>{if(e.target===shade)done(false)});
 });
}
async function open(record,options={}){
 if(!__f4.globals.document.body.classList.contains('role-superadmin'))return;
 if(!record?.id)return;
 const orders=record.project_kind==='pesanan';
 const contributions=record.project_kind==='penggalangan';
 if(!orders&&!contributions)return;
 current={id:record.id};
 const mode=orders?'orders':'contributions';let customFields=[],cachedRows=[];const route=mode+'?projectId='+encodeURIComponent(record.id);
 mount.replaceChildren();
 const panel=el('section','f4-pm-panel');
 const head=el('div','f4-pm-head'),left=el('div');
 left.append(el('p','f4-pm-eyebrow','Portal Utama / Proyek'),el('h2','',record.title||'Proyek'));
 const sub=el('p','',orders?'Daftar Pesanan Barang':'Daftar Penggalangan Dana');
 left.append(sub);
 const back=button('Kembali',()=>__f4.window.openSuperadminEditor?.('projects'));
 back.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle"><path d="M19 12H5m7 7-7-7 7-7"/></svg> ');head.append(left,back);
 panel.append(head);
 const description=el('p','f4-pm-message','Memuat catatan proyek…');
 panel.append(description);
 const stats=el('div','f4-pm-stats');panel.append(stats);
 const controls=el('div','f4-pm-controls');panel.append(controls);
 const list=el('div','f4-pm-list');panel.append(list);
 const editor=el('section','f4-pm-editor');panel.append(editor);
 mount.append(panel);
 const baseOrderColumns=[['resident','Pemesan'],['item_name','Barang'],['quantity','Jumlah'],['unit_price_rp','Harga satuan'],['amount_due_rp','Tagihan'],['paid_rp','Diterima'],['payment_method','Metode'],['status','Status'],['notes','Keterangan']];
 const reportColumns=()=>orders?[...baseOrderColumns.slice(0,2),...customFields.map(f=>[f.key,f.label]),...baseOrderColumns.slice(2)]:[['contributor','Kontributor'],['contributed_on','Tanggal'],['amount_rp','Jumlah'],['payment_method','Metode'],['status','Status'],['notes','Keterangan']];
 const reportRows=()=>cachedRows.map(r=>({...r,...r.extra}));
 async function reload(){
  list.replaceChildren();stats.replaceChildren();
  try{
   const data=await api(mode+'?projectId='+(0,__f4.globals.encodeURIComponent)(record.id));
   if(current?.id!==record.id||!panel.isConnected)return;
   const rows=__f4.globals.Array.isArray(data.data)?data.data:[];
   cachedRows=rows;customFields=Array.isArray(data.fields)?data.fields:[];
   const active=rows.filter(r=>r.status==='aktif');
   if(orders){
    const totalDue=active.reduce((n,r)=>n+(0,__f4.globals.Number)(r.amount_due_rp||0),0);
    const totalPaid=active.reduce((n,r)=>n+(0,__f4.globals.Number)(r.paid_rp||0),0);
    const owing=active.reduce((n,r)=>n+__f4.globals.Math.max(0,(0,__f4.globals.Number)(r.amount_due_rp||0)-(0,__f4.globals.Number)(r.paid_rp||0)),0);
    const excess=active.reduce((n,r)=>n+__f4.globals.Math.max(0,(0,__f4.globals.Number)(r.paid_rp||0)-(0,__f4.globals.Number)(r.amount_due_rp||0)),0);
    const lunas=active.filter(r=>(0,__f4.globals.Number)(r.amount_due_rp||0)>0&&(0,__f4.globals.Number)(r.paid_rp||0)>=(0,__f4.globals.Number)(r.amount_due_rp||0)).length;
    stats.append(text('Pesanan aktif',active.length),text('Lunas',lunas),text('Dana diterima',rupiah(totalPaid)),text('Sisa pembayaran',rupiah(owing)),text('Titipan / kelebihan',rupiah(excess)));
    description.textContent='Setiap pesanan tersimpan hanya untuk proyek ini. Pembayaran di sini tidak otomatis masuk kas lorong.';
   }else{
    const amount=active.reduce((n,r)=>n+(0,__f4.globals.Number)(r.amount_rp||0),0);
    stats.append(text('Kontributor',active.length),text('Dana tercatat',rupiah(amount)),text('Target dana',rupiah(record.fund_target_rp||0)));
    description.textContent='Kontribusi disimpan di buku dana proyek. Ini bukan jurnal kas lorong dan tidak membuat transaksi kas otomatis.';
   }
   controls.replaceChildren(button(orders?'Tambah pesanan':'Catat kontribusi',()=>edit(null),'f4-pm-btn f4-pm-primary'),button('Unduh CSV',()=>downloadCsv(record.title,reportRows(),reportColumns())),button('Laporan',showReport),button('Perbarui',reload));
   if(orders)controls.insertBefore(button('Atur kolom',configureFields),controls.children[1]);
   if(!rows.length)list.append(el('p','f4-pm-empty','Belum ada catatan. Gunakan tombol tambah untuk mulai.'));
   if(rows.length&&orders){const scroll=el('div','f4-pm-table-wrap'),table=el('table','f4-pm-table'),head=el('thead'),tr=el('tr');const columns=reportColumns();for(const [,label] of columns)tr.append(el('th','',label));tr.append(el('th','','Aksi'));head.append(tr);table.append(head);const body=el('tbody');for(const r of reportRows()){const row=el('tr');for(const [key] of columns)row.append(el('td','',r[key]??'—'));const cell=el('td');if(r.status==='aktif')cell.append(button('Edit',()=>edit(cachedRows.find(x=>x.id===r.id))),button('Batalkan',()=>cancelRow(r),'f4-pm-btn f4-pm-danger'));row.append(cell);body.append(row)}table.append(body);scroll.append(table);list.append(scroll);return;}
   for(const r of rows){
    const card=el('article','f4-pm-record'+(r.status!=='aktif'?' is-canceled':''));
    const title=el('div','f4-pm-record-head');
    title.append(el('strong','',orders?r.resident:r.contributor),
      el('span','',r.status!=='aktif'?'Dibatalkan':orders?
        (0,__f4.globals.Number)(r.amount_due_rp)<=0?'Harga belum diisi':(0,__f4.globals.Number)(r.paid_rp)>=(0,__f4.globals.Number)(r.amount_due_rp)?'Lunas':(0,__f4.globals.Number)(r.paid_rp)>0?'DP / Cicil':'Belum bayar':'Aktif'));
    const details=el('p','',orders?
      r.item_name+' • '+r.quantity+' × '+rupiah(r.unit_price_rp)+' • Tagihan '+rupiah(r.amount_due_rp)+
      ' • Diterima '+rupiah(r.paid_rp)+(r.payment_method?' ('+r.payment_method+')':''):
      (r.contributed_on||'')+' • '+rupiah(r.amount_rp)+(r.payment_method?' • '+r.payment_method:''));
    card.append(title,details);
    if(r.notes)card.append(el('small','',r.notes));
    if(r.status==='aktif'){
      const actions=el('div','f4-pm-actions');
      actions.append(button('Edit',()=>edit(r)));
      actions.append(button('Batalkan',async()=>{
       if(!await confirmCancel(orders?r.resident:r.contributor))return;
       try{
        await api(mode+'?projectId='+(0,__f4.globals.encodeURIComponent)(record.id),{
         method:'POST',headers:{'Content-Type':'application/json'},
         body:__f4.globals.JSON.stringify({action:'cancel',id:r.id})
        });
        editor.replaceChildren();await reload();
       }catch(error){description.textContent='Pembatalan belum berhasil: '+error.message}
      },'f4-pm-btn f4-pm-danger'));
      card.append(actions);
    }
    list.append(card);
   }
  }catch(error){description.textContent='Belum bisa memuat modul proyek: '+error.message}
 }
 async function cancelRow(row){if(!await confirmCancel(row.resident||row.contributor))return;try{await api(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'cancel',id:row.id})});editor.replaceChildren();await reload()}catch(e){description.textContent=e.message}}
 function showReport(){
  editor.replaceChildren();const h=el('h3','','Laporan '+record.title),wrap=el('div','f4-pm-table-wrap'),table=el('table','f4-pm-table'),head=el('tr'),columns=reportColumns();
  for(const [,label] of columns)head.append(el('th','',label));const thead=el('thead');thead.append(head);table.append(thead);const tbody=el('tbody');
  for(const r of reportRows()){const tr=el('tr');for(const [key] of columns)tr.append(el('td','',r[key]??'—'));tbody.append(tr)}table.append(tbody);wrap.append(table);
  const actions=el('div','f4-pm-actions');actions.append(button('Unduh CSV',()=>downloadCsv(record.title,reportRows(),columns)),button('Tutup',()=>editor.replaceChildren()));editor.append(h,stats.cloneNode(true),wrap,actions);editor.scrollIntoView({block:'nearest'});
 }
 function configureFields(){
  editor.replaceChildren();const h=el('h3','','Struktur tabel pesanan'),form=el('form','f4-pm-form'),rows=el('div','f4-pm-schema-list'),message=el('p','f4-pm-message');
  let draft=customFields.map(f=>({...f,options:[...f.options]}));const used=cachedRows.length>0;
  const paint=()=>{rows.replaceChildren();for(const [i,f] of draft.entries()){
   const line=el('div','f4-pm-schema-row');const name=field(line,'label','Nama kolom','text',f.label,true);name.maxLength=60;name.oninput=()=>f.label=name.value;
   const typeWrap=el('label','f4-pm-field');typeWrap.append(el('span','','Jenis isian'));const type=el('select');for(const [v,l] of [['text','Teks'],['number','Angka'],['date','Tanggal'],['select','Dropdown']])type.add(new Option(l,v));type.value=f.type;const existing=used&&customFields.some(x=>x.key===f.key);type.disabled=existing;type.onchange=()=>{f.type=type.value;paint()};typeWrap.append(type);line.append(typeWrap);
   if(f.type==='select'){const choices=field(line,'options','Pilihan (pisahkan dengan koma)','text',f.options.join(', '),true);choices.oninput=()=>f.options=choices.value.split(',').map(v=>v.trim()).filter(Boolean)}
   const reqWrap=el('label','f4-pm-required'),req=el('input');req.type='checkbox';req.checked=f.required;req.onchange=()=>f.required=req.checked;reqWrap.append(req,el('span','','Wajib'));line.append(reqWrap);
   const remove=button('Hapus',()=>{draft.splice(i,1);paint()});remove.disabled=existing;line.append(remove);rows.append(line)
  }};
  const add=button('Tambah kolom',()=>{if(draft.length>=20)return;draft.push({key:'x_'+crypto.randomUUID().replaceAll('-','').slice(0,16),label:'',type:'text',options:[],required:false});paint()});
  const save=el('button','f4-pm-btn f4-pm-primary','Simpan struktur');save.type='submit';
  const actions=el('div','f4-pm-actions');actions.append(add,button('Batal',()=>editor.replaceChildren()),save);
  form.append(el('p','f4-pm-message','Kolom pemesan, barang, jumlah, harga, tagihan, pembayaran dan status tetap tersedia. Tambahkan ukuran, warna, pilihan paket, atau informasi lainnya.'),rows,message,actions);paint();
  form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;save.disabled=true;try{await api(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'schema',fields:draft})});editor.replaceChildren();await reload()}catch(e){message.textContent=e.message;save.disabled=false}};
  editor.append(h,form);editor.scrollIntoView({block:'nearest'});
 }
 function edit(row){
  editor.replaceChildren();
  const heading=el('h3','',row?'Edit catatan':'Tambah catatan baru');
  const form=el('form','f4-pm-form');form.noValidate=false;
  const fields=el('div','f4-pm-form-grid');form.append(fields);
  if(orders){
   field(fields,'resident','Nama pemesan & rumah','text',row?.resident||'',true);
   field(fields,'item_name','Barang / pilihan','text',row?.item_name||'',true);
   field(fields,'quantity','Jumlah','number',row?.quantity??1,true);
   field(fields,'unit_price_rp','Harga per barang (Rp)','number',row?.unit_price_rp??0,true);
   field(fields,'paid_rp','Uang diterima (Rp)','number',row?.paid_rp??0,true);
  }else{
   field(fields,'contributor','Nama penyumbang & rumah','text',row?.contributor||'',true);
   field(fields,'amount_rp','Nominal kontribusi (Rp)','number',row?.amount_rp??0,true);
   field(fields,'contributed_on','Tanggal','date',row?.contributed_on||new __f4.globals.Date().toLocaleDateString('sv-SE'),true);
  }
  if(orders)for(const f of customFields){
   if(f.type==='select'){const wrap=el('label','f4-pm-field'),select=el('select');wrap.append(el('span','',f.label));select.name=f.key;select.required=f.required;select.add(new Option(f.label,''));for(const v of f.options)select.add(new Option(v,v));select.value=row?.extra?.[f.key]||'';wrap.append(select);fields.append(wrap)}
   else field(fields,f.key,f.label,f.type,row?.extra?.[f.key]||'',f.required);
  }
  field(fields,'payment_method','Cara bayar','select',row?.payment_method||'');
  field(fields,'notes','Keterangan (opsional)','text',row?.notes||'');
  const message=el('p','f4-pm-message');
  const buttons=el('div','f4-pm-actions');
  const save=el('button','f4-pm-btn f4-pm-primary','Simpan');save.type='submit';
  buttons.append(button('Batal',()=>editor.replaceChildren()),save);
  form.append(message,buttons);
  form.onsubmit=async event=>{
   event.preventDefault();
   if(!form.reportValidity())return;
   const values=__f4.globals.Object.fromEntries(new __f4.globals.FormData(form).entries());
   if(orders){values.extra=Object.fromEntries(customFields.map(f=>[f.key,values[f.key]||'']));for(const f of customFields)delete values[f.key]}
   for(const key of (orders?['quantity','unit_price_rp','paid_rp']:['amount_rp']))values[key]=(0,__f4.globals.Number)(values[key]);
   save.disabled=true;message.textContent='Menyimpan dan memverifikasi data…';
   try{
    await api(mode+'?projectId='+(0,__f4.globals.encodeURIComponent)(record.id),{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:__f4.globals.JSON.stringify({action:'save',id:row?.id||'',values})
    });
    editor.replaceChildren();await reload();
   }catch(error){message.textContent='Gagal menyimpan: '+error.message;save.disabled=false}
  };
  editor.append(heading,form);editor.scrollIntoView({block:'nearest',behavior:'smooth'});
 }
 await reload();
 if(orders&&options.configure&&panel.isConnected)configureFields();
}
__f4.window.F4ProjectModule={open};
const style=__f4.globals.document.createElement('style');style.id='f4-project-module-style-20261028';
style.textContent=`
.f4-pm-panel{display:grid;gap:14px;max-width:1180px;margin:0 auto;padding:10px 0 28px;color:#233c32}
.f4-pm-head{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
.f4-pm-head h2{font-size:23px;font-weight:800;margin:2px 0}.f4-pm-head p{font-size:13px;color:#66796e;margin:0}
.f4-pm-eyebrow{font-size:11px;font-weight:700;color:#7055c3}
.f4-pm-btn{border:1px solid #dfe7e2;border-radius:10px;background:#fff;
 color:#345646;padding:10px 14px;font-size:13px;font-weight:750;cursor:pointer}
.f4-pm-btn:hover{background:#f2f8f3}
.f4-pm-primary{background:#087f5b;border-color:#087f5b;color:#fff}
.f4-pm-primary:hover{background:#086a4f}
.f4-pm-danger{color:#9e3b32;background:#fff6f4;border-color:#f3d5d0}
.f4-pm-btn:disabled{opacity:.5;cursor:wait}
.f4-pm-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:9px}
.f4-pm-kpi{border:1px solid #e1ebe4;border-radius:13px;background:#fff;padding:12px 14px;min-width:0}
.f4-pm-kpi span{display:block;font-size:12px;color:#64796e}
.f4-pm-kpi strong{display:block;font-size:20px;font-weight:800;color:#285a43;margin-top:4px;overflow-wrap:anywhere}
.f4-pm-message{font-size:12px;color:#64796e}
.f4-pm-controls,.f4-pm-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.f4-pm-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}
.f4-pm-record{padding:14px;border:1px solid #e0eae3;background:#fff;border-radius:14px;min-width:0}
.f4-pm-record.is-canceled{opacity:.68;background:#f7f9f7}
.f4-pm-record-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.f4-pm-record-head strong{font-size:14px;color:#213d2d;overflow-wrap:anywhere}
.f4-pm-record-head span{font-size:11px;color:#43745a;background:#eff8ef;border-radius:8px;padding:3px 7px;white-space:nowrap}
.f4-pm-record p{font-size:12px;line-height:1.55;color:#5c7464;margin:8px 0}
.f4-pm-record>small{display:block;margin:7px 0;color:#75897d}
.f4-pm-table-wrap{grid-column:1/-1;max-width:100%;overflow-x:auto;min-width:0}
.f4-pm-table{width:100%;border-collapse:collapse;font-size:12px;color:#334155;white-space:nowrap}
.f4-pm-table th,.f4-pm-table td{padding:9px 10px;border-bottom:1px solid #e2e8f0;text-align:left}
.f4-pm-table th{background:#f3f2fa;color:#5145cd;font-weight:650}
.f4-pm-table td .f4-pm-btn{padding:5px 8px;margin:0 3px;font-size:11px}
.f4-pm-schema-list{display:grid;gap:10px;margin:12px 0}
.f4-pm-schema-row{display:grid;grid-template-columns:2fr 1.3fr 2fr auto auto;gap:8px;align-items:end;min-width:0}
.f4-pm-schema-row>.f4-pm-field{min-width:0}
.f4-pm-required{display:flex;gap:6px;align-items:center;min-height:42px;font-size:12px}
@media(max-width:700px){.f4-pm-schema-row{grid-template-columns:repeat(2,minmax(0,1fr));padding-bottom:8px;border-bottom:1px solid #e2e8f0}}
.f4-pm-editor{scroll-margin-top:96px}
.f4-pm-editor:not(:empty){border:1px solid #dce9de;border-radius:15px;background:#fff;padding:17px}
.f4-pm-editor h3{font-size:17px;margin:0 0 12px}
.f4-pm-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.f4-pm-field{min-width:0;display:flex;flex-direction:column;gap:6px}
.f4-pm-field>span{font-size:12px;color:#405f4c;font-weight:750}
.f4-pm-field input,.f4-pm-field select{width:100%;min-width:0;max-width:100%;border:1px solid #d5e3d9;
 border-radius:10px;padding:10px 12px;min-height:42px;background:white;color:#244532;font-size:14px}
.f4-pm-form .f4-pm-actions{margin-top:16px}
.f4-pm-empty{border:1px dashed #cfdfd3;border-radius:12px;padding:18px;color:#6a8373}
.f4-pm-shade{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;background:#192c2299;padding:20px}
.f4-pm-dialog{background:#fff;border-radius:16px;max-width:420px;width:100%;padding:24px;color:#304538}
.f4-pm-dialog h3{font-size:18px;margin:0 0 8px}.f4-pm-dialog p{font-size:13px;line-height:1.55;margin:0 0 18px}
@media(max-width:620px){.f4-pm-form-grid{grid-template-columns:1fr}.f4-pm-panel{padding:3px 0 20px}
.f4-pm-head h2{font-size:19px}.f4-pm-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.f4-pm-kpi strong{font-size:18px}}
`;
__f4.globals.document.head.append(style);
})();

});

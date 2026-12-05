/* Shared native dashboard renderer. Preview never requests account data. */
(function(){
 'use strict';
 const build=function(root,{preview=false}={}){
 const document=root.ownerDocument||root;
 const $=id=>root.querySelector('#'+id);
 const node=(tag,value,cls)=>{
 const e=document.createElement(tag);
 if(value!==undefined)e.textContent=String(value);
 if(cls)e.className=cls;
 return e;
};
const rupiah=value=>'Rp '+Math.round(Number(value)||0).toLocaleString('id-ID');
const tanggal=value=>{
 const s=String(value||'').slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '—';
 return new Date(s+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
};
const https=value=>{
 try{const u=new URL(String(value||''));return u.protocol==='https:'?u.href:null}catch{return null}
};
const empty=(message)=>node('p',message,'empty');
function show(section){
 for(const id of ['startup','signin','denied','dashboard']){const el=$(id);if(el)el.hidden=id!==section;}
 if($('logout'))$('logout').hidden=section!=='dashboard';
}
function tab(page){
 for(const button of root.querySelectorAll('[data-page]'))
  button.setAttribute('aria-current',button.dataset.page===page?'page':'false');
 for(const key of ['program','transaction','update','partnership','report'])
  $('page-'+key).hidden=page!==key;
}
function fact(parent,label,value){
 const box=node('div');
 box.append(node('span',label),node('strong',value));
 parent.append(box);
}
function renderPrograms(data){
 const target=$('program-grid');target.replaceChildren();
 const last=new Map();
 for(const item of [...data.updates].reverse())last.set(item.programId,item);
 if(!data.programs.length){target.append(empty('Belum ada donasi yang ditautkan ke program Anda.'));return}
 for(const p of data.programs){
  const card=node('article',undefined,'program-card');
  card.append(node('h3',p.title),node('p',p.description||'Pendanaan kegiatan lingkungan Flamboyan 4.','description'));
  const facts=node('div',undefined,'program-facts');
  fact(facts,'Donasi',rupiah(p.receivedRp));
  fact(facts,'Digunakan',rupiah(p.spentRp));
  card.append(facts);
  const remain=node('div',undefined,'remaining');
  remain.append(node('span','Sisa dana program'),node('strong',rupiah(Number(p.receivedRp)-Number(p.spentRp))));
  card.append(remain);
  const progress=last.get(p.programId);
  if(progress&&progress.progressPercent!==null&&Number.isFinite(Number(progress.progressPercent))){
   const area=node('div',undefined,'progress');
   const heading=node('div',undefined,'progress-label');
   heading.append(node('span','Kemajuan kegiatan'),node('span',Number(progress.progressPercent)+'%'));
   const track=node('div',undefined,'progress-track');
   const bar=node('div',undefined,'progress-bar');bar.style.width=Math.min(100,Math.max(0,Number(progress.progressPercent)))+'%';
   track.append(bar);area.append(heading,track);card.append(area);
  }
  target.append(card);
 }
}
function proofLink(value){
 const valid=preview?null:https(value);
 if(!valid)return node('span','—');
 const a=node('a','Lihat bukti','proof');
 a.href=valid;a.target='_blank';a.rel='noopener noreferrer';
 return a;
}
function renderTable(parent,transactions,report=false){
 parent.replaceChildren();
 if(!transactions.length){parent.append(empty('Belum ada transaksi yang disahkan untuk akun ini.'));return}
 const wrap=node('div',undefined,report?'':'transaction-table');
 const table=node('table');
 const thead=node('thead'),head=node('tr');
 for(const h of ['Tanggal','Program / Keperluan','Nominal','Jenis','Bukti'])head.append(node('th',h));
 thead.append(head);table.append(thead);
 const tbody=node('tbody');
 for(const tx of transactions){
  const row=node('tr');
  const date=node('td',tanggal(tx.occurredOn));
  const title=node('td');
  title.append(node('strong',tx.programTitle||'Program'));
  title.append(node('span',tx.note||tx.treasuryNote||'Transaksi disahkan','tx-detail'));
  const amount=node('td',rupiah(tx.amountRp),'num '+(tx.kind==='incoming'?'incoming':'outgoing'));
  const kind=node('td',tx.kind==='incoming'?'Donasi masuk':'Penggunaan dana');
  const proof=node('td');proof.append(proofLink(tx.proofUrl));
  row.append(date,title,amount,kind,proof);tbody.append(row);
 }
 table.append(tbody);wrap.append(table);parent.append(wrap);
}
function renderUpdates(data){
 const target=$('updates');target.replaceChildren();
 const map=new Map(data.programs.map(p=>[p.programId,p.title]));
 if(!data.updates.length){target.append(empty('Belum ada kabar perkembangan program yang diterbitkan.'));return}
 for(const update of data.updates){
  const article=node('article');
  const header=node('div',undefined,'update-meta');
  header.append(node('strong',map.get(update.programId)||'Program'),node('span',tanggal(update.occurredOn)));
  if(update.progressPercent!==null)header.append(node('span','Progres '+Number(update.progressPercent)+'%'));
  article.append(header,node('h3',update.title));
  if(update.summary)article.append(node('p',update.summary));
  const photo=preview?null:https(update.photoUrl);
  if(photo){
   const a=node('a');a.href=photo;a.target='_blank';a.rel='noopener noreferrer';
   const img=node('img',undefined,'update-photo');img.src=photo;img.loading='lazy';img.alt='Dokumentasi: '+update.title;
   a.append(img);article.append(a);
  }
  target.append(article);
 }
}
function renderPartnerships(data){
 const root=$('partner-grid');root.replaceChildren();
 const partnerships=data.partnerships||[],benefits=data.benefits||[];
 if(!partnerships.length){root.append(empty('Belum ada kemitraan yang dicatat untuk akun Anda.'));return}
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'});
 for(const p of partnerships){
   const card=node('article',undefined,'partnership-card');
   card.append(node('h3',p.title),node('p',p.programTitle+' · '+tanggal(p.startsOn)+' – '+tanggal(p.endsOn),'partner-period'));
   const items=benefits.filter(b=>b.partnershipId===p.id);
   if(!items.length)card.append(node('p','Belum ada target manfaat yang dicatat.','description'));
   else{
     const completed=items.filter(b=>b.actualCount>=b.targetCount).length;
     card.append(node('p',completed+' dari '+items.length+' target tercapai','partner-summary'));
     for(const b of items){
       const entry=node('div',undefined,'partner-benefit'),head=node('div',undefined,'partner-benefit-head');
       const done=b.actualCount>=b.targetCount;
       head.append(node('strong',b.title),node('span',done?'Tercapai':b.dueOn<today?'Lewat tenggat':b.actualCount>0?'Dalam proses':'Belum tercapai',done?'incoming':'partner-status'));
       const detail=node('div',undefined,'progress-label');detail.append(node('span',b.actualCount+' / '+b.targetCount+' '+b.unit),node('span','Tenggat '+tanggal(b.dueOn)));
       const track=node('div',undefined,'progress-track'),bar=node('div',undefined,'progress-bar');
       bar.style.width=Math.max(0,Math.min(100,100*b.actualCount/b.targetCount))+'%';track.append(bar);
       entry.append(head,detail,track);
       if(b.note)entry.append(node('p',b.note,'partner-note'));
       if(https(b.proofUrl))entry.append(proofLink(b.proofUrl));
       card.append(entry);
     }
   }
   root.append(card);
 }
}
function renderReceipts(data){
 const root=$('donor-receipts');root.replaceChildren();
 $('donor-receipts-partial').hidden=!data.receiptsPartial;
 if(!(data.receipts||[]).length){root.append(empty('Belum ada resi penerimaan yang ditautkan ke akun Anda.'));return}
 for(const r of data.receipts){
   const row=node('article',undefined,'receipt-row'),details=node('div');
   details.append(node('strong',r.programTitle),node('span',tanggal(r.receivedOn)+' · '+(r.kind==='money'?rupiah(r.amountRp):r.items.length+' jenis barang')),node('small',r.id));
   details.append(node('small','Versi '+(r.revision||1)+' · '+(r.receiptStatus||'aktif')));
   const button=node('button',r.receiptStatus==='dibatalkan'?'Lihat resi batal':'Cetak resi','primary');button.type='button';button.disabled=preview;
   if(!preview)button.addEventListener('click',()=>window.F4DonorReceipt(r));row.append(details,button);root.append(row);
 }
}
function renderReport(data){
 $('report-title').textContent='Laporan Donatur — '+data.donor.name;
 const times=data.transactions.map(t=>t.occurredOn).filter(Boolean).sort();
 $('report-period').textContent=times.length?'Periode '+tanggal(times[0])+' s.d. '+tanggal(times[times.length-1]):'Belum ada transaksi tercatat';
 const boxes=$('report-summary');boxes.replaceChildren();
 const row=node('div',undefined,'report-totals');
 fact(row,'Donasi Diterima',rupiah(data.summary.receivedRp));
 fact(row,'Penggunaan Dana',rupiah(data.summary.spentRp));
 fact(row,'Sisa Dana',rupiah(data.summary.remainingRp));
 boxes.append(row);
 renderTable($('report-table'),data.transactions,true);
 if(data.historyPartial)boxes.append(node('p','Perhatian: rincian di halaman dibatasi 500 baris. Mintalah laporan lengkap kepada pengurus.','muted'));
}
function render(data){
 $('company-name').textContent=data.donor.name;
 $('donor-type').textContent=data.donor.donorType==='perusahaan'?'MITRA PERUSAHAAN':data.donor.donorType==='perorangan'?'DONATUR PERORANGAN':'DASHBOARD DONATUR';
 root.querySelector('[data-page="partnership"]').hidden=data.donor.donorType==='perorangan'&&!(data.partnerships||[]).length;
 $('amount-received').textContent=rupiah(data.summary.receivedRp);
 $('amount-spent').textContent=rupiah(data.summary.spentRp);
 $('amount-remaining').textContent=rupiah(data.summary.remainingRp);
 $('program-count').textContent=String(data.summary.programCount||0);
 renderPrograms(data);
 renderTable($('transactions'),data.transactions);
 renderUpdates(data);
 renderPartnerships(data);
 renderReceipts(data);
 renderReport(data);
 $('partial-warning').hidden=!data.historyPartial;
 for(const id of ['print-header','print-report']){
  const button=$(id);button.disabled=preview||!!data.historyPartial;
  button.title=data.historyPartial?'Riwayat lebih dari 500 transaksi. Minta arsip lengkap kepada pengurus.':'Cetak Laporan Pertanggungjawaban';
 }
 tab('program');show('dashboard');
}

 return {render,show,tab};
 };
 if(window.F4PortalRuntime)window.F4PortalRuntime.define("/donatur/donor-view.js",scope=>{scope.window.F4DonorView=build});
 else window.F4DonorView=build;
})();

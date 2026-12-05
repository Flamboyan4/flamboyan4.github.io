/* Superadmin: seluruh operasi donatur divalidasi kembali di Worker. */
(()=>{
'use strict';
const API='https://api.flamboyan4.web.id';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e};
const money=n=>'Rp '+Math.round(Number(n)||0).toLocaleString('id-ID');
const short=s=>String(s||'').length>55?String(s).slice(0,52)+'…':String(s||'');
let data=null,noticeTimer=null;
async function request(path,options={}){
 const r=await fetch(API+path,{credentials:'include',cache:'no-store',...options});
 const j=await r.json().catch(()=>({error:'Respons tidak valid'}));
 if(!r.ok||j.ok===false)throw Error(j.error||'Permintaan gagal');
 return j;
}
const message=(text,error=false)=>{
 const b=$('feedback');b.hidden=false;b.textContent=text;
 b.style.borderColor=error?'#f0bfcb':'#cdc9f1';
 b.style.color=error?'#a22043':'#493ba5';
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{b.hidden=true},6500);
};
function fill(select,items,placeholder){
 const chosen=select.value;select.replaceChildren(new Option(placeholder,''));
 for(const entry of items)select.add(new Option(entry.name,entry.id));
 if([...select.options].some(o=>o.value===chosen))select.value=chosen;
}
function record(parent,title,sub,badge){
 const row=node('div',undefined,'admin-record'),details=node('div');
 details.append(node('strong',title),node('small',sub));
 row.append(details);
 if(badge)row.append(node('span',badge,'pill'));
 parent.append(row);
}
function showList(id,arr,fn){
 const container=$(id);container.replaceChildren();
 if(!arr.length){container.append(node('p','Belum ada data.','muted'));return}
 arr.forEach(item=>fn(container,item));
}
function render(){
 $('count-users').textContent=data.accounts.length;
 $('count-programs').textContent=data.programs.length;
 const donors=data.accounts.filter(x=>x.role==='donatur'&&x.status==='aktif')
  .map(x=>({id:x.accountId,name:x.name}));
 const programs=data.programs.filter(x=>x.status==='aktif').map(x=>({id:x.id,name:x.title}));
 const projects=data.projects.filter(x=>x.active&&!data.programs.some(p=>p.projectId===x.id))
  .map(x=>({id:x.id,name:x.title}));
 const funds=(data.catalog?.funds||[]).filter(f=>f.active!==false)
  .map(f=>({id:f.id,name:f.name}));
 for(const select of document.querySelectorAll('.choose-donor'))fill(select,donors,'Pilih akun donatur');
 for(const select of document.querySelectorAll('.choose-program'))fill(select,programs,'Pilih program');
 fill($('choose-project'),projects,'Pilih projek yang belum dihubungkan');
 fill($('choose-fund'),funds,'Pilih pos dana yang sudah ada');
 const donorName=id=>data.accounts.find(x=>x.accountId===id)?.name||'Donatur';
 const programName=id=>data.programs.find(x=>x.id===id)?.title||'Program';
 showList('accounts',data.accounts,(parent,a)=>record(parent,a.name,
  '@'+a.username+([a.contactName,a.contactEmail].filter(Boolean).length?' · '+[a.contactName,a.contactEmail].filter(Boolean).join(' · '):''),a.status));
 showList('programs',data.programs,(parent,p)=>record(parent,p.title,
  'Pos: '+(funds.find(f=>f.id===p.fundId)?.name||p.fundId),p.status));
 showList('allocations',data.links,(parent,l)=>record(parent,
  (l.kind==='incoming'?'Donasi · ':'Pengeluaran · ')+money(l.amountRp),
  donorName(l.donorAccountId)+' / '+programName(l.programId)+' / '+String(l.occurredOn||'').slice(0,10)));
 renderPartnerships(donorName,programName);
 renderIntake();
 renderReceipts();
 refreshEvents();
}
function renderIntake(){
 const types=new Map((data.accountTypes||[]).map(x=>[x.accountId,x.donorType]));
 const published=new Map((data.publicPrograms||[]).map(x=>[x.programId,Number(x.published)===1]));
 const form=$('form-donor-type');
 fill($('type-account'),data.accounts.map(a=>({id:a.accountId,name:a.name+' · '+(types.get(a.accountId)||'Belum ditentukan')})),'Pilih donatur');
 form.elements.donorType.value=types.get(form.elements.accountId.value)||'';
 const publication=$('form-public-program');
 publication.elements.published.value=published.get(publication.elements.programId.value)?'true':'false';
 $('intake-partial').hidden=!data.intakePartial;
 showList('intakes',data.intakes||[],(parent,i)=>{
   const row=node('div',undefined,'admin-record'),detail=node('div');
   const amount=i.kind==='money'?money(i.amountRp):i.goods;
   detail.append(node('strong',i.name+' · '+i.programTitle),node('small',i.donorType+' · '+amount+' · '+i.contactEmail),node('small',i.status+' · '+String(i.createdAt||'').slice(0,10)));
   if(i.note)detail.append(node('small',i.note));
   if(i.reviewNote)detail.append(node('small','Catatan: '+i.reviewNote));
   row.append(detail);
   if(i.status==='menunggu'){
     const btn=node('button','Tinjau','primary');btn.type='button';
     btn.addEventListener('click',()=>{
       const review=$('form-intake');review.reset();review.elements.id.value=i.id;
       $('review-title').textContent=i.name+' — '+i.programTitle;review.hidden=false;review.scrollIntoView({block:'center'});review.elements.status.focus({preventScroll:true});
     });row.append(btn);
   }
   if(i.status==='ditinjau'){
     const receipt=(data.receipts||[]).find(r=>r.intakeId===i.id);
     const btn=node('button',receipt?(receipt.receiptStatus==='dibatalkan'?'Lihat resi batal':'Cetak resi'):'Terima & resi','primary');btn.type='button';
     btn.addEventListener('click',()=>receipt?window.F4DonorReceipt(receipt):openReceipt(i));
     row.append(btn);
   }
   parent.append(row);
 });
}
$('type-account').addEventListener('change',()=>{
 $('form-donor-type').elements.donorType.value=(data?.accountTypes||[]).find(x=>x.accountId===$('type-account').value)?.donorType||'';
});
$('form-public-program').elements.programId.addEventListener('change',()=>{
 const form=$('form-public-program');form.elements.published.value=(data?.publicPrograms||[]).some(x=>x.programId===form.elements.programId.value&&Number(x.published)===1)?'true':'false';
});
$('cancel-intake').addEventListener('click',()=>{$('form-intake').hidden=true;$('form-intake').reset()});
let activeIntake=null;
const receiptForm=$('form-receipt');
function receiptItem(){
 const group=node('fieldset',undefined,'receipt-item');
 group.append(node('legend','Barang diterima'));
 const make=(name,label,type,limit)=>{
   const wrap=node('label',label),input=node('input');input.name=name;input.type=type;
   if(type==='number'){input.min='1';input.max='1000000';input.step='1';input.inputMode='numeric'}
   else input.maxLength=limit;
   input.required=name!=='condition';wrap.append(input);group.append(wrap);
 };
 make('itemName','Nama barang','text',160);make('itemQuantity','Jumlah','number');make('itemUnit','Satuan','text',40);make('itemCondition','Kondisi (opsional)','text',300);
 const del=node('button','Hapus jenis','secondary');del.type='button';del.addEventListener('click',()=>{if($('receipt-items').children.length>1)group.remove()});group.append(del);
 $('receipt-items').append(group);
}
$('add-receipt-item').addEventListener('click',()=>{if($('receipt-items').children.length<20)receiptItem()});
function refreshReceiptOptions(){
 if(!activeIntake)return;
 const goods=activeIntake.kind==='goods',account=receiptForm.elements.accountId.value,program=data.programs.find(p=>p.id===activeIntake.programId);
 $('receipt-money').hidden=goods;$('receipt-goods').hidden=!goods;
 $('receipt-link-field').hidden=goods||!account;$('receipt-event-field').hidden=goods||!!account;
 receiptForm.elements.financeLinkId.required=!goods&&!!account;receiptForm.elements.financeLinkId.disabled=goods||!account;
 receiptForm.elements.treasuryEventId.required=!goods&&!account;receiptForm.elements.treasuryEventId.disabled=goods||!!account;
 receiptForm.elements.receivedOn.required=goods;receiptForm.elements.receivedOn.disabled=!goods;
 $('receipt-money-hint').textContent=account?'Gunakan alokasi yang sudah dibuat untuk akun dan program ini.':'Gunakan satu jurnal masuk khusus donasi ini, bukan jurnal gabungan atau jurnal yang sudah dialokasikan.';
 const usedLinks=new Set((data.receipts||[]).map(r=>r.financeLinkId).filter(Boolean)),usedEvents=new Set((data.receipts||[]).filter(r=>r.kind==='money'&&!r.accountId).map(r=>r.treasuryEventId));
 fill($('receipt-link'),data.links.filter(l=>l.kind==='incoming'&&l.programId===activeIntake.programId&&l.donorAccountId===account&&!usedLinks.has(l.id)).map(l=>({id:l.id,name:l.occurredOn+' · '+money(l.amountRp)+' · '+short(l.note)})),'Pilih alokasi sah');
 fill($('receipt-event'),data.events.filter(e=>e.kind==='incoming'&&e.fundId===program?.fundId&&!usedEvents.has(e.id)&&!data.links.some(l=>l.treasuryEventId===e.id)).map(e=>({id:e.id,name:e.occurredOn+' · '+money(e.amountRp)+' · '+short(e.note)})),'Pilih jurnal khusus');
}
function openReceipt(i){
 activeIntake=i;receiptForm.reset();receiptForm.elements.intakeId.value=i.id;
 $('receipt-title').textContent=i.name+' — '+i.programTitle+' · '+(i.kind==='money'?money(i.amountRp):i.goods);
 fill($('receipt-account'),data.accounts.filter(a=>a.status==='aktif').map(a=>({id:a.accountId,name:a.name+' · @'+a.username})),'Donatur tanpa akun');
 $('receipt-account').value='';
 $('receipt-items').replaceChildren();if(i.kind==='goods')receiptItem();
 receiptForm.elements.receivedOn.value=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 receiptForm.hidden=false;refreshReceiptOptions();receiptForm.scrollIntoView({block:'center'});$('receipt-account').focus({preventScroll:true});
}
$('receipt-account').addEventListener('change',refreshReceiptOptions);
$('cancel-receipt').addEventListener('click',()=>{activeIntake=null;receiptForm.hidden=true;receiptForm.reset()});
const revisionForm=$('form-revision');
function syncRevision(){
 const correct=revisionForm.elements.kind.value==='correct';
 $('revision-fields').hidden=!correct;
 for(const key of ['donorName','note'])revisionForm.elements[key].disabled=!correct;
}
revisionForm.elements.kind.addEventListener('change',syncRevision);
$('cancel-revision').addEventListener('click',()=>{revisionForm.hidden=true;revisionForm.reset()});
function openRevision(r){
 revisionForm.reset();revisionForm.elements.id.value=r.id;revisionForm.elements.expectedRevision.value=r.revision||1;
 revisionForm.elements.donorName.value=r.donorName;revisionForm.elements.note.value=r.note||'';
 $('revision-title').textContent=r.id+' · versi '+(r.revision||1);
 revisionForm.hidden=false;syncRevision();revisionForm.scrollIntoView({block:'center'});
}
function renderReceipts(){
 $('receipts-partial').hidden=!data.receiptsPartial;
 showList('receipts',data.receipts||[],(parent,r)=>{
   const row=node('div',undefined,'admin-record'),details=node('div'),actions=node('div'),btn=node('button',r.receiptStatus==='dibatalkan'?'Lihat':'Cetak','primary');btn.type='button';
   details.append(node('strong',r.donorName+' · '+r.programTitle),node('small',r.receivedOn+' · '+(r.kind==='money'?money(r.amountRp):r.items.length+' jenis barang')),node('small',r.id));
   details.append(node('small','Versi '+(r.revision||1)+' · '+(r.receiptStatus||'aktif')));
   if(r.revisions?.length){const history=node('details'),summary=node('summary','Riwayat koreksi');history.append(summary,node('p','Asli: '+(r.originalDonorName||r.donorName)+' · '+(r.originalNote||'—')));
    for(const v of r.revisions)history.append(node('small','v'+v.revision+' · '+(v.kind==='void'?'Dibatalkan':'Dikoreksi')+' · '+v.createdAt+' · '+v.reason));
    details.append(history)}
   btn.addEventListener('click',()=>window.F4DonorReceipt(r));actions.append(btn);
   if(r.receiptStatus!=='dibatalkan'){const correction=node('button','Koreksi','secondary');correction.type='button';correction.addEventListener('click',()=>openRevision(r));actions.append(correction)}
   row.append(details,actions);parent.append(row);
 });
}
function renderPartnerships(donorName,programName){
 const partnerships=data.partnerships||[],benefits=data.benefits||[];
 fill($('choose-partnership'),partnerships.map(p=>({id:p.id,name:p.title+' · '+donorName(p.donorAccountId)})),'Pilih kemitraan');
 showList('partnerships',partnerships,(parent,p)=>record(parent,p.title,donorName(p.donorAccountId)+' · '+programName(p.programId)+' · '+p.startsOn+' — '+p.endsOn));
 showList('benefits',benefits,(parent,b)=>{
   const p=partnerships.find(x=>x.id===b.partnershipId),row=node('div',undefined,'admin-record'),detail=node('div');
   detail.append(node('strong',b.title),node('small',(p?.title||'Kemitraan')+' · '+b.actualCount+'/'+b.targetCount+' '+b.unit+' · '+b.dueOn));
   const edit=node('button','Edit','primary');edit.type='button';
   edit.addEventListener('click',()=>{
     const form=$('form-benefit');
     for(const key of ['id','partnershipId','title','targetCount','actualCount','unit','dueOn','note','proofUrl'])form.elements[key].value=b[key]??'';
     form.elements.partnershipId.disabled=true;$('reset-benefit').hidden=false;
     form.scrollIntoView({block:'center'});form.elements.title.focus({preventScroll:true});
   });
   row.append(detail,edit);parent.append(row);
 });
}
function resetBenefit(){
 const form=$('form-benefit');form.reset();form.elements.id.value='';form.elements.partnershipId.disabled=false;$('reset-benefit').hidden=true;
}
$('reset-benefit').addEventListener('click',resetBenefit);
function refreshEvents(){
 const chosenProgram=$('form-transaction').elements.programId.value;
 const selected=data?.programs.find(p=>p.id===chosenProgram);
 const kind=$('choose-kind').value;
 const filtered=(data?.events||[]).filter(e=>e.kind===kind&&e.fundId===selected?.fundId);
 const el=$('choose-event'),old=el.value;el.replaceChildren(new Option('Pilih jurnal yang sudah disahkan',''));
 for(const e of filtered){
  const date=String(e.occurredOn||'').slice(0,10);
  el.add(new Option(date+' · '+money(e.amountRp)+' · '+short(e.note),e.id));
 }
 if([...el.options].some(o=>o.value===old))el.value=old;
 el.dispatchEvent(new Event('change'));
}
$('form-transaction').elements.programId.addEventListener('change',refreshEvents);
$('choose-kind').addEventListener('change',refreshEvents);
$('choose-event').addEventListener('change',()=>{
 const id=$('choose-event').value;
 const fundId=data?.programs.find(p=>p.id===$('form-transaction').elements.programId.value)?.fundId;
 const row=(data?.events||[]).find(x=>x.id===id&&x.fundId===fundId);
 $('event-amount').value=row?String(Math.round(Number(row.amountRp)||0)):'';
});
function formValues(form){
 const p=Object.fromEntries(new FormData(form).entries());
 if(form.id==='form-benefit')p.partnershipId=form.elements.partnershipId.value;
 if(form.id==='form-public-program')p.published=p.published==='true';
 if(form.id==='form-revision'){p.confirmed=form.elements.confirmed.checked;p.expectedRevision=Number(p.expectedRevision)}
 if(form.id==='form-receipt'){
   p.confirmed=form.elements.confirmed.checked;
   p.items=activeIntake?.kind==='goods'?[...$('receipt-items').children].map(g=>({name:g.querySelector('[name=itemName]').value,quantity:Number(g.querySelector('[name=itemQuantity]').value),unit:g.querySelector('[name=itemUnit]').value,condition:g.querySelector('[name=itemCondition]').value})):[];
   for(const key of ['itemName','itemQuantity','itemUnit','itemCondition'])delete p[key];
 }
 for(const key of ['amountRp','progressPercent','targetCount','actualCount'])if(key in p&&p[key]!=='')p[key]=Number(p[key]);
 return p;
}
async function send(action,form){
 const submit=form.querySelector('[type=submit]');
 submit.disabled=true;
 try{
  const result=await request('/api/admin/donors',{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({action,...formValues(form)})});
  if(!result.ok)throw Error('Penyimpanan gagal.');
  if(form.id==='form-benefit')resetBenefit();else form.reset();
  if(form.id==='form-intake'||form.id==='form-revision')form.hidden=true;
  if(form.id==='form-receipt'){form.hidden=true;activeIntake=null}
  await load();
  message('Data berhasil disimpan.');
 }catch(e){message(e.message||'Penyimpanan gagal.',true)}
 finally{submit.disabled=false}
}
const actions=[
 ['form-account','create-account'],
 ['form-program','create-program'],
 ['form-transaction','link-transaction'],
 ['form-update','publish-update'],
 ['form-partnership','save-partnership'],
 ['form-benefit','save-benefit'],
 ['form-donor-type','set-donor-type'],
 ['form-public-program','set-public-program'],
 ['form-intake','review-intake'],
 ['form-receipt','issue-receipt'],
 ['form-revision','revise-receipt']
];
for(const [id,action] of actions){
 $(id).addEventListener('submit',event=>{event.preventDefault();void send(action,event.currentTarget)});
}
const now=new Date();$('form-update').elements.occurredOn.value=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
async function load(){
 try{
  data=await request('/api/admin/donors');
  render();$('admin-state').hidden=true;$('admin-app').hidden=false;
 }catch(e){
  $('admin-app').hidden=true;$('admin-state').hidden=false;
  $('admin-state').replaceChildren(node('h2','Tidak dapat memuat pengelolaan Donatur'),
   node('p',e.message||'Pastikan akun Superadmin aktif dan migrasi D1 sudah diterapkan.'));
 }
}
void load();
})();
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
  if(form.id==='form-intake')form.hidden=true;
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
 ['form-intake','review-intake']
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
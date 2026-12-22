/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/bank-admin-analytics.js",function(__f4){


/* Analisis Setoran Pengelola — baca-saja dari API D1 yang sudah ada.
   Status draft/batal, setoran milik bank, dan data parsial tidak dimasukkan. */
(()=>{'use strict';
 const API='https://api.flamboyan4.web.id';
 const $=id=>__f4.globals.document.getElementById(id);
 const cls='f4-analisis';
 const state={data:null,loadedAt:0,pending:null,generation:0,member:'',item:'',from:'',to:'',trend:'period',trendUnit:'kg',ranking:'active',tab:'official'};
 const fmtKg=n=>new __f4.globals.Intl.NumberFormat('id-ID',{maximumFractionDigits:3}).format((0,__f4.globals.Number)(n)||0)+' kg';
 const fmtRp=n=>'Rp '+new __f4.globals.Intl.NumberFormat('id-ID',{maximumFractionDigits:0}).format((0,__f4.globals.Number)(n)||0);
 const fmtInt=n=>new __f4.globals.Intl.NumberFormat('id-ID').format((0,__f4.globals.Number)(n)||0);
 const isoDate=value=>(0,__f4.globals.String)(value||'').slice(0,10);
 const normId=value=>(0,__f4.globals.String)(value||'').trim().replace(/^member:/i,'');
 const dateLabel=value=>{const d=isoDate(value);if(!/^\d{4}-\d\d-\d\d$/.test(d))return d;return d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4)};
 const monthLabel=m=>{const names=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];return names[(0,__f4.globals.Number)((0,__f4.globals.String)(m).slice(5,7))-1]+' '+(0,__f4.globals.String)(m).slice(0,4)};
 const admin=()=>['admin','superadmin'].includes((0,__f4.globals.String)(__f4.globals.document.body.dataset.f4BankRole||'').toLowerCase())
    &&!$('dashboardView')?.classList.contains('hidden');
 __f4.globals.document.addEventListener('pointerdown',event=>{
  const picker=$(cls+'-trend-picker');
  if(picker&&!picker.contains(event.target)){
   picker._f4CloseTrend?.();
  }
 });
 __f4.globals.document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const picker=$(cls+'-trend-picker'),menu=$(cls+'-trend-dropdown');
  if(menu&&!menu.hidden){menu.hidden=true;picker?.querySelector('button')?.setAttribute('aria-expanded','false');}
 });
 const node=(tag,className='',value)=>{const el=__f4.globals.document.createElement(tag);if(className)el.className=className;if(value!==__f4.globals.undefined)el.textContent=(0,__f4.globals.String)(value);return el};
 const add=(p,...children)=>{children.forEach(x=>x&&p.append(x));return p};
 const options=(select,list,current)=>{select.replaceChildren();list.forEach(([value,label])=>select.add(new __f4.globals.Option(label,value)));select.value=current;};
 const svg=(name)=>{
  const paths={
   chart:'<path d="M3 3v18h18M7 16l4-5 4 3 5-8"/>',
   package:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/>',
   users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 1 0-1-6M17 15a5 5 0 0 1 4 5"/>',
   scale:'<path d="M12 3v18M4 7l8-4 8 4M4 7l-3 6h6zM20 7l-3 6h6zM6 21h12"/>',
   refresh:'<path d="M20 11a8 8 0 0 0-14.9-4L3 9m0-5v5h5M4 13a8 8 0 0 0 14.9 4L21 15m0 5v-5h-5"/>',
   trophy:'<path d="M7 4h10v7a5 5 0 0 1-10 0zM7 6H4v3a4 4 0 0 0 4 4m9-7h3v3a4 4 0 0 1-4 4M12 16v4m-4 1h8"/>',
   chevron:'<path d="m6 9 6 6 6-6"/>',
   left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
   download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>'
  };
  const el=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
  el.setAttribute('viewBox','0 0 24 24');el.setAttribute('width','18');el.setAttribute('height','18');
  el.setAttribute('fill','none');el.setAttribute('stroke','currentColor');el.setAttribute('stroke-width','1.8');
  el.setAttribute('stroke-linecap','round');el.setAttribute('stroke-linejoin','round');
  el.setAttribute('aria-hidden','true');el.innerHTML=paths[name]||paths.chart;return el;
 };
 const get=async path=>{
  const response=await (0,__f4.globals.fetch)(API+path,{credentials:'include',mode:'cors',cache:'no-store'});
  let payload;try{payload=await response.json()}catch(_){throw (0,__f4.globals.Error)('Layanan tidak mengirim data JSON.')}
  if(!response.ok||payload?.ok===false)throw (0,__f4.globals.Error)(payload?.error||'Akses data ditolak (HTTP '+response.status+').');
  return payload;
 };
 const toRows=result=>{
  const rows=__f4.globals.Array.isArray(result)?result:__f4.globals.Array.isArray(result?.rows)?result.rows:
   __f4.globals.Array.isArray(result?.items)?result.items:__f4.globals.Array.isArray(result?.data?.rows)?result.data.rows:
   __f4.globals.Array.isArray(result?.data?.items)?result.data.items:__f4.globals.Array.isArray(result?.data)?result.data:null;
  if(!rows)throw (0,__f4.globals.Error)('Daftar dari server tidak lengkap; peringkat tidak ditampilkan.');
  return rows;
 };
 async function loadRecords(){
  const [rawMembers,rawDeposits,rawCatalog]=await __f4.globals.Promise.all(['members','deposits','catalog'].map(name=>
    get('/api/v2/admin/bank/'+name+'?limit=300').then(toRows)));
  if([rawMembers,rawDeposits,rawCatalog].some(list=>list.length>=300))
   throw (0,__f4.globals.Error)('Data mencapai batas 300 baris. Analisis dihentikan agar tidak menghasilkan peringkat yang keliru.');
  const members=rawMembers.map(x=>({id:normId(x.id),name:(0,__f4.globals.String)(x.nama||'').trim(),house:(0,__f4.globals.String)(x.rumah||'').trim()}))
    .filter(x=>x.id&&x.name);
  const memberById=new __f4.globals.Map(members.map(x=>[x.id,x]));
  const catalog=rawCatalog.map(x=>({id:(0,__f4.globals.String)(x.id||''),name:(0,__f4.globals.String)(x.name||'').trim()}));
  const itemById=new __f4.globals.Map(catalog.map(x=>[x.id,x]));
  const itemByName=new __f4.globals.Map(catalog.map(x=>[x.name.toLowerCase(),x]));
  const deposits=rawDeposits.filter(x=>{
   const status=(0,__f4.globals.String)(x.status||'').toLowerCase();
   return ['estimasi','terkonfirmasi'].includes(status)
    &&memberById.has(normId(x.member_id))&&/^\d{4}-\d\d-\d\d/.test((0,__f4.globals.String)(x.deposited_on||''));
  });
  const output=[];
  for(let i=0;i<deposits.length;i+=8){
   const batch=await __f4.globals.Promise.all(deposits.slice(i,i+8).map(async deposit=>{
    const response=await get('/api/v2/admin/bank/deposit-detail?id='+(0,__f4.globals.encodeURIComponent)(deposit.id));
    if(!__f4.globals.Array.isArray(response.lines)||!response.lines.length)
     throw (0,__f4.globals.Error)('Rincian setoran '+deposit.id+' tidak lengkap.');
    const lines=response.lines.map(line=>{
     const item=itemById.get((0,__f4.globals.String)(line.waste_item_id||''))||itemByName.get((0,__f4.globals.String)(line.name||'').trim().toLowerCase());
     const grams=(0,__f4.globals.Number)(line.grams);
     if(!item||!__f4.globals.Number.isFinite(grams)||grams<=0)
      throw (0,__f4.globals.Error)('Rincian jenis/berat setoran '+deposit.id+' tidak valid.');
     return {item:item.id,name:item.name,kg:grams/1000};
    });
    const total=lines.reduce((sum,x)=>sum+x.kg,0);
    if(__f4.globals.Math.abs(total-((0,__f4.globals.Number)(deposit.total_grams)||0)/1000)>0.002)
     throw (0,__f4.globals.Error)('Berat barang tidak cocok pada setoran '+deposit.id+'.');
    return {id:(0,__f4.globals.String)(deposit.id),member:normId(deposit.member_id),batch:(0,__f4.globals.String)(deposit.batch_id||''),
     date:isoDate(deposit.deposited_on),month:isoDate(deposit.deposited_on).slice(0,7),
     total,estimate:(0,__f4.globals.Number)(deposit.estimated_total_rp)||0,lines};
   }));
   output.push(...batch);
  }
  return {members,catalog,deposits:output};
 }
 let exportModel=null,exportUrl='',exportModule=null;
 function resetExport(){
  exportModel=null;const button=$(cls+'-download');if(button)button.disabled=true;
  const link=$(cls+'-download-link');if(link){link.hidden=true;link.removeAttribute('href')}
  if(exportUrl){__f4.globals.URL.revokeObjectURL(exportUrl);exportUrl=''}
 }
 __f4.cleanup(resetExport);
 async function downloadAnalysis(){
  const button=$(cls+'-download'),link=$(cls+'-download-link'),model=exportModel;
  if(!admin()||!model||state.pending||button.disabled)return;
  button.disabled=true;link.hidden=true;button.setAttribute('aria-busy','true');
  try{
   exportModule=exportModule||await import('/portal-live/bank-analysis-pdf.js?v=20261213-active-ranking-v3');
   if(!admin()||exportModel!==model||!button.isConnected)return;
   const blob=exportModule.buildAnalysisPDF(model);
   if(exportUrl)__f4.globals.URL.revokeObjectURL(exportUrl);
   exportUrl=__f4.globals.URL.createObjectURL(blob);link.href=exportUrl;link.download='Analisis-Setoran-Flamboyan4.pdf';link.hidden=false;link.click();
  }catch(e){if(admin()&&exportModel===model)status('PDF gagal dibuat: '+(e.message||e),true)}
  finally{if(button.isConnected){button.disabled=!exportModel||!!state.pending;button.removeAttribute('aria-busy')}}
 }
 const section=()=>$(cls+'-content');
 const status=(msg,error=false)=>{const el=$(cls+'-status');if(el){el.textContent=msg||'';el.hidden=!msg;el.classList.toggle('is-error',error)}};
 function clearPrivate(){
  resetExport();
  state.generation++;state.data=null;state.loadedAt=0;state.pending=null;
  state.member='';state.item='';state.from='';state.to='';
  const content=section();
  if(content){const blocks=$(cls+'-results');if(blocks)blocks.replaceChildren();}
  status('');
 }
 async function ensureData(force=false){
  if(!admin())return;
  if(!force&&state.data&&__f4.globals.Date.now()-state.loadedAt<60000){render();return;}
  if(state.pending&&!force)return state.pending;
  const run=++state.generation;
  resetExport();
  status('Memuat data setoran dari database…');
  const button=$(cls+'-refresh');if(button)button.disabled=true;
  const promise=(async()=>{
   try{
    const data=await loadRecords();
    if(run!==state.generation||!admin())return;
    state.data=data;state.loadedAt=__f4.globals.Date.now();
    const months=[...new __f4.globals.Set(data.deposits.map(x=>x.month))].sort();
    // Awali dari seluruh riwayat agar peringkat aktif/terbanyak tidak terkunci ke satu bulan.
    if(state.from&&!months.includes(state.from))state.from='';
    if(state.to&&!months.includes(state.to))state.to='';
    if(state.member&&!data.members.some(x=>x.id===state.member))state.member='';
    if(state.item&&!data.catalog.some(x=>x.id===state.item))state.item='';
    status('');render();
   }catch(error){
    if(run!==state.generation)return;
    state.data=null;status('Gagal membaca setoran: '+(error.message||error),true);
    $(cls+'-results')?.replaceChildren();
   }finally{
    if(run===state.generation){state.pending=null;if(button)button.disabled=false;const download=$(cls+'-download');if(download)download.disabled=!exportModel;}
   }
  })();
  state.pending=promise;return promise;
 }
 function makeMetric(iconName,label,value){
  const item=node('div','f4-analisis-metric');
  const head=add(node('div','f4-analisis-metric-head'),svg(iconName),node('span','',label));
  return add(item,head,node('strong','',value));
 }
 const memberTitle=m=>m?(m.name+(m.house?' · '+m.house:'')):'Warga tidak diketahui';
 function openSection(key){
  const target=$(cls+'-section-'+key);
  if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
 }
 function selectMember(id){state.member=state.member===id?'':id;render();openSection('detail');}
 function selectItem(id){state.item=state.item===id?'':id;if(state.item&&state.ranking==='value')state.ranking='weight';render();openSection('detail');}
 function monthlyComposition(records,from,to,months,categories,colors){
  const first=from||months[0],last=to||months[months.length-1];
  if(!first||!last||first>last)return [];
  const grouped=new Map();
  for(const record of records){
   if(record.month<first||record.month>last)continue;
   if(!grouped.has(record.month))grouped.set(record.month,new Map());
   const amounts=grouped.get(record.month);
   for(const line of record.lines)amounts.set(line.item,(amounts.get(line.item)||0)+line.kg);
  }
  const output=[];
  const [year,month]=first.split('-').map(Number),[endYear,endMonth]=last.split('-').map(Number);
  for(let i=year*12+month-1;i<=endYear*12+endMonth-1;i++){
   const key=String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
   const amounts=grouped.get(key)||new Map();
   const items=categories.map(c=>({id:c.id,name:c.name,kg:amounts.get(c.id)||0,color:colors.get(c.id)||'#009788'}));
   output.push({month:key,label:monthLabel(key),total:items.reduce((sum,c)=>sum+c.kg,0),items});
  }
  return output;
 }
 function render(){
  if(!admin()||!state.data||!section()||state.tab!=='analysis')return;
  resetExport();
  const d=state.data;
  const months=[...new __f4.globals.Set(d.deposits.map(x=>x.month))].sort();
  const period=$(cls+'-period');const text=__f4.window.f4ModernControls?.periodLabel(state.from,state.to)||'Semua periode';
  __f4.window.f4ModernControls?.labelPeriod(period,text);
  period.onclick=()=>__f4.window.f4ModernControls?.openPeriod(period,{from:state.from,to:state.to,allowed:months,allowClear:true,onPeriod:(a,b)=>{state.from=a;state.to=b;render()}});

  options($(cls+'-member'),[['','Semua warga'],...d.members.slice().sort((a,b)=>a.name.localeCompare(b.name,'id')).map(m=>[m.id,memberTitle(m)])],state.member);
  const usedIds=new __f4.globals.Set(d.deposits.flatMap(x=>x.lines.map(line=>line.item)));
  options($(cls+'-item'),[['','Semua jenis'],...d.catalog.filter(x=>usedIds.has(x.id)).sort((a,b)=>a.name.localeCompare(b.name,'id')).map(x=>[x.id,x.name])],state.item);
  const filter=$(cls+'-filter');if(filter){filter.classList.toggle('is-filtered',!!(state.member||state.item));filter.setAttribute('aria-label','Filter analisis'+(state.member||state.item?' · aktif':''));}
  const start=state.from||'',end=state.to||'';
  if(start&&end&&start>end){
   status('Bulan awal melewati bulan akhir. Sesuaikan rentang.',true);
   $(cls+'-results')?.replaceChildren();return;
  }
  status('');
  // Seluruh grafik mengikuti filter; peringkat tetap membandingkan seluruh warga pada periode/jenis yang sama.
  const ranged=d.deposits.filter(x=>(!start||x.month>=start)&&(!end||x.month<=end));
  const selected=ranged.filter(x=>!state.member||x.member===state.member);
  const filtered=selected.map(x=>{
   const lines=state.item?x.lines.filter(line=>line.item===state.item):x.lines;
   return {...x,lines,weight:lines.reduce((s,line)=>s+line.kg,0)};
  }).filter(x=>x.lines.length);
  // Nilai perkiraan yang diterima API adalah total per setoran, bukan per jenis barang.
  if(state.item&&state.trendUnit==='rp')state.trendUnit='kg';
  const rankingDeposits=ranged.map(x=>{
   const lines=state.item?x.lines.filter(line=>line.item===state.item):x.lines;
   return {...x,lines,weight:lines.reduce((s,line)=>s+line.kg,0)};
  }).filter(x=>x.lines.length);
  const totalKg=filtered.reduce((s,x)=>s+x.weight,0);
  const uniqueActive=new __f4.globals.Set(filtered.map(x=>x.member));
  const itemTotals=new __f4.globals.Map();
  selected.forEach(x=>x.lines.forEach(line=>{
   const current=itemTotals.get(line.item)||{id:line.item,name:line.name,kg:0};
   current.kg+=line.kg;itemTotals.set(line.item,current);
  }));
  const categories=[...itemTotals.values()].sort((a,b)=>b.kg-a.kg||a.name.localeCompare(b.name,'id'));
  const ranks=d.members.map(m=>{
   const mine=rankingDeposits.filter(x=>x.member===m.id);
   return {...m,active:new __f4.globals.Set(mine.map(x=>x.batch||x.date)).size,weight:mine.reduce((sum,x)=>sum+x.weight,0),
    value:mine.reduce((sum,x)=>sum+x.estimate,0),records:mine.length};
  }).sort((a,b)=>b[state.ranking]-a[state.ranking]||b.weight-a.weight||a.name.localeCompare(b.name,'id'));
  $(cls+'-trend-picker')?._f4CloseTrend?.();
  const results=$(cls+'-results');results.replaceChildren();
  const metrics=node('div','f4-analisis-metrics f4-span-full');metrics.id=cls+'-section-summary';
  add(metrics,makeMetric('scale','Berat',fmtKg(totalKg)),
    makeMetric('chart','Setoran',fmtInt(filtered.length)),
    makeMetric('users','Warga aktif',fmtInt(uniqueActive.size)+' / '+fmtInt(state.member?1:d.members.length)),
    makeMetric('package','Terbanyak',categories[0]?.name||'—'));
  results.append(metrics);
  const trendBox=node('section','f4-analisis-panel f4-analisis-trend-panel');trendBox.id=cls+'-section-trend';
  const trendHead=node('div','f4-analisis-panel-head');
  const trendIntro=node('h3','','Tren Setoran');
  const trendControls=node('div','f4-analisis-trend-controls');
  const picker=node('div','f4-analisis-trend-picker');picker.id=cls+'-trend-picker';
  const trigger=node('button','f4-analisis-trend-trigger');trigger.type='button';
  trigger.setAttribute('aria-label','Kelompok grafik');
  trigger.setAttribute('aria-haspopup','true');trigger.setAttribute('aria-expanded','false');
  const trendLabels={period:'Periode',days30:'30 hari',month:'Per bulan'};
  const currentTrend=trendLabels[state.trend]||trendLabels.period;
  const currentLabel=node('span','',currentTrend);
  const dropdown=node('div','f4-analisis-trend-dropdown');dropdown.id=cls+'-trend-dropdown';dropdown.hidden=true;
  trigger.setAttribute('aria-controls',dropdown.id);
  let releaseTrendRoom=()=>{};
  const closeMenu=()=>{dropdown.hidden=true;releaseTrendRoom();releaseTrendRoom=()=>{};trigger.setAttribute('aria-expanded','false');};
  const openMenu=()=>{dropdown.hidden=false;trigger.setAttribute('aria-expanded','true');releaseTrendRoom=__f4.window.f4ModernControls?.reserveDropdownRoom?.(trigger,dropdown.scrollHeight+12,460)||(()=>{});};
  picker.addEventListener('focusout',e=>{if(e.relatedTarget&&!picker.contains(e.relatedTarget))closeMenu();});
  for(const [value,label] of __f4.globals.Object.entries(trendLabels)){
   const opt=node('button','f4-analisis-trend-option'+(state.trend===value?' is-active':''),label);
   opt.type='button';opt.dataset.range=value;opt.setAttribute('aria-pressed',(0,__f4.globals.String)(state.trend===value));
   opt.addEventListener('click',()=>{state.trend=value;closeMenu();render();});
   dropdown.append(opt);
  }
  trigger.append(currentLabel,svg('chevron'));
  trigger.addEventListener('click',()=>dropdown.hidden?openMenu():closeMenu());
  trigger.addEventListener('keydown',event=>{
   if(!['ArrowDown','ArrowUp'].includes(event.key))return;
   event.preventDefault();openMenu();
   const options=dropdown.querySelectorAll('button');
   (event.key==='ArrowDown'?options[0]:options[options.length-1])?.focus();
  });
  dropdown.addEventListener('keydown',event=>{
   const items=[...dropdown.querySelectorAll('button')],index=items.indexOf(__f4.globals.document.activeElement);
   if(event.key==='Escape'){event.preventDefault();closeMenu();trigger.focus();return;}
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();items[(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
   }
  });
  picker._f4CloseTrend=closeMenu;
  picker.append(trigger,dropdown);
  const units=node('div','f4-analisis-trend-units');
  units.setAttribute('role','group');units.setAttribute('aria-label','Satuan grafik');
  for(const [unit,label] of [['kg','Kg'],['rp','Rp']]){
   const button=node('button',state.trendUnit===unit?'is-active':'',label);
   button.type='button';button.dataset.unit=unit;
   button.setAttribute('aria-pressed',(0,__f4.globals.String)(state.trendUnit===unit));
   if(unit==='rp'&&state.item){
    button.disabled=true;button.title='Nilai per jenis belum tersedia. Pilih Semua jenis untuk melihat estimasi Rp.';
   }else if(unit==='rp')button.title='Nilai perkiraan setoran, bukan hasil penjualan sah';
   button.addEventListener('click',()=>{if(!button.disabled){state.trendUnit=unit;render();}});
   units.append(button);
  }
  trendControls.append(picker,units);trendHead.append(trendIntro,trendControls);trendBox.append(trendHead);
  const isMoney=state.trendUnit==='rp',series=new __f4.globals.Map();
  const todayLocal=__f4.globals.Object.fromEntries(new __f4.globals.Intl.DateTimeFormat('en-US',{
   timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new __f4.globals.Date()).filter(part=>['year','month','day'].includes(part.type))
   .map(part=>[part.type,part.value]));
  const latestDate=todayLocal.year+'-'+todayLocal.month+'-'+todayLocal.day;
  const firstDay=new __f4.globals.Date(__f4.globals.Date.parse(latestDate+'T00:00:00Z')-29*86400000).toISOString().slice(0,10);
  filtered.forEach(x=>{
   if(state.trend==='days30'&&(x.date<firstDay||x.date>latestDate))return;
   const key=state.trend==='month'?x.month:x.date;
   const n=isMoney?x.estimate:x.weight;
   series.set(key,(series.get(key)||0)+n);
  });
  const entries=[...series.entries()].sort((x,y)=>x[0].localeCompare(y[0]));
  const valueLabel=n=>isMoney?fmtRp(n):fmtKg(n);
  if(!entries.length)trendBox.append(node('p','f4-analisis-empty',
   state.trend==='days30'?'Tidak ada setoran dalam 30 hari terakhir.':'Belum ada setoran pada filter ini.'));
  else{
   const chart=node('div','f4-analisis-trend'+(entries.length===1?' is-single':''));
   const visible=entries.slice(-12),max=__f4.globals.Math.max(...visible.map(x=>x[1]),0.001);
   chart.setAttribute('role','img');
   chart.setAttribute('aria-label','Tren '+currentTrend+' dalam '+(isMoney?'rupiah estimasi':'kilogram'));
   visible.forEach(([key,total])=>{
    const label=state.trend==='month'?monthLabel(key):dateLabel(key);
    const col=node('div','f4-analisis-trend-item');
    col.title=label+' — '+valueLabel(total)+(isMoney?' (perkiraan)':'');
    const track=node('div','f4-analisis-trend-track');
    const fill=node('div','f4-analisis-trend-bar');
    fill.style.height=total>0?__f4.globals.Math.max(5,100*total/max)+'%':'0%';
    fill.style.minHeight=total>0?'5px':'0';track.append(fill);
    add(col,node('span','f4-analisis-trend-value',valueLabel(total)),track,
     node('small','',state.trend==='month'||entries.length===1?label:label.slice(0,5)));
    chart.append(col);
   });
   trendBox.append(chart);
   if(entries.length===1)trendBox.append(node('p','f4-analisis-trend-note','1 periode penimbangan — belum ada pembanding.'));
   if(entries.length>12)trendBox.append(node('p','f4-analisis-hint','Grafik menampilkan 12 periode terbaru.'));
  }
  if(isMoney)trendBox.append(node('p','f4-analisis-trend-note','Rp adalah perkiraan setoran, bukan hasil penjualan sah.'));
  const typeBox=node('section','f4-analisis-panel f4-analisis-types');typeBox.id=cls+'-section-types';
  const totalTypes=categories.reduce((sum,entry)=>sum+entry.kg,0);
  const percent=kg=>totalTypes>0?kg/totalTypes*100:0;
  const fmtPct=value=>new __f4.globals.Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(value)+'%';
  const itemColor=new __f4.globals.Map(d.catalog.map(entry=>[entry.id,__f4.window.F4WasteColor(entry.name)]));
  const typeHead=add(node('div','f4-analisis-panel-head'),node('h3','','Jenis Sampah'));
  typeBox.append(typeHead);
  const layout=node('div','f4-analisis-type-layout');
  const donutBox=node('div','f4-analisis-donut-box');
  const donut=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','svg');
  donut.setAttribute('viewBox','0 0 180 180');
  donut.setAttribute('role','img');
  donut.setAttribute('aria-label','Diagram persentase berat sampah berdasarkan jenis');
  donut.classList.add('f4-analisis-donut');
  const circle=(radius,stroke,width)=>{
   const el=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','circle');
   el.setAttribute('cx','90');el.setAttribute('cy','90');el.setAttribute('r',(0,__f4.globals.String)(radius));
   el.setAttribute('fill','none');el.setAttribute('stroke',stroke);el.setAttribute('stroke-width',(0,__f4.globals.String)(width));
   return el;
  };
  donut.append(circle(78,'#e5edff',20));
  const center=node('div','f4-analisis-donut-center');
  const centerValue=node('strong','',fmtKg(totalTypes));
  const centerText=node('small','','Total berat');
  center.append(centerValue,centerText);
  const resetCenter=()=>{
   centerValue.textContent=fmtKg(totalTypes);centerText.textContent='Total berat';
  };
  if(totalTypes>0){
   let offset=0;
   categories.forEach(entry=>{
    const pct=percent(entry.kg);
    if(pct<=0)return;
    const arc=circle(78,itemColor.get(entry.id)||'#009788',20);
    arc.setAttribute('pathLength','100');
    arc.setAttribute('stroke-dasharray',pct.toFixed(6)+' '+(100-pct).toFixed(6));
    arc.setAttribute('stroke-dashoffset',(0,__f4.globals.String)(-offset));
    arc.setAttribute('transform','rotate(-90 90 90)');
    arc.setAttribute('class','f4-analisis-donut-arc'+(entry.id&&state.item===entry.id?' is-selected':''));
    arc.setAttribute('aria-label',entry.name+', '+fmtKg(entry.kg)+', '+fmtPct(pct));
    arc.setAttribute('role','button');
    {
     arc.setAttribute('tabindex','0');
     arc.addEventListener('click',()=>selectItem(entry.id));
     arc.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectItem(entry.id);}});
    }
    const show=()=>{centerValue.textContent=fmtPct(pct);centerText.textContent=entry.name;};
    arc.addEventListener('pointerenter',show);
    arc.addEventListener('pointerleave',resetCenter);
    arc.addEventListener('focus',show);
    arc.addEventListener('blur',resetCenter);
    const title=__f4.globals.document.createElementNS('http://www.w3.org/2000/svg','title');
    title.textContent=entry.name+' — '+fmtKg(entry.kg)+' ('+fmtPct(pct)+')';
    arc.append(title);donut.append(arc);
    offset+=pct;
   });
  }
  donutBox.append(donut,center);
  const list=node('div','f4-analisis-type-scroll');
  list.tabIndex=0;list.setAttribute('role','region');
  list.setAttribute('aria-label','Daftar semua jenis sampah, bisa digulir');
  if(!categories.length)list.append(node('p','f4-analisis-empty','Belum ada setoran.'));
  else{
   const max=categories[0].kg;
   categories.forEach((entry,i)=>{
    const col=itemColor.get(entry.id)||'#009788',share=percent(entry.kg);
    const btn=node('button','f4-analisis-rankrow'+(state.item===entry.id?' is-selected':''));
    btn.type='button';btn.title=entry.name+' · '+fmtKg(entry.kg)+' · '+fmtPct(share);
    btn.setAttribute('aria-label','Filter '+entry.name+', '+fmtKg(entry.kg)+', '+fmtPct(share));
    const swatch=node('span','f4-analisis-type-swatch');swatch.style.backgroundColor=col;
    const name=node('span','f4-analisis-type-name',entry.name);
    const kg=node('strong','f4-analisis-type-weight',fmtKg(entry.kg));
    const topLine=add(node('div','f4-analisis-rankrow-head'),swatch,name,kg);
    const barLine=node('div','f4-analisis-type-barline');
    const track=node('div','f4-analisis-horizontal-track');
    const fill=node('div','f4-analisis-horizontal-fill');
    fill.style.width=(100*entry.kg/max)+'%';fill.style.backgroundColor=col;
    track.append(fill);barLine.append(track,node('small','',fmtPct(share)));
    btn.append(topLine,barLine);
    btn.addEventListener('click',()=>selectItem(entry.id));list.append(btn);
   });
  }
  layout.append(donutBox,list);typeBox.append(layout);
  if(categories.length>4)typeBox.append(node('p','f4-analisis-type-note',categories.length+' jenis · geser daftar'));
  results.append(trendBox,typeBox);
  const rankSection=node('section','f4-analisis-panel f4-analisis-people');rankSection.id=cls+'-section-people';
  const peopleHeading=add(node('div','f4-analisis-panel-head'),node('h3','','Peringkat Warga'));
  rankSection.append(peopleHeading);
  const rankControls=node('div','f4-analisis-mode-row');
  rankControls.append(node('strong','','Urut:'));
  const ranking=node('div','f4-analisis-ranking');
  [['active','Aktif'],['weight','Berat'],['value','Nilai']].forEach(([mode,label])=>{
   const button=node('button',state.ranking===mode?'is-active':'',label);button.type='button';
   button.setAttribute('aria-pressed',(0,__f4.globals.String)(state.ranking===mode));
   if(mode==='value'&&state.item){button.disabled=true;button.title='Nilai estimasi hanya untuk semua jenis sampah.';}
   button.addEventListener('click',()=>{state.ranking=mode;render();});ranking.append(button);
  });
  rankControls.append(ranking);peopleHeading.append(rankControls);

  const rankList=node('div','f4-analisis-people-list');
  const maxRank=__f4.globals.Math.max(...ranks.map(r=>r[state.ranking]),1);
  const label=r=>state.ranking==='active'?fmtInt(r.active)+' periode':
    state.ranking==='weight'?fmtKg(r.weight):fmtRp(r.value);
  ranks.forEach((r,i)=>{
   const row=node('button','f4-analisis-person'+(i<3?' is-podium-'+(i+1):'')+
     (state.member===r.id?' is-selected':''));
   row.type='button';row.title='Lihat setoran '+r.name;
   const number=node('span','f4-analisis-place',i===0?'1':(0,__f4.globals.String)(i+1));
   const who=node('div','f4-analisis-person-name');
   add(who,node('strong','',memberTitle(r)),node('small','',fmtKg(r.weight)+' · '+fmtInt(r.active)+'x timbang'));
   const amount=node('strong','f4-analisis-person-value',label(r));
   const progress=node('div','f4-analisis-person-progress');
   const fill=node('div','');fill.style.width=(100*r[state.ranking]/maxRank)+'%';progress.append(fill);
   add(row,number,who,amount,progress);row.addEventListener('click',()=>selectMember(r.id));rankList.append(row);
  });
  rankSection.append(rankList);
  if(!ranks.length)rankSection.append(node('p','f4-analisis-empty','Daftar anggota tidak tersedia.'));

  results.append(rankSection);
  const detailBox=node('section','f4-analisis-panel f4-analisis-detail');detailBox.id=cls+'-section-detail';
  const detailHead=add(node('div','f4-analisis-panel-head'),node('h3','','Rincian'),
   node('small','',fmtInt(filtered.length)+' setoran'));
  detailBox.append(detailHead);
  const detailList=node('div','f4-analisis-detail-list');
  const sortedDetails=filtered.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  const byId=new __f4.globals.Map(d.members.map(m=>[m.id,m]));
  const pageSize=6,totalPages=__f4.globals.Math.max(1,__f4.globals.Math.ceil(sortedDetails.length/pageSize));
  let page=1;
  const pager=node('nav','f4-analisis-detail-pager');pager.setAttribute('aria-label','Halaman rincian setoran');
  const range=node('small','f4-analisis-detail-range');range.setAttribute('aria-live','polite');
  const controls=node('div','f4-analisis-detail-controls'),prev=node('button','f4-analisis-detail-button'),next=node('button','f4-analisis-detail-button'),pageLabel=node('span','f4-analisis-detail-page');
  prev.type=next.type='button';prev.setAttribute('aria-label','Halaman sebelumnya');next.setAttribute('aria-label','Halaman berikutnya');
  prev.append(svg('left'));next.append(svg('right'));
  const paintDetails=()=>{
   detailList.replaceChildren();
   const start=(page-1)*pageSize,end=__f4.globals.Math.min(start+pageSize,sortedDetails.length);
   if(!sortedDetails.length)detailList.append(node('p','f4-analisis-empty','Belum ada setoran.'));
   sortedDetails.slice(start,end).forEach((r,i)=>{
    const wrap=node('details','f4-analisis-record');
    const summary=node('summary','f4-analisis-record-summary');
    const main=node('div','f4-analisis-record-main');
    add(main,node('strong','',memberTitle(byId.get(r.member))),
     node('small','',dateLabel(r.date)+' · '+fmtInt(r.lines.length)+' jenis'));
    const caret=svg('chevron');caret.classList.add('f4-analisis-record-chevron');
    add(summary,node('span','f4-analisis-record-index',fmtInt(start+i+1)),main,node('strong','f4-analisis-record-weight',fmtKg(r.weight)),caret);
    wrap.append(summary);
    const list=node('div','f4-analisis-record-lines');
    r.lines.forEach(line=>add(list,add(node('div','f4-analisis-record-line'),node('span','',line.name),node('strong','',fmtKg(line.kg)))));
    if(!state.item)list.append(node('p','f4-analisis-hint','Estimasi: '+fmtRp(r.estimate)));
    wrap.append(list);if(state.member&&r.member===state.member&&start+i===0)wrap.open=true;detailList.append(wrap);
   });
   range.textContent=sortedDetails.length?fmtInt(start+1)+'–'+fmtInt(end)+' dari '+fmtInt(sortedDetails.length):'0 setoran';
   pageLabel.textContent=fmtInt(page)+' / '+fmtInt(totalPages);
   prev.disabled=page===1;next.disabled=page===totalPages;
   pager.hidden=totalPages===1;
  };
  prev.onclick=()=>{if(page>1){page--;paintDetails()}};
  next.onclick=()=>{if(page<totalPages){page++;paintDetails()}};
  controls.append(prev,pageLabel,next);pager.append(range,controls);
  paintDetails();detailBox.append(detailList,pager);results.append(detailBox);
  const memberById=new __f4.globals.Map(d.members.map(m=>[m.id,m]));
  exportModel={
   period:(state.from?monthLabel(state.from):'Awal riwayat')+' s.d. '+(state.to?monthLabel(state.to):'Setoran terbaru'),
   member:state.member?memberTitle(memberById.get(state.member)):'Semua warga',
   item:state.item?d.catalog.find(x=>x.id===state.item)?.name||'Jenis dipilih':'Semua jenis',
   scopedMember:!!state.member,scopedItem:!!state.item,printed:latestDate,
   summary:[['Berat',fmtKg(totalKg)],['Setoran',fmtInt(filtered.length)],['Warga aktif',fmtInt(uniqueActive.size)+' / '+fmtInt(state.member?1:d.members.length)],['Terbanyak',categories[0]?.name||'-']],
   trendLabel:currentTrend,unit:state.trendUnit,trend:entries.map(([key,n])=>({label:state.trend==='month'?monthLabel(key):dateLabel(key),value:n})),
   categories:categories.map(x=>({name:x.name,kg:x.kg,color:itemColor.get(x.id)||'#009788'})),
   monthly:monthlyComposition(selected,state.from,state.to,months,categories,itemColor),
   rankLabel:state.ranking==='active'?'Keaktifan':'Berat',
   ranks:(state.ranking==='value'?ranks.slice().sort((a,b)=>b.weight-a.weight||a.name.localeCompare(b.name,'id')):ranks).map(x=>({name:memberTitle(x),active:x.active,weight:x.weight})),
   details:filtered.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({date:x.date,name:memberTitle(memberById.get(x.member)),weight:x.weight,estimate:state.item?null:x.estimate,lines:x.lines.map(l=>({name:l.name,kg:l.kg}))}))
  };
  const download=$(cls+'-download');if(download)download.disabled=!!state.pending;
 }
 function mount(){
  const report=$('pageLaporan');if(!report)return false;
  if($(cls+'-tabs'))return true;
  const heading=report.querySelector(':scope > h2');
  const tabRow=node('div','f4-analisis-toprow');
  const tabs=node('div','f4-analisis-tabs');tabs.id=cls+'-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Jenis laporan pengelola');
  const official=node('button','is-active','Laporan Resmi');official.type='button';official.setAttribute('role','tab');official.setAttribute('aria-selected','true');official.id=cls+'-tab-official';
  const analysis=node('button','','Analisis Setoran');analysis.type='button';analysis.setAttribute('role','tab');analysis.setAttribute('aria-selected','false');analysis.id=cls+'-tab-analysis';
  const progress=node('button','','Perkembangan');progress.type='button';progress.setAttribute('role','tab');progress.setAttribute('aria-selected','false');progress.id=cls+'-tab-progress';
  tabs.append(official,analysis,progress);
  // Pertahankan semua elemen laporan resmi di posisi semula agar CSS dan handler lama tidak berubah.
  const content=node('section','f4-analisis-content');content.id=cls+'-content';content.hidden=true;content.setAttribute('role','tabpanel');content.setAttribute('aria-labelledby',analysis.id);
  const progressContent=node('section','f4-bank-report-progress-content');progressContent.id=cls+'-progress-content';progressContent.hidden=true;progressContent.setAttribute('role','tabpanel');progressContent.setAttribute('aria-labelledby',progress.id);
  analysis.setAttribute('aria-controls',content.id);progress.setAttribute('aria-controls',progressContent.id);
  const syncOfficial=()=>__f4.globals.Array.from(report.children).filter(el=>el!==heading&&el!==tabRow&&el!==content&&el!==progressContent)
   .forEach(el=>el.classList.toggle('f4-analisis-official-off',state.tab!=='official'));
  tabRow.append(tabs);
  const controls=node('div','f4-analisis-controls');
  function picker(id,label){const select=node('select');select.id=cls+'-'+id;select.hidden=true;select.dataset.noCustom='1';select.setAttribute('aria-label',label);return select;}
  const range=node('div','f4-analisis-filter f4-analisis-period');
  const period=node('button','f4-control-trigger');period.type='button';period.id=cls+'-period';period.setAttribute('aria-label','Periode analisis');period.setAttribute('aria-haspopup','dialog');
  period.innerHTML='<span class="f4-control-value">Semua periode</span><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';
  range.append(period);
  const memberPicker=picker('member','Warga'),itemPicker=picker('item','Jenis sampah');
  const filter=node('button','f4-filter-trigger');filter.type='button';filter.id=cls+'-filter';filter.title='Filter analisis';filter.setAttribute('aria-label','Filter analisis');filter.setAttribute('aria-haspopup','dialog');
  filter.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8v6l-4 2v-8z"/></svg>';
  const group=(label,select)=>({label,options:()=>Array.from(select.options,o=>[o.value,o.textContent]),selected:()=>select.value,count:()=>select.value?1:0,set:v=>{select.value=v;select.dispatchEvent(new Event('change',{bubbles:true}))}});
  filter.onclick=()=>__f4.window.f4ModernControls?.openFilters(filter,[group('Warga',memberPicker),group('Jenis sampah',itemPicker)],{title:'Filter analisis',reset:()=>{state.member=state.item='';render()}});
  controls.append(range,filter,memberPicker,itemPicker);

  const alert=node('div','f4-analisis-status');alert.id=cls+'-status';alert.setAttribute('role','status');alert.setAttribute('aria-live','polite');alert.hidden=true;
  const results=node('div','f4-grid f4-analisis-results');results.id=cls+'-results';
  const download=node('button','f4-analisis-download');download.id=cls+'-download';download.type='button';download.disabled=true;
  download.append(svg('download'));download.setAttribute('aria-label','Unduh PDF');download.title='Unduh PDF';download.onclick=downloadAnalysis;
  const downloadLink=node('a','f4-analisis-download-link','Unduh ulang');downloadLink.id=cls+'-download-link';downloadLink.hidden=true;
  controls.append(download,downloadLink);
  content.append(controls,alert,results);
  if(heading)heading.after(tabRow);else report.prepend(tabRow);
  $('f4BankAdminProgressLink')?.remove();
  report.append(content,progressContent);
  syncOfficial();
  // Komponen laporan resmi lain dapat ditambahkan sesudah mount; tetap sembunyikan hanya saat tab analisis aktif.
  new __f4.globals.MutationObserver(syncOfficial).observe(report,{childList:true});
  function switchTo(which){
   if(!admin())return;
   if(which!=='progress')__f4.window.f4BankCloseProgressTab?.();
   state.tab=which;report.classList.toggle('f4-analisis-page-active',which!=='official');syncOfficial();content.hidden=which!=='analysis';progressContent.hidden=which!=='progress';
   for(const [key,button] of [['official',official],['analysis',analysis],['progress',progress]]){
    const active=which===key;button.classList.toggle('is-active',active);button.setAttribute('aria-selected',String(active));
   }
   if(which==='analysis')ensureData();
   if(which==='progress')__f4.window.f4BankOpenProgressTab?.(progressContent);
  }
  official.onclick=()=>switchTo('official');
  analysis.onclick=()=>switchTo('analysis');
  progress.onclick=()=>switchTo('progress');
  __f4.window.f4BankReportTab=switchTo;
  $(cls+'-member').onchange=e=>{state.member=e.target.value;render()};
  $(cls+'-item').onchange=e=>{state.item=e.target.value;if(state.item&&state.ranking==='value')state.ranking='weight';render()};
  const previousReset=__f4.window.f4BankResetForAccountSwitch;
  __f4.window.f4BankResetForAccountSwitch=function(...args){
   clearPrivate();return typeof previousReset==='function'?previousReset.apply(this,args):__f4.globals.undefined;
  };
  const observer=new __f4.globals.MutationObserver(()=>{
   if(!admin()){if(state.data||state.pending)clearPrivate();switchToOfficialOnLogout();}
  });
  function switchToOfficialOnLogout(){
   __f4.window.f4BankCloseProgressTab?.();
   state.tab='official';report.classList.remove('f4-analisis-page-active');syncOfficial();content.hidden=true;progressContent.hidden=true;
   official.classList.add('is-active');analysis.classList.remove('is-active');progress.classList.remove('is-active');
   official.setAttribute('aria-selected','true');analysis.setAttribute('aria-selected','false');progress.setAttribute('aria-selected','false');
  }
  observer.observe(__f4.globals.document.body,{attributes:true,attributeFilter:['data-f4-bank-role']});
  const dashboard=$('dashboardView');if(dashboard)observer.observe(dashboard,{attributes:true,attributeFilter:['class']});
  return true;
 }
 // Halaman laporan dibuat secara dinamis oleh halaman Bank Sampah lama.
 // Pasang tab walau halaman laporannya baru muncul setelah DOM siap.
 function start(){
  if(mount())return;
  const watch=new __f4.globals.MutationObserver(()=>{if(mount())watch.disconnect();});
  watch.observe(__f4.globals.document.body,{childList:true,subtree:true});
 }
 if(__f4.globals.document.readyState==='loading')__f4.globals.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
});

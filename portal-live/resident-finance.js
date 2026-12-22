window.F4PortalRuntime.define("/portal-live/resident-finance.js",function(__f4){

'use strict';
const doc=__f4.globals.document,win=__f4.window,root=doc.getElementById('f4-resident-content');
if(!root)return;
const API='https://api.flamboyan4.web.id';
const el=(tag,cls='',value)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
const btn=(label,fn,cls='rp-button')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const link=(label,href,cls='rp-button')=>{const a=el('a',cls,label);a.href=href;return a};
const read=async path=>{const r=await __f4.globals.fetch(API+path,{credentials:'include',cache:'no-store'});const data=await r.json();if(!r.ok||data.ok===false)throw Error(data.error||'Data tidak tersedia');return data};
const money=value=>'Rp'+Number(value).toLocaleString('id-ID',{maximumFractionDigits:0});
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const dateLabel=s=>/^\d{4}-\d{2}-\d{2}/.test(String(s||''))?new Date(s.slice(0,10)+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'—';
let serial=0,identity=null,account='',busy=false,financeBody=null,currentView='';
const message=(value)=>{financeBody=null;currentView='';root.replaceChildren(el('p','rp-empty',value))};
// Enroll only the newly mounted visual blocks before the next paint. Never the
// persistent finance header, the tab strip, or the whole view wrapper.
function financeEnter(...nodes){
 for(const node of nodes)if(node)node.dataset.f4FinanceEnter='1';
 window.F4SharedMotion?.stage?.();
}
function roleChanged(e){
 if(e.origin!==__f4.globals.location.origin||e.source!==window||e.data?.type!=='f4:demo-role')return;
 const valid=e.data.role==='warga'&&e.data.identity?.accountId;
 if(!valid){closeHistory(false);serial++;account='';identity=null;busy=false;message('Masuk sebagai warga untuk membuka halaman ini.');root.append(btn('Masuk',()=>win.f4ShowLogin?.()));return}
 identity=e.data.identity;
 if(account===identity.accountId)return;
 account=identity.accountId;financeBody=null;currentView='';void load();
}
win.addEventListener('message',roleChanged);
__f4.cleanup(()=>{serial++;identity=null;account='';});

const eye=(shown)=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shown?'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>':'<path d="M3 3l18 18M9.8 5.3A11 11 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-2.4 3.3M6.2 6.2C3.5 8.2 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.3-.9"/>')+'</svg>';
const names={IURAN_BULANAN:'Iuran RT, RW & Keamanan',KAS_LORONG:'Kas Lorong',KEBERSIHAN:'Kebersihan',ARISAN:'Arisan'};

const historyIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2"/></svg>';
const shortDate=s=>/^\d{4}-\d{2}-\d{2}/.test(String(s||''))?new Date(s.slice(0,10)+'T00:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'—';
const paymentLabels={...names,TANPA_ALOKASI:'Pembayaran tanpa alokasi'};
const monthShort=new Intl.DateTimeFormat('id-ID',{month:'short',year:'numeric',timeZone:'UTC'});
const monthLabel=s=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(s)?monthShort.format(new Date(s+'-01T00:00:00Z')):s;
const mutationLabels={kredit:'Hasil Penjualan Sampah',pencairan:'Pencairan Tabungan',koreksi_kredit:'Koreksi Saldo Masuk',koreksi_debit:'Koreksi Saldo Keluar'};
let historySheet=null,historySerial=0,historyTrigger=null;
function historyButton(label,fn){
 const b=btn('',fn,'rp-history-action');b.innerHTML=historyIcon; b.append(el('span','',label));b.setAttribute('aria-haspopup','dialog');return b;
}
function closeHistory(restore=true){
 historySerial++;
 if(!historySheet)return;
 historySheet.hidden=true;historySheet.querySelector('.rp-history-body').replaceChildren();
 doc.body.classList.remove('f4-resident-sheet-open');
 if(historyTrigger){historyTrigger.setAttribute('aria-expanded','false');if(restore&&historyTrigger.isConnected)historyTrigger.focus({preventScroll:true})}
 historyTrigger=null;win.F4MobileSheets?.refresh?.();
}
function ensureHistory(){
 if(historySheet?.isConnected)return historySheet;
 const overlay=el('div','f4-resident-sheet-overlay rp-history-overlay');overlay.id='f4-resident-sheet';overlay.hidden=true;
 const panel=el('section','f4-resident-sheet-panel rp-history-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','rp-history-title');
 const top=el('div','rp-history-head'),title=el('h2');title.id='rp-history-title';
 const close=btn('',()=>closeHistory(),'rp-history-close');close.setAttribute('aria-label','Tutup riwayat');close.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
 top.append(title,close);const body=el('div','rp-history-body');body.setAttribute('aria-live','polite');panel.append(top,body);overlay.append(panel);
 overlay.addEventListener('click',e=>{if(e.target===overlay)closeHistory()});doc.body.append(overlay);historySheet=overlay;return overlay;
}
async function showHistory(kind,trigger,getSavings){
 closeHistory(false);const request=++historySerial,owner=account;
 const sheet=ensureHistory(),body=sheet.querySelector('.rp-history-body');historyTrigger=trigger;trigger.setAttribute('aria-expanded','true');
 sheet.dataset.kind=kind;sheet.querySelector('#rp-history-title').textContent=kind==='payments'?'Riwayat Pembayaran':'Riwayat Tabungan';
 body.replaceChildren(el('p','rp-empty','Memuat riwayat…'));doc.body.classList.add('f4-resident-sheet-open');sheet.hidden=false;
 sheet.querySelector('.rp-history-close').focus({preventScroll:true});win.F4MobileSheets?.refresh?.();
 try{
  const data=await (kind==='payments'?read('/api/member/payments'):getSavings());
  if(request!==historySerial||owner!==account||sheet.hidden)return;
  if(data.linked===false)throw Error('Akun belum terhubung dengan data warga.');
  const source=kind==='payments'?data.rows:window.F4BankActiveMutations(data);
  if(!Array.isArray(source))throw Error('Format riwayat tidak tersedia.');
  const rows=source.slice().sort((a,b)=>String(b.tanggal||'').localeCompare(String(a.tanggal||'')));
  body.replaceChildren();
  const filters=el('div','rp-history-filters'),filter=el('select','rp-history-filter'),year=el('select','rp-history-filter');
  filter.setAttribute('aria-label',kind==='payments'?'Kategori pembayaran':'Jenis mutasi');year.setAttribute('aria-label','Tahun transaksi');
  function option(select,value,label){const o=el('option','',label);o.value=value;select.append(o)}
  option(filter,'all','Semua transaksi');
  if(kind==='payments'){for(const key of [...new Set(rows.map(r=>String(r.jenis||'TANPA_ALOKASI')))])option(filter,key,paymentLabels[key]||key)}
  else{option(filter,'in','Uang masuk');option(filter,'out','Uang keluar')}
  option(year,'all','Semua tahun');for(const y of [...new Set(rows.map(r=>String(r.tanggal||r.periode||'').slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse())option(year,y,y);
  filters.append(filter,year);body.append(filters);
  if(kind==='savings'&&data.riwayatTerpotong?.mutasi)body.append(el('p','rp-history-note','Riwayat dibatasi oleh data terbaru yang tersedia.'));
  const list=el('div','rp-history-list'),more=el('div','rp-history-more');body.append(list,more);
  let limit=20;
  const direction=r=>r.kind==='setoran'?'in':r.kind==='pencairan'?'out':'unknown';
  function render(){
   const selected=rows.filter(r=>(year.value==='all'||String(r.tanggal||r.periode||'').slice(0,4)===year.value)&&(filter.value==='all'||(kind==='payments'?String(r.jenis||'TANPA_ALOKASI')===filter.value:direction(r)===filter.value)));
   list.replaceChildren();more.replaceChildren();
   if(!selected.length){list.append(el('p','rp-empty','Belum ada transaksi pada pilihan ini.'));return}
   for(const row of selected.slice(0,limit)){
    const item=el('article','rp-history-row'),detail=el('div','rp-history-detail');
    const canceled=['batal','dibatalkan','cancelled'].includes(String(row.status||'').toLowerCase());
    const label=kind==='payments'?(paymentLabels[row.jenis]||row.jenis||'Pembayaran'):(row.jenis||'Mutasi tabungan');
    detail.append(el('strong','',label));
    const info=[shortDate(row.tanggal),kind==='payments'&&row.periode?'Periode '+monthLabel(row.periode):'',canceled?'Dibatalkan':''].filter(Boolean).join(' · ');
    detail.append(el('small','',info));
    const raw=kind==='payments'?row.nominalRp:row.kind==='setoran'?row.kredit:row.debit;
    const dir=kind==='savings'?direction(row):'';
    const amount=el('strong','rp-history-amount'+(dir==='in'?' is-in':dir==='out'?' is-out':'')+(canceled?' is-canceled':''),raw!==null&&raw!==undefined&&Number.isFinite(Number(raw))?(dir==='in'?'+':dir==='out'?'−':'')+money(Math.abs(Number(raw))):'—');
    item.append(detail,amount);list.append(item);
   }
   if(selected.length>limit)more.append(btn('Tampilkan berikutnya',()=>{limit+=20;render()},'rp-button'));
  }
  filter.onchange=year.onchange=()=>{limit=20;render()};render();
 }catch(e){if(request!==historySerial||owner!==account||sheet.hidden)return;body.replaceChildren(el('p','rp-empty',e.message||'Riwayat belum dapat dimuat.'),btn('Coba lagi',()=>showHistory(kind,trigger,getSavings),'rp-button'))}
}
doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&historySheet&&!historySheet.hidden){e.preventDefault();closeHistory()}});
doc.addEventListener('click',e=>{if(historySheet&&!historySheet.hidden&&e.target?.closest?.('#f4-direct-dock'))closeHistory(false)},true);
__f4.cleanup(()=>{closeHistory(false);historySheet?.remove();historySheet=null;win.F4MobileSheets?.refresh?.()});


/* Resident transparency: read-only projections of the same posted journal as the homepage. */
const cashMonths=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const cashMonthKey=(year,index)=>year+'-'+String(index+1).padStart(2,'0');
const netCash=r=>r.debit-r.kredit;
function cashRows(data){
 const list=data?.data?.rows;
 if(!Array.isArray(list)||list.length!==data.data.jumlahTransaksi||list.some(r=>!r||!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(r.tanggal)||![r.debit,r.kredit].every(n=>Number.isSafeInteger(n)&&n>=0)||((r.debit>0)===(r.kredit>0))))throw Error('Jurnal kas lengkap belum tersedia.');
 return list.slice().sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
}
function cashStats(rows,year,month){
 const all=year==='all';
 const start=year+'-'+(month||'01'),end=year+'-'+(month||'12');
 const selected=all?rows.slice():rows.filter(r=>r.tanggal.slice(0,7)>=start&&r.tanggal.slice(0,7)<=end);
 const opening=all?0:rows.filter(r=>r.tanggal.slice(0,7)<start).reduce((s,r)=>s+netCash(r),0);
 const incoming=selected.reduce((s,r)=>s+r.debit,0),outgoing=selected.reduce((s,r)=>s+r.kredit,0);
 const closing=opening+incoming-outgoing;
 const years=[...new Set([today().slice(0,4),...rows.map(r=>r.tanggal.slice(0,4))])].sort();
 const first=Number(years[0]),last=Number(years.at(-1));
 const buckets=all?Array.from({length:last-first+1},(_,i)=>({key:String(first+i),label:String(first+i),incoming:0,outgoing:0,closing:0})):Array.from({length:12},(_,i)=>({key:cashMonthKey(year,i),label:cashMonths[i],incoming:0,outgoing:0,closing:0}));
 let running=all?0:rows.filter(r=>r.tanggal<year+'-01-01').reduce((s,r)=>s+netCash(r),0);
 const byKey=new Map(buckets.map(b=>[b.key,b]));
 for(const r of rows){const b=byKey.get(r.tanggal.slice(0,all?4:7));if(b){b.incoming+=r.debit;b.outgoing+=r.kredit}}
 for(const b of buckets){running+=b.incoming-b.outgoing;b.closing=running}
 const categories=new Map();
 for(const r of selected){if(r.kredit){const k=String(r.kategori||'Tanpa kategori').trim()||'Tanpa kategori';categories.set(k,(categories.get(k)||0)+r.kredit)}}
 return {selected,opening,incoming,outgoing,closing,buckets,categories:[...categories.entries()].sort((a,b)=>b[1]-a[1])};
}
const cashCompact=n=>new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(n);
const cashEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cashNote=r=>{
 const note=String(r.keterangan||r.kategori||'Transaksi kas').trim();
 const fine=note.match(/^Denda Gorol\s+([A-Za-z]+)(?:\s+(20\d{2}))?/i),counts=[...note.matchAll(/\b(\d+)\s*(?:pembayaran|warga|orang)\b/gi)];
 if(fine&&counts.length&&Number(counts.at(-1)[1])>0)return 'Denda Gorol '+fine[1]+' '+(fine[2]||r.tanggal.slice(0,4))+' • '+counts.at(-1)[1]+' warga';
 return note.replace(/(\s*•\s*\d+\s+pembayaran)\1\s*$/i,'$1');
};
function financeHeading(view){
 const heading=el('div','rp-heading');heading.classList.add('rp-module-heading');heading.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8V6a2 2 0 0 1 2-2h12"/><path d="M21 11h-5a3 3 0 0 0 0 6h5M16 14h.01"/></svg>');heading.append(el('h1','','Keuangan'));
 const tabs=el('div','rp-finance-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Jenis keuangan');
 for(const [key,label] of [['environment','Lingkungan'],['personal','Pribadi']]){
  const b=btn(label,()=>{if(key!==currentView)void load(key)},'rp-tab');b.dataset.financeView=key;b.setAttribute('aria-pressed',String(key===view));tabs.append(b);
 }
 const header=el('div','rp-finance-header');header.append(heading,tabs);root.append(header);
}
function financeCard(title){
 const card=el('section','rp-card rp-finance-card');card.append(el('h2','',title));return card;
}
function cashMetric(label,value,cls=''){
 const item=el('div','rp-cash-metric '+cls);item.append(el('small','',label),el('strong','',money(value)));return item;
}
function programMetric(label,value,cls=''){
 const m=el('div','rp-program-metric '+cls);m.append(el('small','',label),el('strong','',value));return m;
}
const programMoney=v=>Number.isSafeInteger(v)?money(v):'—';
function programMeter(label,value,total,color=''){
 const box=el('div','rp-program-meter '+color),head=el('div','rp-program-meter-head');
 const valid=Number.isFinite(value)&&Number.isFinite(total)&&total>0&&value>=0;
 const pct=valid?Math.round(value/total*100):null;
 head.append(el('span','',label),el('strong','',pct===null?'—':pct.toLocaleString('id-ID')+'%'));box.append(head);
 if(valid){const track=el('div','rp-program-track'),fill=el('span');fill.style.width=Math.min(100,Math.max(0,pct))+'%';track.append(fill);track.setAttribute('role','progressbar');track.setAttribute('aria-label',label);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(Math.min(100,pct)));box.append(track)}
 return box;
}
function programDetails(title,rows,note=''){
 const d=el('details','rp-program-disclosure'),head=el('summary','rp-program-disclosure-head');head.append(el('span','',title));head.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');d.append(head);
 const body=el('div','rp-program-detail-body'),grid=el('div','rp-program-detail-grid');for(const [label,value] of rows)grid.append(programMetric(label,programMoney(value)));if(rows.length)body.append(grid);
 if(note)body.append(el('p','rp-finance-caption',note));d.append(body);return d;
}
function programPair(...metrics){const grid=el('div','rp-program-pair');grid.append(...metrics);return grid}
function programDistribution(total){
 const box=el('div','rp-program-distribution');
 const parts=[['Untuk tabungan warga',total.hakWarga-(total.bankLossRp||0),'#159b69'],['Kas lingkungan',total.kasLorong,'#6550dd'],['Operasional',total.operasional,'#0e9dcc'],['Cadangan',total.cadangan,'#f4a622']];
 const sum=parts.reduce((a,p)=>a+p[1],0),circ=2*Math.PI*50.3;
 const graph=el('div','rp-program-donut'),legend=el('div','rp-program-distribution-legend');
 let offset=0;
 let svg='<svg viewBox="0 0 116 116" role="img" aria-label="'+cashEsc(sum>0?'Diagram alokasi penerimaan penjualan':'Belum ada penerimaan penjualan')+'" xmlns="http://www.w3.org/2000/svg"><circle cx="58" cy="58" r="50.3" fill="none" stroke="#e8ebf1" stroke-width="13"/>';
 for(const [label,value,color] of parts){
  if(sum>0&&value>0){const length=circ*value/sum;svg+='<circle cx="58" cy="58" r="50.3" fill="none" stroke="'+color+'" stroke-width="13" stroke-dasharray="'+length+' '+(circ-length)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 58 58)"><title>'+cashEsc(label+' '+money(value))+'</title></circle>';offset+=length}
  const row=el('div','rp-program-distribution-row'),dot=el('span','rp-finance-dot'),info=el('div');dot.style.backgroundColor=color;info.append(el('span','',label),el('small','',sum>0?(value/sum*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':'—'));row.append(dot,info,el('strong','',money(value)));legend.append(row)
 }
 graph.innerHTML=svg+'</svg>';
 const center=el('div','rp-program-donut-center');center.append(el('strong','',cashCompact(sum)),el('small','','Penerimaan'));graph.append(center);box.append(graph,legend);
 return box;
}
function cashChart(title,buckets,line,year,month){
 const annual=year==='all';
 const range=annual?(buckets[0].label===buckets.at(-1).label?buckets[0].label:buckets[0].label+'–'+buckets.at(-1).label):year;
 const card=financeCard(title);card.append(el('p','rp-finance-caption',(annual?'Per tahun · ':'Per bulan · ')+range+(month&&!annual?' · Bulan dipilih disorot':'')));
 const W=360,H=183,left=43,right=8,top=12,bottom=29,plotW=W-left-right,plotH=H-top-bottom;
 const actual=annual?buckets:buckets.filter(b=>b.key<=today().slice(0,7));
 const values=line?actual.map(b=>b.closing):actual.flatMap(b=>[b.incoming,b.outgoing]);
 const min=Math.min(0,...values),max=Math.max(0,...values),span=max-min||1;
 const step=plotW/Math.max(1,buckets.length);
 const y=v=>top+(max-v)/span*plotH,x=i=>left+(i+.5)*step;
 const zero=y(0),barWidth=Math.min(annual?24:8,step*.34),barOffset=barWidth*.62;
 let svg='<svg class="rp-finance-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+cashEsc(title+' '+range)+'" xmlns="http://www.w3.org/2000/svg">';
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,py=y(v);svg+='<path d="M'+left+' '+py+'H'+(W-right)+'" stroke="#e4e8f0" stroke-dasharray="3 3"/><text x="'+(left-5)+'" y="'+(py+3)+'" text-anchor="end" fill="#64748b" font-size="9">'+cashEsc(cashCompact(v))+'</text>'}
 if(month&&!annual){const i=Number(month)-1;svg+='<rect x="'+(x(i)-step/2)+'" y="'+top+'" width="'+step+'" height="'+plotH+'" rx="3" fill="#eeebff"/>'}
 if(line){
  const points=actual.map((b,i)=>x(i)+','+y(b.closing)).join(' ');
  svg+='<polyline points="'+points+'" fill="none" stroke="#6550dd" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  actual.forEach((b,i)=>{svg+='<circle cx="'+x(i)+'" cy="'+y(b.closing)+'" r="3" fill="#6550dd"><title>'+cashEsc(b.label+' '+money(b.closing))+'</title></circle>'});
 }else{
  actual.forEach((b,i)=>{for(const [v,offset,color,label] of [[b.incoming,-barOffset,'#169b62','Kas masuk'],[b.outgoing,barOffset,'#e65462','Kas keluar']]){svg+='<rect x="'+(x(i)+offset-barWidth/2)+'" y="'+Math.min(y(v),zero)+'" width="'+barWidth+'" height="'+Math.abs(zero-y(v))+'" rx="1.5" fill="'+color+'"><title>'+cashEsc(b.label+' · '+label+' '+money(v))+'</title></rect>'}});
 }
 const labelStep=annual?Math.max(1,Math.ceil(buckets.length/9)):1;
 buckets.forEach((b,i)=>{if(i%labelStep===0||i===buckets.length-1&&i%labelStep>=labelStep/2)svg+='<text x="'+x(i)+'" y="'+(H-10)+'" text-anchor="middle" fill="#64748b" font-size="9">'+b.label+'</text>'});
 const graph=el('div');graph.innerHTML=svg+'</svg>';card.append(graph);
 const legend=el('div','rp-finance-legend');
 for(const [label,cls] of line?[['Saldo akhir','is-balance']]:[['Kas masuk','is-in'],['Kas keluar','is-out']]){const node=el('span',cls,label);legend.append(node)}
 card.append(legend);return card;
}
function cashPage(rows,requested,size=8){
 const pages=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pages,Math.max(1,requested));
 const start=(page-1)*size,end=Math.min(start+size,rows.length);
 return {page,pages,start,end,rows:rows.slice(start,end),total:rows.length};
}
function cashComposition(stats){
 const card=financeCard('Komposisi Pengeluaran');
 if(!stats.outgoing){card.append(el('p','rp-empty','Belum ada pengeluaran pada periode ini.'));return card}
 const colors=['#6550dd','#16a36a','#09a6cf','#f4a622','#e65462','#3483dc','#8b56bb'];
 const wrap=el('div','rp-finance-composition'),graph=el('div','rp-finance-donut'),legend=el('div','rp-finance-category-list');
 const categories=stats.categories.length>6?[...stats.categories.slice(0,6),['Lainnya',stats.categories.slice(6).reduce((sum,c)=>sum+c[1],0)]]:stats.categories;
 const C=2*Math.PI*50.3;let offset=0;
 let svg='<svg viewBox="0 0 116 116" role="img" aria-label="Komposisi pengeluaran" xmlns="http://www.w3.org/2000/svg"><circle cx="58" cy="58" r="50.3" fill="none" stroke="#edf0f5" stroke-width="13"/>';
 categories.forEach(([name,value],i)=>{const length=value/stats.outgoing*C;
  svg+='<circle cx="58" cy="58" r="50.3" fill="none" stroke="'+colors[i]+'" stroke-width="13" stroke-dasharray="'+length+' '+(C-length)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 58 58)"><title>'+cashEsc(name+' '+money(value))+'</title></circle>';offset+=length;
  const row=el('div','rp-finance-category'),dot=el('span','rp-finance-dot'),info=el('div'),amount=el('strong','',money(value));dot.style.backgroundColor=colors[i];info.append(el('span','',name),el('small','',(100*value/stats.outgoing).toLocaleString('id-ID',{maximumFractionDigits:1})+'%'));row.append(dot,info,amount);legend.append(row);
 });
 graph.innerHTML=svg+'<text x="58" y="54" text-anchor="middle" fill="#27334d" font-size="12" font-weight="750">'+cashEsc(cashCompact(stats.outgoing))+'</text><text x="58" y="68" text-anchor="middle" fill="#64748b" font-size="9">Total keluar</text></svg>';
 wrap.append(graph,legend);card.append(wrap);return card;
}
function cashExport(stats,period){
 const title='Laporan Kas Lorong · '+period;
 const rows=stats.selected.slice().reverse().map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+cashEsc(shortDate(r.tanggal))+'</td><td>'+cashEsc(cashNote(r))+'</td><td class="num">'+(r.debit?cashEsc(money(r.debit)):'—')+'</td><td class="num">'+(r.kredit?cashEsc(money(r.kredit)):'—')+'</td></tr>').join('')||'<tr><td colspan="5">Tidak ada transaksi.</td></tr>';
 const summary=[['Saldo sebelum periode',stats.opening],['Kas masuk',stats.incoming],['Kas keluar',stats.outgoing],['Saldo akhir',stats.closing]].map(([label,v])=>'<div class="metric"><small>'+label+'</small><strong>'+cashEsc(money(v))+'</strong></div>').join('');
 const html='<!doctype html><html><head><meta charset="utf-8"><title>'+cashEsc(title)+'</title><style>@page{size:A4 portrait;margin:12mm}body{font:12px/1.45 Arial,sans-serif;color:#27334d}h1{font-size:19px;margin:0;color:#5145cd}p{margin:4px 0 12px}.summary{display:flex;gap:6px;margin:12px 0}.metric{flex:1;border:1px solid #ddd;padding:8px}.metric small,.metric strong{display:block}.metric strong{font-size:13px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:6px 5px;text-align:left}th{background:#ede9fe}.num{text-align:right;white-space:nowrap}small{color:#64748b}</style></head><body><h1>LAPORAN KEUANGAN KAS LORONG FLAMBOYAN 4</h1><p>RT 001 RW 026 · Pesona Kahuripan 2<br>'+cashEsc(period)+'</p><div class="summary">'+summary+'</div><h2>Rincian transaksi</h2><table><thead><tr><th>No</th><th>Tanggal</th><th>Keterangan</th><th>Masuk</th><th>Keluar</th></tr></thead><tbody>'+rows+'</tbody></table><p><small>Sumber: jurnal kas aktif Pembukuan Flamboyan 4. Saldo awal serah terima mengikuti pencatatan jurnal. Diunduh '+cashEsc(dateLabel(today()))+'.</small></p></body></html>';
 if(win.F4Pdf?.openHTML)void win.F4Pdf.openHTML(html,{title,format:'a4',orientation:'portrait'});else ((message)=>void import('/portal-live/site-dialog.js?v=20261222-finance-polish-v2').then(m=>m.notify(message)))('Fitur PDF belum siap. Muat ulang halaman.');
}

// Jersey has its own D1 order tables, not the generic project_order module.
// Match the existing Portal Utama payment rules: explicit receipts first,
// then full payment or a stated DP amount. Never guess a percentage.
function jerseyFinance(data){
 const groups=['jerseyBapak','jerseyIbu','jerseyAnak'];
 if(!groups.every(k=>Array.isArray(data[k])))return null;
 if(groups.some(k=>data[k].length>=200))return null; // source has a 200-row cap
 const rows=groups.flatMap(k=>data[k]);
 if(!rows.length)return null; // source errors can also return empty arrays
 const result={orders:rows.length,groups:{bapak:data.jerseyBapak.length,ibu:data.jerseyIbu.length,anak:data.jerseyAnak.length},tagihan:0,paid:0,remaining:0,credit:0,unknown:0};
 for(const r of rows){
  const price=Number(r.nominal_rp);
  if(!Number.isSafeInteger(price)||price<0||r.nominal_rp==null)return null;
  const status=String(r.payment_status||'').toLowerCase();
  const tags=[...String(r.method||'').matchAll(/\[F4BAYAR:(\d{1,12})\]/g)];
  let paid=0;
  if(tags.length)paid=Number(tags.at(-1)[1]);
  else if(status.includes('lunas')&&!/belum\s+lunas/.test(status))paid=price;
  else if(/dp|cicil/.test(status)){
   const m=status.match(/(?:rp\s*)?(\d[\d.,]*)/i);
   // A percentage is not a receipt amount.
   if(!m||/^\s*%/.test(status.slice(m.index+m[0].length))){result.unknown++;continue}
   paid=Number(m[1].replace(/[.,]/g,''));if(paid>0&&paid<1000)paid*=1000;
  }
  if(!Number.isSafeInteger(paid)||paid<0)return null;
  result.tagihan+=price;result.paid+=paid;result.remaining+=Math.max(0,price-paid);result.credit+=Math.max(0,paid-price);
 }
 return result.unknown?null:result;
}
const bankReportFields=['hasilPenjualan','hakWarga','kasLorong','operasional','cadangan','pengeluaran','pendingCount','pendingEstimateRp','batch'];
function bankReportTotals(report,period=''){
 if(!report||!Array.isArray(report.bulanan))return null;
 const rows=report.bulanan.filter(r=>!period||r.periode===period);
 if(!rows.length&&period)return null;
 const aggregate=report.ringkasan;
 if(!period&&aggregate&&bankReportFields.every(k=>Number.isSafeInteger(aggregate[k])&&aggregate[k]>=0)&&Number.isFinite(aggregate.pendingWeightKg)&&aggregate.pendingWeightKg>=0)return aggregate;
 if(!rows.length||!rows.every(r=>bankReportFields.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&Number.isFinite(r.pendingWeightKg)&&r.pendingWeightKg>=0))return null;
 return {...Object.fromEntries([...bankReportFields,'pendingWeightKg'].map(k=>[k,rows.reduce((sum,r)=>sum+r[k],0)])),bankLossRp:rows.reduce((sum,r)=>sum+Number(r.bankLossRp||0),0)};
}

async function loadEnvironment(seq){
 const cash=el('div','rp-environment'),bank=financeCard('Keuangan Bank Sampah'),projects=financeCard('Pendanaan Projek');
 // Desktop: one aligned analysis row, followed by one aligned program row.
 const analysis=el('div','rp-cash-analysis'),programs=el('div','rp-finance-programs');
 const analysisStack=el('div','rp-cash-analysis-stack'),ledgerSlot=el('div','rp-cash-ledger-slot');
 analysis.append(analysisStack,ledgerSlot);programs.append(bank,projects);financeBody.append(cash,analysis,programs);
 const active=()=>seq===serial&&!!account;
 cash.append(el('p','rp-empty','Memuat jurnal kas lorong…'));bank.append(el('p','rp-empty','Memuat keuangan Bank Sampah…'));projects.append(el('p','rp-empty','Memuat pendanaan projek…'));
 async function loadCash(){
  cash.replaceChildren(el('p','rp-empty','Memuat jurnal kas lorong…'));
  analysisStack.replaceChildren();ledgerSlot.replaceChildren();
  try{
   const rows=cashRows(await read('/api/v2/public/portal/cash'));if(!active())return;
   cash.replaceChildren();
   const toolbar=el('div','rp-finance-toolbar'),heading=el('div'),filters=el('div','rp-finance-filters'),year=el('select','rp-history-filter'),month=el('select','rp-history-filter');
   heading.append(el('h2','','Laporan Kas Lorong'));
   const source=el('p','rp-finance-caption rp-cash-source','Sumber: Pembukuan · '+(rows.length?'Transaksi terakhir '+shortDate(rows[0].tanggal):'Belum ada transaksi'));
   year.setAttribute('aria-label','Tahun laporan');month.setAttribute('aria-label','Bulan laporan');
   const option=(s,v,label)=>{const o=el('option','',label);o.value=v;s.append(o)};
   const current=today().slice(0,4);option(year,'all','Semua tahun');for(const y of [...new Set([current,...rows.map(r=>r.tanggal.slice(0,4))])].sort().reverse())option(year,y,y);
   year.value=current;option(month,'','Setahun');cashMonths.forEach((_,i)=>option(month,String(i+1).padStart(2,'0'),new Date(Date.UTC(2000,i,1)).toLocaleDateString('id-ID',{month:'long',timeZone:'UTC'})));
   filters.append(month,year);toolbar.append(heading,filters);cash.append(toolbar);
   const report=el('div','rp-environment');cash.append(report);
   let stagedCash=false;
   function render(){
    const annual=year.value==='all';month.hidden=annual;month.disabled=annual;
    const selectedMonth=annual?'':month.value,stats=cashStats(rows,year.value,selectedMonth),period=annual?'Semua tahun':selectedMonth?month.options[month.selectedIndex].text+' '+year.value:'Tahun '+year.value;
    report.replaceChildren();analysisStack.replaceChildren();ledgerSlot.replaceChildren();
    const summary=el('section','rp-cash-report-hero'),head=el('div','rp-between'),main=el('div','rp-cash-main-value');
    main.append(el('small','','Saldo akhir · '+period),el('strong','',money(stats.closing)));
    const pdf=btn('PDF',()=>cashExport(stats,period),'rp-cash-pdf');pdf.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>');pdf.setAttribute('aria-label','Unduh laporan kas PDF');
    head.append(main,pdf);summary.append(head);
    const metrics=el('div','rp-cash-metrics');metrics.append(cashMetric('Saldo sebelumnya',stats.opening),cashMetric('Kas masuk',stats.incoming),cashMetric('Kas keluar',stats.outgoing));summary.append(metrics);report.append(summary,source);
    const graphs=el('div','rp-finance-graphs');graphs.append(cashChart('Kas Masuk & Keluar',stats.buckets,false,year.value,selectedMonth),cashChart('Perkembangan Saldo',stats.buckets,true,year.value,selectedMonth));report.append(graphs);
    const monthly=el('details','rp-card rp-finance-monthly'),monthlyTitle=el('summary','',annual?'Rincian angka grafik per tahun':'Rincian angka grafik per bulan');monthly.append(monthlyTitle);
    const table=el('table'),thead=el('thead'),header=el('tr');for(const label of [annual?'Tahun':'Bulan','Masuk','Keluar','Saldo akhir'])header.append(el('th','',label));thead.append(header);table.append(thead);const body=el('tbody');for(const b of stats.buckets.filter(b=>annual||b.key<=today().slice(0,7))){const tr=el('tr');for(const value of [b.label,money(b.incoming),money(b.outgoing),money(b.closing)])tr.append(el('td','',value));body.append(tr)}table.append(body);monthly.append(table);
    analysisStack.append(monthly,cashComposition(stats));
    const detail=financeCard('Rincian Transaksi'),controls=el('div','rp-finance-filters rp-finance-transaction-filters'),direction=el('select','rp-history-filter'),search=el('input','rp-history-filter');
    direction.setAttribute('aria-label','Jenis transaksi');direction.dataset.f4IconFilter='1';direction.dataset.f4PickerMinWidth='164';option(direction,'all','Semua transaksi');option(direction,'in','Kas masuk');option(direction,'out','Kas keluar');
    search.type='search';search.placeholder='Cari keterangan…';search.setAttribute('aria-label','Cari transaksi');
    controls.append(search,direction);detail.append(el('p','rp-finance-caption',period+' · Pengelompokan iuran mengikuti jurnal asli.'),controls);
    const list=el('div','rp-finance-ledger'),pager=el('nav','rp-finance-pager'),count=el('span','rp-finance-page-count'),buttons=el('div','rp-finance-page-buttons'),pageLabel=el('span','rp-finance-page-label');
    pager.setAttribute('aria-label','Halaman transaksi');count.setAttribute('aria-live','polite');
    let page=1;
    const prev=btn('',()=>{page--;paint()},'rp-small'),next=btn('',()=>{page++;paint()},'rp-small');
    prev.setAttribute('aria-label','Halaman sebelumnya');next.setAttribute('aria-label','Halaman berikutnya');
    prev.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
    next.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
    buttons.append(prev,pageLabel,next);pager.append(count,buttons);detail.append(list,pager);
    function paint(){
     list.replaceChildren();
     const q=search.value.trim().toLowerCase(),matching=stats.selected.filter(r=>(direction.value==='all'||(direction.value==='in'?r.debit>0:r.kredit>0))&&(!q||(cashNote(r)+' '+r.kategori+' '+r.tanggal).toLowerCase().includes(q)));
     const result=cashPage(matching,page);page=result.page;
     count.textContent=result.total?(result.start+1)+'–'+result.end+' dari '+result.total+' transaksi':'0 transaksi';
     pageLabel.textContent=page+' / '+result.pages;prev.disabled=page<=1;next.disabled=page>=result.pages;
     if(!matching.length){list.append(el('p','rp-empty','Tidak ada transaksi pada pilihan ini.'));return}
     result.rows.forEach(r=>{const row=el('div','rp-history-row'),text=el('div','rp-history-detail');text.append(el('strong','',cashNote(r)),el('small','',shortDate(r.tanggal)+(r.kategori?' · '+r.kategori:'')));row.append(text,el('strong','rp-history-amount '+(r.debit?'is-in':'is-out'),(r.debit?'+':'−')+money(r.debit||r.kredit)));list.append(row)});
    }
    search.oninput=direction.onchange=()=>{page=1;paint()};paint();ledgerSlot.append(detail);
    if(!stagedCash){stagedCash=true;financeEnter(toolbar,summary,source,...graphs.children,...analysisStack.children,detail)}
   }
   year.onchange=month.onchange=render;render();
  }catch(e){if(active()){analysisStack.replaceChildren();ledgerSlot.replaceChildren();cash.replaceChildren(el('p','rp-empty',e.message||'Laporan kas belum dapat dimuat.'),btn('Coba lagi',loadCash,'rp-small'))}}
 }
 void loadCash();
 async function loadBank(){
  bank.replaceChildren(el('h2','','Keuangan Bank Sampah'),el('p','rp-empty','Memuat keuangan Bank Sampah…'));
  const results=await Promise.allSettled([read('/api/v2/bank/finance-summary'),read('/api/v2/public/bank/report')]);if(!active())return;
  const bankHead=el('div','rp-program-section-head');bankHead.append(el('h2','','Keuangan Bank Sampah'));const bankLink=link('Buka portal','/bank-sampah/','rp-program-link');bankLink.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>');bankHead.append(bankLink);bank.replaceChildren(bankHead);
  const summary=results[0].status==='fulfilled'?results[0].value:null,report=results[1].status==='fulfilled'?results[1].value:null;
  if(summary&&[summary.totalPenjualanRp,summary.totalTabunganWargaRp,summary.kasBankSampahRp].every(Number.isSafeInteger)){
   const hero=el('div','rp-program-hero rp-program-bank-hero');
   hero.append(programMetric('Total penjualan disahkan',money(summary.totalPenjualanRp),'rp-program-primary'),programPair(programMetric('Tabungan warga',money(summary.totalTabunganWargaRp)),programMetric('Kas Bank Sampah',money(summary.kasBankSampahRp))));bank.append(hero);
  }else bank.append(el('p','rp-empty','Ringkasan saldo Bank Sampah belum tersedia.'));
  if(bankReportTotals(report)){
   const filter=el('select','rp-history-filter');filter.setAttribute('aria-label','Periode laporan Bank Sampah');
   const all=el('option','','Semua periode');all.value='';filter.append(all);
   for(const m of report.bulanan){const o=el('option','',monthLabel(m.periode));o.value=m.periode;filter.append(o)}
   const top=el('div','rp-finance-toolbar rp-program-period');top.append(el('h3','','Aktivitas keuangan'),filter);bank.append(top);
   const detail=el('div','rp-finance-program-detail');bank.append(detail);
   function paint(){
    const total=bankReportTotals(report,filter.value);detail.replaceChildren();
    if(!total){detail.append(el('p','rp-empty','Data periode belum tersedia.'));return}
    const pending=el('section','rp-program-pending');
    const pendingHead=el('div','rp-program-pending-head'),pendingIcon=el('span','rp-program-status-icon');pendingIcon.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';pendingHead.append(pendingIcon,el('h3','','Menunggu penjualan'),el('span','rp-program-status','Tercatat'));pending.append(pendingHead);
    const pendingValues=el('div','rp-program-pending-values');pendingValues.append(programMetric('Nilai setoran',money(total.pendingEstimateRp),'rp-program-primary'),programPair(programMetric('Berat',total.pendingWeightKg.toLocaleString('id-ID',{maximumFractionDigits:3})+' kg'),programMetric('Setoran',String(total.pendingCount))));pending.append(pendingValues);detail.append(pending);
    if(!filter.value&&summary&&Number.isSafeInteger(summary.totalPenjualanRp)&&summary.totalPenjualanRp!==total.hasilPenjualan){
     detail.append(el('p','rp-empty','Ringkasan penjualan dan rekap penerimaan penjualan belum sesuai. Rincian ditahan sampai diperiksa.'));return;
    }
    const sales=el('section','rp-program-sales');
    const salesHead=el('div','rp-program-sales-head');salesHead.append(el('h3','','Hasil penjualan'),el('strong','rp-program-sales-amount',money(total.hasilPenjualan)));sales.append(salesHead);
    sales.append(el('h4','rp-program-chart-title','Alokasi penerimaan'),programDistribution(total));
    if(total.bankLossRp>0)sales.append(programMetric('Selisih ditanggung Bank Sampah',money(total.bankLossRp)));
    if(total.batch===0)sales.append(el('p','rp-program-empty','Belum ada penjualan disahkan. Diagram terisi otomatis setelah pengesahan.'));
    sales.append(programDetails('Rincian pengeluaran',[['Pengeluaran',total.pengeluaran]],'Tabungan tercatat sejak timbang. Pencairan mengikuti penjualan.'));detail.append(sales);
   }
   filter.onchange=paint;paint();
  }else bank.append(el('p','rp-empty','Laporan penjualan belum dapat dimuat.'));
  if(!summary||!bankReportTotals(report))bank.append(btn('Muat ulang Bank Sampah',loadBank,'rp-small'));
  financeEnter(bank);
 }
 void loadBank();
 async function loadProjects(){
  projects.replaceChildren(el('h2','','Pendanaan Projek'),el('p','rp-empty','Memuat pendanaan projek…'));
  try{
   const [data,treasury]=await Promise.all([read('/api/v2/public/portal'),read('/api/v2/portal/jersey-finance').catch(()=>null)]);if(!active())return;if(!Array.isArray(data.projects))throw Error('Data projek belum tersedia.');
   projects.replaceChildren(el('h2','','Pendanaan Projek'));
   const funded=data.projects.filter(p=>['pesanan','penggalangan','kas'].includes(p.project_kind)&&p.ringkasan);
   if(!funded.length)projects.append(el('p','rp-empty','Belum ada projek dengan ringkasan pendanaan.'));
   for(const p of funded){const r=p.ringkasan,item=el('div','rp-finance-project'),target=p.project_kind==='pesanan'?r.totalTagihanRp:p.fund_target_rp;
    item.append(el('strong','',p.title||'Projek'));
    const projectKey=String(p.linked_key||'').toLowerCase(),projectTitle=String(p.title||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    if(projectKey==='jersey'||['jersey','pemesananjersey'].includes(projectTitle)){
     const jersey=jerseyFinance(data);
     if(!jersey){item.append(el('p','rp-finance-caption','Rekap pembayaran Jersey belum lengkap atau belum tersedia.'));projects.append(item);continue}
     const hero=el('div','rp-program-project-hero');
     hero.append(programMetric('Dana masuk dari pemesan',money(jersey.paid),'rp-program-primary'));
     hero.append(programMeter('Pembayaran tagihan',Math.max(0,jersey.tagihan-jersey.remaining),jersey.tagihan));
     hero.append(programPair(programMetric('Total tagihan',money(jersey.tagihan)),programMetric('Sisa tagihan',money(jersey.remaining),'is-out')));item.append(hero);
     const orders=el('div','rp-program-orders'),head=el('div','rp-program-meter-head');head.append(el('span','','Jumlah pesanan'),el('strong','',jersey.orders+' pesanan'));orders.append(head);
     const groups=el('div','rp-program-order-grid'),track=el('div','rp-program-segments');
     for(const [key,label,color] of [['bapak','Bapak-bapak','#2451B8'],['ibu','Ibu-ibu','#16a36a'],['anak','Anak-anak','#09a6cf']]){
      const metric=programMetric(label,String(jersey.groups[key]));const dot=el('span','rp-finance-dot');dot.style.backgroundColor=color;metric.prepend(dot);groups.append(metric);
      if(jersey.groups[key]){const seg=el('span');seg.style.flexGrow=String(jersey.groups[key]);seg.style.backgroundColor=color;seg.title=label+' '+jersey.groups[key];track.append(seg)}
     }
     track.setAttribute('role','img');track.setAttribute('aria-label','Komposisi pesanan Jersey');orders.append(track,groups);item.append(orders);
     const ledgerValid=treasury?.source==='pusat-keuangan'&&treasury.hasEntries===true&&[treasury.outgoingRp,treasury.balanceRp].every(v=>Number.isSafeInteger(v)&&v>=0);
     const ledger=el('div','rp-program-ledger');ledger.append(el('h3','','Pos Jersey · Pusat Keuangan'),programPair(programMetric('Pengeluaran',programMoney(ledgerValid?treasury.outgoingRp:null),'is-out'),programMetric('Saldo dana',programMoney(ledgerValid?treasury.balanceRp:null))));item.append(ledger);
     if(!ledgerValid)item.append(el('p','rp-finance-caption','Data Pusat Keuangan belum tersedia.'),btn('Muat ulang pendanaan',loadProjects,'rp-small'));
     else item.append(programDetails('Sumber & rincian dana',jersey.credit?[['Titipan kelebihan bayar',jersey.credit]]:[],'Pengeluaran dan saldo mengikuti jurnal pos Jersey di Pusat Keuangan, bukan selisih tagihan. Dana proyek tidak dijumlahkan dengan saldo Kas Lorong.')); 
     projects.append(item);continue;
    }
    const fields=[...(p.project_kind==='kas'&&!p.fund_source?[]:[['Dana masuk',r.danaMasukRp]]),...(p.project_kind==='kas'&&p.fund_source?[['Pengeluaran tercatat',r.danaKeluarRp]]:[]),...(Number.isSafeInteger(target)&&target>0?[[p.project_kind==='pesanan'?'Total tagihan':'Target dana',target]]:[])];
    const incoming=fields.find(([label])=>label==='Dana masuk')?.[1],hasTarget=Number.isSafeInteger(target)&&target>0;
    if(Number.isSafeInteger(incoming)){
     const hero=el('div','rp-program-project-hero');hero.append(programMetric('Dana masuk',money(incoming),'rp-program-primary'));
     if(hasTarget)hero.append(programMeter('Dana masuk / target',incoming,target));
     const secondary=fields.filter(([label])=>label!=='Dana masuk');if(secondary.length)hero.append(programPair(...secondary.map(([label,v])=>programMetric(label,programMoney(v)))));
     item.append(hero);
    }else if(fields.length)item.append(programPair(...fields.map(([label,v])=>programMetric(label,programMoney(v)))));
    if(p.project_kind==='kas'&&!p.fund_source)item.append(el('small','rp-finance-caption','Sumber dana belum dihubungkan.'));
    projects.append(item);
   }
  }catch(e){if(active())projects.replaceChildren(el('h2','','Pendanaan Projek'),el('p','rp-empty',e.message||'Data projek belum dapat dimuat.'),btn('Coba lagi',loadProjects,'rp-small'))}
  if(active())financeEnter(projects);
 }
 void loadProjects();
}

async function load(view='personal'){
 closeHistory(false);const seq=++serial;busy=true;currentView=view;
 if(!financeBody?.isConnected){root.replaceChildren();financeHeading(view);financeBody=el('div','rp-finance-body');root.append(financeBody)}
 for(const tab of root.querySelectorAll('[data-finance-view]'))tab.setAttribute('aria-pressed',String(tab.dataset.financeView===view));
 financeBody.replaceChildren();
 window.F4SharedMotion?.stage?.();
 if(view==='environment'){busy=false;void loadEnvironment(seq);return;}
 const personal=el('div','rp-personal-layout'),personalStack=el('div','rp-personal-stack');personal.append(personalStack);financeBody.append(personal);
 const bank=el('section','rp-bank');bank.innerHTML='<div class="rp-between"><h2>Tabungan Bank Sampah</h2><button type="button" class="rp-eye" aria-label="Tampilkan saldo" aria-pressed="false"></button></div><p>Total saldo belum dicairkan</p><strong class="rp-saldo" data-amount="total">Rp ••••••</strong><div class="rp-split"><div><small>Bisa dicairkan</small><b data-amount="available">Rp ••••</b></div><div><small>Menunggu penjualan</small><b data-amount="pending">Rp ••••</b></div></div>';
 const bankActions=el('div','rp-bank-actions');
 const savingsHistory=historyButton('Riwayat Tabungan',()=>showHistory('savings',savingsHistory,getSavings));
 savingsHistory.setAttribute('aria-label','Riwayat Tabungan');
 savingsHistory.lastChild.textContent='Riwayat';
 bankActions.append(link('Lihat tabungan','/bank-sampah/?halaman=pribadi','rp-bank-link'),savingsHistory);
 const reservedLine=el('div','rp-bank-reserved'),reservedAmount=el('b');
 reservedLine.append(el('span','','Dalam pengajuan'),reservedAmount);
 const bankMessage=el('div','rp-bank-message');bankMessage.setAttribute('role','status');
 const bankNotice=el('span'),retryBank=btn('Coba lagi',()=>refreshBank(),'rp-history-action');
 bankMessage.append(bankNotice,retryBank);bank.append(reservedLine,bankMessage,bankActions);personalStack.append(bank);
 let shown=false,savings=null,savingsRequest=null,reserved=null,updating=false;
 const amountOK=n=>Number.isSafeInteger(n)&&n>=0;
 const toggle=bank.querySelector('.rp-eye');
 function getSavings(){
  if(savings)return Promise.resolve(savings);
  if(!savingsRequest)savingsRequest=read('/api/member/savings').then(data=>{
   if(!amountOK(data.saldoTersediaRp))throw Error('Saldo belum tersedia.');
   if(seq===serial){savings=data;paint()}
   return data;
  }).finally(()=>{savingsRequest=null});
  return savingsRequest;
 }
 async function refreshBank(){
  if(updating||seq!==serial)return;
  updating=true;reserved=null;savings=null;paint();
  const [saved,requests]=await Promise.allSettled([getSavings(),read('/api/member/bank/payout-requests')]);
  if(seq!==serial)return;
  const items=requests.value?.items;
  if(Array.isArray(items)&&items.every(x=>x&&typeof x.status==='string')){
   const active=items.filter(x=>['diajukan','disetujui'].includes(x.status));
   if(active.every(x=>amountOK(x.amount_rp)))reserved=active.reduce((sum,x)=>sum+x.amount_rp,0);
  }
  if(saved.status==='rejected')savings=null;
  updating=false;paint();
 }
 function paint(){
  toggle.innerHTML=eye(shown);
  toggle.setAttribute('aria-pressed',String(shown));
  toggle.setAttribute('aria-label',shown?'Sembunyikan saldo':'Tampilkan saldo');
  const settled=savings?.saldoTersediaRp,pending=window.F4BankPendingEstimate(savings);
  const total=amountOK(settled)&&amountOK(pending)?settled+pending:null;
  const available=amountOK(settled)&&amountOK(reserved)?Math.max(0,settled-reserved):null;
  const label=value=>shown?(amountOK(value)?money(value):'—'):'Rp ••••';
  for(const [key,v] of Object.entries({total,available,pending}))bank.querySelector('[data-amount="'+key+'"]').textContent=label(v);
  reservedLine.hidden=!(amountOK(reserved)&&reserved>0);
  reservedAmount.textContent=label(reserved);
  const problem=!amountOK(settled)?'Saldo belum dapat dimuat.':!amountOK(total)?'Saldo tabungan belum tersedia.':
   !amountOK(available)?'Status pencairan belum dapat diperiksa.':'';
  bankMessage.hidden=updating||!problem;
  bankNotice.textContent=updating?'':problem;
  retryBank.disabled=updating;
 }
 toggle.onclick=()=>{shown=!shown;paint()};
 void refreshBank();
 const dues=el('section','rp-card rp-dues-card'),top=el('div','rp-between'),period=el('input','rp-month');period.type='month';period.dataset.f4CompactMonth='1';period.value=today().slice(0,7);period.setAttribute('aria-label','Periode kewajiban');top.append(el('h2','','Rincian Kewajiban'),period);dues.append(top);const dueBody=el('div');dues.append(dueBody);
 // A standalone receipt, using the visual hierarchy of Portal Utama / Kas Saya.
 const receipt=el('section','rp-receipt');receipt.setAttribute('aria-label','Status Pembayaran');
 const receiptHead=el('div','rp-receipt-head'),receiptTitle=el('div'),receiptPeriod=el('p'),receiptIcon=el('span','rp-receipt-icon');
 const receiptSvg=paid=>'<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paid?'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>':'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>')+'</svg>';
 receiptIcon.innerHTML=receiptSvg(false);receiptTitle.append(el('span','rp-receipt-brand','FLAMBOYAN 4'),el('h2','','Status Pembayaran'),receiptPeriod);receiptHead.append(receiptTitle,receiptIcon);
 const receiptBody=el('div','rp-receipt-body'),band=el('div','rp-receipt-band'),badge=el('strong','','Memeriksa…');badge.setAttribute('role','status');band.append(el('span','','Status'),badge);receipt.append(receiptHead,receiptBody,band);const paymentHistory=historyButton('Riwayat Pembayaran',()=>showHistory('payments',paymentHistory));receipt.append(paymentHistory);personalStack.append(dues);personal.append(receipt);
 function renderReceipt(data,state){
  const month=data?.period||period.value;
  receiptPeriod.textContent=/^\d{4}-\d{2}$/.test(month)?new Date(month+'-01T00:00:00Z').toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}):'Bulan berjalan';
  receiptBody.replaceChildren();band.className='rp-receipt-band';badge.textContent=state||'Belum tersedia';receiptIcon.innerHTML=receiptSvg(false);
  if(!data){receiptBody.append(el('p','rp-empty',state==='Memeriksa…'?'Memeriksa pembayaran…':'Status pembayaran belum dapat diperiksa.'));return}
  const due=data.totalWajibRp,paid=data.totalTerbayarRp,remaining=data.totalSisaRp;
  if(![due,paid,remaining].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0)){receiptBody.append(el('p','rp-empty','Status pembayaran belum dapat diperiksa.'));return}
  const total=el('div','rp-receipt-total');total.append(el('span','','TOTAL DIBAYAR'),el('strong','',money(paid)));receiptBody.append(total);
  if(due===0){badge.textContent='TANPA TAGIHAN';receiptBody.append(el('p','rp-empty','Tidak ada kewajiban rutin untuk bulan ini.'))}
  else if(remaining===0){badge.textContent='LUNAS';band.classList.add('paid');receiptIcon.innerHTML=receiptSvg(true)}
  else if(paid===0){badge.textContent='BELUM BAYAR';band.classList.add('unpaid');receiptBody.append(el('p','rp-empty','Belum ada pembayaran yang tercatat.'))}
  else{badge.textContent='KURANG BAYAR';band.classList.add('partial')}
  if(remaining>0){const missing=el('div','rp-receipt-due');missing.append(el('span','','Sisa kewajiban'),el('strong','',money(remaining)));receiptBody.append(missing)}
  if(due>0&&paid>0){
   const details=el('dl','rp-receipt-details');
   function info(label,value){if(!value)return;const row=el('div');row.append(el('dt','',label),el('dd','',value));details.append(row)}
   const last=data.pembayaranTerakhir;
   info('Warga',data.nama||identity?.nama);info('Rumah',data.rumah||identity?.rumah);
   if(last){if(last.tanggal)info('Bayar terakhir',shortDate(last.tanggal));info('Metode',last.metode||'Tidak tercatat')}
   receiptBody.append(details);
   if(last?.id){const id=el('div','rp-receipt-id');id.append(el('span','','Transaksi terakhir'),el('span','',last.id));receiptBody.append(id)}
  }
 }
 let dueSeq=0;
 async function loadDues(){
  const request=++dueSeq;dueBody.replaceChildren(el('p','rp-empty','Memuat kewajiban…'));renderReceipt(null,'Memeriksa…');
  try{
   const requested=period.value;
   if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(requested))throw Error('Pilih bulan kewajiban.');
   const data=await read('/api/member/dues?month='+encodeURIComponent(requested));if(seq!==serial||request!==dueSeq)return;dueBody.replaceChildren();
   if(data.period!==requested)throw Error('Periode kewajiban tidak sesuai.');
   if(data.linked&&data.configured){
    const rows=data.components;
    if(!Array.isArray(rows)||rows.some(r=>!r||![r.wajibRp,r.terbayarRp,r.sisaRp].every(amountOK)||r.sisaRp!==Math.max(0,r.wajibRp-r.terbayarRp)))throw Error('Komponen kewajiban tidak lengkap.');
    for(const [field,total] of [['wajibRp','totalWajibRp'],['terbayarRp','totalTerbayarRp'],['sisaRp','totalSisaRp']]){
     if(!amountOK(data[total])||data[total]!==rows.reduce((sum,r)=>sum+r[field],0))throw Error('Ringkasan pembayaran tidak sesuai rincian.');
    }
   }
   if(!data.linked||!data.configured||!Array.isArray(data.components)){dueBody.append(el('p','rp-empty','Kewajiban belum tersedia untuk periode ini.'));renderReceipt(null,'Belum tersedia');return}
   const rows=el('div','rp-dues-rows');
   function row(label,amount){const line=el('div','rp-dues-row');line.append(el('span','',label),el('strong','',money(amount)));rows.append(line)}
   for(const item of data.components){const due=item.wajibRp;if(typeof due!=='number'||!Number.isFinite(due)||due<=0)continue;
    if(item.jenis==='IURAN_BULANAN'&&due%25000===0){const count=due/25000;row('Kas RT',10000*count);row('Kas RW',5000*count);row('Keamanan',10000*count)}
    else row(names[item.jenis]||item.jenis,due);
   }
   if(!rows.children.length)rows.append(el('p','rp-empty','Tidak ada iuran rutin untuk periode ini.'));
   const total=el('div','rp-dues-total');total.append(el('span','','Total per bulan'),el('strong','',typeof data.totalWajibRp==='number'&&Number.isFinite(data.totalWajibRp)?money(data.totalWajibRp):'—'));dueBody.append(rows,total);
   renderReceipt(data);
  }catch(e){if(seq===serial&&request===dueSeq){dueBody.replaceChildren(el('p','rp-empty','Kewajiban belum dapat dimuat.'),btn('Coba lagi',loadDues,'rp-small'));renderReceipt(null,'Belum tersedia')}}
 }
 period.onchange=loadDues;void loadDues();
 const reminders=el('section','rp-card rp-reminders');reminders.hidden=true;personal.append(reminders);
 const checks=[['fines','Denda'],['loans','Pinjaman']];
 const reminderItems=new Map();
 function showReminders(){
  reminders.replaceChildren();reminders.hidden=!reminderItems.size;
  if(!reminders.hidden){reminders.append(el('h2','','Perlu perhatian'),...checks.map(([kind])=>reminderItems.get(kind)).filter(Boolean));financeEnter(reminders)}
 }
 async function checkReminder(kind,label){
  try{
   const data=await read('/api/member/'+kind);if(seq!==serial)return;
   if(data.linked===false||!Array.isArray(data.rows))throw Error('Belum tersedia');
   const active=data.rows.filter(r=>!['dibatalkan','batal','lunas'].includes(String(r.status||'').toLowerCase()));
   if(active.some(r=>!amountOK(r.nominalRp)||!amountOK(r.dibayarRp)))throw Error('Rincian tidak lengkap');
   const total=active.reduce((sum,r)=>sum+Math.max(0,r.nominalRp-r.dibayarRp),0);
   reminderItems.delete(kind);
   if(total>0){const row=el('div','rp-warning');row.append(el('span','',label+' belum lunas'),el('strong','',money(total)));reminderItems.set(kind,row)}
  }catch(e){
   if(seq!==serial)return;
   const row=el('div','rp-warning'),retry=btn('Coba lagi',()=>{retry.disabled=true;void checkReminder(kind,label)},'rp-small');
   row.append(el('span','',label+' belum dapat diperiksa.'),retry);reminderItems.set(kind,row);
  }
  showReminders();
 }
 for(const [kind,label] of checks)void checkReminder(kind,label);
 financeEnter(bank,receipt,dues);
 busy=false;
}

});

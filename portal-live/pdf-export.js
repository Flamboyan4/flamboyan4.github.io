/* Flamboyan 4: local PDF export. HTML templates remain the source of truth.
   One page at a time, no printer dialog, no financial data sent to a PDF service. */
(()=>{
'use strict';
const px=96/25.4,pt=72/25.4;
const reportPaper={margin:25.4,headerSide:12.7,headerTop:9,logo:33,brand:'FLAMBOYAN 4 (HUMAS 3)',address:'RT 001 RW 026 • Pesona Kahuripan 2',approval:'Humas Flamboyan 4',accent:'#5b21b6',logoURL:'/assets/logo-flamboyan.svg?v=official-20261027-v2'};
function normalizeReportPaper(value={}){
 const out={...reportPaper};
 const clean=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max&&!/[\r\n]/.test(v)?v.trim():null;
 if(Number.isInteger(value.margin)&&value.margin>=24&&value.margin<=32)out.margin=value.margin;
 for(const [key,max] of [['brand',48],['address',70],['approval',32]]){const v=clean(value[key],max);if(v)out[key]=v}
 if(typeof value.accent==='string'&&/^#[0-9a-f]{6}$/i.test(value.accent))out.accent=value.accent;
 return out;
}

function isStandardReport(parsed,options){
 if(options.standardReport===false)return false;
 if(options.standardReport===true)return true;
 const title=String(options.title||parsed.title||'').trim();
 return /^(laporan\b|rekap\b|tutup buku\b)/i.test(title)||!!parsed.querySelector('#report-print-area,#v10Print,#v27PrintReport,.report-letterhead,.v29-kop');
}
function standardReportParts(d,source,reportPaper){
 // Remove only known report letterheads and approvals. Keep headings, period,
 // financial notes, charts and source tables intact.
 for(const kop of [...source.querySelectorAll('.report-letterhead,.v29-kop')])kop.remove();
 for(const old of [...source.querySelectorAll('.f4-report-approval,.f4-bank-report-signature,.approval')])old.remove();
 // Standalone cash and sales templates combine a report title with a logo.
 // Preserve the title/period while replacing their institutional letterhead.
 for(const old of [...source.querySelectorAll('header')]){
  if(!old.querySelector('img[src*="logo-flamboyan"]'))continue;
  const heading=old.querySelector('h1,h2'),period=old.querySelector('.periode,.period');
  if(!heading)continue;
  const title=el(d,'div','f4-standard-title');
  const h=el(d,'h1');h.textContent=heading.textContent.trim();title.append(h);
  if(period){const sub=el(d,'p');sub.textContent=period.textContent.trim();title.append(sub)}
  old.replaceWith(title);
 }
 const header=el(d,'div','f4-standard-letterhead'),logo=el(d,'img'),words=el(d,'div'),brand=el(d,'strong'),address=el(d,'small');
 logo.src=reportPaper.logoURL;logo.alt='Logo Flamboyan 4';logo.loading='eager';
 brand.textContent=reportPaper.brand;address.textContent=reportPaper.address;words.append(brand,address);header.append(logo,words);
 const approval=el(d,'div','f4-standard-approval'),first=el(d,'div'),second=el(d,'div');
 first.textContent='Mengetahui,';second.textContent=reportPaper.approval;approval.append(first,second);source.append(approval);
 return header;
}
let active=null;
const el=(d,t,c)=>{const n=d.createElement(t);if(c)n.className=c;return n};
const safeName=s=>String(s||'Laporan Flamboyan 4').replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,150)+'.pdf';
const check=s=>{if(s!==active||s.closed)throw new Error('Dibatalkan')};
function close(){
 const s=active;if(!s)return;active=null;s.closed=true;
 s.frame?.remove();for(const u of s.urls)URL.revokeObjectURL(u);
 if(s.dialog.open)s.dialog.close();s.dialog.remove();
 if(s.trigger?.isConnected)s.trigger.focus({preventScroll:true});
}
function session(title){
 close();const dialog=el(document,'dialog','f4-pdf-dialog');dialog.setAttribute('aria-label','Pratinjau PDF');
 dialog.innerHTML='<header class="f4-pdf-head"><div><strong>Pratinjau PDF</strong><small class="f4-pdf-title"></small></div><button type="button" class="f4-pdf-close" aria-label="Tutup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="f4-pdf-pages" aria-live="polite"><p>Menyiapkan PDF…</p></div><footer class="f4-pdf-foot"><span class="f4-pdf-info" role="status">Memuat…</span><button type="button" class="f4-pdf-download" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Unduh PDF</button></footer>';
 const s={dialog,trigger:document.activeElement,urls:[],pages:[],closed:false,blob:null,name:safeName(title)};
 active=s;dialog.querySelector('.f4-pdf-title').textContent=title||'Laporan Flamboyan 4';
 s.viewer=dialog.querySelector('.f4-pdf-pages');s.info=dialog.querySelector('.f4-pdf-info');s.download=dialog.querySelector('.f4-pdf-download');
 dialog.querySelector('.f4-pdf-close').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
 s.download.onclick=()=>{if(!s.blob||s!==active)return;const u=URL.createObjectURL(s.blob);const a=el(document,'a');a.href=u;a.download=s.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)};
 document.body.append(dialog);dialog.showModal();return s;
}
function fail(s,e){if(s!==active)return;s.frame?.remove();s.viewer.replaceChildren();const p=el(document,'p','f4-pdf-error');p.textContent='PDF belum dapat dibuat: '+(e?.message||String(e));s.viewer.append(p);s.info.textContent='Gagal';}
function ready(s,blob,label){check(s);s.blob=blob;s.info.textContent=s.pages.length+' halaman · '+label;s.download.disabled=false;s.frame?.remove();s.frame=null;}
function imagePage(s,blob,w,h){check(s);const url=URL.createObjectURL(blob);s.urls.push(url);const img=el(document,'img','f4-pdf-page');img.src=url;img.alt='Halaman '+(s.pages.length+1);img.width=w;img.height=h;if(!s.pages.length)s.viewer.replaceChildren();s.viewer.append(img);s.pages.push({blob,w,h});}
function paperSpec(css,options={}){
 const rules=[...css.matchAll(/@page\s*(?:[^{]*)\{([^{}]*)\}/gi)].map(x=>x[1]);const last=rules.at(-1)||'';
 const size=options.size||(/\bA5\b/i.test(last)?'A5':'A4');const landscape=options.orientation?options.orientation==='landscape':/\blandscape\b/i.test(last);
 const wh=size==='A5'?[148,210]:[210,297];const [w,h]=landscape?wh.reverse():wh;
 const raw=options.margins||last.match(/(?:^|;)\s*margin\s*:\s*([^;}]+)/i)?.[1]||'12mm';
 const m=String(raw).trim().split(/\s+/).map(v=>/^\d+(?:\.\d+)?mm$/.test(v)?parseFloat(v):12);
 const [t,r,b,l]=m.length===1?[m[0],m[0],m[0],m[0]]:m.length===2?[m[0],m[1],m[0],m[1]]:m.length===3?[m[0],m[1],m[2],m[1]]:m;
 return {w,h,t,r,b,l,label:size+(landscape?' landscape':' portrait')};
}
function printRules(d,raw){
 // Browser CSS parser, not regex: unwrap @media print and discard screen layout.
 const node=el(d,'style');node.textContent=raw;d.head.append(node);
 const base=[],print=[];
 function scan(rules,out){for(const r of rules){if(r.type===4){if(/\bprint\b/i.test(r.conditionText))scan(r.cssRules,print);continue}if(r.type===6||r.type===3)continue;
  // Native-print isolation hides the application's other direct body children.
  // The PDF frame already contains only the report, and its paper is a body child.
  // CSSOM serializes >*:not(...) as > :not(...), so the universal is optional.
  const selector=r.selectorText||'';
  const hidePage=r.style?.display==='none'&&/(?:^|,)\s*body(?:[.#][\w-]+)*\s*>\s*\*?\s*:not\(/i.test(selector);
  if(hidePage||selector==='body *'&&r.style?.visibility==='hidden')continue;out.push(r.cssText)}}
 try{scan(node.sheet.cssRules,base)}finally{node.remove()}
 return base.join('\n')+'\n'+print.join('\n');
}
function clean(root){
 root.querySelectorAll('script,iframe,object,embed,form,button,input,select,textarea,.no-print,.bar,[hidden],.hidden').forEach(n=>n.remove());
 for(const n of [root,...root.querySelectorAll('*')])for(const a of [...n.attributes])if(/^on/i.test(a.name))n.removeAttribute(a.name);
}
async function assets(s,d){
 const imgs=[...d.images];
 await Promise.all(imgs.map(async img=>{img.loading='eager';if(!img.complete)await new Promise((ok,bad)=>{const timer=setTimeout(()=>bad(Error('Gambar laporan belum selesai dimuat.')),12000);img.addEventListener('load',()=>{clearTimeout(timer);ok()},{once:true});img.addEventListener('error',()=>{clearTimeout(timer);bad(Error('Gambar laporan tidak dapat dimuat.'))},{once:true})});if(!img.naturalWidth)throw Error('Gambar laporan tidak dapat dibaca.');if(img.decode)await img.decode().catch(()=>{});}));
 await d.fonts?.ready;check(s);
}
async function makeFrame(s,html,options){
 const reportPaper=s.report;
 const parsed=new DOMParser().parseFromString(html,'text/html');
 const raw=[...parsed.querySelectorAll('style')].map(n=>n.textContent).join('\n');
 const standard=isStandardReport(parsed,options);
 const spec=paperSpec(raw,standard?{...options,margins:reportPaper.margin+'mm'}:options);
 const frame=el(document,'iframe','f4-pdf-render-frame');frame.title='Pengolah PDF';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
 frame.style.width=spec.w*px+'px';frame.style.height=spec.h*px+'px';document.body.append(frame);s.frame=frame;
 const d=frame.contentDocument;d.open();d.write('<!doctype html><html lang="id"><head><meta charset="utf-8"></head><body></body></html>');d.close();
 const base=el(d,'base');base.href=location.origin+'/';d.head.append(base);
 const style=el(d,'style');style.textContent=printRules(d,raw)+
 '\nhtml,body{width:auto;height:auto;min-height:0;max-width:none;max-height:none;margin:0;padding:0;overflow:visible;background:white}body{visibility:visible}'+
 '\n.f4-pdf-paper{display:block;position:relative;box-sizing:border-box;width:'+spec.w*px+'px;height:'+spec.h*px+'px;padding:'+([spec.t,spec.r,spec.b,spec.l].map(v=>v*px+'px').join(' '))+';margin:0;overflow:hidden;background:#fff;visibility:visible}'+
 '\n.f4-pdf-flow{display:flow-root;position:relative;box-sizing:border-box;height:100%;width:100%;overflow:visible;visibility:visible}'+
 '\n.f4-pdf-flow #report-print-area,.f4-pdf-flow #v10Print,.f4-pdf-flow #v27PrintReport{display:block;position:static;inset:auto;transform:none;width:100%;max-width:none;min-width:0;margin:0;padding:0;overflow:visible;visibility:visible}'+
 '\n.f4-pdf-flow table{max-width:100%;min-width:0}.f4-pdf-flow .report-table-wrap{overflow:visible;max-width:100%}.f4-pdf-flow .no-print,.f4-pdf-flow .bar{display:none}';
 if(standard)style.textContent+=
 '\n.f4-pdf-paper>.f4-standard-letterhead{position:absolute;top:'+reportPaper.headerTop+'mm;left:'+reportPaper.headerSide+'mm;right:'+reportPaper.headerSide+'mm;display:flex;align-items:center;gap:7pt;height:37pt;border-bottom:.65pt solid '+reportPaper.accent+';padding:0 0 4pt;margin:0;box-sizing:border-box;background:#fff;color:#2e1065;font-family:Arial,Helvetica,sans-serif;visibility:visible}'+
 '\n.f4-pdf-paper>.f4-standard-letterhead img{display:block;width:33pt;height:33pt;max-width:none;max-height:none;object-fit:contain;flex:none;margin:0;padding:0}'+
 '\n.f4-pdf-paper>.f4-standard-letterhead strong,.f4-pdf-paper>.f4-standard-letterhead small{display:block;text-align:left;line-height:1.2;margin:0;padding:0}.f4-pdf-paper>.f4-standard-letterhead strong{font-size:12pt;font-weight:700;color:#2e1065}.f4-pdf-paper>.f4-standard-letterhead small{font-size:8pt;color:#475569;margin-top:2pt}'+
 '\n.f4-pdf-flow .f4-standard-title{text-align:center;margin:0 0 7pt;padding:0}.f4-pdf-flow .f4-standard-title h1{font:700 11pt/1.2 Arial,Helvetica,sans-serif;margin:0 0 3pt;color:#172033}.f4-pdf-flow .f4-standard-title p{font:400 8pt/1.2 Arial,Helvetica,sans-serif;margin:0;color:#475569}'+
 '\n.f4-pdf-flow .f4-standard-approval{display:block;width:100%;text-align:right;font:700 8pt/1.3 Arial,Helvetica,sans-serif;color:#172033;margin:8pt 0 0;padding:0;break-inside:avoid;page-break-inside:avoid;white-space:normal}'+
 '\n.f4-standard-paper .f4-pdf-flow :is(#report-print-area,#v10Print,#v27PrintReport){box-sizing:border-box;width:100%;max-width:100%;min-width:0;margin:0;padding:0}';
 // Bank administration uses the standard paper's narrower printable area.
 // Keep print-only layout independent of screen widths and allow dense numeric cells to wrap.
 if(parsed.body.classList.contains('f4-bank-print-admin')&&parsed.querySelector('#v10Print'))style.textContent+=
 '\nbody.f4-bank-single-print.f4-bank-print-admin .f4-pdf-flow #v10Print{display:block;position:static;box-sizing:border-box;width:100%;min-width:0;max-width:100%;height:auto;min-height:0;max-height:none;margin:0;padding:0;overflow:visible}'+
 '\nbody.f4-bank-single-print.f4-bank-print-admin .f4-pdf-flow #v10Print table{display:table;box-sizing:border-box;width:calc(100% - 1mm);min-width:0;max-width:100%;table-layout:fixed;border-collapse:collapse;overflow:visible}'+
 '\nbody.f4-bank-single-print.f4-bank-print-admin .f4-pdf-flow #v10Print table:is([data-report-kind],.f4-admin-report-table,.f4-single-member-table) :is(th,td){box-sizing:border-box;min-width:0;white-space:normal;overflow-wrap:anywhere;word-break:normal}'+
 '\nbody.f4-bank-single-print.f4-bank-print-admin .f4-pdf-flow #v10Print :is(.f4-admin-print-metric,.f4-bank-code-grid>span){min-width:0;white-space:normal;overflow-wrap:anywhere}'+
 '\nbody.f4-bank-single-print.f4-bank-print-admin .f4-pdf-flow #v10Print .f4-admin-print-metric strong{white-space:normal;overflow-wrap:anywhere}';
 if(standard)style.textContent+=
 '\n.f4-standard-paper .f4-pdf-flow table{border-collapse:collapse;border-spacing:0;color:#172033}'+
 '\n.f4-standard-paper .f4-pdf-flow table :is(th,td){border:.5px solid #000;padding:4px 5px;vertical-align:middle;overflow-wrap:anywhere}'+
 '\n.f4-standard-paper .f4-pdf-flow table thead th{background:#F2F6FF;color:#172033;font-weight:700}'+
 '\n.f4-standard-paper .f4-pdf-flow table tfoot :is(th,td){background:#F7F8FA;font-weight:700}'+
 '\n.f4-standard-paper .f4-pdf-flow :is(.report-table-wrap,.kas-report-table-wrap){border:0;border-radius:0;overflow:visible}'+
 '\n.f4-standard-paper .f4-pdf-flow :is(.summary>.metric,.summary>.box,.kas-summary-card,.report-card){border:.5px solid #cbd5e1;border-radius:0;background:#fff;padding:7px 8px}'+
 '\n.f4-standard-paper .f4-pdf-flow .f4-standard-title h1{font-size:12pt}.f4-standard-paper .f4-pdf-flow .f4-standard-approval{margin-top:12pt}';
 d.head.append(style);d.body.className=parsed.body.className;
 clean(parsed.body);parsed.body.querySelectorAll('style,link,base').forEach(n=>n.remove());
 const source=el(d,'div');for(const n of [...parsed.body.childNodes])source.append(d.importNode(n,true));
 // Source is laid out at the exact paper content width, with images decoded.
 const header=standard?standardReportParts(d,source,reportPaper):null;
 source.style.width=(spec.w-spec.l-spec.r)*px+'px';d.body.append(source);if(header)d.body.append(header);
 await assets(s,d);if(header){header.remove();spec.header=header;}
 check(s);source.remove();return {d,source,spec};
}
function paginate(d,source,spec){
 const pages=[];let page,flow,wrappers;
 function next(){page=el(d,'section','f4-pdf-paper');flow=el(d,'div','f4-pdf-flow');if(spec.header){page.classList.add('f4-standard-paper');page.append(spec.header.cloneNode(true))}page.append(flow);d.body.append(page);pages.push(page);wrappers=new Map()}
 function host(path){let h=flow;for(const n of path){let c=wrappers.get(n);if(!c){c=n.cloneNode(false);h.append(c);wrappers.set(n,c)}h=c}return h}
 const hasContent=()=>!!flow.textContent.trim()||!!flow.querySelector('img,table,svg');
 function fit(){return flow.getClientRects().length>0&&flow.clientHeight>0&&flow.clientWidth>0&&flow.scrollHeight<=flow.clientHeight+1&&flow.scrollWidth<=flow.clientWidth+1}
 function prune(path){for(let i=path.length-1;i>=0;i--){const n=path[i],c=wrappers.get(n);if(c&&!c.childNodes.length){c.remove();wrappers.delete(n)}else break}}
 function attempt(n,path){const c=n.cloneNode(true);host(path).append(c);if(fit())return true;c.remove();prune(path);return false}
 function newIfContent(){if(hasContent())next()}
 function table(n,path){
  const bodyRows=[...n.tBodies].flatMap(t=>[...t.rows]);const foot=[...n.tFoot?.rows||[]];const groups=[];
  // Keep date/period labels with the following data row; do not strand a heading.
  for(let i=0;i<bodyRows.length;){let end=i+1;if(bodyRows[i].matches('.f4-report-period-row')&&end<bodyRows.length)end++;
   for(let k=i;k<end&&k<bodyRows.length;k++)for(const cell of bodyRows[k].cells)end=Math.max(end,k+Math.max(1,cell.rowSpan));groups.push({rows:bodyRows.slice(i,end),foot:false});i=end}
  if(foot.length)groups.push({rows:foot,foot:true});
  if(!groups.length){newIfContent();if(!attempt(n,path))throw Error('Tabel terlalu besar untuk ukuran kertas.');return}
  let t=null,count=0;
  const start=()=>{t=n.cloneNode(false);for(const child of [...n.children])if(['CAPTION','COLGROUP','THEAD'].includes(child.tagName))t.append(child.cloneNode(true));host(path).append(t);count=0};
  const put=g=>{if(!t)start();const section=el(d,g.foot?'tfoot':'tbody');for(const row of g.rows)section.append(row.cloneNode(true));t.append(section);if(fit()){count++;return true}section.remove();return false};
  for(const g of groups){if(put(g))continue;if(!count){t.remove();prune(path)}newIfContent();t=null;if(!put(g))throw Error('Satu baris tabel melebihi tinggi kertas.')}
 }
 function place(n,path=[]){
  if(n.nodeType===3){if(n.textContent.trim()&&!attempt(n,path)){newIfContent();if(!attempt(n,path))throw Error('Teks melebihi halaman.')}return}
  if(n.nodeType!==1)return;
  if(n.matches('.f4-jersey-appendix,[style*="break-before:page"],[style*="page-break-before:always"]'))newIfContent();
  if(attempt(n,path))return;
  if(n.tagName==='TABLE'){table(n,path);return}
  if(n.children.length&&n.querySelector('table')&&!n.matches('.f4-jersey-appendix')){
   for(const child of [...n.childNodes])place(child,[...path,n]);return;
  }
  newIfContent();if(attempt(n,path))return;
  if(n.children.length&&!n.matches('img,svg,.f4-jersey-appendix')){
   for(const child of [...n.childNodes])place(child,[...path,n]);return;
  }
  throw Error('Bagian laporan ('+n.tagName.toLowerCase()+') melebihi ukuran kertas. Data tidak dipotong.');
 }
 next();for(const n of [...source.childNodes])place(n);
 if(!hasContent()&&pages.length>1){pages.pop().remove()}
 if(!pages.length||!pages[0].textContent.trim()&&!pages[0].querySelector('img,svg,table'))throw Error('Laporan kosong.');
 return pages;
}
function pdfBlob(pages,wmm,hmm){
 // Standard PDF 1.4, JPEG XObjects and explicit byte offsets.
 const enc=new TextEncoder(),chunks=[],offsets=[0];let len=0;
 function put(v){const b=typeof v==='string'?enc.encode(v):v;chunks.push(b);len+=b.byteLength??b.size}
 function obj(id,v){offsets[id]=len;put(id+' 0 obj\n');put(v);put('\nendobj\n')}
 put('%PDF-1.4\n%F4PDF\n');
 const ids=pages.map((_,i)=>3+i*3);
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+ids.map(id=>id+' 0 R').join(' ')+'] >>');
 const w=(wmm*pt).toFixed(3),h=(hmm*pt).toFixed(3);
 for(let i=0;i<pages.length;i++){const p=pages[i],id=ids[i];obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
 offsets[id+1]=len;put((id+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.blob.size+' >>\nstream\n');put(p.blob);put('\nendstream\nendobj\n');
 const content='q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im0 Do\nQ\n';obj(id+2,'<< /Length '+enc.encode(content).length+' >>\nstream\n'+content+'endstream');}
 const xref=len;put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});
}

async function renderRtVector(s,d){
 const reportPaper=s.report;
 const W=210*pt,H=297*pt,M=Math.min(reportPaper.margin,18)*pt,topMargin=reportPaper.margin*pt,bottomMargin=Math.min(reportPaper.margin,18)*pt,BW=W-2*M,headerX=reportPaper.headerSide*pt,headerTop=reportPaper.headerTop*pt,enc=new TextEncoder();
 const fmt=n=>Number(n.toFixed(3)).toString(),norm=v=>String(v??'').replace(/\s+/g,' ').trim();
 const cp={'€':128,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'…':133};
 const literal=v=>'('+Array.from(String(v)).map(c=>{let n=cp[c]??c.charCodeAt(0);if(n>255)n=63;return n===40||n===41||n===92?'\\'+String.fromCharCode(n):n<32||n>126?'\\'+n.toString(8).padStart(3,'0'):c}).join('')+')';
 const xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const rgb=h=>h.slice(1).match(/../g).map(v=>fmt(parseInt(v,16)/255)).join(' ');
 const table=d.querySelector('.rt-table')||d.querySelector('table');
 if(!table?.tHead||!table.tBodies.length)throw Error('Tabel setoran tidak tersedia.');
 const modern=!!d.querySelector('.rt-table'),head=d.querySelector('.rt-head,.header');
 const brand=norm(reportPaper.brand);
 const address=norm(reportPaper.address);
 const title=norm(d.querySelector('.rt-title h1,.headtext h1')?.textContent||'LAPORAN SETORAN IURAN WARGA');
 const period=norm(d.querySelector('.rt-title p,.periode')?.textContent||'');
 const noteNode=d.querySelector('.rt-note,.handover .note'),note=norm(noteNode?.textContent||'');
 const notePoints=[...noteNode?.querySelectorAll('[data-rt-note-point]')||[]];
 const noteItems=notePoints.length?notePoints.map(el=>({text:norm(el.textContent),mark:norm(el.querySelector('.rt-net-highlight')?.textContent||'')})):[{text:note,mark:norm(noteNode?.querySelector('.rt-net-highlight')?.textContent||'')}];
 const src=head?.querySelector('img')?.getAttribute('src');
 if(!src)throw Error('Logo kop laporan tidak tersedia.');
 const response=await fetch(new URL(src,location.origin),{credentials:'same-origin'});
 if(!response.ok)throw Error('Logo kop laporan tidak dapat dimuat.');
 const logoURL=URL.createObjectURL(await response.blob());s.urls.push(logoURL);
 const logoImg=new Image();logoImg.src=logoURL;await logoImg.decode();check(s);
 const cv=document.createElement('canvas');cv.width=256;cv.height=256;const ctx=cv.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);const f=Math.min(256/logoImg.naturalWidth,256/logoImg.naturalHeight);
 ctx.drawImage(logoImg,(256-logoImg.naturalWidth*f)/2,(256-logoImg.naturalHeight*f)/2,logoImg.naturalWidth*f,logoImg.naturalHeight*f);
 const logoBlob=await new Promise((ok,bad)=>cv.toBlob(b=>b?ok(b):bad(Error('Logo tidak terbentuk.')),'image/jpeg',.98));
 const logo=new Uint8Array(await logoBlob.arrayBuffer());let bs='';for(let i=0;i<logo.length;i+=8192)bs+=String.fromCharCode(...logo.subarray(i,i+8192));const logoData='data:image/jpeg;base64,'+btoa(bs);
 const count=[...table.tHead.rows[0].cells].reduce((n,c)=>n+c.colSpan,0);
 const weights=modern&&count===9?[4,16,8,17,10.5,10.5,10,11.5,12.5]:[...table.querySelectorAll('colgroup col')].map(c=>parseFloat(c.style.width)||1);
 if(weights.length!==count)throw Error('Kolom laporan tidak sesuai.');
 // Reserve sufficient width for the bold totals at the largest report font.
 if(modern&&count===9){
  const sum=weights.reduce((a,b)=>a+b,0),fixed=weights.map(w=>BW*w/sum);
  const required=Array(count).fill(0);
  for(const row of [...table.tHead.rows,...table.tFoot?.rows||[]]){
   let col=0;
   for(const cell of row.cells){
    if(col>=4&&cell.colSpan===1)required[col]=Math.max(required[col],measure(norm(cell.textContent),10,true)+6);
    col+=cell.colSpan;
   }
  }
  const numeric=fixed.slice(4).map((w,i)=>Math.max(w,required[i+4]));
  const remaining=BW-numeric.reduce((a,b)=>a+b,0),labelWeight=weights.slice(0,4).reduce((a,b)=>a+b,0);
  if(remaining>=BW*.30){
   for(let i=0;i<4;i++)weights[i]=remaining*weights[i]/labelWeight;
   for(let i=4;i<count;i++)weights[i]=numeric[i-4];
  }
 }
 const weightSum=weights.reduce((a,b)=>a+b,0),xs=[M];for(const v of weights)xs.push(xs.at(-1)+BW*v/weightSum);
 function measure(t,fs,bold){ctx.font=(bold?'bold ':'')+fs+'px Arial';return ctx.measureText(t).width}
 function wrap(t,w,fs,bold){const out=[];let line='';for(const word of norm(t).split(' ')){if(!word)continue;const test=line?line+' '+word:word;if(measure(test,fs,bold)<=w){line=test;continue}if(line){out.push(line);line=''}for(const ch of word){if(line&&measure(line+ch,fs,bold)>w){out.push(line);line=''}line+=ch}}if(line)out.push(line);return out.length?out:['']}
 const palette={'report-ket-rt':'#fff1c2','report-ket-humas':'#dff2ff','report-ket-keb2x':'#dbfce6','report-ket-note':'#ebe7ff','rt-prior-cell':'#eaf4ff','rt-prior-partial':'#fff1c2','n-rt':'#fff1c2','n-humas':'#dff2ff','n-keb':'#dbfce6','n-tpq':'#ebe7ff','rt-warning':'#fff1f2'};
 function modelRow(row,kind,fs){let i=0;const cells=[...row.cells].map(c=>{const l=xs[i],r=xs[i+c.colSpan];i+=c.colSpan;if(!Number.isFinite(r))throw Error('Struktur tabel tidak sesuai.');const cl=c.classList;
 const bold=kind!=='body'||cl.contains('name')||!!c.querySelector('strong')||cl.contains('rt-prior-cell');
 let bg=kind==='head'?'#eeeaff':kind==='foot'?'#f5f2ff':null;for(const [key,val] of Object.entries(palette))if(cl.contains(key))bg=val;
 const align=kind==='head'||cl.contains('c')||cl.contains('rt-prior-cell')?'center':cl.contains('r')?'right':'left';
 const parts=[...c.childNodes].map(n=>n.nodeType===1&&n.matches('.muted,.rt-alert,.rt-prepaid,.rt-paid-note')?' '+n.textContent+' ':n.textContent).join('');
 return {l,r,bold,bg,align,lines:wrap(parts,r-l-4,fs,bold),ink:kind==='head'?'#312e81':cl.contains('rt-prior-partial')?'#704900':'#172033'}});
 if(i!==count)throw Error('Jumlah kolom tidak sesuai.');
 return {cells,fs,height:Math.max(14,Math.max(...cells.map(c=>c.lines.length))*fs*1.18+4)}}
 const hr=[...table.tHead.rows],br=[...table.tBodies].flatMap(t=>[...t.rows]),fr=[...table.tFoot?.rows||[]];
 let fs=10;const build=()=>({head:hr.map(r=>modelRow(r,'head',fs)),body:br.map(r=>modelRow(r,'body',fs)),foot:fr.map(r=>modelRow(r,'foot',fs))});
 let model=build();const height=m=>[...m.head,...m.body,...m.foot].reduce((n,r)=>n+r.height,0);
 // Choose the largest legible size that fits; long reports paginate rather than becoming microscopic.
 const titleHeight=33,approvalWidth=Math.max(125,measure(reportPaper.approval,9,true)+16);
 const notesForFit=noteItems.map(item=>({lines:wrap(item.text,BW-approvalWidth,8.5,false),mark:item.mark}));
 const notesHeight=notesForFit.reduce((sum,g)=>sum+g.lines.length*10.5,0)+Math.max(0,notesForFit.length-1)*3;
 const tailHeight=Math.max(25,notesHeight)+10;
 while(fs>8.5&&height(model)>H-topMargin-bottomMargin-titleHeight-tailHeight){fs=Math.max(8.5,Math.round((fs-.25)*100)/100);model=build()}
 const pages=[];let pg,y;
 function text(t,x,top,size,bold,ink,align='left'){if(!t)return;const tw=measure(t,size,bold);const left=align==='right'?x-tw:align==='center'?x-tw/2:x;
 pg.pdf.push('BT /'+(bold?'F2':'F1')+' '+fmt(size)+' Tf '+rgb(ink)+' rg 1 0 0 1 '+fmt(left)+' '+fmt(H-top-size)+' Tm '+literal(t)+' Tj ET');
 pg.svg.push('<text x="'+fmt(left)+'" y="'+fmt(top+size)+'" font-family="Arial, Helvetica, sans-serif" font-size="'+fmt(size)+'" font-weight="'+(bold?'700':'400')+'" fill="'+ink+'">'+xml(t)+'</text>')}
 function rect(x,t,w,h,ink){pg.pdf.push(rgb(ink)+' rg '+fmt(x)+' '+fmt(H-t-h)+' '+fmt(w)+' '+fmt(h)+' re f');pg.svg.push('<rect x="'+fmt(x)+'" y="'+fmt(t)+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+ink+'"/>')}
 function line(x1,t1,x2,t2,width=.3,ink='#000000'){pg.pdf.push(rgb(ink)+' RG '+fmt(width)+' w '+fmt(x1)+' '+fmt(H-t1)+' m '+fmt(x2)+' '+fmt(H-t2)+' l S');pg.svg.push('<path d="M'+fmt(x1)+' '+fmt(t1)+'L'+fmt(x2)+' '+fmt(t2)+'" stroke="'+ink+'" stroke-width="'+width+'" fill="none"/>')}
 // Paint fills and text first, then draw each shared grid edge exactly once.
 function draw(r){for(const c of r.cells){if(c.bg)rect(c.l,y,c.r-c.l,r.height,c.bg);let t=y+(r.height-c.lines.length*r.fs*1.18)/2;const x=c.align==='right'?c.r-2:c.align==='center'?(c.l+c.r)/2:c.l+2;for(const l of c.lines){text(l,x,t,r.fs,c.bold,c.ink,c.align);t+=r.fs*1.18}}
 pg.edges.push([M,y,W-M,y]);for(const c of r.cells)pg.edges.push([c.l,y,c.l,y+r.height]);pg.edges.push([W-M,y,W-M,y+r.height]);y+=r.height;pg.edges.push([M,y,W-M,y])}
 function start(){pg={pdf:[],svg:[],edges:[]};pages.push(pg);
 // Letterhead occupies its own header band, outside the normal body margins.
 const hy=headerTop;
 pg.pdf.push('q 33 0 0 33 '+fmt(headerX)+' '+fmt(H-hy-33)+' cm /Logo Do Q');pg.svg.push('<image href="'+logoData+'" x="'+fmt(headerX)+'" y="'+fmt(hy)+'" width="33" height="33"/>');
 text(brand,headerX+40,hy+1,12,true,'#2e1065');text(address,headerX+40,hy+16,8,false,'#475569');line(headerX,hy+37,W-headerX,hy+37,.65,reportPaper.accent);
 y=topMargin;text(title,W/2,y,12,true,'#172033','center');y+=16;text(period,W/2,y,9,false,'#475569','center');y+=17;model.head.forEach(draw)}
 function flush(){const seen=new Set();for(const edge of pg.edges){const k=edge.map(fmt).join(',');if(!seen.has(k)){seen.add(k);line(...edge)}}pg.edges=[]}
 const noteGroups=notesForFit,tail=tailHeight;
 const footH=model.foot.reduce((n,r)=>n+r.height,0);
 start();for(let i=0;i<model.body.length;i++){const r=model.body[i],last=i===model.body.length-1;if(y+r.height+(last?footH+tail:0)>H-bottomMargin){flush();start()}if(y+r.height>H-bottomMargin)throw Error('Baris laporan terlalu tinggi.');draw(r)}
 if(y+footH+tail>H-bottomMargin){flush();start()}for(const r of model.foot)draw(r);flush();y+=10;
 const approvalY=y;
 for(const [i,g] of noteGroups.entries()){if(i)y+=3;for(const t of g.lines){const mark=g.mark;if(mark&&t.includes(mark)){const at=t.indexOf(mark),xx=M+measure(t.slice(0,at),8.5,false);rect(xx,y,measure(mark,8.5,false),10.5,'#fde68a')}text(t,M,y,8.5,false,'#334155');y+=10.5}}
 text('Mengetahui,',W-M,approvalY,9,true,'#172033','right');text(reportPaper.approval,W-M,approvalY+12,9,true,'#172033','right');
 finishReportVector(s,pages,W,H,logo);
}

function finishReportVector(s,pages,W,H,logo){
 const fmt=n=>Number(n.toFixed(3)).toString(),enc=new TextEncoder();
 // PDF 1.4: Type1 fonts, content streams and the small logo XObject.
 const chunks=[],offset=[0];let pos=0;function put(v){const b=typeof v==='string'?enc.encode(v):v;chunks.push(b);pos+=b.byteLength}
 function obj(id,v){offset[id]=pos;put(id+' 0 obj\n');put(v);put('\nendobj\n')}
 put('%PDF-1.4\n%F4Vector\n');const ids=pages.map((_,i)=>6+i*2);
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] >>');
 obj(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 offset[5]=pos;put('5 0 obj\n<< /Type /XObject /Subtype /Image /Width 256 /Height 256 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+logo.byteLength+' >>\nstream\n');put(logo);put('\nendstream\nendobj\n');
 for(let i=0;i<pages.length;i++){const id=ids[i],content=enc.encode(pages[i].pdf.join('\n')+'\n');obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+fmt(W)+' '+fmt(H)+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Logo 5 0 R >> >> /Contents '+(id+1)+' 0 R >>');offset[id+1]=pos;put((id+1)+' 0 obj\n<< /Length '+content.byteLength+' >>\nstream\n');put(content);put('endstream\nendobj\n')}
 const cross=pos;put('xref\n0 '+offset.length+'\n0000000000 65535 f \n');for(let i=1;i<offset.length;i++)put(String(offset[i]).padStart(10,'0')+' 00000 n \n');put('trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+cross+'\n%%EOF\n');
 const blob=new Blob(chunks,{type:'application/pdf'});check(s);
 for(const page of pages){const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="white"/>'+page.svg.join('')+'</svg>';imagePage(s,new Blob([svg],{type:'image/svg+xml'}),Math.round(W),Math.round(H))}
 ready(s,blob,'A4 portrait');
}

async function renderCensusVector(s,a){
 const reportPaper=s.report,W=210*pt,H=297*pt,M=reportPaper.margin*pt,BW=W-2*M,headerX=M,headerTop=reportPaper.headerTop*pt;
 const fmt=n=>Number(n.toFixed(3)).toString(),norm=v=>String(v??'').replace(/\s+/g,' ').trim();
 const cp={'€':128,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'…':133};
 const literal=v=>'('+Array.from(String(v)).map(c=>{let n=cp[c]??c.charCodeAt(0);if(n>255)n=63;return n===40||n===41||n===92?'\\'+String.fromCharCode(n):n<32||n>126?'\\'+n.toString(8).padStart(3,'0'):c}).join('')+')';
 const xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const rgb=h=>h.slice(1).match(/../g).map(v=>fmt(parseInt(v,16)/255)).join(' ');

 const src=reportPaper.logoURL;
 const response=await fetch(new URL(src,location.origin),{credentials:'same-origin'});
 if(!response.ok)throw Error('Logo kop laporan tidak dapat dimuat.');
 const logoURL=URL.createObjectURL(await response.blob());s.urls.push(logoURL);
 const logoImg=new Image();logoImg.src=logoURL;await logoImg.decode();check(s);
 const cv=document.createElement('canvas');cv.width=256;cv.height=256;const ctx=cv.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);const f=Math.min(256/logoImg.naturalWidth,256/logoImg.naturalHeight);
 ctx.drawImage(logoImg,(256-logoImg.naturalWidth*f)/2,(256-logoImg.naturalHeight*f)/2,logoImg.naturalWidth*f,logoImg.naturalHeight*f);
 const logoBlob=await new Promise((ok,bad)=>cv.toBlob(b=>b?ok(b):bad(Error('Logo tidak terbentuk.')),'image/jpeg',.98));
 const logo=new Uint8Array(await logoBlob.arrayBuffer());let bs='';for(let i=0;i<logo.length;i+=8192)bs+=String.fromCharCode(...logo.subarray(i,i+8192));const logoData='data:image/jpeg;base64,'+btoa(bs);

 function measure(t,fs,bold){ctx.font=(bold?'bold ':'')+fs+'px Arial';return ctx.measureText(t).width}
 function wrap(t,w,fs,bold){const out=[];let line='';for(const word of norm(t).split(' ')){if(!word)continue;const test=line?line+' '+word:word;if(measure(test,fs,bold)<=w-.6){line=test;continue}if(line){out.push(line);line=''}for(const ch of word){if(line&&measure(line+ch,fs,bold)>w-.6){out.push(line);line=''}line+=ch}}if(line)out.push(line);return out.length?out:['']}

 const pages=[];let pg,y;const bottom=H-M;
 const ink='#172033',muted='#475569',blue='#2451B8',grid='#000000';
 function text(t,x,top,size,bold,ink,align='left'){if(!t)return;const tw=measure(t,size,bold);const left=align==='right'?x-tw:align==='center'?x-tw/2:x;
 pg.pdf.push('BT /'+(bold?'F2':'F1')+' '+fmt(size)+' Tf '+rgb(ink)+' rg 1 0 0 1 '+fmt(left)+' '+fmt(H-top-size)+' Tm '+literal(t)+' Tj ET');
 pg.svg.push('<text x="'+fmt(left)+'" y="'+fmt(top+size)+'" font-family="Arial, Helvetica, sans-serif" font-size="'+fmt(size)+'" font-weight="'+(bold?'700':'400')+'" fill="'+ink+'">'+xml(t)+'</text>')}
 function rect(x,t,w,h,ink){pg.pdf.push(rgb(ink)+' rg '+fmt(x)+' '+fmt(H-t-h)+' '+fmt(w)+' '+fmt(h)+' re f');pg.svg.push('<rect x="'+fmt(x)+'" y="'+fmt(t)+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+ink+'"/>')}
 function line(x1,t1,x2,t2,width=.3,ink='#000000'){pg.pdf.push(rgb(ink)+' RG '+fmt(width)+' w '+fmt(x1)+' '+fmt(H-t1)+' m '+fmt(x2)+' '+fmt(H-t2)+' l S');pg.svg.push('<path d="M'+fmt(x1)+' '+fmt(t1)+'L'+fmt(x2)+' '+fmt(t2)+'" stroke="'+ink+'" stroke-width="'+width+'" fill="none"/>')}



 if(!a||(!a.selection&&(!a.sum||!Array.isArray(a.units)||!Array.isArray(a.jobs)))||(a.selection&&!Array.isArray(a.selection.rows)))throw Error('Data sensus belum tersedia.');
 const sum=a.sum,limit=H-M-4;
 const printed=norm(a.printed);
 function page(title){
  check(s);pg={pdf:[],svg:[]};pages.push(pg);
  const hx=reportPaper.headerSide*pt,hy=reportPaper.headerTop*pt;
  pg.pdf.push('q 33 0 0 33 '+fmt(hx)+' '+fmt(H-hy-33)+' cm /Logo Do Q');
  pg.svg.push('<image href="'+logoData+'" x="'+fmt(hx)+'" y="'+fmt(hy)+'" width="33" height="33"/>');
  text(reportPaper.brand,hx+40,hy+1,12,true,blue);
  text(reportPaper.address,hx+40,hy+17,8.5,false,muted);
  line(hx,hy+39,W-hx,hy+39,.7,blue);
  y=M;
  text(title,M,y,15,true,ink);y+=22;
  text('Data per '+printed,M,y,9,false,muted);y+=21;
 }
 function bars(x,top,width,title,rows,color=blue){
  text(title,x,top,10.5,true,blue);let t=top+16;
  const visible=rows.filter(([,v])=>Number(v)>0),max=Math.max(1,...visible.map(([,v])=>Number(v)||0));
  if(!visible.length){text('Belum ada data',x,t,8,false,muted);return t+13}
  const labelW=width*.65,barW=width-labelW-22;
  for(const [label,value] of visible){
   const lines=wrap(label,labelW-4,8.5,false),h=Math.max(13,lines.length*10+2);
   lines.forEach((v,i)=>text(v,x,t+i*10,8.5,false,ink));
   rect(x+labelW,t+3,barW,5,'#E2E8F0');rect(x+labelW,t+3,barW*Number(value)/max,5,color);
   text(String(value),x+width,t,8.5,true,ink,'right');t+=h;
  }return t;
 }
 const birthFormat=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const birthLabel=value=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?birthFormat.format(d):value;
 };
 if(a.selection){
  const selected=a.selection.rows;
  page('Data Warga');
  const criteria=wrap('Filter: '+(norm(a.selection.label)||'Semua warga'),BW,9,false);
  for(const t of criteria){if(y+12>limit)page('Data Warga - lanjutan');text(t,M,y,9,false,muted);y+=12}
  text('Jumlah hasil: '+selected.length+' jiwa',M,y,10,true,blue);y+=20;
  const filtered=selected.map(r=>[
   r[0],r[1],[r[3],r[2]].filter(Boolean).join(' / '),
   [r[4]==='Laki-laki'?'L':r[4]==='Perempuan'?'P':'',r[10]!==''&&r[10]!=null?r[10]+' th':'',birthLabel(r[5])].filter(Boolean).join(' / '),
   [r[6],r[7]].filter(Boolean).join(' / '),[r[8],r[9]].filter(Boolean).join(' / ')
  ]);
  const widths=[20,40,BW*.25,BW*.19,BW*.23,BW-60-BW*.67];
  table('Data Warga',['No','Rumah','Nama / hubungan','JK / usia / lahir','Pekerjaan / profesi','Kontak / pendidikan'],widths,filtered,[0],{size:8.5,pad:2});
  const footerTop=H-M/2-7;
  pages.forEach((p,i)=>{pg=p;line(M,footerTop,W-M,footerTop,.3,grid);text('Flamboyan 4',M,footerTop+5,8,false,muted);text('Halaman '+(i+1)+' / '+pages.length,W-M,footerTop+5,8,false,muted,'right')});
  finishReportVector(s,pages,W,H,logo);return;
 }
 page('Rekap Kependudukan');
 const kpis=[['Unit rumah',sum.houses],['KK tercatat',sum.kk],['Jiwa tercatat',sum.people]];
 const kw=BW/3;
 kpis.forEach(([label,value],i)=>{const x=M+i*kw;text(label,x,y,9,false,muted);text(String(value),x,y+13,22,true,blue)});
 y+=43;line(M,y,W-M,y,.5,grid);y+=10;
 const total=Number(sum.houses)||0,done=Number(sum.recorded)||0,percentage=total?Math.round(done/total*100):0;
 text(done+' dari '+total+' rumah sudah didata ('+percentage+'%)',M,y,9,false,ink);
 y+=14;rect(M,y,BW,5,'#E2E8F0');if(percentage>0)rect(M,y,BW*Math.max(0,Math.min(100,percentage))/100,5,blue);y+=18;
 const gap=18,cw=(BW-gap)/2,right=M+cw+gap;
 const sex=[['Laki-laki',sum.male],['Perempuan',sum.female],['Belum diisi',sum.unknown]];
 const purpose=sum.purpose.map(([k,v])=>[k.replace(' (unit)',''),v]);
 const housing=sum.status.filter(([k])=>!k.startsWith('Rumah kosong')).map(([k,v])=>[k.replace(' (unit)',''),v]);
 const occupation=sum.occupancy.map(([k,v])=>[k.replace(' (jiwa)',''),v]);
 let ly=bars(M,y,cw,'Jenis kelamin (jiwa)',sex),ry=bars(right,y,cw,'Peruntukan rumah (unit)',purpose,'#15803D');
 ly=bars(M,ly+13,cw,'Kelompok usia (jiwa)',sum.age);
 ry=bars(right,ry+13,cw,'Status hunian (unit)',housing);
 ly=bars(M,ly+13,cw,'Status anak (jiwa)',sum.childActivity);
 ry=bars(right,ry+13,cw,'Penghuni menurut hunian (jiwa)',occupation);
 y=Math.max(ly,ry)+13;
 const employment=Array.isArray(sum.employment)?sum.employment:[['Belum diisi (usia 18+)',sum.adultJobUnknown||0]];
 const jobs=a.jobs.slice(1).map(r=>[r[0],Number(r[1])]);
 const note='Grafik menampilkan kategori berjumlah lebih dari nol. Fasilitas/usaha yang juga dihuni: '+sum.mixed+' unit. KK dan jiwa hanya berdasarkan profil terisi.';
 const noteLines=wrap(note,BW,8,false);
 function barsHeight(rows){return 16+Math.max(13,rows.filter(([,v])=>Number(v)>0).reduce((n,[k])=>n+Math.max(13,wrap(k,cw*.65-4,8.5,false).length*10+2),0))}
 if(y+Math.max(barsHeight(employment),barsHeight(jobs))+noteLines.length*10+12<=limit){
  y=Math.max(bars(M,y,cw,'Status pekerjaan (jiwa)',employment),bars(right,y,cw,'Profesi warga (jiwa)',jobs,'#15803D'))+10;
 }else{
  page('Rekap Pekerjaan dan Profesi');
  // Long distributions paginate rather than dropping categories.
  for(const [title,rows,color] of [['Status pekerjaan (jiwa)',employment,blue],['Profesi warga (jiwa)',jobs,'#15803D']]){
   const visible=rows.filter(([,v])=>Number(v)>0);
   if(!visible.length){y=bars(M,y,BW,title,[],color)+12;continue}
   for(let i=0;i<visible.length;){let chunk=[],h=16;while(i<visible.length){const row=visible[i],rh=Math.max(13,wrap(row[0],BW*.65-4,8.5,false).length*10+2);if(y+h+rh>limit-35)break;chunk.push(row);h+=rh;i++}if(!chunk.length){page('Rekap Pekerjaan dan Profesi');continue}y=bars(M,y,BW,title,chunk,color)+12;if(i<visible.length)page('Rekap Pekerjaan dan Profesi')}
  }
 }
 for(const l of noteLines){if(y+10>limit)page('Catatan rekap');text(l,M,y,8,false,muted);y+=10}
 function table(title,headers,widths,rows,numeric=[],opts={}){
  const xs=[M];for(const w of widths)xs.push(xs.at(-1)+w);
  const size=opts.size||8.5,pad=opts.pad??2,leading=size+1.5;
  const model=(r,head=false)=>{const fs=head?size:size;const lines=r.map((v,i)=>wrap(v,widths[i]-6,fs,head));return {raw:r,lines,fs,h:Math.max(leading+2*pad,...lines.map(v=>v.length*leading+2*pad)),head}};
  const header=model(headers,true);
  function draw(r){
   if(r.head)rect(M,y,BW,r.h,'#EAF1FF');
   else if(opts.tint?.(r.raw))rect(M,y,BW,r.h,'#FEE2E2');
   line(M,y,W-M,y,.3,grid);
   r.lines.forEach((lines,i)=>{const center=numeric.includes(i);lines.forEach((v,j)=>text(v,center?(xs[i]+xs[i+1])/2:xs[i]+3,y+pad+j*leading,r.fs,r.head,ink,center?'center':'left'));});
   y+=r.h;
  }
  function start(){draw(header)}
  const list=rows.length?rows:[headers.map((_,i)=>i===0?'Tidak ada data':'')];
  if(y+header.h+model(list[0]).h>limit)page(title);
  start();
  for(const raw of list){const r=model(raw);if(y+r.h>limit){line(M,y,W-M,y,.3,grid);page(title+' - lanjutan');start()}if(y+r.h>limit)throw Error('Baris laporan terlalu panjang.');draw(r)}
  line(M,y,W-M,y,.3,grid);y+=5;
 }
 page('Data Rumah');
 const units=a.units.slice(1).map(r=>{
  const purpose=r[9]||'Belum diisi',status=r[2]||'—',owner=norm(r[5]);
  const name=purpose==='Rumah kosong'?(owner&&!/^[-–—]+$/.test(owner)?'Pemilik: '+owner:'—'):(r[10]||r[3]||'—');
  const use=purpose==='Tempat tinggal'?status:purpose==='Belum diisi'||purpose==='Rumah kosong'?purpose:purpose+(r[11]==='Ya'?' / '+status:'');
  return [r[0],r[1],name,use,r[4]===''?'—':r[4]];
 });
 const widths=[22,44,BW-22-44-127-28,127,28];
 table('Data Rumah',['No','Rumah','Nama / fasilitas','Status / peruntukan','Jiwa'],widths,units,[0,4],{size:8,pad:1.25,tint:r=>r[3]==='Rumah kosong'});
 // Household blocks keep family members together and avoid repeated house numbers.
 page('Data Anggota Keluarga');
 const members=Array.isArray(a.members)?a.members.slice(1):[],groups=new Map();
 for(const r of members){const house=norm(r[1])||'Rumah belum diketahui';if(!groups.has(house))groups.set(house,[]);groups.get(house).push(r)}
 const memberWidths=[BW*.34,BW*.18,BW*.27,BW*.21],mx=[M];memberWidths.forEach(w=>mx.push(mx.at(-1)+w));
 const memberHeads=['Nama / hubungan','JK / tanggal lahir','Pekerjaan / profesi','Kontak / pendidikan'];
 const headH=Math.max(...memberHeads.map((v,i)=>wrap(v,memberWidths[i]-10,8,true).length*9.5))+7;
 const groupH=23,leading=10;
 function memberModel(r){
  const values=[
   [[r[3],true],[r[2],false]],
   [[r[4],false],[birthLabel(r[5]),false]],
   [[r[6],false],[r[7],false]],
   [[r[8],false],[r[9],false]]
  ];
  const cells=values.map((items,i)=>items.filter(([v])=>norm(v)).flatMap(([v,bold],j)=>wrap(v,memberWidths[i]-10,8.5,bold).map(t=>({t,bold,color:i===0&&j===0?ink:muted}))));
  return {cells,h:Math.max(24,...cells.map(c=>c.length*leading+6))};
 }
 function groupHeader(house,count,continued=false){
  rect(M,y,BW,groupH,'#EAF1FF');
  text(house+(continued?' (lanjutan)':''),M+6,y+5,10.5,true,blue);
  text(count+' jiwa',W-M-6,y+6,9,true,blue,'right');
  y+=groupH;
  memberHeads.forEach((v,i)=>wrap(v,memberWidths[i]-10,8,true).forEach((t,j)=>text(t,mx[i]+5,y+3+j*9.5,8,true,muted)));
  y+=headH;line(M,y,W-M,y,.35,grid);
 }
 function drawMember(model){
  model.cells.forEach((cell,i)=>cell.forEach((v,j)=>text(v.t,mx[i]+5,y+3+j*leading,8.5,v.bold,v.color)));
  y+=model.h;line(M,y,W-M,y,.25,'#CBD5E1');
 }
 if(!groups.size){text('Belum ada anggota keluarga tercatat.',M,y,9,false,muted);y+=19}
 for(const [house,rows] of groups){
  const models=rows.map(memberModel),header=groupH+headH,total=header+models.reduce((n,r)=>n+r.h,0);
  // Move intact households to the next page when they fit on a fresh page.
  const capacity=limit-(M+43);
  if(total<=capacity&&y+total>limit)page('Data Anggota Keluarga - lanjutan');
  if(y+header+models[0].h>limit)page('Data Anggota Keluarga - lanjutan');
  groupHeader(house,rows.length);
  for(const model of models){
   if(y+model.h>limit){page('Data Anggota Keluarga - lanjutan');groupHeader(house,rows.length,true)}
   if(y+model.h>limit)throw Error('Data anggota keluarga terlalu panjang untuk satu halaman.');
   drawMember(model);
  }
  y+=12;
 }
 if(y+38>limit)page('Pengesahan');
 text('Mengetahui,',W-M,y+3,9,false,ink,'right');
 text(reportPaper.approval,W-M,y+25,9,true,ink,'right');
 // Keep the footer inside the reserved bottom margin, separate from the report body.
 const footerTop=H-M/2-7;
 pages.forEach((p,i)=>{pg=p;line(M,footerTop,W-M,footerTop,.3,grid);text('Flamboyan 4',M,footerTop+5,8,false,muted);text('Halaman '+(i+1)+' / '+pages.length,W-M,footerTop+5,8,false,muted,'right')});
 finishReportVector(s,pages,W,H,logo);
}
async function openCensus(data,options={}){
 const s=session(options.title||'Rekap Kependudukan Flamboyan 4');
 s.report=normalizeReportPaper({...window.F4WebsitePresentation?.report?.(),accent:'#2451B8'});
 try{await renderCensusVector(s,data)}catch(e){fail(s,e)}
}

async function renderBankAdminVector(s,d){
 const reportPaper=s.report,W=210*pt,H=297*pt,M=14*pt,BW=W-2*M,headerX=M,headerTop=reportPaper.headerTop*pt;
 const fmt=n=>Number(n.toFixed(3)).toString(),norm=v=>String(v??'').replace(/\s+/g,' ').trim();
 const cp={'€':128,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'…':133};
 const literal=v=>'('+Array.from(String(v)).map(c=>{let n=cp[c]??c.charCodeAt(0);if(n>255)n=63;return n===40||n===41||n===92?'\\'+String.fromCharCode(n):n<32||n>126?'\\'+n.toString(8).padStart(3,'0'):c}).join('')+')';
 const xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const rgb=h=>h.slice(1).match(/../g).map(v=>fmt(parseInt(v,16)/255)).join(' ');

 const root=d.querySelector('#v10Print');if(!root)throw Error('Sumber laporan administrasi tidak tersedia.');
 const title=norm(root.querySelector('h1')?.textContent||'LAPORAN ADMINISTRASI'),period=norm(root.querySelector('h1+p')?.textContent||''),individual=title==='LAPORAN SETORAN WARGA',member=title.startsWith('LAPORAN TABUNGAN WARGA');
 const src=reportPaper.logoURL;
 const response=await fetch(new URL(src,location.origin),{credentials:'same-origin'});
 if(!response.ok)throw Error('Logo kop laporan tidak dapat dimuat.');
 const logoURL=URL.createObjectURL(await response.blob());s.urls.push(logoURL);
 const logoImg=new Image();logoImg.src=logoURL;await logoImg.decode();check(s);
 const cv=document.createElement('canvas');cv.width=256;cv.height=256;const ctx=cv.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);const f=Math.min(256/logoImg.naturalWidth,256/logoImg.naturalHeight);
 ctx.drawImage(logoImg,(256-logoImg.naturalWidth*f)/2,(256-logoImg.naturalHeight*f)/2,logoImg.naturalWidth*f,logoImg.naturalHeight*f);
 const logoBlob=await new Promise((ok,bad)=>cv.toBlob(b=>b?ok(b):bad(Error('Logo tidak terbentuk.')),'image/jpeg',.98));
 const logo=new Uint8Array(await logoBlob.arrayBuffer());let bs='';for(let i=0;i<logo.length;i+=8192)bs+=String.fromCharCode(...logo.subarray(i,i+8192));const logoData='data:image/jpeg;base64,'+btoa(bs);

 function measure(t,fs,bold){ctx.font=(bold?'bold ':'')+fs+'px Arial';return ctx.measureText(t).width}
 function wrap(t,w,fs,bold){const out=[];let line='';for(const word of norm(t).split(' ')){if(!word)continue;const test=line?line+' '+word:word;if(measure(test,fs,bold)<=w-.6){line=test;continue}if(line){out.push(line);line=''}for(const ch of word){if(line&&measure(line+ch,fs,bold)>w-.6){out.push(line);line=''}line+=ch}}if(line)out.push(line);return out.length?out:['']}

 const pages=[];let pg,y;const bottom=H-M;
 const ink='#171717',muted='#404040',blue='#2451B8',success='#07875E',grid='#000000',pale='#F2F6FF';
 function text(t,x,top,size,bold,ink,align='left'){if(!t)return;const tw=measure(t,size,bold);const left=align==='right'?x-tw:align==='center'?x-tw/2:x;
 pg.pdf.push('BT /'+(bold?'F2':'F1')+' '+fmt(size)+' Tf '+rgb(ink)+' rg 1 0 0 1 '+fmt(left)+' '+fmt(H-top-size)+' Tm '+literal(t)+' Tj ET');
 pg.svg.push('<text x="'+fmt(left)+'" y="'+fmt(top+size)+'" font-family="Arial, Helvetica, sans-serif" font-size="'+fmt(size)+'" font-weight="'+(bold?'700':'400')+'" fill="'+ink+'">'+xml(t)+'</text>')}
 function rect(x,t,w,h,ink){pg.pdf.push(rgb(ink)+' rg '+fmt(x)+' '+fmt(H-t-h)+' '+fmt(w)+' '+fmt(h)+' re f');pg.svg.push('<rect x="'+fmt(x)+'" y="'+fmt(t)+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+ink+'"/>')}
 function line(x1,t1,x2,t2,width=.3,ink='#000000'){pg.pdf.push(rgb(ink)+' RG '+fmt(width)+' w '+fmt(x1)+' '+fmt(H-t1)+' m '+fmt(x2)+' '+fmt(H-t2)+' l S');pg.svg.push('<path d="M'+fmt(x1)+' '+fmt(t1)+'L'+fmt(x2)+' '+fmt(t2)+'" stroke="'+ink+'" stroke-width="'+width+'" fill="none"/>')}


 // Member e-statement reuses native PDF text, logo and pagination primitives.
 // Administration and public reports retain their existing layout.
 const statementNode=root.querySelector('.f4-member-statement-data');
 if(statementNode){
  const a=JSON.parse(statementNode.textContent),accent=blue,red='#B42318',gold='#946200',soft='#E2E8F0',footerY=H-M+4,limit=H-M-15;
  const money=n=>(n<0?'- Rp ':'Rp ')+Math.abs(n).toLocaleString('id-ID');
  const amount=n=>n?money(n):'–',kg=n=>n?(n/1000).toLocaleString('id-ID',{maximumFractionDigits:3}):'–';
  function page(first=false){
   pg={pdf:[],svg:[]};pages.push(pg);
   const t=36;
   pg.pdf.push('q 28 0 0 28 '+fmt(M)+' '+fmt(H-t-28)+' cm /Logo Do Q');
   pg.svg.push('<image href="'+logoData+'" x="'+fmt(M)+'" y="'+fmt(t)+'" width="28" height="28"/>');
   text('Bank Sampah Flamboyan 4',M+34,t+2,11,true,accent);
   text('RT 001 RW 026 - Pesona Kahuripan 2',M+34,t+16,8,false,muted);
   text('E-statement tabungan',W-M,t+1,10,true,ink,'right');
   const numberLines=wrap('No. '+a.number,BW*.43,7.5,false);
   numberLines.forEach((l,i)=>text(l,W-M,t+15+i*9,7.5,false,muted,'right'));
   y=t+42+Math.max(0,numberLines.length-1)*9;line(M,y,W-M,y,.8,accent);y+=15;
   text(first?'Statement tabungan':'Statement tabungan (lanjutan)',M,y,15,true,ink);y+=25;
   const cols=[BW*.35,BW*.25,BW*.4],meta=[['Pemilik tabungan',a.name],['Blok rumah',a.house],['Periode',a.period]];
   let x=M,h=0;
   meta.forEach(([label,value],i)=>{text(label,x,y,8.5,false,muted);const lines=wrap(value,cols[i]-9,10,true);lines.forEach((l,j)=>text(l,x,y+12+j*12,10,true,ink));h=Math.max(h,12+lines.length*12);x+=cols[i]});
   y+=h+15;
  }
  function ensure(h){if(y+h>limit)page();if(y+h>limit)throw Error('Bagian e-statement terlalu panjang.');}
  function note(value){const lines=wrap(value,BW,8.5,false);ensure(lines.length*11+5);for(const l of lines){text(l,M,y,8.5,false,muted);y+=11;}y+=5;}
  function section(label){text(label,M,y,11,true,ink);y+=19;}
  function table(label,heads,widths,rows,{font=9,pad=4}={}){
   const xs=[M];widths.forEach(w=>xs.push(xs.at(-1)+w));
   const cell=(v,i,head,total)=>{const size=head?Math.min(8.2,font):font,bold=head||total,w=widths[i]-2*pad;const value=String(v?.value??v??'');return {lines:wrap(value,w,size,bold),size,bold,align:v?.align||'left',color:v?.color||ink};};
   const rowModel=(values,head=false,total=false)=>{const cells=values.map((v,i)=>cell(v,i,head,total));return {cells,head,total,h:Math.max(head?24:23,...cells.map(c=>c.lines.length*(c.size+2)+8))};};
   const head=rowModel(heads,true),data=rows.map(r=>rowModel(r.values,false,r.total));
   function draw(r){const top=y;r.cells.forEach((c,i)=>{const x=c.align==='right'?xs[i+1]-pad:c.align==='center'?(xs[i]+xs[i+1])/2:xs[i]+pad;let t=top+(r.h-c.lines.length*(c.size+2))/2;c.lines.forEach(l=>{text(l,x,t,c.size,c.bold,c.color,c.align);t+=c.size+2})});y+=r.h;line(M,y,W-M,y,r.head||r.total?.55:.25,r.head||r.total?grid:soft);}
   function begin(continued){section(label+(continued?' (lanjutan)':''));draw(head);}
   ensure(19+head.h+(data[0]?.h||0)+(data[1]?.total?data[1].h:0));begin(false);
   for(let i=0;i<data.length;i++){const r=data[i],extra=data[i+1]?.total?data[i+1].h:0;if(y+r.h+extra>limit){page();begin(true);}if(y+r.h+extra>limit)throw Error('Baris e-statement terlalu panjang.');draw(r);}
   y+=17;
  }
  const R=(value,color)=>({value,align:'right',color}),C=value=>({value,align:'center'});
  page(true);
  const summary=[['Saldo awal',a.opening],['Masuk',a.masuk],['Dicairkan',a.cair],['Koreksi',a.koreksi],['Saldo akhir',a.closing]],cw=BW/5;
  const sums=summary.map(([label,value])=>({label,value,lines:wrap(money(value),cw-14,11,true)})),sh=34+Math.max(...sums.map(g=>g.lines.length))*13;
  ensure(sh+22);line(M,y,W-M,y,.7,accent);
  sums.forEach((g,i)=>{const x=M+i*cw;if(i)line(x,y+7,x,y+sh-7,.3,soft);text(g.label,x+7,y+9,8.5,false,muted);g.lines.forEach((l,j)=>text(l,x+7,y+22+j*13,11,true,g.value<0?red:g.label==='Masuk'&&g.value>0?success:ink));});
  y+=sh;line(M,y,W-M,y,.7,accent);y+=7;
  if(a.pendingCount){
   const caption='Bagian saldo dari setoran dalam periode ini';
   text('Menunggu penjualan',M+7,y+4,9,true,ink);
   text(caption,M+117,y+5,8.5,false,muted);
   text(money(a.pendingEstimate),W-M-7,y+2,13,true,gold,'right');
   y+=24;line(M,y,W-M,y,.35,soft);y+=7;
  }
  y+=8;
  const ledgerWidths=[24,74,BW-24-74-4*71,71,71,71,71];
  const ledgerRows=[{values:[C('–'),a.openingDate,'Saldo awal',R('–'),R('–'),R('–'),R(money(a.opening))]},
   ...a.rows.map(r=>({values:[C(r.no),r.date,r.label,R(amount(r.masuk),r.masuk>0?success:ink),R(amount(r.cair)),R(amount(r.koreksi),r.koreksi<0?red:ink),R(money(r.saldo))]}))];
  table('Riwayat tabungan',[C('No'),'Tanggal','Keterangan',R('Masuk'),R('Dicairkan'),R('Koreksi'),R('Saldo')],ledgerWidths,ledgerRows);
  if(!a.rows.length)note('Tidak ada mutasi tabungan pada periode ini.');
  if(a.weighed.length){
   // Allocate by the actual printed weights. Never repeat a deposit or its total
   // across groups of columns. Very wide catalogs use code/weight pairs.
   const codes=a.types,numberW=20,dateW=62,totalW=44,statusW=68;
   const available=BW-numberW-dateW-totalW-statusW,pad=codes.length>10?1.75:3;
   const widthsAt=font=>codes.map((code,i)=>{
    let w=Math.max(measure(code,Math.min(8.2,font),true),measure(kg(a.totals[i]),font,true));
    for(const row of a.weighed)w=Math.max(w,measure(kg(row.weights[i]),font,false));
    return w+2*pad+1;
   });
   const sum=values=>values.reduce((n,v)=>n+v,0);
   let font=9,widths=widthsAt(font);
   while(font>8&&sum(widths)>available){font-=.5;widths=widthsAt(font);}
   const compact=!codes.length||sum(widths)>available;
   const extra=(available-sum(widths))/Math.max(1,codes.length);
   const columns=compact?[available]:widths.map(w=>w+extra);
   const values=weights=>compact?[weights.map((w,i)=>w?codes[i]+'='+kg(w):'').filter(Boolean).join('  •  ')||'–']:weights.map(v=>R(kg(v)));
   const rows=a.weighed.map(r=>({values:[C(r.no),r.date,...values(r.weights),R(kg(r.total)),{value:r.status,color:success}]}));
   rows.push({total:true,values:[C(''),'Jumlah',...values(a.totals),R(kg(a.total)),'']});
   table('Setoran sampah (kg)',[C('No'),'Tanggal',...(compact?['Kode dan berat']:codes.map(code=>R(code))),R('Total'),'Status'],
    [numberW,dateW,...columns,totalW,statusW],rows,{font:compact?9:font,pad});
  }else{ensure(35);section('Setoran sampah (kg)');note('Tidak ada setoran pada periode ini.');}
  // The attribution belongs in the existing footer, with no signature block.
  for(let i=0;i<pages.length;i++){
   pg=pages[i];line(M,footerY,W-M,footerY,.35,soft);
   text('Humas Flamboyan 4',M,footerY+7,8,true,ink);
   text(a.printed,W/2,footerY+7,7.5,false,muted,'center');
   text('Halaman '+(i+1)+' dari '+pages.length,W-M,footerY+7,7.5,false,muted,'right');
  }
  finishReportVector(s,pages,W,H,logo);return;
 }

 let mode='admin',sectionNumber=0;
 function start(){
  pg={pdf:[],svg:[]};pages.push(pg);
  const pageTitle=individual?'Laporan setoran warga':member?'Laporan tabungan warga':mode==='finance'?'Rincian keuangan':'Laporan administrasi';
  pg.pdf.push('q 29 0 0 29 '+fmt(headerX)+' '+fmt(H-headerTop-29)+' cm /Logo Do Q');
  pg.svg.push('<image href="'+logoData+'" x="'+fmt(headerX)+'" y="'+fmt(headerTop)+'" width="29" height="29"/>');
  text('BANK SAMPAH FLAMBOYAN 4',headerX+35,headerTop+1,12,true,blue);
  text(reportPaper.address,headerX+35,headerTop+15,8.5,false,muted);
  line(M,headerTop+39,W-M,headerTop+39,.6,blue);
  y=headerTop+53;
  text(pageTitle,M,y,22,true,ink);y+=29;
  for(const l of wrap(period,BW,9,false)){text(l,M,y,9,false,muted);y+=12}
  y+=9;
 }
 function need(h){if(y+h>bottom)start();if(y+h>bottom)throw Error('Bagian laporan terlalu tinggi untuk satu halaman.')}
 function paragraph(value,fs=9,bold=false,color=ink){
  for(const l of wrap(value,BW,fs,bold)){need(fs+4);text(l,M,y,fs,bold,color);y+=fs+4}y+=3;
 }
 function heading(value){paragraph(value,11,true,ink)}
 function metrics(kind){
  const items=[...root.querySelectorAll('.f4-admin-print-metric')].filter(e=>e.dataset.metricGroup===kind);if(!items.length)return;
  const cw=BW/items.length,group=items.map(e=>({label:wrap(e.querySelector('small')?.textContent,cw-8,9,false),value:wrap(e.querySelector('strong')?.textContent,cw-8,13,true)}));
  const labels=Math.max(...group.map(g=>g.label.length)),values=Math.max(...group.map(g=>g.value.length)),h=labels*11+values*19+17;
  need(h+10);line(M,y,W-M,y,.45,grid);y+=8;
  group.forEach((g,j)=>{const x=M+(j+.5)*cw;g.label.forEach((l,k)=>text(l,x,y+k*11,9,false,j===0?blue:muted,'center'));g.value.forEach((l,k)=>text(l,x,y+labels*11+3+k*19,j===0&&g.value.length===1?18:13,true,j===0?blue:ink,'center'))});
  y+=h-8;line(M,y,W-M,y,.45,grid);y+=12;
 }
 function sectionHeading(label,continued=false,detail=''){
  if(!continued)sectionNumber++;
  text(String(sectionNumber).padStart(2,'0'),M,y+1,10,true,blue);
  const room=BW-26-(detail?measure(detail,8,false)+12:0);
  const lines=wrap(label+(continued?' (lanjutan)':''),Math.max(70,room),12,true);
  lines.forEach((l,i)=>text(l,M+24,y+i*14,12,true,ink));
  if(detail)text(detail,W-M,y+3,8,false,muted,'right');
  y+=lines.length*14+7;
 }
 function analysisCharts(section){
  const groups=['composition','residents'].map(kind=>{
   const g=section.querySelector('[data-chart-kind="'+kind+'"]');
   return {total:Math.max(0,Number(g?.dataset.total)||0),rows:[...g?.querySelectorAll('[data-grams]')||[]].map(e=>({name:norm(e.textContent),grams:Math.max(0,Number(e.dataset.grams)||0),color:e.dataset.color})).filter(r=>r.grams>0)};
  });
  const [mix,residents]=groups;if(!mix.rows.length||!residents.rows.length||!mix.total||!residents.total)return;
  const contributionTitle=individual?'Berat per penimbangan':'Kontribusi warga';
  const kg=g=>(g/1000).toLocaleString('id-ID',{maximumFractionDigits:3}),pct=v=>v.toLocaleString('id-ID',{style:'percent',maximumFractionDigits:2});
  const palette=['#F58B11','#2451B8','#F4CE00','#8B31D6','#11B6CC','#F33282','#E00924','#07A86F','#A7D900','#5D74E0','#FA6544','#1479DD'];
  const gap=15,fs=8,lead=10;
  function ring(cx,cy,outer,inner,a,b,color){
   if(b<=a)return;const steps=Math.max(2,Math.ceil((b-a)/(Math.PI/60))),p=[];
   for(let i=0;i<=steps;i++){const t=a+(b-a)*i/steps;p.push([cx+outer*Math.cos(t),cy+outer*Math.sin(t)])}
   for(let i=steps;i>=0;i--){const t=a+(b-a)*i/steps;p.push([cx+inner*Math.cos(t),cy+inner*Math.sin(t)])}
   pg.pdf.push(rgb(color)+' rg '+p.map(([x,t],i)=>fmt(x)+' '+fmt(H-t)+(i?' l':' m')).join(' ')+' h f');
   pg.svg.push('<path d="'+p.map(([x,t],i)=>(i?'L':'M')+fmt(x)+' '+fmt(t)).join(' ')+'Z" fill="'+color+'"/>');
  }
  function rows(g,w,donut){
   const valueW=Math.max(26,...g.rows.map(row=>measure(kg(row.grams),fs,false)+6));
   const percentW=Math.max(34,...g.rows.map(row=>measure(pct(row.grams/g.total),fs,true)+5));
   const artW=donut?72:0;
   const nameW=donut?w-artW-valueW-percentW-10:Math.max(66,Math.min(w*.39,w-valueW-percentW-42));
   const barW=donut?0:w-nameW-valueW-percentW-7;
   if(nameW<25||!donut&&barW<18)return null;
   const data=g.rows.map((row,i)=>{const lines=wrap(row.name.replace(/\s*•\s*/g,' '),nameW-(donut?10:3),fs,false);return {...row,lines,weight:kg(row.grams),share:pct(row.grams/g.total),height:Math.max(12,lines.length*lead+2),color:donut?(row.color||window.F4WasteColor?.(row.name)||palette[i%palette.length]):blue};});
   return {g,data,w,artW,nameW,barW,valueW,percentW,height:data.reduce((n,r)=>n+r.height,0),donut};
  }
  function drawDonut(model,x,top,h){
   const cx=x+33,cy=top+h/2;let angle=-Math.PI/2;
   for(const row of model.data){const end=angle+Math.PI*2*row.grams/model.g.total;ring(cx,cy,31,24,angle,end,row.color);angle=end;}
   const value=kg(model.g.total);let size=12;while(size>7.5&&measure(value,size,true)>37)size-=.5;
   text(value,cx,cy-10,size,true,ink,'center');text('kg',cx,cy+3,8,false,muted,'center');
  }
  function drawRows(model,x,top,start,end){
   const {g,w,artW,nameW,barW,valueW,percentW,donut}=model;
   const max=Math.max(...g.rows.map(r=>r.grams)),weightX=x+w-percentW-valueW/2,shareX=x+w-percentW/2;
   for(let i=start;i<end;i++){
    const r=model.data[i],t=top+(r.height-r.lines.length*lead)/2,baseline=top+(r.height-lead)/2;
    const nx=x+artW;
    if(donut)rect(nx,t+2,5,5,r.color);
    r.lines.forEach((l,k)=>text(l,nx+(donut?9:0),t+k*lead,fs,false,ink));
    if(!donut)rect(x+nameW,top+(r.height-5)/2,barW*r.grams/max,5,blue);
    text(r.weight,weightX,baseline,fs,false,ink,'center');text(r.share,shareX,baseline,fs,true,ink,'center');
    top+=r.height;
   }
   return top;
  }
  const cw=(BW-gap)/2,left=rows(mix,cw,true),right=rows(residents,cw,false);
  const combined=left&&right&&mix.rows.length<=palette.length&&Math.max(left.height,right.height,65)<=260;
  const notes=[...section.querySelectorAll(':scope > p')].map(e=>norm(e.textContent));
  if(combined){
   const h=Math.max(left.height,right.height,65);
   need(h+62);
   sectionHeading(individual?'Analisis setoran':'Analisis kontribusi',false,'Persentase berat timbang aktif');
   text('Komposisi sampah',M,y,10,true,ink);text(contributionTitle,M+cw+gap,y,10,true,ink);y+=15;
   drawDonut(left,M,y,h);drawRows(left,M,y,0,left.data.length);drawRows(right,M+cw+gap,y,0,right.data.length);
   y+=h+6;
  }else{
   need(55);sectionHeading(individual?'Analisis setoran':'Analisis kontribusi',false,'Persentase berat timbang aktif');
   for(const [g,label] of [[mix,'Komposisi sampah'],[residents,contributionTitle]]){
    const model=rows(g,BW,false);let i=0;
    while(i<model.data.length){
     need(15+model.data[i].height+8);text(label+(i?' (lanjutan)':''),M,y,10,true,ink);y+=16;
     let end=i,h=0;while(end<model.data.length&&y+h+model.data[end].height+5<=bottom){h+=model.data[end].height;end++}
     if(end===i)throw Error('Label analisis terlalu panjang.');
     y=drawRows(model,M,y,i,end)+7;i=end;if(i<model.data.length)start();
    }
   }
  }
  // The reference uses only a concise methodology note; preserve discrepancy warnings.
  for(const note of notes.filter(t=>/^Catatan:/.test(t)))paragraph(note,8,false,muted);
  y+=4;
 }
 function tableSection(table,label){
  const headers=[...table.tHead?.rows||[]],body=[...table.tBodies].flatMap(t=>[...t.rows]),foot=[...table.tFoot?.rows||[]];
  if(!headers.length||(!body.length&&!foot.length)||body.length===1&&body[0].querySelector('.f4-report-empty')&&!foot.length)return;
  const count=[...headers[0].cells].reduce((n,c)=>n+c.colSpan,0),deposits=table.dataset.reportKind==='setoran',dateMatrix=deposits&&(individual||member);
  const fs=deposits?8.5:9,pad=deposits?2:4,lead=fs+2;
  function readRow(row,kind){
   const period=row.classList.contains('f4-report-period-row'),subtotal=row.classList.contains('f4-report-period-total');
   let col=0;
   const cells=[...row.cells].map(c=>{
    const start=col;col+=c.colSpan;
    const raw=norm(c.textContent),marker=c.classList.contains('f4-report-empty-cell');
    const numeric=c.classList.contains('f4-report-num')&&start!==0;
    return {start,span:c.colSpan,raw,marker,numeric,center:c.classList.contains('f4-report-center'),empty:!raw&&!marker};
   });
   if(col!==count)throw Error('Jumlah kolom laporan tidak sesuai.');
   return {cells,kind,period,subtotal,canceled:row.classList.contains('f4-report-row-canceled')};
  }
  const hh=headers.map(row=>readRow(row,'head')),bb=body.map(row=>readRow(row,'body')),ff=foot.map(row=>readRow(row,'foot'));
  const all=[...hh,...bb,...ff];
  function cellWidth(c,row){
   const bold=row.kind==='head'||row.kind==='foot'||row.subtotal||deposits&&c.start===count-1;
   return measure(c.raw,fs,bold)+2*pad+1;
  }
  let widths=[...table.querySelectorAll('colgroup col')].map(c=>parseFloat(c.style.width)||1);
  if(widths.length!==count)widths=Array(count).fill(1);
  if(deposits&&count>=4){
   const noW=Math.max(22,...all.flatMap(row=>row.cells.filter(c=>c.start===0&&c.span===1).map(c=>cellWidth(c,row))));
   const totalW=Math.max(42,...all.flatMap(row=>row.cells.filter(c=>c.start===count-1&&c.span===1).map(c=>cellWidth(c,row))));
   const kindW=Array.from({length:count-3},(_,i)=>Math.max(20,...all.flatMap(row=>row.cells.filter(c=>c.start===i+2&&c.span===1).map(c=>cellWidth(c,row)))));
   const nameW=BW-noW-totalW-kindW.reduce((a,b)=>a+b,0);
   // Never silently squeeze numbers into unreadable characters.
   if(nameW<132){
    // Print adjacent category panels with repeated names/periods; total only on final panel.
    const maxBody=BW-noW-132-totalW;let start=2;
    if(maxBody<20)throw Error('Margin laporan terlalu lebar untuk matriks penimbangan.');
    while(start<count-1){
     let end=start,used=0;
     while(end<count-1&&used+kindW[end-2]<=maxBody){used+=kindW[end-2];end++}
     if(end===start)throw Error('Angka setoran terlalu panjang untuk satu kolom.');
     renderPanel(start,end,noW,totalW,kindW.slice(start-2,end-2),end===count-1);
     start=end;
    }
    return;
   }
   renderPanel(2,count-1,noW,totalW,kindW,true);return;
  }
  // Financial ledgers reserve measured widths for amounts and dates.
  const numericCols=Array.from({length:count},(_,i)=>all.some(row=>row.cells.some(c=>c.start===i&&c.span===1&&c.numeric)));
  const base=widths.reduce((a,b)=>a+b,0),fixed=widths.map((w,i)=>numericCols[i]||i===0?Math.max(i===0?22:36,...all.flatMap(row=>row.cells.filter(c=>c.start===i&&c.span===1).map(c=>cellWidth(c,row)))):0);
  const fixedSum=fixed.reduce((a,b)=>a+b,0),freeWeight=widths.reduce((n,w,i)=>n+(fixed[i]?0:w),0);
  if(fixedSum<BW*.68&&freeWeight)widths=widths.map((w,i)=>fixed[i]||(BW-fixedSum)*w/freeWeight);
  else widths=widths.map(w=>BW*w/base);
  renderGrid(all,widths,label,false);
  function renderPanel(from,to,noW,totalW,kindWidths,last){
   const totalColumn=last?totalW:0;
   const nameW=BW-noW-totalColumn-kindWidths.reduce((n,w)=>n+w,0);
   const cols=[0,1,...Array.from({length:to-from},(_,i)=>from+i),...(last?[count-1]:[])];
   const houseW=43,panelWidths=[noW,...(dateMatrix?[nameW]:[nameW-houseW,houseW]),...kindWidths,...(last?[totalW]:[])];
   const mapped=all.map(row=>{
    if(row.period)return {...row,cells:[{...row.cells[0],start:0,span:cols.length+(dateMatrix?0:1)}]};
    const cells=[];
    if(row.kind==='foot'||row.subtotal)cells.push({...row.cells[0],start:0,span:dateMatrix?2:3});
    for(const old of cols){
     if((row.kind==='foot'||row.subtotal)&&old<2)continue;
     const cell=row.cells.find(c=>c.start===old);
     if(!cell)throw Error('Kolom matriks tidak tersedia.');
     if(old===1&&!dateMatrix){const parts=cell.raw.split(/\s*[•·]\s*/);cells.push({...cell,raw:row.kind==='head'?'Nama warga':parts[0]+(row.canceled?' (Batal)':''),start:1,span:1});cells.push({...cell,raw:row.kind==='head'?'Rumah':parts.slice(1).join(' · '),start:2,span:1,center:true,empty:row.kind!=='head'&&!parts.slice(1).join('')});}
     else cells.push({...cell,start:cols.indexOf(old)+(old>1&&!dateMatrix?1:0),span:1,center:cell.center||dateMatrix&&old===1,raw:row.kind==='head'&&old===count-1?'kg':cell.raw});
    }
    return {...row,cells};
   });
   const full=from===2&&to===count-1;
   const codes=hh[0].cells.filter(c=>c.start>=from&&c.start<to).map(c=>c.raw);
   renderGrid(mapped,panelWidths,label+(full?'':' · '+codes[0]+'–'+codes[codes.length-1]),true,last);
  }
  function renderGrid(rows,ww,sectionLabel,matrix,lastTotal=true){
   const xs=[M];ww.forEach(w=>xs.push(xs.at(-1)+w));
   const n=ww.length;
   const models=rows.map(row=>{
    const cells=row.cells.map(c=>{
     const l=xs[c.start],right=xs[c.start+c.span],width=right-l-2*pad;
     const bold=row.kind==='head'||row.kind==='foot'||row.subtotal||row.period||matrix&&lastTotal&&c.start===n-1;
     const person=false;
     const parts=person?c.raw.split(/\s*[•·]\s*/):[c.raw];
     const name=parts[0]+(row.canceled&&person?' (Batal)':'');
     const house=person?parts.slice(1).join(' · '):'';
     const val=c.empty?'':person?name:c.raw;
     let size=fs;
     if(c.numeric&&!c.marker){while(size>8&&measure(val,size,bold)>width-.6)size-=.25;if(measure(val,size,bold)>width-.6&&matrix)throw Error('Angka setoran tidak muat dalam kolom.');}
     const lines=wrap(val,Math.max(3,width),size,bold),secondary=house?wrap(house,Math.max(3,width),8,false):[];
     const align=row.period||row.subtotal&&c.start===0||row.kind==='foot'&&c.start===0?'left':c.marker||c.empty||c.start===0||c.numeric||matrix&&c.start>=2||c.center?'center':'left';
     return {...c,l,right,bold,size,lines,secondary,align,h:lines.length*lead+secondary.length*10};
    });
    return {...row,cells,height:Math.max(matrix?17:23,...cells.map(c=>c.h+2*pad))};
   });
   const heads=models.filter(row=>row.kind==='head'),data=models.filter(row=>row.kind!=='head');
   const bandH=matrix?17:0,headH=heads.reduce((a,b)=>a+b.height,0)+bandH;
   function draw(row){
    const isHead=row.kind==='head',total=row.kind==='foot'||row.subtotal,top=y;
    if(isHead)rect(M,y,BW,row.height,matrix?pale:blue);
    if(total)rect(M,y,BW,row.height,pale);
    for(const c of row.cells){
     const x=c.align==='right'?c.right-pad:c.align==='center'?(c.l+c.right)/2:c.l+pad+(row.period?4:0);
     let t=top+(row.height-c.h)/2;
     if(c.marker||c.empty&&row.kind==='body'&&!row.period){rect((c.l+c.right-5)/2,top+(row.height-3.6)/2,5,3.6,'#d1d1d1');}
     else{for(const l of c.lines){text(l,x,t,c.size,c.bold,isHead&&!matrix?'#ffffff':ink,c.align);t+=lead}for(const l of c.secondary){text(l,x,t,8,false,muted,c.align);t+=10}}
    }
    if(matrix&&!isHead&&!row.period){const split=xs[dateMatrix?2:3];line(split,top,split,top+row.height,.45,grid);if(lastTotal)line(xs[n-1],top,xs[n-1],top+row.height,.45,grid);}
    y+=row.height;line(M,y,W-M,y,isHead||total||row.period?.55:.28,grid);
   }
   function begin(continued){
    sectionHeading(sectionLabel,continued,matrix?'':table.dataset.reportKind==='setoranBank'?'':'Rupiah (Rp)');
    if(matrix){
     rect(M,y,BW,bandH,blue);
     const end=lastTotal?xs[n-1]:W-M;
     const split=xs[dateMatrix?2:3];
     text(dateMatrix?'PENIMBANGAN':'IDENTITAS WARGA',(M+split)/2,y+3,8,true,'#ffffff','center');
     text('BERAT PER JENIS (kg)',(split+end)/2,y+3,8,true,'#ffffff','center');
     if(lastTotal)text('TOTAL',W-M-ww[n-1]/2,y+3,8,true,'#ffffff','center');
     y+=bandH;
    }
    heads.forEach(draw);
   }
   function pair(i){const r=data[i],next=data[i+1];return (r.period||next?.subtotal||next?.kind==='foot')&&next?next.height:0}
   need(headH+(data[0]?.height||0)+pair(0)+38);begin(false);
   for(let i=0;i<data.length;i++){
    const row=data[i],extra=pair(i);
    if(y+row.height+extra>bottom){
     start();begin(true);
     if(matrix&&!row.period&&!row.subtotal&&row.kind!=='foot'){const previous=data.slice(0,i).reverse().find(r=>r.period);if(previous&&y+previous.height+row.height+extra<=bottom)draw(previous)}
    }
    if(y+row.height+extra>bottom)throw Error('Satu baris laporan melebihi tinggi halaman.');
    draw(row);
   }
   y+=14;
  }
 }
 const children=[...root.children],analysis=children.find(n=>n.matches('[data-f4-analysis-charts]'));
 const entries=[];let label='';
 for(const node of children){
  if(node.matches('h2')){label=norm(node.textContent);continue}
  if(node.matches('table')){entries.push({node,label:label||'Rincian'});label='';}
 }
 const admin=entries.filter(e=>e.node.dataset.reportKind==='setoran'&&[...e.node.tBodies].some(t=>t.rows.length)),finance=entries.filter(e=>e.node.dataset.reportKind!=='setoran'&&[...e.node.tBodies].some(t=>t.rows.length));
 const notes=children.filter(n=>n.matches('p')&&!n.matches('h1+p'));

 function signature(){
  need(53);line(M,y,W-M,y,.45,grid);y+=8;
  text('Mengetahui,',W-M-74,y,9,false,ink,'center');text(reportPaper.approval,W-M-74,y+30,9,true,ink,'center');y+=45;
 }
 if(admin.length||!finance.length||member){
  start();metrics(member?'finance':'admin');
  if(member)for(const e of finance)tableSection(e.node,e.label);
  for(const e of admin)tableSection(e.node,e.label);
  const legend=children.find(n=>n.matches('.f4-bank-code-legend'));
  if(legend){
   const codes=[...legend.querySelectorAll('.f4-bank-code-grid>span')],col=BW/3;
   for(let i=0;i<codes.length;i+=3){
    const group=codes.slice(i,i+3).map(e=>wrap(e.textContent,col-9,8,false)),h=Math.max(...group.map(g=>g.length))*10+2;
    need(h);group.forEach((g,j)=>g.forEach((l,k)=>text(l,M+j*col,y+k*10,8,false,ink)));y+=h;
   }
   need(13);rect(M,y+4,5,3.6,'#d1d1d1');text('Penanda kotak: tidak ada setoran pada jenis tersebut. Satuan kg.',M+11,y,8,false,muted);y+=18;
  }
  if(analysis)analysisCharts(analysis);
  if(!finance.length||member){for(const p of notes)paragraph(p.textContent,8,false,muted);signature();}
 }
 if(finance.length&&!member){
  if(admin.length)signature();
  mode='finance';sectionNumber=0;start();metrics('finance');
  for(const e of finance)tableSection(e.node,e.label);
  for(const p of notes)paragraph(p.textContent,8,false,muted);
  signature();
 }
 for(let i=0;i<pages.length;i++){pg=pages[i];line(M,H-M+8,W-M,H-M+8,.45,grid);text('Bank Sampah Flamboyan 4',M,H-M+13,8,false,muted);text((i+1)+' / '+pages.length,W-M,H-M+13,8,false,muted,'right')}
 finishReportVector(s,pages,W,H,logo);
}

// Draw the paginated print DOM as native PDF text and shapes. Only genuine
// images/charts are JPEG XObjects; never flatten an entire paper to an image.
function layoutVectorBlob(pages,W,H){
 const enc=new TextEncoder(),parts=[],offsets=[0];let size=0,next=7;
 const num=n=>Number(n.toFixed(3)).toString();
 function put(v){const b=typeof v==='string'?enc.encode(v):v;parts.push(b);size+=b.byteLength??b.size}
 function object(id,body){offsets[id]=size;put(id+' 0 obj\n');put(body);put('\nendobj\n')}
 function stream(id,dict,body){offsets[id]=size;put(id+' 0 obj\n<< '+dict+' /Length '+(body.byteLength??body.size)+' >>\nstream\n');put(body);put('\nendstream\nendobj\n')}
 const ids=pages.map(p=>({page:next++,content:next++,images:p.images.map(()=>next++)}));
 put('%PDF-1.4\n%F4LayoutVector\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(v=>v.page+' 0 R').join(' ')+'] >>');
 ['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique'].forEach((name,i)=>object(i+3,'<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>'));
 pages.forEach((p,i)=>{
  const id=ids[i],resources=id.images.map((v,j)=>'/Im'+j+' '+v+' 0 R').join(' ');
  object(id.page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+num(W)+' '+num(H)+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> /XObject << '+resources+' >> >> /Contents '+id.content+' 0 R >>');
  stream(id.content,'',enc.encode(p.pdf.join('\n')+'\n'));
  p.images.forEach((im,j)=>stream(id.images[j],'/Type /XObject /Subtype /Image /Width '+im.w+' /Height '+im.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',im.blob));
 });
 const cross=size;put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+cross+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
async function renderLayoutVector(s,d,papers,spec){
 const W=spec.w*pt,H=spec.h*pt,k=72/96,fmt=n=>Number(n.toFixed(3)).toString();
 const cp={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
 const visible=t=>Array.from(t,c=>cp[c]!==undefined||c.charCodeAt(0)>=32&&c.charCodeAt(0)<=126||c.charCodeAt(0)>=160&&c.charCodeAt(0)<=255?c:({'→':'›','←':'‹','✓':'✓','−':'-','×':'x'}[c]||'?')).join('').replace(/✓/g,'+');
 const literal=t=>'('+Array.from(t,c=>{const n=cp[c]??c.charCodeAt(0);return n===40||n===41||n===92?'\\'+String.fromCharCode(n):n<32||n>126?'\\'+n.toString(8).padStart(3,'0'):c}).join('')+')';
 const utf16=t=>'<FEFF'+Array.from({length:t.length},(_,i)=>t.charCodeAt(i).toString(16).padStart(4,'0')).join('')+'>';
 const xml=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 function color(value){
  const m=String(value).match(/rgba?\(([^)]+)\)/);if(!m)return null;
  const a=m[1].split(/[,\s/]+/).filter(Boolean).map(Number),alpha=a[3]??1;if(alpha<=0)return null;
  const channels=a.slice(0,3).map(v=>Math.round(Math.max(0,Math.min(255,v*alpha+255*(1-alpha)))));
  return {pdf:channels.map(v=>fmt(v/255)).join(' '),svg:'#'+channels.map(v=>v.toString(16).padStart(2,'0')).join('')};
 }
 const ink=color('rgb(23,32,51)'),ctx=d.createElement('canvas').getContext('2d'),pages=[];
 for(let i=0;i<papers.length;i++){
  check(s);s.info.textContent='Membuat halaman '+(i+1)+' dari '+papers.length+'…';
  const paper=papers[i],origin=paper.getBoundingClientRect(),p={pdf:[],svg:[],images:[]};
  const fills=[],edges=[],content=[],seen=new Set(),pending=[];pages.push(p);
  const box=r=>({x:(r.left-origin.left)*k,y:(r.top-origin.top)*k,w:r.width*k,h:r.height*k});
  const inPaper=b=>b.w>.01&&b.h>.01&&b.x<W&&b.y<H&&b.x+b.w>0&&b.y+b.h>0;
  const rect=(b,c)=>{if(!c||!inPaper(b))return;fills.push([c.pdf+' rg '+fmt(b.x)+' '+fmt(H-b.y-b.h)+' '+fmt(b.w)+' '+fmt(b.h)+' re f','<rect x="'+fmt(b.x)+'" y="'+fmt(b.y)+'" width="'+fmt(b.w)+'" height="'+fmt(b.h)+'" fill="'+c.svg+'"/>'])};
  function line(x,y,x2,y2,w,c){
   if(!c||!w)return;const key=[x,y,x2,y2,w,c.svg].map(v=>typeof v==='number'?fmt(v):v).join(',');
   if(seen.has(key))return;seen.add(key);
   edges.push([c.pdf+' RG '+fmt(w)+' w '+fmt(x)+' '+fmt(H-y)+' m '+fmt(x2)+' '+fmt(H-y2)+' l S','<path d="M'+fmt(x)+' '+fmt(y)+'L'+fmt(x2)+' '+fmt(y2)+'" fill="none" stroke="'+c.svg+'" stroke-width="'+fmt(w)+'"/>']);
  }
  function textRun(t,b,style){
   if(!t.trim()||!inPaper(b))return;
   if(style.textTransform==='uppercase')t=t.toLocaleUpperCase('id-ID');else if(style.textTransform==='lowercase')t=t.toLocaleLowerCase('id-ID');
   const size=parseFloat(style.fontSize)*k;if(!(size>0))return;
   const bold=Number(style.fontWeight)>=600||style.fontWeight==='bold',italic=/italic|oblique/.test(style.fontStyle),font=1+(bold?1:0)+(italic?2:0),c=color(style.color)||ink,v=visible(t);
   ctx.font=(italic?'italic ':'')+(bold?'bold ':'')+size+'px Arial';
   const m=ctx.measureText(v),baseline=b.y+b.h-(m.fontBoundingBoxDescent??size*.22);
   const stretch=Math.max(10,Math.min(300,b.w/Math.max(.1,m.width)*100));
   const cmd='BT /F'+font+' '+fmt(size)+' Tf '+c.pdf+' rg '+fmt(stretch)+' Tz 1 0 0 1 '+fmt(b.x)+' '+fmt(H-baseline)+' Tm '+literal(v)+' Tj ET';
   content.push([v===t?cmd:'/Span << /ActualText '+utf16(t)+' >> BDC '+cmd+' EMC','<text x="'+fmt(b.x)+'" y="'+fmt(baseline)+'" font-family="Arial,Helvetica,sans-serif" font-size="'+fmt(size)+'" font-weight="'+(bold?'700':'400')+'" font-style="'+(italic?'italic':'normal')+'" fill="'+c.svg+'" textLength="'+fmt(b.w)+'" lengthAdjust="spacingAndGlyphs" xml:space="preserve">'+xml(v)+'</text>']);
  }
  function drawText(node,style){
   const value=node.data;if(!value.trim())return;
   const range=d.createRange(),runs=[];let run=null;
   function add(from,to){
    range.setStart(node,from);range.setEnd(node,to);
    const rs=[...range.getClientRects()].filter(r=>r.width>.01&&r.height>.01);
    if(rs.length>1&&to-from>1){for(let j=from;j<to;j++)add(j,j+1);return}
    if(!rs.length)return;const b=box(rs[0]),t=value.slice(from,to);
    if(run&&Math.abs(run.b.y-b.y)<.35&&Math.abs(run.b.x+run.b.w-b.x)<1.2){run.t+=t;run.b.w=b.x+b.w-run.b.x;}
    else{run={t,b};runs.push(run)}
   }
   for(const token of value.matchAll(/\S+|\s+/g))add(token.index,token.index+token[0].length);
   for(const r of runs)textRun(r.t.replace(/[\t\r\n]+/g,' '),r.b,style);
   range.detach?.();
  }
  async function graphic(node,b){
   let img=node,url;
   try{
    if(node.localName==='svg'){
     const copy=node.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',String(Math.max(1,b.w/k)));copy.setAttribute('height',String(Math.max(1,b.h/k)));
     const src=[node,...node.querySelectorAll('*')],dest=[copy,...copy.querySelectorAll('*')];
     src.forEach((e,j)=>{const cs=d.defaultView.getComputedStyle(e);for(const prop of ['fill','stroke','stroke-width','stroke-dasharray','stroke-dashoffset','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','text-anchor','opacity','color'])dest[j].style.setProperty(prop,cs.getPropertyValue(prop))});
     url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));img=new Image();img.src=url;await img.decode();
    }
    const scale=Math.min(3,1600/Math.max(b.w/k,b.h/k)),canvas=d.createElement('canvas');canvas.width=Math.max(1,Math.ceil(b.w/k*scale));canvas.height=Math.max(1,Math.ceil(b.h/k*scale));
    const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/jpeg',.96),blob=await new Promise((ok,bad)=>canvas.toBlob(v=>v?ok(v):bad(Error('Gambar tidak terbentuk.')),'image/jpeg',.96));
    const index=p.images.length;p.images.push({w:canvas.width,h:canvas.height,blob});
    return ['q '+fmt(b.w)+' 0 0 '+fmt(b.h)+' '+fmt(b.x)+' '+fmt(H-b.y-b.h)+' cm /Im'+index+' Do Q','<image href="'+data+'" x="'+fmt(b.x)+'" y="'+fmt(b.y)+'" width="'+fmt(b.w)+'" height="'+fmt(b.h)+'"/>'];
   }finally{if(url)URL.revokeObjectURL(url)}
  }
  function visit(node,parentStyle){
   if(node.nodeType===3){if(parentStyle)drawText(node,parentStyle);return}
   if(node.nodeType!==1)return;
   const st=d.defaultView.getComputedStyle(node);if(st.display==='none'||st.visibility==='hidden'||Number(st.opacity)===0)return;
   const b=box(node.getBoundingClientRect());
   if(node.matches('img,svg,canvas')){if(inPaper(b)){const slot=content.length;content.push(null);pending.push(graphic(node,b).then(v=>{content[slot]=v}))}return}
   if(inPaper(b)&&st.display!=='contents'){
    rect(b,color(st.backgroundColor));
    const sides=[['Top',b.x,b.y,b.x+b.w,b.y],['Right',b.x+b.w,b.y,b.x+b.w,b.y+b.h],['Bottom',b.x,b.y+b.h,b.x+b.w,b.y+b.h],['Left',b.x,b.y,b.x,b.y+b.h]];
    // Thin black grid, even if a legacy report still declares a heavy border.
    const cell=node.matches('td,th')&&node.closest('table');
    for(const [side,x,y,x2,y2] of sides){const w=parseFloat(st['border'+side+'Width'])*k;if(w&&st['border'+side+'Style']!=='none')line(x,y,x2,y2,cell ? .35 : Math.min(w,1),cell?color('rgb(0,0,0)'):color(st['border'+side+'Color']))}
   }
   for(const child of node.childNodes)visit(child,st);
  }
  visit(paper);await Promise.all(pending);check(s);
  for(const entry of [...fills,...edges,...content])if(entry){p.pdf.push(entry[0]);p.svg.push(entry[1])}
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+fmt(W)+'" height="'+fmt(H)+'" viewBox="0 0 '+fmt(W)+' '+fmt(H)+'"><rect width="100%" height="100%" fill="white"/>'+p.svg.join('')+'</svg>';
  imagePage(s,new Blob([svg],{type:'image/svg+xml'}),Math.round(W),Math.round(H));paper.remove();
  // Yield between pages, so cancel and navigation remain responsive.
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 ready(s,layoutVectorBlob(pages,W,H),spec.label+' · PDF teks');
}

async function openHTML(html,options={}){
 const parsed=new DOMParser().parseFromString(html,'text/html');const s=session(options.title||parsed.title||'Laporan Flamboyan 4');
 s.report=normalizeReportPaper(options.reportDesign||window.F4WebsitePresentation?.report?.()||{});
 try{
  if(parsed.querySelector('#v10Print .f4-member-statement-data')){await renderBankAdminVector(s,parsed);return}
  if(parsed.querySelector('#v10Print .f4-admin-print-summary')&&/^(LAPORAN ADMINISTRASI|LAPORAN SETORAN WARGA|LAPORAN TABUNGAN WARGA — FLAMBOYAN 4)$/.test(parsed.querySelector('#v10Print h1')?.textContent.trim()||'')){await renderBankAdminVector(s,parsed);return}
  if(options.vectorRT===true||parsed.querySelector('.rt-table,.handover .humas')&&parsed.querySelector('.rt-head,.headtext .periode')){await renderRtVector(s,parsed);return}
  const {d,source,spec}=await makeFrame(s,html,options);check(s);
  const pages=paginate(d,source,spec);await assets(s,d);
  await renderLayoutVector(s,d,pages,spec);
 }catch(e){fail(s,e)}
}
// Preview native vector reports without converting their download into page images.
async function openVector(build,options={}){
 const s=session(options.title||'Laporan Flamboyan 4');
 try{
  const result=await build();check(s);
  if(!(result.blob instanceof Blob)||result.blob.type!=='application/pdf'||!result.pages?.length)throw Error('Dokumen PDF vektor tidak tersedia.');
  for(const p of result.pages)imagePage(s,p.blob,p.w,p.h);
  ready(s,result.blob,options.label||'A4 portrait');
 }catch(e){fail(s,e)}
}
async function openImage(blob,filename){
 const s=session(String(filename||'Resi Flamboyan 4').replace(/\.[a-z]+$/i,''));
 try{const u=URL.createObjectURL(blob);s.urls.push(u);const img=new Image();img.src=u;await img.decode();check(s);imagePage(s,blob,img.naturalWidth,img.naturalHeight);const w=105,h=w*img.naturalHeight/img.naturalWidth;ready(s,pdfBlob(s.pages,w,h),'Resi')}catch(e){fail(s,e)}
}
const style=el(document,'style');style.dataset.f4Persistent='shell';style.textContent=
'.f4-pdf-dialog{box-sizing:border-box;width:min(94vw,900px);height:min(94dvh,1100px);max-width:none;max-height:none;margin:auto;padding:0;border:0;border-radius:16px;background:#fff;color:#26344f;font:14px/1.4 system-ui,sans-serif;overflow:hidden;box-shadow:0 12px 48px #17223842}.f4-pdf-dialog[open]{display:flex;flex-direction:column}.f4-pdf-dialog::backdrop{background:#16203780}.f4-pdf-head,.f4-pdf-foot{display:flex;flex:none;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:#fff}.f4-pdf-head{border-bottom:1px solid #e5e7eb}.f4-pdf-foot{border-top:1px solid #e5e7eb}.f4-pdf-head strong,.f4-pdf-title{display:block}.f4-pdf-title{font-size:12px;color:#64748b;overflow-wrap:anywhere}.f4-pdf-close,.f4-pdf-download{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:0;border-radius:10px;padding:0 14px;font:650 14px system-ui;cursor:pointer}.f4-pdf-close{color:#334155;background:transparent;width:44px;padding:0}.f4-pdf-download{background:var(--f4-nav,#5145cd);color:white}.f4-pdf-download:disabled{opacity:.5;cursor:default}.f4-pdf-dialog svg{width:20px;height:20px}.f4-pdf-pages{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:16px;background:#e7eaf0;text-align:center}.f4-pdf-page{display:block;width:min(100%,720px);height:auto;margin:0 auto 16px;background:#fff;box-shadow:0 2px 8px #17223826}.f4-pdf-info{color:#64748b;font-size:12px}.f4-pdf-error{color:#a61f31}.f4-pdf-render-frame{position:fixed;left:-20000px;top:0;border:0;pointer-events:none}@media(max-width:767px){.f4-pdf-dialog{width:100%;height:100dvh;max-height:100dvh;border-radius:0}.f4-pdf-pages{padding:10px}.f4-pdf-foot{padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}}';
document.head.append(style);window.F4PdfEngine={openHTML,openImage,openVector,openCensus,close};
document.addEventListener('f4:portal-changed',close);window.addEventListener('pagehide',close);
})();
/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/portal-live/transaction-receipts.js",function(__f4){


/* Flamboyan 4 — reusable JPG receipt preview, download and share.
 * Presentation only: never changes ledgers or marks an unfinished transaction paid.
 * Call only with a validated, active record from an authenticated D1 history view. */
(()=>{
 'use strict';
 if(__f4.window.F4TransactionReceipt)return;
 let blob=null,url='',filename='',priorOverflow='';
 const p=n=>(0,__f4.globals.String)(n||'').padStart(2,'0');
 const money=n=>'Rp '+__f4.globals.Math.round((0,__f4.globals.Number)(n)||0).toLocaleString('id-ID');
 const text=v=>(0,__f4.globals.String)(v==null||v===''?'-':v).replace(/\s+/g,' ').trim();
 const safePart=s=>text(s).replace(/[^a-z0-9-]+/gi,'-').replace(/^-|-$/g,'').slice(0,44)||'Transaksi';
 const svgIcon=name=>{
  const paths={
   x:'<path d="M18 6 6 18M6 6l12 12"/>',
   download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
   share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.8 13.5 6.4 4M15.2 6.5l-6.4 4"/>'
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>';
 };
 const receiptDialog=()=>__f4.globals.document.querySelector('#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog');
 function mount(scope){
  const bank=scope==='bank',existing=receiptDialog();
  if(existing){
   if(existing.dataset.scope===(bank?'bank':'book'))return;
   close();existing.remove();
  }
  const style=__f4.globals.document.createElement('style');
  style.id='f4-tx-receipt-style';
  style.textContent=
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog)[hidden]{display:none}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog){position:fixed;inset:0;z-index:2300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(17,24,39,.68)}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-card{width:min(100%,520px);max-height:min(92dvh,920px);display:flex;flex-direction:column;overflow:hidden;border-radius:20px;background:#fff;box-shadow:0 20px 60px #1118;color:#1f2937}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-top{flex:none;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e5e7eb;gap:10px}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-top strong{font-size:16px}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) button{font:inherit;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid #d1d5db;border-radius:11px;background:#fff;color:#334155;min-height:42px;padding:8px 12px;cursor:pointer}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-image-wrap{overflow:auto;background:#F7F8FA;flex:1 1 auto;min-height:0;overflow-anchor:none;padding:14px;text-align:center}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) img{display:block;width:min(100%,410px);height:auto;margin:0 auto;border-radius:7px}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-admin-actions{display:flex;gap:8px;flex-wrap:wrap;padding:11px 16px;border-top:1px solid #e6ecdf;background:#f9fbf8}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-admin-actions button{flex:1 1 140px;min-height:40px;background:#fff7da;border-color:#e6dfb6;color:#174630;font-size:12px;font-weight:750}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-actions{flex:none;display:flex;gap:9px;padding:12px 16px;justify-content:flex-end;border-top:1px solid #e5e7eb}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-actions button{flex:1}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) .f4-tx-primary{background:#2451B8;color:#fff;border-color:#2451B8}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog)[data-scope=bank] .f4-tx-primary{background:#157347;border-color:#157347}' +
   ':is(#f4-tx-receipt-dialog,#f4-book-tx-receipt-dialog) button:focus-visible{outline:3px solid #537ED7;outline-offset:2px}' +
   '#f4-book-tx-receipt-dialog .f4-tx-close{flex:none;border:0;background:transparent;color:#2451B8;width:36px;height:36px;min-height:36px;padding:0}' +
   '#f4-book-tx-receipt-dialog .f4-tx-actions{justify-content:space-evenly;gap:12px;padding:8px 16px calc(8px + env(safe-area-inset-bottom,0px));background:#fff}' +
   '#f4-book-tx-receipt-dialog .f4-tx-actions button{min-width:0;min-height:44px;padding:8px;border:0;border-radius:0;background:transparent;color:#2451B8;font-size:13px;font-weight:650}' +
   '#f4-book-tx-receipt-dialog .f4-tx-actions button svg{width:20px;height:20px;flex:none}' +
   '@media(max-width:1023px){#f4-book-tx-receipt-dialog{align-items:stretch;justify-content:stretch;padding:0;background:#fff}#f4-book-tx-receipt-dialog .f4-tx-card{width:100%;height:100%;max-width:none;max-height:none;border-radius:0;box-shadow:none}#f4-book-tx-receipt-dialog .f4-tx-top{padding:calc(8px + env(safe-area-inset-top,0px)) 16px 8px}}';
  if(!__f4.globals.document.getElementById(style.id))__f4.globals.document.head.appendChild(style);
  const dialog=__f4.globals.document.createElement('div');
  dialog.id=bank?'f4-tx-receipt-dialog':'f4-book-tx-receipt-dialog';dialog.dataset.scope=bank?'bank':'book';dialog.hidden=true;dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','f4-tx-receipt-heading');
  dialog.innerHTML='<section class="f4-tx-card"><div class="f4-tx-top"><strong id="f4-tx-receipt-heading">Bukti transaksi</strong>'+
   '<button class="f4-tx-close" type="button" aria-label="Tutup" title="Tutup">'+svgIcon('x')+'</button></div>'+
   '<div class="f4-tx-image-wrap"><img id="f4-tx-receipt-preview" alt="Pratinjau bukti transaksi dalam format JPG"></div>'+
   (bank?'<div class="f4-tx-actions"><button class="f4-tx-pdf" type="button">PDF</button><button class="f4-tx-download" type="button">'+svgIcon('download')+' JPG</button>'+
   '<button class="f4-tx-share f4-tx-primary" type="button">'+svgIcon('share')+' Bagikan</button></div>':
   '<div class="f4-tx-actions"><button class="f4-tx-share" type="button"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 12H4v8h16v-8h-1"/></svg><span>Bagikan Resi</span></button>'+
   '<button class="f4-tx-download" type="button" aria-label="Unduh resi JPG"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg><span>Unduh</span></button></div>')+'</section>';
  dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
  dialog.querySelector('.f4-tx-close').onclick=close;
  dialog.querySelector('.f4-tx-download').onclick=download;
  if(bank)dialog.querySelector('.f4-tx-pdf').onclick=()=>{if(blob)__f4.globals.F4Pdf.openImage(blob,filename)};
  dialog.querySelector('.f4-tx-share').onclick=share;
  __f4.globals.document.body.appendChild(dialog);
 }
 function close(){
  const d=receiptDialog();
  if(d&&!d.hidden){
   d.hidden=true;
   d.querySelector('.f4-tx-image-wrap').scrollTop=0;
   __f4.globals.document.body.style.overflow=priorOverflow;
   __f4.window.F4MobileSheets?.refresh?.();
   d.querySelector('.f4-tx-admin-actions')?.remove?.();
  }
  if(url){__f4.globals.URL.revokeObjectURL(url);url='';}
  blob=null;
 }
 function download(){
  if(!blob||!url)return;
  const a=__f4.globals.document.createElement('a');a.href=url;a.download=filename;
  __f4.globals.document.body.appendChild(a);a.click();a.remove();
 }
 async function share(){
  if(!blob)return;
  const file=new __f4.globals.File([blob],filename,{type:'image/jpeg'});
  if(__f4.globals.navigator.share && __f4.globals.navigator.canShare?.({files:[file]})){
   try{await __f4.globals.navigator.share({files:[file],title:'Bukti Transaksi Flamboyan 4'});return;}
   catch(e){if(e.name==='AbortError')return;}
  }
  download();
 }

 function draw(record){
  // Visual is deliberately based on buildReceipt() in bookkeeping-extras.js:
  // white scalloped ticket, generous blue/green banner, clear amount,
  // two-column detail list, dashed separators and a mint status card.
  const bank=record.scope==='bank';
  const theme=bank?{
   primary:'#198653',accent:'#177947',ink:'#183127',secondary:'#587064',
   paper:'#eaf6ee',pale:'#e3f5e9',headText:'#ecfff2',line:'#cce3d4',
   decoration:'rgba(255,255,255,.09)'
  }:{
   primary:'#2451B8',accent:'#537ED7',ink:'#192B46',secondary:'#64748B',
   paper:'#F2F6FF',pale:'#F2F6FF',headText:'#DFE9FC',line:'#DFE9FC',
   decoration:'rgba(255,255,255,.07)'
  };
  const canvas=__f4.globals.document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)throw (0,__f4.globals.Error)('Browser tidak mendukung pembuatan JPG.');
  const W=900,X=86,R=814,CW=R-X;
  const font=(size,weight=500)=>(0,__f4.globals.String)(weight)+' '+size+'px system-ui,Arial,sans-serif';
  const wrap=(value,maxWidth,size=29,weight=700)=>{
   const source=text(value);
   ctx.font=font(size,weight);
   const words=source.split(' '),out=[];
   let current='';
   for(let word of words){
    const candidate=current?current+' '+word:word;
    if(ctx.measureText(candidate).width<=maxWidth){current=candidate;continue;}
    if(current){out.push(current);current='';}
    while(word&&ctx.measureText(word).width>maxWidth){
     let n=1;
     while(n<word.length&&ctx.measureText(word.slice(0,n+1)).width<=maxWidth)n++;
     out.push(word.slice(0,n));word=word.slice(n);
    }
    current=word;
   }
   if(current)out.push(current);
   return out.length?out:['-'];
  };
  function rect(c,x,y,w,h,r,fill){
   const rad=__f4.globals.Math.min(r,w/2,h/2);
   c.fillStyle=fill;c.beginPath();
   c.moveTo(x+rad,y);c.lineTo(x+w-rad,y);
   c.quadraticCurveTo(x+w,y,x+w,y+rad);
   c.lineTo(x+w,y+h-rad);c.quadraticCurveTo(x+w,y+h,x+w-rad,y+h);
   c.lineTo(x+rad,y+h);c.quadraticCurveTo(x,y+h,x,y+h-rad);
   c.lineTo(x,y+rad);c.quadraticCurveTo(x,y,x+rad,y);
   c.fill();
  }
  const status=text(record.status||'TERCATAT').toUpperCase();
  const complete=/^(LUNAS|TERBAYAR|DIBAYARKAN|DITERIMA|SUDAH DIBAYAR|TERKONFIRMASI)$/.test(status);
  const pending=/ESTIMASI|BELUM|SEBAGIAN|MENUNGGU|PROSES|PERIKSA|KURANG/.test(status);
  const green=complete;
  const indicator=green?'#d5f7e9':pending?'#fff0ce':'#e7f2ed';
  const indicatorInk=green?'#087554':pending?'#9b5506':theme.accent;
  const bannerTitle=(0,__f4.globals.String)(record.heading||
   (status==='LUNAS'||status==='TERBAYAR'||status==='SUDAH DIBAYAR'||status==='DIBAYARKAN'
    ?'Pembayaran Berhasil'
    :status==='TERKONFIRMASI'?'Setoran Terkonfirmasi'
    :status==='DITERIMA'?'Penjualan Diterima'
    :bank?'Transaksi Tercatat':'Transaksi Tercatat'));
  const subtitle=(0,__f4.globals.String)(record.title||'Bukti Transaksi');
  const details=[
   [bank?'Nama':'Nama warga',record.party||'-'],
   ['Nomor rumah',record.house||'-'],
   ['Tanggal '+(complete?'bayar':'transaksi'),record.date||'-'],
   ['Metode'+(complete?' bayar':''),record.method||'-']
  ];
  for(const field of __f4.globals.Array.isArray(record.details)?record.details:[]){
   if(__f4.globals.Array.isArray(field)&&field[0]&&field[1]!=null&&field[1]!=='')
    details.push([text(field[0]),text(field[1])]);
  }
  const rows=details.map(([label,value])=>({label,lines:wrap(value,438,29,700)}));
  const explicit=__f4.globals.Array.isArray(record.items)?record.items.filter(x=>x&&x.label):[];
  // An item line is used for non-itemized records, just as iuran has
  // its per-component rows. No extra money is implied or created.
  const items=(explicit.length?explicit:[{
   label:record.amountLabel||'Nominal transaksi',amount:(0,__f4.globals.Number)(record.amount)
  }]).map(x=>({
   lines:wrap(x.label,460,29,550),
   amount:__f4.globals.Number.isSafeInteger((0,__f4.globals.Number)(x.amount))?(0,__f4.globals.Number)(x.amount):null
  }));
  const identifier=text(record.id);
  const idLines=wrap(identifier,CW-40,24,650);
  const noteLines=wrap(record.note||'Bukti transaksi dari Flamboyan 4.',CW,22,500);
  const made=new __f4.globals.Intl.DateTimeFormat('id-ID',{
   day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',
   timeZone:'Asia/Jakarta'
  }).format(new __f4.globals.Date())+' WIB';
  const headerLines=wrap(bannerTitle,708,42,800);
  const subtitleLines=wrap(subtitle,710,25,500);
  const amountText=money(record.amount);
  const labelText=text(record.amountLabel||'TOTAL TRANSAKSI').toUpperCase();
  // Calculate size before drawing to keep receipt tight on tall phone screens.
  const top=28,headerY=53,headerH=278,amountY=365,detailsHeaderY=545;
  let y=584;
  for(const row of rows){row.y=y;y+=__f4.globals.Math.max(62,26+row.lines.length*38);}
  const detailsEnd=y+10,itemsHeaderY=detailsEnd+36;
  y=itemsHeaderY+39;
  for(const item of items){item.y=y;y+=__f4.globals.Math.max(57,25+item.lines.length*36);}
  const statusY=y+39,statusH=144;
  const metaY=statusY+statusH+39;
  const noteTop=metaY+70+idLines.length*34+48;
  const footerY=noteTop+noteLines.length*32+40;
  const paperBottom=footerY+140;
  const H=__f4.globals.Math.ceil(paperBottom+28);
  canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');
  if(!c)throw (0,__f4.globals.Error)('Tidak bisa menggambar resi.');
  c.fillStyle=theme.paper;c.fillRect(0,0,W,H);
  // Same ticket-cut geometry as the original Iuran Warga receipt.
  {
   const left=34,right=866,upper=top+3,lower=paperBottom-6;
   const corner=11,topRadius=10,notchRadius=22;
   const notchY=__f4.globals.Math.max(upper+60,__f4.globals.Math.min(lower-60,detailsEnd+2));
   const width=right-left-corner*2;
   const count=__f4.globals.Math.max(12,__f4.globals.Math.round(width/31));
   const step=width/count;
   c.save();
   c.fillStyle='#fff';
   c.shadowColor=bank?'rgba(14,72,40,.11)':'rgba(25,43,70,.10)';
   c.shadowBlur=13;c.shadowOffsetY=4;
   c.beginPath();c.moveTo(left+corner,upper);
   for(let i=0;i<count;i++){
    const x0=left+corner+i*step,cx=x0+step/2;
    c.lineTo(cx-topRadius,upper);
    c.arc(cx,upper,topRadius,__f4.globals.Math.PI,0,true);
   }
   c.lineTo(right-corner,upper);
   c.quadraticCurveTo(right,upper,right,upper+corner);
   c.lineTo(right,notchY-notchRadius);
   c.arc(right,notchY,notchRadius,-__f4.globals.Math.PI/2,__f4.globals.Math.PI/2,true);
   c.lineTo(right,lower-corner);
   c.quadraticCurveTo(right,lower,right-corner,lower);
   for(let i=count-1;i>=0;i--){
    const x0=left+corner+i*step,cx=x0+step/2;
    c.lineTo(cx+topRadius,lower);
    c.arc(cx,lower,topRadius,0,__f4.globals.Math.PI,true);
   }
   c.lineTo(left+corner,lower);
   c.quadraticCurveTo(left,lower,left,lower-corner);
   c.lineTo(left,notchY+notchRadius);
   c.arc(left,notchY,notchRadius,__f4.globals.Math.PI/2,-__f4.globals.Math.PI/2,true);
   c.lineTo(left,upper+corner);
   c.quadraticCurveTo(left,upper,left+corner,upper);
   c.closePath();c.fill();c.restore();
  }
  rect(c,51,headerY,798,headerH,17,theme.primary);
  c.fillStyle=theme.decoration;c.beginPath();
  c.arc(805,85,115,0,__f4.globals.Math.PI*2);c.fill();
  c.beginPath();c.arc(84,330,110,0,__f4.globals.Math.PI*2);c.fill();
  c.textAlign='center';
  c.fillStyle=theme.headText;c.font=font(bank?27:29,800);
  c.fillText(bank?'BANK SAMPAH FLAMBOYAN 4':'FLAMBOYAN 4',W/2,106,740);
  // White circular emblem, as in Iuran Warga. Use a clock mark when pending
  // so an estimate or unpaid sale never looks like payment confirmation.
  c.fillStyle='#fff';c.beginPath();c.arc(W/2,178,42,0,__f4.globals.Math.PI*2);c.fill();
  c.strokeStyle=theme.primary;c.lineWidth=8;c.lineCap='round';c.lineJoin='round';
  if(pending){
   c.beginPath();c.arc(W/2,178,23,0,__f4.globals.Math.PI*2);c.stroke();
   c.beginPath();c.moveTo(W/2,164);c.lineTo(W/2,179);c.lineTo(W/2+12,187);c.stroke();
  }else{
   c.beginPath();c.moveTo(W/2-18,178);c.lineTo(W/2-3,192);
   c.lineTo(W/2+22,164);c.stroke();
  }
  c.fillStyle='#fff';c.font=font(headerLines.length>1?32:42,800);
  headerLines.slice(0,2).forEach((line,i)=>
   c.fillText(line,W/2,headerLines.length>1?244+i*36:266,710));
  c.font=font(25,500);c.fillStyle=theme.headText;
  subtitleLines.slice(0,2).forEach((line,i)=>
   c.fillText(line,W/2,subtitleLines.length>1?295+i*26:302,710));
  c.fillStyle=theme.secondary;c.font=font(25,750);
  c.fillText(labelText,W/2,403,700);
  c.fillStyle=theme.primary;c.font=font(66,850);
  c.fillText(amountText,W/2,478,690);
  c.textAlign='left';
  function dash(yy){
   c.save();c.setLineDash([11,9]);
   c.strokeStyle=theme.line;c.lineWidth=2;
   c.beginPath();c.moveTo(X,yy);c.lineTo(R,yy);c.stroke();
   c.restore();
  }
  dash(514);
  c.fillStyle=theme.accent;c.font=font(26,800);
  c.fillText('DETAIL '+(complete?'PEMBAYARAN':'TRANSAKSI'),X,detailsHeaderY);
  for(const row of rows){
   c.fillStyle=theme.secondary;c.font=font(26,500);c.textAlign='left';
   c.fillText(row.label,X,row.y+29);
   c.fillStyle=theme.ink;c.font=font(29,700);c.textAlign='right';
   row.lines.forEach((part,i)=>c.fillText(part,R,row.y+30+i*38,445));
  }
  c.textAlign='left';dash(detailsEnd+2);
  c.fillStyle=theme.accent;c.font=font(26,800);
  c.fillText('RINCIAN '+(complete?'PEMBAYARAN':'TRANSAKSI'),X,itemsHeaderY);
  for(const item of items){
   c.fillStyle=theme.ink;c.font=font(29,550);c.textAlign='left';
   item.lines.forEach((part,i)=>c.fillText(part,X,item.y+27+i*36,480));
   if(item.amount!=null){
    c.fillStyle=theme.ink;c.font=font(29,750);c.textAlign='right';
    c.fillText(money(item.amount),R,item.y+27,260);
   }
  }
  c.textAlign='left';dash(statusY-18);
  rect(c,X,statusY,CW,statusH,17,indicator);
  c.fillStyle=indicatorInk;c.font=font(24,800);
  c.fillText('STATUS TRANSAKSI',X+26,statusY+40);
  c.font=font(40,850);
  c.fillText(status,X+26,statusY+95,CW-52);
  c.fillStyle=theme.secondary;c.font=font(24,650);
  c.fillText('Nomor transaksi',X,metaY+27);
  c.fillStyle=theme.ink;c.font=font(24,650);
  idLines.forEach((line,i)=>c.fillText(line,X,metaY+64+i*34,CW));
  c.fillStyle=theme.secondary;c.font=font(24,500);
  c.fillText('Dibuat: '+made,X,metaY+70+idLines.length*34+21,CW);
  c.fillStyle=theme.secondary;c.font=font(22,500);
  noteLines.forEach((line,i)=>c.fillText(line,X,noteTop+24+i*32,CW));
  dash(footerY-12);
  c.textAlign='center';c.fillStyle=theme.primary;c.font=font(26,800);
  c.fillText('Flamboyan 4',W/2,footerY+35);
  c.fillStyle=theme.secondary;c.font=font(22,500);
  c.fillText(bank?'Bukti transaksi dari Bank Sampah Flamboyan 4':
   'Bukti pembayaran dari Pembukuan Warga',W/2,footerY+68,CW);
  c.textAlign='left';
  return canvas;
 }
 async function open(record){
  if(!record||typeof record!=='object')throw (0,__f4.globals.Error)('Data resi tidak valid');
  if(!text(record.id)||text(record.id)==='-'||!__f4.globals.Number.isSafeInteger((0,__f4.globals.Number)(record.amount))||(0,__f4.globals.Number)(record.amount)<0)
   throw (0,__f4.globals.Error)('Nomor atau nominal transaksi tidak valid; resi ditolak');
  const canvas=draw(record);
  const data=await new __f4.globals.Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject((0,__f4.globals.Error)('Gagal membuat JPG')),'image/jpeg',.94));
  mount(record.scope);close();blob=data;
  filename='Resi-'+(record.scope==='bank'?'BankSampah':'Pembukuan')+'-'+safePart(record.id)+'.jpg';
  url=__f4.globals.URL.createObjectURL(blob);
  const dialog=receiptDialog();
  priorOverflow=__f4.globals.document.body.style.overflow||'';
  dialog.dataset.scope=record.scope==='bank'?'bank':'book';
  dialog.querySelector('#f4-tx-receipt-heading').textContent=record.title||'Bukti Transaksi';
  const preview=dialog.querySelector('#f4-tx-receipt-preview'),wrap=dialog.querySelector('.f4-tx-image-wrap');
  preview.width=canvas.width;preview.height=canvas.height;wrap.scrollTop=0;preview.src=url;
  // Optional operator actions are controls alongside the preview, NEVER
  // printed into the JPG and NEVER persisted in the transaction itself.
  if(record.scope==='bank'&&__f4.globals.Array.isArray(record.adminActions)&&record.adminActions.length){
   const footer=__f4.globals.document.createElement('div');
   footer.className='f4-tx-admin-actions';
   footer.setAttribute('aria-label','Tindakan administrasi penjualan');
   for(const item of record.adminActions){
    if(!item||typeof item.onClick!=='function'||!(0,__f4.globals.String)(item.label||'').trim())continue;
    const button=__f4.globals.document.createElement('button');button.type='button';
    button.textContent=(0,__f4.globals.String)(item.label);
    button.onclick=()=>{
     close();
     __f4.globals.Promise.resolve().then(()=>item.onClick()).catch(e=>{
      __f4.globals.console.error('Gagal memproses tindakan resi',e);
      __f4.window.f4UiDialog?.alert?.('Tindakan gagal: '+(e.message||e));
     });
    };
    footer.appendChild(button);
   }
   if(footer.childElementCount)dialog.querySelector('.f4-tx-actions').before(footer);
  }
  dialog.hidden=false;
  __f4.globals.document.body.style.overflow='hidden';
  if(record.scope==='bank')__f4.window.F4MobileSheets?.sync?.(dialog.querySelector('.f4-tx-card'));
  wrap.scrollTop=0;dialog.querySelector('.f4-tx-close').focus({preventScroll:true});
 }
 __f4.globals.document.addEventListener('keydown',e=>{const modal=receiptDialog();if(e.key==='Escape'&&modal&&!modal.hidden)close()});
 __f4.window.addEventListener('pagehide',close);
 __f4.window.F4TransactionReceipt={open,close};
})();

});

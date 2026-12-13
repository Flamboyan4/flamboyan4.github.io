/* Native vector report of the current analysis snapshot. No network or data writes. */
const W=595.276,H=841.89,M=36,B=W-2*M,END=H-M-20;
const enc=new TextEncoder(),n=v=>Number(v.toFixed(3)).toString();
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
const lit=v=>'('+clean(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/·/g,'/').replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&')+')';
const kg=v=>Number(v||0).toLocaleString('id-ID',{maximumFractionDigits:3})+' kg';
const rp=v=>'Rp '+Math.round(v||0).toLocaleString('id-ID');
const pct=v=>Number(v||0).toLocaleString('id-ID',{maximumFractionDigits:1})+'%';
const ink='#172f27',green='#087b56',muted='#465e54',gray='#d7e3dc';
const rgb=c=>(/^#[\da-f]{6}$/i.test(c)?c:'#07875E').slice(1).match(/../g).map(x=>n(parseInt(x,16)/255)).join(' ');
const measure=(v,fs)=>[...clean(v)].reduce((s,c)=>s+(c===' '?.29:/[ilI1.,:]/.test(c)?.3:/[MW@]/.test(c)?.9:.56)*fs,0);
function wrap(v,w,fs){
 const out=[];let row='';
 for(const word of clean(v).split(' ')){
  if(row&&measure(row+' '+word,fs)>w){out.push(row);row=''}
  if(measure(word,fs)>w){for(const c of word){if(row&&measure(row+c,fs)>w){out.push(row);row=''}row+=c}}
  else row+=(row?' ':'')+word;
 }
 if(row)out.push(row);return out.length?out:[''];
}
export function buildAnalysisPDF(a){
 if(!a||!Array.isArray(a.details))throw Error('Data analisis belum tersedia.');
 const pages=[];let p,y;
 const text=(v,x,t,fs=10,bold=false,color=ink,align='left')=>{
  const w=measure(v,fs),left=align==='right'?x-w:align==='center'?x-w/2:x;
  p.push('BT /'+(bold?'F2':'F1')+' '+n(fs)+' Tf '+rgb(color)+' rg 1 0 0 1 '+n(left)+' '+n(H-t-fs)+' Tm '+lit(v)+' Tj ET');
 };
 const line=(x,t,x2,t2,c=gray,width=.45)=>p.push(rgb(c)+' RG '+n(width)+' w '+n(x)+' '+n(H-t)+' m '+n(x2)+' '+n(H-t2)+' l S');
 const rect=(x,t,w,h,c)=>p.push(rgb(c)+' rg '+n(x)+' '+n(H-t-h)+' '+n(w)+' '+n(h)+' re f');
 function page(){
  p=[];pages.push(p);
  text('BANK SAMPAH FLAMBOYAN 4',M,30,14,true,green);
  text('RT 001 RW 026',M,49,9,false,muted);
  text('ANALISIS SETORAN',W-M,32,12,true,green,'right');
  line(M,66,W-M,66,green,1);y=78;
 }
 function ensure(h){if(y+h>END)page();if(y+h>END)throw Error('Bagian laporan terlalu panjang.')}
 function para(s,fs=9,c=muted){const lines=wrap(s,B,fs);ensure(lines.length*(fs+3)+4);for(const l of lines){text(l,M,y,fs,false,c);y+=fs+3}y+=4}
 function heading(s){ensure(40);text(s,M,y,12,true,green);y+=22}
 function table(title,headers,widths,rows){
  const xs=[M];for(const w of widths)xs.push(xs.at(-1)+w);
  const model=(r,head=false)=>{const cells=r.map((v,i)=>wrap(v,widths[i]-9,9));return {cells,h:Math.max(22,...cells.map(c=>c.length*12+8)),head}};
  const header=model(headers,true);
  const draw=r=>{if(r.head)rect(M,y,B,r.h,'#e9f5ed');r.cells.forEach((cell,i)=>cell.forEach((l,j)=>text(l,xs[i]+4,y+4+j*12,9,r.head)));y+=r.h;line(M,y,W-M,y,r.head?green:'#b6c8bf',.35)};
  function start(cont){heading(title+(cont?' (lanjutan)':''));draw(header)}
  ensure(22+header.h+(rows.length?model(rows[0]).h:22));start(false);
  if(!rows.length)draw(model(['-','Tidak ada data',...headers.slice(2).map(()=>'-')]));
  for(const raw of rows){const row=model(raw);if(y+row.h>END){page();start(true)}ensure(row.h);draw(row)}
  y+=16;
 }
 page();
 para('Periode: '+a.period+' | Dicetak: '+a.printed);
 para('Warga: '+a.member+' | Jenis: '+a.item);
 para('Setoran estimasi dan terkonfirmasi; setoran batal dan setoran milik bank tidak dihitung.');
 const cw=B/4,summary=a.summary||[],sh=Math.max(50,...summary.map(x=>wrap(x[1],cw-14,12).length*15+25));
 ensure(sh+20);line(M,y,W-M,y,green,.7);
 summary.forEach(([k,v],i)=>{const x=M+i*cw;text(k,x+5,y+7,9,false,muted);wrap(v,cw-14,12).forEach((l,j)=>text(l,x+5,y+21+j*15,12,true,green));});
 y+=sh;line(M,y,W-M,y,green,.7);y+=18;
 heading('Tren setoran - '+a.trendLabel+' ('+(a.unit==='rp'?'estimasi Rp':'kg')+')');
 const vals=a.trend||[],visible=vals.slice(-12),format=a.unit==='rp'?rp:kg;
 if(!visible.length)para('Tidak ada data tren pada filter ini.');
 else{
  const height=104;ensure(height+40);const max=Math.max(...visible.map(v=>v.value),.001),step=B/visible.length,bar=Math.min(36,step*.45);
  visible.forEach((v,i)=>{const x=M+step*(i+.5),h=height*v.value/max;rect(x-bar/2,y+height-h,bar,h,green);text(format(v.value),x,y+height-h-13,visible.length>7?7:9,true,ink,'center');text(v.label,x,y+height+6,visible.length>7?7:8,false,muted,'center')});
  line(M,y+height,W-M,y+height);y+=height+29;
 }
 if(vals.length>12)para('Grafik 12 periode terbaru. Seluruh periode tren dicantumkan dalam tabel lampiran.');
 if(a.unit==='rp')para('Nilai Rp adalah estimasi setoran, bukan hasil penjualan yang disahkan.');
 heading('Komposisi jenis sampah');
 if(a.scopedItem)para('Komposisi tetap mencakup seluruh jenis untuk warga dan periode terpilih, sesuai tampilan analisis.');
 const cats=a.categories||[],total=cats.reduce((s,x)=>s+x.kg,0);
 if(!cats.length)para('Tidak ada setoran.');
 else{
  const max=Math.max(...cats.map(x=>x.kg),.001),nameW=200,barW=B-nameW-115;
  for(const c of cats){
   const lines=wrap(c.name,nameW-13,9),rh=Math.max(20,lines.length*12+5);
   if(y+rh>END){page();heading('Komposisi jenis sampah (lanjutan)')}
   rect(M,y+5,7,7,c.color);lines.forEach((l,i)=>text(l,M+12,y+2+i*12,9));
   rect(M+nameW,y+7,barW,5,'#e8efeb');rect(M+nameW,y+7,barW*c.kg/max,5,c.color);
   text(kg(c.kg),W-M-49,y+2,9,true,ink,'right');text(pct(total?c.kg/total*100:0),W-M,y+2,9,false,muted,'right');
   y+=rh;
  }
  text('Total komposisi: '+kg(total),M,y+3,9,true,green);y+=23;
 }
 if(a.scopedMember)para('Peringkat tetap membandingkan semua warga pada periode dan jenis terpilih, sesuai tampilan analisis.');
 const rankWidths=a.scopedItem?[28,B-28-78-100,78,100]:[28,B-28-66-92-106,66,92,106];
 const rankHeads=a.scopedItem?['No','Warga','Periode','Berat']:['No','Warga','Periode','Berat','Estimasi'];
 table('Peringkat warga - '+a.rankLabel,rankHeads,rankWidths,(a.ranks||[]).map((r,i)=>[i+1,r.name,r.active,kg(r.weight),...(a.scopedItem?[]:[rp(r.value)])]));
 const detailWidths=a.scopedItem?[26,71,136,B-26-71-136-74,74]:[26,71,115,B-26-71-115-74-81,74,81];
 const detailHeads=['No','Tanggal','Warga','Rincian jenis','Berat',...(a.scopedItem?[]:['Estimasi'])];
 table('Rincian setoran',detailHeads,detailWidths,a.details.map((r,i)=>[i+1,r.date,r.name,r.lines.map(l=>l.name+' '+kg(l.kg)).join('; '),kg(r.weight),...(a.scopedItem?[]:[rp(r.estimate)])]));
 if(vals.length>12)table('Lampiran tren lengkap',['No','Periode','Jumlah'],[28,B-28-140,140],vals.map((r,i)=>[i+1,r.label,format(r.value)]));
 pages.forEach((pg,i)=>{p=pg;line(M,H-M-8,W-M,H-M-8,gray);text('Bank Sampah Flamboyan 4',M,H-M-2,8,false,muted);text('Halaman '+(i+1)+' / '+pages.length,W-M,H-M-2,8,false,muted,'right')});
 const chunks=[],offset=[0];let pos=0;
 const put=v=>{const bytes=enc.encode(v);chunks.push(bytes);pos+=bytes.length};
 const obj=(id,v)=>{offset[id]=pos;put(id+' 0 obj\n'+v+'\nendobj\n')};
 put('%PDF-1.4\n%F4Analysis\n');
 const ids=pages.map((_,i)=>5+i*2);
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] >>');
 obj(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 pages.forEach((pg,i)=>{const id=ids[i],stream=pg.join('\n')+'\n';obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+n(W)+' '+n(H)+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>');obj(id+1,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream')});
 const xref=pos;put('xref\n0 '+offset.length+'\n0000000000 65535 f \n');for(let i=1;i<offset.length;i++)put(String(offset[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}

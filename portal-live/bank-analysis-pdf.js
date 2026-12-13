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
 // Draw native vector doughnuts in pairs. Shared item colors are independent of rank.
 function ring(cx,cy,outer,inner,start,end,color){
  const steps=Math.max(2,Math.ceil((end-start)*outer/2));
  const point=(radius,angle)=>n(cx+radius*Math.cos(angle))+' '+n(H-cy-radius*Math.sin(angle));
  const commands=[rgb(color)+' rg',point(outer,start)+' m'];
  for(let i=1;i<=steps;i++)commands.push(point(outer,start+(end-start)*i/steps)+' l');
  for(let i=steps;i>=0;i--)commands.push(point(inner,start+(end-start)*i/steps)+' l');
  commands.push('h f');p.push(commands.join(' '));
 }
 function donut(group,cx,top){
  const radius=48,inner=31,cy=top+66;
  text(group.label,cx,top,11,true,ink,'center');
  ring(cx,cy,radius,inner,0,2*Math.PI,'#e8efeb');
  let angle=-Math.PI/2;
  if(group.total>0)for(const c of group.items){
   if(c.kg<=0)continue;
   const next=angle+2*Math.PI*c.kg/group.total;
   ring(cx,cy,radius,inner,angle,next,c.color);angle=next;
  }
  const value=kg(group.total);let size=12;while(size>8&&measure(value,size)>inner*2-8)size-=.5;
  text(value,cx,cy-11,size,true,green,'center');
  text('Total berat',cx,cy+5,8,false,muted,'center');
  if(!group.total)text('Tidak ada setoran',cx,top+119,8,false,muted,'center');
 }
 function monthlyCharts(groups){
  const title=groups.length>1?'Perbandingan jenis setoran per bulan':'Komposisi jenis setoran';
  if(!groups.length){heading(title);para('Tidak ada setoran pada periode ini.');return}
  for(let offset=0;offset<groups.length;offset+=2){
   const pair=groups.slice(offset,offset+2),nameW=pair.length===2?B*.46:B*.62,cellW=(B-nameW)/pair.length;
   const rows=pair[0].items.filter(c=>pair.some(g=>g.items.some(x=>x.id===c.id&&x.kg>0)));
   const rowModel=c=>({item:c,lines:wrap(c.name,nameW-20,9),h:Math.max(19,wrap(c.name,nameW-20,9).length*11+6)});
   const rowModels=rows.map(rowModel);
   const drawHead=()=>{
    rect(M,y,B,23,'#e9f5ed');text('Jenis sampah',M+6,y+6,9,true);
    pair.forEach((g,i)=>text(g.label,M+nameW+(i+.5)*cellW,y+6,9,true,ink,'center'));
    y+=23;line(M,y,W-M,y,green,.45);
   };
   const chartH=137,needH=22+chartH+23+(rowModels[0]?.h||19);
   ensure(needH);
   heading(title+(offset?' (lanjutan)':''));
   const slot=B/pair.length;
   pair.forEach((g,i)=>donut(g,M+slot*(i+.5),y));
   y+=chartH;drawHead();
   if(!rows.length){text('Tidak ada setoran',M+6,y+4,9,false,muted);y+=19;}
   for(const row of rowModels){
    if(y+row.h+22>END){page();heading(title+' (lanjutan)');drawHead();}
    const c=row.item;rect(M+5,y+5,7,7,c.color);
    row.lines.forEach((l,i)=>text(l,M+17,y+3+i*11,9));
    pair.forEach((g,i)=>{
     const amount=g.items.find(x=>x.id===c.id)?.kg||0;
     const v=kg(amount)+' / '+pct(g.total?amount/g.total*100:0);
     text(v,M+nameW+(i+.5)*cellW,y+3,9,false,ink,'center');
    });
    y+=row.h;line(M,y,W-M,y,'#b6c8bf',.35);
   }
   ensure(24);text('Total',M+6,y+5,9,true,green);
   pair.forEach((g,i)=>text(kg(g.total)+' / '+pct(g.total?100:0),M+nameW+(i+.5)*cellW,y+5,9,true,green,'center'));
   y+=22;line(M,y,W-M,y,green,.55);y+=13;
  }
 }
 if(a.scopedItem)para('Komposisi mencakup seluruh jenis untuk warga dan periode terpilih, sesuai tampilan analisis.');
 monthlyCharts(a.monthly||[]);
 if(a.scopedMember)para('Peringkat tetap membandingkan semua warga pada periode dan jenis terpilih, sesuai tampilan analisis.');
 const rankWidths=[28,B-28-90-105,90,105];
 const rankHeads=['No','Warga','Periode timbang','Berat'];
 table('Peringkat warga - '+a.rankLabel,rankHeads,rankWidths,(a.ranks||[]).filter(r=>Number(r.active)>0&&Number(r.weight)>0).map((r,i)=>[i+1,r.name,r.active,kg(r.weight)]));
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

/* Blank weighing input worksheet. Native vector PDF, no resident data or prices. */
const MM=72/25.4;
const fmt=n=>Number(n.toFixed(3)).toString();
const safe=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&');
const enc=new TextEncoder();
export function buildWeighingSheet(catalog){
 const seen=new Set(),types=[];
 for(const item of catalog||[]){
  const name=String(item.nama||'').trim().replace(/\s+/g,' ');
  const code=String(item.kodeLaporan||'').trim();
  if(name&&!code)throw new Error('Kode laporan untuk '+name+' belum tersedia. Muat ulang halaman.');
  const category=String(item.kelompok||'').trim().toLowerCase();
  if(name&&!seen.has(code)){seen.add(code);types.push({code,name,category})}
 }
 if(!types.length)throw new Error('Daftar jenis sampah aktif belum tersedia.');
 // Compact report codes fit the current catalog on a single sheet.
 // Larger catalogs use continuation sheets with a separate subtotal.
 // Same group order as the Bank Sampah master. Preserve master order inside each group.
 const categoryRank=category=>({kertas:0,plastik:1,logam:2,campuran:3,umum:3}[category]??4);
 types.sort((a,b)=>categoryRank(a.category)-categoryRank(b.category));
 const groups=[];
 for(let i=0;i<types.length;i+=16)groups.push(types.slice(i,i+16));
 const W=297*MM,H=210*MM,M=10*MM,BW=W-2*M;
 const streams=groups.map((names,pageIndex)=>{
  const p=[];
  const line=(x,y,x2,y2,width=.45)=>p.push('0 0 0 RG '+fmt(width)+' w '+fmt(x)+' '+fmt(H-y)+' m '+fmt(x2)+' '+fmt(H-y2)+' l S');
  const fill=(x,y,w,h,color)=>p.push(color+' rg '+fmt(x)+' '+fmt(H-y-h)+' '+fmt(w)+' '+fmt(h)+' re f');
  // Conservative width estimate for Helvetica. Keep data headers within cells.
  const width=(s,fs)=>[...String(s)].reduce((n,c)=>n+(c===' '?0.28:/[ilI1.,:]/.test(c)?.32:/[MW@]/.test(c)?.86:.58)*fs,0);
  const text=(s,x,y,fs=10,bold=false,align='left',color='0 0 0')=>{
   const dx=align==='center'?width(s,fs)/2:align==='right'?width(s,fs):0;
   p.push('BT /'+(bold?'F2':'F1')+' '+fmt(fs)+' Tf '+color+' rg 1 0 0 1 '+fmt(x-dx)+' '+fmt(H-y-fs)+' Tm ('+safe(s)+') Tj ET');
  };
  const wrap=(s,max,fs)=>{
   const lines=[];let row='';
   for(const word of s.split(' ')){
    if(row&&width(row+' '+word,fs)>max){lines.push(row);row=''}
    if(width(word,fs)>max){if(row){lines.push(row);row=''}for(const ch of word){if(row&&width(row+ch,fs)>max){lines.push(row);row=''}row+=ch}}
    else row+=(row?' ':'')+word;
   }
   if(row)lines.push(row);return lines;
  };
  text('LEMBAR PENIMBANGAN BANK SAMPAH',W/2,M,15,true,'center','0.04 0.38 0.25');
  text('Flamboyan 4 | RT 001 RW 026',W/2,M+19,10,false,'center');
  line(M,M+35,W-M,M+35,.8);
  text('Tanggal: _______________________',M,M+43,10);
  text('Satuan berat: kg',W-M,M+43,10,false,'right');
  if(groups.length>1)text('Bagian '+(pageIndex+1)+' / '+groups.length,W/2,M+43,9,false,'center');
  const headers=['No.','Nama warga','No. rumah',...names.map(x=>x.code),'Jenis lainnya','Kg',groups.length>1?'Subtotal (kg)':'Total (kg)'];
  const fixed=[8*MM,39*MM,18*MM],extra=25*MM,otherKg=12*MM,total=17*MM;
  const flex=(BW-fixed.reduce((a,b)=>a+b,0)-extra-otherKg-total)/names.length;
  const sizes=[...fixed,...names.map(()=>flex),extra,otherKg,total];
  const xs=[M];for(const s of sizes)xs.push(xs.at(-1)+s);
  const top=M+60,headH=26,rows=20;
  const legendCols=3,legendW=BW/legendCols,legendFs=9;
  const legend=names.map(x=>wrap(x.code+' = '+x.name,legendW-12,legendFs));
  let legendHeight=0;
  for(let i=0;i<legend.length;i+=legendCols)legendHeight+=Math.max(...legend.slice(i,i+legendCols).map(x=>x.length))*11+3;
  const rowH=Math.min(18.5,(H-M-top-headH-legendHeight-45)/(rows+1));
  if(rowH<13)throw new Error('Keterangan kode terlalu panjang untuk lembar timbang.');
  const footY=top+headH+(rows+1)*rowH;
  fill(M,top,BW,headH,'0.90 0.95 0.91');
  for(let i=0;i<headers.length;i++){
   let fs=10,lines=wrap(headers[i],sizes[i]-5,fs);
   while(lines.length>2&&fs>7){fs-=.5;lines=wrap(headers[i],sizes[i]-5,fs)}
   lines.forEach((s,j)=>text(s,(xs[i]+xs[i+1])/2,top+(headH-lines.length*(fs+1))/2+j*(fs+1),fs,true,'center'));
  }
  const y0=top+headH;
  fill(M,y0+rows*rowH,BW,rowH,'0.96 0.97 0.96');
  for(let i=0;i<=rows+1;i++)line(M,y0+i*rowH,W-M,y0+i*rowH);
  line(M,top,W-M,top);
  xs.forEach((x,i)=>line(x,top,x,i===1||i===2?y0+rows*rowH:footY));
  for(let i=0;i<rows;i++)text(String(i+1),(xs[0]+xs[1])/2,y0+i*rowH+4,9,false,'center');
  text('TOTAL BERAT',M+6,y0+rows*rowH+4,9,true);
  text('Keterangan Kode',M,footY+10,10,true);
  let legendY=footY+25;
  for(let i=0;i<legend.length;i+=legendCols){
   const group=legend.slice(i,i+legendCols);
   group.forEach((lines,col)=>lines.forEach((s,j)=>text(s,M+col*legendW,legendY+j*11,legendFs)));
   legendY+=Math.max(...group.map(x=>x.length))*11+3;
  }
  text('Catatan: ___________________________________________________________________________________________',M,legendY+5,9);
  return p.join('\n')+'\n';
 });
 const chunks=[],offset=[0];let position=0;
 const put=v=>{const data=enc.encode(v);chunks.push(data);position+=data.length};
 const obj=(id,v)=>{offset[id]=position;put(id+' 0 obj\n'+v+'\nendobj\n')};
 put('%PDF-1.4\n%F4Weighing\n');
 const ids=streams.map((_,i)=>5+i*2);
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] >>');
 obj(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 streams.forEach((stream,i)=>{const id=ids[i];obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+fmt(W)+' '+fmt(H)+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>');obj(id+1,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream')});
 const xref=position;put('xref\n0 '+offset.length+'\n0000000000 65535 f \n');
 for(let i=1;i<offset.length;i++)put(String(offset[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
export function downloadWeighingSheet(catalog){
 const blob=buildWeighingSheet(catalog);
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='Lembar-Penimbangan-Bank-Sampah-Flamboyan-4.pdf';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}

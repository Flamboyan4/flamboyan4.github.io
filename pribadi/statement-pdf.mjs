// Statement PDF: native PDF text and vector shapes, no page rasterization.
// SVG preview uses the same drawing instructions as the PDF.
import {kindLabel} from "./statement.mjs?v=20261206-priority-v55";
const W=595.276,H=841.89,M=42.52,TOP=25.51,BOTTOM=H-43,BW=W-2*M;
const C={teal:"#087e8b",ink:"#182d36",muted:"#526671",line:"#dce6e8",head:"#eaf2f3",total:"#eaf5f4",positive:"#11734f",negative:"#a64136",white:"#ffffff"};
const n=v=>Number(v.toFixed(3)).toString();
const rgb=h=>h.slice(1).match(/../g).map(x=>n(parseInt(x,16)/255)).join(" ");
const xml=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
const clean=s=>String(s??"").replace(/[\s\u0000-\u001f\u007f-\u009f]+/g," ").trim();
const cp={"€":128,"‚":130,"ƒ":131,"„":132,"…":133,"†":134,"‡":135,"ˆ":136,"‰":137,"Š":138,"‹":139,"Œ":140,"Ž":142,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"˜":152,"™":153,"š":154,"›":155,"œ":156,"ž":158,"Ÿ":159};
const supported=c=>cp[c]!==undefined||c.codePointAt(0)>=32&&c.codePointAt(0)<=126||c.codePointAt(0)>=160&&c.codePointAt(0)<=255;
const visible=s=>Array.from(s,c=>supported(c)?c:"[U+"+c.codePointAt(0).toString(16).toUpperCase()+"]").join("");
const literal=s=>"("+Array.from(s,c=>{const k=cp[c]??c.charCodeAt(0);return k===40||k===41||k===92?"\\"+String.fromCharCode(k):k<32||k>126?"\\"+k.toString(8).padStart(3,"0"):c}).join("")+")";
const utf16=s=>"<FEFF"+Array.from({length:s.length},(_,i)=>s.charCodeAt(i).toString(16).padStart(4,"0")).join("")+">";
const money=new Intl.NumberFormat("id-ID",{maximumFractionDigits:0});
const fmt=v=>(v<0?"-Rp ":"Rp ")+money.format(Math.abs(v));
const dates=new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const date=v=>dates.format(new Date(v+"T00:00:00Z"));
function serialize(pages){
 const enc=new TextEncoder(),parts=[],offsets=[0];let length=0;
 const put=s=>{const b=typeof s==="string"?enc.encode(s):s;parts.push(b);length+=b.byteLength};
 const object=(id,body)=>{offsets[id]=length;put(id+" 0 obj\n"+body+"\nendobj\n")};
 put("%PDF-1.4\n%F4PersonalVector\n");
 const ids=pages.map((_,i)=>5+i*2);
 object(1,"<< /Type /Catalog /Pages 2 0 R >>");
 object(2,"<< /Type /Pages /Count "+ids.length+" /Kids ["+ids.map(id=>id+" 0 R").join(" ")+"] >>");
 object(3,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
 object(4,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
 for(let i=0;i<pages.length;i++){
  const id=ids[i],stream=enc.encode(pages[i].pdf.join("\n")+"\n");
  object(id,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+n(W)+" "+n(H)+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(id+1)+" 0 R >>");
  offsets[id+1]=length;put((id+1)+" 0 obj\n<< /Length "+stream.byteLength+" >>\nstream\n");put(stream);put("endstream\nendobj\n");
 }
 const xref=length;put("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");for(let i=1;i<offsets.length;i++)put(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
 put("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
 return new Blob(parts,{type:"application/pdf"});
}
export function buildStatementPDF(s,{transactions=[],created=s.to,measureText}={}){
 const context=measureText?null:document.createElement("canvas").getContext("2d");
 const measure=(t,size,bold=false)=>{const v=visible(t);if(measureText)return measureText(v,size,bold);context.font=(bold?"bold ":"")+size+"px Arial";return context.measureText(v).width};
 function wrap(value,width,size,bold=false){
  const out=[];let line="";
  for(const word of clean(value).split(" ")){if(!word)continue;const test=line?line+" "+word:word;if(measure(test,size,bold)<=width-.8){line=test;continue}if(line){out.push(line);line=""}for(const ch of word){if(line&&measure(line+ch,size,bold)>width-.8){out.push(line);line=""}line+=ch}}
  if(line)out.push(line);return out.length?out:[""];
 }
 const pages=[];let pg,y;
 function text(value,x,top,size,bold=false,ink=C.ink,align="left"){
  const t=String(value);if(!t)return;
  const v=visible(t),tw=measure(t,size,bold),left=align==="right"?x-tw:align==="center"?x-tw/2:x;
  const cmd="BT /"+(bold?"F2":"F1")+" "+n(size)+" Tf "+rgb(ink)+" rg 1 0 0 1 "+n(left)+" "+n(H-top-size)+" Tm "+literal(v)+" Tj ET";
  pg.pdf.push(v===t?cmd:"/Span << /ActualText "+utf16(t)+" >> BDC "+cmd+" EMC");
  pg.svg.push('<text x="'+n(left)+'" y="'+n(top+size)+'" font-family="Arial, Helvetica, sans-serif" font-size="'+n(size)+'" font-weight="'+(bold?700:400)+'" fill="'+ink+'">'+xml(v)+'</text>');
 }
 function rect(x,top,w,h,ink){pg.pdf.push(rgb(ink)+" rg "+n(x)+" "+n(H-top-h)+" "+n(w)+" "+n(h)+" re f");pg.svg.push('<rect x="'+n(x)+'" y="'+n(top)+'" width="'+n(w)+'" height="'+n(h)+'" fill="'+ink+'"/>')}
 function line(x1,t1,x2,t2,ink=C.line,weight=.5){pg.pdf.push(rgb(ink)+" RG "+n(weight)+" w "+n(x1)+" "+n(H-t1)+" m "+n(x2)+" "+n(H-t2)+" l S");pg.svg.push('<path d="M'+n(x1)+' '+n(t1)+'L'+n(x2)+' '+n(t2)+'" stroke="'+ink+'" stroke-width="'+n(weight)+'" fill="none"/>')}
 function start(){
  pg={pdf:[],svg:[]};pages.push(pg);const first=pages.length===1;
  rect(M,TOP,BW,first?34:27,C.teal);
  text("Laporan keuangan pribadi",M+11,TOP+(first?8:5),first?15:12,true,C.white);
  text("KEUANGANKU",W-M-11,TOP+(first?12:8),9,true,C.white,"right");
  y=TOP+(first?34:27)+9;
  const scope=wrap("Dompet: "+s.walletName,BW*.43,9),period=wrap("Periode: "+date(s.from)+" – "+date(s.to),BW*.55,9);
  scope.forEach((t,i)=>text(t,M,y+i*11,9,false,C.ink));period.forEach((t,i)=>text(t,W-M,y+i*11,9,false,C.ink,"right"));y+=Math.max(scope.length,period.length)*11+10;
 }
 function summary(){
  const vals=[["Saldo awal",s.opening,C.ink],["Pemasukan",s.income,C.positive],["Pengeluaran",s.expense,C.negative],["Saldo akhir",s.closing,C.teal]];
  const cell=BW/4;let max=0;
  vals.forEach(([label,value,ink],i)=>{const x=M+i*cell+(i?7:0);text(label,x,y,9,false,C.muted);let fs=12;while(fs>8&&measure(fmt(value),fs,true)>cell-12)fs-=.5;const lines=wrap(fmt(value),cell-12,fs,true);lines.forEach((t,j)=>text(t,x,y+14+j*(fs+2),fs,true,ink));max=Math.max(max,14+lines.length*(fs+2))});
  y+=max+7;
  if(s.wallet!=="all"){const t="Transfer masuk: "+fmt(s.transferIn)+"   ·   Transfer keluar: "+fmt(s.transferOut);for(const l of wrap(t,BW,8.5)){text(l,M,y,8.5,false,C.muted);y+=11}}
  line(M,y,W-M,y);y+=13;
 }
 const weights=[.05,.13,.37,.15,.15,.15],xs=[M];for(const f of weights)xs.push(xs.at(-1)+BW*f);
 const labels=["No","Tanggal","Keterangan","Masuk","Keluar","Saldo"];
 function tableHead(){rect(M,y,BW,21,C.head);labels.forEach((l,i)=>text(l,i===0?(xs[0]+xs[1])/2:i>=3?xs[i+1]-5:xs[i]+5,y+5,8.5,true,C.ink,i===0?"center":i>=3?"right":"left"));y+=21}
 function ledgerStart(first=false){start();if(first)summary();text(first?"Mutasi transaksi":"Mutasi transaksi (lanjutan)",M,y,12,true);y+=17;text(s.rows.length+" transaksi · Nominal dalam rupiah (IDR)",M,y,8.5,false,C.muted);y+=15;tableHead()}
 const originals=new Map(transactions.map(t=>[t.id,t]));
 const model=s.rows.map((t,i)=>{
  const title=t.note||originals.get(t.id)?.product?.name||t.category||kindLabel(t.kind);
  const detail=[title!==t.category?t.category:"",[t.source,t.target].filter(Boolean).join(" → "),t.kind==="internal"?"Nominal transfer "+fmt(t.amount):""].filter(Boolean).join(" · ").replace(/ → /g," – ");
  const raw=[String(i+1),date(t.date),title,t.credit?money.format(t.credit):"–",t.debit?money.format(t.debit):"–",money.format(t.balance)];
  const cells=raw.map((v,j)=>{let fs=9;const bold=j===5,w=xs[j+1]-xs[j]-10;if(j>=3)while(fs>7&&measure(v,fs,bold)>w)fs-=.5;return {lines:wrap(v,w,fs,bold),fs,bold}});
  const sub=detail?wrap(detail,xs[3]-xs[2]-10,8):[];
  const height=Math.max(24,...cells.map((c,j)=>c.lines.length*(c.fs+2)+(j===2&&sub.length?2+sub.length*10:0)))+8;
  return {cells,sub,height,t};
 });
 ledgerStart(true);
 if(!model.length){text("Tidak ada transaksi pada periode ini.",M+5,y+7,9,false,C.muted);y+=25;line(M,y,W-M,y)}
 for(const row of model){
  if(y+row.height>BOTTOM)ledgerStart();
  if(y+row.height>BOTTOM)throw Error("Satu transaksi terlalu panjang untuk satu halaman.");
  row.cells.forEach((cell,j)=>{const align=j===0?"center":j>=3?"right":"left",x=j===0?(xs[0]+xs[1])/2:j>=3?xs[j+1]-5:xs[j]+5,ink=j===3&&row.t.credit?C.positive:j===4&&row.t.debit?C.negative:C.ink;let t=y+5;for(const l of cell.lines){text(l,x,t,cell.fs,cell.bold,ink,align);t+=cell.fs+2}if(j===2&&row.sub.length){t+=1;for(const l of row.sub){text(l,x,t,8,false,C.muted);t+=10}}});
  y+=row.height;line(M,y,W-M,y);
 }
 const totals=[s.rows.reduce((a,t)=>a+t.credit,0),s.rows.reduce((a,t)=>a+t.debit,0),s.closing];
 if(y+23>BOTTOM)ledgerStart();
 rect(M,y,BW,23,C.total);line(M,y,W-M,y,C.teal,.8);text("Total mutasi / saldo akhir",M+5,y+6,9,true);
 totals.forEach((v,i)=>{const t=money.format(v);let fs=9;while(fs>7&&measure(t,fs,true)>xs[i+4]-xs[i+3]-10)fs-=.5;text(t,xs[i+4]-5,y+6,fs,true,C.ink,"right")});y+=23;
 function categoryHead(){text("Pengeluaran per kategori",M,y,12,true);y+=18;rect(M,y,BW,21,C.head);text("Kategori",M+5,y+5,8.5,true);text("Porsi",M+BW*.67-5,y+5,8.5,true,C.ink,"right");text("Jumlah (Rp)",W-M-5,y+5,8.5,true,C.ink,"right");y+=21}
 if(s.categories.length){y+=15;if(y+68>BOTTOM)start();categoryHead();for(const c of s.categories){const lines=wrap(c.label,BW*.49-10,9),h=Math.max(22,lines.length*11+10);if(y+h>BOTTOM){start();categoryHead()}lines.forEach((t,i)=>text(t,M+5,y+5+i*11,9));text(s.expense?new Intl.NumberFormat("id-ID",{style:"percent",maximumFractionDigits:1}).format(c.total/s.expense):"0%",M+BW*.67-5,y+5,9,false,C.ink,"right");text(money.format(c.total),W-M-5,y+5,9,false,C.ink,"right");y+=h;line(M,y,W-M,y)}}
 const note=wrap("Catatan pribadi pengguna, bukan rekening koran bank atau laporan keuangan lingkungan. Saldo berjalan mengikuti tanggal dan ID transaksi, bukan jam transaksi. Transfer internal antardompet tidak mengubah saldo gabungan.",BW,8);
 y+=16;if(y+25+note.length*10>BOTTOM)start();line(M,y,W-M,y);y+=8;for(const l of note){text(l,M,y,8,false,C.muted);y+=10}
 for(const [i,p] of pages.entries()){pg=p;line(M,H-32,W-M,H-32);text("Keuanganku / Flamboyan 4 · Dibuat "+date(created),M,H-24,8,false,C.muted);text((i+1)+" / "+pages.length,W-M,H-24,8,false,C.muted,"right")}
 const blob=serialize(pages);
 return {blob,pages:pages.map(p=>({blob:new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="white"/>'+p.svg.join("")+'</svg>'],{type:"image/svg+xml"}),w:Math.round(W),h:Math.round(H)}))};
}

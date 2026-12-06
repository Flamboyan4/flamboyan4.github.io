// Local OOXML workbook: inline strings (never formulas), numeric cells, stored ZIP.
import {kindLabel} from "./statement.mjs?v=20261206-priority-v55";
const enc=new TextEncoder(),decl='<?xml version="1.0" encoding="UTF-8"?>';
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main",rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships",pkg="http://schemas.openxmlformats.org/package/2006/relationships";
const xml=s=>String(s??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc(bytes){let c=0xffffffff;for(const x of bytes)c=table[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function zip(files){
 const parts=[],central=[];let offset=0,size=0;
 for(const [name,content] of Object.entries(files)){
  const n=enc.encode(name),b=enc.encode(content),sum=crc(b),l=new Uint8Array(30+n.length),v=new DataView(l.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,sum,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);l.set(n,30);
  const cd=new Uint8Array(46+n.length),z=new DataView(cd.buffer);
  z.setUint32(0,0x02014b50,true);z.setUint16(4,20,true);z.setUint16(6,20,true);z.setUint16(8,0x800,true);z.setUint16(14,33,true);z.setUint32(16,sum,true);z.setUint32(20,b.length,true);z.setUint32(24,b.length,true);z.setUint16(28,n.length,true);z.setUint32(42,offset,true);cd.set(n,46);
  parts.push(l,b);central.push(cd);offset+=l.length+b.length;size+=cd.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);
 const result=new Uint8Array(offset+size+22);let p=0;for(const b of [...parts,...central,end]){result.set(b,p);p+=b.length}return result;
}
function sheet(rows,widths,filter=false,summary=false){
 const last=String.fromCharCode(64+widths.length)+rows.length;
 const ledger=filter&&widths.length===11;
 return decl+'<worksheet xmlns="'+ns+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView showGridLines="0" workbookViewId="0">'+(filter?'<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>':'')+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("")+'</cols><sheetData>'+rows.map((r,i)=>{
 const total=summary&&r[0]==="Saldo akhir",money=summary&&i>=4&&i<=9;
 const ht=i===0?29:total?26:ledger?Math.max(21,Math.min(105,15*Math.max(...r.map((v,j)=>Math.max(1,Math.ceil(String(v??"").length/Math.max(8,widths[j]-3)))))+6)):21;
 return '<row r="'+(i+1)+'" ht="'+ht+'" customHeight="1">'+r.map((v,j)=>{
  const addr=String.fromCharCode(65+j)+(i+1),numeric=typeof v==="number"&&Number.isFinite(v),shade=i%2===0;
  const s=i===0?1:total?(j===0?7:8):summary?(j===0?5:money?2:0):ledger&&j===0?(shade?4:0):numeric?(shade?6:2):(shade?4:3);
  return numeric?'<c r="'+addr+'" s="'+s+'"><v>'+v+'</v></c>':'<c r="'+addr+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }).join("")+'</row>'}).join("")+'</sheetData>'+(filter?'<autoFilter ref="A1:'+last+'"/>':'')+(summary?'<mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells>':'')+'<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="'+(ledger?'landscape':'portrait')+'" fitToWidth="1" fitToHeight="0"/></worksheet>';
}
export function statementXLSX(s){
 const names=["Ringkasan","Mutasi","Kategori"],rows=[["No","Tanggal","Jenis","Kategori","Catatan","Dompet asal","Dompet tujuan","Nominal","Masuk","Keluar","Saldo"],...s.rows.map((t,i)=>[i+1,t.date,kindLabel(t.kind),t.category,t.note,t.source,t.target,t.amount,t.credit,t.debit,t.balance])];
 const summary=[["STATEMENT KEUANGAN PRIBADI"],["Dompet",s.walletName],["Mulai",s.from],["Sampai",s.to],["Saldo awal",s.opening],["Pemasukan",s.income],["Pengeluaran",s.expense],["Transfer masuk",s.transferIn],["Transfer keluar",s.transferOut],["Saldo akhir",s.closing],["Jumlah transaksi",s.rows.length],["Catatan pribadi, bukan rekening koran bank."]];
 const font=(size,bold=false,color="FF182D36")=>'<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="'+color+'"/><name val="Calibri"/></font>';
 const fill=color=>'<fill><patternFill patternType="solid"><fgColor rgb="'+color+'"/><bgColor indexed="64"/></patternFill></fill>';
 const xf=(fontId,fillId,numFmtId=0,alignment="left")=>'<xf numFmtId="'+numFmtId+'" fontId="'+fontId+'" fillId="'+fillId+'" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="'+alignment+'" vertical="center" wrapText="1"/></xf>';
 const styles=decl+'<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;[Red](#,##0);–"/></numFmts><fonts count="4">'+font(11)+font(11,true,"FFFFFFFF")+font(11,true,"FF284C53")+font(14,true,"FF087E8B")+'</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fill("FF087E8B")+fill("FFF2F7F7")+fill("FFE1F4F0")+'</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">'+xf(0,0)+xf(1,2)+xf(0,0,164,"right")+xf(0,0)+xf(0,3)+xf(2,0)+xf(0,3,164,"right")+xf(2,4)+xf(3,4,164,"right")+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 const ct="http://schemas.openxmlformats.org/package/2006/content-types",base="application/vnd.openxmlformats-officedocument.spreadsheetml.";
 return zip({"[Content_Types].xml":decl+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+base+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+base+'styles+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+base+'worksheet+xml"/>').join("")+'</Types>',
 "_rels/.rels":decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml":decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+n+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>',
 "xl/_rels/workbook.xml.rels":decl+'<Relationships xmlns="'+pkg+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId4" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
 "xl/styles.xml":styles,"xl/worksheets/sheet1.xml":sheet(summary,[42,29],false,true),"xl/worksheets/sheet2.xml":sheet(rows,[7,15,24,26,38,22,22,18,18,18,18],true),"xl/worksheets/sheet3.xml":sheet([["Kategori","Pengeluaran"],...s.categories.map(c=>[c.label,c.total])],[32,22],true)});
}

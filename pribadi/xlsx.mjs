// Local OOXML workbook: inline strings (never formulas), numeric cells, stored ZIP.
import {kindLabel} from "./statement.mjs";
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
function sheet(rows,widths,filter=false){
 const last=String.fromCharCode(64+widths.length)+rows.length;
 return decl+'<worksheet xmlns="'+ns+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0">'+(filter?'<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>':'')+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("")+'</cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{
  const addr=String.fromCharCode(65+j)+(i+1),s=i===0?1:typeof v==="number"&&!(filter&&widths.length===11&&j===0)?2:0;
  return typeof v==="number"&&Number.isFinite(v)?'<c r="'+addr+'" s="'+s+'"><v>'+v+'</v></c>':'<c r="'+addr+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }).join("")+'</row>').join("")+'</sheetData>'+(filter?'<autoFilter ref="A1:'+last+'"/>':'')+'</worksheet>';
}
export function statementXLSX(s){
 const names=["Ringkasan","Mutasi","Kategori"],rows=[["No","Tanggal","Jenis","Kategori","Catatan","Dompet asal","Dompet tujuan","Nominal","Masuk","Keluar","Saldo"],...s.rows.map((t,i)=>[i+1,t.date,kindLabel(t.kind),t.category,t.note,t.source,t.target,t.amount,t.credit,t.debit,t.balance])];
 const summary=[["STATEMENT KEUANGAN PRIBADI"],["Dompet",s.walletName],["Mulai",s.from],["Sampai",s.to],["Saldo awal",s.opening],["Pemasukan",s.income],["Pengeluaran",s.expense],["Transfer masuk",s.transferIn],["Transfer keluar",s.transferOut],["Saldo akhir",s.closing],["Jumlah transaksi",s.rows.length],["Catatan pribadi, bukan rekening koran bank."]];
 const styles=decl+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF087E8B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 const ct="http://schemas.openxmlformats.org/package/2006/content-types",base="application/vnd.openxmlformats-officedocument.spreadsheetml.";
 return zip({"[Content_Types].xml":decl+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+base+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+base+'styles+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+base+'worksheet+xml"/>').join("")+'</Types>',
 "_rels/.rels":decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml":decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+n+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>',
 "xl/_rels/workbook.xml.rels":decl+'<Relationships xmlns="'+pkg+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId4" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
 "xl/styles.xml":styles,"xl/worksheets/sheet1.xml":sheet(summary,[45,27]),"xl/worksheets/sheet2.xml":sheet(rows,[7,15,24,23,46,22,22,18,18,18,18],true),"xl/worksheets/sheet3.xml":sheet([["Kategori","Pengeluaran"],...s.categories.map(c=>[c.label,c.total])],[32,22],true)});
}

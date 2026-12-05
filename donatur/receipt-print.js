/* Render a private receipt only from already-authorized server data. */
(()=>{
"use strict";
const money=value=>"Rp "+Number(value).toLocaleString("id-ID");
const date=value=>{const s=String(value||"").slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)?new Date(s+"T12:00:00+07:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}):"—"};
window.F4DonorReceipt=function(r){
 if(!r||!r.id||!["money","goods"].includes(r.kind))return;
 const win=window.open("","_blank","width=720,height=850");
 if(!win){window.alert("Izinkan jendela cetak pada browser, lalu coba kembali.");return}
 win.opener=null;
 const doc=win.document;doc.title="Resi Donasi — "+r.id;
 doc.documentElement.lang="id";
 const meta=doc.createElement("meta");meta.name="viewport";meta.content="width=device-width,initial-scale=1";doc.head.append(meta);
 const style=doc.createElement("style");style.textContent="@page{size:A4 portrait;margin:20mm}*{box-sizing:border-box}body{margin:0;background:#f3f3f8;color:#20233b;font:15px/1.5 system-ui,sans-serif}main{max-width:680px;margin:20px auto;padding:26px;background:#fff;border:1px solid #ddd;border-radius:14px}header{display:flex;gap:12px;align-items:center;border-bottom:2px solid #5145CD;padding-bottom:18px}header img{width:52px;height:52px}h1{font-size:24px;margin:0;color:#5145CD}h2{font-size:18px;margin:24px 0 12px}p{margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}dl{display:grid;grid-template-columns:130px 1fr;gap:10px;margin:20px 0}dt{color:#535c70}dd{margin:0;overflow-wrap:anywhere;font-weight:600}table{width:100%;border-collapse:collapse}th,td{text-align:left;border:1px solid #bbb;padding:9px;overflow-wrap:anywhere}th{background:#f2f0ff}strong.total{display:block;font-size:26px;color:#5145CD;padding:15px 0}footer{border-top:1px solid #aaa;margin-top:24px;padding-top:14px;font-size:12px;color:#4c5368}.actions{display:flex;gap:12px;justify-content:flex-end;margin-top:20px}button{font:inherit;padding:10px 16px;border:0;border-radius:8px;background:#5145CD;color:#fff;cursor:pointer}@media(max-width:500px){main{margin:0;border-radius:0;padding:16px}dl{grid-template-columns:100px 1fr}table{font-size:12px}}@media print{body{background:white}main{border:0;margin:0;padding:0;max-width:none}.actions{display:none}tr{break-inside:avoid}}";doc.head.append(style);
 const make=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n};
 const main=make("main"),header=make("header"),logo=make("img"),brand=make("div");logo.src=location.origin+"/assets/logo-flamboyan.svg";logo.alt="Logo Flamboyan 4";brand.append(make("h1","Flamboyan 4"),make("div","Bukti Penerimaan Donasi"));header.append(logo,brand);main.append(header);
 const voided=r.receiptStatus==="dibatalkan";
 if(voided){const alert=make("p","DIBATALKAN — DOKUMEN TIDAK BERLAKU");alert.style.cssText="font-weight:800;color:#b42318;border:2px solid #b42318;padding:12px";main.append(alert)}
 const facts=make("dl");for(const [label,value] of [["Nomor resi",r.id],["Versi dokumen",String(r.revision||1)],["Status",voided?"Dibatalkan":"Aktif"],["Tanggal diterima",date(r.receivedOn)],["Nama donatur",r.donorName],["Program",r.programTitle],["Jenis bantuan",r.kind==="money"?"Uang":"Barang"]])facts.append(make("dt",label),make("dd",value));main.append(facts);
 if(r.kind==="money")main.append(make("h2","Nominal diterima"),make("strong",money(r.amountRp),"total"));
 else{main.append(make("h2","Barang diterima"));const table=make("table"),thead=make("thead"),tr=make("tr");for(const title of ["No","Barang","Jumlah","Kondisi"])tr.append(make("th",title));thead.append(tr);table.append(thead);const tbody=make("tbody");for(const [i,item] of (r.items||[]).entries()){const row=make("tr");for(const val of [i+1,item.name,item.quantity+" "+item.unit,item.condition||"—"])row.append(make("td",val));tbody.append(row)}table.append(tbody);main.append(table)}
 if(r.note)main.append(make("h2","Keterangan"),make("p",r.note));
 const latest=r.revisions?.at(-1);if(latest)main.append(make("h2",voided?"Alasan pembatalan":"Catatan koreksi"),make("p",latest.reason));
 if(!voided)main.append(make("p","Terima kasih atas kontribusi Anda untuk lingkungan Flamboyan 4."));
 const footer=make("footer");footer.append(make("p","Diterbitkan oleh pengelola Flamboyan 4 pada "+date(r.issuedAt)+(voided?". Dokumen dibatalkan; bukan bukti penerimaan yang berlaku. Pembatalan dokumen tidak membalik jurnal atau inventaris.":". Resi ini membuktikan penerimaan yang telah dicatat, bukan laporan saldo terkini.")));main.append(footer);
 const actions=make("div",undefined,"actions"),print=make("button","Cetak / Simpan PDF");print.addEventListener("click",()=>win.print());actions.append(print);main.append(actions);doc.body.replaceChildren(main);
};
})();
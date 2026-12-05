window.F4PortalRuntime.define("/donatur/donor-preview.js",function(scope){
'use strict';
const root=scope.document.getElementById('f4-donor-preview');
if(!root)return;
if(!window.F4LiveStudio?.isActive()||!window.F4LiveStudio?.canPreviewDonor?.()){
 root.replaceChildren();const p=scope.document.createElement('p');p.textContent='Pratinjau hanya tersedia dari Website Builder Superadmin.';root.append(p);return;
}
const view=scope.window.F4DonorView(root,{preview:true});
const demo={donor:{name:'Contoh Donatur (simulasi)',donorType:'perusahaan'},summary:{receivedRp:5000000,spentRp:1750000,remainingRp:3250000,programCount:1},
 programs:[{programId:'demo',title:'Contoh program',description:'Data ilustrasi untuk mengatur desain.',receivedRp:5000000,spentRp:1750000}],
 transactions:[{programId:'demo',programTitle:'Contoh program',kind:'incoming',amountRp:5000000,occurredOn:'2026-12-01',note:'Contoh penerimaan'},{programId:'demo',programTitle:'Contoh program',kind:'outgoing',amountRp:1750000,occurredOn:'2026-12-02',note:'Contoh penggunaan dana'}],
 updates:[{programId:'demo',title:'Contoh perkembangan',summary:'Ilustrasi isi laporan perkembangan program.',progressPercent:35,occurredOn:'2026-12-02'}],
 partnerships:[{id:'demo-p',title:'Contoh kemitraan',programTitle:'Contoh program',startsOn:'2026-12-01',endsOn:'2027-12-01'}],
 benefits:[{partnershipId:'demo-p',title:'Contoh target manfaat',actualCount:3,targetCount:10,unit:'kegiatan',dueOn:'2027-12-01'}],
 receipts:[{id:'DEMO-RESI',programTitle:'Contoh program',receivedOn:'2026-12-01',kind:'money',amountRp:5000000,revision:1,receiptStatus:'aktif',items:[]}],historyPartial:false,receiptsPartial:false};
view.render(demo);
const page=new URLSearchParams(scope.globals.location.search).get('halaman')||'program';
view.tab(['program','transaction','update','partnership','report'].includes(page)?page:'program');
for(const n of root.querySelectorAll('form input,form button,.print-btn'))n.disabled=true;
for(const n of root.querySelectorAll('form'))n.addEventListener('submit',e=>e.preventDefault());
});
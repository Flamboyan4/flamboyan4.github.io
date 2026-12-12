import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const code=readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const start=code.indexOf('async function f4QuickIuranSummary('),end=code.indexOf('__name(f4QuickIuranSummary',start);
const run=new Function('json','safeError','validDateOnly','f4CurrentIuranMonth',code.slice(start,end)+'\nreturn f4QuickIuranSummary;')(x=>x,(_,status)=>{throw Error('Unexpected status '+status)},()=>true,()=> '2025-12-01');
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(`
CREATE TABLE bookkeeping_payments(id TEXT PRIMARY KEY,payer_id TEXT,paid_on TEXT,amount_rp INTEGER,payment_method TEXT,status TEXT,created_at TEXT);
CREATE TABLE bookkeeping_payment_allocations(id TEXT PRIMARY KEY,payment_id TEXT,period_year INTEGER,period_month INTEGER,contribution_type TEXT,amount_rp INTEGER,status TEXT);
CREATE TABLE bookkeeping_payers(id TEXT PRIMARY KEY,household_id TEXT,active INTEGER,payer_type TEXT);
CREATE TABLE bookkeeping_payer_obligation_periods(payer_id TEXT,effective_from TEXT,qty_iuran_bulanan INTEGER,qty_kebersihan INTEGER,qty_kas_lorong INTEGER,qty_arisan INTEGER);
CREATE TABLE bookkeeping_kas_batches(id TEXT PRIMARY KEY,category TEXT,status TEXT,booked_on TEXT,created_at TEXT);
CREATE TABLE bookkeeping_kas_batch_items(batch_id TEXT,category TEXT,status TEXT,source_id TEXT,amount_rp INTEGER);
INSERT INTO bookkeeping_payers VALUES('w','h',1,'warga');
INSERT INTO bookkeeping_payments VALUES
('p1','w','2025-12-09',120000,'QRIS','aktif','2025-12-09 10:00:00'),
('p2','w','2025-12-10',70000,'QRIS','aktif','2025-12-10 08:00:00'),
('p3','w','2025-12-10',25000,'Mandiri','aktif','2025-12-10 09:00:00'),
('p4','w','2025-12-10',120000,'QRIS','aktif','2025-12-10 11:00:00'),
('p5','w','2025-12-09',30000,'Cash','aktif','2025-12-09 10:00:00'),
('p6','w','2025-12-09',99000,'QRIS','batal','2025-12-09 10:00:00'),
('p7','w','2025-11-20',99000,'QRIS','aktif','2025-11-20 10:00:00'),
('p8','w','2025-12-09',5000,'Mandiri','aktif','2025-12-09 10:00:00');
INSERT INTO bookkeeping_payment_allocations VALUES
('a1','p1',2025,12,'KAS_LORONG',10000,'aktif'),
('a2','p1',2025,12,'ARISAN',60000,'aktif'),
('a3','p1',2025,12,'IURAN_BULANAN',30000,'aktif'),
('a4','p1',2025,12,'KEBERSIHAN',20000,'aktif'),
('a5','p2',2025,12,'ARISAN',70000,'aktif'),
('a6','p3',2025,12,'KEBERSIHAN',25000,'aktif'),
('a7','p4',2025,12,'ARISAN',120000,'aktif'),
('a8','p5',2025,12,'IURAN_BULANAN',30000,'aktif');
INSERT INTO bookkeeping_kas_batches VALUES('b','kas_lorong','aktif','2025-12-10','2025-12-10 10:00:00'),('d','denda_gorol','aktif','2025-12-11','2025-12-11 10:00:00'),('x','kas_lorong','dibatalkan','2025-12-12','2025-12-12 10:00:00');
INSERT INTO bookkeeping_kas_batch_items VALUES('b','kas_lorong','aktif','a1',10000);
`);
const db={prepare(sql){return {bind(...args){return{all:async()=>({results:sqlite.prepare(sql).all(...args)})}},all:async()=>({results:sqlite.prepare(sql).all()})}}};
const req={url:'https://fixture.invalid/?level=date&from=2025-11-21&to=2025-12-20'};
const first=(await run(db,req)).data;
assert.deepEqual(first.bookedReceiptPayments.map(x=>x.id).sort(),['p1','p2','p3','p5','p8']);
assert.equal(first.totals.qris,310000);
assert.equal(first.totals.mandiri,25000);
assert.equal(first.totals.kasLorong,10000);
assert.equal(first.totals.totalMasuk,365000);
const front=readFileSync('portal-live/book-content.js','utf8');
const a=front.indexOf('function f4IuranReceiptBounds('),b=front.indexOf('// Review only:',a);
const DATA={riwayat:sqlite.prepare("SELECT * FROM bookkeeping_payments").all().map(p=>({idPembayaran:p.id,status:p.status==='aktif'?'AKTIF':'BATAL',tanggal:p.paid_on,metode:p.payment_method,totalDiterima:p.amount_rp,alokasi:sqlite.prepare('SELECT contribution_type AS jenis,amount_rp AS nominal,status FROM bookkeeping_payment_allocations WHERE payment_id=?').all(p.id)}))};
const calc=new Function('DATA','__f4',front.slice(a,b)+'\nreturn f4RebuildQuickSummaryFromPaymentAllocations;')(DATA,{window:{UPR:{state:()=>({level:'month',from:'2025-12',to:'2025-12'})}}});
const display=data=>calc({...data,receiptFrom:'2025-11-21',receiptTo:'2025-12-20'});
const actual=display(first);
assert.deepEqual(actual.walletTotals,{cash:250000,qris:120000,mandiri:0,other:0});
assert.equal(actual.received,370000);
assert.equal(actual.unallocated,5000);
assert.equal(actual.totals.kas,10000);
sqlite.exec("UPDATE bookkeeping_kas_batches SET status='dibatalkan' WHERE id='b'");
const canceled=display((await run(db,req)).data);
assert.deepEqual(canceled.walletTotals,{cash:30000,qris:310000,mandiri:30000,other:0});
assert.deepEqual(canceled.totals,actual.totals);
assert.equal(canceled.received,actual.received);
console.log('WALLET_PERIOD_SETTLEMENT_OK: receipt without Kas Lorong, same-day new receipt, cancellation, non-iuran batch excluded, unallocated receipt, period boundaries');
sqlite.close();

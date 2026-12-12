import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE bookkeeping_cash_transactions(id TEXT PRIMARY KEY,occurred_on TEXT,transaction_type TEXT,category TEXT,status TEXT,debit_rp INTEGER,credit_rp INTEGER,payer_id TEXT,payment_method TEXT,note TEXT);
CREATE VIEW bookkeeping_cash_transactions_posted AS SELECT * FROM bookkeeping_cash_transactions;
CREATE TABLE bookkeeping_advances(id TEXT PRIMARY KEY,advanced_on TEXT,due_on TEXT,description TEXT,status TEXT,amount_rp INTEGER,reimbursed_rp INTEGER,payer_id TEXT);
CREATE TABLE bookkeeping_advance_repayments(id TEXT PRIMARY KEY,advance_id TEXT,cash_transaction_id TEXT,status TEXT,repaid_on TEXT,amount_rp INTEGER,request_key TEXT);
CREATE TABLE bookkeeping_payers(id TEXT PRIMARY KEY,household_id TEXT,display_name TEXT);
CREATE TABLE households(id TEXT PRIMARY KEY,house_code TEXT);
CREATE TABLE bookkeeping_payments(id TEXT PRIMARY KEY,status TEXT);
INSERT INTO bookkeeping_payers VALUES('w','h','Warga');
INSERT INTO households VALUES('h','A6/05');
INSERT INTO bookkeeping_payments VALUES('p','aktif');
INSERT INTO bookkeeping_advances VALUES
('early','2026-12-10','2026-12-24','[Periode 2026-12] Iuran','aktif',50000,50000,'w'),
('late','2026-11-10','2026-11-24','[Periode 2026-11] Iuran','aktif',50000,50000,'w'),
('boundary','2026-12-10','2026-12-24','[Periode 2026-12] Iuran','aktif',50000,50000,'w'),
('open','2026-12-10','2026-12-24','[Periode 2026-12] Iuran','aktif',50000,0,'w'),
('other','2026-12-10','2026-12-24','Non-iuran','aktif',50000,50000,'w');
INSERT INTO bookkeeping_cash_transactions VALUES
('ce','2026-12-12','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','QRIS','early'),
('cl','2026-11-25','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','Cash','late'),
('cb','2026-12-24','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','Cash','boundary'),
('co','2026-12-12','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','Cash','other'),
('income','2026-12-10','batch_kas_lorong','Kas Lorong','aktif',300000,0,'w','Cash','batch'),
('expense','2026-12-05','pengeluaran','Sosial','aktif',0,150000,'w','Cash','sosial');
INSERT INTO bookkeeping_advance_repayments VALUES
('re','early','ce','aktif','2026-12-12',50000,'iuran_p'),
('rl','late','cl','aktif','2026-11-25',50000,'late'),
('rb','boundary','cb','aktif','2026-12-24',50000,'boundary'),
('ro','other','co','aktif','2026-12-12',50000,'other');
`);
db.exec(readFileSync('cloudflare/migrations/20261212_advance_cash_recognition.sql','utf8'));
const ids=()=>db.prepare("SELECT id FROM bookkeeping_cash_transactions_effective ORDER BY id").all().map(x=>x.id);
assert.deepEqual(ids(),['cb','cl','co','expense','income']);
assert.equal(db.prepare("SELECT SUM(debit_rp-credit_rp) AS balance FROM bookkeeping_cash_transactions_effective WHERE occurred_on BETWEEN '2026-12-01' AND '2026-12-20'").get().balance,100000);
assert.equal(db.prepare("SELECT credit_rp FROM bookkeeping_cash_transactions WHERE id='ce'").get().credit_rp,50000);
const code=readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const start=code.indexOf('async function listTalanganD1('),end=code.indexOf('__name(listTalanganD1',start);
const fn=new Function('json','safeError',code.slice(start,end)+'\nreturn listTalanganD1;')(x=>x,()=>{throw Error('unexpected request')});
const adapter={prepare(sql){return{bind(...args){return{all:async()=>({results:db.prepare(sql).all(...args)})}}}}};
const rows=(await fn(adapter,{url:'https://fixture.invalid/?limit=100'})).data;
const row=id=>rows.find(x=>x.id===id);
assert.equal(row('early').statusPelunasan,'LUNAS');
assert.equal(row('early').statusPembukuan,'TIDAK DIBUKUKAN');
assert.equal(row('early').idPembayaranPelunasan,'p');
assert.equal(row('early').sisaMenurutRingkasanRp,0);
assert.equal(row('late').statusPembukuan,'DIBUKUKAN');
assert.equal(row('boundary').statusPembukuan,'DIBUKUKAN');
assert.equal(row('open').statusPembukuan,'DITAHAN');
assert.equal(row('other').statusPembukuan,'DIBUKUKAN');
db.exec("UPDATE bookkeeping_advance_repayments SET status='batal' WHERE id='re'");
assert.ok(ids().includes('ce'),'unverified/canceled link must not silently hide a journal');
console.log('ADVANCE_14_DAY_CASH_RECOGNITION_OK: early, late, boundary, open, non-iuran, source preserved, linked settlement');
db.close();

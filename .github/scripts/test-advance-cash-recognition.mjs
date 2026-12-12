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
db.exec("ALTER TABLE bookkeeping_cash_transactions ADD COLUMN extra_note TEXT; ALTER TABLE bookkeeping_cash_transactions ADD COLUMN source_payment_id TEXT; ALTER TABLE bookkeeping_cash_transactions ADD COLUMN created_at TEXT;");
db.exec(readFileSync('cloudflare/migrations/20261212_advance_cash_recognition.sql','utf8'));
db.exec(readFileSync('cloudflare/migrations/20261212_advance_lifecycle.sql','utf8'));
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
// New native advances: the expense is fixed at the balance at deadline, not today's balance.
db.exec(`
 INSERT INTO bookkeeping_advances VALUES
 ('adv_early','2025-12-10','2025-12-24','[Periode 2025-12] Iuran','aktif',50000,50000,'w'),
 ('adv_boundary','2025-12-10','2025-12-24','[Periode 2025-12] Iuran','aktif',50000,50000,'w'),
 ('adv_open','2025-12-10','2025-12-24','[Periode 2025-12] Iuran','aktif',50000,0,'w'),
 ('adv_late','2025-12-10','2025-12-24','[Periode 2025-12] Iuran','aktif',50000,0,'w'),
 ('adv_partial','2025-12-10','2025-12-24','[Periode 2025-12] Iuran','aktif',50000,20000,'w'),
 ('adv_waiting',date('now','+7 hours'),date('now','+7 hours','+14 days'),'[Periode 2026-12] Iuran','aktif',50000,0,'w');
 INSERT INTO bookkeeping_cash_transactions(id,occurred_on,transaction_type,category,status,debit_rp,credit_rp,payer_id,payment_method,note) VALUES
 ('native_early','2025-12-12','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','QRIS','early'),
 ('native_boundary','2025-12-24','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','Cash','boundary'),
 ('native_partial','2025-12-12','pelunasan_talangan','Pelunasan Talangan','aktif',0,20000,'w','Cash','partial');
 INSERT INTO bookkeeping_advance_repayments VALUES
 ('nr1','adv_early','native_early','aktif','2025-12-12',50000,'early'),
 ('nr2','adv_boundary','native_boundary','aktif','2025-12-24',50000,'boundary'),
 ('nr3','adv_partial','native_partial','aktif','2025-12-12',20000,'partial');
`);
const effective=id=>db.prepare('SELECT occurred_on,debit_rp,credit_rp FROM bookkeeping_cash_transactions_recognized WHERE id=?').get(id);
assert.equal(effective('native_early'),undefined);
assert.equal(effective('native_boundary'),undefined);
assert.equal(effective('advance-due:adv_early'),undefined);
assert.equal(effective('advance-due:adv_boundary'),undefined);
assert.equal(effective('advance-due:adv_waiting'),undefined);
assert.equal(effective('advance-due:adv_open').credit_rp,50000);
assert.equal(effective('advance-due:adv_partial').credit_rp,30000);
const before=effective('advance-due:adv_late');
assert.deepEqual({...before},{occurred_on:'2025-12-25',debit_rp:0,credit_rp:50000});
db.exec(`
 INSERT INTO bookkeeping_cash_transactions(id,occurred_on,transaction_type,category,status,debit_rp,credit_rp,payer_id,payment_method,note) VALUES
 ('native_late','2026-01-02','pelunasan_talangan','Pelunasan Talangan','aktif',0,50000,'w','QRIS','late'),
 ('native_partial_late','2026-01-03','pelunasan_talangan','Pelunasan Talangan','aktif',0,30000,'w','Cash','partial late');
 INSERT INTO bookkeeping_advance_repayments VALUES
 ('nr4','adv_late','native_late','aktif','2026-01-02',50000,'late'),
 ('nr5','adv_partial','native_partial_late','aktif','2026-01-03',30000,'partial late');
 UPDATE bookkeeping_advances SET reimbursed_rp=50000 WHERE id IN ('adv_late','adv_partial');
`);
assert.deepEqual(effective('advance-due:adv_late'),before);
assert.equal(effective('advance-due:adv_partial').credit_rp,30000);
assert.deepEqual({...effective('native_late')},{occurred_on:'2026-01-02',debit_rp:50000,credit_rp:0});
assert.deepEqual({...effective('native_partial_late')},{occurred_on:'2026-01-03',debit_rp:30000,credit_rp:0});
const lifecycle=(await fn(adapter,{url:'https://fixture.invalid/?limit=100'})).data;
const get=id=>lifecycle.find(x=>x.id===id);
assert.equal(get('adv_open').statusPembukuan,'DIBUKUKAN');
assert.equal(get('adv_open').sisaMenurutRingkasanRp,50000);
assert.equal(get('adv_late').statusPelunasan,'LUNAS');
assert.equal(get('adv_late').statusPembukuan,'DIBUKUKAN');
assert.equal(get('adv_early').statusPembukuan,'TIDAK DIBUKUKAN');
assert.equal(get('adv_boundary').statusPembukuan,'TIDAK DIBUKUKAN');
assert.equal(get('adv_waiting').statusPembukuan,'DITAHAN');
console.log('ADVANCE_LIFECYCLE_OK: 14-day hold, due date inclusive, overdue automatic expense, later income, partial, historical expense unchanged across months');
db.close();

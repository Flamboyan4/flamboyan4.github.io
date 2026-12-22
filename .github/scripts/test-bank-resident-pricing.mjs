import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const source=fs.readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const {ownSavings,adminBank,bankV3SaleDraft,bankV3Preview,bankV3Confirm,publicBankReport}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {ownSavings,adminBank,bankV3SaleDraft,bankV3Preview,bankV3Confirm,publicBankReport};').toString('base64'));
let currentDate='2026-12-22';
Date.now=()=>Date.parse(currentDate+'T00:00:00Z');
const sql=new DatabaseSync(':memory:');
sql.exec(`
CREATE TABLE members(id TEXT PRIMARY KEY,display_name TEXT,household_id TEXT);
CREATE TABLE households(id TEXT PRIMARY KEY,house_code TEXT);
CREATE TABLE waste_batches(id TEXT PRIMARY KEY,status TEXT,confirmed_at TEXT,confirmed_by TEXT);
CREATE TABLE waste_deposits(id TEXT PRIMARY KEY,batch_id TEXT,member_id TEXT,deposited_on TEXT,status TEXT,total_grams INT,estimated_total_rp INT);
CREATE TABLE waste_deposit_lines(id TEXT PRIMARY KEY,deposit_id TEXT,waste_item_id TEXT,grams INT,citizen_rate_rp_per_kg INT,estimated_rp INT);
CREATE TABLE waste_items(id TEXT PRIMARY KEY,name TEXT);
CREATE TABLE waste_prices(id TEXT PRIMARY KEY,waste_item_id TEXT,effective_from TEXT,citizen_rate_rp_per_kg INT);
CREATE TABLE waste_savings_ledger(id TEXT PRIMARY KEY,member_id TEXT,transaction_on TEXT,kind TEXT,amount_rp INT CHECK(amount_rp>0),note TEXT,batch_id TEXT,reference_id TEXT,created_by TEXT);
CREATE TABLE waste_sales(id TEXT PRIMARY KEY,batch_id TEXT,status TEXT,sold_on TEXT,buyer_name TEXT,amount_received_rp INT,amount_gross_rp INT,created_by TEXT);
CREATE TABLE waste_allocations(id TEXT PRIMARY KEY,batch_id TEXT UNIQUE,received_rp INT,citizen_rights_rp INT CHECK(citizen_rights_rp>=0),reserve_rp INT,neighborhood_rp INT,operation_rp INT,adjustment_rp INT,CHECK(received_rp=citizen_rights_rp+reserve_rp+neighborhood_rp+operation_rp+adjustment_rp));
CREATE TABLE waste_sale_lines(id TEXT PRIMARY KEY,sale_id TEXT,waste_item_id TEXT,grams INT,actual_rate_rp_per_kg INT,total_rp INT);
CREATE TABLE waste_cash_ledger(id TEXT PRIMARY KEY,occurred_on TEXT,source_transaction_id TEXT,transaction_type TEXT,fund_position TEXT,cash_in_rp INT,cash_out_rp INT,status TEXT,note TEXT,CHECK(cash_in_rp>0 OR cash_out_rp>0));
CREATE TABLE fiscal_closings(fiscal_year INT);
CREATE TABLE audit_log(id TEXT PRIMARY KEY,actor_account_id TEXT,scope TEXT,action TEXT,target_type TEXT,target_id TEXT,reason TEXT,after_json TEXT);
CREATE TABLE waste_expenses(id TEXT,incurred_on TEXT,status TEXT,amount_rp INT);
INSERT INTO members VALUES ('m','Fixture','h'),('n','Other fixture','h');
INSERT INTO households VALUES ('h','X1');
INSERT INTO waste_items VALUES ('i','Kardus');
INSERT INTO waste_prices VALUES ('p1','i','2026-01-01',1000);
INSERT INTO waste_batches VALUES ('b','siap',NULL,NULL),('b2','siap',NULL,NULL),('old','disahkan','2026-11-03',NULL);
INSERT INTO waste_deposits VALUES ('d','b','m','2026-11-15','estimasi',10000,10000),('old','old','m','2026-10-10','terkonfirmasi',1000,1000),('n','b2','n','2026-11-15','estimasi',3000,3000);
INSERT INTO waste_deposit_lines VALUES ('l','d','i',10000,1000,10000),('old','old','i',1000,1000,1000),('n','n','i',3000,1000,3000);
INSERT INTO waste_sales VALUES ('old','old','terkonfirmasi','2026-11-03',NULL,1800,1800,'test');
INSERT INTO waste_sale_lines VALUES ('old','old','i',1000,1800,1800);
INSERT INTO waste_allocations VALUES ('old','old',1800,900,0,0,900,0);
INSERT INTO waste_savings_ledger VALUES ('old','m','2026-11-03','kredit',900,'Old settled credit','old','old:m','test');
INSERT INTO waste_cash_ledger VALUES ('old','2026-11-03','old','penjualan_terkonfirmasi','tabungan_warga',900,0,'aktif','');
INSERT INTO waste_cash_ledger VALUES ('fund','2026-11-03','old','penjualan_terkonfirmasi','operasional',900,0,'aktif','');
`);
sql.exec(fs.readFileSync('cloudflare/migrations/20261103_bank_v3_inventory_policy.sql','utf8').replaceAll('DEFAULT CURRENT_TIMESTAMP',"DEFAULT '2026-12-22 00:00:00'"));
sql.exec(`
INSERT INTO bank_v3_batches(batch_id,method,citizen_percent,prepared_by) VALUES ('b','percentage',50,'test'),('b2','fixed_buy_price',100,'test');
INSERT INTO bank_v3_inventory_lots(id,owner_kind,member_id,source_deposit_id,source_line_id,waste_item_id,deposited_on,initial_grams,remaining_grams,reserved_batch_id) VALUES ('lot','member','m','d','l','i','2026-11-15',10000,10000,'b'),('n','member','n','n','n','i','2026-11-15',3000,3000,'b2');
`);
const db={prepare(query){query=query.replaceAll("date('now','+7 hours')","'"+currentDate+"'");let args=[];return {bind(...a){args=a;return this},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return {meta:sql.prepare(query).run(...args)}},query,get args(){return args}}},async batch(stmts){sql.exec('BEGIN');try{let results=[];for(const st of stmts){const v=sql.prepare(st.query).run(...st.args);results.push({meta:v})}sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
const env={DB:db},who={id:'test',role:'superadmin'};
const prep=batch=>sql.prepare('SELECT * FROM bank_v3_batches WHERE batch_id=?').get(batch);
async function check(cash,locked,deposit){
 const data=await ownSavings(db,'m');assert.equal(data.saldoTersediaRp,cash);assert.equal(data.saldoMenungguPenjualanRp,locked);assert.equal(data.saldoTabunganRp,cash+locked);const d=data.setoran.find(x=>x.id==='d');assert.equal(d.saldoSetoranRp,deposit);assert.equal(d.beratGram,10000);
 assert.equal(data.setoran.find(x=>x.id==='old').saldoSetoranRp,900);
 assert.ok(Array.isArray(d.pelepasanSaldo),'history release must reconcile');
 assert.equal(d.estimasiRp+d.penyesuaianHarga.reduce((a,x)=>a+x.amountRp,0)-d.pelepasanSaldo.reduce((a,x)=>a+x.amountRp,0),d.saldoTertahanRp);
 const a=await adminBank(db,new URL('https://api.flamboyan4.web.id/api/admin/bank/savings'));
 const rows=(await a.json()).data;assert.equal(rows.find(x=>x.member_id==='m').saldoTabunganRp,cash+locked);
 return d;
}
await check(900,10000,10000);
// Save a partial sale before latest price takes effect: 6kg consumed, 5.5kg
// actually sold, 0.5kg loss. 4kg residual reprices later.
const draft=await bankV3SaleDraft(null,env,who,{batchId:'b',requestId:'s1',soldOn:'2026-12-21',gross:5500,received:5500,lines:[{item:'i',grams:5500,unsoldGrams:4000,rate:1000,total:5500}]},prep('b'));
assert.equal(draft.status,201);
sql.exec("INSERT INTO waste_prices VALUES ('p2','i','2026-12-22',1200)");
let d=await check(900,10800,10800);
assert.deepEqual(d.penyesuaianHarga,[{tanggal:'2026-12-22',amountRp:800}]);
let v=await bankV3Preview(db,'b',prep('b'));
assert.equal(v.citizenRightsRp,6000);assert.equal(v.lossRp,500);assert.equal(v.operationCoverRp,500);assert.equal(v.canConfirm,true);
const result=await bankV3Confirm(env,who,{batchId:'b',saleId:'s1',operationRp:0,neighborhoodRp:0,reserveRp:0,note:'Selisih timbang lapak',expectedCitizenRightsRp:6000},prep('b'));
assert.equal(result.status,201,JSON.stringify(await result.clone().json()));
d=await check(6900,4800,10800);
assert.equal(d.pelepasanSaldo[0].amountRp,6000);
assert.equal(sql.prepare("SELECT SUM(cash_in_rp-cash_out_rp) v FROM waste_cash_ledger").get().v,7300);
assert.equal(sql.prepare("SELECT SUM(cash_in_rp-cash_out_rp) v FROM waste_cash_ledger WHERE fund_position='tabungan_warga'").get().v,6900);
// Remaining 4kg sold later with another member's 3kg. Loss belongs only to bank.
sql.exec("UPDATE bank_v3_inventory_lots SET reserved_batch_id='b2' WHERE id='lot'");
const draft2=await bankV3SaleDraft(null,env,who,{batchId:'b2',requestId:'s2',soldOn:'2026-12-22',gross:7000,received:7000,lines:[{item:'i',grams:7000,unsoldGrams:0,rate:1000,total:7000}]},prep('b2'));
assert.equal(draft2.status,201);
v=await bankV3Preview(db,'b2',prep('b2'));assert.equal(v.citizenRightsRp,8400);assert.equal(v.lossRp,1400);assert.equal(v.unfundedRp,1000);assert.equal(v.canConfirm,false);
const blocked=await bankV3Confirm(env,who,{batchId:'b2',saleId:'s2',operationRp:0,neighborhoodRp:0,reserveRp:0,note:''},prep('b2'));
assert.equal(blocked.status,409);await check(6900,4800,10800);
// Legitimate funding fixture (not a live operation).
sql.exec("INSERT INTO waste_cash_ledger VALUES ('fund2','2026-12-22','fund2','penjualan_terkonfirmasi','cadangan',1000,0,'aktif','')");
const done=await bankV3Confirm(env,who,{batchId:'b2',saleId:'s2',operationRp:0,neighborhoodRp:0,reserveRp:0,note:''},prep('b2'));
assert.equal(done.status,201,JSON.stringify(await done.clone().json()));
await check(11700,0,10800);
currentDate='2026-12-23';
sql.exec("INSERT INTO waste_prices VALUES ('p3','i','2026-12-23',800)");
await check(11700,0,10800); // lower price after sold must not change any credit
assert.equal((await ownSavings(db,'n')).saldoTersediaRp,3600);
const report=await publicBankReport(db,new URL('https://api.flamboyan4.web.id/api/report'));
assert.equal(report.status,200,JSON.stringify(await report.clone().json()));
assert.equal((await report.json()).ringkasan.bankLossRp,1900);
// Add another fresh unsold deposit after the price cut; today's tariff
// changes only stock still held, and scheduled future prices are ignored.
sql.exec(`INSERT INTO waste_batches VALUES ('b3','draft',NULL,NULL);
INSERT INTO waste_deposits VALUES ('d3','b3','m','2026-12-23','estimasi',1000,800);
INSERT INTO waste_deposit_lines VALUES ('l3','d3','i',1000,800,800);
INSERT INTO waste_prices VALUES ('p4','i','2026-12-24',500);`);
assert.equal((await ownSavings(db,'m')).saldoTabunganRp,12500);
currentDate='2026-12-24';
assert.equal((await ownSavings(db,'m')).saldoTabunganRp,12200);
assert.equal((await ownSavings(db,'m')).saldoTersediaRp,11700);
console.log('BANK_RESIDENT_FIXED_PRICING_OK');

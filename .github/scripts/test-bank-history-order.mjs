import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const source=fs.readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const query=kind=>source.match(new RegExp('    '+kind+': `([^ `][^`]+)`,'))[1];
const db=new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE members(id TEXT PRIMARY KEY,display_name TEXT,household_id TEXT);
CREATE TABLE households(id TEXT PRIMARY KEY,house_code TEXT);
CREATE TABLE waste_deposits(id TEXT PRIMARY KEY,deposited_on TEXT,batch_id TEXT,member_id TEXT,status TEXT,total_grams INTEGER,estimated_total_rp INTEGER);
CREATE TABLE waste_sales(id TEXT PRIMARY KEY,batch_id TEXT,sold_on TEXT,buyer_name TEXT,amount_gross_rp INTEGER,amount_received_rp INTEGER,status TEXT);
CREATE TABLE waste_sale_receipts(sale_id TEXT,receipt_no TEXT,evidence_url TEXT);
INSERT INTO members VALUES('m','Fixture',NULL);
INSERT INTO waste_deposits VALUES('z','2026-12-13','b','m','estimasi',1000,100);
INSERT INTO waste_deposits VALUES('a','2026-12-13','b','m','estimasi',2000,200);
INSERT INTO waste_deposits VALUES('m','2026-12-12','b','m','estimasi',3000,300);
INSERT INTO waste_sales VALUES('z','b','2026-12-13','Fixture',100,100,'draft');
INSERT INTO waste_sales VALUES('a','b','2026-12-13','Fixture',200,200,'draft');
INSERT INTO waste_sales VALUES('m','b','2026-12-12','Fixture',300,300,'draft');
UPDATE waste_deposits SET total_grams=1500 WHERE id='z';
UPDATE waste_sales SET amount_gross_rp=150 WHERE id='z';
`);
for(const kind of ['deposits','sales']){
 assert.deepEqual(db.prepare(query(kind)).all(10).map(x=>x.id),['a','z','m']);
 assert.deepEqual(db.prepare(query(kind)).all(1).map(x=>x.id),['a']);
}
console.log('BANK_HISTORY_INPUT_ORDER_OK');

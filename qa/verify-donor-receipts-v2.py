"""Regression test for actual receipt DDL embedded in the deployed Worker.
Run from repository root: python3 qa/verify-donor-receipts-v2.py
Uses an isolated in-memory SQLite database; never contacts production.
"""
import json
import re
import sqlite3
from pathlib import Path

source = (Path(__file__).resolve().parents[1] / "cloudflare/worker-terpadu-operasional-teruji.js").read_text(encoding="utf-8")
block = source.split("async function donorReceiptSchema(db){", 1)[1].split("async function donorReceiptData", 1)[0]
ddl = [json.loads('"' + x + '"') for x in re.findall(r'db\.prepare\("((?:[^"\\]|\\.)*)"\)', block)]
assert len(ddl) == 7, f"Unexpected receipt DDL count: {len(ddl)}"
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE donor_accounts(id TEXT PRIMARY KEY);
CREATE TABLE donor_programs(id TEXT PRIMARY KEY,fund_id TEXT);
CREATE TABLE donor_intake(id TEXT PRIMARY KEY,program_id TEXT,kind TEXT,status TEXT);
CREATE TABLE treasury_events(id TEXT PRIMARY KEY,kind TEXT,occurred_on TEXT);
CREATE TABLE treasury_entries(event_id TEXT,fund_id TEXT,amount_rp INTEGER);
CREATE TABLE donor_finance_links(id TEXT PRIMARY KEY,donor_account_id TEXT,program_id TEXT,treasury_event_id TEXT,kind TEXT,amount_rp INTEGER);
""")
for _ in range(2):
    for sql in ddl:
        db.execute(sql)
db.executescript("""
INSERT INTO donor_accounts VALUES('a'),('b');
INSERT INTO donor_programs VALUES('p','f'),('other','g');
INSERT INTO treasury_events VALUES('guest','incoming','2026-12-01'),('registered','incoming','2026-12-01'),('split','incoming','2026-12-01'),('wrong','incoming','2026-12-01');
INSERT INTO treasury_entries VALUES('guest','f',100),('registered','f',200),('split','f',100),('split','g',50),('wrong','g',100);
INSERT INTO donor_finance_links VALUES('l','a','p','registered','incoming',200);
INSERT INTO donor_intake VALUES('pending','p','money','menunggu'),('goods','p','goods','ditinjau');
""")
for i in range(1, 12):
    db.execute("INSERT INTO donor_intake VALUES(?,?,?,?)", (f"i{i}", "p", "money", "ditinjau"))

def receipt(id, intake, account=None, event="guest", link=None, amount=100, kind="money", items="[]"):
    db.execute("INSERT INTO donor_receipts(id,intake_id,account_id,program_id,donor_name,program_title,kind,amount_rp,treasury_event_id,finance_link_id,items_json,received_on,issued_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", (id,intake,account,"p","Donatur","Program",kind,amount,event,link,items,"2026-12-01","admin"))

def reject(label, fn):
    try:
        fn()
    except sqlite3.IntegrityError:
        print("PASS", label)
    else:
        raise AssertionError(label)

reject("unreviewed intake", lambda: receipt("x","pending"))
reject("guest wrong amount", lambda: receipt("x","i1",amount=90))
reject("guest mixed fund", lambda: receipt("x","i1",event="split",amount=150))
reject("guest wrong fund", lambda: receipt("x","i1",event="wrong"))
reject("guest existing allocation", lambda: receipt("x","i1",event="registered",amount=200))
reject("registered incorrect owner", lambda: receipt("x","i1",account="b",event="registered",link="l",amount=200))
receipt("r1","i1")
reject("duplicate guest journal", lambda: receipt("r2","i2"))
reject("later allocation on reserved guest event", lambda: db.execute("INSERT INTO donor_finance_links VALUES('new','b','p','guest','incoming',100)"))
receipt("r3","i3",account="a",event="registered",link="l",amount=200)
reject("duplicate registered allocation", lambda: receipt("r4","i4",account="a",event="registered",link="l",amount=200))
reject("duplicate intake", lambda: receipt("r5","i3",account="a",event="registered",link="l",amount=200))
reject("receipt mutation", lambda: db.execute("UPDATE donor_receipts SET amount_rp=1 WHERE id='r1'"))
reject("receipt deletion", lambda: db.execute("DELETE FROM donor_receipts WHERE id='r1'"))
reject("goods with cash", lambda: receipt("r6","goods",kind="goods",amount=1,event=None))
receipt("r7","goods",kind="goods",amount=0,event=None,items='[{"name":"Book"}]')
assert db.execute("SELECT count(*) FROM donor_receipts").fetchone()[0] == 3
assert db.execute("SELECT count(*) FROM treasury_events").fetchone()[0] == 4
print("PASS valid guest, registered and goods receipts; Treasury event count unchanged")

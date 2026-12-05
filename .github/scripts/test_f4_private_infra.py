import pathlib
import sqlite3
import unittest
from f4_private_infra import prepare, schema_commands, Blocked, REQUIRED, PRIVATE_DB, MAIN_DB, WORKER, inspect_runtime, inspect_token_permissions

class Fake:
    def __init__(self, *, extra=0, bad_size=False, shared=False, enabled=False):
        self.main="community-db"
        self.dbs=[{"name":MAIN_DB,"uuid":self.main}]+[{"name":"other-"+str(i),"uuid":"other-"+str(i)} for i in range(extra)]
        self.bindings=[{"name":"DB","type":"d1","id":self.main},{"name":"PHOTOS","type":"r2_bucket"},{"name":"PERSONAL_FINANCE_ENABLED","text":"true" if enabled else "false"}]
        if shared:self.bindings.append({"name":"PERSONAL_DB","type":"d1","id":self.main})
        self.created=0;self.ddl=0;self.bad_size=bad_size
        self.sql=sqlite3.connect(":memory:");self.sql.row_factory=sqlite3.Row
    def __call__(self,path,payload=None):
        if path.startswith("/workers/domains?"):return [{"hostname":"api.flamboyan4.web.id","service":WORKER,"enabled":True}]
        if path.endswith("/settings"):return {"bindings":self.bindings}
        if path.startswith("/d1/database?"):return self.dbs[:]
        if path=="/d1/database":
            assert payload=={"name":PRIVATE_DB}
            self.created+=1;self.dbs.append({"name":PRIVATE_DB,"uuid":"private-db"});return self.dbs[-1]
        if path.endswith("/query"):
            assert path=="/d1/database/private-db/query","must never query community DB"
            q=payload["sql"]
            if q.startswith("CREATE"):self.ddl+=1
            return [{"success":True,"results":[dict(r) for r in self.sql.execute(q).fetchall()]}]
        if path.startswith("/d1/database/"):return {"file_size":None if self.bad_size else 65536}
        raise AssertionError(path)

class TestPrepare(unittest.TestCase):
    def test_idempotent_and_separate(self):
        f=Fake();out=[]
        prepare(f,out.append);prepare(f,out.append)
        self.assertEqual((f.created,f.ddl),(1,2))
        self.assertIn("PRIVATE_SCHEMA_READY",out)
        self.assertIn("ACTIVATION_REMAINS_DISABLED",out)
        self.assertIn("PRIVATE_BINDING_REQUIRED",out)
    def test_refuse_unsafe_configuration(self):
        for f in [Fake(extra=9),Fake(bad_size=True),Fake(shared=True),Fake(enabled=True)]:
            with self.assertRaises(Blocked):prepare(f,lambda _:None)
            self.assertEqual((f.created,f.ddl),(0,0))
    def test_permission_probe_never_writes_or_prints_details(self):
        out=[]
        def fake(path,payload=None):
            self.assertIsNone(payload)
            if path.startswith("/user/"):raise Blocked("DENIED")
            if path.endswith("/permission_groups"):return [{"name":"Account Analytics Read","id":"hidden-group","scopes":["com.cloudflare.api.account"],"is_selectable":True}]
            if path.endswith("/verify"):return {"id":"hidden-token"}
            return {"policies":[{"effect":"allow","permission_groups":[{"name":"Account API Tokens Write"}]}]}
        inspect_token_permissions(fake,"hidden-account",out.append)
        self.assertIn("ACCOUNT_TOKEN_WRITE_POLICY_PRESENT",out)
        self.assertIn("USER_TOKEN_PERMISSION_GROUPS_DENIED",out)
        self.assertNotIn("hidden"," ".join(out))

    def test_runtime_check_only_reports_status(self):
        f=Fake();prepare(f,lambda _:None);out=[]
        account="fixture-account"
        inspect_runtime(f,account,out.append)
        self.assertIn("RUNTIME_ANALYTICS_SETUP_REQUIRED",out)
        self.assertIn("CONSERVATIVE_STORAGE_HEADROOM_OK",out)
        self.assertNotIn(account," ".join(out))
        f.bindings.extend([{"name":"CF_ANALYTICS_TOKEN","type":"secret_text"},
                           {"name":"CF_ANALYTICS_ACCOUNT_ID","type":"plain_text","text":account}])
        out.clear();inspect_runtime(f,account,out.append)
        self.assertIn("RUNTIME_ANALYTICS_BINDINGS_READY",out)
        self.assertIn("RUNTIME_ANALYTICS_PERMISSIONS_NOT_VERIFIED",out)
        self.assertNotIn(account," ".join(out))
        self.assertEqual((f.created,f.ddl),(1,2))

    def test_read_only_and_unexpected_tables(self):
        f=Fake();prepare(f,lambda _:None,provision=False)
        self.assertEqual(f.created,0)
        f.dbs.append({"name":PRIVATE_DB,"uuid":"private-db"})
        f.sql.execute("CREATE TABLE unrelated(id INTEGER)")
        with self.assertRaises(Blocked):prepare(f,lambda _:None)
        self.assertEqual(f.ddl,0)

if __name__=="__main__":unittest.main()

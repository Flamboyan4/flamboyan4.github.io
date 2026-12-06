import unittest
from unittest.mock import patch
from f4_api_release import private_additions, validate_bindings, d1_id, pilot_changes, PILOT_OWNER, auto_access_changes, private_shared_changes
from f4_private_infra import PRIVATE_DB
from test_f4_private_infra import Fake
import json

class TestPrivateBinding(unittest.TestCase):
    def fixture(self):
        f=Fake()
        from f4_private_infra import prepare
        prepare(f,lambda _:None)
        # Cloudflare settings returns an explicit type for plain-text variables.
        next(b for b in f.bindings if b["name"]=="PERSONAL_FINANCE_ENABLED")["type"]="plain_text"
        old={b["name"]:b for b in f.bindings}
        def call(path,method="GET",data=None,ctype=None):
            return f(path,json.loads(data) if data else None)
        return f,old,call
    def test_plan_only_add_private_binding(self):
        f,old,call=self.fixture()
        add=private_additions(call,old)
        self.assertEqual(add,[{"name":"PERSONAL_DB","type":"d1","database_id":"private-db"}])
        new={**old,"PERSONAL_DB":{"type":"d1","id":"private-db"}}
        validate_bindings(old,new,add)
        self.assertEqual((f.created,f.ddl),(1,2))
        with self.assertRaises(AssertionError):
            validate_bindings(old,{**new,"PERSONAL_DB":{"type":"d1","id":"community-db"}},add)
        with self.assertRaises(AssertionError):
            validate_bindings(old,{**new,"DB":{"type":"d1","id":"wrong"}},add)
    def test_missing_flag_explicitly_false(self):
        f,old,call=self.fixture()
        f.bindings=[b for b in f.bindings if b["name"]!="PERSONAL_FINANCE_ENABLED"]
        old.pop("PERSONAL_FINANCE_ENABLED")
        add=private_additions(call,old)
        self.assertEqual(add[-1],{"name":"PERSONAL_FINANCE_ENABLED","type":"plain_text","text":"false"})
    def test_existing_binding_no_extra_release(self):
        f,old,call=self.fixture()
        b={"name":"PERSONAL_DB","type":"d1","id":"private-db"}
        f.bindings.append(b);old[b["name"]]=b
        self.assertEqual(private_additions(call,old),[])
    def test_active_or_shared_rejected(self):
        f,old,call=self.fixture()
        old["PERSONAL_FINANCE_ENABLED"]["text"]="true"
        with self.assertRaises(AssertionError):private_additions(call,old)
        old["PERSONAL_FINANCE_ENABLED"]["text"]="false"
        old["PERSONAL_DB"]={"type":"d1","id":"community-db"}
        with self.assertRaises(AssertionError):private_additions(call,old)
        with self.assertRaises(AssertionError):d1_id({"id":"a","database_id":"b"})
class TestFirstPilot(TestPrivateBinding):
    def pilot_fixture(self,accounts=None,count=0):
        f,old,original=self.fixture()
        for b in [{"name":"PERSONAL_DB","type":"d1","id":"private-db"},{"name":"CF_ANALYTICS_TOKEN","type":"secret_text"},{"name":"CF_ANALYTICS_ACCOUNT_ID","type":"plain_text","text":"a"*32}]:
            f.bindings.append(b);old[b["name"]]=b
        def call(path,method="GET",data=None,ctype=None):
            if path=="/d1/database/community-db/query":
                assert method=="POST" and json.loads(data)["sql"]=="SELECT id FROM accounts WHERE role='superadmin' AND status='aktif' LIMIT 2"
                return [{"success":True,"results":accounts if accounts is not None else [{"id":"account:superadmin"}]}]
            if path=="/d1/database/private-db/query" and data and json.loads(data)["sql"]=="SELECT COUNT(*) AS n FROM private_vault_parts":
                return [{"success":True,"results":[{"n":count}]}]
            return original(path,method,data,ctype)
        return f,old,call
    def test_auto_access_only_changes_rollout(self):
        f,old,call=self.pilot_fixture()
        additions,replacements=pilot_changes(call,old)
        current={**old,**{x["name"]:x for x in additions+replacements}}
        changes=auto_access_changes(call,current)
        self.assertEqual(changes,[{"name":"PERSONAL_FINANCE_ALLOWED_OWNERS","type":"plain_text","text":"@warga"}])
        new={**current,**{x["name"]:x for x in changes}}
        validate_bindings(current,new,[],changes)
        self.assertEqual(auto_access_changes(call,new),[])
        with self.assertRaises(AssertionError):auto_access_changes(call,old)
    def test_exact_first_account_only(self):
        f,old,call=self.pilot_fixture()
        additions,replacements=pilot_changes(call,old)
        self.assertEqual(additions,[{"name":"PERSONAL_FINANCE_ALLOWED_OWNERS","type":"plain_text","text":PILOT_OWNER}])
        self.assertEqual(replacements,[{"name":"PERSONAL_FINANCE_ENABLED","type":"plain_text","text":"true"}])
        new={**old,**{x["name"]:x for x in additions+replacements}}
        validate_bindings(old,new,additions,replacements)
        self.assertEqual(pilot_changes(call,new),([],[]))
        self.assertEqual((f.created,f.ddl),(1,2))
        with self.assertRaises(AssertionError):
            validate_bindings(old,new,additions,replacements+[{"name":"CF_ANALYTICS_TOKEN","type":"plain_text","text":"bad"}])
    def test_ambiguous_or_existing_vault_blocked(self):
        for accounts,count in [([],0),([{"id":"other"}],0),([{"id":"account:superadmin"},{"id":"other"}],0),(None,1)]:
            _,old,call=self.pilot_fixture(accounts,count)
            with self.assertRaises(AssertionError):pilot_changes(call,old)
    def test_existing_rollout_and_missing_secret_blocked(self):
        _,old,call=self.pilot_fixture()
        old["PERSONAL_FINANCE_ENABLED"]["text"]="true"
        with self.assertRaises(AssertionError):pilot_changes(call,old)
        old["PERSONAL_FINANCE_ENABLED"]["text"]="false"
        old.pop("CF_ANALYTICS_TOKEN")
        with self.assertRaises(AssertionError):pilot_changes(call,old)

class TestSharedHousehold(unittest.TestCase):
    def fixture(self, count=0, candidates=None, target_count=1):
        old={"DB":{"type":"d1","id":"community-db"},"PERSONAL_DB":{"type":"d1","id":"private-db"},"PERSONAL_FINANCE_ENABLED":{"type":"plain_text","text":"true"},"PERSONAL_FINANCE_ALLOWED_OWNERS":{"type":"plain_text","text":"@warga"},"PERSONAL_KEY_MASTER":{"type":"secret_text"},"PHOTOS":{"type":"r2_bucket","bucket_name":"fixture"}}
        resident={"id":"fixture-owner","member_id":"fixture-member","display_name":"Pak Heri","house_code":"A5/41"}
        def call(path,method,data,ctype):
            payload=json.loads(data);sql=payload["sql"]
            assert method=="POST" and sql.startswith("SELECT ")
            if path.endswith("community-db/query"):
                if sql.startswith("SELECT id FROM accounts"):results=[{"id":"account:superadmin"}]
                else:results=[resident] if candidates is None else candidates
            elif "JOIN private_vault_state" in sql:results=[{"n":target_count}]
            else:results=[{"n":count}]
            return [{"success":True,"results":results}]
        return old,call
    def test_only_verified_link_added(self):
        for count in (0,1,12):
            old,call=self.fixture(count=count)
            additions=private_shared_changes(call,old)
            self.assertEqual(len(additions),1)
            self.assertEqual(json.loads(additions[0]["text"]),{"actor":"account:superadmin","target":"fixture-owner","member":"fixture-member"})
            new={**old,"PERSONAL_FINANCE_SHARED_OWNER":additions[0]}
            validate_bindings(old,new,additions)
            self.assertEqual(private_shared_changes(call,new),[])
    def test_house_code_normalization(self):
        for house in ("A5/41","A5-41","A5 41","a5 / 41"):
            resident={"id":"fixture-owner","member_id":"fixture-member","display_name":"Heri Fixture","house_code":house}
            old,call=self.fixture(candidates=[resident])
            self.assertEqual(len(private_shared_changes(call,old)),1)
    def test_refuse_missing_ambiguous_or_wrong_target(self):
        a={"id":"fixture-owner","member_id":"fixture-member","display_name":"Pak Heri","house_code":"A5/41"}
        b={**a,"id":"other-owner"}
        for kwargs in ({"candidates":[]},{"candidates":[a,b]},{"target_count":0},{"candidates":[{**a,"house_code":"A5/42"}]},{"candidates":[{**a,"display_name":"Other"}]}):
            old,call=self.fixture(**kwargs)
            with self.assertRaises(AssertionError):private_shared_changes(call,old)

if __name__=="__main__":unittest.main()

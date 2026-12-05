import unittest
from unittest.mock import patch
from f4_api_release import private_additions, validate_bindings, d1_id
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
if __name__=="__main__":unittest.main()

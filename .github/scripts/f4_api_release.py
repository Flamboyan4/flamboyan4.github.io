"""Publish the live F4 API without retired static assets; preserve operational bindings.
No database writes, DNS edits, or media deletes. Roll back the active version on failed health checks.
"""
import hashlib
import json
import time
import secrets
import urllib.request
import urllib.error

APEX="https://flamboyan4.web.id"
API="https://api.flamboyan4.web.id"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def read(url,status=200,method="GET",extra=None):
    headers={"Origin":APEX,"Accept":"*/*","Cache-Control":"no-cache","User-Agent":"F4-AssetFree-Health/1.0"}
    headers.update(extra or {})
    req=urllib.request.Request(url,headers=headers,method=method)
    try:
        response=urllib.request.build_opener(NoRedirect()).open(req,timeout=25)
    except urllib.error.HTTPError as exc:
        response=exc
    with response:
        if response.code!=status:
            raise RuntimeError("Unexpected HTTP status "+str(response.code)+" "+url)
        return response.headers,response.read(2_000_000)

def smoke():
    for path in ("/api/health","/api/v2/system/features","/api/v2/public/portal","/api/v2/public/bank","/api/v2/gallery"):
        h,b=read(API+path)
        assert json.loads(b).get("ok") is not False, "API response unsuccessful "+path
        assert h.get("Access-Control-Allow-Origin")==APEX, "CORS failed "+path
    for path in ("/api/v2/gallery/my-profile","/api/v2/gallery/tag-notifications"):
        read(API+path,401)
    for path in ("/","/index.html","/bank-sampah/"):
        h,_=read(API+path,301)
        assert h.get("Location")==APEX+("/" if path=="/index.html" else path)
    for path in ("/","/bank-sampah/","/dokumentasi/","/pembukuan/","/rapat/","/agenda/","/superadmin/","/portal-live/portal-runtime.js"):
        h,b=read(APEX+path)
        assert len(b)>500, "Empty main portal asset "+path
        if path=="/":
            assert b"Portal Warga" in b and b"Portal Informasi Warga Lorong" not in b
        if path.endswith(".js"):
            assert "javascript" in h.get_content_type() or h.get_content_type()=="text/plain"
    for path in ("/rapat/r-a05c7b86e6a0ccdb","/foto/vzud-FqI"):
        h,b=read(API+path)
        assert h.get("x-f4-share") in ("content","photo") and b'og:image' in b
        ih,image=read(API+path+"/image")
        assert ih.get_content_type().startswith("image/") and len(image)>32
    h,b=read(API+"/api/v2/gallery/public-video/1z_OvFon4dQ_CD8ucIvfR22ZZZp0rYYr9",206,extra={"Range":"bytes=0-4095"})
    assert h.get_content_type()=="video/mp4" and b[4:8]==b"ftyp"
    print("PORTAL_API_MEDIA_SHARE_PRIVACY_OK",flush=True)

def validate_bindings(old,new,additions=(),replacements=()):
    expected={k:v for k,v in old.items() if v.get("type")!="assets"}
    for binding in additions:
        assert binding["name"] not in expected, "Refuse replacement of existing binding"
        expected[binding["name"]]=binding
    for binding in replacements:
        assert binding["name"] in expected and binding["name"] in ("PERSONAL_FINANCE_ENABLED","PERSONAL_FINANCE_ALLOWED_OWNERS"), "Refuse unrelated replacement"
        assert expected[binding["name"]].get("type")==binding.get("type")=="plain_text", "Unexpected private binding type"
        expected[binding["name"]]=binding
    assert set(new)==set(expected), "Binding set differs, including unexpected ASSETS"
    for name,before in expected.items():
        after=new[name]
        assert after.get("type")==before.get("type"), "Binding type changed: "+name
        if before.get("type")=="d1":
            assert d1_id(before) and d1_id(after)==d1_id(before), "D1 binding changed: "+name
        for key in ("id","bucket_name","database_id","namespace_id","service","environment","class_name","queue_name","text","dataset"):
            if before.get("type")=="d1" and key in ("id","database_id"):continue
            if key in before and not (key=="text" and before.get("type")=="secret_text"):
                assert after.get(key)==before[key], "Binding configuration changed: "+name+" / "+key
    assert new["DB"]["type"]=="d1" and new["PHOTOS"]["type"]=="r2_bucket"
    assert not any(x.get("type")=="assets" for x in new.values())

def d1_id(binding):
    a,b=binding.get("id"),binding.get("database_id")
    assert not (a and b and a!=b), "Ambiguous D1 binding ID"
    return b or a

def private_additions(call,old):
    from f4_private_infra import prepare, PRIVATE_DB
    # Refuse any existing active/ambiguous setup; never overwrite old settings.
    for name,value in (("PERSONAL_FINANCE_ENABLED","false"),("PERSONAL_FINANCE_ALLOWED_OWNERS","")):
        if name in old:
            assert old[name].get("type")=="plain_text" and old[name].get("text")==value, "Private rollout not disabled"
    def query(path,payload=None):
        if payload is None:return call(path)
        return call(path,"POST",json.dumps(payload).encode(),"application/json")
    prepare(query,lambda status:print(status,flush=True),provision=False)
    matches=[d for d in call("/d1/database?per_page=100&page=1") if d.get("name")==PRIVATE_DB]
    assert len(matches)==1 and matches[0].get("uuid"), "Private database not ready"
    target=matches[0]["uuid"]
    assert target!=d1_id(old["DB"]), "Private DB must not be community DB"
    assert not any(d1_id(b)==target for k,b in old.items() if k!="PERSONAL_DB" and b.get("type")=="d1"), "Private DB already bound elsewhere"
    additions=[]
    if "PERSONAL_DB" in old:
        assert old["PERSONAL_DB"].get("type")=="d1" and d1_id(old["PERSONAL_DB"])==target, "Wrong existing private DB"
    else:
        additions.append({"name":"PERSONAL_DB","type":"d1","database_id":target})
    if "PERSONAL_FINANCE_ENABLED" not in old:
        additions.append({"name":"PERSONAL_FINANCE_ENABLED","type":"plain_text","text":"false"})
    # Missing allowlist is deliberately deny-all; leave absent rather than storing owner IDs.
    return additions

def verify_private_disabled(bindings):
    assert bindings.get("PERSONAL_DB",{}).get("type")=="d1", "Missing private D1 binding"
    assert d1_id(bindings["PERSONAL_DB"])!=d1_id(bindings["DB"]), "Private database shares community DB"
    assert bindings.get("PERSONAL_FINANCE_ENABLED",{}).get("text")=="false", "Private finance not disabled"
    assert not bindings.get("PERSONAL_FINANCE_ALLOWED_OWNERS",{}).get("text"), "Private allowlist not empty"
    for path in ("/api/v2/personal/vault","/api/v2/admin/infrastructure"):
        read(API+path,401)
    h,body=read(APEX+"/pribadi/")
    assert b"Keuangan Pribadi" in body and b"noindex" in body, "Private source missing"
    print("PRIVATE_BINDING_VERIFIED; FEATURE_DISABLED; UNAUTHENTICATED_ACCESS_DENIED",flush=True)

# First pilot: exact existing built-in account only, never infer from a display name.
PILOT_ACCOUNT_ID="account:superadmin"
PILOT_OWNER="account:"+PILOT_ACCOUNT_ID
def pilot_changes(call,old):
    assert old.get("CF_ANALYTICS_TOKEN",{}).get("type")=="secret_text", "Analytics secret missing"
    aid=old.get("CF_ANALYTICS_ACCOUNT_ID",{})
    assert aid.get("type")=="plain_text" and len(aid.get("text",""))==32 and all(c in "0123456789abcdefABCDEF" for c in aid["text"]), "Analytics account missing"
    assert old.get("PERSONAL_DB",{}).get("type")=="d1" and d1_id(old["PERSONAL_DB"]) and d1_id(old["PERSONAL_DB"])!=d1_id(old["DB"]), "Private D1 not isolated"
    # Only read account ID; do not print names, IDs, passwords or session data.
    result=call("/d1/database/"+d1_id(old["DB"])+"/query","POST",json.dumps({"sql":"SELECT id FROM accounts WHERE role='superadmin' AND status='aktif' LIMIT 2"}).encode(),"application/json")
    assert isinstance(result,list) and len(result)==1 and result[0].get("success") is True, "Cannot verify first pilot account"
    assert result[0].get("results")==[{"id":PILOT_ACCOUNT_ID}], "First pilot account ambiguous or not active"
    flag=old.get("PERSONAL_FINANCE_ENABLED",{})
    allowed=old.get("PERSONAL_FINANCE_ALLOWED_OWNERS",{})
    assert flag.get("type")=="plain_text", "Unknown private feature flag"
    if flag.get("text")=="true":
        assert allowed.get("type")=="plain_text" and allowed.get("text")==PILOT_OWNER, "Existing rollout differs; refuse changes"
        return [],[]
    assert flag.get("text")=="false" and (not allowed or (allowed.get("type")=="plain_text" and allowed.get("text")=="")), "Unexpected existing rollout"
    assert not private_additions(call,old), "Private binding/schema not prepared"
    # Read-only metadata: do not start with an already populated or foreign vault.
    result=call("/d1/database/"+d1_id(old["PERSONAL_DB"])+"/query","POST",json.dumps({"sql":"SELECT COUNT(*) AS n FROM private_vault_parts"}).encode(),"application/json")
    assert isinstance(result,list) and len(result)==1 and result[0].get("success") is True and result[0].get("results")==[{"n":0}], "Private vault not empty or unreadable"
    flag_new={"name":"PERSONAL_FINANCE_ENABLED","type":"plain_text","text":"true"}
    owner_new={"name":"PERSONAL_FINANCE_ALLOWED_OWNERS","type":"plain_text","text":PILOT_OWNER}
    return ([] if allowed else [owner_new]),([flag_new,owner_new] if allowed else [flag_new])

def verify_private_pilot(bindings):
    assert bindings.get("PERSONAL_DB",{}).get("type")=="d1" and d1_id(bindings["PERSONAL_DB"])!=d1_id(bindings["DB"]), "Private D1 is not isolated"
    assert bindings.get("PERSONAL_FINANCE_ENABLED",{}).get("text")=="true", "Pilot not enabled"
    assert bindings.get("PERSONAL_FINANCE_ALLOWED_OWNERS",{}).get("text")==PILOT_OWNER, "Unexpected pilot allowlist"
    for path in ("/api/v2/personal/vault","/api/v2/admin/infrastructure"):
        read(API+path,401)
    _,body=read(APEX+"/pribadi/")
    assert b"Keuangan Pribadi" in body and b"noindex" in body, "Private source missing"
    print("PRIVATE_SINGLE_ACCOUNT_PILOT_VERIFIED; ANONYMOUS_ACCESS_DENIED",flush=True)

def auto_access_changes(call,old):
    # Only transition the verified private rollout; no other binding may change.
    assert old.get("PERSONAL_FINANCE_ENABLED",{}).get("text")=="true", "Private feature must be enabled"
    assert old.get("PERSONAL_DB",{}).get("type")=="d1" and d1_id(old["PERSONAL_DB"])!=d1_id(old["DB"]), "Private D1 not isolated"
    assert old.get("CF_ANALYTICS_TOKEN",{}).get("type")=="secret_text", "Analytics secret missing"
    allowed=old.get("PERSONAL_FINANCE_ALLOWED_OWNERS",{})
    assert allowed.get("type")=="plain_text" and allowed.get("text") in (PILOT_OWNER,"@warga"), "Unexpected existing rollout"
    return [] if allowed["text"]=="@warga" else [{"name":"PERSONAL_FINANCE_ALLOWED_OWNERS","type":"plain_text","text":"@warga"}]

def verify_private_auto(bindings):
    assert bindings.get("PERSONAL_FINANCE_ENABLED",{}).get("text")=="true" and bindings.get("PERSONAL_FINANCE_ALLOWED_OWNERS",{}).get("text")=="@warga", "Automatic access not configured"
    assert bindings.get("PERSONAL_DB",{}).get("type")=="d1" and d1_id(bindings["PERSONAL_DB"])!=d1_id(bindings["DB"]), "Private D1 not isolated"
    for path in ("/api/v2/personal/vault","/api/v2/admin/infrastructure"):read(API+path,401)
    print("PRIVATE_AUTO_RESIDENT_ACCESS_VERIFIED; ANONYMOUS_ACCESS_DENIED",flush=True)

def private_shared_changes(call,old):
    # Resolve immutable IDs in the live directory; never print identity or financial data.
    assert old.get("PERSONAL_FINANCE_ENABLED",{}).get("text")=="true"
    assert old.get("PERSONAL_FINANCE_ALLOWED_OWNERS",{}).get("text")=="@warga"
    assert old.get("PERSONAL_KEY_MASTER",{}).get("type")=="secret_text"
    assert old.get("PERSONAL_DB",{}).get("type")=="d1" and d1_id(old["PERSONAL_DB"])!=d1_id(old["DB"])
    def rows(binding,sql,params=()):
        result=call("/d1/database/"+d1_id(old[binding])+"/query","POST",json.dumps({"sql":sql,"params":list(params)}).encode(),"application/json")
        assert isinstance(result,list) and len(result)==1 and result[0].get("success") is True,"Cannot verify account linkage"
        return result[0].get("results") or []
    assert rows("DB","SELECT id FROM accounts WHERE id=? AND role='superadmin' AND status='aktif'",(PILOT_ACCOUNT_ID,))==[{"id":PILOT_ACCOUNT_ID}],"Built-in manager account unavailable"
    # Hash of the authorized first name and alphanumeric house code; accepts slash/hyphen variants.
    selector="c02249290d23dd43f44a5f36fa79d45569c201119ea270c655a2b5fe8dd366bb"
    def matches(row):
        words=str(row.get("display_name") or "").strip().casefold().split()
        if words and words[0].rstrip(".") in ("pak","bapak","bu","ibu","mas","mbak"):words=words[1:]
        house="".join(c for c in str(row.get("house_code") or "").casefold() if c.isascii() and c.isalnum())
        return bool(words) and hashlib.sha256((words[0]+"|"+house).encode()).hexdigest()==selector
    candidates=rows("DB","SELECT a.id,a.member_id,m.display_name,h.house_code FROM accounts a JOIN members m ON m.id=a.member_id JOIN households h ON h.id=m.household_id WHERE a.status='aktif' AND m.status='aktif' AND a.role IN ('anggota','admin')")
    hits=[r for r in candidates if matches(r)]
    assert len(hits)==1 and hits[0].get("id") and hits[0].get("member_id"),"Resident account missing or ambiguous; no link activated"
    target=hits[0]
    owner="account:"+target["id"]
    assert owner!=PILOT_OWNER
    # The user selected the resident vault as the shared source. The prior manager vault
    # remains encrypted under its original owner, unchanged; never merge or delete it.
    previous=rows("PERSONAL_DB","SELECT COUNT(*) AS n FROM private_vault_parts WHERE owner=?",(PILOT_OWNER,))
    assert len(previous)==1 and isinstance(previous[0].get("n"),int),"Cannot verify prior manager vault"
    print("PRIOR_MANAGER_VAULT_PRESERVED" if previous[0]["n"] else "NO_PRIOR_MANAGER_VAULT",flush=True)
    assert rows("PERSONAL_DB","SELECT COUNT(*) AS n FROM private_vault_parts p JOIN private_vault_state s ON s.owner=p.owner JOIN private_vault_keys k ON k.owner=s.owner AND k.generation=s.generation WHERE p.owner=? AND p.part='wallets'",(owner,))==[{"n":1}],"Existing resident vault not verified; no link activated"
    value=json.dumps({"actor":PILOT_ACCOUNT_ID,"target":target["id"],"member":target["member_id"]},separators=(",",":"))
    existing=old.get("PERSONAL_FINANCE_SHARED_OWNER")
    if existing:
        assert existing.get("type")=="plain_text" and existing.get("text")==value,"Existing household link differs"
        return []
    return [{"name":"PERSONAL_FINANCE_SHARED_OWNER","type":"plain_text","text":value}]

def deploy_asset_free(call,worker,script,private_setup=False,private_update=False,private_pilot=False,private_auto=False,private_managed=False,private_shared=False):
    path="/workers/scripts/"+worker
    domains=call("/workers/domains?hostname=api.flamboyan4.web.id")
    live=[x for x in domains if x.get("hostname")=="api.flamboyan4.web.id" and x.get("enabled") is True]
    assert len(live)==1 and live[0].get("service")==worker and live[0].get("environment") in (None,"","production"), "Wrong live Worker"
    settings=call(path+"/settings")
    old={b["name"]:b for b in settings.get("bindings",[])}
    assert old.get("DB",{}).get("type")=="d1" and old.get("PHOTOS",{}).get("type")=="r2_bucket"
    assert all(k=="ASSETS" for k,v in old.items() if v.get("type")=="assets"), "Unexpected static binding"
    flags={k:v.get("text") for k,v in old.items() if k.endswith("_WRITE_ENABLED")}
    assert flags and all(v in ("true","false") for v in flags.values()), "Write flags not recognized"
    assert b"env.ASSETS" not in script and len(script)>200000, "Worker still depends on static assets"
    deployments=call(path+"/deployments").get("deployments",[])
    assert deployments, "No previous deployment available for rollback"
    previous=max(deployments,key=lambda x:x.get("created_on",""))
    versions=previous.get("versions",[])
    assert len(versions)==1 and versions[0].get("percentage")==100 and versions[0].get("version_id"), "Unexpected gradual deployment; no publish"
    old_version=versions[0]["version_id"]
    # Confirm rollback version exists before changing production.
    assert call(path+"/versions/"+old_version).get("id")==old_version
    smoke()
    assert sum((bool(private_pilot),bool(private_setup),bool(private_auto),bool(private_managed),bool(private_shared)))<=1, "Conflicting release modes"
    replacements=[]
    if private_managed:
        assert old.get("PERSONAL_FINANCE_ENABLED",{}).get("text")=="true", "Private finance not active"
        assert old.get("PERSONAL_DB",{}).get("type")=="d1" and d1_id(old["PERSONAL_DB"])!=d1_id(old["DB"]), "Private D1 not isolated"
        from pathlib import Path
        schema=Path("cloudflare/personal-finance/managed-keys.sql").read_text()
        assert schema.upper().count("CREATE TABLE IF NOT EXISTS PRIVATE_VAULT_KEYS")==1 and not any(x in schema.upper() for x in ("DROP TABLE","ALTER TABLE","DELETE FROM","UPDATE ")), "Unexpected managed key schema"
        result=call("/d1/database/"+d1_id(old["PERSONAL_DB"])+"/query","POST",json.dumps({"sql":schema}).encode(),"application/json")
        assert isinstance(result,list) and len(result)==1 and result[0].get("success") is True, "Managed key schema not ready"
        master=old.get("PERSONAL_KEY_MASTER")
        assert not master or master.get("type")=="secret_text", "Invalid key binding"
        additions=[] if master else [{"name":"PERSONAL_KEY_MASTER","type":"secret_text","text":secrets.token_urlsafe(48)}]
    elif private_shared:
        additions=private_shared_changes(call,old)
    elif private_auto:
        additions=[];replacements=auto_access_changes(call,old)
    elif private_pilot:
        additions,replacements=pilot_changes(call,old)
        if not additions and not replacements:
            verify_private_pilot(old)
            print("PRIVATE_PILOT_ALREADY_READY; NO_DEPLOYMENT",flush=True)
            return
    else:
        additions=private_additions(call,old) if private_setup else []
    if private_update:assert private_setup and not additions, "Private binding must already be prepared"
    if private_setup and not additions and not private_update:
        verify_private_disabled(old)
        print("PRIVATE_BINDING_ALREADY_READY; NO_DEPLOYMENT",flush=True)
        return
    # Keep all non-static bindings, including secrets, D1, R2 and write flags.
    metadata={"main_module":"main.js","keep_assets":False,
              "compatibility_date":settings.get("compatibility_date") or "2026-10-21",
              "bindings":[{"name":k,"type":"inherit"} for k,v in old.items() if v.get("type")!="assets" and k not in {b["name"] for b in replacements}]+additions+replacements,
              "annotations":{"workers/message":"F4 API-only deployment; remove old static asset manifest"}}
    for key in ("compatibility_flags","limits","placement","usage_model","logpush","observability","tail_consumers"):
        if settings.get(key) is not None:metadata[key]=settings[key]
    boundary="----F4AssetFreeDeployment"
    def part(name,data,mime):
        return ("--"+boundary+"\r\nContent-Disposition: form-data; name=\""+name+"\"; filename=\""+name+"\"\r\nContent-Type: "+mime+"\r\n\r\n").encode()+data+b"\r\n"
    body=part("metadata",json.dumps(metadata).encode(),"application/json")+part("main.js",script,"application/javascript+module")+("--"+boundary+"--\r\n").encode()
    # Preserve the prior deployed version as a rollback target, not a separate live website.
    print("BASELINE_OK rollback_version="+old_version,flush=True)
    try:
        call(path+"?bindings_inherit=strict","PUT",body,"multipart/form-data; boundary="+boundary)
        after=call(path+"/settings")
        new={b["name"]:b for b in after.get("bindings",[])}
        validate_bindings(old,new,additions,replacements)
        # Retry only read-only health probes for propagation; never retry an ambiguous upload.
        for attempt in range(3):
            try:
                smoke()
                if private_setup:verify_private_disabled(new)
                if private_pilot:verify_private_pilot(new)
                if private_auto:verify_private_auto(new)
                if private_shared:
                    assert new.get("PERSONAL_FINANCE_SHARED_OWNER",{}).get("type")=="plain_text","Shared access binding missing"
                    read(API+"/api/v2/personal/vault",401)
                    print("PRIVATE_HOUSEHOLD_LINK_VERIFIED; ANONYMOUS_ACCESS_DENIED",flush=True)
                if private_managed:
                    assert new.get("PERSONAL_KEY_MASTER",{}).get("type")=="secret_text", "Managed key binding missing"
                    read(API+"/api/v2/personal/vault",401)
                    print("PRIVATE_MANAGED_KEY_READY; ANONYMOUS_ACCESS_DENIED",flush=True)
                break
            except Exception:
                if attempt==2:raise
                time.sleep(5)
        print("ASSET_FREE_DEPLOY_OK; ASSETS_BINDING_ABSENT; ALL_OPERATIONAL_BINDINGS_PRESERVED",flush=True)
        print("SOURCE_SHA256="+hashlib.sha256(script).hexdigest(),flush=True)
    except BaseException:
        current=max(call(path+"/deployments")["deployments"],key=lambda x:x.get("created_on",""))
        current_versions=current.get("versions",[])
        if current_versions!=versions:
            payload={"strategy":"percentage","versions":[{"version_id":old_version,"percentage":100}],"annotations":{"workers/message":"F4 automatic rollback: asset-free verification failed"}}
            call(path+"/deployments","POST",json.dumps(payload).encode(),"application/json")
            for attempt in range(3):
                try:
                    smoke()
                    break
                except Exception:
                    if attempt==2:raise
                    time.sleep(5)
            print("ROLLBACK_OK",flush=True)
        else:
            print("PRODUCTION_VERSION_UNCHANGED",flush=True)
        raise

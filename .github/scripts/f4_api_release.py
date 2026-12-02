"""Publish the live F4 API without retired static assets; preserve operational bindings.
No database writes, DNS edits, or media deletes. Roll back the active version on failed health checks.
"""
import hashlib
import json
import time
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

def validate_bindings(old,new):
    expected={k:v for k,v in old.items() if v.get("type")!="assets"}
    assert set(new)==set(expected), "Binding set differs, including unexpected ASSETS"
    for name,before in expected.items():
        after=new[name]
        assert after.get("type")==before.get("type"), "Binding type changed: "+name
        for key in ("id","bucket_name","database_id","namespace_id","service","environment","class_name","queue_name","text","dataset"):
            if key in before:
                assert after.get(key)==before[key], "Binding configuration changed: "+name+" / "+key
    assert new["DB"]["type"]=="d1" and new["PHOTOS"]["type"]=="r2_bucket"
    assert not any(x.get("type")=="assets" for x in new.values())

def deploy_asset_free(call,worker,script):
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
    # Keep all non-static bindings, including secrets, D1, R2 and write flags.
    metadata={"main_module":"main.js","keep_assets":False,
              "compatibility_date":settings.get("compatibility_date") or "2026-10-21",
              "bindings":[{"name":k,"type":"inherit"} for k,v in old.items() if v.get("type")!="assets"],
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
        validate_bindings(old,new)
        # Retry only read-only health probes for propagation; never retry an ambiguous upload.
        for attempt in range(3):
            try:
                smoke()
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

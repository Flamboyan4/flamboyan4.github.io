import argparse, json, os, re, signal, socket, time, urllib.request, urllib.error
from html import unescape
from pathlib import Path

HOST="flamboyan4.web.id"
BASE="https://"+HOST
API="https://api."+HOST
PATTERNS=["/foto/*","/rapat/r-*","/agenda/a-*","/projek/p-*","/keuangan/ringkasan*","/bank-sampah/setoran*","/bank-sampah/progres*","/inventaris/ringkasan*"]
GITHUB_IPV4={"185.199."+str(n)+".153" for n in range(108,112)}
GITHUB_IPV6={"2606:50c0:800"+str(n)+"::153" for n in range(4)}
TOKEN=os.environ["CF_TOKEN"]; ACCOUNT=os.environ["CF_ACCOUNT"]

def cf(path,method="GET",data=None,missing=False):
    req=urllib.request.Request("https://api.cloudflare.com/client/v4"+path,method=method,headers={"Authorization":"Bearer "+TOKEN,"Content-Type":"application/json","Accept":"application/json"},data=json.dumps(data).encode() if data is not None else None)
    try:
        with urllib.request.urlopen(req,timeout=20) as r: out=json.load(r)
    except urllib.error.HTTPError as e:
        if missing and e.code==404: return None
        raise RuntimeError("Cloudflare "+method+" failed (HTTP "+str(e.code)+")") from None
    if not out.get("success"): raise RuntimeError("Cloudflare refused "+method)
    return out["result"]

def read(url,origin=None,method="GET",timeout=15):
    headers={"User-Agent":"Mozilla/5.0 F4-Apex-Share-Check/1.0","Cache-Control":"no-cache","Accept":"*/*"}
    if origin: headers["Origin"]=origin
    with urllib.request.urlopen(urllib.request.Request(url,headers=headers,method=method),timeout=timeout) as r:
        return r.geturl(),r.headers,r.read(2_000_000)

def inspect():
    zones=cf("/zones?name="+HOST+"&status=active")
    zones=[z for z in zones if z.get("name")==HOST and z.get("account",{}).get("id")==ACCOUNT]
    assert len(zones)==1,"Zone not uniquely identified"
    z="/zones/"+zones[0]["id"]
    domains=cf("/accounts/"+ACCOUNT+"/workers/domains?hostname=api."+HOST)
    services=[d for d in domains if d.get("hostname")=="api."+HOST and d.get("enabled")]
    assert len(services)==1 and services[0].get("environment") in (None,"","production"),"Worker binding not uniquely identified"
    worker=services[0]["service"]
    records=cf(z+"/dns_records?name="+HOST+"&per_page=100")
    address=[r for r in records if r.get("type") in ("A","AAAA","CNAME") and r.get("name")==HOST]
    assert {r["content"] for r in address if r["type"]=="A"}==GITHUB_IPV4,"Unexpected GitHub Pages origin A records; abort"
    assert all((r["type"]=="A" and r["content"] in GITHUB_IPV4) or (r["type"]=="AAAA" and r["content"] in GITHUB_IPV6) for r in address),"Unexpected apex records; abort"
    routes=cf(z+"/workers/routes")
    patterns={HOST+p for p in PATTERNS}
    assert not any(r.get("pattern","").removeprefix("https://").removeprefix("http://") in (HOST+"/*","*."+HOST+"/*","*"+HOST+"/*") for r in routes),"Broad existing Worker route; abort"
    assert all(r.get("script")==worker for r in routes if r.get("pattern","").removeprefix("https://") in patterns),"Existing route conflict; abort"
    ssl=cf(z+"/settings/ssl")["value"]
    rocket=cf(z+"/settings/rocket_loader")["value"]
    assert ssl in ("full","strict"),"Unsafe SSL mode; abort"
    print("APEX_GITHUB_ORIGIN_VERIFIED",len(address),"proxied",sum(bool(r.get("proxied")) for r in address),"ssl",ssl,"rocket_loader",rocket,flush=True)
    return z,worker,address,routes

def browser_check(label):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--no-sandbox"])
        for path,selector in [("/","#f4-portal-home-main"),("/rapat/","body"),("/bank-sampah/","body"),("/dokumentasi/","body")]:
            page=browser.new_page(viewport={"width":390,"height":844})
            bad=[]
            page.on("response",lambda r: bad.append(r.status) if r.url.startswith(BASE+"/portal-live/") and r.status>=400 else None)
            result=page.goto(BASE+path,wait_until="domcontentloaded",timeout=30000)
            assert result and result.ok, "Browser navigation failed "+path
            page.wait_for_selector(selector,state="visible",timeout=20000)
            page.wait_for_function("""() => { const el=document.getElementById('f4-startup-screen');return !el || el.hidden || getComputedStyle(el).display==='none' }""",timeout=35000)
            assert not bad,"Static frontend request failed "+path
            if path=="/":
                page.wait_for_function("""() => document.querySelector('#calendar-days-grid')?.children.length > 0""",timeout=20000)
            page.close()
            print(label,"BROWSER_OK",path,flush=True)
        browser.close()

def check_share(base,path,kind):
    url=base+path
    final,h,raw=read(url)
    html=unescape(raw.decode())
    assert final==url and h.get("x-f4-share")==kind,"Share response missing "+path
    assert 'property="og:title"' in html and 'property="og:image"' in html,"Missing OG metadata"
    assert ('content="'+url+'"') in html and ('content="'+url+'/image"') in html,"Noncanonical share metadata"
    _,image,blob=read(url+"/image")
    assert image.get_content_type().startswith("image/") and 32<len(blob)<2_000_000,"Invalid OG image"
    print("SHARE_OK",base,path,image.get_content_type(),len(blob),flush=True)

def portal_http(label,edge=False):
    for path in ["/","/rapat/","/bank-sampah/","/dokumentasi/","/portal-live/portal-runtime.js"]:
        _,h,raw=read(BASE+path)
        assert len(raw)>500,"Empty portal asset "+path
        if edge: assert h.get("cf-ray"),"Apex not yet served by Cloudflare"
        if path.endswith(".js"): assert "javascript" in h.get_content_type() or "text/plain"==h.get_content_type()
    _,h,raw=read(API+"/api/v2/public/portal",origin=BASE)
    assert h.get("Access-Control-Allow-Origin")==BASE,"Public API CORS failed"
    assert json.loads(raw).get("ok") is not False,"Public API failed"
    print(label,"PORTAL_HTTP_OK",flush=True)

def ensure_rule(z,phase,action,params,ref,undo):
    endpoint=z+"/rulesets/phases/"+phase+"/entrypoint"
    current=cf(endpoint,missing=True)
    rule={"ref":ref,"description":ref,"expression":'(http.host eq "'+HOST+'")',"action":action,"action_parameters":params,"enabled":True}
    if current:
        existing=[r for r in current.get("rules",[]) if r.get("ref")==ref]
        if existing:
            assert len(existing)==1 and existing[0].get("enabled") and existing[0].get("expression")==rule["expression"] and existing[0].get("action_parameters")==params,"Existing guard rule conflicts"
            return
        rsid=current["id"]
        out=cf(z+"/rulesets/"+rsid+"/rules","POST",rule)
        found=[r for r in out.get("rules",[]) if r.get("ref")==ref]
        assert len(found)==1,"Cannot locate newly created guard rule"
        undo.append((z+"/rulesets/"+rsid+"/rules/"+found[0]["id"],"DELETE",None))
    else:
        out=cf(z+"/rulesets","POST",{"name":"F4 apex share safeguard "+phase,"kind":"zone","phase":phase,"rules":[rule]})
        undo.append((z+"/rulesets/"+out["id"],"DELETE",None))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--apply",action="store_true")
    args=ap.parse_args()
    z,worker,records,routes=inspect()
    portal_http("BASELINE")
    if not args.apply:
        print("READ_ONLY_PREFLIGHT_OK")
        return
    # Verify new Worker handlers are already live before any DNS mutation.
    check_share(API,"/rapat/r-a05c7b86e6a0ccdb","content")
    check_share(API,"/foto/vzud-FqI","photo")
    browser_check("BASELINE")
    undo=[]
    def interrupt(signum,frame):
        raise RuntimeError("Interrupted: restore changed configuration")
    signal.signal(signal.SIGTERM,interrupt)
    signal.signal(signal.SIGINT,interrupt)
    try:
        # Prevent cached or rewritten GitHub Pages scripts. Never change other hostnames.
        # Rocket Loader already off; the API token cannot access Rulesets.
        # Do not modify Rulesets. Verify static assets and browser behavior after proxying.
        assert cf(z+"/settings/rocket_loader")["value"]=="off","Rocket Loader must be off"
        existing={r.get("pattern","").removeprefix("https://") for r in routes if r.get("script")==worker}
        for path in PATTERNS:
            pattern=HOST+path
            if pattern in existing: continue
            route=cf(z+"/workers/routes","POST",{"pattern":pattern,"script":worker})
            undo.append((z+"/workers/routes/"+route["id"],"DELETE",None))
        # Preserve IPs, names, all other DNS, and existing legacy share domains.
        for record in records:
            if record.get("proxied"): continue
            endpoint=z+"/dns_records/"+record["id"]
            undo.append((endpoint,"PATCH",{"proxied":False,"ttl":record["ttl"]}))
            cf(endpoint,"PATCH",{"proxied":True,"ttl":1})
        for attempt in range(10):
            try:
                portal_http("PROXIED",edge=True)
                check_share(BASE,"/rapat/r-a05c7b86e6a0ccdb","content")
                check_share(BASE,"/foto/vzud-FqI","photo")
                break
            except Exception as e:
                if attempt==9: raise
                print("Awaiting edge readiness",attempt+1,type(e).__name__,flush=True)
                time.sleep(10)
        browser_check("PROXIED")
        # Recheck old URL and main API. Keep them as compatibility paths only.
        _,_,legacy=read("https://foto."+HOST+"/s/vzud-FqI")
        assert b'property="og:image"' in legacy
        print("APEX_SHARE_PRODUCTION_VERIFIED",flush=True)
    except BaseException:
        # Restore DNS first, then remove only objects this run created.
        errors=[]
        for path,method,data in reversed(undo):
            try: cf(path,method,data)
            except Exception as e: errors.append(str(e))
        print("ROLLBACK_"+("FAILED "+str(errors) if errors else "COMPLETE"),flush=True)
        raise

if __name__=="__main__":main()

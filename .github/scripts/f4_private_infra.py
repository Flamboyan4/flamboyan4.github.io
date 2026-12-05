"""Private D1 preflight and additive preparation only. Never deploy or activate.
Public repo: emit fixed status codes only, no credentials, IDs, usage or response bodies.
"""
import datetime as dt
import json
import os
import pathlib
import sqlite3
import sys
import urllib.request
import urllib.error

WORKER = "flamboyan4-terpadu-staging"
MAIN_DB = "flamboyan4-staging"
PRIVATE_DB = "flamboyan4-personal"
REQUIRED = {
    "private_vault_parts": {"owner", "part", "revision", "iv", "ciphertext", "updated_at"},
    "private_vault_state": {"owner", "generation", "version", "operation", "reauth_after"},
}

class Blocked(Exception):
    pass

def require(value, reason):
    if not value:
        raise Blocked(reason)

def schema_commands():
    sql = pathlib.Path("cloudflare/personal-finance/schema.sql").read_text()
    commands = []
    buffer = ""
    for line in sql.splitlines(keepends=True):
        if line.lstrip().startswith("--"):
            continue
        buffer += line
        if sqlite3.complete_statement(buffer):
            if buffer.strip():
                commands.append(buffer.strip())
            buffer = ""
    require(not buffer.strip() and len(commands) == 2, "UNEXPECTED_SCHEMA")
    require(all(q.startswith("CREATE TABLE IF NOT EXISTS "+name+" (")
                for q, name in zip(commands, REQUIRED)), "UNEXPECTED_SCHEMA")
    with sqlite3.connect(":memory:") as db:
        for q in commands:
            db.execute(q)
        for name, cols in REQUIRED.items():
            require({r[1] for r in db.execute("PRAGMA table_info("+name+")")} == cols, "UNEXPECTED_SCHEMA")
    return commands

def prepare(call, emit, provision=True):
    # Verify the exact existing live service, main DB binding, and disabled personal feature.
    domains = call("/workers/domains?hostname=api.flamboyan4.web.id")
    live = [x for x in domains if x.get("hostname") == "api.flamboyan4.web.id" and x.get("enabled") is True]
    require(len(live) == 1 and live[0].get("service") == WORKER and live[0].get("environment") in (None, "", "production"), "LIVE_WORKER_MISMATCH")
    settings = call("/workers/scripts/"+WORKER+"/settings")
    bindings = {b["name"]: b for b in settings.get("bindings", [])}
    main = bindings.get("DB", {})
    require(main.get("type") == "d1" and main.get("id") and bindings.get("PHOTOS", {}).get("type") == "r2_bucket", "MAIN_BINDINGS_UNRECOGNIZED")
    require(bindings.get("PERSONAL_FINANCE_ENABLED", {}).get("text", "false") == "false", "FEATURE_NOT_CONFIRMED_DISABLED")
    require(not bindings.get("PERSONAL_FINANCE_ALLOWED_OWNERS", {}).get("text", "").strip(), "ALLOWLIST_NOT_EMPTY")
    main_id = main["id"]
    databases = call("/d1/database?per_page=100&page=1")
    require(isinstance(databases, list) and len(databases) < 100, "DATABASE_LIST_INCOMPLETE")
    require(sum(d.get("name") == MAIN_DB and d.get("uuid") == main_id for d in databases) == 1, "MAIN_DATABASE_MISMATCH")
    emit("MAIN_BINDINGS_VERIFIED")
    matches = [d for d in databases if d.get("name") == PRIVATE_DB]
    require(len(matches) <= 1, "PRIVATE_DATABASE_AMBIGUOUS")
    bound = bindings.get("PERSONAL_DB")
    if bound:
        require(bound.get("type") == "d1" and bound.get("id") != main_id and len(matches) == 1 and bound.get("id") == matches[0].get("uuid"), "PRIVATE_BINDING_MISMATCH")
    if not matches:
        if not provision:
            emit("PRIVATE_DATABASE_NOT_CREATED")
            return
        # Conservative free-tier headroom; no plan change, no subscription, no repeat creation.
        require(len(databases) < 10, "FREE_DATABASE_COUNT_HEADROOM_REQUIRED")
        sizes = []
        for database in databases:
            uid = database.get("uuid")
            require(bool(uid), "DATABASE_METADATA_INCOMPLETE")
            detail = call("/d1/database/"+uid)
            size = detail.get("file_size")
            require(isinstance(size, (int,float)) and not isinstance(size,bool) and size >= 0, "STORAGE_HEADROOM_UNKNOWN")
            sizes.append(size)
        require(sum(sizes) < 4_000_000_000, "STORAGE_HEADROOM_REQUIRED")
        created = call("/d1/database", {"name": PRIVATE_DB})
        require(created.get("name") == PRIVATE_DB and created.get("uuid") and created["uuid"] != main_id, "PRIVATE_CREATION_NOT_CONFIRMED")
        matches = [created]
        emit("PRIVATE_DATABASE_CREATED")
    else:
        emit("PRIVATE_DATABASE_EXISTS")
    target = matches[0]["uuid"]
    require(target != main_id and not any(b.get("type") == "d1" and b.get("id") == target and n != "PERSONAL_DB" for n,b in bindings.items()), "PRIVATE_DATABASE_NOT_ISOLATED")
    def query(sql):
        # Only metadata reads and exactly two locally validated additive CREATE statements.
        result = call("/d1/database/"+target+"/query", {"sql": sql})
        require(isinstance(result,list) and len(result)==1 and result[0].get("success") is True, "PRIVATE_SCHEMA_QUERY_FAILED")
        return result[0].get("results") or []
    tables = {r["name"] for r in query("SELECT name FROM sqlite_master WHERE type='table'")
              if not r["name"].startswith("sqlite_") and r["name"] != "_cf_KV"}
    require(tables <= set(REQUIRED), "UNEXPECTED_PRIVATE_TABLES")
    for name in tables:
        require({r["name"] for r in query("PRAGMA table_info("+name+")")} == REQUIRED[name], "PRIVATE_SCHEMA_MISMATCH")
    if provision:
        for q in schema_commands():
            name = q.split()[5]
            if name not in tables:
                query(q)
    for name, cols in REQUIRED.items():
        require({r["name"] for r in query("PRAGMA table_info("+name+")")} == cols, "PRIVATE_SCHEMA_NOT_READY")
    emit("PRIVATE_SCHEMA_READY")
    emit("PRIVATE_BINDING_PRESENT" if bound else "PRIVATE_BINDING_REQUIRED")
    emit("ACTIVATION_REMAINS_DISABLED")

def inspect_runtime(call, account, emit):
    """Read-only inspection of settings; never return or retrieve secret contents."""
    settings = call("/workers/scripts/"+WORKER+"/settings")
    bindings = {b["name"]: b for b in settings.get("bindings", [])}
    token = bindings.get("CF_ANALYTICS_TOKEN", {})
    ident = bindings.get("CF_ANALYTICS_ACCOUNT_ID", {})
    if token.get("type") != "secret_text":
        emit("RUNTIME_ANALYTICS_SECRET_MISSING_OR_WRONG_TYPE")
    else:
        emit("RUNTIME_ANALYTICS_SECRET_PRESENT")
    # Account ID is non-secret in configuration, but must never be printed.
    if ident.get("type") == "plain_text" and ident.get("text") == account:
        emit("RUNTIME_ANALYTICS_ACCOUNT_MATCH")
    elif ident.get("type") == "secret_text":
        emit("RUNTIME_ANALYTICS_ACCOUNT_SECRET_UNVERIFIABLE")
    else:
        emit("RUNTIME_ANALYTICS_ACCOUNT_MISSING_OR_MISMATCH")
    ready = (token.get("type") == "secret_text" and
             ident.get("type") == "plain_text" and ident.get("text") == account)
    emit("RUNTIME_ANALYTICS_BINDINGS_READY" if ready else "RUNTIME_ANALYTICS_SETUP_REQUIRED")
    if ready:
        emit("RUNTIME_ANALYTICS_PERMISSIONS_NOT_VERIFIED")
    # Compare actual storage against the conservative preparation thresholds, not billing plan.
    databases = call("/d1/database?per_page=100&page=1")
    if not isinstance(databases, list) or len(databases) >= 100:
        emit("STORAGE_HEADROOM_UNVERIFIED")
        return
    sizes = []
    try:
        for entry in databases:
            size = call("/d1/database/"+entry["uuid"]).get("file_size")
            if not isinstance(size,(int,float)) or isinstance(size,bool) or size<0:
                raise ValueError()
            sizes.append((entry.get("name"),size))
        personal = [size for name,size in sizes if name==PRIVATE_DB]
        if len(personal)!=1:
            emit("STORAGE_HEADROOM_UNVERIFIED")
        elif len(databases)<=10 and sum(size for _,size in sizes)<4_000_000_000 and personal[0]<400_000_000:
            emit("CONSERVATIVE_STORAGE_HEADROOM_OK")
        else:
            emit("CONSERVATIVE_STORAGE_HEADROOM_REVIEW")
    except Exception:
        emit("STORAGE_HEADROOM_UNVERIFIED")
    emit("DAILY_ACCOUNT_USAGE_REQUIRES_ANALYTICS")
    emit("NO_ACTIVATION_OR_DEPLOYMENT_PERFORMED")

def inspect_token_permissions(call, account, emit):
    """Discover token creation permissions without exposing policy, token IDs or names."""
    for scope, base in (("ACCOUNT","/accounts/"+account+"/tokens"),("USER","/user/tokens")):
        try:
            groups = call(base+"/permission_groups")
            if not isinstance(groups,list):
                emit(scope+"_TOKEN_PERMISSION_GROUPS_UNVERIFIED")
                continue
            emit(scope+"_TOKEN_PERMISSION_GROUPS_READABLE")
            analytics = [g for g in groups if g.get("name") in ("Account Analytics Read","Account Analytics") and "com.cloudflare.api.account" in g.get("scopes",[])]
            emit(scope+"_ANALYTICS_GROUP_SELECTABLE" if any(g.get("is_selectable") is not False for g in analytics) else scope+"_ANALYTICS_GROUP_UNAVAILABLE")
        except Blocked:
            emit(scope+"_TOKEN_PERMISSION_GROUPS_DENIED")
            continue
        except Exception:
            emit(scope+"_TOKEN_PERMISSION_GROUPS_UNVERIFIED")
            continue
        try:
            own=call(base+"/verify")
            token_id=own.get("id") if isinstance(own,dict) else None
            if not token_id:
                emit(scope+"_TOKEN_POLICY_UNVERIFIED")
                continue
            detail=call(base+"/"+token_id)
            expected="Account API Tokens Write" if scope=="ACCOUNT" else "API Tokens Write"
            write=any(p.get("effect")=="allow" and any(g.get("name")==expected for g in p.get("permission_groups",[])) for p in detail.get("policies",[]))
            emit(scope+"_TOKEN_WRITE_POLICY_PRESENT" if write else scope+"_TOKEN_WRITE_POLICY_NOT_FOUND")
        except Exception:
            emit(scope+"_TOKEN_POLICY_UNVERIFIED")

def inspect_public_admin_asset(emit):
    """Check actual public HTML and asset without auth or database writes."""
    import re
    from urllib.parse import urljoin
    apex="https://flamboyan4.web.id"
    def read_public(path):
        url=urljoin(apex,path)
        require(url.startswith(apex+"/"), "PUBLIC_ASSET_WRONG_ORIGIN")
        req=urllib.request.Request(url,headers={"Cache-Control":"no-cache","User-Agent":"F4-Public-Asset-Check/1.0"})
        with urllib.request.urlopen(req,timeout=20) as res:
            require(res.geturl().startswith(apex+"/"), "PUBLIC_ASSET_WRONG_ORIGIN")
            return res.read(4_000_000).decode("utf-8")
    try:
        html=read_public("/superadmin/")
        match=re.search(r'data-f4-src="(/portal-live/superadmin-content\\.js\\?v=[^"]+)"',html)
        if not match:
            emit("PUBLIC_ADMIN_ASSET_REFERENCE_UNVERIFIED")
            return
        src=match.group(1)
        expected="/portal-live/superadmin-content.js?v=20261206-analytics-diagnostic-v1"
        emit("PUBLIC_ADMIN_ASSET_VERSION_CURRENT" if src==expected else "PUBLIC_ADMIN_ASSET_VERSION_OLD")
        js=read_public(src)
        emit("PUBLIC_ADMIN_ANALYTICS_DIAGNOSTIC_PRESENT" if "Token ditolak saat verifikasi" in js and "Query GraphQL tidak diterima" in js else "PUBLIC_ADMIN_ANALYTICS_DIAGNOSTIC_MISSING")
    except Exception:
        emit("PUBLIC_ADMIN_ASSET_CHECK_UNAVAILABLE")

def main():
    token = os.environ.get("CF_TOKEN", "")
    account = os.environ.get("CF_ACCOUNT", "")
    require(bool(token and account), "CLOUDFLARE_CREDENTIALS_UNAVAILABLE")
    root = "https://api.cloudflare.com/client/v4"
    base = root+"/accounts/"+account
    def call(path, payload=None):
        headers = {"Authorization":"Bearer "+token, "Accept":"application/json"}
        body = None
        if payload is not None:
            body = json.dumps(payload).encode()
            headers["Content-Type"] = "application/json"
        url = root+path if path.startswith(("/user/tokens","/accounts/"+account+"/tokens")) else base+path
        req = urllib.request.Request(url, data=body, headers=headers, method="POST" if body else "GET")
        try:
            with urllib.request.urlopen(req, timeout=60) as response:
                result = json.load(response)
        except urllib.error.HTTPError as e:
            raise Blocked("CLOUDFLARE_HTTP_"+str(e.code)) from None
        except Exception:
            raise Blocked("CLOUDFLARE_CONNECTION_FAILED") from None
        require(result.get("success") is True, "CLOUDFLARE_REQUEST_REJECTED")
        return result.get("result")
    prepare(call, lambda s: print(s,flush=True), provision=os.environ.get("PREPARE_PRIVATE_D1")=="true")
    inspect_runtime(call, account, lambda s: print(s,flush=True))
    inspect_public_admin_asset(lambda s: print(s,flush=True))
    inspect_token_permissions(call, account, lambda s: print(s,flush=True))
    # Analytics access check, read-only, only dedicated token; never publish account figures.
    analytics = os.environ.get("CF_ANALYTICS_TOKEN","")
    if not analytics:
        print("ANALYTICS_READ_TOKEN_NOT_CONFIGURED",flush=True)
        return
    now = dt.datetime.now(dt.timezone.utc)
    start = now.replace(hour=0,minute=0,second=0,microsecond=0)
    query = """query F4Metrics($accountTag: string!, $start: Date, $end: Date) {
      viewer { accounts(filter:{accountTag:$accountTag}) {
        d1AnalyticsAdaptiveGroups(limit:1, filter:{date_geq:$start,date_leq:$end}) {
          sum { rowsRead rowsWritten }
        }
      } }
    }"""
    body = json.dumps({"query":query,"variables":{"accountTag":account,"start":start.date().isoformat(),"end":now.date().isoformat()}}).encode()
    try:
        req=urllib.request.Request("https://api.cloudflare.com/client/v4/graphql",data=body,headers={"Authorization":"Bearer "+analytics,"Content-Type":"application/json","Accept":"application/json"},method="POST")
        with urllib.request.urlopen(req,timeout=30) as response:
            data=json.load(response)
        available=not data.get("errors") and bool(data.get("data",{}).get("viewer",{}).get("accounts"))
        print("ANALYTICS_READ_ACCESS_VERIFIED" if available else "ANALYTICS_ACCESS_UNAVAILABLE",flush=True)
    except Exception:
        print("ANALYTICS_ACCESS_UNAVAILABLE",flush=True)

if __name__ == "__main__":
    try:
        main()
    except Blocked as e:
        # Only fixed internal codes or numeric HTTP statuses.
        print("PREFLIGHT_BLOCKED: "+str(e),flush=True)
        sys.exit(1)
    except Exception:
        print("PREFLIGHT_BLOCKED: UNEXPECTED_ERROR",flush=True)
        sys.exit(1)

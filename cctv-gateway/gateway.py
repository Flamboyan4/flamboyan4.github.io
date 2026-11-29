"""Private on-demand DVR gateway; no recording archive, no public video endpoints."""
import datetime as dt
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import urlparse

import requests
from flask import Flask, abort, jsonify, request, send_file
from waitress import serve

BASE=Path(__file__).resolve().parent
ORIGIN=os.environ.get('F4_WEB_ORIGIN','https://api.flamboyan4.web.id').rstrip('/')
SESSION='https://api.flamboyan4.web.id/api/v2/auth/session'
SECRET=os.environ['F4_PROXY_SECRET']
if len(SECRET)<32: raise RuntimeError('F4_PROXY_SECRET must be at least 32 characters')
for key in ('F4_DVR_ID','F4_DVR_USER','F4_DVR_PASSWORD','F4_SDK_DIR','F4_FFMPEG'):
    if key not in os.environ: raise RuntimeError('Missing configuration: '+key)
MAX_STREAMS=min(8,max(1,int(os.environ.get('F4_MAX_STREAMS','7'))))
LIVE_ROLES={'warga','anggota','admin','superadmin'}
PLAYBACK_ROLES=LIVE_ROLES
IDLE_SECONDS=120
JAKARTA=dt.timezone(dt.timedelta(hours=7))
RUNTIME=Path(os.environ.get('F4_RUNTIME_DIR',tempfile.gettempdir())).resolve()
RUNTIME.mkdir(parents=True,exist_ok=True)
ROOT=Path(tempfile.mkdtemp(prefix='f4-cctv-',dir=RUNTIME))
LOCK=threading.RLock()
JOBS={}
APP=Flask(__name__,static_folder=None)
APP.config['MAX_CONTENT_LENGTH']=4096

@APP.after_request
def headers(response):
    response.headers['Cache-Control']='private, no-store, max-age=0'
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['Referrer-Policy']='no-referrer'
    response.headers['Content-Security-Policy']="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    return response

@APP.errorhandler(400)
@APP.errorhandler(401)
@APP.errorhandler(403)
@APP.errorhandler(404)
@APP.errorhandler(409)
@APP.errorhandler(429)
@APP.errorhandler(502)
@APP.errorhandler(503)
def error(e):
    return jsonify(error=e.description),e.code

@APP.before_request
def proxy_only():
    if not hmac.compare_digest(request.headers.get('X-F4-Gateway-Secret',''),SECRET):
        abort(403,'Gateway pribadi.')
    if request.method in ('POST','DELETE') and request.headers.get('Origin')!=ORIGIN:
        abort(403,'Origin tidak diizinkan.')

def identity(playback=False):
    cookie=request.headers.get('Cookie','')
    if not cookie or len(cookie)>16384: abort(401,'Silakan masuk ke portal Flamboyan 4.')
    try:
        r=requests.get(SESSION,headers={'Cookie':cookie,'Accept':'application/json'},timeout=8,allow_redirects=False)
        data=r.json() if r.status_code==200 else {}
    except (requests.RequestException,ValueError):
        abort(503,'Layanan akun belum tersedia.')
    account=data.get('account') if isinstance(data,dict) and data.get('ok') is not False else None
    if not isinstance(account,dict) or not account.get('id'): abort(401,'Sesi tidak aktif.')
    role=str(account.get('role','')).lower()
    if role not in (PLAYBACK_ROLES if playback else LIVE_ROLES):
        abort(403,'Akun tidak memiliki izin CCTV.')
    # Bind every stream to the exact authenticated browser session, not just a user id.
    owner=hashlib.sha256(cookie.encode()).hexdigest()
    return owner,role

def parse_time(value):
    if not isinstance(value,str) or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?',value):
        abort(400,'Tanggal atau jam tidak valid.')
    try: t=dt.datetime.fromisoformat(value)
    except ValueError: abort(400,'Tanggal atau jam tidak valid.')
    if t>dt.datetime.now(JAKARTA).replace(tzinfo=None)+dt.timedelta(minutes=1):
        abort(400,'Waktu rekaman belum terjadi.')
    return t
def channel(value):
    if not isinstance(value,int) or isinstance(value,bool) or not 1<=value<=7:
        abort(400,'Kamera tidak valid.')
    return value-1
def body():
    data=request.get_json(silent=True)
    if not isinstance(data,dict): abort(400,'Permintaan tidak valid.')
    return data

def launch(job,owner):
    token=secrets.token_hex(16)
    directory=ROOT/token; directory.mkdir()
    try:
        p=subprocess.Popen([sys.executable,str(BASE/'sdk_worker.py'),json.dumps(job),str(directory)],
                           stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,cwd=BASE)
    except OSError:
        shutil.rmtree(directory,ignore_errors=True);abort(503,'Gateway belum dapat menjalankan SDK.')
    JOBS[token]={'job':job,'owner':owner,'dir':directory,'process':p,'last':time.monotonic(),'created':time.monotonic()}
    return token,JOBS[token]

def stop(job):
    try: (job['dir']/'stop').touch()
    except OSError: pass
    try: job['process'].wait(timeout=6)
    except subprocess.TimeoutExpired:
        job['process'].kill();job['process'].wait()
    shutil.rmtree(job['dir'],ignore_errors=True)

def remove(token):
    with LOCK: job=JOBS.pop(token,None)
    if job: stop(job)

def janitor():
    while True:
        time.sleep(3)
        with LOCK:
            now=time.monotonic()
            expired=[JOBS.pop(k) for k,v in list(JOBS.items()) if now-v['last']>IDLE_SECONDS]
        for job in expired: stop(job)
threading.Thread(target=janitor,daemon=True).start()

def get_job(token,owner,role):
    with LOCK:
        job=JOBS.get(token)
        if not job or not hmac.compare_digest(job['owner'],owner): abort(404,'Siaran tidak ditemukan.')
        if job['job']['mode'] in ('playback','search') and role not in PLAYBACK_ROLES:
            abort(403,'Akses rekaman tidak diizinkan.')
        job['last']=time.monotonic()
        return job

@APP.get('/internal/ready')
def internal_ready():
    # Proxy authentication is required; never claim DVR connectivity here.
    sdk=Path(os.environ['F4_SDK_DIR'])/'NetSdk.dll'
    ffmpeg=Path(os.environ['F4_FFMPEG'])
    hls=BASE/'vendor'/'node_modules'/'hls.js'/'dist'/'hls.min.js'
    if not all(p.is_file() for p in (sdk,ffmpeg,hls)):
        abort(503,'Dependensi gateway belum lengkap.')
    return jsonify(service='flamboyan4-cctv',ready=True,dvrVerified=False)

@APP.get('/')
def page():
    identity()
    return send_file(BASE/'index.html',conditional=False)
@APP.get('/app.js')
def js():
    identity()
    return send_file(BASE/'app.js',mimetype='text/javascript',conditional=False)
@APP.get('/hls.min.js')
def player():
    identity()
    path=BASE/'vendor'/'node_modules'/'hls.js'/'dist'/'hls.min.js'
    if not path.is_file(): abort(503,'HLS player belum dipasang.')
    return send_file(path,mimetype='text/javascript',conditional=False)
@APP.get('/api/me')
def me():
    _,role=identity()
    return jsonify(channels=7,playback=role in PLAYBACK_ROLES,maxStreams=MAX_STREAMS)

@APP.post('/api/streams')
def start_stream():
    data=body();mode=data.get('mode')
    if mode not in ('live','playback'): abort(400,'Mode tidak valid.')
    owner,_=identity(mode=='playback')
    job={'mode':mode,'channel':channel(data.get('channel'))}
    if mode=='playback':
        start=parse_time(data.get('start'))
        # A DVR calendar day, not a fixed viewing-duration quota.
        day_end=dt.datetime.combine(start.date()+dt.timedelta(days=1),dt.time.min)
        end=min(day_end,dt.datetime.now(JAKARTA).replace(tzinfo=None))
        if end<=start: abort(400,'Waktu tidak memiliki rentang rekaman.')
        job.update(start=start.isoformat(),end=end.isoformat())
    with LOCK:
        active=[v for v in JOBS.values() if v['process'].poll() is None]
        for token,v in JOBS.items():
            if v['owner']==owner and v['job']==job and v['process'].poll() is None:
                v['last']=time.monotonic();return jsonify(id=token),202
        if len(active)>=MAX_STREAMS: abort(429,'Kapasitas DVR sedang digunakan.')
        if mode=='playback' and any(v['job']['mode']=='playback' and v['owner']==owner for v in active):
            abort(409,'Tutup playback sebelumnya pada sesi akun ini terlebih dahulu.')
        token,_=launch(job,owner)
    return jsonify(id=token),202

@APP.post('/api/search')
def search():
    owner,_=identity(True);data=body()
    try: day=dt.date.fromisoformat(data.get('date',''))
    except (ValueError,TypeError): abort(400,'Tanggal tidak valid.')
    if day>dt.datetime.now(JAKARTA).date(): abort(400,'Tanggal belum terjadi.')
    start=dt.datetime.combine(day,dt.time.min)
    end=min(start+dt.timedelta(days=1),dt.datetime.now(JAKARTA).replace(tzinfo=None))
    job={'mode':'search','channel':channel(data.get('channel')),'start':start.isoformat(),'end':end.isoformat()}
    with LOCK:
        active=[v for v in JOBS.values() if v['process'].poll() is None]
        if len(active)>=MAX_STREAMS or any(v['job']['mode']=='search' for v in active):
            abort(429,'DVR sedang sibuk.')
        token,v=launch(job,owner)
    try:
        try: v['process'].wait(timeout=48)
        except subprocess.TimeoutExpired: abort(503,'Pencarian DVR melewati batas waktu.')
        p=v['dir']/'result.json'
        if not p.is_file(): abort(502,'Pencarian rekaman gagal; periksa koneksi DVR.')
        return jsonify(json.loads(p.read_text(encoding='utf-8')))
    finally: remove(token)

@APP.get('/api/streams/<token>')
def status(token):
    owner,role=identity();v=get_job(token,owner,role)
    folder=v['dir']
    errorfile=folder/'error.txt'
    if errorfile.exists(): return jsonify(state='error',message=errorfile.read_text(encoding='utf-8')[:180])
    if (folder/'index.m3u8').exists(): return jsonify(state='ready',url='api/streams/'+token+'/index.m3u8',finished=v['process'].poll() is not None)
    if v['process'].poll() is not None: return jsonify(state='error',message='Tidak ada video dalam rentang ini, atau SDK berhenti sebelum menghasilkan video.')
    return jsonify(state='connecting')

@APP.get('/api/streams/<token>/<filename>')
def media(token,filename):
    owner,role=identity();v=get_job(token,owner,role)
    if not re.fullmatch(r'index\.m3u8|seg\d{8}\.ts',filename): abort(404)
    path=v['dir']/filename
    if not path.is_file(): abort(404)
    return send_file(path,mimetype='application/vnd.apple.mpegurl' if filename.endswith('.m3u8') else 'video/mp2t',conditional=False)
@APP.delete('/api/streams/<token>')
def end_stream(token):
    owner,role=identity();get_job(token,owner,role);remove(token)
    return '',204

if __name__=='__main__':
    # A tunnel is the only entry point; never bind the DVR gateway publicly.
    serve(APP,host='127.0.0.1',port=8765,threads=16,channel_timeout=90)

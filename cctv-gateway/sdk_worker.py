"""Read-only Xiongmai CloudID adapter. Run one native SDK session per process."""
import ctypes as C
import datetime as dt
import json
import os
from pathlib import Path
import queue
import re
import subprocess
import sys
import threading
import time

I, U, L, P = C.c_int, C.c_uint, C.c_long, C.c_void_p
class Clock(C.Structure):
    _fields_ = [(n,I) for n in ('year','month','day','wday','hour','minute','second','isdst')]
class Time6(C.Structure):
    _fields_ = [(n,I) for n in ('year','month','day','hour','minute','second')]
class Client(C.Structure):
    _fields_ = [('channel',I),('stream',I),('mode',I),('combine',I),('window',P)]
class Find(C.Structure):
    _fields_ = [('channel',I),('kind',I),('start',Time6),('end',Time6),('name',C.c_char*32),('window',P),('stream',I)]
class Record(C.Structure):
    _fields_ = [('channel',I),('size',I),('name',C.c_char*108),('start',Clock),('end',Clock),('window',P),('stream',I)]
class Packet(C.Structure):
    _fields_ = [('kind',I),('data',P),('size',U),('codec',U)]+[(n,I) for n in ('year','month','day','hour','minute','second')]+[(n,U) for n in ('stamp','stampHigh','number','fps')]+[('width',C.c_ushort),('height',C.c_ushort),('reserved',U*6)]

def as_time(s):
    d=dt.datetime.fromisoformat(s)
    return Time6(d.year,d.month,d.day,d.hour,d.minute,d.second)
def iso(t):
    return dt.datetime(t.year,t.month,t.day,t.hour,t.minute,t.second).isoformat()
def config(channel,start,end):
    return Find(channel,0,as_time(start),as_time(end),b'',None,0)

def annexb(buf):
    # SDK V2 may return Annex-B, length-prefixed NALs or private marker NALs.
    if not buf.startswith((b'\0\0\1',b'\0\0\0\1')):
        p=0; out=bytearray()
        while p+4<=len(buf):
            n=int.from_bytes(buf[p:p+4],'big'); p+=4
            if not n or p+n>len(buf): return b''
            out.extend(b'\0\0\0\1'+buf[p:p+n]); p+=n
        if p!=len(buf): return b''
        buf=bytes(out)
    marks=list(re.finditer(rb'\x00\x00(?:\x00)?\x01',buf))
    return b''.join(buf[m.start():marks[i+1].start() if i+1<len(marks) else len(buf)]
                    for i,m in enumerate(marks) if m.end()<len(buf) and not buf[m.end()]&128)

class SDK:
    def __init__(self):
        if os.name!='nt' or C.sizeof(P)!=8: raise RuntimeError('Windows x64 required')
        directory=Path(os.environ['F4_SDK_DIR']).resolve()
        self.dirhandle=os.add_dll_directory(str(directory))
        self.dll=C.WinDLL(str(directory/'NetSdk.dll'))
        self.cbtype=C.WINFUNCTYPE(I,L,C.POINTER(Packet),L)
        self.postype=C.WINFUNCTYPE(None,L,L,L,L)
        self.bind('H264_DVR_Init',[P,U],L)
        self.bind('H264_DVR_GetLastError',[],L)
        self.bind('H264_DVR_SetConnectTime',[L,L],C.c_bool)
        self.bind('H264_DVR_Login_Cloud',[C.c_char_p,C.c_ushort,C.c_char_p,C.c_char_p,P,C.POINTER(I),C.c_char_p],L)
        self.bind('H264_DVR_Logout',[L],L)
        self.bind('H264_DVR_Cleanup',[],C.c_bool)
        self.bind('H264_DVR_RealPlay',[L,C.POINTER(Client)],L)
        self.bind('H264_DVR_SetRealDataCallBack_V2',[L,self.cbtype,L],C.c_bool)
        self.bind('H264_DVR_StopRealPlay',[L,P],C.c_bool)
        self.bind('H264_DVR_PlayBackByTime_V2',[L,C.POINTER(Find),self.cbtype,L,self.postype,L],L)
        self.bind('H264_DVR_StopPlayBack',[L],C.c_bool)
        self.bind('H264_DVR_FindFile',[L,C.POINTER(Find),C.POINTER(Record),I,C.POINTER(I),I],L)
        self.handle=0; self.login=0; self.mode='live'; self.initialized=False
    def bind(self,n,args,result):
        fn=getattr(self.dll,n); fn.argtypes=args; fn.restype=result
    def error(self,label):
        return RuntimeError(label+' (SDK '+str(self.dll.H264_DVR_GetLastError())+')')
    def connect(self):
        if self.dll.H264_DVR_Init(None,0)<=0: raise self.error('Init failed')
        self.initialized=True
        self.dll.H264_DVR_SetConnectTime(12000,1)
        time.sleep(4)
        # Device-info output is unused; reserve aligned space for vendor revisions.
        info=(C.c_uint64*512)(); err=I()
        for attempt in range(2):
            self.login=self.dll.H264_DVR_Login_Cloud(os.environ['F4_DVR_ID'].encode(),34567,
                os.environ['F4_DVR_USER'].encode(),os.environ['F4_DVR_PASSWORD'].encode(),C.byref(info),C.byref(err),b'')
            if self.login>0: return
            if attempt==0: time.sleep(3)
        raise RuntimeError('Cloud login failed (SDK '+str(err.value)+')')
    def search(self,ch,start,end):
        f=config(ch,start,end); rows=(Record*200)(); count=I()
        ok=self.dll.H264_DVR_FindFile(self.login,C.byref(f),rows,C.sizeof(rows),C.byref(count),10000)
        if ok<=0: raise self.error('Record search failed')
        if not 0<=count.value<=len(rows): raise RuntimeError('Invalid record result')
        result=[]
        for item in rows[:count.value]:
            if item.channel!=ch: continue
            try:
                a,b=iso(item.start),iso(item.end)
                if a<b: result.append({'start':a,'end':b})
            except ValueError: continue
        return {'ranges':sorted(result,key=lambda x:x['start']),'truncated':count.value==len(rows)}
    def start(self,ch,mode,start,end,callback,done):
        self.mode=mode; self.cb=self.cbtype(callback); self.pos=self.postype(done)
        if mode=='live':
            client=Client(ch,1,0,0,None)
            self.handle=self.dll.H264_DVR_RealPlay(self.login,C.byref(client))
            if self.handle<=0: raise self.error('Live failed')
            if not self.dll.H264_DVR_SetRealDataCallBack_V2(self.handle,self.cb,0): raise self.error('Live callback failed')
        else:
            f=config(ch,start,end)
            self.handle=self.dll.H264_DVR_PlayBackByTime_V2(self.login,C.byref(f),self.cb,0,self.pos,0)
            if self.handle<=0: raise self.error('Playback failed')
    def close(self):
        if self.handle>0:
            if self.mode=='live': self.dll.H264_DVR_StopRealPlay(self.handle,None)
            else: self.dll.H264_DVR_StopPlayBack(self.handle)
        if self.login>0: self.dll.H264_DVR_Logout(self.login)
        if self.initialized: self.dll.H264_DVR_Cleanup()

def stream(sdk,job,folder):
    frames=queue.Queue(maxsize=256); end=threading.Event(); failed=threading.Event()
    def receive(handle,p,user):
        try:
            f=p.contents
            if f.kind not in (1,2,3,4,5) or not f.data or not 0<f.size<=8*1024*1024: return 0
            if f.codec not in (2,5): return 0
            data=annexb(C.string_at(f.data,f.size))
            if data: frames.put_nowait((f.kind,f.codec,f.fps,data))
        except queue.Full: failed.set()
        except Exception: failed.set()
        return 0
    def finished(handle,total,position,user):
        # NetSDK documents -1 as the definitive end-of-data signal.
        if position==-1: end.set()
    sdk.start(job['channel'],job['mode'],job.get('start'),job.get('end'),receive,finished)
    proc=None; last=time.monotonic(); deadline=last+35
    try:
        while not (folder/'stop').exists():
            if failed.is_set(): raise RuntimeError('Media buffer overloaded')
            if proc and proc.poll() is not None: raise RuntimeError('FFmpeg exited')
            try: kind,codec,fps,data=frames.get(timeout=.5)
            except queue.Empty:
                if end.is_set(): break
                if time.monotonic()-last>35: raise RuntimeError('No media received')
                continue
            last=time.monotonic()
            if proc is None:
                if kind!=1:
                    if last>deadline: raise RuntimeError('No keyframe received')
                    continue
                args=[os.environ['F4_FFMPEG'],'-nostdin','-hide_banner','-loglevel','error','-fflags','+genpts',
                      '-r',str(fps if 1<=fps<=60 else 15),'-f','h264' if codec==2 else 'hevc','-i','pipe:0','-an']
                args+=['-c:v','copy'] if codec==2 else ['-c:v','libx264','-preset','ultrafast','-tune','zerolatency','-pix_fmt','yuv420p','-g',str((fps if 1<=fps<=60 else 15)*2)]
                args+=['-f','hls','-hls_time','2','-hls_list_size','8','-hls_flags','delete_segments+temp_file',
                       '-hls_segment_filename',str(folder/'seg%08d.ts'),str(folder/'index.m3u8')]
                proc=subprocess.Popen(args,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            proc.stdin.write(data)
        if proc:
            proc.stdin.close()
            try: proc.wait(timeout=10)
            except subprocess.TimeoutExpired: proc.kill();proc.wait()
    finally:
        if proc and proc.poll() is None:
            proc.kill();proc.wait()

def main():
    job=json.loads(sys.argv[1]); folder=Path(sys.argv[2]); sdk=None
    try:
        sdk=SDK();sdk.connect()
        if job['mode']=='search':
            result=sdk.search(job['channel'],job['start'],job['end'])
            (folder/'result.json').write_text(json.dumps(result),encoding='utf-8')
        else: stream(sdk,job,folder)
    except Exception as e:
        # Never persist exception details containing environment configuration.
        message=str(e) if isinstance(e,RuntimeError) else 'Gateway dependency or media error'
        (folder/'error.txt').write_text(message[:180],encoding='utf-8')
        return 1
    finally:
        if sdk: sdk.close()
    return 0

if __name__=='__main__': sys.exit(main())

#!/usr/bin/env python3
"""Ornata 542 local native Chroma launcher. One physical keyboard, original signed app.
No external proxy, no credentials, no firmware writes. Guest/original profiles are moved,
not deleted. The recovery marker survives a crash or reboot.
"""
from pathlib import Path
import fcntl, hashlib, http.server, json, mimetypes, os, re, shutil, signal, subprocess, sys, threading, time, urllib.parse
BASE=Path(__file__).resolve().parent
STABLE=BASE.parent.parent
sys.path.insert(0,str(STABLE))
HOME=Path.home()
APP=HOME/'Library/Razer/RazerAppEngine/Razer.app'
EXEC=APP/'Contents/MacOS/Razer'
DATA=HOME/'Library/Application Support/Razer/RazerAppEngine/User Data'
PREF=HOME/'Library/Preferences/com.razer.appengine.app.plist'
ORIGINAL=BASE/'original'
GUEST=BASE/'studio-guest'
STATE=BASE/'runtime-state.json'
PREF_SAVE=BASE/'runtime-prefs.plist'
PORT=57759
ASAR_HASH='9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751'
PREFIX='/synapse/products/542/mw/'
STOP=threading.Event()
os.umask(0o077)
def log(message):
    # No device serial, input events, raw paths, profile or account data.
    print(time.strftime('%Y-%m-%dT%H:%M:%S%z'),message,flush=True)
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def fingerprint(p):
    if not p.is_dir() or p.is_symlink():raise RuntimeError('invalid profile directory')
    h=hashlib.sha256(); n=0
    for f in sorted(p.rglob('*')):
        rel=str(f.relative_to(p))
        if f.is_symlink():
            if rel not in ('Default/SingletonSocket','Default/SingletonCookie','Default/SingletonLock'):raise RuntimeError('unexpected symbolic link')
            value='symbolic link:'+os.readlink(f)
        elif f.is_file():value=sha(f)
        elif f.is_dir():value='directory'
        else:raise RuntimeError('unexpected profile entry')
        h.update(rel.encode());h.update(b'\0');h.update(value.encode());h.update(b'\0');n+=1
    return {'sha256':h.hexdigest(),'entries':n}
def atomic_json(path,obj):
    tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(obj));os.replace(tmp,path)
def procs():
    listing=subprocess.check_output(['/bin/ps','-axo','pid=,comm='],text=True)
    ret=[]
    for line in listing.splitlines():
        fields=line.split(None,1)
        if len(fields)==2 and fields[1].startswith(str(APP)+'/Contents/'):
            ret.append((int(fields[0]),fields[1]))
    return ret
def main_running(): return any(c==str(EXEC) for _,c in procs())
def wait_quit():
    for _ in range(10):
        if not procs():return True
        time.sleep(.5)
    # Request termination only of our exact original AppEngine process and its monitor.
    allowed={str(EXEC),str(APP/'Contents/CommonDylib/RzEngineMon.app/Contents/MacOS/RzEngineMon')}
    for pid,cmd in procs():
        if cmd in allowed:
            try:os.kill(pid,signal.SIGTERM)
            except ProcessLookupError:pass
    for _ in range(30):
        if not procs():return True
        time.sleep(.5)
    return False
def recover():
    if procs(): raise RuntimeError('Razer still running; no profile move')
    if not STATE.exists():
        if ORIGINAL.exists():raise RuntimeError('previous test did not restore original profile; use verified recovery')
        return
    marker=json.loads(STATE.read_text())
    expected=marker['original']
    if ORIGINAL.exists():
        if fingerprint(ORIGINAL)!=expected:raise RuntimeError('original profile verification failed')
        if DATA.exists():
            if GUEST.exists():raise RuntimeError('ambiguous guest profile; no profile move')
            DATA.rename(GUEST)
        ORIGINAL.rename(DATA)
    if fingerprint(DATA)!=expected:raise RuntimeError('original profile verification failed after restore')
    if PREF_SAVE.exists():
        subprocess.run(['/usr/bin/defaults','import','com.razer.appengine.app',str(PREF_SAVE)],check=True,timeout=10)
        PREF_SAVE.unlink()
    STATE.unlink()
    log('original profile verified and restored')
def prepare():
    if not DATA.is_dir() or ORIGINAL.exists() or STATE.exists():raise RuntimeError('unexpected profile state')
    if not GUEST.exists():
        GUEST.mkdir(mode=0o700)
        subprocess.run(['/usr/bin/ditto',str(DATA/'Apps'),str(GUEST/'Apps')],check=True)
        atomic_json(GUEST/'appSetting.json',{'defaultLaunchVars':{'applicationHost':f'localhost:{PORT}','launchApps':'chroma-app'}})
    if GUEST.is_symlink() or not (GUEST/'Apps').is_dir():raise RuntimeError('guest profile invalid')
    vars=json.loads((GUEST/'appSetting.json').read_text()).get('defaultLaunchVars',{})
    if vars.get('applicationHost')!=f'localhost:{PORT}':raise RuntimeError('guest origin mismatch')
    # Validate that native libraries are present in the existing installation, never bundle them.
    for name in ('Common/RzLightingEngineApi_4.0.56.dylib','Common/lighting_driver_1.9.11.dylib','ChromaApp/libChromaStudioNative_v0.0.4.dylib'):
        if not (GUEST/'Apps'/name).is_file() or not (DATA/'Apps'/name).is_file():raise RuntimeError('required native library missing')
    if PREF.exists():shutil.copy2(PREF,PREF_SAVE)
    atomic_json(STATE,{'original':fingerprint(DATA),'version':1})
    DATA.rename(ORIGINAL)
    GUEST.rename(DATA)
    log('guest profile active; original preserved')
def routes():
    from hid542_live.mount542 import mount
    public=STABLE/'public'; files={'/'+str(f.relative_to(public)):f for f in public.rglob('*') if f.is_file() and not f.is_symlink()}
    expected=json.loads((STABLE/'assets-integrity.json').read_text())
    if len(expected)!=1033 or set(files)!={'/'+p for p in expected}:raise RuntimeError('official asset bank incomplete')
    for key,p in files.items():
        if sha(p)!=expected[key[1:]]:raise RuntimeError('local Razer asset changed; revalidate installation')
    # Keep both vendor catalogs byte-for-byte unchanged. Experiment only on isolated localhost.
    source=files['/background-manager/index.html'].read_bytes()
    marker=b'<head>'
    assert source.count(marker)==1
    files['/background-manager/index.html']=source.replace(marker,marker+b'<script src="/background-manager/ornata-aio-test.js"></script>',1)
    files['/background-manager/ornata-aio-test.js']=BASE/'ornata-aio-test.js'
    files['/background-manager/aio-preserved.txt']=b'one existing 542'
    files['/background-manager/aio-missing.txt']=b'no unique existing 542'
    mount(files); files[PREFIX+'manifest.json']=STABLE/'dev542/manifest.json'
    # Install a worker scoped to our own product module, never to the production origin.
    module=files[PREFIX+'index.html'].read_bytes()
    files[PREFIX+'index.html']=module.replace(b'<script type="module"',b'<script src="./register-cache.js"></script><script type="module"',1)
    files[PREFIX+'register-cache.js']=BASE/'register-cache.js'
    files[PREFIX+'sw.js']=BASE/'sw.js'
    if (BASE/'cache-only.flag').exists():
        denied=['index.html','product.mjs','layout.mjs','hid.mjs','fr.json','model.json','manifest.json','register-cache.js','lighting-manifests/DeviceManifest_542_0.json']
        for name in denied:files.pop(PREFIX+name,None)
        log('cache-only: nine module resources removed from server allowlist')
    return files
class Handler(http.server.BaseHTTPRequestHandler):
    issued=False; lock=threading.Lock(); seen=set()
    def log_message(self,*args):pass
    def do_GET(self):
        if self.headers.get('Host')!=f'localhost:{PORT}':self.send_error(403);return
        path=urllib.parse.urlsplit(self.path).path
        if path.endswith('/'):path+='index.html'
        if path==PREFIX+'permit-open.txt':
            with self.lock:
                if Handler.issued:self.send_error(409);return
                Handler.issued=True
            body=b'one attempt'; log('one verified HID initialization authorized')
        elif re.fullmatch(re.escape(PREFIX)+r'result-(usb-duplicate-)?edition-[0-9]{1,3}-[0-9]{1,3}-[0-9]{1,3}-(released|release-unconfirmed)\.txt',path):body=b'complete'
        else:
            item=self.server.files.get(path)
            if item is None:self.send_error(404);return
            body=item if isinstance(item,bytes) else item.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.end_headers();self.wfile.write(body)
        if path not in Handler.seen and (path.startswith(PREFIX+'result-') or path.endswith('dashboard/index.html') or path.endswith('ornata-aio-test.js') or path.endswith('aio-preserved.txt') or path.endswith('aio-missing.txt') or path.endswith('AvailableDevices.json') or path.endswith('UnavailableDevices.json') or path.endswith('/542/mw/sw.js') or path.endswith('/542/mw/register-cache.js')):
            Handler.seen.add(path);log('served '+path)
class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address=True
    daemon_threads=True

def run():
    if BASE != Path.home()/'Library/Application Support/OrnataChroma/experiments/cache-trial':
        raise SystemExit('Install the experiment at the exact documented path first')
    os.chdir(BASE)
    mimetypes.add_type('text/javascript','.mjs')
    lock=(STABLE/'runtime.lock').open('a')
    try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BlockingIOError:log('native runtime already running');return
    if procs():raise RuntimeError('Razer already running; close that instance first')
    if (BASE/'aio-import-test/recovery-state.json').exists():raise RuntimeError('AIO recovery pending; recover AIO test first')
    if any((STABLE/n).exists() for n in ('original','runtime-state.json')):
        raise RuntimeError('stable runtime recovery pending; recover stable first')
    # Recovery must work even after a vendor app update.
    recover()
    if '--recover-only' in sys.argv:return
    if len(sys.argv)!=2 or sys.argv[1] not in ('seed','persist','cache-only'):
        raise RuntimeError('choose seed, persist or cache-only')
    phase=sys.argv[1]
    if phase!='seed' and not GUEST.is_dir():raise RuntimeError('run seed before persistence')
    if sha(APP/'Contents/Resources/app.asar')!=ASAR_HASH:raise RuntimeError('Razer update detected; validation required before launch')
    if phase=='seed':
        shutil.copyfile(BASE/'seed-original.js',BASE/'ornata-aio-test.js')
    else:
        shutil.copyfile(BASE/'read-only.js',BASE/'ornata-aio-test.js')
    flag=BASE/'cache-only.flag'
    if phase=='cache-only':flag.touch()
    elif flag.exists():flag.unlink()
    files=routes()
    with Server(('127.0.0.1',PORT),Handler) as server:
        server.files=files
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            prepare()
            subprocess.run(['/usr/bin/open','-g',str(APP),'--args','--url-params=apps=chroma-app',f'--application-host=localhost:{PORT}'],check=True,timeout=12)
            for i in range(180):
                if STOP.is_set():break
                if Handler.issued and any('runtime-driver-initialized' in p for p in Handler.seen):break
                if i>10 and not main_running():break
                STOP.wait(1)
            if not any('runtime-driver-initialized' in p for p in Handler.seen):raise RuntimeError('native initialization not confirmed')
            log('native initialization confirmed; active until quitting Razer')
            while main_running() and not STOP.wait(2):pass
        finally:
            if STATE.exists():
                if STOP.is_set() or main_running():
                    for pid,cmd in procs():
                        if cmd==str(EXEC):
                            try:os.kill(pid,signal.SIGTERM)
                            except ProcessLookupError:pass
                if wait_quit(): recover()
                else:log('Razer still active; original profile preserved for next recovery')
            server.shutdown()
if __name__=='__main__':
    for s in (signal.SIGTERM,signal.SIGHUP,signal.SIGINT):signal.signal(s,lambda *_:STOP.set())
    try:run()
    except Exception as exc:log('STOP: '+str(exc));sys.exit(1)

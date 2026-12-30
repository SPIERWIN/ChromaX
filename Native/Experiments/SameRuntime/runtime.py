#!/usr/bin/env python3
"""Experimental same-process Ornata helper. It never switches profiles or launches Synapse.
Only explicit native test-window entry on an already running, verified Razer AppEngine.
No account API, no proxy, no modified official origin or executable."""
from __future__ import annotations
import argparse, fcntl, hashlib, json, os, re, secrets, shlex, signal, subprocess, threading, time
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
BASE=Path(__file__).resolve().parent
RAZER=Path.home()/'Library/Razer/RazerAppEngine/Razer.app'
EXEC=RAZER/'Contents/MacOS/Razer'
ASAR=RAZER/'Contents/Resources/app.asar'
ASAR_HASH='9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751'
ROOT=Path.home()/'Library/Application Support/OrnataChroma'
# Chromium's lock: a link whose target ends with the pid of the main instance.
INSTANCE=Path.home()/'Library/Application Support/Razer/RazerAppEngine/User Data/Default/SingletonLock'
LOGS=Path.home()/'Library/Application Support/Razer/RazerAppEngine/User Data/Logs'
ORIGIN='apps-mac.razer.com'
PREFIX='/synapse/products/542/mw/'
PORT=3000
HASHES={
'index.html':'77bf2d6909aaaf9ae5ae903eac7bf51666c32767a28f778cb63a113c38db1716',
'product.mjs':'0e0a1e7f94478e56651c2789b3cecea19899a432f75a731b5ff98fd8ddd3d4c9',
'layout.mjs':'a884576490b3b934c12fbe46b8e90f8502c1c925d8ecf5cb4e694a10c20c74c0',
'hid.mjs':'e05c6fb2679aa248c87f6a76f114698d76a4a02ffa19d08662033977601b70c1',
'fr.json':'c2b21915dfb36e55ef59cff446012b011d32ed6cd9fffdf58d9146287d5b1450',
'model.json':'774c380d0edf4e11106f42e9032ef4932853d1c22d3705b47b01f7d40db75104',
}
STATUS={'api-present','api-unavailable','real-542-hid2-confirmed','ambiguous-542','target-not-ready','module-stopped'}
READY='result-runtime-driver-initialized.txt'
# Final refusals: another launch would not change them.
REFUSALS={'api-unavailable','ambiguous-542'}
# Hand-over took about 61 s twice on 2026-12-26 (issue 18); 15 s was too short.
LAUNCH_TIMEOUT=120
# Separate window, counted from the validated hand-over. landing.mjs outlasts both.
READY_TIMEOUT=80
# One retry only, never after the page was allowed to load the hardware module.
MAX_CYCLES=2
RETRY_DELAY=5
POLL=1
LOG_TAIL=8*1024*1024
# Razer needs some time after its launch to take its lock and to write down what it opens.
SETTLE=60
CYCLE_MARK=b'__CHROMAX_CYCLE__'
STOP=False
class Retryable(RuntimeError):
    """This cycle failed before any hardware permission; one more is safe."""
def log(message):print(time.strftime('%Y-%m-%d %H:%M:%S'),message,flush=True)
def hashbytes(data):return hashlib.sha256(data).hexdigest()
def pinned(path,digest):
    if path.is_symlink() or not path.is_file():raise RuntimeError('missing or linked asset: '+path.name)
    data=path.read_bytes()
    if hashbytes(data)!=digest:raise RuntimeError('unknown asset version: '+path.name)
    return data
def controlled_product(data):
    # Only the owned module is adapted, never the official AppEngine code.
    s=data.decode('utf-8')
    anchor=" window.addEventListener('pagehide',()=>control.abort(),{once:true})\n"
    if s.count(anchor)!=1:raise RuntimeError('product lifecycle anchor changed')
    timer=""" const stopTimer=setInterval(async()=>{
  if(control.signal.aborted)return;
  try{const r=await fetch('/control-stop.txt',{credentials:'omit',redirect:'error',cache:'no-store'});if(r.ok)control.abort()}catch{}
 },1000)
"""
    s=s.replace(anchor,anchor+timer,1)
    anchor2=" const state=await attach(location.href,window.apiElectron,read,control.signal).catch(()=>'invalid')\n"
    if s.count(anchor2)!=1:raise RuntimeError('product completion anchor changed')
    s=s.replace(anchor2,anchor2+" clearInterval(stopTimer)\n if(control.signal.aborted)await fetch('/status/module-stopped',{credentials:'omit',redirect:'error'}).catch(()=>{})\n",1)
    return s.encode('utf-8')
def assets(directory):
    data={name:pinned(directory/name,sha) for name,sha in HASHES.items()}
    data['product.mjs']=controlled_product(data['product.mjs'])
    data['landing.html']=(BASE/'landing.html').read_bytes()
    data['landing.mjs']=(BASE/'landing.mjs').read_bytes()
    return data
def check_engine(signature=True):
    pinned(ASAR,ASAR_HASH)
    if signature:
        p=subprocess.run(['/usr/bin/codesign','--verify','--deep','--strict',str(RAZER)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30)
        if p.returncode:raise RuntimeError('signature Razer non vérifiée; aucune action')
def parse_processes(lines, executable=str(EXEC), restored=lambda pid:False):
    good=[];others=[];chroma=[]
    for line in lines.splitlines():
        bits=line.strip().split(None,1)
        if len(bits)!=2 or not bits[0].isdigit():continue
        command=bits[1]
        if command!=executable and not command.startswith(executable+' '):continue
        pid=int(bits[0])
        try:args=shlex.split(command[len(executable):].strip())
        except ValueError:others.append(pid);continue
        hosts=[x.split('=',1)[1] for x in args if x.startswith('--application-host=')]
        apps=[x.removeprefix('--url-params=apps=').split(',') for x in args if x.startswith('--url-params=apps=')]
        official=len(hosts)==1 and hosts[0]==ORIGIN and len(apps)==1 and not any(x.startswith(('--exit-application','--uninstall-app','--devport','--remote-debugging','--inspect')) for x in args)
        if official and 'synapse' in apps[0] or not args and restored(pid):good.append(pid)
        elif official and apps[0]==['chroma-app']:chroma.append(pid)
        else:others.append(pid)
    # Beside Synapse, Chroma only hands over to the main instance, which is checked apart.
    return good,others if good else others+chroma
def processes():
    """(official, others), or None when ps is too slow: unknown, never empty."""
    try:p=subprocess.run(['/bin/ps','-axo','pid=,command='],capture_output=True,text=True,timeout=5,check=True)
    except subprocess.TimeoutExpired:
        log('liste des processus momentanément indisponible')
        return None
    return parse_processes(p.stdout,restored=restored)
def engine_is(pid,alone=True):
    for _ in range(3):
        if STOP:return False
        snapshot=processes()
        if snapshot is not None:
            good,others=snapshot
            # Synapse opened twice: the second one only hands over to the first, after up to a minute.
            return pid in good and not (alone and others)
        pause(2)
    return False
def main_instance():
    """Pid of the Razer that receives the launches of the others, None when there is none yet."""
    try:return int(os.readlink(INSTANCE).rsplit('-',1)[1])
    except (OSError,IndexError,ValueError):return None
def opened_by(text,pid):
    """Applications that this Razer said it opens, None while it has not said so. text: its main.log."""
    marks=[m.end() for m in re.finditer(r'process\.pid: ?%d\b'%pid,text)]
    if not marks:return None
    own=text[marks[-1]:].split('process.pid:',1)[0]
    found=re.search(r'razerAppsCmdline: ?\[([^\]]*)\]',own)
    return re.findall(r"'([\w-]+)'",found[1]) if found else None
KNOWN={}
def restored(pid):
    """macOS reopens Razer without any argument, with its windows, after a restart. Razer then opens Synapse and Chroma by itself:
    its command line does not say so, its log does. Only for the main instance."""
    if pid in KNOWN:return KNOWN[pid]
    if main_instance()!=pid:return False
    try:
        logs=sorted(LOGS.glob('main*.log'),key=lambda p:p.stat().st_mtime,reverse=True)
        for path in logs:
            with path.open('rb') as f:
                f.seek(max(0,path.stat().st_size-LOG_TAIL));apps=opened_by(f.read().decode('utf-8','replace'),pid)
            if apps is not None:
                KNOWN.clear();KNOWN[pid]='synapse' in apps
                return KNOWN[pid]
    except OSError:pass
    return False
def alive(pid):
    try:os.kill(pid,0);return True
    except ProcessLookupError:return False
    except PermissionError:return False
def native_launch(apps):
    return subprocess.Popen([str(EXEC),'--url-params=apps='+apps,'--application-host='+ORIGIN],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
class Session:
    def __init__(self,pid,data,valid=alive):
        self.pid=pid;self.data=data;self.valid=valid
        self.status=set();self.opened=False;self.stopping=False
        # validated: hand-over checked. granted: the page may load the module.
        self.validated=False;self.granted=False
        # First page request, to compare with the validation (issue 18).
        self.page_at=None
        self.cycle=secrets.token_hex(16)
        self.lock=threading.Lock()
    def gate(self):return self.validated and self.valid(self.pid) and not self.stopping and 'real-542-hid2-confirmed' in self.status
    def current(self,query):return parse_qs(query).get('cycle')==[self.cycle]
    def handler(self):
        session=self
        class H(BaseHTTPRequestHandler):
            timeout=5 # A silent connection must not block this single-threaded server.
            def log_message(self,*_):pass
            def reply(self,code,body=b'',kind='text/plain'):
                self.send_response(code)
                self.send_header('Content-Type',kind)
                self.send_header('Content-Length',str(len(body)))
                self.send_header('Cache-Control','no-store')
                self.send_header('X-Content-Type-Options','nosniff')
                self.send_header('Referrer-Policy','no-referrer')
                self.end_headers()
                if body:
                    try:self.wfile.write(body)
                    except (BrokenPipeError,ConnectionResetError):pass
            def do_GET(self):
                if self.headers.get('Host')!='localhost:3000':return self.reply(403)
                url=urlsplit(self.path);path=url.path
                # Cross-origin sites cannot use this loopback service as a proxy
                # or invoke the physical operation gate.
                if self.headers.get('Origin') not in (None,'http://localhost:3000'):return self.reply(403)
                if self.headers.get('Sec-Fetch-Site')=='cross-site' and path!='/':return self.reply(403)
                if path=='/':
                    if session.page_at is None:session.page_at=time.monotonic()
                    return self.reply(200,session.data['landing.html'],'text/html')
                if path=='/landing.mjs':return self.reply(200,session.data['landing.mjs'].replace(CYCLE_MARK,session.cycle.encode()),'text/javascript')
                if path=='/control-stop.txt':return self.reply(200,b'STOP') if session.stopping else self.reply(404)
                if path.startswith('/status/'):
                    name=path.removeprefix('/status/')
                    if name not in STATUS:return self.reply(404)
                    # module-stopped comes from the module page, which has no cycle.
                    if name!='module-stopped' and not session.current(url.query):return self.reply(410)
                    with session.lock:
                        known=name in session.status
                        session.status.add(name)
                    if not known:log('LOCAL '+name) # The page repeats itself.
                    return self.reply(200,b'OK')
                if path=='/proceed.txt':
                    if not session.current(url.query):return self.reply(410)
                    if not session.gate():return self.reply(404)
                    session.granted=True
                    return self.reply(200,b'GO')
                if not path.startswith(PREFIX):return self.reply(404)
                name=path.removeprefix(PREFIX)
                if name.startswith('result-') and re.fullmatch(r'result-[a-zA-Z0-9_-]{1,100}\.txt',name):
                    if not session.opened:return self.reply(404)
                    with session.lock:session.status.add(name)
                    log('MODULE '+name)
                    return self.reply(200,b'OK')
                if not session.gate():return self.reply(404)
                if name=='permit-open.txt':
                    with session.lock:
                        if session.opened:return self.reply(404)
                        session.opened=True
                    log('HID 542: ouverture unique autorisée')
                    return self.reply(200,b'OK')
                if name not in HASHES:return self.reply(404)
                kind='text/javascript' if name.endswith('.mjs') else ('text/html' if name.endswith('.html') else 'application/json')
                return self.reply(200,session.data[name],kind)
        return H
def pause(seconds):
    deadline=time.monotonic()+seconds
    while not STOP and time.monotonic()<deadline:time.sleep(min(.25,seconds))
def wait_launch(child,pid,session):
    """True once the hand-over ended normally, False when stopped or refused."""
    begin=time.monotonic()
    while True:
        rc=child.poll();elapsed=time.monotonic()-begin
        if rc is not None:
            if rc!=0:raise Retryable('lancement secondaire refusé: '+str(rc))
            log('lancement secondaire terminé en %.0f s; garde du verrou d\'instance unique'%elapsed)
            return True
        if not alive(pid):
            # Synapse was quit meanwhile: our launch would take its place, without Synapse.
            log('Synapse a été quitté; notre lancement est annulé');child.terminate()
            return False
        if STOP:return False
        if refused(session):return False
        # The child may still be talking to the engine: neither kill nor relaunch.
        if elapsed>=LAUNCH_TIMEOUT:raise RuntimeError('le lancement secondaire ne quitte pas après %d s; aucun autre lancement'%LAUNCH_TIMEOUT)
        time.sleep(.25)
def refused(session):
    names=session.status.intersection(REFUSALS)
    if names:log('refus définitif de la page locale: '+', '.join(sorted(names)))
    return bool(names)
def missing_step(session):
    if session.opened:return 'HID ouvert, initialisation non confirmée'
    if session.granted:return 'module autorisé, HID non ouvert'
    if 'real-542-hid2-confirmed' in session.status:return 'clavier confirmé, page sans reprise'
    if 'api-present' in session.status:return 'page chargée, clavier 542 non confirmé'
    return 'page locale jamais chargée'
def run_session(pid,data,open_chroma):
    """One cycle: True if ready was reached, False if stopped or refused."""
    session=Session(pid,data,alive)
    try:server=HTTPServer(('127.0.0.1',PORT),session.handler())
    except OSError as e:raise RuntimeError('port localhost 3000 indisponible; aucun service arrêté') from e
    t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
    expired=False;ready_time=None
    try:
        # Never spawn our own application when the official process is absent.
        if not engine_is(pid):raise RuntimeError('AppEngine officiel a changé ou reste invérifiable; abandon')
        # Launched before Synapse holds the lock, ours would become the main instance (Mac restart of 2026-12-29).
        if main_instance()!=pid:raise Retryable('Synapse pas encore instance principale')
        child=native_launch('jstestrzdevice-tab')
        log('fenêtre locale native demandée au processus officiel')
        if not wait_launch(child,pid,session):return False
        if not engine_is(pid,alone=False):raise RuntimeError('AppEngine officiel a changé ou reste invérifiable après le lancement; abandon')
        session.validated=True;validated_at=time.monotonic()
        chroma_sent=page_logged=False;deadline=time.monotonic()+READY_TIMEOUT
        while alive(pid) and not STOP:
            if session.page_at is not None and not page_logged:
                page_logged=True
                log('page locale demandée %+d ms par rapport à la validation du lancement'%round((session.page_at-validated_at)*1000))
            if READY in session.status and ready_time is None:
                ready_time=time.monotonic()
                log('PRET: middleware physique 542 initialisé; vous pouvez ouvrir Chroma')
            if open_chroma and ready_time is not None and not chroma_sent:
                # Optional, explicit: open the official Chroma app only after real ready.
                if processes()==([pid],[]):
                    native_launch('chroma-app');chroma_sent=True
                    log('Chroma officiel demandé après ready')
            if ready_time is None:
                if refused(session):return False
                if time.monotonic()>deadline or 'target-not-ready' in session.status:
                    expired=True
                    break
            time.sleep(POLL)
    finally:
        session.stopping=True
        if session.opened and alive(pid):
            deadline=time.monotonic()+7
            while 'module-stopped' not in session.status and alive(pid) and time.monotonic()<deadline:time.sleep(.25)
            log('arrêt local demandé; quitter Razer si un périphérique reste enregistré')
        server.shutdown();server.server_close()
        log('serveur local arrêté')
    if expired:
        # Decided once the server is down: no late permission can slip in.
        message='aucun ready matériel validé ('+missing_step(session)+')'
        if session.granted:raise RuntimeError(message+'; aucun autre lancement')
        raise Retryable(message)
    return ready_time is not None
def initialise(pid,data,open_chroma):
    """At most MAX_CYCLES cycles, each with its own server, state and identifier."""
    for cycle in range(1,MAX_CYCLES+1):
        log('cycle de démarrage %d/%d'%(cycle,MAX_CYCLES))
        try:return run_session(pid,data,open_chroma)
        except Retryable as e:
            if STOP or not alive(pid):
                log('ABANDON: '+str(e));return False
            if cycle==MAX_CYCLES:raise RuntimeError('%s; %d cycles épuisés'%(e,MAX_CYCLES)) from e
            log('ÉCHEC DU CYCLE: %s; nouvelle tentative dans %d s'%(e,RETRY_DELAY))
        pause(RETRY_DELAY)
        if STOP or not alive(pid):return False
def stop(*_):
    global STOP;STOP=True
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--module-dir',type=Path,default=ROOT/'hid542_live')
    parser.add_argument('--watch',action='store_true',help='attendre les lancements Synapse successifs, explicite')
    parser.add_argument('--open-chroma-after-ready',action='store_true',help='ouvrir Chroma officiel après initialisation (option explicite)')
    parser.add_argument('--check',action='store_true',help='préflight seulement')
    parser.add_argument('--wait',type=int,default=120,help='durée max de l’attente initiale en mode ponctuel')
    args=parser.parse_args()
    check_engine();data=assets(args.module_dir)
    log('empreintes des ressources et signature Razer vérifiées')
    if args.check:return
    if not ROOT.is_dir():raise RuntimeError('ressources du portage absentes')
    guard=ROOT/'runtime.lock'
    if guard.is_symlink():raise RuntimeError('verrou inattendu')
    with guard.open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if any((ROOT/n).exists() for n in ('original','runtime-state.json')):raise RuntimeError('récupération du portage local en attente')
        seen=None;first=time.monotonic();attempted=set();warned=waiting=stranger=None
        log('attente du vrai Synapse officiel; ne lance aucun Razer')
        while not STOP:
            snapshot=processes()
            if snapshot is None:
                # Keep attempted: a slow ps must not start the same process twice.
                seen=None
                if not args.watch and time.monotonic()-first>args.wait:raise RuntimeError('AppEngine non vérifiable; aucun lancement')
                time.sleep(2)
                continue
            good,other=snapshot
            owner=main_instance() if good and not other else None
            pid=owner if owner in good else good[0] if good else None
            if pid is not None and not other and pid not in attempted:
                if owner!=pid:
                    # Synapse opens slowly after a Mac restart: its 7 s only start once it is the main instance.
                    seen=None
                    if waiting is None or waiting[0]!=pid:waiting=(pid,time.monotonic(),False);log('Synapse démarre; attente qu’il devienne l’instance principale')
                    elif not waiting[2] and time.monotonic()-waiting[1]>300:waiting=(pid,waiting[1],True);log('ATTENTION: Synapse n’est toujours pas l’instance principale après 5 min; quitter complètement Razer, puis ouvrir Synapse')
                elif not seen or seen[0]!=pid:seen=(pid,time.monotonic())
                elif time.monotonic()-seen[1]>=7:
                    attempted.add(pid)
                    try:ok=initialise(pid,data,args.open_chroma_after_ready)
                    except Exception as e:log('REFUS: '+str(e));ok=False
                    if not args.watch:
                        if not ok and not STOP:raise RuntimeError('initialisation locale non validée')
                        return
                    seen=None
            else:
                seen=None
                # Engine started by Chroma: ready was reached twice on 2026-12-28
                # but Studio never showed the keyboard, so do not pretend.
                if good or len(other)!=1:stranger=None
                elif not stranger or stranger[0]!=other[0]:stranger=(other[0],time.monotonic())
                if stranger and warned!=stranger[0] and time.monotonic()-stranger[1]>=SETTLE:
                    warned=stranger[0]
                    log('moteur Razer ouvert sans Synapse (par Chroma ?): quitter complètement Razer, puis ouvrir Synapse en premier')
                if not args.watch and time.monotonic()-first>args.wait:raise RuntimeError('Synapse classique absent ou processus concurrent')
            # Bound memory when old processes are gone.
            attempted.intersection_update(set(good))
            time.sleep(1)
if __name__=='__main__':
    os.umask(0o077)
    for x in (signal.SIGTERM,signal.SIGINT,signal.SIGHUP):signal.signal(x,stop)
    try:main()
    except Exception as e:log('STOP: '+str(e));raise SystemExit(1)

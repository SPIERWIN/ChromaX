#!/usr/bin/env python3
"""Offline unit tests; no AppEngine, native API or real HID invoked."""
import itertools, re, socket, subprocess, sys, tempfile, threading, time, unittest
from http.client import HTTPConnection
from http.server import HTTPServer
from pathlib import Path
from unittest.mock import patch
import runtime
from runtime import Session, parse_processes, HASHES
P='/synapse/products/542/mw/'
def fixture():
    data={n:b'x' for n in HASHES}
    data.update({'landing.html':b'html','landing.mjs':b"const cycle='"+runtime.CYCLE_MARK+b"'"})
    return data
class Test(unittest.TestCase):
    def test_parser(self):
        e='/Users/demo/Library/Razer/RazerAppEngine/Razer.app/Contents/MacOS/Razer'
        base=f'111 {e} --url-params=apps=synapse --application-host=apps-mac.razer.com'
        self.assertEqual(parse_processes(base,e),([111],[]))
        self.assertEqual(parse_processes(base.replace('apps-mac.razer.com','localhost:57757'),e),([],[111]))
        self.assertEqual(parse_processes(base+' --exit-application',e),([],[111]))
        self.assertEqual(parse_processes(base+' --application-host=localhost',e),([],[111]))
        self.assertEqual(parse_processes(base.replace('apps=synapse','apps=chroma-app'),e),([],[111]))
        self.assertEqual(parse_processes(base+'\n112 '+e,e),([111],[112]))
        # Chroma beside Synapse only hands over to it.
        chroma=base.replace('111','113').replace('apps=synapse','apps=chroma-app')
        self.assertEqual(parse_processes(base+'\n'+chroma,e),([111],[]))
        self.assertEqual(parse_processes(base+'\n'+chroma+' --exit-application',e),([111],[113]))
        # Form seen when Razer opens by itself at login.
        login=base.replace('apps=synapse','apps=synapse,chroma-app --launch-force-hidden=synapse,chroma-app')
        self.assertEqual(parse_processes(login,e),([111],[]))
        # Reopened by macOS, without any argument: only Razer's own log tells what it opened.
        self.assertEqual(parse_processes('111 '+e,e),([],[111]))
        self.assertEqual(parse_processes('111 '+e,e,lambda pid:pid==111),([111],[]))
        self.assertEqual(parse_processes('111 '+e+' --exit-application',e,lambda _:True),([],[111]))
    def test_reopened_by_macos(self):
        line='[2026/12/30 11:17:4%d.805] info: %s\n'
        said=lambda pid,apps:line%(8,'process.pid:%d'%pid)+line%(8,'cmdArgs {}')+(line%(9,'razerAppsCmdline: [ %s ]'%', '.join(map(repr,apps))) if apps is not None else '')
        self.assertEqual(runtime.opened_by(said(554,['synapse','chroma-app']),554),['synapse','chroma-app'])
        self.assertIsNone(runtime.opened_by(said(554,None),554));self.assertIsNone(runtime.opened_by(said(5540,['synapse']),554))
        self.assertIsNone(runtime.opened_by(said(554,None)+said(99,['synapse']),554))  # Said by another Razer.
        self.assertEqual(runtime.opened_by(said(554,['synapse'])+said(554,['chroma-app']),554),['chroma-app'])  # Same number, later.
        with tempfile.TemporaryDirectory() as d,patch.multiple(runtime,LOGS=Path(d),KNOWN={}),patch.object(runtime,'main_instance',return_value=554) as main:
            self.assertFalse(runtime.restored(554))
            log=Path(d)/'main.log';log.write_text(said(554,None));self.assertFalse(runtime.restored(554))
            log.write_text(said(554,['synapse','chroma-app']));main.return_value=None;self.assertFalse(runtime.restored(554))
            main.return_value=554;self.assertTrue(runtime.restored(554))
            log.unlink();self.assertTrue(runtime.restored(554))  # Kept once known.
            log.write_text(said(700,['chroma-app']));main.return_value=700;self.assertFalse(runtime.restored(700))
    def test_slow_ps_is_unknown_not_empty(self):
        slow=subprocess.TimeoutExpired('/bin/ps',5,output=b'111 partial')
        with patch.object(runtime.subprocess,'run',side_effect=slow),patch.object(runtime,'log'):
            self.assertIsNone(runtime.processes())
    def test_watch_survives_slow_ps_without_second_start(self):
        # Each observation is 8 s apart; an unknown one restarts the 7 s stability wait.
        seen=[([1],[]),None,([1],[]),([1],[]),None,([1],[]),([1],[]),([],[]),([2],[]),([2],[])]
        started=[];clock=itertools.count(0,8)
        def observe():
            if len(seen)==1:runtime.STOP=True
            return seen.pop(0)
        with tempfile.TemporaryDirectory() as d,patch.multiple(runtime,STOP=False,ROOT=Path(d),check_engine=lambda:None,
            main_instance=lambda:1 if len(seen)>1 else 2,assets=lambda _:{},processes=observe,log=lambda _:None,initialise=lambda pid,*_:started.append((pid,len(seen))) or True),\
            patch.object(sys,'argv',['runtime.py','--watch']),patch.object(runtime.time,'sleep'),\
            patch.object(runtime.time,'monotonic',side_effect=lambda:next(clock)):
            runtime.main()
        self.assertEqual(started,[(1,6),(2,0)])
    def test_waits_for_synapse_to_hold_the_lock(self):
        # Mac restart of 2026-12-29: Synapse was listed long before it became the main instance.
        owners=[None,None,99,1,1,1];started=[];logs=[];clock=itertools.count(0,8)
        def observe():
            if len(owners)==1:runtime.STOP=True
            return [1],[]
        with tempfile.TemporaryDirectory() as d,patch.multiple(runtime,STOP=False,ROOT=Path(d),check_engine=lambda:None,
            assets=lambda _:{},processes=observe,main_instance=lambda:owners.pop(0),log=logs.append,initialise=lambda pid,*_:started.append(len(owners)) or True),\
            patch.object(sys,'argv',['runtime.py','--watch']),patch.object(runtime.time,'sleep'),\
            patch.object(runtime.time,'monotonic',side_effect=lambda:next(clock)):
            runtime.main()
        self.assertEqual(started,[1]);self.assertEqual(sum('Synapse démarre' in x for x in logs),1)
    def test_synapse_opened_twice(self):
        # 2026-12-30: the second launch lasted a minute, and the helper waited for its end.
        seen=[([2,1],[]),([2,1],[]),([2,1],[]),([1],[]),([1],[])];started=[];clock=itertools.count(0,8)
        def observe():
            if len(seen)==1:runtime.STOP=True
            return seen.pop(0)
        with tempfile.TemporaryDirectory() as d,patch.multiple(runtime,STOP=False,ROOT=Path(d),check_engine=lambda:None,
            assets=lambda _:{},processes=observe,main_instance=lambda:1,log=lambda _:None,initialise=lambda pid,*_:started.append((pid,len(seen))) or True),\
            patch.object(sys,'argv',['runtime.py','--watch']),patch.object(runtime.time,'sleep'),\
            patch.object(runtime.time,'monotonic',side_effect=lambda:next(clock)):
            runtime.main()
        self.assertEqual(started,[(1,3)])
    def test_main_instance(self):
        with tempfile.TemporaryDirectory() as d,patch.object(runtime,'INSTANCE',Path(d)/'SingletonLock'):
            self.assertIsNone(runtime.main_instance())
            for target,pid in (('mon-mac.local-1574',1574),('sans numéro',None)):
                runtime.INSTANCE.symlink_to(target);self.assertEqual(runtime.main_instance(),pid);runtime.INSTANCE.unlink()
    def test_engine_started_by_chroma_is_reported_once(self):
        seen=[([],[4]),([],[]),([],[5]),([],[5]),([],[5]),([],[]),([],[6]),([],[6])];logs=[];clock=itertools.count(0,31)
        def observe():
            if len(seen)==1:runtime.STOP=True
            return seen.pop(0)
        with tempfile.TemporaryDirectory() as d,patch.multiple(runtime,STOP=False,ROOT=Path(d),check_engine=lambda:None,
            assets=lambda _:{},processes=observe,log=logs.append,initialise=lambda *_:self.fail('must not start')),\
            patch.object(sys,'argv',['runtime.py','--watch']),patch.object(runtime.time,'sleep'),\
            patch.object(runtime.time,'monotonic',side_effect=lambda:next(clock)):
            runtime.main()
        self.assertEqual(sum('ouvrir Synapse en premier' in line for line in logs),2)
    def test_routes(self):
        s=Session(123,fixture(),valid=lambda pid:True);srv=HTTPServer(('127.0.0.1',0),s.handler())
        t=threading.Thread(target=srv.serve_forever,daemon=True);t.start()
        p=P;q='?cycle='+s.cycle
        def get(path,host='localhost:3000',**kwargs):
            c=HTTPConnection('127.0.0.1',srv.server_port,timeout=2)
            c.request('GET',path,headers={'Host':host,**kwargs})
            r=c.getresponse();r.read();status=r.status;c.close();return status
        try:
            self.assertEqual(get('/'),200)
            self.assertEqual(get('/',host='evil.example'),403)
            self.assertEqual(get('/status/real-542-hid2-confirmed'+q,Origin='https://evil.example'),403)
            self.assertEqual(get('/status/real-542-hid2-confirmed'+q,**{'Sec-Fetch-Site':'cross-site'}),403)
            self.assertEqual(get(p+'permit-open.txt'),404)
            # A page without the current cycle is refused and leaves no trace.
            for stale in ('','?cycle=','?cycle=0','?cycle='+Session(123,{}).cycle,q+'&cycle=0'):
                self.assertEqual(get('/status/real-542-hid2-confirmed'+stale),410)
                self.assertEqual(get('/proceed.txt'+stale),410)
            self.assertEqual(s.status,set())
            self.assertEqual(get('/proceed.txt'+q),404)
            self.assertEqual(get('/status/real-542-hid2-confirmed'+q),200)
            # Confirmed keyboard, launch not validated yet: nothing opens.
            self.assertEqual(get('/proceed.txt'+q),404)
            self.assertEqual(get(p+'permit-open.txt'),404)
            self.assertFalse(s.granted)
            s.validated=True
            self.assertEqual(get('/proceed.txt'+q),200)
            self.assertTrue(s.granted)
            self.assertEqual(get(p+'model.json'),200)
            self.assertEqual(get(p+'../secret'),404)
            self.assertEqual(get('/api/emily/7/user/get'),404)
            self.assertEqual(get(p+'permit-open.txt'),200)
            self.assertEqual(get(p+'permit-open.txt'),404)
            self.assertEqual(get(p+'result-runtime-driver-initialized.txt'),200)
            s.stopping=True
            self.assertEqual(get('/control-stop.txt'),200)
            self.assertEqual(get('/proceed.txt'+q),404)
            self.assertEqual(get('/status/module-stopped'),200)
        finally:srv.shutdown();srv.server_close();t.join()
    def test_landing_outlasts_helper(self):
        source=(runtime.BASE/'landing.mjs').read_bytes()
        self.assertEqual(source.count(runtime.CYCLE_MARK),1)
        limit=int(re.search(rb'Date\.now\(\)\+(\d+)',source)[1])/1000
        self.assertGreater(limit,runtime.LAUNCH_TIMEOUT+runtime.READY_TIMEOUT)
        self.assertGreater(runtime.LAUNCH_TIMEOUT,61)

class Child:
    """Launcher double: exits with rc after a delay, or never when delay is None."""
    def __init__(self,delay=0,rc=0):
        self.end=None if delay is None else time.monotonic()+delay;self.rc=rc;self.ended=False
    def terminate(self):self.ended=True
    def poll(self):return self.rc if self.end is not None and time.monotonic()>=self.end else None
class Page(threading.Thread):
    """Local page double, over real HTTP on the helper's port."""
    def __init__(self,port,act):
        super().__init__(daemon=True);self.port=port;self.act=act;self.trace=[];self.start()
    def get(self,path):
        c=HTTPConnection('127.0.0.1',self.port,timeout=2)
        try:
            c.request('GET',path,headers={'Host':'localhost:3000'})
            r=c.getresponse();body=r.read()
            self.trace.append((path.split('?')[0],r.status))
            return r.status,body
        except OSError:return 0,b''
        finally:c.close()
    def run(self):
        self.get('/');self.query='?cycle='+self.get('/landing.mjs')[1].decode().split("'")[1]
        self.act(self)
    def confirm(self):return self.get('/status/real-542-hid2-confirmed'+self.query)[0]
    def proceed(self):return self.get('/proceed.txt'+self.query)[0]
    def until_go(self):
        self.confirm();end=time.monotonic()+5
        while time.monotonic()<end:
            status=self.proceed()
            if status!=404:return status
            time.sleep(.02)
    def open(self):self.get(P+'permit-open.txt')
    def ready(self):self.open();self.get(P+runtime.READY)
    def stopped(self):
        while self.get('/control-stop.txt')[0]==404:time.sleep(.02)
        self.get('/status/module-stopped')

class StartTest(unittest.TestCase):
    """Whole start with doubles and shortened delays; loopback only."""
    PID=4242
    def setUp(self):
        with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
        self.engine=True;self.launches=[];self.pages=[];self.logs=[];self.steps=[]
        self.port=port;self.others=[]
        for name,value in dict(PORT=port,STOP=False,LAUNCH_TIMEOUT=1.5,READY_TIMEOUT=.7,RETRY_DELAY=.05,POLL=.02,
            alive=lambda pid:self.engine,main_instance=lambda:self.PID,processes=lambda:([self.PID],list(self.others)),
            native_launch=self.launch,log=self.logs.append).items():
            p=patch.object(runtime,name,value);p.start();self.addCleanup(p.stop)
    def launch(self,app):
        self.launches.append(app)
        child,act=self.steps.pop(0)
        if act:self.pages.append(Page(self.port,act))
        return child() if callable(child) else child
    def start(self,*steps,chroma=False):
        self.steps=list(steps)
        return runtime.initialise(self.PID,fixture(),chroma)
    def happy(self,page):
        if page.until_go()==200:
            page.ready()
            while not self.logged('PRET'):time.sleep(.02)
            runtime.STOP=True;page.stopped()
    def logged(self,text):return any(text in line for line in self.logs)
    def test_slow_launch_early_request(self):
        # Issue 18: the request comes before validation, is refused, then resumes.
        self.assertTrue(self.start((lambda:Child(.6),self.happy)))
        self.pages[0].join(5)
        answers=[code for path,code in self.pages[0].trace if path=='/proceed.txt']
        self.assertGreater(answers.count(404),1)
        self.assertEqual((answers[-1],answers.count(200)),(200,1))
        self.assertEqual(self.launches,['jstestrzdevice-tab'])
        self.assertTrue(self.logged('page locale demandée -'))
    def test_request_after_validation(self):
        def late(page):time.sleep(.4);self.happy(page)
        self.assertTrue(self.start((Child(),late)))
        self.assertEqual(len(self.launches),1)
        self.assertTrue(self.logged('page locale demandée +'))
    def test_nothing_opens_before_validation(self):
        seen=[]
        def eager(page):
            page.confirm();seen.append(page.proceed())
            seen.extend(page.get(P+n)[0] for n in ('index.html','permit-open.txt',runtime.READY))
        with self.assertRaisesRegex(RuntimeError,'ne quitte pas'):
            self.start((lambda:Child(None),eager))
        self.assertEqual(seen,[404]*4)
        # The launcher is still there: no kill, no second launch.
        self.assertEqual(len(self.launches),1)
    def test_retry_succeeds(self):
        self.assertTrue(self.start((Child(),None),(Child(),self.happy)))
        self.assertEqual(len(self.launches),2)
        self.assertTrue(self.logged('page locale jamais chargée'))
    def test_retry_after_failed_launch(self):
        self.assertTrue(self.start((Child(rc=1),None),(Child(),self.happy)))
        self.assertEqual(len(self.launches),2)
    def test_retry_is_bounded(self):
        with self.assertRaisesRegex(RuntimeError,'cycles épuisés'):
            self.start(*[(Child(),None)]*5)
        self.assertEqual(len(self.launches),runtime.MAX_CYCLES)
    def test_old_page_cannot_act_on_next_cycle(self):
        answers=[]
        def old(page):
            page.confirm()
            while len(self.launches)<2:time.sleep(.02)
            answers.extend((page.confirm(),page.proceed()))
        # The old page confirms the keyboard but never asks to proceed in cycle 1.
        with self.assertRaisesRegex(RuntimeError,'page locale jamais chargée'):
            self.start((Child(),old),(Child(),lambda page:None))
        self.pages[0].join(5)
        self.assertEqual(answers,[410,410])
        self.assertTrue(self.logged('clavier confirmé, page sans reprise'))
    def test_no_retry_once_granted(self):
        with self.assertRaisesRegex(RuntimeError,'aucun autre lancement'):
            self.start((Child(),lambda page:page.until_go()))
        self.assertEqual(len(self.launches),1)
    def test_no_retry_once_hid_opened(self):
        def half(page):page.until_go();page.open();page.stopped()
        with self.assertRaisesRegex(RuntimeError,'HID ouvert.*aucun autre lancement'):
            self.start((Child(),half))
        self.assertEqual(len(self.launches),1)
    def test_no_retry_after_refusal(self):
        for name in sorted(runtime.REFUSALS):
            for delay in (0,None):
                with self.subTest(name=name,delay=delay):
                    self.launches.clear()
                    self.assertFalse(self.start((lambda:Child(delay),lambda page:page.get('/status/'+name+page.query))))
                    self.assertEqual(len(self.launches),1)
    def test_no_launch_beside_another_engine(self):
        self.others=[7]
        with self.assertRaisesRegex(RuntimeError,'a changé'):self.start()
        self.assertEqual(self.launches,[])
    def test_no_launch_before_synapse_is_the_main_instance(self):
        with patch.object(runtime,'main_instance',return_value=99):
            with self.assertRaisesRegex(RuntimeError,'instance principale'):self.start()
        self.assertEqual(self.launches,[])
    def test_other_launcher_during_hand_over(self):
        # Opening Chroma or Synapse meanwhile adds a short-lived second process.
        answers=[([self.PID],[]),([self.PID],[7])]
        with patch.object(runtime,'processes',side_effect=lambda:answers.pop(0)):
            self.assertTrue(self.start((Child(),self.happy)))
        with patch.object(runtime,'processes',return_value=([self.PID],[7])):
            with self.assertRaisesRegex(RuntimeError,'a changé'):self.start()
        self.assertEqual(len(self.launches),1)
    def test_slow_process_list(self):
        answers=[None,None,([self.PID],[]),None,([self.PID],[])]
        with patch.object(runtime,'processes',side_effect=lambda:answers.pop(0)),patch.object(runtime,'pause'):
            self.assertTrue(self.start((Child(),self.happy)))
        self.assertEqual(answers,[])
        with patch.object(runtime,'processes',return_value=None),patch.object(runtime,'pause'):
            with self.assertRaisesRegex(RuntimeError,'invérifiable'):self.start()
        self.assertEqual(len(self.launches),1)
    def test_second_synapse_during_the_launch(self):
        with patch.object(runtime,'processes',return_value=([self.PID,7],[])):self.assertTrue(self.start((Child(),self.happy)))
    def test_launch_never_takes_the_place_of_a_synapse_that_was_quit(self):
        child=Child(None)
        def begun():threading.Timer(.2,lambda:setattr(self,'engine',False)).start();return child
        self.assertFalse(self.start((begun,None)));self.assertTrue(child.ended)
        child=Child(None);self.engine=True
        def stopped():threading.Timer(.2,lambda:setattr(runtime,'STOP',True)).start();return child
        self.assertFalse(self.start((stopped,None)));self.assertFalse(child.ended)
    def test_stop_and_engine_exit(self):
        def stop():runtime.STOP=True
        def leave():self.engine=False
        for cancel in (stop,leave):
            for child,delay in ((lambda:Child(None),.2),(Child,.2),(lambda:Child(rc=1),0)):
                with self.subTest(cancel=cancel.__name__,delay=delay):
                    runtime.STOP=False;self.engine=True;self.launches.clear()
                    timer=threading.Timer(delay,cancel)
                    def begun():timer.start();return child()
                    begin=time.monotonic()
                    with patch.object(runtime,'RETRY_DELAY',1),patch.object(runtime,'READY_TIMEOUT',5):
                        self.assertFalse(self.start((begun,None)))
                    self.assertLess(time.monotonic()-begin,3)
                    self.assertEqual(len(self.launches),1)
                    timer.join()
                    with socket.socket() as s:self.assertNotEqual(s.connect_ex(('127.0.0.1',self.port)),0)
    def test_chroma_only_after_ready(self):
        def opened(page):
            page.until_go();page.ready()
            while len(self.launches)<2:time.sleep(.02)
            runtime.STOP=True;page.stopped()
        self.assertTrue(self.start((Child(),opened),(Child(),None),chroma=True))
        self.assertEqual(self.launches,['jstestrzdevice-tab','chroma-app'])
    def test_silent_connection_does_not_block(self):
        # Browsers may open a spare connection and send nothing on it.
        s=Session(1,fixture(),valid=lambda pid:True);H=s.handler();self.assertEqual(H.timeout,5)
        H.timeout=.2
        srv=HTTPServer(('127.0.0.1',0),H)
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        try:
            with socket.create_connection(('127.0.0.1',srv.server_port)):
                time.sleep(.05)
                c=HTTPConnection('127.0.0.1',srv.server_port,timeout=2)
                c.request('GET','/',headers={'Host':'localhost:3000'})
                self.assertEqual(c.getresponse().status,200);c.close()
        finally:srv.shutdown();srv.server_close()
if __name__=='__main__':unittest.main()

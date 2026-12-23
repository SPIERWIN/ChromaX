#!/usr/bin/env python3
"""Offline unit tests; no AppEngine, native API or real HID invoked."""
import threading, unittest
from http.client import HTTPConnection
from http.server import HTTPServer
from runtime import Session, parse_processes, HASHES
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
    def test_routes(self):
        data={n:b'x' for n in HASHES};data.update({'landing.html':b'html','landing.mjs':b'js'})
        s=Session(123,data,valid=lambda pid:True);srv=HTTPServer(('127.0.0.1',0),s.handler())
        t=threading.Thread(target=srv.serve_forever,daemon=True);t.start()
        p='/synapse/products/542/mw/'
        def get(path,host='localhost:3000',**kwargs):
            c=HTTPConnection('127.0.0.1',srv.server_port,timeout=2)
            c.request('GET',path,headers={'Host':host,**kwargs})
            r=c.getresponse();r.read();status=r.status;c.close();return status
        try:
            self.assertEqual(get('/'),200)
            self.assertEqual(get('/',host='evil.example'),403)
            self.assertEqual(get('/status/real-542-hid2-confirmed',Origin='https://evil.example'),403)
            self.assertEqual(get('/status/real-542-hid2-confirmed',**{'Sec-Fetch-Site':'cross-site'}),403)
            self.assertEqual(get(p+'permit-open.txt'),404)
            self.assertEqual(get('/proceed.txt'),404)
            self.assertEqual(get('/status/real-542-hid2-confirmed'),200)
            self.assertEqual(get('/proceed.txt'),200)
            self.assertEqual(get(p+'model.json'),200)
            self.assertEqual(get(p+'../secret'),404)
            self.assertEqual(get('/api/emily/7/user/get'),404)
            self.assertEqual(get(p+'permit-open.txt'),200)
            self.assertEqual(get(p+'permit-open.txt'),404)
            self.assertEqual(get(p+'result-runtime-driver-initialized.txt'),200)
            s.stopping=True
            self.assertEqual(get('/control-stop.txt'),200)
            self.assertEqual(get('/proceed.txt'),404)
            self.assertEqual(get('/status/module-stopped'),200)
        finally:srv.shutdown();srv.server_close();t.join()
if __name__=='__main__':unittest.main()

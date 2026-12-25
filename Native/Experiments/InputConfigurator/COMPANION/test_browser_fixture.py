# SPDX-License-Identifier: GPL-3.0-or-later
"""Chromium-only local presentation test. Exact page CSP is unchanged.
The WebKit message handler is a strict fixture-replay test double; never Razer."""
import json, hashlib, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
pagefile=Path(sys.argv[1]).resolve()
replies=Path(sys.argv[2]).resolve()
out=Path(sys.argv[3]).resolve()
assert hashlib.sha256(pagefile.read_bytes()).hexdigest()=='a26cbab85893a6847d4fd6d93dc174c89c56903bcd47ac878835a5134a14c837'
rows=json.loads(replies.read_text())
assert len(rows)==6 and all(row['response']['startup']['evidence']=='fixture-only' for row in rows)
script="""(() => {
 const rows = __ROWS__;
 let cursor = 0;
 window.__fixtureAudit = [];
 window.__fixtureForceClosed = false;
 Object.defineProperty(window,'webkit',{value:{messageHandlers:{chromaxFixture:{postMessage: async(raw)=>{
   const req=JSON.parse(raw), row=rows[cursor];
   window.__fixtureAudit.push(req);
   if(window.__fixtureForceClosed) throw Error('CLOSED');
   if(!row || JSON.stringify(req)!==JSON.stringify(row.request)) throw Error('TRANSPORT_REFUSED');
   cursor++;
   return JSON.stringify(row.response);
 }}}},configurable:false});
})();""".replace('__ROWS__',json.dumps(rows,ensure_ascii=True,separators=(',',':')))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,chromium_sandbox=True,
                           args=['--disable-background-networking'])
 try:
  context=browser.new_context(offline=True,viewport={'width':1200,'height':1000})
  context.route('http://**/*',lambda route:route.abort())
  context.route('https://**/*',lambda route:route.abort())
  context.add_init_script(script=script)
  page=context.new_page()
  errors=[];requests=[]
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.on('request',lambda req:requests.append(req.url))
  page.goto(pagefile.as_uri(),wait_until='load')
  def state(value):
   page.locator(f'#status-panel[data-state="{value}"]').wait_for(timeout=10000)
  def summary():
   return page.locator('#companion-overview dd').all_text_contents()
  state('native')
  assert len(summary())==4
  assert 'état courant non observé' in summary()[0] and 'non raccordées' in summary()[1]
  assert 'Configurateur natif indisponible' in summary()[2]
  assert page.locator('#canvas g').count()==0
  page.screenshot(path=str(out/'01-native-sentinel.png'),full_page=True)
  page.locator('#open-local').click()
  state('ready')
  assert page.locator('#canvas g').count()==105
  assert 'aucune affectation physique' in summary()[2] and 'non attestées' in summary()[3]
  assert page.locator('#canvas title').count()==105
  page.screenshot(path=str(out/'02-ready-fixture.png'),full_page=True)
  page.locator('[data-position="synthetic-cell-1"]').click()
  page.locator('#source-list button[aria-pressed="true"]').wait_for(timeout=10000)
  assert 'aucune frappe observée' in page.locator('#event').inner_text()
  page.locator('#deselect').click()
  state('waiting')
  assert page.locator('#canvas g').count()==0 and 'En attente' in summary()[2]
  page.evaluate('window.__fixtureForceClosed = true')
  page.locator('#native').click()
  state('disconnected')
  assert 'interrompue' in summary()[2] and page.locator('#canvas g').count()==0
  assert len(page.evaluate('window.__fixtureAudit'))==7
  assert not errors, errors
  assert all(not url.startswith(('http:','https:')) for url in requests),requests
  page.screenshot(path=str(out/'03-closed-fixture.png'),full_page=True)
  print(json.dumps({'verdict':'PASS_CHROMIUM_FIXTURE_REPLAY','browser':browser.version,'readyCells':105,'states':['native','ready','waiting','disconnected'],'physicalInput':False,'nativeEffect':False,'requests':len(requests),'pageErrors':len(errors),'fixtureMessages':7}))
 finally:
  browser.close()

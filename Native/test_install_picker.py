"""Synthetic filesystem/CLI tests; no launchctl, network, real profiles or HID."""
from pathlib import Path
import tempfile, subprocess, sys, json, shutil
import install_picker as m
with tempfile.TemporaryDirectory() as raw:
 root=Path(raw)
 m.require_darwin=lambda:None
 m.check_closed=lambda:None
 m.confirm=lambda q:True
 target=root/'example'
 m.stage_new(target,lambda p:(p/'fixture.txt').write_text('fixture'))
 assert (target/'fixture.txt').read_text()=='fixture'
 try:m.stage_new(target,lambda p:None);raise AssertionError('overwrite allowed')
 except RuntimeError as e:assert 'existe déjà' in str(e)
 bad=root/'bad'
 def fail(stage):
  (stage/'fixture').write_text('incomplete')
  raise RuntimeError('synthetic failure')
 try:m.stage_new(bad,fail);raise AssertionError('failure ignored')
 except RuntimeError:assert not bad.exists()
 m.DEST=root/'stable';m.DEST.mkdir()
 source=m.DEST/'experiments/cache-trial/studio-guest'
 for rel in ('Apps','Default/Local Storage','Default/Service Worker'):
  p=source/rel;p.mkdir(parents=True,exist_ok=True);(p/'fixture').write_text('local-only')
 (source/'appSetting.json').write_text(json.dumps({'defaultLaunchVars':{'applicationHost':'localhost:57759'}}))
 (source/'Default/Cookies').write_text('fake-secret-not-copied')
 (source/'Default/IndexedDB').mkdir()
 (source/'Default/IndexedDB/fixture').write_text('fake-account-not-copied')
 m.prepare_aio()
 seed=m.DEST/'experiments/aio-seed'
 assert (seed/'Default/Local Storage/fixture').is_file()
 assert not (seed/'Default/Cookies').exists() and not (seed/'Default/IndexedDB').exists()
 assert json.loads((seed/'appSetting.json').read_text())['defaultLaunchVars']['applicationHost']=='localhost:57759'
 shutil.rmtree(seed)
 (source/'appSetting.json').write_text(json.dumps({'defaultLaunchVars':{'applicationHost':'apps-mac.razer.com'}}))
 try:m.prepare_aio();raise AssertionError('origin mismatch accepted')
 except RuntimeError as e:assert 'Origine' in str(e)
 for i in m.CHOICES:
  subprocess.run([sys.executable,str(m.ROOT/'install_picker.py'),'--plan',i],check=True,capture_output=True)
 print('PASS: staging and atomic failure, existing destination refusal, guest-only AIO allowlist, production origin refusal and every menu plan')

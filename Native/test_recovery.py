"""Offline synthetic tests; do not touch the real Razer installation."""
import tempfile, pathlib, json, runtime
P=pathlib.Path
with tempfile.TemporaryDirectory() as d:
 root=P(d); runtime.BASE=root; runtime.DATA=root/'data'; runtime.ORIGINAL=root/'original'; runtime.GUEST=root/'studio-guest';runtime.STATE=root/'state.json';runtime.PREF=root/'prefs';runtime.PREF_SAVE=root/'pref-save';runtime.procs=lambda:[]
 runtime.DATA.mkdir()
 (runtime.DATA/'personal.txt').write_text('fixture only')
 for name in ('Common/RzLightingEngineApi_4.0.56.dylib','Common/lighting_driver_1.9.11.dylib','ChromaApp/libChromaStudioNative_v0.0.4.dylib'):
  p=runtime.DATA/'Apps'/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text('fixture only')
 fp=runtime.fingerprint(runtime.DATA)
 runtime.prepare()
 assert runtime.fingerprint(runtime.ORIGINAL)==fp and not (runtime.DATA/'personal.txt').exists()
 (runtime.DATA/'my-scene').write_text('saved')
 runtime.recover()
 assert runtime.fingerprint(runtime.DATA)==fp and (runtime.GUEST/'my-scene').read_text()=='saved'
 runtime.prepare()
 (runtime.ORIGINAL/'personal.txt').write_text('unexpected change')
 try:runtime.recover();raise AssertionError('modified original was accepted')
 except RuntimeError as e:assert 'verification failed' in str(e)
 assert runtime.ORIGINAL.exists() and runtime.DATA.exists() and runtime.STATE.exists()
 (runtime.ORIGINAL/'personal.txt').write_text('fixture only')
 runtime.recover()
 assert runtime.fingerprint(runtime.DATA)==fp
 # Simulate interruption between moves: original preserved, guest not yet activated.
 runtime.atomic_json(runtime.STATE,{'original':fp,'version':1});runtime.DATA.rename(runtime.ORIGINAL)
 runtime.recover();assert runtime.fingerprint(runtime.DATA)==fp and runtime.GUEST.exists()
 (runtime.DATA/'Default').mkdir()
 (runtime.DATA/'Default/SingletonLock').symlink_to('fixture-lock-target')
 linkfp=runtime.fingerprint(runtime.DATA)
 assert linkfp['entries']>fp['entries']
 (runtime.DATA/'unexpected').symlink_to('fixture-target')
 try:runtime.fingerprint(runtime.DATA);raise AssertionError('unexpected link accepted')
 except RuntimeError as e:assert 'symbolic link' in str(e)
 print('PASS: original/guest restore, scene persistence, corruption refusal, interrupted startup recovery')

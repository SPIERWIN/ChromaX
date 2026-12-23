"""Read-only route test with an already installed public bank; does not launch Razer."""
from pathlib import Path
import tempfile, shutil, sys, json
from hashlib import sha256
import runtime_cache as trial
stable=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path.home()/'Library/Application Support/OrnataChroma'
trial.STABLE=stable
sys.path.insert(0,str(stable))
source=Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    trial.BASE=Path(d)
    for name in ('seed-original.js','register-cache.js','sw.js'):
        shutil.copyfile(source/name,trial.BASE/name)
    shutil.copyfile(source/'seed-original.js',trial.BASE/'ornata-aio-test.js')
    files=trial.routes()
    for name in ('AvailableDevices','UnavailableDevices'):
        uri=f'/synapse/dashboard/{name}.json'
        assert files[uri].read_bytes()==(stable/'public'/uri[1:]).read_bytes()
    assert b'/background-manager/ornata-aio-test.js' in files['/background-manager/index.html']
    assert b'./register-cache.js' in files[trial.PREFIX+'index.html']
    names=['index.html','product.mjs','layout.mjs','hid.mjs','fr.json','model.json','manifest.json','register-cache.js','lighting-manifests/DeviceManifest_542_0.json']
    # The lighting manifest may be served at its official global route; the product-scoped
    # route must exist for all cache entries. Check the actual route, not a guessed alias.
    for name in names:assert trial.PREFIX+name in files,name
    (trial.BASE/'cache-only.flag').touch()
    cache=trial.routes()
    assert all(trial.PREFIX+n not in cache for n in names)
    assert trial.PREFIX+'sw.js' in cache
    assert all(cache[uri]==files[uri] for uri in ('/synapse/dashboard/AvailableDevices.json','/synapse/dashboard/UnavailableDevices.json'))
    print('PASS: unchanged vendor catalogs, nine cache module routes, scoped worker, no hardware or profile access')

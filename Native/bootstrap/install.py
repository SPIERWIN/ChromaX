#!/usr/bin/env python3
"""Download exact public resources into a new staging directory; never launch Chroma."""
from pathlib import Path
import argparse, hashlib, json, shutil, tempfile, urllib.request, urllib.parse, concurrent.futures
P=Path(__file__).resolve().parent
def sha(data): return hashlib.sha256(data).hexdigest()
def fail(message): raise RuntimeError(message)
def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('destination',type=Path,help='new directory, outside installed Razer files')
 parser.add_argument('--fixture',type=Path,help='offline reprise directory, including two pristine original files')
 ns=parser.parse_args()
 dest=ns.destination.resolve()
 if dest.exists(): fail('destination must not exist')
 origin='https://apps-mac.razer.com/'
 doc=json.loads((P/'resources.json').read_text())
 entries=doc['resources']
 if doc['version']!=1 or len(entries)!=1032: fail('inventory mismatch')
 class NoRedirect(urllib.request.HTTPRedirectHandler):
  def redirect_request(self,*a,**k): return None
 opener=urllib.request.build_opener(NoRedirect())
 stage=Path(tempfile.mkdtemp(prefix='.ornata-bootstrap-',dir=dest.parent))
 try:
  def fetch(row):
   rel=Path(row['path'])
   if rel.is_absolute() or '..' in rel.parts or row['url']!=origin+rel.as_posix():fail('invalid source')
   if ns.fixture:
    source=ns.fixture/'public'/rel
    if row.get('patch'):
     source=ns.fixture/('dashboard-original.html' if rel.name=='index.html' else 'EditorCanvas-original.js')
    data=source.read_bytes()
   else:
    req=urllib.request.Request(row['url'],headers={'User-Agent':'Ornata-local-bootstrap/1.0','Accept-Encoding':'identity'})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=30) as resp:
     if resp.status!=200:fail(f'HTTP {resp.status}: {rel}')
     data=resp.read(row['bytes']+1)
   if len(data)!=row['bytes'] or sha(data)!=row['sha256']:fail(f'version/hash mismatch: {rel}')
   if patch:=row.get('patch'):
    index=patch['offset'];data=data[:index]+patch['insert_ascii'].encode('ascii')+data[index:]
    if sha(data)!=patch['sha256']:fail(f'patch mismatch: {rel}')
   file=stage/'public'/rel;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(data)
  with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
   for i,_ in enumerate(pool.map(fetch,entries),1):
    if i%100==0 or i==len(entries):print(f'Ressources vérifiées : {i}/{len(entries)}',flush=True)
  custom=(P/'local-installed-resources.js').read_bytes()
  if sha(custom)!=doc['custom_sha256']:fail('custom descriptor hash')
  (stage/'public/chroma-app/dashboard/local-installed-resources.js').write_bytes(custom)
  model=stage/'public/synapse/lighting-engine/manifest/DeviceManifest_542_0.json'
  if sha(model.read_bytes())!='774c380d0edf4e11106f42e9032ef4932853d1c22d3705b47b01f7d40db75104':fail('model')
  for module in ('hid542_live','dev542'):
   m=stage/module;shutil.copytree(P.parent/module,m)
   shutil.copyfile(model,m/'model.json')
  a,b=[json.loads((stage/'public/synapse/dashboard'/f'{n}Devices.json').read_text()) for n in ('Available','Unavailable')]
  entry={'productId':542,'commercialName':'Ornata Chroma'}
  if len(a)!=33 or len(b)!=264 or b.count(entry)!=1 or any(x.get('productId')==542 for x in a):fail('catalogue')
  for name,rows in [('Available',a+[entry]),('Unavailable',[x for x in b if x!=entry])]:
   (stage/'dev542'/f'{name}Devices.json').write_text(json.dumps(rows))
  integrity={row["path"]:row.get("patch",{}).get("sha256",row["sha256"]) for row in entries}
  integrity["chroma-app/dashboard/local-installed-resources.js"]=doc["custom_sha256"]
  (stage/"assets-integrity.json").write_text(json.dumps(integrity,sort_keys=True))
  stage.rename(dest)
 except BaseException:
  shutil.rmtree(stage,ignore_errors=True);raise
 print(f'Validated {len(entries)} pinned public resources; staged {dest}. No runtime started.')
if __name__=='__main__':main()

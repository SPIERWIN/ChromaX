#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Separate experimental delta: assemble exact PR12 copy, patch ONLY disposable runner."""
import hashlib, importlib.util, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE_MANIFEST='aab233208968a054754494bc6ac9c00b505f34fb6de54d63c150a50617e1b08f'
BASE_RUNNER='93621f270ddf6316a4d55c44511a6c4f39943464cf94f62aa1167a6760313e54'
V2='1e49fe1fa087e93be617c3e3109e47a432eeee5e03693be56b01748e683a4fc9'
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def once(text,a,b):
    if text.count(a)!=1:raise ValueError('OBSERVATION_ANCHOR')
    return text.replace(a,b)
def install(host):
    runner=host/'host/runner.mjs'
    if digest(runner)!=BASE_RUNNER or digest(HERE/'key-observation.mjs')!=V2:
        raise ValueError('OBSERVATION_PIN_MISMATCH')
    text=runner.read_text()
    text="import {createKeyObservationHost} from './observation-host.mjs';\n"+text
    text=once(text,'const app=makeShowcase(refs,product.runtimeFactory);let ended=false,lastId=0;',
        'const app=makeShowcase(refs,product.runtimeFactory);const keyObservation=createKeyObservationHost();let ended=false,lastId=0;')
    text=once(text,"function send(obj){const view={...obj.view,purgeScope:'ephemeral-engine-only',durableFixtureRetained:true};",
        "function prepareView(v){return {...v,purgeScope:'ephemeral-engine-only',durableFixtureRetained:true};}\n"
        "function send(obj){const view=prepareView(obj.view);view.keyObservation=keyObservation.project(view);")
    text=once(text," if(fields(r,['version','id','operation'])&&r.operation==='close'){close(id);return;}",
        " if(fields(r,['version','id','operation'])&&r.operation==='close'){close(id);return;}\n"
        " if(fields(r,['version','id','operation','command'])&&r.operation==='observation'){"
        "const result=keyObservation.command(r.command,prepareView(app.view()));"
        "send({version:1,id,...result,view:app.view()});return;}")
    text=once(text,'function close(id){if(ended)return;ended=true;let ok=false;',
        'function close(id){if(ended)return;ended=true;keyObservation.close();let ok=false;')
    text=once(text,"rl.on('close',()=>{if(!ended){ended=true;try{if(!app.close())process.exitCode=1;}",
        "rl.on('close',()=>{if(!ended){ended=true;keyObservation.close();try{if(!app.close())process.exitCode=1;}")
    text=once(text,"process.on(sig,()=>{if(!ended){ended=true;try{if(!app.close())process.exitCode=1;}",
        "process.on(sig,()=>{if(!ended){ended=true;keyObservation.close();try{if(!app.close())process.exitCode=1;}")
    runner.write_text(text)
    for name in ('key-observation.mjs','observation-host.mjs'):shutil.copyfile(HERE/name,host/'host'/name)
def main():
    if len(sys.argv)!=2:raise ValueError('USAGE integration.py PORTAGE_COPY')
    base=Path(sys.argv[1]).resolve()
    if digest(base/'FILES.sha256')!=BASE_MANIFEST:raise ValueError('BASE_MANIFEST_MISMATCH')
    spec=importlib.util.spec_from_file_location('pr12_recipe',base/'recipe.py')
    recipe=importlib.util.module_from_spec(spec);spec.loader.exec_module(recipe)
    # The cloud node is outside the original macOS PATH. Explicitly scope the
    # exploratory child PATH to this resolved Node directory + original list.
    node=shutil.which('node')
    if not node:raise ValueError('NODE_UNAVAILABLE')
    recipe.CHILD_PATH=str(Path(node).resolve().parent)+os.pathsep+recipe.CHILD_PATH
    print(recipe.run(['python3','-I','-B',base/'audit.py']).strip())
    before=recipe.snapshot(base)
    with tempfile.TemporaryDirectory(prefix='chromax-observation-integration-') as tmp:
        work=Path(tmp)
        host=recipe.assemble(work)
        assembled_before=recipe.snapshot(host)
        install(host)
        after=recipe.snapshot(host)
        changed=sorted(k for k in set(assembled_before)|set(after) if assembled_before.get(k)!=after.get(k))
        if changed!=['host/key-observation.mjs','host/observation-host.mjs','host/runner.mjs']:
            raise ValueError('ASSEMBLY_DELTA_SCOPE')
        tests=work/'tests';tests.mkdir()
        for name in ('harness.mjs','test-portage.mjs'):shutil.copyfile(base/name,tests/name)
        shutil.copyfile(base/'sources/ERW1-130-front-review/closed.mjs',tests/'closed.mjs')
        shutil.copyfile(HERE/'test-observation-integration.mjs',tests/'test-observation-integration.mjs')
        # Exploratory independent replay: original recipe.py is unmodified and
        # retains its Node 26 floor. This separate delta may exercise Node 24;
        # that never constitutes qualification of the original PORTAGE recipe.
        version=recipe.run(['node','--version']).strip()
        print('EXPLORATORY_NODE='+version)
        print(recipe.run(['node','--test','--test-concurrency=1',
            tests/'test-portage.mjs',tests/'closed.mjs',tests/'test-observation-integration.mjs'],host=host),end='')
        if after!=recipe.snapshot(host) or before!=recipe.snapshot(base):raise ValueError('SOURCES_CHANGED')
        print(json.dumps(dict(baseUnchanged=True,assemblyUnchanged=True,
            changed=changed, runner=after['host/runner.mjs'],observation=after['host/observation-host.mjs'],
            fixture=after['host/key-observation.mjs'],node=version,nativeRun=False,visualEquivalence=False)))
if __name__=='__main__':main()

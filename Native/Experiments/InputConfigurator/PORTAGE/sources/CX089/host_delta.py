#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Applique le delta CX089 aux sources originales épinglées de l'hôte.

  transport : diagnostic du processus Node et protection SIGPIPE (adoptable seul : `transport.patch`)
  paquet    : Node sous --permission, racine cx079-cxpack-*, runner CX089
Chaque ancre doit exister exactement une fois ; toute dérive de l'original arrête le banc.
"""
import hashlib

PINS = {
    'main.swift': '9d06cfdbe493661c902d6cb7a830ad3eaaa5e429b7e841c6416e8c7c01962e7f',
    'host/runner.mjs': 'c9fae3e00b5f281833a6da36aa90f14bcf0d23cc50a1178236e12e4775245b3e',
}

TRANSPORT = [
    # stderr reste privé : seul un code Node ERR_* borné en est extrait, jamais un chemin.
    ('private let process=Process(),input=Pipe(),output=Pipe(),queue=',
     'private let process=Process(),input=Pipe(),output=Pipe(),errors=Pipe(),queue='),
    ('private var buffer=Data(),lastID=0,ended=false,closing=false,transportFailed=false\n',
     'private var buffer=Data(),lastID=0,ended=false,closing=false,transportFailed=false,replied=false\n'
     ' private let errorLock=NSLock(),errorDone=DispatchSemaphore(value:0);private var errorTail=Data()\n'),
    ('process.standardError=FileHandle.nullDevice\n   do{try process.run()}catch{try? fm.removeItem(at:root);throw error}\n',
     'process.standardError=errors\n'
     '   // Un enfant disparu doit donner EPIPE, pas tuer l\'hôte avant la purge.\n'
     '   guard fcntl(input.fileHandleForWriting.fileDescriptor,F_SETNOSIGPIPE,1)==0 else{try? fm.removeItem(at:root);throw HostError.io}\n'
     '   do{try process.run()}catch{try? fm.removeItem(at:root);throw error}\n'
     '   errors.fileHandleForReading.readabilityHandler={ [weak self] h in\n'
     '     let d=h.availableData;guard let s=self else{h.readabilityHandler=nil;return}\n'
     '     if d.isEmpty{h.readabilityHandler=nil;s.errorDone.signal();return}\n'
     '     s.errorLock.lock();s.errorTail.append(d);if s.errorTail.count>8192{s.errorTail=Data(s.errorTail.suffix(8192))};s.errorLock.unlock()\n'
     '   }\n'),
    ('         return(s,r)\n', '         replied=true;return(s,r)\n'),
    (' func request(_ raw:String,reply:',
     ' // Vocabulaire fermé : étape atteinte et code Node éventuel. Ni message brut, ni chemin.\n'
     ' private func failure()->String {\n'
     '   guard !replied else{return "TRANSPORT_REFUSED"}\n'
     '   guard errorDone.wait(timeout:.now()+1) == .success else{return "RUNNER_START_FAILED"}\n'
     '   errorLock.lock();defer{errorLock.unlock()}\n'
     '   let text=String(decoding:errorTail,as:UTF8.self)\n'
     '   guard let r=text.range(of:"ERR_[A-Z_]{1,48}",options:.regularExpression) else{return "RUNNER_START_FAILED"}\n'
     '   return "RUNNER_START_FAILED "+text[r]\n'
     ' }\n'
     ' func request(_ raw:String,reply:'),
    ('catch{transportFailed=true;DispatchQueue.main.async{reply(nil,"TRANSPORT_REFUSED")}}',
     'catch{transportFailed=true;let why=failure();print("CHROMAX_TRANSPORT_FAILED",why);DispatchQueue.main.async{reply(nil,why)}}'),
]

PAQUET = [
    ('"^/tmp/cx079-[a-zA-Z0-9_-]+$"', '"^/tmp/cx079-cxpack-[a-zA-Z0-9_-]+$"'),
    ('process.arguments=[runner.path];',
     '// Le paquet CX088 refuse de s\'ouvrir si le réseau Node n\'est pas interdit.\n'
     '   func forms(_ p:String)->[String]{let c=p.hasPrefix("/private/") ? String(p.dropFirst(8)):p;return [c,"/private"+c]}\n'
     '   // Chemin canonique : Node lirait sinon le lien /tmp, hors de la liste autorisée.\n'
     '   guard let real=realpath(runner.path,nil) else{try? fm.removeItem(at:root);throw HostError.io};let script=String(cString:real);free(real)\n'
     '   let code=(0..<4).reduce(script){p,_ in (p as NSString).deletingLastPathComponent}\n'
     '   let writable=forms(durableRoot)+forms(root.path)\n'
     '   process.arguments=["--permission","--allow-child-process"]+([code]+writable).map{"--allow-fs-read="+$0}+writable.map{"--allow-fs-write="+$0}+[script];'),
    ('window.title="ChromaX — BANC FICTIF WebKit durable · aucun effet réel"',
     'window.title="ChromaX — BANC FICTIF CX089 · aucun effet réel"'),
]

RUNNER = [
    ("import {createProductObservationHost} from '../product-observation-host.mjs';",
     "import {createPackageHost} from '../package-host.mjs';"),
    ("import {openFixture} from '../../../durable-fixture-108/adapter.mjs';\n", ''),
    ("/^\\/tmp\\/cx079-[a-zA-Z0-9_-]+$/", "/^\\/tmp\\/cx079-cxpack-[a-zA-Z0-9_-]+$/"),
    ('openFixture(durableRoot).read();\n', ''),
    ('const product=createProductObservationHost(durableRoot);', 'const product=createPackageHost(durableRoot);'),
]


def edit(text, changes):
    for old, new in changes:
        if text.count(old) != 1:
            raise SystemExit('ANCHOR_MISMATCH ' + old[:60])
        text = text.replace(old, new)
    return text


def pinned(path, sha):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != sha:
        raise SystemExit('PIN_MISMATCH ' + path.name)
    return raw.decode()

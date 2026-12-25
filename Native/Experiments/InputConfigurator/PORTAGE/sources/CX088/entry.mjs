// SPDX-License-Identifier: GPL-3.0-or-later
// Entry owned by ChromaX's package, no registration/device/bridge/GUI.
import {openFixture} from './Native/Experiments/InputConfigurator/durable-fixture-108/adapter.mjs';
import {createDurableRuntime} from './Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/runtime-durable.mjs';
import assert from 'node:assert/strict';
import {lstatSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const own = root => {
  // Caller chooses the freshly provisioned fixture root, never a UI message.
  if (typeof root !== 'string' || !/^\/tmp\/cx079-cxpack-[a-zA-Z0-9_-]+$/.test(root))
    throw Error('PACKAGE_FIXTURE_ROOT_REQUIRED');
  const s = lstatSync(root);
  if (!s.isDirectory() || s.isSymbolicLink() || s.uid !== process.geteuid() || (s.mode & 0o077))
    throw Error('PACKAGE_FIXTURE_ROOT_INVALID');
  return root;
};
function assertOffline() {
  if (!process.permission || process.permission.has('net') !== false)
    throw Error('NETWORK_PERMISSION_MUST_BE_DENIED');
}
export function openPackageRuntime(root) {
  assertOffline();
  const path = own(root);
  // An explicitly provisioned store is mandatory; no silent recreation.
  openFixture(path).read();
  return createDurableRuntime(path);
}
const facts = document => ({
  revision: document.revision,
  profileCount: document.profiles.length,
  fixtureOnly: document.fixtureOnly,
  realApplied: false,
  nativeEffect: false
});
const makeProfile = (revision,n) => JSON.stringify({
  operation:'profile.create',expectedRevision:revision,profileId:'fixture-profile-'+n
});

function main(args) {
  if (args.length !== 2) throw Error('USAGE_COMMAND_AND_PACKAGE_FIXTURE_ROOT');
  assertOffline();
  const [command,root] = args;
  const path = own(root), storage = openFixture(path);
  if (command==='provision') {
    assert.deepEqual(readdirSync(path),[]);
    assert.equal(storage.create(),'committed');
    assert.equal(storage.read().document,'');
    return {phase:'provision',empty:true,networkPermission:false};
  }
  if (command==='inspect') {
    const value = storage.read();
    return {phase:'inspect',mark:value.mark,document:value.document?facts(JSON.parse(value.document)):null,networkPermission:false};
  }
  if (!['cold','reopen'].includes(command)) throw Error('UNKNOWN_COMMAND');
  const runtime = openPackageRuntime(path);
  let result, active=false;
  try {
    runtime.start(); active=true;
    const status=runtime.status(), before=runtime.readDomain().document;
    assert.equal(status.domain.storage,'private-temporary-durable-fixture');
    assert.equal(status.native.adapter,'unavailable');
    assert.equal(status.native.eligibility,'not-attested');
    assert.equal(status.nativeEffect,false);
    assert.equal(status.realApplied,false);
    assert.equal(before.fixtureOnly,true);
    if (command==='cold') {
      assert.deepEqual(facts(before),{revision:0,profileCount:1,fixtureOnly:true,realApplied:false,nativeEffect:false});
      const edit=runtime.editOwnedDomain(makeProfile(before.revision,2));
      const reread=runtime.readDomain().document;
      assert.deepEqual(facts(reread),{revision:1,profileCount:2,fixtureOnly:true,realApplied:false,nativeEffect:false});
      assert.equal(edit.realApplied,false);
      assert.equal(edit.nativeEffect,false);
      assert.equal(edit.document.revision,1);
      result={phase:'cold',before:facts(before),hot:facts(reread)};
    } else {
      assert.deepEqual(facts(before),{revision:1,profileCount:2,fixtureOnly:true,realApplied:false,nativeEffect:false});
      assert.throws(()=>runtime.undoOwnedDomain({}), {code:'UNDO_NOT_OWNED'});
      const edit=runtime.editOwnedDomain(makeProfile(before.revision,3));
      assert.equal(edit.document.revision,2);
      const undo=runtime.undoOwnedDomain(edit.undoReceipt);
      assert.equal(undo.document.revision,3);
      const reread=runtime.readDomain().document;
      assert.deepEqual(facts(reread),{revision:3,profileCount:2,fixtureOnly:true,realApplied:false,nativeEffect:false});
      result={phase:'reopen',before:facts(before),hot:facts(reread),ownedUndoOnly:true};
    }
  } finally {
    if(active) {
      const stopped=runtime.stop();
      assert.equal(stopped.purge,'purged');
      assert.equal(stopped.lifecycle,'stopped');
      if(result) result.ephemeralPurged=true;
    }
  }
  return {...result,networkPermission:false,appEngineImport:'not-attested'};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(main(process.argv.slice(2)))); }
  catch(e) { console.error('CHROMAX_OFFLINE_ENTRY_REFUSED', e.code||e.message); process.exitCode=2; }
}

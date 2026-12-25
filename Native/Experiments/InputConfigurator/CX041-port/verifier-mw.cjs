// Inventaire statique original. Aucun fichier constructeur n'est importé ou évalué.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const {parse} = require(process.env.ACORN_MODULE || 'acorn'); // analyseur local de confiance
const editions = ['windows-542', 'windows-647', 'mac-647', 'windows-688', 'mac-688'];
const roles = ['index', 'manifest', 'main', 'onLoad', 'cycle', 'peer'];
const nm = n => n?.name ?? n?.value;
const props = obj => Object.fromEntries((obj?.properties ?? []).map(p => [nm(p.key), p.value]));
const fn = n => ['FunctionExpression', 'ArrowFunctionExpression'].includes(n?.type);
const flags = v => v?.type === 'UnaryExpression' && v.operator === '!' &&
  v.argument.type === 'Literal' ? !v.argument.value : v?.value ?? null;
const arrayLength = n => n?.type === 'ArrayExpression' ? n.elements.length : null;
const sha = b => createHash('sha256').update(b).digest('hex');

function walk(node, visit, blocks = []) {
  if (!node?.type) return;
  if (node.type === 'BlockStatement') blocks.push(node);
  visit(node, blocks);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) for (const child of value) walk(child, visit, blocks);
    else if (value?.type) walk(value, visit, blocks);
  }
  if (node.type === 'BlockStatement') blocks.pop();
}
function reportMap(node) {
  assert.equal(node?.type, 'ObjectExpression');
  return node.properties.map(p => {
    assert.ok(!p.computed && Number.isInteger(p.key.value) && typeof p.value.value === 'string');
    return [p.key.value, p.value.value];
  }).sort((a, b) => a[0] - b[0]);
}
function product(tree, pid) {
  const profiles = [], descriptors = [], exports = [], groups = [], maps = [];
  walk(tree, (node, blocks) => {
    if (node.type === 'ArrayExpression') {
      const ids = node.elements.map(e => e?.type === 'CallExpression' &&
        nm(e.callee.property) === 'e' ? e.arguments[0]?.value : null);
      if (ids.length === 3 && ids.every(Number.isInteger)) groups.push(ids);
    }
    if (node.type !== 'ObjectExpression') return;
    const o = props(node);
    if (o.vendorId?.value === 5426 && o.productId?.value === pid) {
      if (o.reportIDs && o.profiles && o.selectedProfile) profiles.push(reportMap(o.reportIDs));
      if (o.isOBMDevice) {
        const obm = props(o.OBMSpecs);
        descriptors.push({claimInterface: o.claimInterface?.value, obm: flags(o.isOBMDevice),
          slots: o.OBMSlots?.value ?? null,
          features: Object.fromEntries(Object.entries(props(obm.supportedFeature)).map(([k,v]) => [k,flags(v)])),
          mappingGroups: Object.keys(props(obm.supportedMappings)).sort()});
      }
    }
    if (o.FIRMWARE_REPORT_IDS) {
      const getter = o.FIRMWARE_REPORT_IDS;
      assert.ok(fn(getter) && !getter.params.length);
      const ref = getter.body.type === 'BlockStatement' ? getter.body.body[0].argument : getter.body;
      assert.equal(ref.type, 'Identifier');
      // La liaison est dans le bloc de déclaration du module, sans recherche globale du nom minifié.
      const decls = blocks.at(-1).body.flatMap(s => s.declarations ?? []).filter(d => d.id.name === ref.name);
      assert.equal(decls.length, 1);
      exports.push(reportMap(decls[0].init));
    }
    if (Object.values(o).some(v => v?.value === 'onLoad') ||
        Object.values(o).some(v => typeof v?.value === 'string' && /^[a-f0-9]{20}$/.test(v.value)))
      maps.push(o);
  });
  assert.equal(profiles.length, 1); assert.equal(descriptors.length, 1);
  assert.deepEqual(exports, profiles);
  const [names] = maps.filter(m => Object.values(m).some(v => v?.value === 'onLoad'));
  const startup = groups.filter(ids => ids.some(id => names[id]?.value === 'onLoad'));
  assert.equal(startup.length, 1);
  const ids = startup[0], hashes = maps.filter(m => ids.every(id => /^[a-f0-9]{20}$/.test(m[id]?.value)));
  assert.equal(hashes.length, 1);
  return {reports: profiles[0], ...descriptors[0],
    startup: ids.map(id => (names[id]?.value ?? id) + '.' + hashes[0][id].value + '.js')};
}
function lifecycle(tree) {
  const functions = {}, sites = {}, pairs = new Set(), terms = new Set();
  const selected = new Set(['addUsbDevice','removeUsbDevice','registerInputNotification',
    'unregisterInputNotification','setDefaultMappings','onunload']);
  const markers = new Set(['initializedDevices','connectedDevices','Unplugged','apiElectron']);
  walk(tree, n => {
    if (markers.has(nm(n))) terms.add(nm(n));
    if (n.type === 'ObjectExpression') {
      const o = props(n);
      for (const [a,b] of [['DeviceInit','DeviceTerminate'], ['AddDevice','RemoveDevice']])
        if (o[a] && o[b]) pairs.add(a+'/'+b+':'+arrayLength(o[a])+'/'+arrayLength(o[b]));
    }
    const key = nm(n.left?.property);
    if (n.type === 'AssignmentExpression' && selected.has(key) && fn(n.right))
      (functions[key] ??= new Set()).add(n.right.params.map(p => p.type === 'AssignmentPattern' ? 'default' : p.type).join(','));
    const member = nm(n.callee?.property);
    if (n.type === 'CallExpression' && selected.has(member))
      (sites[member] ??= new Set()).add(n.arguments.length);
  });
  const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k,[...o[k]].sort()]));
  return {pairs:[...pairs].sort(), functions:sorted(functions), callArities:sorted(sites), markers:[...terms].sort()};
}

function audit(root) {
  const rows = fs.readFileSync(path.join(__dirname,'mw-sources.tsv'),'utf8').trimEnd().split('\n').slice(1);
  const result = [];
  for (const edition of editions) {
    const [os,id] = edition.split('-'), files = {}, names = {};
    const builds = new Set();
    for (const row of rows.filter(r => r.split('\t')[0] === edition)) {
      const [,build,role,size,hash,url] = row.split('\t');
      const name = new URL(url).pathname.split('/').at(-1);
      assert.ok(!Object.hasOwn(files,role) && /^[a-zA-Z0-9.]+$/.test(name));
      const data = fs.readFileSync(path.join(root,edition,name));
      assert.equal(data.length, Number(size), edition+'/'+name);
      assert.equal(sha(data), hash, edition+'/'+name);
      builds.add(build); files[role] = data.toString('utf8'); names[role] = name;
    }
    assert.deepEqual(Object.keys(files).sort(), [...roles,...(os === 'mac' ? ['webpack'] : [])].sort());
    const m = JSON.parse(files.manifest);
    assert.deepEqual([...builds], [String(m.buildVersion)]);
    assert.ok(files.index.includes('./'+names.main));
    const p = product(parse(files.main, {ecmaVersion:'latest'}), Number(id));
    assert.deepEqual(p.startup.slice().sort(), [names.onLoad,names.cycle,names.peer].sort());
    if (files.webpack) {
      const all = new Set(Object.values(JSON.parse(files.webpack)));
      for (const name of [names.main,...p.startup]) assert.ok(all.has(name));
    }
    result.push({edition, build:m.buildVersion, dependencies:m.dependencies.map(d=>d.name),
      ...p, cycle:lifecycle(parse(files.cycle,{ecmaVersion:'latest'}))});
  }
  return result;
}
if (process.argv.length !== 3) throw Error('Usage : node verifier-mw.cjs RACINE_DU_CORPUS');
console.log(JSON.stringify(audit(process.argv[2]),null,2));

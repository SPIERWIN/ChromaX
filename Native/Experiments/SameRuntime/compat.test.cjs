'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { ClassicLevel } = require('classic-level');
const { update, parseArgs, decode, encode, KEY, ENTRY } = require('./compat.cjs');

const guards = { build: async () => {}, stopped: async () => {} };
const raw = (s) => Buffer.concat([Buffer.from([1]), Buffer.from(s)]);
const other = { productId: 647, commercialName: 'Fixture A' };
const extra = { productId: 688, commercialName: 'Fixture B' };

async function fixture(t, initial) {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'ornata-compat-test-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const dbPath = path.join(temp, 'profile', 'Default', 'Local Storage', 'leveldb');
  const backup = path.join(temp, 'compat.json');
  await fs.mkdir(dbPath, { recursive: true });
  const createDb = () => new ClassicLevel(dbPath, { keyEncoding: 'buffer', valueEncoding: 'buffer' });
  const inDb = async (fn) => {
    const db = createDb();
    await db.open();
    try { return await fn(db); } finally { await db.close(); }
  };
  await inDb(async db => {
    if (initial !== undefined) await db.put(KEY, initial);
  });
  return { temp, dbPath, backup, createDb,
    read: () => inDb(db => db.get(KEY)), write: (value) => inDb(db => db.put(KEY, value)),
    apply: (g = guards) => update('apply', dbPath, backup, g),
    undo: (g = guards) => update('undo', dbPath, backup, g) };
}

test('absent key: install once, create private journal, remove key on undo', async t => {
  const f = await fixture(t);
  assert.equal(await f.apply(), 'installed');
  assert.deepEqual(decode(await f.read()), [ENTRY]);
  assert.equal(JSON.parse(await fs.readFile(f.backup, 'utf8')).previous, null);
  assert.equal((await fs.stat(f.backup)).mode & 0o777, 0o600);
  assert.equal(await f.apply(), 'already-installed');
  assert.equal(await f.undo(), 'removed');
  assert.equal(await f.read(), undefined);
  assert.equal(await f.undo(), 'no-backup');
});

test('older record restored byte-for-byte, including whitespace', async t => {
  const before = raw('[ { "commercialName": "Fixture A", "productId": 647 } ]');
  const f = await fixture(t, before);
  assert.equal(await f.apply(), 'installed');
  assert.deepEqual(decode(await f.read()), [other, ENTRY]);
  assert.equal(await f.undo(), 'removed');
  assert.deepEqual(await f.read(), before);
});

test('undo preserves intervening compatibility edits', async t => {
  const f = await fixture(t, encode([other]));
  await f.apply();
  await f.write(encode([extra, ENTRY]));
  assert.equal(await f.undo(), 'removed');
  assert.deepEqual(decode(await f.read()), [extra]);
});

test('pre-existing identical 542 is not adopted or removed', async t => {
  const f = await fixture(t, encode([ENTRY]));
  assert.equal(await f.apply(), 'already-present-unowned');
  assert.equal(await f.undo(), 'no-backup');
  assert.deepEqual(decode(await f.read()), [ENTRY]);
});

test('refuse wrong encoding, malformed UTF-8, unknown record fields, duplicates and foreign 542', async t => {
  const values = [Buffer.from('[]'), Buffer.from([1, 0xff, 0xff]), raw('[{"productId":542,"commercialName":"Other"}]'),
    raw('[{"productId":542,"commercialName":"Ornata Chroma","unexpected":true}]'), encode([ENTRY, ENTRY])];
  for (const value of values) {
    const f = await fixture(t, value);
    await assert.rejects(f.apply());
    assert.deepEqual(await f.read(), value);
    await assert.rejects(fs.access(f.backup), { code: 'ENOENT' });
  }
});

test('refuse wrong backup association and unsafe permissions', async t => {
  const f = await fixture(t);
  await f.apply();
  await fs.chmod(f.backup, 0o644);
  await assert.rejects(f.undo(), /privée/);
  await fs.chmod(f.backup, 0o600);
  const journal = JSON.parse(await fs.readFile(f.backup, 'utf8'));
  journal.inode = '0';
  await fs.writeFile(f.backup, JSON.stringify(journal));
  await assert.rejects(f.undo(), /autre base/);
  assert.deepEqual(decode(await f.read()), [ENTRY]);
});

test('filename redirection and source directory redirection are refused', async t => {
  const f = await fixture(t);
  const target = path.join(f.temp, 'fake-profile');
  await fs.symlink(path.join(f.temp, 'profile'), target, 'dir');
  await assert.rejects(update('apply', path.join(target, 'Default', 'Local Storage', 'leveldb'), f.backup, guards), /non redirigé/);
  await fs.symlink('/dev/null', f.backup);
  await assert.rejects(f.apply());
  assert.equal(await f.read(), undefined);
});

test('requires application closed and approved build before any change', async t => {
  const f = await fixture(t);
  await assert.rejects(f.apply({ ...guards, build: () => { throw Error('unapproved build'); } }), /unapproved build/);
  let observations = 0;
  await assert.rejects(f.apply({ ...guards, stopped: () => { if (++observations === 2) throw Error('app launched'); } }), /app launched/);
  assert.equal(await f.read(), undefined);
  await assert.rejects(fs.access(f.backup), { code: 'ENOENT' });
});

test('resumes if interrupted after journaling but before the key write', async t => {
  const f = await fixture(t, encode([other]));
  await f.apply();
  await f.write(encode([other]));
  assert.equal(await f.apply(), 'installed');
  assert.deepEqual(decode(await f.read()), [other, ENTRY]);
  assert.equal(await f.undo(), 'removed');
  assert.deepEqual(decode(await f.read()), [other]);
});

test('rollback still safe if a different 542 appears later', async t => {
  const f = await fixture(t);
  await f.apply();
  const foreign = raw('[{"productId":542,"commercialName":"Other"}]');
  await f.write(foreign);
  await assert.rejects(f.undo(), /identité différente/);
  assert.deepEqual(await f.read(), foreign);
  await fs.access(f.backup);
});

test('exclusive LevelDB lock prevents competing writer', async t => {
  const f = await fixture(t);
  const lockOwner = f.createDb();
  await lockOwner.open();
  try { await assert.rejects(f.apply(), /open/i); }
  finally { await lockOwner.close(); }
  assert.equal(await f.read(), undefined);
});

test('CLI requires explicit action, path, journal and confirmation', () => {
  assert.deepEqual(parseArgs(['apply', '--db', '/db', '--backup', '/backup.json', '--confirm-data-only']),
    ['apply', '/db', '/backup.json']);
  assert.throws(() => parseArgs(['apply', '--db', '/db']));
  assert.throws(() => parseArgs(['apply', '--db', '/db', '--foo', '/backup.json', '--confirm-data-only']));
});

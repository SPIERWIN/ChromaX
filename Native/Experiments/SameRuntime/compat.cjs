'use strict';

const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const { createReadStream, constants } = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { ClassicLevel } = require('classic-level');

const BUILD = '4.4.25.194';
const EXECUTABLE_SHA256 = '99c87e06b9c8c21b5b6e4794ee95709029132b4e6dfd29a4e69c42d302dbf23a';
const ASAR_SHA256 = '9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751';
const ORIGIN = 'https://apps-mac.razer.com';
const ENTRY = Object.freeze({ productId: 542, commercialName: 'Ornata Chroma' });
const KEY = Buffer.concat([Buffer.from('_' + ORIGIN), Buffer.from([0, 1]), Buffer.from('aioDevices')]);
const MAX_VALUE = 64 * 1024;
const MAX_BACKUP = 128 * 1024;
const EXPECTED_SUFFIX = path.join('Default', 'Local Storage', 'leveldb');

function fail(message) { throw new Error(message); }
function sameKeys(data, names) {
  return data !== null && typeof data === 'object' && !Array.isArray(data)
    && Object.keys(data).sort().join(',') === names.join(',');
}
function matchesEntry(entry) {
  return entry.productId === ENTRY.productId && entry.commercialName === ENTRY.commercialName;
}
function decode(raw) {
  if (raw === undefined) return [];
  if (!Buffer.isBuffer(raw) || raw.length < 3 || raw.length > MAX_VALUE || raw[0] !== 1)
    fail('Encodage de la liste de compatibilité non reconnu.');
  let entries;
  try { entries = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw.subarray(1))); }
  catch { fail('Liste de compatibilité illisible.'); }
  if (!Array.isArray(entries) || entries.length > 512) fail('Format de liste inattendu.');
  const ids = new Set();
  for (const entry of entries) {
    if (!sameKeys(entry, ['commercialName', 'productId']) || !Number.isSafeInteger(entry.productId)
      || entry.productId < 1 || entry.productId > 65535 || typeof entry.commercialName !== 'string'
      || !entry.commercialName.trim() || entry.commercialName.length > 200 || /[\x00-\x1f\x7f]/u.test(entry.commercialName))
      fail('Entrée de compatibilité d’un format inattendu.');
    if (ids.has(entry.productId)) fail('Liste de compatibilité contenant un doublon.');
    ids.add(entry.productId);
    if (entry.productId === ENTRY.productId && !matchesEntry(entry))
      fail('Le PID 542 est déjà déclaré avec une identité différente.');
  }
  return entries;
}
function encode(entries) {
  const value = Buffer.concat([Buffer.from([1]), Buffer.from(JSON.stringify(entries))]);
  if (value.length > MAX_VALUE || entries.length > 512) fail('Taille de la liste inattendue.');
  return value;
}
function b64(raw) { return raw === undefined ? null : raw.toString('base64'); }
function fromBackup(previous) {
  if (previous === null) return undefined;
  if (typeof previous !== 'string' || previous.length > MAX_BACKUP) fail('Sauvegarde invalide.');
  const raw = Buffer.from(previous, 'base64');
  if (raw.toString('base64') !== previous) fail('Encodage de sauvegarde invalide.');
  return raw;
}
async function canRead(p) {
  try { await fs.lstat(p); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
async function digest(p) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(p, { flags: constants.O_RDONLY | constants.O_NOFOLLOW }))
    hash.update(chunk);
  return hash.digest('hex');
}
async function checkBuild() {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') fail('Mac Apple Silicon requis.');
  const app = path.join(os.homedir(), 'Library/Razer/RazerAppEngine/Razer.app');
  let version;
  try {
    version = execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleVersion',
      path.join(app, 'Contents', 'Info.plist')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch { fail('Impossible de vérifier la version d’AppEngine.'); }
  if (version !== BUILD || (await digest(path.join(app, 'Contents/MacOS/Razer'))) !== EXECUTABLE_SHA256
      || (await digest(path.join(app, 'Contents/Resources/app.asar'))) !== ASAR_SHA256)
    fail('Build AppEngine inconnu : aucun changement effectué.');
}
function checkStopped() {
  let processes;
  try {
    processes = execFileSync('/bin/ps', ['-axo', 'comm='],
      { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch { fail('Impossible de vérifier qu’AppEngine est arrêté : aucun changement effectué.'); }
  if (!processes.trim()) fail('Liste des processus indisponible.');
  if (processes.split('\n').some((cmd) => /(?:^|\/)(?:Razer|Razer Helper(?: \([^)]+\))?|Razer Synapse|Razer Chroma)\s*$/u.test(cmd)
    || /\/RazerAppEngine\/Razer\.app\/Contents\//u.test(cmd)))
    fail('Quittez complètement Synapse / Chroma avant de continuer.');
}

async function verifyTarget(dbPath, backup) {
  if (!path.isAbsolute(dbPath) || path.normalize(dbPath) !== dbPath
    || !dbPath.endsWith(path.sep + EXPECTED_SUFFIX)
    || await fs.realpath(dbPath) !== dbPath) fail('Dossier LevelDB explicite et non redirigé requis.');
  const stat = await fs.lstat(dbPath);
  if (!stat.isDirectory() || stat.uid !== process.getuid()) fail('Dossier LevelDB invalide ou non possédé.');
  // Check child directory entries before ClassicLevel can open any index/manifest.
  for (const file of await fs.readdir(dbPath, { withFileTypes: true })) {
    if (!file.isFile()) fail('Fichier LevelDB non ordinaire détecté.');
  }
  const pointer = path.join(dbPath, 'CURRENT');
  const currentStat = await fs.lstat(pointer);
  if (!currentStat.isFile() || currentStat.size > 64) fail('Pointeur LevelDB invalide.');
  const current = await fs.readFile(pointer, 'utf8');
  if (!/^MANIFEST-[0-9]+\n$/u.test(current) || !await canRead(path.join(dbPath, current.trim())))
    fail('Manifeste LevelDB invalide.');
  if (!path.isAbsolute(backup) || path.normalize(backup) !== backup
    || await fs.realpath(path.dirname(backup)) !== path.dirname(backup)
    || !backup.endsWith('.json') || backup.startsWith(path.dirname(path.dirname(path.dirname(dbPath))) + path.sep))
    fail('Sauvegarde .json explicite requise, en dehors du profil Chromium.');
  const backupDirectory = await fs.lstat(path.dirname(backup));
  if (backupDirectory.uid !== process.getuid() || (backupDirectory.mode & 0o022))
    fail('Utilisez un dossier de sauvegarde vous appartenant, non modifiable par d’autres.');
  return { target: dbPath, device: String(stat.dev), inode: String(stat.ino) };
}

async function fsyncDir(p) {
  const handle = await fs.open(p, 'r');
  try { await handle.sync(); } finally { await handle.close(); }
}
async function createBackup(backup, data) {
  const temp = path.join(path.dirname(backup), '.ornata-compat-' + randomUUID());
  try {
    const handle = await fs.open(temp, 'wx', 0o600);
    try { await handle.writeFile(JSON.stringify(data) + '\n'); await handle.sync(); }
    finally { await handle.close(); }
    await fs.link(temp, backup); // Refuse to overwrite any existing journal.
    await fsyncDir(path.dirname(backup));
  } finally { await fs.rm(temp, { force: true }); }
}
async function readBackup(backup, identity) {
  if (!await canRead(backup)) return undefined;
  const handle = await fs.open(backup, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  let journal;
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.uid !== process.getuid() || (stat.mode & 0o077) || stat.size > MAX_BACKUP)
      fail('Sauvegarde non privée ou invalide.');
    try { journal = JSON.parse(await handle.readFile('utf8')); }
    catch { fail('Sauvegarde illisible.'); }
  } finally { await handle.close(); }
  // The volume number may change when the Mac restarts: path and inode identify the folder.
  if (!sameKeys(journal, ['build', 'device', 'inode', 'origin', 'previous', 'schema', 'target'])
      || journal.schema !== 1 || journal.build !== BUILD || journal.origin !== ORIGIN
      || ['target', 'inode'].some((key) => identity[key] !== journal[key]))
    fail('La sauvegarde appartient à une autre base ou à une autre version.');
  const previous = fromBackup(journal.previous);
  if (decode(previous).some(matchesEntry)) fail('La sauvegarde contient déjà le 542 et ne prouve pas sa propriété.');
  return { previous };
}

async function update(action, dbPath, backup, guards = { build: checkBuild, stopped: checkStopped }) {
  if (!['apply', 'undo'].includes(action)) fail('Action inconnue.');
  await guards.build();
  await guards.stopped();
  const identity = await verifyTarget(dbPath, backup);
  const db = new ClassicLevel(dbPath, { keyEncoding: 'buffer', valueEncoding: 'buffer', createIfMissing: false });
  try {
    await db.open(); // Exclusive native LevelDB lock; never delete or bypass it.
    await guards.stopped(); // Detect a Razer launch during preflight.
    const rechecked = await verifyTarget(dbPath, backup);
    if (identity.device !== rechecked.device || identity.inode !== rechecked.inode) fail('Le dossier cible a changé.');
    const journal = await readBackup(backup, identity);
    if (action === 'undo' && !journal) return 'no-backup';
    const current = await db.get(KEY);
    const entries = decode(current);
    const exists = entries.some(matchesEntry);
    if (action === 'apply') {
      if (exists) return journal ? 'already-installed' : 'already-present-unowned';
      if (journal && b64(journal.previous) !== b64(current))
        fail('La liste a changé depuis la sauvegarde : annulez d’abord sans réinstaller.');
      const next = encode([...entries, ENTRY]);
      if (!journal) await createBackup(backup, { schema: 1, build: BUILD, origin: ORIGIN, ...identity, previous: b64(current) });
      await db.put(KEY, next, { sync: true });
      return 'installed';
    }

    if (exists) {
      // Restore byte-for-byte only if nothing else changed, otherwise remove just our exact entry.
      const unchanged = current.equals(encode([...decode(journal.previous), ENTRY]));
      if (unchanged && journal.previous === undefined) await db.del(KEY, { sync: true });
      else await db.put(KEY, unchanged ? journal.previous : encode(entries.filter((entry) => !matchesEntry(entry))), { sync: true });
    }
    await fs.unlink(backup);
    await fsyncDir(path.dirname(backup));
    return exists ? 'removed' : 'already-absent';
  } finally {
    await db.close();
  }
}

function parseArgs(argv) {
  const [action, ...args] = argv;
  if (!['apply', 'undo'].includes(action) || args.length !== 5 || args.pop() !== '--confirm-data-only')
    fail('Usage : node compat.cjs apply|undo --db <chemin absolu> --backup <journal.json absolu> --confirm-data-only');
  if (args[0] !== '--db' || args[2] !== '--backup') fail('Les options --db et --backup sont requises dans cet ordre.');
  return [action, args[1], args[3]];
}

if (require.main === module) {
  Promise.resolve().then(() => update(...parseArgs(process.argv.slice(2))))
    .then((result) => console.log(result))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { update, parseArgs, decode, encode, KEY, ENTRY };

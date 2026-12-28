// landing.mjs with a virtual clock and doubles; no server, no AppEngine, no HID.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./landing.mjs', import.meta.url), 'utf8').replace('__CHROMAX_CYCLE__', 'c1');
const page = Object.getPrototypeOf(async () => {}).constructor(
  'window', 'location', 'fetch', 'setTimeout', 'Date', source);
const keyboard = (id = 'k1') => ({ vendorId: 5426, productId: 542, deviceContainerId: id, interface: 2 });

async function run({ answer = () => 404, usb = () => [keyboard()], hid = usb, api } = {}) {
  let now = 0, target;
  const asked = [];
  const location = { hostname: 'localhost', port: '3000', pathname: '/', origin: 'http://localhost:3000',
    replace(url) { target = url; } };
  const fetch = async (url) => {
    const { pathname, searchParams } = new URL(url, location.origin);
    assert.equal(searchParams.get('cycle'), 'c1');
    asked.push(pathname);
    const status = pathname === '/proceed.txt' ? answer(now) : answer(now) === 410 ? 410 : 200;
    if (status === 0) throw new TypeError('connection refused');
    return { ok: status === 200, status };
  };
  const doRzDeviceAction = async ({ action }) => (action === 'usb.getDevices' ? usb(now) : hid(now));
  const apiElectron = api === undefined ? { doRzDeviceAction, doElectronAction() {} } : api;
  await page({ apiElectron }, location, fetch, (next, ms) => { now += ms; queueMicrotask(next); }, { now: () => now });
  return { now, target, asked, count: (path) => asked.filter((item) => item === path).length };
}

test('keeps asking while a slow launch is refused, then loads the module once', async () => {
  const r = await run({ answer: (now) => (now < 119_000 ? 404 : 200) });
  assert.equal(r.target, 'http://localhost:3000/synapse/products/542/mw/index.html?containerId=k1');
  assert.ok(r.count('/proceed.txt') > 100);
  assert.equal(r.asked.at(-1), '/proceed.txt');
});
test('waits for a keyboard that appears late', async () => {
  const r = await run({ answer: () => 200, usb: (now) => (now < 100_000 ? [] : [keyboard()]) });
  assert.ok(r.target);
});
test('gives up when permission never comes', async () => {
  const r = await run();
  assert.equal(r.target, undefined);
  assert.ok(r.now >= 210_000 && r.now < 212_000);
});
test('reports a keyboard that never appears', async () => {
  const r = await run({ usb: () => [] });
  assert.equal(r.target, undefined);
  assert.equal(r.asked.at(-1), '/status/target-not-ready');
  assert.ok(r.now < 212_000);
});
test('stops at once when a newer cycle answers', async () => {
  for (const usb of [() => [], () => [keyboard()]]) {
    const r = await run({ usb, answer: (now) => (now < 3000 ? 404 : 410) });
    assert.equal(r.target, undefined);
    assert.ok(r.now <= 4000);
    assert.equal(r.count('/status/target-not-ready'), 0);
  }
});
test('stops when the helper is gone, but survives a short loss', async () => {
  assert.ok((await run({ answer: () => 0 })).now < 5000);
  assert.ok((await run({ answer: (now) => (now < 1000 ? 0 : 200) })).target);
});
test('refuses two keyboards or a missing API', async () => {
  const two = await run({ answer: () => 200, usb: () => [keyboard(), keyboard('k2')] });
  assert.equal(two.target, undefined);
  assert.equal(two.asked.at(-1), '/status/ambiguous-542');
  const none = await run({ api: null });
  assert.deepEqual(none.asked, ['/status/api-unavailable']);
});

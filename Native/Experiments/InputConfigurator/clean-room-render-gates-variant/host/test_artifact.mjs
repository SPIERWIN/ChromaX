// SPDX-License-Identifier: GPL-2.0-or-later
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {MessageChannel} from 'node:worker_threads';
import {buildHtml} from './build.mjs';

const html = readFileSync(new URL('Vitrine-ISO105.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]+)<\/script>/)?.[1];
const style = html.match(/<style>([\s\S]+)<\/style>/)?.[1];
const hash = s => createHash('sha256').update(s).digest('base64');
assert.equal(html,buildHtml());
assert.ok(html.includes(`script-src 'sha256-${hash(script)}'`));
assert.ok(html.includes(`style-src 'sha256-${hash(style)}'`));
assert.ok(html.includes("connect-src 'none'"));
assert.match(html,/<button id="apply"[^>]+disabled/);
assert.doesNotMatch(html,/<(?:script|img|link)\b[^>]+(?:src|href)\s*=/i);
assert.doesNotMatch(script,/\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|requestDevice|hidutil|doMappingEngineAction|doRzDeviceAction)\s*\(/);
assert.doesNotMatch(script,/addEventListener\s*\(\s*['"](?:keydown|keyup|keypress|input)['"]/);
assert.doesNotMatch(script,/\b(?:localStorage|sessionStorage|clipboard|electron)\b/);

// Exercise only the standalone script. Browser layout is checked separately.
class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.handlers = {};
    this.attributes = {};
    this.disabled = false;
    this.value = this.textContent = '';
    this.classList = {toggle() {}};
  }
  replaceChildren(...children) { this.children = children; this.value = ''; }
  append(child) { this.children.push(child); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, fn) {
    assert.ok(['click', 'change'].includes(name));
    this.handlers[name] = fn;
  }
  dispatch(name) { if (!this.disabled) this.handlers[name]?.(); }
}

const ids = new Map();
for (const [, tag, id, attrs] of html.matchAll(/<([a-z0-9]+) id="([a-z-]+)"([^>]*)>/g)) {
  const node = new Element(tag);
  node.disabled = /\bdisabled\b/.test(attrs);
  ids.set(id, node);
}
const get = id => ids.get(id);
const document = {
  getElementById: get,
  createElement: tag => new Element(tag),
  createElementNS: (_, tag) => new Element(tag)
};
get('fixture-mode').value='no-profile';
const windowHandlers={};
runInNewContext(script, {document,MessageChannel,TextEncoder,setTimeout,clearTimeout,window:{addEventListener:(name,fn)=>{assert.equal(name,'pagehide');windowHandlers[name]=fn;}}}, {timeout:2000, contextCodeGeneration:{strings:false, wasm:false}});
const until=async(pred)=>{for(let i=0;i<100;i++){if(pred())return;await new Promise(r=>setTimeout(r,5));}throw Error('async state did not arrive');};
await until(()=>get('keyboard').children.length===105);
const board = () => get('keyboard').children;
const labels = g => g.children.slice(1).map(text => text.textContent).join('');
const key = label => board().find(g => labels(g) === label);
const choose = (id, value) => {
  get(id).value = value;
  get(id).dispatch('change');
};
const scenario = async mode => {choose('fixture-mode',mode); await until(()=>board().length===105);};

assert.match(html, /Simulation locale · hors Synapse/);
assert.match(html, /non relevées sur le clavier/);
assert.match(html, /value="no-profile" selected/);
assert.equal(get('keyboard').attributes.viewBox, '0 0 2300 650');
assert.deepEqual(board().slice(16, 30).map(labels),
  ['²','1&','2é','3"',"4'",'5(','6-','7è','8_','9ç','0à','°)','+=','Retour']);
assert.equal(board().slice(31, 41).map(labels).join(''), 'AZERTYUIOP');
assert.equal(board().slice(44, 54).map(labels).join(''), 'QSDFGHJKLM');
assert.equal(board().slice(59, 65).map(labels).join(''), 'WXCVBN');
assert.ok(key('><') && key('%ù') && key('?,') && key('§!'));

// Count occupied SVG areas, splitting the stepped ISO Enter into two rectangles.
const areas = [];
for (const group of board()) {
  const shape = group.children[0];
  if (shape.tagName === 'path') {
    assert.equal(labels(group), 'Entrée');
    assert.equal(shape.attributes.d, 'M1354 254 H1496 V446 H1379 V346 H1354 Z');
    areas.push([1354,254,1496,346], [1379,346,1496,446]);
  } else {
    assert.equal(shape.tagName, 'rect');
    const [x,y,w,h] = ['x','y','width','height'].map(name => Number(shape.attributes[name]));
    areas.push([x, y, x + w, y + h]);
  }
}
assert.equal(areas.length, 106);
for (const [i, [x,y,right,bottom]] of areas.entries()) {
  assert.ok(x >= 0 && x < right && right <= 2300 && y >= 0 && y < bottom && bottom <= 650);
  for (const [a,b,c,d] of areas.slice(0,i)) {
    assert.ok(right <= a || bottom <= b || x >= c || y >= d, 'Chevauchement des touches');
  }
}

function locked() {
  assert.equal(board().length, 105);
  assert.ok(board().every(g => !g.handlers.click));
  assert.match(get('capability').textContent, /Lecture seule/);
  for (const id of ['source','destination','propose','apply','undo']) assert.ok(get(id).disabled, id);
  assert.equal(get('proposal-list').children.length, 0);
}
locked();
for (const mode of ['no-capability','no-profile']) {
  await scenario('proposal');
  assert.equal(board().length, 105);
  assert.equal(board().filter(g => g.handlers.click).length, 36);
  assert.equal(get('source').disabled, false);
  assert.ok(get('apply').disabled);
  assert.equal(get('revision').textContent, '· révision 0');
  assert.equal(get('source').value, '');
  key('A').dispatch('click');
  assert.match(key('A').attributes.class, /selected/);
  assert.match(get('selected').textContent, /· A$/);
  const z = get('destination').children.find(o => o.textContent === 'Z');
  choose('destination', z.value);
  assert.equal(get('propose').disabled, false);
  choose('source', '');
  assert.ok(get('destination').disabled && get('propose').disabled);
  assert.doesNotMatch(key('A').attributes.class, /selected/);
  key('A').dispatch('click');
  for (const action of ['undo',null]) {
    choose('destination', z.value);
    get('propose').dispatch('click');
    await until(()=>get('proposal-list').children.length===1);
    assert.equal(get('proposal-list').children[0].textContent, 'A → Z');
    assert.ok(get('apply').disabled && get('destination').disabled);
    if (action) {
      get(action).dispatch('click');
      await until(()=>get('proposal-list').children.length===0);
      assert.equal(get('proposal-list').children.length, 0);
    }
  }
  await scenario(mode);
  locked();
}
windowHandlers.pagehide();
assert.equal(board().length,0);assert.ok(get('apply').disabled);
console.log('PASS HTML déterministe, CSP, SVG AZERTY 105 sans chevauchement, sélection, verrouillage et purge (DOM simulé)');

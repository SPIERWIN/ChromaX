// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {paintCompanionOverview} from './companion-panel.mjs';
function dom(){
 const doc={createElement(tag){return {tag,textContent:'',children:[],
 append(...children){this.children.push(...children)}}}};
 return {ownerDocument:doc,children:[],replaceChildren(...children){this.children=children}};
}
const texts=c=>c.children[0].children.map(x=>x.textContent);
test('readiness labels are local-only and independent',()=>{
 const c=dom();assert.equal(paintCompanionOverview(c,'ready'),true);
 const v=texts(c);
 assert.equal(v.length,8);
 assert.match(v[1],/état courant non observé/);
 assert.match(v[3],/Frappes physiques non raccordées/);
 assert.match(v[5],/aucune affectation physique/);
 assert.match(v[7],/App Engine non attestées/);
});
test('timeout and recovery replace previous labels without stale state',()=>{
 const c=dom();paintCompanionOverview(c,'ready');
 paintCompanionOverview(c,'timeout');assert.match(texts(c)[5],/Délai du banc dépassé/);
 paintCompanionOverview(c,'ready');assert.match(texts(c)[5],/Profil fictif disponible/);
 assert.equal(c.children.length,1);
});
test('unknown state has no promotion; prior DOM not needed',()=>{
 const c=dom();paintCompanionOverview(c,'native-ready');
 assert.match(texts(c)[5],/non vérifié/);
 assert.equal(paintCompanionOverview(null,'ready'),false);
});

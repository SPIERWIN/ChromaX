// SPDX-License-Identifier: GPL-2.0-or-later
// Build-only: read fixed project files and produce one static offline artifact. Never launched.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {planner} from './planner.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const hash=value=>createHash('sha256').update(value,'utf8').digest('base64');
function replaceOnce(source,anchor,replacement){if(source.split(anchor).length!==2)throw Error('Build anchor absent or ambiguous');return source.replace(anchor,replacement);}
export function buildHtml(){
 let geometryCode=read('../geometry-v1/geometry.mjs');
 for(const functionName of ['validateGeometry','exportGeometryJSON','exportGeometrySVG'])geometryCode=replaceOnce(geometryCode,`export function ${functionName}`,`function ${functionName}`);
 let plannerCode=replaceOnce(read('planner.mjs'),"import {validateGeometry} from '../geometry-v1/geometry.mjs';",'');
 plannerCode=replaceOnce(plannerCode,'export const planner=createPlannerCore();','const planner=createPlannerCore();');
 const fixture=planner.fixture(JSON.parse(read('../geometry-v1/fixture.json')),JSON.parse(read('bindings.fixture.json')));
 const fixtureJSON=JSON.stringify({geometry:fixture.geometry,bindings:fixture.bindings}).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
 const script=`${geometryCode}\n${plannerCode}\nconst PLANNER_FIXTURE=${fixtureJSON};\n${read('interface.js')}`;
 const style=read('style.css');
 if(/<\/(?:script|style)/i.test(script)||/<\/style/i.test(style))throw Error('Unsafe HTML delimiter in fixed source');
 const csp=`default-src 'none'; script-src 'sha256-${hash(script)}'; style-src 'sha256-${hash(style)}'; connect-src 'none'; img-src 'none'; font-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'`;
 let html=replaceOnce(read('template.html'),'__CSP__',csp);
 html=replaceOnce(html,'__STYLE__',style);return replaceOnce(html,'__SCRIPT__',script);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv.length!==2)throw Error('No arguments accepted');
 writeFileSync(new URL('Configurator-fixture.html',import.meta.url),buildHtml());
 console.log('Offline synthetic planner generated; not launched');
}

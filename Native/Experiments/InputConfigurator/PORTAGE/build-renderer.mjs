// SPDX-License-Identifier: GPL-3.0-or-later
// Compose original modules for a DOM double. No vendor template or generated HTML.
import {readFileSync,writeFileSync} from 'node:fs';
import {geometry,known} from './fixture.mjs';
const source = path => readFileSync(new URL('./sources/'+path,import.meta.url),'utf8');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('PACKAGING_ANCHOR');return s.replace(a,()=>b);};
const host=process.argv[2];
const w='dot-contract-wave/webkit-harness/host/vitrine/';
const selector=source(w+'selector.mjs').replace(/^export /gm,'');
const startup=source('CX-PORT-BACKEND/startup.mjs').replace(/^export /gm,'');
let bridge=source('CX-PORT-BACKEND/bridge.js');
bridge=once(bridge,'function showStartup(next) {','function showStartup(next, view) {');
bridge=once(bridge,'startup=next;','startup=next;paintState(availability(next,view),view);');
bridge=once(bridge,'showStartup(next);','showStartup(next,response.view);');
let ui=source(w+'ui-host.mjs');
ui=once(ui,'const geometry=GEOMETRY_PLACEHOLDER,reference=REFERENCES_PLACEHOLDER;\nconst app=Showcase.makeShowcase(reference.known);const {ROUTES,canvasFor}=Selector;',
  `const geometry=${JSON.stringify(geometry)};\nconst {ROUTES,canvasFor}=Selector;`);
ui=once(ui,'function render(){','function renderConfigurator(){');
ui=once(ui,'function dispatch(action){const o=app.action(action);render();',
  "async function dispatch(action){if(broken||busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);showStartup(Startup.pendingStartup());try{const o=await rpc('action',action);acceptResponse(o);");
ui=once(ui,'`Action refusée (${o.reason}).`;}','`Action refusée (${o.reason}).`;}catch(error){await handleBridgeFailure(error);}finally{busy=false;}}');
ui=once(ui,"$('native').addEventListener('click',()=>dispatch({type:'route',route:ROUTES.NATIVE,expectedViewRevision:app.view().viewRevision}));$('community').addEventListener('click',()=>dispatch({type:'route',route:ROUTES.COMMUNITY,expectedViewRevision:app.view().viewRevision}));render();",
  `$('native').addEventListener('click',()=>{if(cached)dispatch({type:'route',route:ROUTES.NATIVE,expectedViewRevision:cached.viewRevision});});
   $('community').addEventListener('click',()=>{if(cached)dispatch({type:'route',route:ROUTES.COMMUNITY,expectedViewRevision:cached.viewRevision});});
   (async()=>{busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);showStartup(Startup.pendingStartup());try{const o=await rpc('view');if(!o.ok)throw Error('INVALID_RESPONSE');acceptResponse(o);}catch(error){failTransport(Startup.classifyBridgeError(error));}finally{busy=false;}})();`);
const shortcut=`
$('open-local').addEventListener('click',async()=>{
 if(broken||busy||!cached)return;
 const step=async(type,extra={})=>{await dispatch({type,expectedViewRevision:cached.viewRevision,...extra});return !broken&&cached!==null;};
 if(cached.common.state.snapshot.route!==ROUTES.COMMUNITY&&!await step('route',{route:ROUTES.COMMUNITY}))return;
 if(!cached.common.state.selected&&cached.common.canSelect&&!await step('select',{deviceRef:cached.common.state.snapshot.items[0].deviceRef}))return;
 if(!cached.local&&cached.canInitialize&&!await step('domain.initialize'))return;
});`;
const script=`const Selector=(()=>{${selector}\nreturn {ROUTES,canvasFor};})();
const Startup=(()=>{${startup}\nreturn {pendingStartup,startupFailure,classifyBridgeError,startupFromView,decodeResponse};})();
let cached=null,serial=0,busy=false,broken=false;
const app={view:()=>cached};
${source('ERW1-129-front/availability.mjs').replace(/^export /gm,'')}
${source('ERW1-129-front/presentation.js')}
${bridge}
${ui}
${shortcut}`;
writeFileSync(host+'/renderer.js',script);
writeFileSync(host+'/host/vitrine/known-positions.json',JSON.stringify({known})+'\n');

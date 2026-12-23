/* Isolated synthetic proof of the pinned public loader: no real origin, account,
   network, browser or keyboard. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const src=fs.readFileSync(path.join(process.argv[2],'background-manager/assets/index-3e0174bc.js'));
assert.equal(crypto.createHash('sha256').update(src).digest('hex'),'def3c0d7750f0011f6ace90e17e86288150afb8a87e1ee9fc732ec0b91903e8c');
const s=src.toString(),open=s.slice(s.indexOf('openDeviceMWTab=async'),s.indexOf(';closeDeviceMWTab='));
const manifest=s.slice(s.indexOf('getManifest=async'),s.indexOf(';getManifestName='));
let online=true,registered,events=[],cachedManifest=true;
const origin='https://fixture.invalid',moduleRoot=origin+'/synapse/products/542/mw/';
const ctx=vm.createContext({
  se:{stringify:x=>new URLSearchParams(x).toString()},Ge:'fixture',Oe:async()=>online,
  window:{location:{origin},open:(...a)=>events.push(['open',...a])},
  navigator:{serviceWorker:{getRegistration:async url=>{events.push(['registration',url]);return registered}}},
  caches:{keys:async()=>cachedManifest?['fixture-/542/mw']:[],open:async()=>({keys:async()=>[{url:moduleRoot+'manifest.json'}],match:async()=>({json:async()=>({productId:542})})})},
  yE:async()=>{events.push(['network']);return null},console:{warn(){}}
});
const obj=vm.runInContext('(new class { '+open+';'+manifest+';getTabInfo=async()=>null })',ctx);
const dev={productId:542,deviceContainerId:'fixture',serialNumber:'fixture'};
const attempt=()=>obj.openDeviceMWTab(dev,x=>events.push(['fail']),(...x)=>events.push(['start']));
(async()=>{
 assert.equal((await obj.getManifest(542)).productId,542);
 events=[];await attempt();
 assert(events.some(e=>e[0]==='open'&&e[1].startsWith(moduleRoot+'index.html?')));
 assert(!events.some(e=>e[0]==='registration'));
 console.log('PASS online: opening uses same-origin module URL; cached manifest alone does not install module');
 online=false;events=[];await attempt();
 assert(events.some(e=>e[0]==='registration'&&e[1]===moduleRoot));assert(events.some(e=>e[0]==='fail'));assert(!events.some(e=>e[0]==='open'));
 console.log('PASS offline: existing manifest cache alone does not open middleware without activated service worker');
 registered={active:{state:'installed'}};events=[];await attempt();assert(events.some(e=>e[0]==='fail'));assert(!events.some(e=>e[0]==='open'));
 console.log('PASS offline: non-activated registration refused');
 registered={active:{state:'activated'}};events=[];await attempt();assert(events.some(e=>e[0]==='open'&&e[1].startsWith(moduleRoot+'index.html?')));
 console.log('PASS offline: activated same-origin module registration gates opening; actual loading not proven by this fixture');
})().catch(e=>{console.error(e);process.exitCode=1;});

const ROOT='/synapse/products/542/mw/';
const CACHE='ornata-542-cache-v1-'+ROOT;
const ASSETS=['index.html','product.mjs','layout.mjs','hid.mjs','fr.json','model.json','manifest.json','register-cache.js','lighting-manifests/DeviceManifest_542_0.json'];
const paths=new Set(ASSETS.map(x=>ROOT+x));
self.addEventListener('install', e => {
  e.waitUntil((async () => {if (self.location.origin !== 'http://localhost:57759') throw Error('origin');const c=await caches.open(CACHE);for(const path of paths){const r=await fetch(path,{credentials:'omit',cache:'reload',redirect:'error'});if(!r.ok)throw Error('resource'); await c.put(path,r);}await self.skipWaiting();})());
});
self.addEventListener('activate', e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||!paths.has(u.pathname))return;
  e.respondWith((async()=>{const c=await caches.open(CACHE);const r=await c.match(u.pathname);return r||fetch(e.request);})());
});

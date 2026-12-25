// SPDX-License-Identifier: GPL-3.0-or-later
// Included in the existing inline renderer; no alternate host/transport/domain.
let startup=Startup.pendingStartup();
function showStartup(next) {
 startup=next;
 const status=document.getElementById('startup-state');
 status.dataset.phase=next.phase;
 status.textContent=`Démarrage ChromaX : ${next.phase} · ${next.reason} · périphérique ${next.device} · capacités ${next.capabilities} · profils ${next.profiles}. Banc fictif ; App Engine non observé.`;
}
function clearPresentation(){
 cached=null;
 for(const id of ['workspace','editor','canvas-block','contract-details'])document.getElementById(id).hidden=true;
 for(const id of ['canvas','capabilities','profile-list','source-list','destination-list','macro-list','text-list','assignment-list'])document.getElementById(id).replaceChildren();
 for(const id of ['identity-state','active-profile','local-state','selected','draft','bridge-state'])document.getElementById(id).textContent='';
 document.querySelectorAll('button').forEach(b=>b.disabled=true);
}
function acceptResponse(response){
 for(const id of ['native','community'])document.getElementById(id).onclick=null;
 const next=Startup.startupFromView(response.view);
 showStartup(next);
 if(next.canRender || next.reason==='NATIVE_ADAPTER_UNAVAILABLE') {
   document.querySelectorAll('button').forEach(b=>b.disabled=false);
   cached=response.view;render();
   if(!next.configuratorAvailable){document.getElementById('canvas-block').hidden=true;document.getElementById('canvas').replaceChildren();}
 } else {
   clearPresentation();
   // Only a fresh read or route change may resume. Never reuse an edit closure.
   for(const [id,type,extra] of [['native','route',{route:ROUTES.NATIVE}],['community','route',{route:ROUTES.COMMUNITY}],['refresh','refresh-local',{}]]) {
     const b=document.getElementById(id);b.disabled=false;
     b.onclick=()=>dispatch({type,expectedViewRevision:response.view.viewRevision,...extra});
   }
 }
}
async function rpc(operation,action){
 const id=++serial,request={version:1,id,operation};if(operation==='action')request.action=action;
 let timer;
 try {
   const raw=await Promise.race([
     window.webkit.messageHandlers.chromaxFixture.postMessage(JSON.stringify(request)),
     new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('RESPONSE_TIMEOUT')),6000);})
   ]);
   return Startup.decodeResponse(raw,id).answer;
 } finally {clearTimeout(timer);}
}
function failTransport(code='TRANSPORT_REFUSED'){
 broken=true;clearPresentation();showStartup(Startup.startupFailure(code));
 document.getElementById('event').textContent=`Pont ChromaX indisponible (${code}) : fermeture nécessaire.`;
}
async function handleBridgeFailure(error){
 const code=Startup.classifyBridgeError(error);
 if(code==='INVALID_MESSAGE') {
   // Explicit refusal before dispatch. Read once to prove the bridge still works.
   // No replay of the refused action and no retry after ambiguous timeout.
   try{const fresh=await rpc('view');if(!fresh.ok)throw Error('INVALID_RESPONSE');acceptResponse(fresh);
     document.getElementById('event').textContent='Action refusée (INVALID_MESSAGE). Vue relue ; aucune action rejouée.';return;
   }catch(readError){failTransport(Startup.classifyBridgeError(readError));return;}
 }
 failTransport(code);
}

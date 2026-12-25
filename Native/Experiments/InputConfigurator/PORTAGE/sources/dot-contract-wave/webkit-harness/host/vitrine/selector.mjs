// SPDX-License-Identifier: GPL-3.0-or-later
// Pure local prototype: no device discovery, IPC, I/O or system actions.
export const ROUTES = Object.freeze({ COMMUNITY: 'community-mock', NATIVE: 'appengine-unavailable' });
export const FIXTURE = Object.freeze({deviceRef:'fixture-ornata-542', model:Object.freeze({vendorId:0x1532,productId:542,kind:'keyboard'}), state:'simulated', evidence:'fixture-only', label:'Ornata Chroma 542 — simulation', capabilities:Object.freeze({canvas:'simulation-only',mapping:'unavailable',macro:'unavailable'})});
const NATIVE = Object.freeze({model:FIXTURE.model,state:'unavailable',evidence:'public-catalogue-2026-12-24',label:'Ornata Chroma 542 — indisponible sur Mac',capabilities:Object.freeze({canvas:'unavailable',mapping:'unavailable',macro:'unavailable'})});
const validRoute = x => x===ROUTES.COMMUNITY || x===ROUTES.NATIVE;
const snapshot = (rev,route,nativeEvidence=true) => Object.freeze({ rev, route, nativeEvidence, items:Object.freeze(route===ROUTES.COMMUNITY?[FIXTURE]:[nativeEvidence?NATIVE:Object.freeze({...NATIVE,state:'unknown',evidence:'not-verified',label:'Ornata 542 — disponibilité inconnue'})]) });
const createState = (rev=0,route=ROUTES.NATIVE,nativeEvidence=true,selection=null) => Object.freeze({ snapshot:snapshot(rev,route,nativeEvidence), selected:selection, realMappingAvailable:false });
export function initialState(){return createState();}
export function transition(state, action){
  if(!action || !Number.isSafeInteger(action.expectedRev) || action.expectedRev!==state.snapshot.rev) return {state,ok:false,reason:'stale-or-invalid-revision'};
  const {route,rev,nativeEvidence}=state.snapshot;
  if(action.type==='route'){
    if(!validRoute(action.route))return {state,ok:false,reason:'unknown-route'};
    if(action.route===route)return {state,ok:true,reason:'unchanged'};
    return {state:createState(rev+1,action.route,nativeEvidence),ok:true,reason:'route-changed-selection-cleared'};
  }
  if(action.type==='refresh-local'){
    // Only re-read caller-owned fixture or withdraw native evidence. No network.
    if(action.nativeEvidence!==undefined && action.nativeEvidence!==false)return {state,ok:false,reason:'native-status-cannot-be-promoted'};
    return {state:createState(rev+1,route,action.nativeEvidence===false?false:nativeEvidence),ok:true,reason:'snapshot-changed-selection-cleared'};
  }
  if(action.type==='select'){
    const item=state.snapshot.items.find(x=>x.deviceRef===action.deviceRef);
    if(route!==ROUTES.COMMUNITY || !item || item!==FIXTURE || item.state!=='simulated' || item.evidence!=='fixture-only')return {state,ok:false,reason:'device-not-selectable'};
    if(state.selected?.deviceRef===item.deviceRef)return {state,ok:true,reason:'unchanged'};
    return {state:createState(rev+1,route,nativeEvidence,Object.freeze({deviceRef:item.deviceRef,route,evidence:'fixture-only'})),ok:true,reason:'simulation-selected'};
  }
  if(action.type==='deselect'){
    if(!state.selected)return {state,ok:true,reason:'unchanged'};
    return {state:createState(rev+1,route,nativeEvidence),ok:true,reason:'selection-cleared'};
  }
  return {state,ok:false,reason:'unsupported-action'};
}
export function canvasFor(state,geometry){
  if(state.snapshot.route!==ROUTES.COMMUNITY || state.selected?.deviceRef!==FIXTURE.deviceRef || state.selected?.route!==ROUTES.COMMUNITY || state.selected?.evidence!=='fixture-only')return Object.freeze([]);
  return Object.freeze(geometry.positions.map(({id,bbox,sourceAlias,reference})=>Object.freeze({id,bbox:Object.freeze([...bbox]),label:sourceAlias,reference})));
}

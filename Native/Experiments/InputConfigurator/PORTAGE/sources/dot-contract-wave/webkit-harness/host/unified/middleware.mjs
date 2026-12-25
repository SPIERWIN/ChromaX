// SPDX-License-Identifier: GPL-3.0-or-later
// Single original ChromaX fixture middleware entry point.
// No process, IPC, transport, USB, keyboard input, or AppEngine APIs.
// Common v1 wire responses are not augmented or used as native authority.
import {CONTRACT,OPERATIONS,dispatchJson} from '../contract/contract.mjs';
import {DOMAIN,openDomain,nextDocument} from '../domain/domain.mjs';
import {createTemporaryFixtureSlot} from '../domain/temp-slot.mjs';
export const MIDDLEWARE='chromax.middleware.fixture.v1';
export const SOURCE_COMMIT='chromax-portage-source-v1';
const writeNames=OPERATIONS.filter(op=>op.endsWith('.apply')||op==='rollback');
const commonCaps=()=>Object.fromEntries(OPERATIONS.map(op=>[op,writeNames.includes(op)?'unavailable':'simulation-only']));
const localOps=[
  'profile.create','profile.clone','profile.select','profile.delete','macro.put','macro.delete',
  'text.put','text.delete','assignment.put','assignment.inherit','profile.clear-overrides','document.import-local-intent'
];
const domainCaps=()=>Object.fromEntries(localOps.map(op=>[op,'local-intent-only']));
export class MiddlewareError extends Error{constructor(code){super(code);this.code=code;}}
const need=(ok,code)=>{if(!ok)throw new MiddlewareError(code);};
// A runtime is intentionally single-session. Restart is a fresh runtime, not
// resurrecting state or a stale reference. All storage is private temp fixture.
export function createMiddleware(){
  let lifecycle='cold', purge='not-needed', slot=null, domain=null;
  function running(){need(lifecycle==='running'&&domain!==null,'NOT_RUNNING');}
  function status(){
    const active=lifecycle==='running';
    let summary=null,reconciliation=null;
    if(active){try{const r=domain.read();need(r!==null,'DOMAIN_STATE_UNAVAILABLE');const d=r.document;summary={revision:d.revision,selectedProfileId:d.selectedProfileId,profileCount:d.profiles.length,authority:r.authority};}catch(e){if(!domain.reconciliationStatus().blocked)throw e;}reconciliation=domain.reconciliationStatus();}
    return {
      middleware:MIDDLEWARE,sourceCommit:SOURCE_COMMIT,fixtureOnly:true,lifecycle,purge,
      nativeEffect:false,realApplied:false,
      native:{route:'appengine-unavailable',adapter:'unavailable',eligibility:'not-attested'},
      common:{contract:CONTRACT,route:'community-mock',active,authority:'fixture-only',baseRevision:0,
        stateScope:'static-fixture-not-local-domain',capabilities:commonCaps()},
      domain:{contract:DOMAIN,active,storage:active?'private-temporary-fixture':'none',
        stateScope:'local-desired-intentions-only',capabilities:domainCaps(),summary,reconciliation},
      bridge:{prepare:'explicit-key-to-key-draft-only',write:'unavailable',base:'common-static-revision-zero'}
    };
  }
  function purgeSlot(){
    domain=null;
    if(!slot){purge='not-needed';return;}
    try{slot.close();purge='purged';}
    catch{purge='failed';throw new MiddlewareError('PURGE_FAILED');}
    finally{slot=null;}
  }
  function start(){
    need(lifecycle==='cold','INVALID_LIFECYCLE');lifecycle='starting';
    try{
      slot=createTemporaryFixtureSlot();purge='pending';domain=openDomain(slot);domain.initialize();
      lifecycle='running';return status();
    }catch(error){
      lifecycle='failed';try{purgeSlot();}catch{throw new MiddlewareError('PURGE_FAILED');}
      throw new MiddlewareError('START_FAILED');
    }
  }
  function stop(){
    if(lifecycle==='stopped')return status();
    if(lifecycle==='failed'){need(purge!=='failed','PURGE_FAILED');lifecycle='stopped';return status();}
    if(lifecycle==='cold'){lifecycle='stopped';return status();}
    need(lifecycle==='running','INVALID_LIFECYCLE');lifecycle='stopping';
    try{purgeSlot();lifecycle='stopped';return status();}
    catch{lifecycle='failed';throw new MiddlewareError('PURGE_FAILED');}
  }
  function commonRequest(raw){running();return dispatchJson(raw);}
  function readDomain(){running();return domain.read();}
  function exportDomain(){running();return domain.exportLocalIntent();}
  function editDomain(raw){running();return domain.edit(raw);}
  function editOwnedDomain(raw){running();return domain.editOwned(raw);}
  function undoOwnedDomain(receipt){running();return domain.undoOwned(receipt);}
  function reconcileDomainRead(){running();return domain.reconcileRead();}
  // Transfer is a *draft* conversion, not automatic promotion into local state.
  // Input is the original common request, never a caller-asserted receipt/plan.
  // The static common v1 snapshot is not the dynamic domain: after any local
  // revision, it must be considered stale. No auto-rebase or write follows.
  function prepareDomainDraft(rawCommonRequest,expectedDomainRevision){
    running();need(!domain.reconciliationStatus().blocked,'RECONCILIATION_REQUIRED');const result=dispatchJson(rawCommonRequest);
    need(result.outcome==='ok'&&result.authority==='fixture-only'&&result.nativeEffect===false,'COMMON_REFUSED');
    need(result.operation==='mapping.propose','EXPLICIT_DOMAIN_AUTHORING_REQUIRED');
    const p=result.result;
    need(p?.mode==='draft-only'&&p.willWrite===false&&p.change?.kind==='key-to-key'&&p.change.layer==='normal','EXPLICIT_DOMAIN_AUTHORING_REQUIRED');
    const r=domain.read();need(r!==null,'DOMAIN_STATE_UNAVAILABLE');const d=r.document;
    need(Number.isSafeInteger(expectedDomainRevision)&&expectedDomainRevision>=0&&expectedDomainRevision===d.revision,'DOMAIN_REVISION_MISMATCH');
    need(p.baseRevision===d.revision,'COMMON_BASE_STALE');
    need(p.profileId===d.selectedProfileId,'PROFILE_MISMATCH');
    const localCommand={operation:'assignment.put',expectedRevision:expectedDomainRevision,profileId:p.profileId,
      assignment:{sourceUsage:p.change.sourceUsage,layer:'normal',action:{kind:'key-to-key',destinationUsage:p.change.destinationUsage}}};
    // Validate the candidate through the same domain interpreter, in memory only.
    // Do not call edit(), CAS or any writer here. Consumer must choose explicitly.
    nextDocument(domain.exportLocalIntent(),JSON.stringify(localCommand));
    return {authority:'fixture-local-draft',nativeEffect:false,realApplied:false,willWrite:false,
      commonBaseRevision:p.baseRevision,expectedDomainRevision,localCommand};
  }
  return Object.freeze({status,start,stop,commonRequest,readDomain,exportDomain,editDomain,editOwnedDomain,undoOwnedDomain,reconcileDomainRead,prepareDomainDraft});
}

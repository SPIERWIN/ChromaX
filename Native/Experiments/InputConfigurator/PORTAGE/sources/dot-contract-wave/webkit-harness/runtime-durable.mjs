// SPDX-License-Identifier: GPL-3.0-or-later
// Composition only for a trusted, explicitly provisioned disposable cx079-* root.
// The actual middleware remains authoritative for static common requests and its
// own ephemeral slot. The durable session is the *sole* editor of local intents.
import * as domain from './host/domain/domain.mjs';
import {createMiddleware} from './host/unified/middleware.mjs';
import {openIntentSession} from '../../durable-fixture-108/intent-session.mjs';

const err=code=>Object.assign(new Error(code),{code});
const proof=document=>({authority:'fixture-local-intent',nativeEffect:false,realApplied:false,document});
export const STORAGE='private-temporary-durable-fixture';
export function createDurableRuntime(root){
  const middleware=createMiddleware();
  let session=null, base=null, ticket=null, state='cold';
  function running(){if(state!=='running')throw err('NOT_RUNNING');}
  function readSnapshot(){try{return session.read();}catch{throw err('STORAGE_READ_FAILED');}}
  function decode(snapshot){if(snapshot.revision===null)throw err('NOT_INITIALIZED');return domain.validateDocument(snapshot.raw);}
  function status(){
    const s=middleware.status();
    if(state!=='running')return s;
    let summary=null;
    try{const d=decode(readSnapshot());summary={revision:d.revision,selectedProfileId:d.selectedProfileId,profileCount:d.profiles.length,authority:'fixture-local-intent'};}
    catch(e){if(!session.status().blocked)throw e;}
    const r=session.status();
    return {...s,domain:{...s.domain,storage:STORAGE,summary,reconciliation:{...r,nativeEffect:false,realApplied:false}},
      durableFixture:{retainedTemporary:true,undoSurvivesStop:false}};
  }
  function start(){
    if(state!=='cold')throw err('INVALID_LIFECYCLE');
    try{
      middleware.start();
      session=openIntentSession(root,domain,middleware);
      const initial=readSnapshot();
      if(initial.revision===null){
        const p=session.prepareInitialize(initial), r=session.commit(p);
        if(r.outcome!=='committed')throw err('START_FAILED');
      }
      state='running';return status();
    }catch{session?.stop();session=null;state='failed';middleware.stop();throw err('START_FAILED');}
  }
  function stop(){
    session?.stop();session=null;base=ticket=null;state='stopped';
    // ONLY the original private ephemeral engine slot is purged.
    // The test owner, not the UI, subsequently removes its cx079-* repository.
    return middleware.stop();
  }
  function readDomain(){running();base=readSnapshot();return proof(decode(base));}
  function commit(plan,kind){
    const r=session.commit(plan);
    if(r.outcome==='conflict')throw err(kind==='undo'?'UNDO_CONFLICT':'CONFLICT');
    if(r.outcome!=='committed'){ticket=r.ticket;throw err('STORAGE_WRITE_FAILED');}
    base=r.after;
    return {...proof(decode(r.after)),...(kind==='edit'?{undoReceipt:r.undoReceipt}:{})};
  }
  function editOwnedDomain(raw){
    running();
    if(!base)throw err('STORAGE_READ_FAILED');
    return commit(session.prepareEdit(base,raw),'edit');
  }
  function undoOwnedDomain(receipt){running();return commit(session.prepareUndo(receipt),'undo');}
  function prepareDomainDraft(raw,revision){
    running();
    if(session.status().blocked)throw err('RECONCILIATION_REQUIRED');
    if(!base||base.revision!==revision)throw err('DOMAIN_REVISION_MISMATCH');
    if(revision!==0)throw err('COMMON_BASE_STALE');
    // Revision zero may only translate if it matches the original fresh fixture exactly.
    if(base.raw!==JSON.stringify(domain.initialFixture()))throw err('COMMON_REFUSED');
    return middleware.prepareDomainDraft(raw,revision);
  }
  function reconcileDomainRead(){
    running();const r=session.status();
    if(!r.blocked)throw err('NO_RECONCILIATION_PENDING');
    let revision=null;try{revision=readSnapshot().revision;}catch{}
    let comparison='unreadable';
    if(r.reason==='EXTERNAL_RESET')comparison='external-reset';
    else if(ticket){comparison=({published:'candidate-present','not-published':'previous-present',diverged:'divergent',unknown:'unreadable'})[session.reconcile(ticket).comparison]??'unreadable';}
    return {blocked:true,comparison,observedRevision:revision,nativeEffect:false,realApplied:false};
  }
  return Object.freeze({status,start,stop,readDomain,editOwnedDomain,undoOwnedDomain,prepareDomainDraft,reconcileDomainRead,commonRequest:raw=>{running();return middleware.commonRequest(raw);}});
}

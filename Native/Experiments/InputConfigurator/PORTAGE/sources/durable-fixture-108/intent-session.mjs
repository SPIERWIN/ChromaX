// SPDX-License-Identifier: GPL-3.0-or-later
import {openFixture} from './adapter.mjs';

function requireThat(ok, code) {
  if (!ok) throw Object.assign(new Error(code), {code});
}
const handle = () => Object.freeze({});

// Dependencies are trusted local modules at composition time, never values from a UI request.
// No start/stop of middleware, slot emulation, or path discovery here.
export function openIntentSession(root, domain, middleware = null) {
  const store = openFixture(root);
  const snapshots = new WeakSet();
  let stopped = false, pending = null, owned = null, uncertain = null;
  let last = null, readFence = null;
  function live() { requireThat(!stopped, 'SESSION_STOPPED'); }
  const blocked = () => !!(uncertain || readFence);
  function writable() { live(); requireThat(!blocked(), 'RECONCILIATION_REQUIRED'); }
  function available() { writable(); requireThat(!pending, 'TRANSACTION_PENDING'); }

  function read() {
    live();
    try {
      const {mark, document: raw} = store.read();
      const d = raw === '' ? null : domain.validateDocument(raw);
      const base = Object.freeze({mark, raw, revision: d?.revision ?? null, profile: d?.selectedProfileId ?? null});
      if (last && last.mark !== mark && (Number(mark.split(':')[1]) <= Number(last.mark.split(':')[1]) ||
        (last.revision !== null && (d === null || d.revision <= last.revision)))) {
        readFence ??= 'EXTERNAL_RESET';
      }
      if (!readFence) last = base;
      snapshots.add(base);
      return base;
    } catch (error) {
      if (last) readFence ??= 'READ_UNVERIFIED';
      throw error;
    }
  }
  function checkBase(base) {
    available();
    requireThat(snapshots.has(base), 'OBSERVATION_NOT_OWNED');
  }
  function stage(base, doc, kind) {
    const proposal = store.prepare(base.mark, JSON.stringify(doc));
    // Seul ticket sérialisable : comparaison en lecture. Le plan lui-même est une capacité locale.
    const ticket = Object.freeze({expected: proposal.expected, target: proposal.target});
    const plan = Object.freeze({ticket});
    pending = {base, proposal, plan, kind};
    return plan;
  }
  function prepareEdit(base, rawCommand) {
    checkBase(base);
    requireThat(base.revision !== null, 'NOT_INITIALIZED');
    // Le point d'entrée hôte local n'offre pas de remplacement global.
    // nextDocument reste responsable de la forme stricte, des doublons et des bornes.
    const doc = domain.nextDocument(base.raw, rawCommand);
    requireThat(JSON.parse(rawCommand).operation !== 'document.import-local-intent', 'REPLACEMENT_DISABLED');
    return stage(base, doc, 'edit');
  }
  function prepareModule(base, commonRequest) {
    checkBase(base);
    requireThat(base.revision !== null && middleware, 'MODULE_UNAVAILABLE');
    const draft = middleware.prepareDomainDraft(commonRequest, base.revision);
    const cmd = draft?.localCommand;
    requireThat(draft?.authority === 'fixture-local-draft' && draft.willWrite === false &&
      draft.nativeEffect === false && draft.realApplied === false &&
      draft.commonBaseRevision === base.revision && draft.expectedDomainRevision === base.revision &&
      cmd?.operation === 'assignment.put' && cmd.expectedRevision === base.revision &&
      cmd.profileId === base.profile, 'MODULE_DRAFT_UNVERIFIED');
    return prepareEdit(base, JSON.stringify(cmd));
  }
  function prepareUndo(receipt) {
    available();
    requireThat(owned && owned.receipt === receipt, 'UNDO_NOT_OWNED');
    const {before, after} = owned;
    owned = null; // une tentative, même si un tiers fait échouer son CAS
    requireThat(after.revision < Number.MAX_SAFE_INTEGER, 'REVISION_EXHAUSTED');
    const previous = domain.validateDocument(before.raw);
    previous.revision = after.revision + 1;
    return stage(after, domain.validateDocument(JSON.stringify(previous)), 'undo');
  }
  function commit(plan) {
    writable();
    requireThat(pending && pending.plan === plan, 'TRANSACTION_NOT_OWNED');
    const {base, proposal, kind} = pending;
    pending = owned = null;
    // Même si le transport échoue après rename, aucune autorité d'undo n'est créée.
    uncertain = plan.ticket;
    const ack = store.publish(proposal);
    if (ack === 'conflict') {
      uncertain = null;
      return {outcome: 'conflict'};
    }
    if (ack === 'committed') {
      let after;
      try { after = read(); } catch { /* relecture incertaine */ }
      if (!readFence && after?.mark === proposal.target && after.raw === proposal.document) {
        uncertain = null;
        if (kind === 'edit') owned = {before: base, after, receipt: handle()};
        return {outcome: 'committed', after, undoReceipt: owned?.receipt ?? null};
      }
    }
    return {outcome: 'reconcile', ticket: uncertain};
  }
  function reconcile(ticket) {
    live();
    requireThat(typeof ticket?.expected === 'string' && typeof ticket.target === 'string' &&
      ticket.expected !== ticket.target, 'INVALID_READ_TICKET');
    requireThat(!uncertain || (uncertain.expected === ticket.expected && uncertain.target === ticket.target),
      'DIFFERENT_TRANSACTION');
    // Observation uniquement. Ni droit d'annuler, ni déblocage après perte d'ack.
    return {comparison: store.reconcile(ticket), blocked: blocked()};
  }
  return Object.freeze({
    read, prepareEdit, prepareModule, prepareUndo, commit, reconcile,
    status() { live(); return {blocked:blocked(), reason:uncertain ? 'WRITE_OUTCOME_UNKNOWN' : readFence}; },
    prepareInitialize(base) {
      checkBase(base);
      requireThat(base.raw === '', 'ALREADY_INITIALIZED');
      return stage(base, domain.initialFixture(), 'init');
    },
    stop() { stopped = true; pending = owned = uncertain = last = null; },
  });
}

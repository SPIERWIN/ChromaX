// SPDX-License-Identifier: GPL-2.0-or-later
// Trusted local composition for makeShowcase(reference, runtimeFactory).
// The injected local runtime remains the only owner of its slots and domain.
import {productAdapter542} from './product-adapter.mjs';

const fail = code => { throw Object.assign(new Error(code), {code}); };
const safe = s => s?.middleware === 'chromax.middleware.fixture.v1' && s.fixtureOnly === true &&
  s.nativeEffect === false && s.realApplied === false && s.native?.route === 'appengine-unavailable' &&
  s.native.adapter === 'unavailable' && s.native.eligibility === 'not-attested';
function revision(s) {
  if (!safe(s) || s.lifecycle !== 'running' || s.common?.route !== 'community-mock' ||
      s.common.baseRevision !== 0 || s.common.active !== true || s.domain?.active !== true ||
      s.domain.storage !== 'private-temporary-durable-fixture' ||
      s.durableFixture?.retainedTemporary !== true || s.durableFixture.undoSurvivesStop !== false)
    fail('UNQUALIFIED_DURABLE_HOST');
  if (s.domain.reconciliation?.blocked !== false) fail('RECONCILIATION_REQUIRED');
  const summary = s.domain.summary;
  if (summary?.authority !== 'fixture-local-intent' || !Number.isSafeInteger(summary.revision) ||
      summary.revision < 0) fail('UNVERIFIED_REVISION');
  return summary.revision;
}

export function bindDurable542({unit, createRuntime, nextSource}) {
  if (!Number.isInteger(unit) || unit < 0 || unit > 255 ||
      typeof createRuntime !== 'function' || typeof nextSource !== 'function') fail('INVALID_BINDING');
  const instanceRef = `fixture:unit-${unit}`;
  let active = null, purgeUnverified = false;

  function runtimeFactory() {
    if (purgeUnverified) fail('PURGE_UNVERIFIED');
    const raw = createRuntime(); // cold; root and source are chosen outside the page
    const ctl = new AbortController();
    const lease = {raw, product: null, revision: null, receipt: null};
    let attempted = false, enteredHost = false, stopped = false, stopResult = null;
    function check() {
      if (purgeUnverified) fail('PURGE_UNVERIFIED');
      if (active !== lease || !lease.product) fail('STALE_PRODUCT_CYCLE');
    }
    function stop() {
      if (stopped) {
        if (!stopResult) fail('PURGE_UNVERIFIED');
        return structuredClone(stopResult);
      }
      stopped = true;
      lease.product = lease.receipt = null;
      ctl.abort(); // reserve this cycle until cleanup finishes, but revoke all its operations now
      try {
        const s = raw.stop();
        if (!safe(s) || s.lifecycle !== 'stopped' ||
            s.purge !== (enteredHost ? 'purged' : 'not-needed')) fail('PURGE_UNVERIFIED');
        stopResult = {...structuredClone(s), purgeScope:'ephemeral-engine-only', durableAction:'none'};
        return structuredClone(stopResult);
      } catch {
        purgeUnverified = true;
        fail('PURGE_UNVERIFIED');
      } finally {
        if (active === lease) active = null;
      }
    }
    function start() {
      if (attempted || stopped || active || purgeUnverified) fail('PRODUCT_CYCLE_NOT_AVAILABLE');
      attempted = true;
      active = lease;
      try {
        const cold = raw.status();
        if (!safe(cold) || cold.lifecycle !== 'cold' || cold.common?.route !== 'community-mock')
          fail('UNQUALIFIED_DURABLE_HOST');
        const product = productAdapter542.open(cold.common.route, nextSource(), ctl.signal);
        const id = product.identity();
        if (id.instanceRef !== instanceRef || id.authority !== 'fixture-only' || id.nativeEffect !== false ||
            id.productId !== 542 || id.vendorId !== 5426 || id.layoutId !== 4 || id.editionId !== 0)
          fail('UNQUALIFIED_PRODUCT');
        enteredHost = true;
        const s = raw.start();
        revision(s); // non-zero is valid on a retained, qualified document
        lease.product = product;
        return s;
      } catch (error) {
        stop();
        throw error;
      }
    }
    // Only methods in runtime-durable.mjs. Do not emulate export/edit/import or
    // refresh the durable edit base from a product observation.
    const forward = name => (...args) => { check(); return raw[name](...args); };
    return Object.freeze({start, stop, status: () => raw.status(),
      readDomain: forward('readDomain'), editOwnedDomain: forward('editOwnedDomain'),
      undoOwnedDomain: forward('undoOwnedDomain'), prepareDomainDraft: forward('prepareDomainDraft'),
      reconcileDomainRead: forward('reconcileDomainRead'), commonRequest: forward('commonRequest')});
  }

  function current() {
    if (purgeUnverified) fail('PURGE_UNVERIFIED');
    if (!active?.product) fail('STALE_PRODUCT_CYCLE');
    const a = active;
    try {
      const rev = revision(a.raw.status()); // status does not set runtime-durable's edit base
      if (rev !== a.revision) { a.revision = rev; a.receipt = null; }
    } catch (error) {
      a.receipt = null;
      throw error;
    }
    return a;
  }
  function observe() {
    const a = current(), p = a.product;
    a.receipt ??= Object.freeze({});
    return {receipt: a.receipt, revision: a.revision, fixtureOnly: true, nativeEffect: false, realApplied: false,
      identity: p.identity(), capabilities: p.capabilities(), reports: p.declaredReports(), rgb: p.rgb.state(),
      positions: {associated: 7, unassociated: 98, evidence: 'synthetic-arbitrary-associations', physicalObservation: false}};
  }
  function previewRgb(receipt, pixels) {
    if (!receipt || active?.receipt !== receipt) fail('STALE_PRODUCT_RECEIPT');
    const a = current();
    if (a.receipt !== receipt) fail('STALE_PRODUCT_RECEIPT');
    return {...a.product.rgb.preview(pixels), revision: a.revision,
      authority: 'fixture-only', hardware: 'unobserved', nativeEffect: false, realApplied: false};
  }
  return Object.freeze({runtimeFactory, observe, previewRgb});
}

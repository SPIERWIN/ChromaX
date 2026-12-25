// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only projection of the existing ChromaX fixture view. No I/O or authority.
export const STARTUP_CONTRACT = 'chromax.showcase-startup.v1';
const DEVICE = 'fixture-ornata-542';
const NATIVE = 'appengine-unavailable';
const COMMUNITY = 'community-mock';
const operations = ['discovery','identity','state.read','mapping.read','mapping.propose',
  'mapping.apply','macro.read','macro.propose','macro.apply','profile.read',
  'profile.propose','profile.apply','rollback'];
const mutations = ['mapping.apply','macro.apply','profile.apply','rollback'];
const result = (phase, reason, facts = {}) => Object.freeze({
  contract: STARTUP_CONTRACT, protocolVersion: 1, appEngineVersion: 'not-observed',
  evidence: 'fixture-only', nativeEffect: false, phase, reason,
  device: 'unknown', capabilities: 'unknown', profiles: 'not-loaded',
  canRender: false, canEdit: false, configuratorAvailable: false, ...facts,
});
export function pendingStartup() { return result('waiting', 'RESPONSE_PENDING'); }
export function startupFailure(code) {
  if (code === 'UNSUPPORTED_VERSION') return result('incompatible', code);
  if (['CLOSED','TRANSPORT_REFUSED','RUNNER_START_FAILED','RESPONSE_TIMEOUT'].includes(code))
    return result('disconnected', code);
  return result('refused', 'INVALID_RESPONSE');
}
export function classifyBridgeError(error) {
  // WebKit wraps the host's error in Error.message. Never match a substring.
  const message = error?.message;
  if (message === 'INVALID_MESSAGE') return 'INVALID_MESSAGE';
  if (['REFUSED','CLOSED','TRANSPORT_REFUSED','RESPONSE_TIMEOUT','UNSUPPORTED_VERSION','INVALID_RESPONSE'].includes(message)) return message;
  if (/^RUNNER_START_FAILED(?: ERR_[A-Z_]{1,48})?$/.test(message)) return 'RUNNER_START_FAILED';
  return 'TRANSPORT_REFUSED';
}
export function startupFromView(view) {
  const state = view?.common?.state, snapshot = state?.snapshot;
  if (!snapshot || ![COMMUNITY,NATIVE].includes(snapshot.route) ||
      !Array.isArray(snapshot.items) || !Number.isSafeInteger(view.viewRevision) || view.viewRevision < 0 ||
      view.realApplyAvailable !== false || view.realRollbackAvailable !== false ||
      view.purgeScope !== 'ephemeral-engine-only' || view.durableFixtureRetained !== true)
    return result('refused', 'INVALID_VIEW');
  if (snapshot.route === NATIVE)
    return result('refused', 'NATIVE_ADAPTER_UNAVAILABLE', {capabilities:'unavailable'});
  if (view.common.discovery !== 'fixture-discovered') return result('refused', 'CONTRACT_UNVERIFIED');
  // No selection is NOT absence. An empty, verified inventory is absence.
  if (snapshot.items.length === 0) {
    if (state.selected || view.common.observed || view.local) return result('refused', 'CONTEXT_MISMATCH');
    return result('absent', 'FIXTURE_ABSENT', {device:'absent'});
  }
  const item = snapshot.items[0];
  if (snapshot.items.length !== 1 || item?.deviceRef !== DEVICE || item.model?.vendorId !== 0x1532 ||
      item.model?.productId !== 542 || item.model?.kind !== 'keyboard' ||
      item.state !== 'simulated' || item.evidence !== 'fixture-only')
    return result('refused', 'CONTEXT_MISMATCH');
  const facts = {device:'fixture-present'};
  const observed = view.common.observed;
  if (!state.selected) {
    if (observed || view.local) return result('refused', 'CONTEXT_MISMATCH', facts);
    return result('waiting', 'SELECTION_REQUIRED', {...facts,canRender:true});
  }
  if (state.selected.deviceRef !== DEVICE || state.selected.route !== COMMUNITY ||
      state.selected.evidence !== 'fixture-only' || observed?.deviceRef !== DEVICE ||
      observed?.authority !== 'fixture-only') return result('refused', 'CONTEXT_MISMATCH', facts);
  const caps = observed.capabilities;
  if (!caps || operations.some(op => !Object.hasOwn(caps,op)))
    return result('waiting', 'CAPABILITIES_UNKNOWN', facts);
  if (Object.keys(caps).length !== operations.length || operations.some(op =>
    caps[op] !== (mutations.includes(op) ? 'unavailable' : 'simulation-only')))
    return result('refused', 'CAPABILITIES_UNAVAILABLE', {...facts,capabilities:'unavailable'});
  facts.capabilities = 'simulation-only';
  if (view.fault || view.domainError)
    return result('refused', 'BACKEND_NOT_WRITABLE', {...facts,profiles:'unavailable'});
  if (!view.local) {
    if (view.lifecycle === 'running') return result('refused', 'PROFILES_UNAVAILABLE', {...facts,profiles:'unavailable'});
    return result('waiting', 'INITIALIZATION_REQUIRED', {...facts,canRender:true});
  }
  const local = view.local, doc = local.document;
  if (local.authority !== 'fixture-local-intent' || local.nativeEffect !== false ||
      local.realApplied !== false || doc?.fixtureOnly !== true || doc.contract !== 'chromax.domain.fixture.v1' ||
      !Number.isSafeInteger(doc.revision) || doc.revision < 0 || !Array.isArray(doc.profiles))
    return result('refused', 'INVALID_PROFILE_PROOF', {...facts,profiles:'unavailable'});
  if (!doc.profiles.length || !view.profile || !/^fixture-profile-[1-9][0-9]{0,2}$/.test(doc.selectedProfileId) || !doc.profiles.some(p => p?.profileId === doc.selectedProfileId) ||
      view.profile.profileId !== doc.selectedProfileId)
    return result('waiting', 'PROFILE_MISSING', {...facts,profiles:'missing'});
  if (view.readOnly) return result('refused', 'BACKEND_NOT_WRITABLE', {...facts,profiles:'available',canRender:true});
  if (view.lifecycle !== 'running') return result('refused', 'BACKEND_NOT_RUNNING', facts);
  return result('available', 'LOCAL_FIXTURE_AVAILABLE', {...facts,profiles:'available',canRender:true,canEdit:true,configuratorAvailable:true});
}
export function decodeResponse(raw, id) {
  if (typeof raw !== 'string' || raw.length > 131072) throw Error('INVALID_RESPONSE');
  let answer;
  try { answer = JSON.parse(raw); } catch { throw Error('INVALID_RESPONSE'); }
  if (!answer || typeof answer !== 'object') throw Error('INVALID_RESPONSE');
  if (answer.version !== 1) throw Error('UNSUPPORTED_VERSION');
  if (answer.id !== id || typeof answer.ok !== 'boolean' || typeof answer.reason !== 'string' || !answer.view)
    throw Error('INVALID_RESPONSE');
  const startup = startupFromView(answer.view);
  if (startup.reason === 'INVALID_VIEW') throw Error('INVALID_RESPONSE');
  if (answer.startup?.contract !== STARTUP_CONTRACT) throw Error('UNSUPPORTED_VERSION');
  if (JSON.stringify(answer.startup) !== JSON.stringify(startup)) throw Error('INVALID_RESPONSE');
  return {answer,startup};
}

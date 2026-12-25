// SPDX-License-Identifier: GPL-3.0-or-later
// Pure view of separate ChromaX capability lanes. Presentation only.
// Input must be the existing availability(startup, view) result AFTER response validation.
// No I/O, helper discovery, service control, Razer API, device event, or hardware effect.
const FIXTURE_STATES = Object.freeze({
  ready: 'fixture-editing',
  native: 'native-route-unavailable',
  waiting: 'fixture-waiting',
  absent: 'fixture-absent',
  capabilities: 'fixture-capabilities-unavailable',
  profile: 'fixture-profile-unavailable',
  timeout: 'fixture-timeout',
  disconnected: 'fixture-disconnected',
  version: 'fixture-incompatible',
  error: 'fixture-unavailable',
});
export function companionSummary(verifiedAvailability) {
  const state = typeof verifiedAvailability === 'string' &&
    Object.hasOwn(FIXTURE_STATES, verifiedAvailability)
    ? FIXTURE_STATES[verifiedAvailability] : FIXTURE_STATES.error;
  const row = (lane, status, evidence, scope) =>
    Object.freeze({lane, status, evidence, scope});
  return Object.freeze([
    row('studio', 'current-not-observed', 'historical-verified-reference-mac', 'lighting-only'),
    row('key-observation', 'not-connected', 'no-physical-input-evidence', 'explicit-diagnostic-only'),
    row('assignment', state, 'fixture-only', 'local-intentions-only'),
    row('synapse-native', 'not-attested', 'no-native-product-configurator-evidence', 'official-host-required'),
  ]);
}

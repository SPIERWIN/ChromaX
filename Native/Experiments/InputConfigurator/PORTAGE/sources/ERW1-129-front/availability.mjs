// SPDX-License-Identifier: GPL-3.0-or-later
// Labels for the validated chromax.showcase-startup.v1 response. "canRender"
// permits a waiting screen; only configuratorAvailable permits the product renderer.
export function availability(startup, view) {
  if (startup?.contract !== 'chromax.showcase-startup.v1' || startup.protocolVersion !== 1 || startup.evidence !== 'fixture-only' ||
      startup.nativeEffect !== false || startup.appEngineVersion !== 'not-observed') return 'error';
  if (startup.phase === 'disconnected') return startup.reason === 'RESPONSE_TIMEOUT' ? 'timeout' : 'disconnected';
  if (startup.phase === 'incompatible') return 'version';
  if (startup.reason === 'NATIVE_ADAPTER_UNAVAILABLE') return 'native';
  if (startup.reason === 'CAPABILITIES_UNKNOWN' || startup.reason === 'CAPABILITIES_UNAVAILABLE') return 'capabilities';
  if (startup.reason === 'PROFILE_MISSING' || startup.reason === 'PROFILES_UNAVAILABLE') return 'profile';
  if (startup.phase === 'absent') return 'absent';
  if (startup.phase === 'waiting') return 'waiting';
  if (startup.phase !== 'available' || startup.reason !== 'LOCAL_FIXTURE_AVAILABLE' || startup.configuratorAvailable !== true ||
      startup.canEdit !== true || startup.capabilities !== 'simulation-only' || startup.profiles !== 'available')
    return 'error';
  // The fixture contract is scoped to model 542, layout 4. Its synthetic grid
  // does not represent a physical keyboard layout.
  const doc = view?.local?.document;
  return doc?.contract === 'chromax.domain.fixture.v1' && doc.schemaVersion === 1 &&
    doc.model?.vendorId === 0x1532 && doc.model.productId === 542 && doc.model.layoutId === 4 &&
    view.common?.state?.snapshot?.items?.[0]?.capabilities?.canvas === 'simulation-only' ? 'ready' : 'error';
}

// SPDX-License-Identifier: GPL-2.0-or-later
// Original geometry REVIEW only. No transport, model asset or install path.
import {iso105Template,iso105Coverage} from '../manual-measurement/iso105.mjs';
import {validateMeasurementDraft,normalizeMeasurementDraft} from '../manual-measurement/measurements.mjs';
const expected=Object.freeze(iso105Template().keys.map(k=>k.id));
const expectedSet=new Set(expected);
const fail=message=>{throw new TypeError(`geometry review: ${message}`);};

/** A contributor's complete declared rectangle set, not independently verified physical geometry. */
export function generateReview(value){
 // The existing validator checks exact fields, provenance declarations, finite dimensions,
 // individual source, uniqueness, rectangle bounds and non-overlap; no physical verification.
 const draft=validateMeasurementDraft(value);
 if(draft.scope!=='original-manual-unverified')fail('synthetic input is not eligible for contributor review');
 const counts=iso105Coverage(draft);
 if(draft.keys.length!==105||counts.submittedRows!==105||counts.unsubmittedRows!==0||
    draft.keys.some(k=>!expectedSet.has(k.id)))fail('requires all 105 planned neutral IDs; no missing or foreign positions');
 const normalized=normalizeMeasurementDraft(draft);
 // No labels are copied: an input label is contributor-supplied free text, not an identifier.
 // The rectangle of a nonrectangular physical key is not a faithful measurement. Such a draft
 // must remain incomplete under geometry-v1; do not approximate a polygon to pass this gate.
 const byId=new Map(normalized.keys.map(k=>[k.id,k.rect]));
 return {
  schema:'iso105-geometry-review-v1',scope:'original-declared-review-only',units:'key-unit',
  status:'all-planned-rows-submitted-not-physically-verified',
  physicalVerification:'not-verified',externalProvenanceVerification:'not-verified',
  installEligible:false,manifestEligible:false,mappingEligible:false,
  provenance:{method:draft.provenance.method,declarations:{...draft.provenance.attestations},
   source:'contributor-declared-no-independent-attestation'},
  plannedPositions:105,submittedPositions:105,canvas:{...normalized.canvas},
  positions:expected.map(id=>({id,rect:{...byId.get(id)}})),
 };
}
export function reviewJSON(value){return JSON.stringify(generateReview(value),null,2)+'\n';}
// There is deliberately no authorization or installation API in this module.
export function assertInstallationUnavailable(){
 fail('installation unavailable: external provenance, physical measurements and authorized integration have not been independently established');
}

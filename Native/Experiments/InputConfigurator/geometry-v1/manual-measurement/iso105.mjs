// Original neutral planning topology for a conventional full-size ISO 105-position board.
// This is not a measured keyboard layout, not a manufacturer's data, and not a mapping.
import {measurementTemplate,validateMeasurementDraft} from './measurements.mjs';

// Grouping is a contributor's counting convention, not a geometric or hardware claim.
// A multi-row key is counted only once, e.g. main-upper for the ISO Enter convention.
const GROUPS=Object.freeze([
 Object.freeze({group:'function-top',cluster:'function',count:13}),
 Object.freeze({group:'system-top',cluster:'system',count:3}),
 Object.freeze({group:'main-number',cluster:'main',count:14}),
 Object.freeze({group:'main-upper',cluster:'main',count:14}),
 Object.freeze({group:'main-home',cluster:'main',count:13}),
 Object.freeze({group:'main-lower',cluster:'main',count:13}),
 Object.freeze({group:'main-bottom',cluster:'main',count:8}),
 Object.freeze({group:'nav-grid',cluster:'navigation',count:6}),
 Object.freeze({group:'nav-arrows',cluster:'navigation',count:4}),
 Object.freeze({group:'numpad',cluster:'numpad',count:17})
]);
const PLANNED=GROUPS.flatMap(g=>Array.from({length:g.count},(_,i)=>Object.freeze({id:`local-key-${g.group}-${String(i+1).padStart(2,'0')}`,group:g.group,cluster:g.cluster})));
const INDEX=new Map(PLANNED.map(x=>[x.id,x]));
if(PLANNED.length!==105||INDEX.size!==105)throw new Error('inconsistent neutral planning counts');

/** A copy of the manual draft, intentionally unfilled, with stable locally invented position labels. */
export function iso105Template(){
 const draft=measurementTemplate(PLANNED.length);
 draft.keys=draft.keys.map((k,i)=>({...k,id:PLANNED[i].id}));
 return draft;
}

/** Count rows included in a valid draft, not measurements verified. Blank template is not accepted. */
export function iso105Coverage(value){
 const draft=value===undefined?undefined:validateMeasurementDraft(value);
 const present=new Set();
 if(draft)for(const k of draft.keys){
  if(!INDEX.has(k.id))throw new TypeError('measurement draft: id not in neutral ISO105 template');
  present.add(k.id);
 }
 const groups=GROUPS.map(g=>{
  const ids=PLANNED.filter(x=>x.group===g.group).map(x=>x.id);
  const submitted=ids.filter(id=>present.has(id)).length;
  return {group:g.group,cluster:g.cluster,planned:g.count,submitted,unsubmitted:g.count-submitted};
 });
 const clusters=Array.from(new Set(GROUPS.map(g=>g.cluster)),cluster=>{
  const rows=groups.filter(g=>g.cluster===cluster); const total=k=>rows.reduce((n,r)=>n+r[k],0);
  return {cluster,planned:total('planned'),submitted:total('submitted'),unsubmitted:total('unsubmitted')};
 });
 return {schema:'iso105-neutral-collection-coverage-v1',scope:'planning-only',physicalVerification:'not-verified',
  draftScope:draft?.scope??'none',coverage:'partial',plannedPositions:PLANNED.length,submittedRows:present.size,unsubmittedRows:PLANNED.length-present.size,
  groups,clusters,unsubmittedIds:PLANNED.filter(x=>!present.has(x.id)).map(x=>x.id)};
}

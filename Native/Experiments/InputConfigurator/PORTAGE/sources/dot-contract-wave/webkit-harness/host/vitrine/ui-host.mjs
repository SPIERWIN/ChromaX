// SPDX-License-Identifier: GPL-3.0-or-later
// Browser view over the original contract + fixture domain. No key-event listeners.
const geometry=GEOMETRY_PLACEHOLDER,reference=REFERENCES_PLACEHOLDER;
const app=Showcase.makeShowcase(reference.known);const {ROUTES,canvasFor}=Selector;
const $=id=>document.getElementById(id);
function render(){
 const view=app.view(),common=view.common,state=common.state,{route,items}=state.snapshot,vr=view.viewRevision,native=route===ROUTES.NATIVE,item=items[0],local=view.local,profile=view.profile,source=view.source;
 const dispatchAt=(type,extra={})=>dispatch({type,expectedViewRevision:vr,...extra});
 const readOnlyAllowed=new Set(['route','select','deselect','refresh-local','source.select','domain.reconcile']);
 const bind=(id,type,extra={},disabled=false)=>{const b=$(id);b.disabled=disabled||(view.readOnly&&!readOnlyAllowed.has(type));b.onclick=()=>dispatchAt(type,extra);};
 const makeButton=(label,type,extra={},disabled=false)=>{const b=document.createElement('button');b.setAttribute('type','button');b.textContent=label;b.disabled=disabled||(view.readOnly&&!readOnlyAllowed.has(type));b.onclick=()=>dispatchAt(type,extra);return b;};
 const line=(parent,text,buttons=[])=>{const li=document.createElement('li');const span=document.createElement('span');span.textContent=text;li.append(span,...buttons);parent.append(li);};
 const refs=new Map(view.known.map(k=>[k.id,k]));const refLabel=k=>`${k.sourceAlias} · usage ${k.usage}`;
 $('native').setAttribute('aria-pressed',String(native));$('community').setAttribute('aria-pressed',String(!native));
 $('title').textContent=item.label;
 $('badge').textContent=native?(item.state==='unavailable'?'Catalogue Mac : indisponible':'État natif inconnu'):'SIMULATION LOCALE';
 $('detail').textContent=native?'Le moteur d’entrée reconnaît historiquement le 542, mais son éligibilité à Macro n’est pas établie. Cette vitrine n’est pas Synapse.':'Sélectionner le double pour ouvrir la vitrine de personnalisation communautaire.';
 $('contract-state').textContent=({'native-refused':'Contrat commun : NATIVE_ADAPTER_UNAVAILABLE. Aucun raccord App Engine.','fixture-discovered':'Contrat commun : double découvert ; autorité fixture-only.','contract-invalid':'Contrat non vérifié : sélection refusée.'}[common.discovery]??'Contrat non vérifié.');
 $('select').textContent=native?'Sélection native indisponible':'Sélectionner le double';
 bind('select','select',{deviceRef:item.deviceRef},!common.canSelect);bind('deselect','deselect',{},!state.selected);bind('refresh','refresh-local');
 $('selected').textContent=common.observed?'Double sélectionné : identité et état fictifs validés.':'Aucun périphérique sélectionné.';
 $('contract-details').hidden=!common.observed;
 $('host-lifecycle').textContent=`Module unifié de test : ${view.lifecycle} · purge du moteur éphémère : ${view.purge} · dépôt fictif temporaire conservé par le banc${view.fault?' · arrêt prudent ('+view.fault+')':''}.`;
 bind('bridge-prepare','bridge.prepare',{},!view.canPrepare);bind('bridge-confirm','bridge.confirm',{},!view.canConfirm);
 bind('undo-owned','domain.undo',{},!view.canUndo);bind('reconcile-read','domain.reconcile',{},!view.canReconcile);
 $('reconciliation').textContent=view.readOnly?`Lecture seule — état ambigu (${view.reconciliationReason}). Aucune nouvelle édition, annulation ou reprise automatique.${view.reconciliationReport?' Réconciliation : '+view.reconciliationReport.comparison+' ; révision observée '+(view.reconciliationReport.observedRevision??'inconnue')+'. Le verrou demeure.':''}`:'Aucun blocage de réconciliation.';
 $('bridge-state').textContent=view.bridgeDraft?'Brouillon local préparé : base commune '+view.bridgeDraft.baseRevision+' / révision locale '+view.bridgeDraft.domainRevision+' ; aucune écriture. Confirmer séparément pour mémoriser une intention fictive.':'Pas de conversion préparée.';
 $('identity-state').textContent=common.observed?`Référence du contrat : ${common.observed.profileId} · révision ${common.observed.revision} · état natif non attesté.`:'';
 $('capabilities').replaceChildren();if(common.observed)for(const [op,status] of Object.entries(common.observed.capabilities)){const li=document.createElement('li');li.textContent=`${op} : ${status==='simulation-only'?'simulation seulement':'indisponible'}`;$('capabilities').append(li);}
 bind('proposal','proposal-demo',{},!common.canPropose);$('draft').textContent=common.draft?'Brouillon contractuel 4 → 22, révision 0, aucune écriture.':'Pas de brouillon contractuel.';
 $('workspace').hidden=!common.observed;$('editor').hidden=!local;$('initialize').hidden=!!local;
 bind('initialize','domain.initialize',{},!view.canInitialize);
 $('local-state').textContent=local?`Intention sauvegardée dans le dépôt fictif · révision ${local.document.revision} · ${local.authority}. Aucun effet natif ; rien d’appliqué.`:'Aucun document local initialisé.';
 const cells=canvasFor(state,geometry);$('canvas').replaceChildren();$('canvas-block').hidden=cells.length===0;
 if(cells.length){const svg=$('canvas'),ns='http://www.w3.org/2000/svg';const minX=Math.min(...cells.map(c=>c.bbox[0])),minY=Math.min(...cells.map(c=>c.bbox[1])),maxX=Math.max(...cells.map(c=>c.bbox[2])),maxY=Math.max(...cells.map(c=>c.bbox[3]));svg.setAttribute('viewBox',`${minX-4} ${minY-4} ${maxX-minX+8} ${maxY-minY+8}`);
  for(const c of cells){const [x,y,x2,y2]=c.bbox,k=refs.get(c.id);const group=document.createElementNS(ns,'g');group.setAttribute('data-position',c.id);const r=document.createElementNS(ns,'rect');r.setAttribute('x',x);r.setAttribute('y',y);r.setAttribute('width',x2-x);r.setAttribute('height',y2-y);r.setAttribute('rx','3');const selected=source?.id===c.id,assigned=profile?.assignments.some(a=>a.sourceUsage===k?.usage);r.setAttribute('class',`${k?'known':'unknown'}${selected?' active':''}${assigned?' assigned':''}`);if(k&&local){group.setAttribute('class','clickable');group.onclick=()=>dispatchAt('source.select',{id:k.id});}const label=document.createElementNS(ns,'text');label.setAttribute('x',(x+x2)/2);label.setAttribute('y',(y+y2)/2+2);label.setAttribute('text-anchor','middle');label.textContent=String(c.label);const title=document.createElementNS(ns,'title');title.textContent=k?`${c.label} — association arbitraire ${k.usage}, fixture uniquement`:`${c.label} — sans association dans cette fixture`;
    group.append(title,r,label);svg.append(group);}
 }
 for(const id of ['profile-list','source-list','destination-list','macro-list','text-list','assignment-list'])$(id).replaceChildren();
 $('active-profile').textContent=profile?`Profil sélectionné dans ChromaX : ${profile.profileId}`:'';
 $('source-label').textContent=source?`Position ${source.id} — alias ${source.sourceAlias}, usage arbitraire ${source.usage} (fixture uniquement).`:'Choisir une des sept associations arbitraires, ici ou sur le canvas.';
 $('current-assignment').textContent='Aucune surcharge locale pour la position.';
 bind('profile-create','profile.create',{},!local||local.document.profiles.length>=8);bind('profile-clone','profile.clone',{},!local||local.document.profiles.length>=8);
 bind('clear-overrides','profile.clear-overrides',{},!profile||profile.assignments.length===0);
 bind('macro-create-one','macro.define',{template:'one'},!profile||profile.macros.length>=8);bind('macro-create-two','macro.define',{template:'two'},!profile||profile.macros.length>=8);
 bind('text-create-symbols','text.define',{template:'symbols'},!profile||profile.texts.length>=8);bind('text-create-sample','text.define',{template:'sample'},!profile||profile.texts.length>=8);
 const describe=a=>a.kind==='key-to-key'?`Fonction clavier · usage ${a.destinationUsage}`:a.kind==='macro-binding'?`Macro · ${a.macroId}`:`Texte · ${a.textId}`;
 const current=profile?.assignments.find(a=>a.sourceUsage===source?.usage);
 if(current)$('current-assignment').textContent=describe(current.action)+' — intention seulement.';
 bind('inherit','assignment.inherit',{},!current);
 if(!profile)return;
 for(const p of local.document.profiles)line($('profile-list'),`${p.profileId}${p.profileId===profile.profileId?' · sélection locale':''} (${p.assignments.length} surcharge(s))`,[makeButton('Choisir','profile.select',{profileId:p.profileId},p.profileId===profile.profileId),makeButton('Supprimer','profile.delete',{profileId:p.profileId},p.profileId===profile.profileId)]);
 for(const k of view.known){const b=makeButton(refLabel(k),'source.select',{id:k.id});b.setAttribute('aria-pressed',String(k.id===source?.id));$('source-list').append(b);}
 for(const k of view.known)$('destination-list').append(makeButton(refLabel(k),'assignment.key',{destinationUsage:k.usage},!source||source.usage===k.usage));
 for(const m of profile.macros){const bound=profile.assignments.some(a=>a.action.kind==='macro-binding'&&a.action.macroId===m.macroId);line($('macro-list'),`${m.macroId} · ${m.steps.length} étapes inertes`,[makeButton('Lier à la position','assignment.macro',{macroId:m.macroId},!source),makeButton('Remplacer (ex. 1)','macro.define',{macroId:m.macroId,template:'one'}),makeButton('Remplacer (ex. 2)','macro.define',{macroId:m.macroId,template:'two'}),makeButton('Supprimer','macro.delete',{macroId:m.macroId},bound)]);}
 for(const t of profile.texts){const bound=profile.assignments.some(a=>a.action.kind==='text-binding'&&a.action.textId===t.textId);line($('text-list'),`${t.textId} · « ${t.value} »`,[makeButton('Lier à la position','assignment.text',{textId:t.textId},!source),makeButton('Remplacer (symboles)','text.define',{textId:t.textId,template:'symbols'}),makeButton('Remplacer (exemple)','text.define',{textId:t.textId,template:'sample'}),makeButton('Supprimer','text.delete',{textId:t.textId},bound)]);}
 for(const a of profile.assignments)line($('assignment-list'),`Usage source ${a.sourceUsage} → ${describe(a.action)} · normal · intention locale`);
}
function dispatch(action){const o=app.action(action);render();$('event').textContent=o.ok?({'LOCAL_INITIALIZED':'Runtime temporaire fictif démarré et relu.','LOCAL_UNDO_ONLY':'Dernière opération locale possédée annulée ; nouvelle révision, aucun effet natif.','RECONCILIATION_READ_ONLY':'Réconciliation en lecture seule ; le verrou demeure.','BRIDGE_PREPARED_NO_WRITE':'Conversion locale préparée, aucune écriture.','LOCAL_SOURCE_SELECTED':'Position fictive sélectionnée, aucune frappe observée.','LOCAL_INTENT_SAVED':'Intention locale mémorisée dans ce double, aucun effet natif.','route-changed-selection-cleared':'Voie changée, ancienne sélection et intentions effacées.','selection-cleared':'Sélection et intentions effacées.','snapshot-changed-selection-cleared':'Vue relue via le contrat ; intentions effacées.','simulation-selected-contract-verified':'Sélection fictive validée.','draft-only-no-write':'Brouillon contractuel, aucune écriture.','unchanged':'Aucun changement.'}[o.reason]??'État actualisé.'):`Action refusée (${o.reason}).`;}
$('native').addEventListener('click',()=>dispatch({type:'route',route:ROUTES.NATIVE,expectedViewRevision:app.view().viewRevision}));$('community').addEventListener('click',()=>dispatch({type:'route',route:ROUTES.COMMUNITY,expectedViewRevision:app.view().viewRevision}));render();

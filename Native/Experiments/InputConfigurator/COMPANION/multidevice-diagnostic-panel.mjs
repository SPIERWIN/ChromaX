// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only presentation of the declarative compatibility_report.py result.
// No Razer API, I/O, download, native admission, event capture or write authority.
export const VERSION = 'chromax.compatibility-report.v1';
const CAPABILITIES = Object.freeze({
 usb_identity:'Identité USB',
 lighting_reference:'Référence éclairage',
 lighting_adapter:'Adaptateur éclairage',
 studio_rgb:'Chroma Studio — RGB',
 dashboard_games:'Synapse — Tableau de bord / Jeux',
 ui_reference:'Référence vitrine',
 layout_verified:'Disposition physique',
 host_contract:'Contrat de l’hôte',
 chromax_view:'Vitrine ChromaX',
 native_view:'Vitrine Synapse native',
 appengine_from_chromax:'App Engine depuis ChromaX',
 appengine_from_native:'App Engine depuis Synapse',
 input_observation:'Observation des touches',
 macro_selection:'Sélection Macro',
 chromax_assignment:'Affectation ChromaX',
 native_assignment:'Affectation Synapse',
 chromax_persistence:'Persistance ChromaX',
 native_persistence:'Persistance Synapse',
});
// Version-pinned display schema only; never a separate routing engine.
const DEPENDENCIES = Object.freeze({
 usb_identity:[],lighting_reference:['usb_identity'],lighting_adapter:['lighting_reference'],
 studio_rgb:['lighting_adapter'],dashboard_games:['usb_identity'],ui_reference:['usb_identity'],
 layout_verified:['usb_identity'],host_contract:['ui_reference'],chromax_view:['host_contract'],
 native_view:['host_contract','usb_identity'],appengine_from_chromax:['chromax_view'],
 appengine_from_native:['native_view'],input_observation:['usb_identity','layout_verified'],
 macro_selection:['native_view','appengine_from_native'],chromax_assignment:['chromax_view','input_observation'],
 native_assignment:['macro_selection','layout_verified'],chromax_persistence:['chromax_assignment'],
 native_persistence:['native_assignment'],
});
const ROUTES = Object.freeze({
 'identity-conflict':'Identité incohérente — diagnostic arrêté.',
 'registry-candidate-required':'Fiche de registre à préparer — aucun adaptateur.',
 'catalogue-review-needed':'Catalogue à vérifier — aucun choix automatique.',
 'mac-access-refused':'Accès Mac refusé — aucun contournement.',
 'native-reference-only':'Référence Mac déclarée compatible — privilégier Synapse, sans duplication.',
 'windows-reference-refused':'Référence Windows refusée — aucun téléchargement.',
 'candidate-windows-reference-review':'Candidat : examiner la référence Windows publique déclarée, avant toute adaptation.',
 'candidate-reference-missing':'Candidat : référence publique manquante.',
});
const STATES = Object.freeze({
 'not-attested':'Non attesté',
 'receipt-current':'Reçu courant déclaré (non authentifié)',
 'receipt-incomplete':'Reçu courant déclaré, prérequis incomplets',
 historical:'Reçu historique déclaré (pas un état actuel)',
 refused:'Refus déclaré',
 'reference-only':'Témoin seulement (pas la cible)',
 synthetic:'Fixture synthétique seulement (pas du matériel)',
});
const ROLES = Object.freeze({target:'Cible',witness:'Témoin',fixture:'Fixture'});
const RECEIPTS = Object.freeze({current:'courant déclaré',historical:'historique déclaré',refused:'refus déclaré',synthetic:'synthétique'});
const MAC = Object.freeze({listed:'listé selon le catalogue déclaré',unlisted:'non listé selon le catalogue déclaré',unknown:'inconnu',refused:'accès refusé'});
const WINDOWS = Object.freeze({'public-reference':'référence publique déclarée',unknown:'inconnue',unavailable:'indisponible',refused:'accès refusé'});
const ROOT_FIELDS=['version','identity','registry_status','route','catalogue','capabilities','missing_capability_receipts','evidence_authenticated','authority'];
const CAP_IDS=Object.keys(CAPABILITIES);
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const exact=(o,ks)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>own(o,k));
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const ids=o=>exact(o,['product_id','usb_vid','usb_pid'])&&Number.isSafeInteger(o.product_id)&&o.product_id>0&&o.product_id<=2147483647&&['usb_vid','usb_pid'].every(k=>typeof o[k]==='string'&&/^[0-9A-F]{4}$/.test(o[k]));
const idKey=o=>o.product_id+':'+o.usb_vid+':'+o.usb_pid;
const capList=a=>Array.isArray(a)&&a.length<=CAP_IDS.length&&a.every(k=>own(CAPABILITIES,k))&&new Set(a).size===a.length;
const sameSet=(a,b)=>a.length===b.length&&a.every(k=>b.includes(k));
function validCatalogue(x){
 if(x===null)return true;
 return exact(x,['mac','mac_ref','windows','windows_ref'])&&own(MAC,x.mac)&&own(WINDOWS,x.windows)
  &&(['listed','unlisted'].includes(x.mac)?digest(x.mac_ref):x.mac_ref===null)
  &&(x.windows==='public-reference'?digest(x.windows_ref):x.windows_ref===null);
}
function rolesConsistent(row){
 const facts=row.reported_receipts;
 if(!Array.isArray(facts)||facts.length>3||new Set(facts.map(f=>f?.role)).size!==facts.length)return false;
 if(!facts.every(f=>exact(f,['role','state','receipt'])&&own(ROLES,f.role)&&digest(f.receipt)
  &&(f.role==='fixture'?f.state==='synthetic':['current','historical','refused'].includes(f.state))))return false;
 const target=facts.find(f=>f.role==='target');
 if(target)return row.state===(target.state==='current'?(row.missing_prerequisites.length?'receipt-incomplete':'receipt-current'):target.state);
 return row.state===(facts.some(f=>f.role==='witness')?'reference-only':facts.length?'synthetic':'not-attested');
}
function validReport(x){
 if(!exact(x,ROOT_FIELDS)||x.version!==VERSION||!ids(x.identity)||!own(ROUTES,x.route)
  ||![null,'candidate','local-verified'].includes(x.registry_status)||!validCatalogue(x.catalogue)
  ||x.evidence_authenticated!==false||!exact(x.authority,['download','install','hardware_access','native_admission','configuration_write'])
  ||Object.values(x.authority).some(v=>v!==false)||!exact(x.capabilities,CAP_IDS)||!capList(x.missing_capability_receipts))return false;
 for(const id of CAP_IDS){
  const r=x.capabilities[id];
  if(!exact(r,['state','requires','missing_prerequisites','reported_receipts'])||!own(STATES,r.state)||!capList(r.requires)||!capList(r.missing_prerequisites)
   ||!sameSet(r.requires,DEPENDENCIES[id])||r.missing_prerequisites.some(k=>!r.requires.includes(k))||!rolesConsistent(r))return false;
 }
 for(const id of CAP_IDS){
  const row=x.capabilities[id];
  if(!sameSet(row.missing_prerequisites,row.requires.filter(k=>x.capabilities[k].state!=='receipt-current')))return false;
 }
 if(!sameSet(x.missing_capability_receipts,CAP_IDS.filter(k=>x.capabilities[k].state!=='receipt-current')))return false;
 // Contradictory route labels must never be rendered as a positive catalogue claim.
 // These are validation guards, not instructions to select or execute a route.
 if(['identity-conflict','registry-candidate-required'].includes(x.route))
  return x.registry_status===null&&x.catalogue===null&&CAP_IDS.every(k=>!x.capabilities[k].reported_receipts.length);
 if(x.registry_status===null)return false;
 const c=x.catalogue;
 switch(x.route){
  case 'catalogue-review-needed':return c===null||c.mac==='unknown';
  case 'mac-access-refused':return c!==null&&c.mac==='refused';
  case 'native-reference-only':return c!==null&&c.mac==='listed';
  case 'windows-reference-refused':return c!==null&&c.mac==='unlisted'&&c.windows==='refused';
  case 'candidate-windows-reference-review':return c!==null&&c.mac==='unlisted'&&c.windows==='public-reference';
  case 'candidate-reference-missing':return c!==null&&c.mac==='unlisted'&&['unknown','unavailable'].includes(c.windows);
  default:return false;
 }
}
function parseReports(wire){
 // Canonical JSON.stringify wire from the local producer. Reject duplicate keys
 // or non-canonical strings rather than interpreting arbitrary JS objects.
 if(typeof wire!=='string'||wire.length>1048576)return null;
 let rows;try{rows=JSON.parse(wire);if(JSON.stringify(rows)!==wire)return null;}catch{return null;}
 if(!Array.isArray(rows)||rows.length>64||!rows.every(validReport))return null;
 const products=new Set(), usb=new Set(), keys=new Set();
 for(const r of rows){
  const id=r.identity, k=id.usb_vid+':'+id.usb_pid;
  if(products.has(id.product_id)||usb.has(k)||keys.has(idKey(id)))return null;
  products.add(id.product_id);usb.add(k);keys.add(idKey(id));
 }
 return rows;
}
const appendText=(doc,parent,tag,txt)=>{const e=doc.createElement(tag);e.textContent=txt;parent.append(e);return e;};
const addRow=(doc,dl,title,detail)=>{appendText(doc,dl,'dt',title);appendText(doc,dl,'dd',detail);};
const names=a=>a.map(id=>CAPABILITIES[id]).join(', ');
export function paintMultiDeviceDiagnostics(container, reportWire){
 if(!container||!container.ownerDocument||typeof container.ownerDocument.createElement!=='function'||typeof container.replaceChildren!=='function')return false;
 const doc=container.ownerDocument;
 const panel=doc.createElement('section');
 appendText(doc,panel,'h2','ChromaX — diagnostic par modèle');
 appendText(doc,panel,'p','Lecture seule : catalogue et reçus déclaratifs. Aucun périphérique branché ni accès matériel authentifié par ce panneau. Aucune action réelle autorisée.');
 const rows=parseReports(reportWire);
 if(rows===null){appendText(doc,panel,'p','Rapport invalide — aucune capacité interprétée.');container.replaceChildren(panel);return false;}
 if(!rows.length){appendText(doc,panel,'p','Aucun modèle déclaré.');container.replaceChildren(panel);return true;}
 for(const r of rows){
  const section=doc.createElement('section');
  appendText(doc,section,'h3','Produit '+r.identity.product_id+' — USB '+r.identity.usb_vid+':'+r.identity.usb_pid);
  const dl=doc.createElement('dl');section.append(dl);
  addRow(doc,dl,'Registre',r.registry_status===null?'Identité non qualifiée':r.registry_status==='candidate'?'Candidat déclaré':'Fiche local-verified historique ; aucune preuve spécifique héritée.');
  addRow(doc,dl,'Orientation (pas une action)',ROUTES[r.route]);
  addRow(doc,dl,'Catalogue Mac',r.catalogue===null?'Non renseigné':MAC[r.catalogue.mac]);
  addRow(doc,dl,'Catalogue Windows',r.catalogue===null?'Non renseigné':WINDOWS[r.catalogue.windows]);
  for(const id of CAP_IDS){
   const c=r.capabilities[id];
   const evidence=c.reported_receipts.map(e=>ROLES[e.role]+' : '+RECEIPTS[e.state]).join(' ; ');
   const detail=[STATES[c.state],evidence?'Rôles : '+evidence:'Aucun reçu déclaré',c.missing_prerequisites.length?'Prérequis manquants : '+names(c.missing_prerequisites):''].filter(Boolean).join(' — ');
   addRow(doc,dl,CAPABILITIES[id],detail);
  }
  addRow(doc,dl,'Reçus de capacité manquants ou insuffisants',r.missing_capability_receipts.length?names(r.missing_capability_receipts):'Aucun manquant selon ce rapport ; authenticité et autorité toujours non établies.');
  panel.append(section);
 }
 container.replaceChildren(panel);
 return true;
}

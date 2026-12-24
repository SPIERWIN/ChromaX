// SPDX-License-Identifier: GPL-2.0-or-later
// Original generic ISO 105-key witness. This geometry is invented for illustration;
// it is NOT measured from an Ornata, and contains no HID/LED mappings.
function makeFixture(){
 const keys=[];const add=(id,label,x,y,w=1,h=1,category='ordinary',shape='rect')=>keys.push({id,label,x,y,w,h,category,shape});
 const row=(prefix,labels,y,widths=null,start=0,category='ordinary')=>{let x=start;labels.forEach((label,i)=>{const w=widths?.[i]??1;add(`${prefix}-${i+1}`,label,x,y,w,1,category);x+=w;});};
 add('escape','Échap',0,0,1,1,'control');
 for(let i=1;i<=12;i++)add(`f-${i}`,`F${i}`,2+(i-1)+Math.floor((i-1)/4)*.5,0,1,1,'function');
 row('system',['Impr.','Arrêt','Pause'],0,[1,1,1],15.5,'control');
 row('numrow',['²','1','2','3','4','5','6','7','8','9','0',')','=','Retour'],1.5,[1,1,1,1,1,1,1,1,1,1,1,1,1,2]);
 row('upper',['Tab','A','Z','E','R','T','Y','U','I','O','P','^','$'],2.5,[1.5,1,1,1,1,1,1,1,1,1,1,1,1]);
 row('home',['Verr.','Q','S','D','F','G','H','J','K','L','M','ù','*'],3.5,[1.75,1,1,1,1,1,1,1,1,1,1,1,1]);
 add('iso-enter','Entrée',13.5,2.5,1.5,2,'control','iso-enter');
 row('lower',['Maj','<','W','X','C','V','B','N',',',';',':','!','Maj'],4.5,[1.25,1,1,1,1,1,1,1,1,1,1,1,2.75]);
 row('bottom',['Ctrl','Win','Alt','Espace','Alt Gr','Fn','Menu','Ctrl'],5.5,[1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25],0,'control');
 row('nav-a',['Inser.','Début','Pg ↑'],1.5,null,15.5,'navigation');
 row('nav-b',['Suppr.','Fin','Pg ↓'],2.5,null,15.5,'navigation');
 add('arrow-up','↑',16.5,4.5,1,1,'navigation');row('arrow',['←','↓','→'],5.5,null,15.5,'navigation');
 row('pad-top',['Verr.','/','×','−'],1.5,null,19,'numpad');
 row('pad-seven',['7','8','9'],2.5,null,19,'numpad');add('pad-plus','+',22,2.5,1,2,'numpad');
 row('pad-four',['4','5','6'],3.5,null,19,'numpad');row('pad-one',['1','2','3'],4.5,null,19,'numpad');add('pad-enter','Entrée',22,4.5,1,2,'numpad');
 row('pad-bottom',['0',','],5.5,[2,1],19,'numpad');
 // Secondary French legends are illustrative. The primary label stays stable for selection.
 const secondary = {
  numrow: ['', '&', 'é', '"', "'", '(', '-', 'è', '_', 'ç', 'à', '°', '+'],
  upper:  {11:'¨', 12:'£'},
  home:   {11:'%', 12:'µ'},
  lower:  {1:'>', 8:'?', 9:'.', 10:'/', 11:'§'}
 };
 for(const key of keys){
  const [group,index]=key.id.split('-');
  const legend=secondary[group]?.[Number(index)-1];
  if(legend)key.secondary=legend;
 }
 // Deliberately eligible subset: letter/digit-looking ordinary fixture positions.
 const eligible=new Set(['A','Z','E','R','T','Y','U','I','O','P','Q','S','D','F','G','H','J','K','L','M','W','X','C','V','B','N','1','2','3','4','5','6','7','8','9','0']);
 for(const k of keys)k.eligible=k.category==='ordinary'&&eligible.has(k.label);
 if(keys.length!==105||new Set(keys.map(k=>k.id)).size!==105)throw Error('105 positions fictives uniques requises');
 return {schema:'host-fixture-iso105-v1',fixtureOnly:true,scope:'synthetic-host',canvas:{width:23,height:6.5},keys};
}
function sameData(value,expected){
 if(value===expected)return true;
 if(!value||!expected||typeof value!=='object'||typeof expected!=='object'||Array.isArray(value)!==Array.isArray(expected))return false;
 if(Object.getPrototypeOf(value)!==Object.getPrototypeOf(expected))return false;
 const keys=Reflect.ownKeys(expected);if(Reflect.ownKeys(value).length!==keys.length)return false;
 return keys.every(k=>{const a=Object.getOwnPropertyDescriptor(value,k),b=Object.getOwnPropertyDescriptor(expected,k);return !!a&&!!b&&Object.hasOwn(a,'value')&&Object.hasOwn(b,'value')&&sameData(a.value,b.value);});
}
function createHost(fixture){
 // The renderer context deliberately does not contain a profile or mapping capability.
 if(!sameData(fixture,makeFixture()))throw Error('Fixture originale exacte requise');
 const context=Object.freeze({fixtureOnly:true,scope:'synthetic-host',version:2,provenance:'original-synthetic',deviceRef:'fixture-iso105'});
 const configuration=Object.freeze({fixtureOnly:true,scope:'synthetic-host',profileRef:'fixture-profile-iso105',capability:'proposal-fixture'});
 const unavailable=Object.freeze({...configuration,capability:'unavailable-fixture'});
 const known=new Map(makeFixture().keys.map(k=>[k.id,k]));let proposals=[];let revision=0;let opened=false;let configurationState='not-open';
 const active=()=>{if(!opened)throw Error('Ouvrir la vitrine de test');};
 const configurable=()=>{active();if(configurationState!=='proposal-fixture')throw Error('Profil ou capacité fictive non disponible ; lecture seule.');};
 function closeVitrine(){opened=false;proposals=[];revision=0;configurationState='not-open';return {fixtureOnly:true,scope:'synthetic-host',state:'closed'};}
 function readView(){active();return {...context,keyCount:105,configurationState,profileRef:configurationState==='proposal-fixture'||configurationState==='unavailable-fixture'?configuration.profileRef:null,proposalEnabled:configurationState==='proposal-fixture',applyEnabled:false,actualNativeDisplay:false,actualMappingApplied:false};}
 function openVitrine(request, config=null){
  closeVitrine();
  if(!sameData(request,context))throw Error('Contexte fictif invalide ; vitrine fermée');
  configurationState=config===null?'missing-profile-fixture':sameData(config,configuration)?'proposal-fixture':sameData(config,unavailable)?'unavailable-fixture':'invalid-fixture';
  opened=true;return readView();
 }
 function fixtureContext(){return {...context};}
 function fixtureConfiguration(capability='proposal-fixture'){
  if(capability==='proposal-fixture')return {...configuration};
  if(capability==='unavailable-fixture')return {...unavailable};
  throw Error('Capacité synthétique inconnue');
 }
 function propose(from,to){configurable();const a=known.get(from),b=known.get(to);if(!a?.eligible||!b?.eligible||from===to||proposals.some(p=>p.from===from))throw Error('Choisir deux positions éligibles distinctes ; une seule proposition par source.');proposals.push({from,to});revision++;return readDraft();}
 function undo(){configurable();if(proposals.length){proposals.pop();revision++;}return readDraft();}
 function reset(){configurable();if(proposals.length){proposals=[];revision++;}return readDraft();}
 function readDraft(){configurable();return {schema:'host-proposal-v1',fixtureOnly:true,scope:'synthetic-host',deviceRef:context.deviceRef,profileRef:configuration.profileRef,revision,proposals:proposals.map(p=>({...p})),actualMappingApplied:false};}
 function apply(){throw Error('Application réelle inexistante dans cet hôte fictif');}
 return Object.freeze({fixtureContext,fixtureConfiguration,openVitrine,closeVitrine,readView,propose,undo,reset,readDraft,apply});
}
export {makeFixture,createHost};

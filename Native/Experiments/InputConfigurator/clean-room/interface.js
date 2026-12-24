// SPDX-License-Identifier: GPL-2.0-or-later
// Deliberate UI clicks only. No physical input capture, no peripheral or native API.
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const byId=id=>state.spec.geometry.keys.find(key=>key.id===id);
 const fmt=n=>'0x'+n.toString(16).padStart(2,'0').toUpperCase();
 const svgNS='http://www.w3.org/2000/svg';
 const svgNode=(tag,attrs,text)=>{const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
 let state=planner.createState(PLANNER_FIXTURE),selected=null;
 function message(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
 function select(id){
  if(!state.spec.bindings.some(b=>b.keyId===id)){message('Position sans usage candidat : non modifiable dans cette simulation.',true);return;}
  selected=id;render();message('Source fictive : '+byId(id).label);
 }
 function render(){
  const layout=$('layout'),list=$('key-list'),target=$('destination'),rows=$('proposals');
  layout.replaceChildren();list.replaceChildren();target.replaceChildren();rows.replaceChildren();
  const g=state.spec.geometry;
  layout.setAttribute('viewBox',`0 0 ${g.canvas.width*100} ${g.canvas.height*100}`);
  for(const key of g.keys){
   const bound=state.spec.bindings.find(b=>b.keyId===key.id),chosen=selected===key.id;
   const {x,y,width,height}=key.rect;
   const group=svgNode('g',{class:chosen?'key selected':bound?'key eligible':'key unavailable'});
   group.append(svgNode('rect',{x:x*100,y:y*100,width:width*100,height:height*100,rx:9}));
   group.append(svgNode('text',{x:(x+width/2)*100,y:(y+height/2)*100,'text-anchor':'middle','dominant-baseline':'central','font-size':Math.min(14,width*100/Math.max(4,key.label.length))},key.label));
   if(bound)group.addEventListener('click',()=>select(key.id));
   layout.append(group);
   const button=document.createElement('button');button.type='button';button.textContent=key.label+(bound?' · '+fmt(bound.usage):' · non affectable');button.disabled=!bound;button.setAttribute('aria-pressed',String(chosen));
   button.addEventListener('click',()=>select(key.id));list.append(button);
  }
  $('selected').textContent=selected?byId(selected).label:'Aucune source sélectionnée';
  const first=document.createElement('option');first.value='';first.textContent='Choisir une destination fictive';target.append(first);
  if(selected)for(const b of state.spec.bindings.filter(b=>b.keyId!==selected)){const option=document.createElement('option');option.value=String(b.usage);option.textContent=byId(b.keyId).label+' · '+fmt(b.usage);target.append(option);}
  target.disabled=!selected;
  $('propose').disabled=true;
  for(const p of state.proposals){const line=document.createElement('li');const dest=state.spec.bindings.find(b=>b.usage===p.destinationUsage);line.textContent=`${byId(p.sourceId).label} (${fmt(p.sourceUsage)}) → ${byId(dest.keyId).label} (${fmt(p.destinationUsage)})`;rows.append(line);}
  $('revision').textContent=`Révision ${state.revision} · ${state.proposals.length} proposition(s)`;
  $('validate').disabled=!state.proposals.length||state.checked;
  $('undo').disabled=!state.proposals.length;
  $('reset').disabled=!state.proposals.length;
  $('export').disabled=!state.checked;
  $('apply').disabled=true;
  $('export-text').textContent='';
 }
 function attempt(action,success){try{state=action();render();message(success);}catch(e){message(String(e.message),true);}}
 $('destination').addEventListener('change',()=>{$('propose').disabled=!selected||!$('destination').value;});
 $('propose').addEventListener('click',()=>attempt(()=>planner.propose(state,selected,Number($('destination').value)),'Proposition ajoutée au brouillon ; rien n’a été appliqué.'));
 $('validate').addEventListener('click',()=>attempt(()=>planner.validate(state),'Brouillon synthétique validé. Ce n’est pas une preuve matérielle.'));
 $('undo').addEventListener('click',()=>attempt(()=>planner.undo(state),'Dernière proposition annulée.'));
 $('reset').addEventListener('click',()=>attempt(()=>planner.reset(state),'Brouillon initial restauré. Aucune configuration réelle concernée.'));
 $('export').addEventListener('click',()=>{try{$('export-text').textContent=planner.exportDraft(state);message('JSON déclaratif de simulation affiché ; aucun fichier système écrit.');}catch(e){message(e.message,true);}});
 render();
})();

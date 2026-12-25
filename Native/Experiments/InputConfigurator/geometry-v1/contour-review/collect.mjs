// SPDX-License-Identifier: GPL-2.0-or-later
import {template,validateDraft,coverage} from './contours.mjs';
// JSON.parse alone silently overwrites duplicate fields; reject them first.
function strictJSON(source){
 let i=0;
 const ws=()=>{while(i<source.length&&' \t\n\r'.includes(source[i]))i++};
 const eat=c=>{ws();if(source[i]!==c)throw Error('syntax');i++};
 function string(){
  ws();const start=i;if(source[i++]!=='"')throw Error('string');
  while(i<source.length){const c=source[i++];if(c==='\\'){if(i===source.length)throw Error('escape');i++;}else if(c==='"')return JSON.parse(source.slice(start,i));}
  throw Error('unterminated string');
 }
 const primitive=/(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/y;
 function value(depth=0){
  if(depth>16)throw Error('depth');ws();
  if(source[i]==='{'){
   i++;ws();const seen=new Set();if(source[i]==='}'){i++;return}
   for(;;){const k=string();if(seen.has(k))throw Error('duplicate key');seen.add(k);eat(':');value(depth+1);ws();if(source[i]==='}'){i++;return}eat(',')}
  }
  if(source[i]==='['){
   i++;ws();if(source[i]===']'){i++;return}
   for(;;){value(depth+1);ws();if(source[i]===']'){i++;return}eat(',')}
  }
  if(source[i]==='"'){string();return}
  primitive.lastIndex=i;const match=primitive.exec(source);if(!match)throw Error('primitive');i=primitive.lastIndex;
 }
 value();ws();if(i!==source.length)throw Error('trailing data');
 return JSON.parse(source);
}
try{
 const [mode,...args]=process.argv.slice(2);
 if(args.length||!['template','validate','coverage'].includes(mode))throw Error('usage: node collect.mjs template|validate|coverage (validate/coverage read JSON stdin)');
 let result;if(mode==='template')result=template();
 else{
  // stdin only; cap size. No arbitrary path opening, no network/device writes.
  let size=0;const chunks=[];for await(const c of process.stdin){size+=c.length;if(size>1024*1024)throw Error('input too large');chunks.push(c)}
  const data=strictJSON(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
  result=mode==='validate'?validateDraft(data):coverage(data);
 }
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
}catch{process.stderr.write('Refused: invalid contour draft or invocation; no output admitted.\n');process.exitCode=1;}

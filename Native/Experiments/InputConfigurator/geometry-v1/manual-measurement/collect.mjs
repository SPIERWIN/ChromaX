// Explicit file input for validation or a blank template, JSON output to stdout only.
import {readFileSync} from 'node:fs';
import {measurementTemplate,exportMeasurementJSON} from './measurements.mjs';
const [command,argument,...extra]=process.argv.slice(2);
try{
 if(extra.length||!['template','validate','normalize'].includes(command)||command!=='template'&&!argument)throw new TypeError('usage');
 if(command==='template'){
  if(argument!==undefined&&!/^[1-9][0-9]{0,2}$/.test(argument))throw new TypeError('count');
  process.stdout.write(`${JSON.stringify(measurementTemplate(argument===undefined?1:Number(argument)),null,2)}\n`);
 }else{
  // The format accepts contributor-origin measurement declarations, not vendor resources.
  const doc=JSON.parse(readFileSync(argument,'utf8'));
  process.stdout.write(exportMeasurementJSON(doc,{normalize:command==='normalize'}));
 }
}catch(e){console.error(e instanceof TypeError&&e.message.startsWith('measurement draft:')?e.message:'Draft refused. Usage: node collect.mjs template [rows] | validate|normalize draft.json');process.exitCode=2;}

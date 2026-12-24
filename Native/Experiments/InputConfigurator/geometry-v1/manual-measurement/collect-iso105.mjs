// Template/coverage JSON on stdout only, no access to hardware or network.
import {readFileSync} from 'node:fs';
import {iso105Template,iso105Coverage} from './iso105.mjs';
const [command,input,...extra]=process.argv.slice(2);
try{
 if(extra.length||!['template','plan','coverage'].includes(command)||command==='coverage'&&!input||command!=='coverage'&&input!==undefined)throw new TypeError('usage');
 const doc=command==='template'?iso105Template():command==='plan'?iso105Coverage():iso105Coverage(JSON.parse(readFileSync(input,'utf8')));
 process.stdout.write(`${JSON.stringify(doc,null,2)}\n`);
}catch(e){console.error(e instanceof TypeError&&e.message.startsWith('measurement draft:')?e.message:'Draft refused. Usage: node collect-iso105.mjs template|plan|coverage draft.json');process.exitCode=2;}

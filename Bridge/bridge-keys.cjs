// Loopback-only Ornata Bridge. Independent compatibility layer, not a Razer SDK.
// No external network; forwards only validated RGB frames to exact Ornata hardware locally.
const http = require('node:http');
const {WebSocketServer} = require('./node_modules/ws');
const {spawn}=require('node:child_process');
const path=require('node:path');
const readline=require('node:readline');
let apiFrame=null,apiUntil=0,apiServer=null;
let helper=null, helperReady=false, helperBusy=false, latestFrame=null, appliedFrame=null, applyingFrame=null, appliedCount=0, forwardingFailed=false;
function startHelper(){
 if(helper||forwardingFailed)return; helper=spawn(path.join(__dirname,'ornata-grid'),['--stream'],{stdio:['pipe','pipe','pipe']});
 helper.stdin.on('error',()=>{}); helper.stderr.on('data',d=>console.log('Native relay:',d.toString().trim().slice(0,200)));
 readline.createInterface({input:helper.stdout}).on('line',line=>{if(line.startsWith('READY ')){helperReady=true;console.log('Hardware',line);}else if(line==='FRAME OK'){helperBusy=false;appliedFrame=applyingFrame;appliedCount++;if(appliedCount===1||appliedCount%50===0)console.log('Applied frames acknowledged by Ornata:',appliedCount,summarizeGrid(appliedFrame));}else console.log('Native relay:',line.slice(0,180));});
 helper.on('error',e=>{forwardingFailed=true;console.log('Hardware forwarding stopped:',e.code);});
 helper.on('exit',(code,signal)=>{console.log('Native relay ended',code,signal);helperReady=false;helperBusy=false;helper=null;if(code!==0)forwardingFailed=true;});
}
const pump=setInterval(()=>{flushGrid();const target=Date.now()<apiUntil?apiFrame:latestFrame;if(!target||forwardingFailed||!enabled||!providerEnabled)return;if(!helper)startHelper();if(helperReady&&!helperBusy&&target!==appliedFrame){helperBusy=true;applyingFrame=target;helper.stdin.write(target+'\n');}},200);

const origin = 'https://apps-mac.razer.com';
const routes = new Set(['/razer/rzchromabroadcastmanager','/razer/rzapichromasdk']);
const appIds = new Set(['{9BF2B22C-8F41-42C0-822D-3E811070315C}','{264A8E1E-AD80-4738-96F2-0AC714D30467}']);
const layout=require('./layout-azerty.json'), icons=require('./group-icons.json');
if(layout.productId!==542||layout.vendorId!==5426||layout.rows!==6||layout.cols!==22||layout.matrix.length!==132||layout.matrix.filter(x=>x!==null).length!==111)throw Error('Incorrect Ornata AZERTY layout');
const individual=process.argv.includes('--individual-zqsd');
const allKeys=process.argv.includes('--all-keys');
const staged=allKeys&&!process.argv.includes('--no-staging');
const batchSize=15;let announcedCount=staged?batchSize:Infinity;let stageTimer=null;
const deviceClients=new Set();
function scheduleStage(){if(!staged||stageTimer||announcedCount>=groups.length||!deviceClients.size)return;stageTimer=setTimeout(()=>{stageTimer=null;if(!deviceClients.size)return;announcedCount=Math.min(groups.length,announcedCount+batchSize);console.log('Chroma device-change announcement:',announcedCount,'of',groups.length);for(const ws of deviceClients)if(ws.readyState===1)ws.send(JSON.stringify({type:1}));scheduleStage();},9000);}

const keyLayout=require('./layout-per-key.json');Object.assign(icons,require('./key-icons.json')); 
const matrix=(allKeys?keyLayout.matrix:layout.matrix).slice();let groups=(allKeys?keyLayout.groups:layout.groups).slice();
if(individual&&!allKeys){groups=groups.filter(g=>g.index!==11);const ix={W:[21,'Z'],A:[22,'Q'],S:[23,'S'],D:[24,'D']};for(const key of layout.namedKeys.filter(k=>k.group===11)){const [index,letter]=ix[key.assumedKey], [r,c]=key.device;matrix[r*22+c]=index;groups.push({index,name:'OrnataKey.'+letter+'.local',title:'Ornata touche '+letter,mappedLeds:1});}}
const namesByIndex=new Map(groups.map(g=>[g.index,g.name]));
const activeByIndex=new Map(groups.map(g=>[g.index,true]));const colorsByIndex=new Map();
function rgb(x){return [x&255,(x>>>8)&255,(x>>>16)&255]}
let gridDirty=true;
function combine(){gridDirty=true;}
function flushGrid(){if(!gridDirty||colorsByIndex.size<groups.length)return;gridDirty=false;latestFrame=matrix.flatMap(i=>i===null?[0,0,0]:rgb(colorsByIndex.get(i)[0])).join(' ');}
function summarizeGrid(frame){const v=frame.split(' ').map(Number);return groups.map(g=>{const i=matrix.indexOf(g.index)*3;return g.title+'=#'+v.slice(i,i+3).map(n=>n.toString(16).padStart(2,'0')).join('')}).join(' | ');}
if(process.argv.includes('--self-test')){for(const g of groups)colorsByIndex.set(g.index,[g.index,g.index,g.index,g.index]);combine();flushGrid();if(latestFrame.split(' ').length!==396||groups.some(g=>matrix.filter(n=>n===g.index).length!==g.mappedLeds))throw Error('Invalid map');console.log('Layout verified:',groups.length,'logical devices',layout.visibleKeys,'visible keys',layout.mappedLeds,'mapped LEDs',summarizeGrid(latestFrame));process.exit(0);}
let enabled=true, providerEnabled=true, frameCount=0, lastFrameLog=0;
let lastStable=null, stableCandidate=null, stableSince=0;
const stableTimer=setInterval(()=>{if(!appliedFrame||forwardingFailed)return;const now=Date.now();if(stableCandidate!==appliedFrame){stableCandidate=appliedFrame;stableSince=now;}else if(now-stableSince>1200&&lastStable!==stableCandidate){lastStable=stableCandidate;console.log('STABLE RGB acknowledged:',summarizeGrid(lastStable));}},500);
const groupsByIndex=new Map(groups.map(g=>[g.index,g]));
const provider=index=>({index,name:namesByIndex.get(index),title:groupsByIndex.get(index).title,running:true,enable:activeByIndex.get(index),icon:icons[String(index)]});
function findProvider(name){for(const [index,n] of namesByIndex)if(n===name)return index;return null;}
const server=http.createServer((req,res)=>{res.statusCode=404;res.end();});
const wss=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false,clientTracking:true});
server.on('upgrade',(req,socket,head)=>{
 const pathname=req.url; if(req.headers.origin!==origin||req.headers.host!=='127.0.0.1:1337'||!routes.has(pathname)){console.log('Rejected unknown route or origin (not logged)');socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();return;}
 wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,pathname));
});
wss.on('connection',(ws,path)=>{
 const isDevice=path.endsWith('rzchromabroadcastmanager'); let ready=false;
 console.log('Official-origin client connected:',isDevice?'devices':'apps');
 ws.on('error',()=>{});
 ws.on('message',(buf,isBinary)=>{
  if(isBinary)return; let m;try{m=JSON.parse(buf.toString())}catch{return;}
  if(!m||typeof m.func!=='string'||!Number.isInteger(m.token?.id)||m.token.id<0||m.token.id>65535)return;
  const id=m.token.id, func=m.func, p=m.param||{};
  const reply=(value,result=0)=>{if(ws.readyState===1)ws.send(JSON.stringify({token:{id},result,return:value}));};
  if(func!=='SetBroadcastEffect'&&func!=='SetBroadcastEffectOnApp') console.log((isDevice?'devices':'apps')+' '+func.replace(/[^A-Za-z0-9_]/g,'').slice(0,40));
  if(func==='Init'){if(!appIds.has(p.appid))return reply(null,87);ready=true;return reply(0);}
  if(!ready)return reply(null,1247);
  switch(func){
   case 'UnInit': ready=false; return reply(0);
   case 'GetSDKVersion': return reply('0.1.0');
   case 'IsEnabled': return reply(isDevice?enabled:false);
   case 'GetAllAppsInfo': {if(isDevice&&enabled){deviceClients.add(ws);const list=groups.slice(0,announcedCount).map(g=>provider(g.index));console.log('Provider list returned:',list.length,'of',groups.length);reply(list);scheduleStage();return;}return reply([]);}
   case 'GetAppInfo': {const i=findProvider(p.name);return reply(isDevice&&i!==null?provider(i):null);}
   case 'GetDeviceSupported': return reply(isDevice&&findProvider(p.name)!==null);
   case 'Enable': if(!isDevice)return reply(0);if(findProvider(p.name)!==null){const i=findProvider(p.name);activeByIndex.set(i,Boolean(p.enable));if(!p.enable){colorsByIndex.set(i,[0,0,0,0]);combine();}}else if(p.name==='RzChromaBroadcastManager.dll')enabled=Boolean(p.enable);else return reply(null,87);return reply(0);
   case 'SetSynapseStatus': return reply(0);
   case 'SetBroadcastEffect': case 'SetBroadcastEffectOnApp': {
    if(!isDevice||!enabled||!providerEnabled)return reply(0);
    if(func==='SetBroadcastEffectOnApp'&&!namesByIndex.has(p.appIndex))return reply(null,87);
    const e=p.effect;if(!Array.isArray(e)||e.length!==6||!e.every(Number.isSafeInteger)||!e.slice(0,5).every(x=>x>=0&&x<=0xffffff))return reply(null,87);
    frameCount++;if(func==='SetBroadcastEffect'){for(const i of namesByIndex.keys())if(activeByIndex.get(i))colorsByIndex.set(i,e.slice(1,5));}else if(activeByIndex.get(p.appIndex)){colorsByIndex.set(p.appIndex,e.slice(1,5));}combine();const now=Date.now();if(now-lastFrameLog>30000){lastFrameLog=now;console.log('Received Studio RGB frame #'+frameCount,'index='+String(p.appIndex??'all'), e.slice(0,5).map(x=>'#'+[x&255,(x>>>8)&255,(x>>>16)&255].map(i=>i.toString(16).padStart(2,'0')).join('')).join(' '));}
    return reply(0);
   }
   default:return reply(null,50); // Unsupported; do not retain parameters.
  }
 });
 ws.on('close',()=>{console.log('Client disconnected:',isDevice?'devices':'apps');deviceClients.delete(ws);if(isDevice&&!deviceClients.size){latestFrame=null;appliedFrame=null;colorsByIndex.clear();gridDirty=true;if(helper)helper.stdin.end();}});
});
server.on('error',e=>{console.error('No listener created:',e.code);process.exit(1)});
server.listen(1337,'127.0.0.1',()=>{console.log('Ornata groupes AZERTY Bridge listening only on 127.0.0.1:1337, local RGB relay at max 5 fps');if(allKeys&&process.argv.includes('--local-api')){try{apiServer=require('./local-rgb-api.cjs').startLocalApi({setFrame:(f,ttl)=>{apiFrame=f;apiUntil=Date.now()+ttl;},release:()=>{apiUntil=0;apiFrame=null;},tokenFile:path.join(__dirname,'.local-api-token')});}catch(e){console.error('Optional local API disabled:',e.code||'initialization failure');}}});
let stopping=false; const stop=()=>{if(stopping)return;stopping=true;console.log('Stopped, received:',frameCount,'acknowledged:',appliedCount);clearInterval(pump);clearInterval(stableTimer);if(apiServer)apiServer.close();if(stageTimer)clearTimeout(stageTimer);latestFrame=null;for(const ws of wss.clients)ws.terminate();if(helper){helper.stdin.end();helper.once('exit',()=>server.close(()=>process.exit(0)));setTimeout(()=>{if(helper)helper.kill('SIGTERM');},1500);}else server.close(()=>process.exit(0));};
process.on('SIGINT',stop);process.on('SIGTERM',stop);// Manual run/stop only. No login-time persistence.

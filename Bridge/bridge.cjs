// Loopback-only Ornata Bridge. Independent compatibility layer, not a Razer SDK.
// No external network; forwards only validated RGB frames to exact Ornata hardware locally.
const http = require('node:http');
const {WebSocketServer} = require('./node_modules/ws');
const {spawn}=require('node:child_process');
const path=require('node:path');
const readline=require('node:readline');
let helper=null, helperReady=false, helperBusy=false, latestFrame=null, appliedFrame=null, applyingFrame=null, appliedCount=0, forwardingFailed=false;
function startHelper(){
 if(helper||forwardingFailed)return; helper=spawn(path.join(__dirname,'ornata-matrix'),['--stream'],{stdio:['pipe','pipe','pipe']});
 helper.stdin.on('error',()=>{}); helper.stderr.on('data',d=>console.log('Native relay:',d.toString().trim().slice(0,200)));
 readline.createInterface({input:helper.stdout}).on('line',line=>{if(line.startsWith('READY ')){helperReady=true;console.log('Hardware',line);}else if(line==='FRAME OK'){helperBusy=false;appliedFrame=applyingFrame;appliedCount++;if(appliedCount===1||appliedCount%50===0)console.log('Applied frames acknowledged by Ornata:',appliedCount,'RGB',appliedFrame);}else console.log('Native relay:',line.slice(0,180));});
 helper.on('error',e=>{forwardingFailed=true;console.log('Hardware forwarding stopped:',e.code);});
 helper.on('exit',(code,signal)=>{console.log('Native relay ended',code,signal);helperReady=false;helperBusy=false;helper=null;if(code!==0)forwardingFailed=true;});
}
const pump=setInterval(()=>{if(!latestFrame||forwardingFailed||!enabled||!providerEnabled)return;if(!helper)startHelper();if(helperReady&&!helperBusy&&latestFrame!==appliedFrame){helperBusy=true;applyingFrame=latestFrame;helper.stdin.write(latestFrame+'\n');}},200);

const origin = 'https://apps-mac.razer.com';
const routes = new Set(['/razer/rzchromabroadcastmanager','/razer/rzapichromasdk']);
const appIds = new Set(['{9BF2B22C-8F41-42C0-822D-3E811070315C}','{264A8E1E-AD80-4738-96F2-0AC714D30467}']);
const bridgeName='OrnataBridge.local';
const rightName='OrnataBridge.Right.local';
const namesByIndex=new Map([[1,bridgeName],[2,rightName]]);
const activeByIndex=new Map([[1,true],[2,true]]);
const colorsByIndex=new Map();
function rgb(x){return [x&255,(x>>>8)&255,(x>>>16)&255]}
function combine(){if(!colorsByIndex.has(1)||!colorsByIndex.has(2))return;const l=colorsByIndex.get(1),r=colorsByIndex.get(2);latestFrame=[l[0],l[2],r[0],r[2]].flatMap(rgb).join(' ');}
const icon='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=';
let enabled=true, providerEnabled=true, frameCount=0, lastFrameLog=0;
let lastStable=null, stableCandidate=null, stableSince=0;
const stableTimer=setInterval(()=>{if(!appliedFrame||forwardingFailed)return;const now=Date.now();if(stableCandidate!==appliedFrame){stableCandidate=appliedFrame;stableSince=now;}else if(now-stableSince>1200&&lastStable!==stableCandidate){lastStable=stableCandidate;console.log('STABLE RGB acknowledged:',lastStable);}},500);
const provider=index=>({index,name:namesByIndex.get(index),title:index===1?'Ornata gauche (local)':'Ornata droite (local)',running:true,enable:activeByIndex.get(index),icon});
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
   case 'GetAllAppsInfo': return reply(isDevice&&enabled?[provider(1),provider(2)]:[]);
   case 'GetAppInfo': {const i=findProvider(p.name);return reply(isDevice&&i!==null?provider(i):null);}
   case 'GetDeviceSupported': return reply(isDevice&&findProvider(p.name)!==null);
   case 'Enable': if(!isDevice)return reply(0);if(findProvider(p.name)!==null){const i=findProvider(p.name);activeByIndex.set(i,Boolean(p.enable));if(!p.enable){colorsByIndex.set(i,[0,0,0,0]);combine();}}else if(p.name==='RzChromaBroadcastManager.dll')enabled=Boolean(p.enable);else return reply(null,87);return reply(0);
   case 'SetSynapseStatus': return reply(0);
   case 'SetBroadcastEffect': case 'SetBroadcastEffectOnApp': {
    if(!isDevice||!enabled||!providerEnabled)return reply(0);
    if(func==='SetBroadcastEffectOnApp'&&!namesByIndex.has(p.appIndex))return reply(null,87);
    const e=p.effect;if(!Array.isArray(e)||e.length!==6||!e.every(Number.isSafeInteger)||!e.slice(0,5).every(x=>x>=0&&x<=0xffffff))return reply(null,87);
    frameCount++;if(func==='SetBroadcastEffect'){for(const i of [1,2])if(activeByIndex.get(i))colorsByIndex.set(i,e.slice(1,5));}else if(activeByIndex.get(p.appIndex)){colorsByIndex.set(p.appIndex,e.slice(1,5));}combine();const now=Date.now();if(now-lastFrameLog>30000){lastFrameLog=now;console.log('Received Studio RGB frame #'+frameCount,'index='+String(p.appIndex??'all'), e.slice(0,5).map(x=>'#'+[x&255,(x>>>8)&255,(x>>>16)&255].map(i=>i.toString(16).padStart(2,'0')).join('')).join(' '));}
    return reply(0);
   }
   default:return reply(null,50); // Unsupported; do not retain parameters.
  }
 });
 ws.on('close',()=>{console.log('Client disconnected:',isDevice?'devices':'apps');if(isDevice){latestFrame=null;appliedFrame=null;colorsByIndex.clear();if(helper)helper.stdin.end();}});
});
server.on('error',e=>{console.error('No listener created:',e.code);process.exit(1)});
server.listen(1337,'127.0.0.1',()=>console.log('Ornata left/right Bridge listening only on 127.0.0.1:1337, local RGB relay at max 5 fps'));
let stopping=false; const stop=()=>{if(stopping)return;stopping=true;console.log('Stopped, received:',frameCount,'acknowledged:',appliedCount);clearInterval(pump);clearInterval(stableTimer);latestFrame=null;for(const ws of wss.clients)ws.terminate();if(helper){helper.stdin.end();helper.once('exit',()=>server.close(()=>process.exit(0)));setTimeout(()=>{if(helper)helper.kill('SIGTERM');},1500);}else server.close(()=>process.exit(0));};
process.on('SIGINT',stop);process.on('SIGTERM',stop);// Manual run/stop only. No login-time persistence.

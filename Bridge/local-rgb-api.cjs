// Independent optional local RGB API. Disabled unless explicitly started.
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
function startLocalApi({setFrame,release,tokenFile,port=54237}) {
 const token=crypto.randomBytes(32).toString('hex');
 // Atomically create/replace a private token in our own folder.
 const temp=tokenFile+'.'+crypto.randomBytes(8).toString('hex');
 fs.writeFileSync(temp,token+'\n',{mode:0o600,flag:'wx'});fs.renameSync(temp,tokenFile);
 let last=0;
 function respond(res,status,obj){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end(JSON.stringify(obj));}
 const server=http.createServer({requestTimeout:3000,headersTimeout:3000,maxHeaderSize:4096},(req,res)=>{
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==`127.0.0.1:${port}`||req.headers.origin!==undefined)return respond(res,403,{error:'loopback local non-browser clients only'});
  const auth=req.headers.authorization;const wanted='Bearer '+token; if(typeof auth!=='string'||Buffer.byteLength(auth)!==Buffer.byteLength(wanted)||!crypto.timingSafeEqual(Buffer.from(auth),Buffer.from(wanted)))return respond(res,401,{error:'unauthorized'});
  if(req.method!=='POST'||!['/api/v1/frame','/api/v1/release'].includes(req.url))return respond(res,404,{error:'unknown endpoint'});
  if(req.url.endsWith('/release')){req.resume();release();return respond(res,200,{ok:true,control:'Studio'});}
  if(req.headers['content-type']!=='application/json')return respond(res,415,{error:'JSON required'});
  if(Date.now()-last<200)return respond(res,429,{error:'max 5 fps'});
  let length=0, chunks=[], aborted=false;
  req.on('data',d=>{if(aborted)return;length+=d.length;if(length>8192){aborted=true;respond(res,413,{error:'body too large'});req.destroy();}else chunks.push(d);});
  req.on('error',()=>{});
  req.on('end',()=>{if(aborted)return;let v;try{v=JSON.parse(Buffer.concat(chunks).toString())}catch{return respond(res,400,{error:'invalid JSON'});}const f=v?.frame;
   if(!Array.isArray(f)||f.length!==6||!f.every(r=>Array.isArray(r)&&r.length===22&&r.every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=255))))return respond(res,400,{error:'frame must be a 6×22 array of [r,g,b] integers'});
   if(Date.now()-last<200)return respond(res,429,{error:'max 5 fps'});last=Date.now();setFrame(f.flat(2).join(' '),10000);return respond(res,200,{ok:true,control:'local API',leaseMs:10000});
  });
 });
 server.on('error',e=>{release();console.error('Optional local API could not listen:',e.code);});
 server.listen(port,'127.0.0.1',()=>console.log('Optional local RGB API enabled on loopback only, token file:',tokenFile));
 return server;
}
module.exports={startLocalApi};

"""Synthetic test of the AIO preinstallation hook using the local vendor archive only."""
from pathlib import Path
import struct,json,subprocess,hashlib
p=Path.home()/'Library/Razer/RazerAppEngine/Razer.app/Contents/Resources/app.asar'
with p.open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()=='9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751'
with p.open('rb') as f:
 a,b,c,n=struct.unpack('<4I',f.read(16));d=json.loads(f.read(n));base=8+b
 v=d['files']['electron']['files']['mainSubFunction.js'];f.seek(base+int(v['offset']));s=f.read(v['size']).decode()
 key='module.exports.checkPreinstalledAIO=';a=s.index(key);b=s.index(',module.exports.saveAppLaunchedListToFile',a);body=s[a:b]
node="\nconst assert=require('node:assert/strict'), vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');\nconst source=fs.readFileSync(0,'utf8');\nlet sourcePresent=true,appsPresent=false,copies=[];\nconst SRC='/fixture/program-files/Razer/RazerAppEngine/User Data',DST='/fixture/profile/User Data';\nconst ctx=vm.createContext({module:{exports:{}},r:path.posix,a:'/fixture/program-files',i:DST,v:{existsSync:p=>p===SRC?sourcePresent:p===DST+'/Apps'?appsPresent:false,copySync:(...args)=>copies.push(args)},console:{log(){},warn(){}}});\nvm.runInContext(source,ctx);\nconst run=()=>ctx.module.exports.checkPreinstalledAIO();\n(async()=>{\n await run();assert.equal(copies.length,1);assert.equal(copies[0][0],SRC);assert.equal(copies[0][1],DST);assert.equal(copies[0][2].recursive,true);\n console.log('PASS new profile without Apps: copies preinstalled profile recursively');\n copies=[];appsPresent=true;await run();assert.equal(copies.length,0);\n console.log('PASS existing profile with Apps: no import');\n copies=[];appsPresent=false;sourcePresent=false;await run();assert.equal(copies.length,0);\n console.log('PASS no preinstalled source: no import');\n})().catch(err=>{console.error(err);process.exitCode=1});\n"
subprocess.run(['node','-e',node],input=body,text=True,check=True)

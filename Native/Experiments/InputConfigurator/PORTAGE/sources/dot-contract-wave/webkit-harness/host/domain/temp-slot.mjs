// SPDX-License-Identifier: GPL-3.0-or-later
// Test-only temporary fixture slot, no home directory/user path, no installed storage.
// Scoped to one instance in one process. This is NOT a multiprocess lock implementation.
import {mkdtempSync,openSync,readFileSync,writeFileSync,fsyncSync,closeSync,renameSync,unlinkSync,rmSync,fstatSync,constants} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
const MAX=32768;
export function createTemporaryFixtureSlot(){
  const dir=mkdtempSync(join(tmpdir(),'chromax-domain-fixture-'));const path=join(dir,'domain.json');let closed=false;
  const guard=()=>{if(closed)throw Error('fixture slot closed');};
  const read=()=>{guard();let fd;try{fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);}catch(e){if(e.code==='ENOENT')return null;throw e;}
    try{const s=fstatSync(fd);if(!s.isFile()||s.nlink!==1||s.size>MAX*4||(s.mode&0o077)!==0)throw Error('invalid temporary fixture file');const bytes=readFileSync(fd);return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}finally{closeSync(fd);}
  };
  const replaceIfCurrent=(expected,next)=>{guard();if(typeof next!=='string'||next.length>MAX)throw Error('invalid temporary fixture contents');if(read()!==expected)return false;
    const pending=join(dir,`.pending-${randomUUID()}`);let fd,renamed=false;
    try{fd=openSync(pending,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);writeFileSync(fd,next,{encoding:'utf8'});fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(pending,path);renamed=true;return true;}
    finally{if(fd!==undefined)closeSync(fd);if(!renamed){try{unlinkSync(pending);}catch(e){if(e.code!=='ENOENT')throw e;}}}
  };
  return Object.freeze({read,replaceIfCurrent,close(){if(!closed){closed=true;rmSync(dir,{recursive:true,force:true});}}});
}

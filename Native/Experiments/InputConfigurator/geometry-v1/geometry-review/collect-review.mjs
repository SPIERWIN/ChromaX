#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-or-later
// CLI review from a local contributor document, stdout only. No installation.
import {constants,openSync,fstatSync,readSync,closeSync} from 'node:fs';
import {reviewJSON,assertInstallationUnavailable} from './review.mjs';
import {iso105Template,iso105Coverage} from '../manual-measurement/iso105.mjs';
const USAGE='usage: node collect-review.mjs template | plan | review <contributor-measurements.json>'; 
const MAX=256*1024;
function readLocalJSON(path){
 if(typeof path!=='string'||path.length===0||path==='-'||typeof constants.O_NOFOLLOW!=='number'||typeof constants.O_NONBLOCK!=='number')throw Error('regular local JSON file required');
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const before=fstatSync(fd,{bigint:true});if(!before.isFile()||before.size>BigInt(MAX))throw Error('regular JSON file up to 256 KiB required');
  const buf=Buffer.alloc(Number(before.size)+1);let n=0;
  while(n<buf.length){const got=readSync(fd,buf,n,buf.length-n,null);if(!got)break;n+=got;}
  const after=fstatSync(fd,{bigint:true});
  if(BigInt(n)!==before.size||after.size!==before.size||after.mtimeNs!==before.mtimeNs||after.ctimeNs!==before.ctimeNs)throw Error('input changed during read');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
 }finally{closeSync(fd);}
}
try{
 const args=process.argv.slice(2);
 if(args[0]==='install')assertInstallationUnavailable(); // before any filesystem read
 if(args.length===1&&args[0]==='template')process.stdout.write(JSON.stringify(iso105Template(),null,2)+'\n');
 else if(args.length===1&&args[0]==='plan')process.stdout.write(JSON.stringify(iso105Coverage(),null,2)+'\n');
 else if(args.length===2&&args[0]==='review')process.stdout.write(reviewJSON(readLocalJSON(args[1])));
 else throw Error(USAGE);
}catch(e){
 // Do not echo file paths, input fragments or user-provided labels on failure.
 const msg=typeof e?.message==='string'&&(e.message.startsWith('geometry review:')||e.message.startsWith('measurement draft:')||e.message===USAGE)?e.message:'review refused: invalid or unavailable local JSON input';
 process.stderr.write(msg+'\n');process.exitCode=2;
}

// SPDX-License-Identifier: GPL-3.0-or-later
// Record only an inert fixture session from the existing PR12 Node runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {session} from '../PORTAGE/harness.mjs';
test('capture exact synthetic replies and reap fixture',async t=>{
 const s=session(t), rows=[];
 let id=0,r;
 const send=async(operation,action)=>{
   const request={version:1,id:++id,operation,...(action?{action}:{})};
   r=await s.send(operation,action);
   assert.equal(r.id,id);
   rows.push({request,response:r});return r;
 };
 const action=(type,extra={})=>send('action',{type,expectedViewRevision:r.view.viewRevision,...extra});
 await send('view');
 await action('route',{route:'community-mock'});
 await action('select',{deviceRef:'fixture-ornata-542'});
 await action('domain.initialize');
 assert.equal(r.startup.reason,'LOCAL_FIXTURE_AVAILABLE');
 await action('source.select',{id:'synthetic-cell-1'});
 await action('deselect');
 await s.close();
 writeFileSync(process.env.CX_REPLIES_OUT,JSON.stringify(rows),{flag:'wx'});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { ScanCoordinator } from '../src/coordinator.ts';
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const scanResult=()=>({files:[{path:'a.py',text:'pass'}],index:new Map([['a.py','uri:a']]),stats:{filesRead:1,skippedFiles:0,totalBytes:4,readErrors:0,partial:false,deferredFiles:0,deferredPaths:[],truncatedEntries:false},notes:[]});
const project=name=>({meta:{name},nodes:[],edges:[],files:{}});
function setup(overrides={}) {
 const snapshots=[],statuses=[];
 const coordinator=new ScanCoordinator({scan:async()=>scanResult(),analyze:async()=>project('ok'),onSnapshot:(p,result,generation)=>snapshots.push({name:p.meta.name,result,generation}),onStatus:s=>statuses.push(s),timeoutMs:1000,...overrides});
 return {coordinator,snapshots,statuses};
}
test('superseded analysis cannot publish a stale snapshot or progress',async()=>{
 const tasks=[];const {coordinator,snapshots,statuses}=setup({analyze:async(files,signal,progress)=>{const d=deferred();tasks.push({signal,progress,...d});return d.promise}});
 const a=coordinator.refresh();await tick();const b=coordinator.refresh();await tick();
 assert.equal(tasks[0].signal.aborted,true);
 tasks[1].resolve(project('new'));await b;
 const count=statuses.length;tasks[0].progress({phase:'stale',done:1,total:1});tasks[0].resolve(project('old'));await a;
 assert.deepEqual(snapshots.map(x=>x.name),['new']);assert.equal(statuses.length,count);coordinator.dispose();
});
test('cancel aborts scanning and late errors cannot replace the last good map',async()=>{
 let pending;let signal;const {coordinator,snapshots,statuses}=setup({scan:async s=>{signal=s;pending=deferred();return pending.promise}});
 const run=coordinator.refresh();await tick();coordinator.cancel();assert.equal(signal.aborted,true);
 pending.reject(new Error('late failure'));await run;
 assert.equal(snapshots.length,0);assert.ok(!statuses.some(s=>s.message.includes('late failure')));assert.equal(statuses.at(-1).state,'idle');coordinator.dispose();
});
test('worker failure is recoverable on a later refresh',async()=>{
 let calls=0;const {coordinator,snapshots,statuses}=setup({analyze:async()=>{if(!calls++)throw new Error('worker crashed');return project('recovered')}});
 await coordinator.refresh();assert.equal(statuses.at(-1).state,'error');assert.equal(snapshots.length,0);
 await coordinator.refresh();assert.deepEqual(snapshots.map(x=>x.name),['recovered']);assert.equal(statuses.at(-1).state,'idle');coordinator.dispose();
});
test('analysis timeout aborts work and does not hang the refresh promise',async()=>{
 let signal;const {coordinator,statuses}=setup({timeoutMs:15,analyze:async(files,s)=>{signal=s;return new Promise(()=>{})}});
 await coordinator.refresh();assert.equal(signal.aborted,true);assert.equal(statuses.at(-1).state,'error');coordinator.dispose();
});
test('dispose aborts current work and prevents future scans or callbacks',async()=>{
 let scans=0;let pending;const {coordinator,snapshots,statuses}=setup({scan:async()=>{scans++;pending=deferred();return pending.promise}});
 const run=coordinator.refresh();await tick();coordinator.dispose();const count=statuses.length;pending.resolve(scanResult());await run;await coordinator.refresh();
 assert.equal(scans,1);assert.equal(snapshots.length,0);assert.equal(statuses.length,count);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerationJobs } from '../server/chatgpt/generationJobs.js';
import { ConnectionError } from '../server/chatgpt/protocol.js';
import { followGeneration, persistPendingGeneration, readPendingGeneration, clearPendingGeneration } from '../src/services/generationManager.js';
const id='generation-test-1234';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('a detached server job survives loss of its polling client; submitting the same ID does not regenerate', async()=>{
  let finish, calls=0;
  const jobs=createGenerationJobs(()=>{calls++;return new Promise(resolve=>{finish=resolve;});});
  assert.equal(jobs.start({id}).phase,'loading');
  assert.equal(jobs.start({id}).phase,'loading');
  await tick();assert.equal(calls,1);
  const controller=new AbortController();
  const polling=followGeneration(id,controller.signal,{status:async id=>jobs.status(id),wait:async()=>{controller.abort();controller.signal.throwIfAborted();}});
  await assert.rejects(polling,{name:'AbortError'});
  assert.equal(jobs.status(id).phase,'loading');
  finish('result');await tick();
  const resumed=await followGeneration(id,new AbortController().signal,{status:async id=>jobs.status(id)});
  assert.deepEqual(resumed,{phase:'ready',text:'result'});
  jobs.acknowledge(id);assert.equal(jobs.status(id).phase,'missing');
});

test('explicit cancellation aborts upstream and ignores stale success, including cancellation before submission',async()=>{
  let finish, signal, calls=0;
  const jobs=createGenerationJobs((p,m,a,s)=>{calls++;signal=s;return new Promise(resolve=>{finish=resolve;});});
  jobs.start({id});await tick();jobs.cancel(id);assert.equal(signal.aborted,true);
  finish('late');await tick();assert.equal(jobs.status(id).phase,'cancelled');
  const early=id+'-early';jobs.cancel(early);assert.equal(jobs.start({id:early}).phase,'cancelled');await tick();assert.equal(calls,1);
});

test('terminal errors and retention are explicit, not treated as a new generation',async()=>{
  let now=0;const jobs=createGenerationJobs(()=>{throw new ConnectionError('usage_limit');},{now:()=>now,retention:10});
  jobs.start({id});await tick();assert.deepEqual(jobs.status(id),{phase:'error',error:'usage_limit'});
  now=11;assert.equal(jobs.status(id).phase,'missing');
});

test('the pending request survives reload and is scoped to the study language',()=>{
  const values=new Map();const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const job={id,presetId:'new',request:{requestId:id,language:'en',words:[{term:'run',intendedMeaning:'manage'}]}};
  persistPendingGeneration(job,storage);
  assert.deepEqual(readPendingGeneration('en',storage),job);assert.equal(readPendingGeneration('de',storage),null);
  clearPendingGeneration({...job,id:'different'},storage);assert.deepEqual(readPendingGeneration('en',storage),job);
  clearPendingGeneration(job,storage);assert.equal(readPendingGeneration('en',storage),null);
});

test('polling retries connection loss without submitting another request',async()=>{
  let calls=0,reconnects=0;
  const result=await followGeneration(id,new AbortController().signal,{status:async()=>{calls++;if(calls===1)throw Error('offline');return calls===2?{phase:'loading'}:{phase:'ready',text:'ok'};},wait:async()=>{},onReconnect:()=>reconnects++});
  assert.equal(calls,3);assert.equal(reconnects,1);assert.equal(result.text,'ok');
});

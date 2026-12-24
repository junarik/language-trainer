import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { translate } from '../src/i18n/index.js';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const page=read('src/pages/AITraining.jsx');
const grid=read('src/components/training/TrainingPresetGrid.jsx');
const style=read('src/components/training/training-generation.css');
const art=read('src/components/training/TrainingArtwork.jsx');
test('automatic generation validates then launches and clears the pending request',()=>{
 assert.match(page,/parseAIExercises\(result.text,job.request\);[\s\S]*?saveGeneratedAI\(job.request,result.text\)[\s\S]*?clearRequest\(\);setGeneration\(null\)/);
 assert.match(page,/startGeneratedAI\(id\)/);
 assert.doesNotMatch(page,/event.detail !== 'aiTraining'.*cancelGeneration/);
 assert.doesNotMatch(page,/Your test is ready\./);
 assert.match(page,/request && !automatic/);
 assert.match(page,/phase:'error'/);
});
test('only the selected mode displays real loading state and per-mode animation',()=>{
 assert.match(grid,/generation\?\.id === p\.id/);
 assert.match(grid,/loading \? ' is-generating'/);
 assert.match(grid,/p\.id === 'new' && generation\?\.id === 'written'/);
 for(const name of ['book-top']){
  assert.ok(art.includes('art-'+name));assert.ok(style.includes('.is-generating .art-'+name));
 }
 assert.doesNotMatch(art, /art-written-letters|art-written-caret/);
 assert.doesNotMatch(style, /training-type|training-caret/);
 assert.match(style,/prefers-reduced-motion: reduce/);
});
test('generation cancellation guards stale responses and preserves localization',()=>{
 assert.match(page,/generationRef\.current === controller && !controller\.signal\.aborted/);
 assert.match(page,/generationRef\.current = null;controller\.abort\(\)/);
 assert.match(page,/startGenerationJob\(job.id,buildAIPrompt\(next\),state\.activeId,controller\.signal\)/);
 for(const locale of ['de','uk'])for(const key of ['Cancel','Try again','Generating your test with ChatGPT…','Use manual generation'])assert.notEqual(translate(locale,key),key);
});

test('client abort signal reaches the generation fetch',async()=>{
 const {generateWithChatGPT}=await import('../src/services/chatgptConnection.js');
 const controller=new AbortController();let requests=0;
 let entered;const started=new Promise(resolve=>{entered=resolve;});
 const oldFetch=globalThis.fetch,oldLocation=globalThis.location,oldStorage=globalThis.localStorage;
 globalThis.location={hostname:'localhost',port:'5173'};
 globalThis.localStorage={getItem:()=>null};
 globalThis.fetch=async(url,options)=>{
  requests++;assert.equal(options.signal,controller.signal);
  if(url.endsWith('/models'))return Response.json([{slug:'mock'}]);
  entered();return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
 };
 try {
  const pending=generateWithChatGPT('prompt','profile',controller.signal);
  const rejected=assert.rejects(pending,{name:'AbortError'});
  await started;controller.abort();await rejected;assert.equal(requests,2);
 } finally {
  globalThis.fetch=oldFetch;
  if(oldLocation===undefined)delete globalThis.location;else globalThis.location=oldLocation;
  if(oldStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=oldStorage;
 }
});

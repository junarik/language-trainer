import { sampleAnswerTiles } from './fixtures/answer-tiles.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY_KEY, validLibrary, newLibraryTest, migrateLibrary, summarizeTest, summarizeLibrary, updateLibrary, mutateLibrary, editQuestion, goldRequest, goldPrompt, goldQueue, goldSnapshot, latestReviewableAttempt, remainingAttemptMistakes } from '../src/services/aiTestLibrary.js';
import { planSavedAttempt } from '../src/services/savedAITests.js';
import { makeHistoryRecord, validCheckpoint } from '../src/services/aiSessionProgress.js';
import { validateBackup } from '../src/services/backup.js';
const time='2026-12-10T12:00:00.000Z';
const queue=[{id:'one',term:'flood',tags:[],partOfSpeech:'noun',q:{type:'definition',prompt:'An overflow of water.',answers:['flood'],distractors:[],note:'Usually caused by heavy rainfall.',autoMechanic:'typed',aiQuestion:true,answerFormPreset:'bare-noun'}},{id:'two',term:'rough',tags:[],partOfSpeech:'adjective',q:{type:'definition',prompt:'Not smooth.',answers:['rough'],distractors:[],note:'Used to describe uneven surfaces.',autoMechanic:'typed',aiQuestion:true}}];
const initial = newLibraryTest({version:1,id:'saved-1',language:'en',queue},time);
function attempt(id, test=initial, verdict='exact', props={}) {
  const finishedAt = `2026-12-10T12:00:${String(Number(id.replace(/\D/g,'')) || 0).padStart(2,'0')}.000Z`;
  return makeHistoryRecord({id,testId:test.id,testRevision:test.revision,language:test.language,startedAt:finishedAt,durationMs:1000,originalQueue:test.queue,queue:test.queue,fullAttempt:true,answers:test.queue.map(w=>({term:w.term,type:w.q.type,prompt:w.q.prompt,accepted:w.q.answers,answer:verdict==='exact'?w.q.answers[0]:'other',ok:verdict!=='wrong',verdict})),...props},finishedAt);
}
test('migrates only one independent test per historical ID; excludes review-only and old results',()=>{
  const first=attempt('1'),second=attempt('2');
  const history=[second,first,attempt('3',initial,'wrong',{fullAttempt:false}),{id:'legacy',mode:'ai-training'}];
  const migrated=migrateLibrary(undefined,history,'en');
  assert.equal(migrated.length,1);assert.equal(migrated[0].id,initial.id);assert.equal(migrated[0].createdAt,first.startedAt);
  assert.equal(migrateLibrary(migrated,[],'en').length,1);assert.deepEqual(migrateLibrary(migrated,history,'en'),migrated);
  assert.equal(migrateLibrary(undefined,history,'de').length,0);
  assert.equal(migrateLibrary(undefined,[attempt('3',initial,'wrong',{fullAttempt:false})],'en').length,0);
});
test('unfinished test migrates with complete queue and correct language',()=>{
  const paused={id:'attempt-1',testId:'saved-paused',testRevision:2,startedAt:time,originalQueue:queue};
  const list=migrateLibrary(undefined,[],'en',paused);
  assert.equal(list.length,1);assert.equal(list[0].revision,2);assert.equal(summarizeTest(list[0],[],paused).status,'In progress');
  assert.equal(summarizeTest(list[0],[],null).status,'New');
});
test('a test exists before any assessment; deleting attempts does not delete the saved test',()=>{
  assert.equal(summarizeTest(initial,[],null).status,'New');
  const first=attempt('1',initial,'wrong');
  assert.equal(summarizeTest(initial,[first],null).status,'Needs practice');
  assert.equal(summarizeTest(initial,[first],null).canReview,true);
  assert.equal(summarizeTest(initial,[],null).attempts.length,0);
  assert.equal(migrateLibrary([initial],[],'en').length,1);
});
test('review rounds are attached, not counted as assessment attempts or mastery',()=>{
  const first=attempt('1',initial,'wrong'),review=attempt('2',initial,'exact',{fullAttempt:false,reviewParentId:'1'});
  const item=summarizeTest(initial,[review,first],null);
  assert.equal(item.attempts.length,1);assert.equal(item.attempts[0].reviewRounds.length,1);assert.equal(item.best,0);
  assert.equal(latestReviewableAttempt(initial,[first,review]),null);
  assert.equal(item.canReview,false);
});
test('library summaries keep each test’s attempts, legacy reviews and paused state together', () => {
  const second = {...initial, id: 'saved-2'};
  const deleted = {...initial, id: 'deleted', deleted: true};
  const firstAttempt = attempt('1', initial, 'wrong');
  const secondAttempt = attempt('2', second, 'wrong');
  const legacyReview = attempt('3', initial, 'exact', {fullAttempt: false});
  const history = [secondAttempt, legacyReview, firstAttempt, attempt('4', deleted)];
  const paused = {testId: second.id};

  const items = summarizeLibrary([initial, deleted, second], history, paused);
  assert.deepEqual(items, [initial, second].map(item => summarizeTest(item, history, paused)));
  assert.deepEqual(items[0].attempts[0].reviewRounds.map(round => round.id), ['3']);
  assert.equal(items[0].canReview, false);
  assert.equal(items[1].canReview, true);
  assert.equal(items[1].pending, true);
});
test('rename, tags and archive are independent of content revisions',()=>{
  const [renamed]=updateLibrary([initial],initial.id,1,{kind:'metadata',title:' Travel ',tags:['B2','B2','Travel']},null,time);
  assert.equal(renamed.title,'Travel');assert.deepEqual(renamed.tags,['B2','Travel']);assert.equal(renamed.revision,1);assert.equal(renamed.change,2);
  const [archived]=updateLibrary([renamed],renamed.id,2,{kind:'archive',value:true},null,time);
  assert.equal(summarizeTest(archived,[],null).status,'Archived');assert.equal(archived.revision,1);
  assert.throws(()=>updateLibrary([archived],archived.id,1,{kind:'archive',value:false},null,time),/changed/);
});
test('content revisions reset Gold eligibility before award; retired tests cannot be edited',()=>{
  const first=attempt('1',initial,'wrong'),second=attempt('2');
  const [unlocked]=migrateLibrary([initial],[first,second],'en');
  assert.ok(unlocked.gold);
  const ready={...unlocked,gold:{...unlocked.gold,queue:queue.map(w=>({...w,q:{...w.q,type:'gap',prompt:'A fresh ___.'}}))}};
  const gold=attempt('3',goldSnapshot(ready),'exact',{testStage:'gold'});
  const earned=planSavedAttempt([first,second],[],gold,'en',[ready]);
  assert.equal(earned.mastered,true);
  const [awarded]=earned.libraryToWrite;
  assert.throws(()=>updateLibrary([awarded],awarded.id,awarded.change,{kind:'queue',queue:queue.slice(1)},null,time),/changed/);
  const [edited]=updateLibrary([ready],ready.id,ready.change,{kind:'queue',queue:queue.slice(1)},null,time);
  assert.equal(edited.revision,2);assert.equal(edited.gold,undefined);assert.equal(initial.queue.length,2);assert.equal(gold.savedTest.queue.length,2);
  assert.equal(summarizeTest(edited,[first,second,gold],null).status,'Needs practice');
  assert.equal(planSavedAttempt([],[],gold,'en',[edited]).mastered,false);
  assert.equal(earned.words.find(w=>w.term==='rough').medals[0].revision,1);
});
test('even reverting a question to its original wording cannot unlock Gold using old revision attempts',()=>{
  const [edited]=updateLibrary([initial],initial.id,1,{kind:'queue',queue:queue.slice(0,1)},null,time);
  const [reverted]=updateLibrary([edited],initial.id,2,{kind:'queue',queue},null,time);
  assert.equal(reverted.revision,3);assert.equal(migrateLibrary([reverted],[attempt('1')],'en')[0].gold,undefined);
});
test('Gold requests preserve all targets, use the other question type and validate saved new questions',()=>{
  const [unlocked]=migrateLibrary([initial],[attempt('1')],'en');
  const request=goldRequest(unlocked,'gold-1');
  assert.deepEqual(request.words.map(w=>w.id),queue.map(w=>w.id));
  assert.equal(request.answerMode,'typed');assert.ok(request.words.every(w=>!Object.hasOwn(w,'questionType')));
  assert.match(goldPrompt(unlocked,request),/GOLD CHALLENGE/);
  const response={format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language:request.language,type:request.type,answerMode:request.answerMode,questions:request.words.map((w, i)=>({wordId:w.id,mechanic:(request.allowedAnswers[i % request.allowedAnswers.length].mode),questionType:'gap',prompt:`A new ___ in context.`,expectedAnswer:w.term,...((request.allowedAnswers[i % request.allowedAnswers.length].mode)==='tiles'?{tiles:sampleAnswerTiles(w.term)}:{}),acceptedAlternatives:[],distractors:[],explanation:'New context.'}))};
  const repeated=structuredClone(response);repeated.questions[0].questionType='definition';repeated.questions[0].prompt='A new definition.';
  assert.throws(()=>goldQueue(unlocked,request,JSON.stringify(repeated)),/Gold questions/);
  const missing=structuredClone(response);delete missing.questions[0].questionType;
  assert.throws(()=>goldQueue(unlocked,request,JSON.stringify(missing)),/Invalid generation parameters/);
  const generated=goldQueue(unlocked,request,JSON.stringify(response));
  const [ready]=updateLibrary([unlocked],unlocked.id,unlocked.change,{kind:'gold-queue',queue:generated},null,time);
  assert.equal(ready.id,initial.id);assert.equal(ready.revision,initial.revision);assert.equal(goldSnapshot(ready).stage,'gold');
  assert.equal(validLibrary([ready],'en'),true);assert.throws(()=>goldRequest(ready,'again'));
  assert.throws(()=>updateLibrary([unlocked],unlocked.id,unlocked.change,{kind:'gold-queue',queue:unlocked.queue},null,time),/Gold questions/);
  const wrong=structuredClone(response);wrong.questions[0].wordId='unknown';assert.throws(()=>goldQueue(unlocked,request,JSON.stringify(wrong)));
});
test('Gold switches both text question types using previous references, not word assignments',()=>{
  const mixedQueue=queue.map((w,i)=>i===1?{...w,q:{...w.q,type:'gap',prompt:'The surface is ___.'}}:w);
  const test=newLibraryTest({version:1,id:'mixed-gold',language:'en',queue:mixedQueue},time);
  const [unlocked]=migrateLibrary([test],[attempt('1',test)],'en');
  const request=goldRequest(unlocked,'mixed-gold-request');
  const prompt=goldPrompt(unlocked,request);
  assert.ok(request.words.every(w=>!Object.hasOwn(w,'questionType')));
  assert.match(prompt,/use definition if the previous type is gap, and gap if the previous type is definition/);
  const response={format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language:request.language,type:request.type,answerMode:request.answerMode,questions:request.words.map((w,i)=>({wordId:w.id,mechanic:'typed',questionType:i===0?'gap':'definition',prompt:i===0?'The ___ damaged the village.':'Having an uneven texture.',expectedAnswer:w.term,acceptedAlternatives:[],distractors:[],explanation:''}))};
  assert.deepEqual(goldQueue(unlocked,request,JSON.stringify(response)).map(w=>w.q.type),['gap','definition']);
  response.questions[1].questionType='gap';response.questions[1].prompt='The wall felt ___.';
  assert.throws(()=>goldQueue(unlocked,request,JSON.stringify(response)),/Gold questions/);
});
test('paused attempts block deletion/content changes; final question cannot be removed',()=>{
  for(const action of [{kind:'queue',queue:queue.slice(0,1)},{kind:'delete'}]) assert.throws(()=>updateLibrary([initial],initial.id,1,action,{testId:initial.id},time),/unfinished/);
  assert.throws(()=>updateLibrary([initial],initial.id,1,{kind:'queue',queue:[]},null,time),/Invalid saved test/);
});
test('deleted test is not revived by migration; old history and dictionary links are retained',()=>{
  const [deleted]=updateLibrary([initial],initial.id,1,{kind:'delete'},null,time);
  assert.equal(deleted.deleted,true);
  const history=[attempt('1'),attempt('2')];
  assert.deepEqual(migrateLibrary([deleted],history,'en'),[deleted]);assert.equal(history.length,2);
  assert.throws(()=>updateLibrary([deleted],initial.id,2,{kind:'archive',value:false},null,time),/changed/);
});
test('manual editing uses strict exercise validation and retain target/mechanic',()=>{
  const fields={prompt:'Water covering land that is usually dry.',expectedAnswer:'flood',alternatives:['inundation'],distractors:[],note:'A natural hazard.'};
  const next=editQuestion(initial,0,fields);
  assert.equal(next[0].q.prompt,fields.prompt);assert.equal(next[0].term,'flood');assert.deepEqual(next[0].q.answers,['flood']);assert.equal(next[1],initial.queue[1]);
  assert.equal(editQuestion(initial,0,{...fields,expectedAnswer:'a flood'})[0].q.answers[0],'a flood');
  assert.throws(()=>editQuestion(initial,0,{...fields,prompt:''}));
  assert.equal(next[0].q.autoMechanic, initial.queue[0].q.autoMechanic);
  assert.equal(next[0].q.type, initial.queue[0].q.type);

});
test('library and test revision round-trip in backup; wrong-language or malformed library rejected',()=>{
  const backup={format:'language-trainer-data',version:1,exportedAt:time,languages:{en:{words:[],testHistory:[attempt('1')],testLibrary:[initial]},de:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup),backup);
  for(const change of [b=>b.languages.en.testLibrary.push(initial),b=>b.languages.en.testLibrary[0].language='de',b=>b.languages.en.testLibrary[0].revision=0]){
    const bad=structuredClone(backup);change(bad);assert.throws(()=>validateBackup(bad),/Invalid saved test library/);
  }
  assert.equal(validLibrary([initial],'en'),true);
});
test('library transaction preserves dictionary and history and aborts on write failure',async()=>{
  const state={library:undefined,history:[attempt('1')],dictionary:{words:[{id:'existing'}]}};
  let fail=false;
  const db={transaction(stores,mode){assert.deepEqual(stores,['dictionary','testHistory']);assert.equal(mode,'readwrite');let pending=state.library,aborted=false;
    const request=result=>{const r={result:structuredClone(result)};queueMicrotask(()=>r.onsuccess());return r;};
    const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort());},objectStore(name){return name==='dictionary'?{get(key){assert.equal(key,LIBRARY_KEY);return request(pending);},put(value,key){assert.equal(key,LIBRARY_KEY);if(fail)throw Error('quota');pending=structuredClone(value);}}:{getAll(){return request(state.history);}};}};
    setTimeout(()=>{if(!aborted){state.library=pending;tx.oncomplete();}},0);return tx;}};
  const loaded=await mutateLibrary(db,'en',null);assert.equal(loaded.library.length,1);assert.equal(state.history.length,1);assert.deepEqual(state.dictionary,{words:[{id:'existing'}]});
  fail=true;await assert.rejects(mutateLibrary(db,'en',null,list=>updateLibrary(list,initial.id,loaded.library[0].change,{kind:'metadata',title:'Changed',tags:[]},null,time)),/quota/);
  assert.equal(state.library[0].title,loaded.library[0].title);
});


test('per-test mistake review only replays remaining wrong answers, not exact corrections', () => {
  const first = attempt('1',initial,'wrong');
  const corrected = {...attempt('2',initial,'exact',{fullAttempt:false,reviewParentId:first.id}),answers:[attempt('2').answers[0]]};
  const alternative = {...attempt('3',initial,'alternative',{fullAttempt:false,reviewParentId:first.id}),answers:[attempt('3',initial,'alternative').answers[1]]};
  const history=[first,corrected,alternative];
  assert.deepEqual(remainingAttemptMistakes(first,history,'en').map(w=>w.term),['rough']);
  assert.equal(summarizeTest(initial,history,null).attempts.length,1);
  assert.equal(first.correct,0);
  const final={...attempt('4',initial,'exact',{fullAttempt:false,reviewParentId:first.id}),answers:[attempt('4').answers[1]]};
  assert.equal(latestReviewableAttempt(initial,[...history,final]),null);
});
test('missing library entries recover newest saved revision without resurrecting deleted tests', () => {
  const edited={...initial,revision:2,queue:[{...queue[0],q:{...queue[0].q,prompt:'Water on normally dry land.'}},queue[1]]};
  const first=attempt('1'),second=attempt('2',edited);
  const [recovered]=migrateLibrary(undefined,[second,first],'en');
  assert.equal(recovered.revision,2);
  assert.deepEqual(recovered.queue,edited.queue);
  assert.equal(recovered.createdAt,first.startedAt);
  const deleted={...initial,deleted:true};
  assert.deepEqual(migrateLibrary([deleted],[first,second],'en'),[deleted]);
});

test('Standard Gold keeps all targets, uses four options and no written answers; historical unlock persists',()=>{
  const standardQueue=queue.map((w,i)=>({...w,q:{...w.q,autoMechanic:i===0?'standard':'tiles',distractors:i===0?['river','lake','rain']:[]}}));
  const test=newLibraryTest({version:1,id:'standard-gold',language:'en',queue:standardQueue},time);
  const [unlocked]=migrateLibrary([test],[attempt('1',test)],'en');
  const request=goldRequest(unlocked,'standard-gold-request');
  assert.equal(request.answerMode,'mixed');assert.deepEqual(request.words.map(w=>w.term),standardQueue.map(w=>w.term));
  assert.ok(request.words.every(w=>!Object.hasOwn(w,'mechanic') && !Object.hasOwn(w,'choiceCount')));
  assert.ok(request.words.every(w=>!Object.hasOwn(w,'questions')));
  assert.deepEqual(migrateLibrary([unlocked],[],'en'),[unlocked]);
  const response={format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language:request.language,type:request.type,answerMode:request.answerMode,questions:request.words.map((w, i)=>({wordId:w.id,mechanic:(request.allowedAnswers[i % request.allowedAnswers.length].mode),questionType:'gap',prompt:`A new ___ in context.`,expectedAnswer:w.term,...((request.allowedAnswers[i % request.allowedAnswers.length].mode)==='tiles'?{tiles:sampleAnswerTiles(w.term)}:{}),acceptedAlternatives:[],distractors:(request.allowedAnswers[i % request.allowedAnswers.length].mode)==='standard'?['one','two','three']:[],explanation:'New context.'}))};
  const repeated=structuredClone(response);repeated.questions[0].questionType='definition';repeated.questions[0].prompt='A new definition.';
  assert.throws(()=>goldQueue(unlocked,request,JSON.stringify(repeated)),/Gold questions/);
  const missing=structuredClone(response);delete missing.questions[0].questionType;
  assert.throws(()=>goldQueue(unlocked,request,JSON.stringify(missing)),/Invalid generation parameters/);
  const generated=goldQueue(unlocked,request,JSON.stringify(response));
  const [ready]=updateLibrary([unlocked],unlocked.id,unlocked.change,{kind:'gold-queue',queue:generated},null,time);
  const record=attempt('2',goldSnapshot(ready),'exact',{testStage:'gold'});
  const earned=planSavedAttempt([],[],record,'en',[ready]);
  assert.equal(earned.mastered,true);assert.ok(earned.words.every(w=>w.medals[0].kind==='standard'));
  const [awarded]=earned.libraryToWrite;
  assert.equal(awarded.deleted,true);assert.equal(awarded.queue,undefined);assert.equal(awarded.gold.queue,undefined);assert.equal(validLibrary([awarded],'en'),true);assert.deepEqual(migrateLibrary([awarded],[record],'en'),[awarded]);
  const oldAward={...ready,gold:{...ready.gold,awardedAt:record.finishedAt}};
  const [retired]=migrateLibrary([oldAward],[record],'en');
  assert.equal(retired.deleted,true);assert.equal(retired.queue,undefined);assert.equal(retired.gold.queue,undefined);assert.equal(retired.gold.awardedAt,record.finishedAt);
  assert.deepEqual(migrateLibrary([retired],[record],'en'),[retired]);
});

test('AI tile pieces survive saved-test backups and edits without leaving a stale solution', () => {
  const pieces = {parts:['fl','ood'],extras:[],separator:''};
  const word = {...queue[0],q:{...queue[0].q,autoMechanic:'tiles',tiles:pieces}};
  const libraryTest = newLibraryTest({version:1,id:'tile-library',language:'en',queue:[word]},time);
  const backup={format:'language-trainer-data',version:1,exportedAt:time,languages:{en:{words:[],testHistory:[],testLibrary:[libraryTest]},de:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup).languages.en.testLibrary[0].queue[0].q.tiles,pieces);
  const bad=structuredClone(backup);bad.languages.en.testLibrary[0].queue[0].q.tiles.parts.reverse();
  assert.throws(()=>validateBackup(bad),/Invalid saved test library/);
  const fields={prompt:'Water covering land.',expectedAnswer:'flood',alternatives:[],distractors:[],note:'A natural hazard.'};
  assert.deepEqual(editQuestion(libraryTest,0,fields)[0].q.tiles,pieces);
  assert.equal(editQuestion(libraryTest,0,{...fields,expectedAnswer:'floods'})[0].q.tiles,undefined);
  const checkpoint={version:1,language:'en',id:'tile-attempt',startedAt:time,durationMs:0,originalQueue:[word],queue:[word],answers:[],delaySeconds:0};
  assert.equal(validCheckpoint(checkpoint,'en'),true);
  const invalid=structuredClone(checkpoint);invalid.queue[0].q.tiles.separator='-';
  assert.equal(validCheckpoint(invalid,'en'),false);
});

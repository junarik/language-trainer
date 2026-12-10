import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validSavedTest, replayable, masteredOnAttempt, mergeMasteredWords, commitSavedAttempt, historyHasRound, reviewRoundsFor } from '../src/services/savedAITests.js';
import { makeHistoryRecord } from '../src/services/aiSessionProgress.js';
import { validateBackup } from '../src/services/backup.js';
const date='2026-12-10T12:00:00.000Z';
const queue=[{id:'manual-1',term:'in Betracht ziehen',tags:[],partOfSpeech:'phrase',q:{type:'definition',prompt:'etwas erwägen',answers:['in Betracht ziehen'],distractors:[],note:'',autoMechanic:'typed'}}];
function record(id, verdict='exact', props={}) {
  return makeHistoryRecord({id,testId:'test-1',language:'de',startedAt:date,durationMs:1000,originalQueue:queue,queue,
    answers:[{term:queue[0].term,type:'definition',prompt:queue[0].q.prompt,accepted:queue[0].q.answers,answer:verdict==='exact'?queue[0].term:'other',ok:verdict!=='wrong',verdict}], ...props},date);
}
test('only the same fully completed test is eligible for mastery',()=>{
  const second=record('2');
  assert.equal(masteredOnAttempt(second,[],'de'),false);
  assert.equal(masteredOnAttempt(second,[record('1','wrong')],'de'),true);
  assert.equal(masteredOnAttempt(second,[record('1','wrong',{testId:'test-2'})],'de'),false);
  assert.equal(masteredOnAttempt(second,[record('1','wrong',{answers:[]})],'de'),false);
  assert.equal(masteredOnAttempt(second,[record('1','wrong',{fullAttempt:false})],'de'),false);
  assert.equal(masteredOnAttempt(second,[second],'de'),false);
  assert.equal(masteredOnAttempt(second,[record('1')],'en'),false);
  assert.equal(masteredOnAttempt(record('2','alternative'),[record('1')],'de'),false);
});
test('word merge keeps existing metadata and avoids duplicates on repeat and case differences',()=>{
  const old=[{id:'old',term:'In Betracht ziehen',tags:['existing'],partOfSpeech:'phrase',createdAt:date,questions:[{type:'definition',prompt:'old',answers:['old'],note:''}]}];
  const r=record('2'); const result=mergeMasteredWords(old,r);
  assert.equal(result.added,0); assert.equal(result.words.length,1);
  assert.equal(result.words[0].id,'old'); assert.deepEqual(result.words[0].tags,['existing']);
  assert.equal(result.words[0].questions.length,2); assert.equal(old[0].questions.length,1);
  assert.equal(result.words[0].questions[1].sourceTestId,'test-1');
  assert.equal(mergeMasteredWords(result.words,r).changed,false);
  const added=mergeMasteredWords([],r); assert.equal(added.added,1);
  assert.equal(added.words[0].partOfSpeech,'phrase');
});
test('learning backups retain the replay payload and reject malformed or cross-language test snapshots',()=>{
  const r=record('2'); const {words}=mergeMasteredWords([],r);
  const backup={format:'language-trainer-data',version:1,exportedAt:date,languages:{de:{words,testHistory:[record('1'),r]},en:{words:[],testHistory:[]}}};
  const restored=validateBackup(JSON.parse(JSON.stringify(backup)));
  assert.deepEqual(restored.languages.de,backup.languages.de);
  assert.equal(replayable(restored.languages.de.testHistory[1],'de'),true);
  for(const mutate of [b=>b.languages.de.testHistory[1].savedTest.language='en',b=>b.languages.de.testHistory[1].savedTest.queue=[],b=>b.languages.de.testHistory[1].fullAttempt='true']){
    const bad=structuredClone(backup); mutate(bad); assert.throws(()=>validateBackup(bad),/invalid saved AI test/);
  }
  assert.equal(validSavedTest(r.savedTest,'en'),false);
});
// Controlled asynchronous transaction fixture: pending writes are committed only
// after all requests succeed, as with a real IndexedDB transaction.
function database(history=[], words=[], fail=false){
  const state={history:structuredClone(history),dictionary:{words:structuredClone(words)}};
  return {state,transaction(stores,mode){
    assert.deepEqual(stores,['testHistory','dictionary']); assert.equal(mode,'readwrite');
    const pending=structuredClone(state); let aborted=false;
    const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort());},objectStore(name){
      if(name==='testHistory')return {getAll(){const req={result:pending.history.slice()};queueMicrotask(()=>req.onsuccess());return req;},put(r){const i=pending.history.findIndex(old=>old.id===r.id);if(i<0)pending.history.push(structuredClone(r));else pending.history[i]=structuredClone(r);}};
      return {get(key){assert.equal(key,'current');const req={result:pending.dictionary};queueMicrotask(()=>req.onsuccess());return req;},put(value,key){assert.equal(key,'current');if(fail)throw Error('quota');pending.dictionary=structuredClone(value);}};
    }};
    setTimeout(()=>{if(!aborted){Object.assign(state,pending);tx.oncomplete();}},0);
    return tx;
  }};
}
test('history and promoted dictionary words commit together and duplicate attempt IDs are idempotent',async()=>{
  const db=database([record('1','wrong')]); const r=record('2');
  const result=await commitSavedAttempt(db,r,'de');
  assert.equal(result.mastered,true); assert.equal(db.state.history.length,2); assert.equal(db.state.dictionary.words.length,1);
  const duplicate=await commitSavedAttempt(db,r,'de'); assert.equal(duplicate.changed,false); assert.equal(db.state.history.length,2);
});
test('dictionary write failure does not leave a committed attempt or partial vocabulary',async()=>{
  const db=database([record('1','wrong')],[],true);
  await assert.rejects(commitSavedAttempt(db,record('2'),'de'),/quota/);
  assert.equal(db.state.history.length,1); assert.equal(db.state.dictionary.words.length,0);
});

test('review commits to its exact parent, preserves score and is idempotent',async()=>{
  const first=record('1','wrong'); const second=record('2','wrong');
  const db=database([first,second]);
  const review=record('review','exact',{fullAttempt:false,reviewParentId:'1'});
  const result=await commitSavedAttempt(db,review,'de');
  assert.equal(result.reviewSaved,true); assert.equal(result.mastered,false);
  assert.equal(db.state.history.length,2); assert.equal(db.state.dictionary.words.length,0);
  const {reviewRounds,...original}=db.state.history[0];
  assert.deepEqual(original,first); assert.deepEqual(db.state.history[1],second);
  assert.equal(reviewRounds.length,1); assert.equal(reviewRounds[0].id,'review');
  assert.equal(reviewRounds[0].savedTest,undefined);
  assert.equal(historyHasRound(db.state.history,'review'),true);
  await commitSavedAttempt(db,review,'de');
  assert.equal(db.state.history[0].reviewRounds.length,1);
  assert.deepEqual(reviewRoundsFor(db.state.history[0],db.state.history,'de'),reviewRounds);
  const backup={format:'language-trainer-data',version:1,exportedAt:date,languages:{de:{words:[],testHistory:db.state.history},en:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup).languages.de.testHistory,db.state.history);
  const invalid=structuredClone(backup); invalid.languages.de.testHistory[0].reviewRounds[0].correct=2;
  assert.throws(()=>validateBackup(invalid));
});
test('orphaned review cannot create a test or promote vocabulary',async()=>{
  const db=database([record('1','wrong')]);
  const result=await commitSavedAttempt(db,record('review','exact',{fullAttempt:false,reviewParentId:'missing'}),'de');
  assert.equal(result.reviewSaved,false); assert.equal(result.mastered,false);
  assert.equal(db.state.history.length,1); assert.equal(db.state.dictionary.words.length,0);
});

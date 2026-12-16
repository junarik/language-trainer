import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validSavedTest, replayable, perfectFullAttempt, planSavedAttempt, commitSavedAttempt, historyHasRound, reviewRoundsFor } from '../src/services/savedAITests.js';
import { awardWordMedals, LIBRARY_KEY, MEDAL_TYPES } from '../src/services/goldMastery.js';
import { newLibraryTest, updateLibrary, goldSnapshot, migrateLibrary, validLibrary } from '../src/services/aiTestLibrary.js';
import { makeHistoryRecord } from '../src/services/aiSessionProgress.js';
import { validateBackup } from '../src/services/backup.js';
import { translate } from '../src/i18n/index.js';
const date='2026-12-10T12:00:00.000Z';
const queue=[{id:'manual-1',term:'in Betracht ziehen',tags:[],partOfSpeech:'phrase',q:{type:'definition',prompt:'etwas erwägen',answers:['in Betracht ziehen'],distractors:[],note:'',autoMechanic:'typed'}}];
function record(id, verdict='exact', props={}) {
  return makeHistoryRecord({id,testId:'test-1',language:'de',startedAt:date,durationMs:1000,originalQueue:queue,queue,
    answers:[{term:queue[0].term,type:'definition',prompt:queue[0].q.prompt,accepted:queue[0].q.answers,answer:verdict==='exact'?queue[0].term:'other',ok:verdict!=='wrong',verdict}], ...props},date);
}
const testBase=newLibraryTest(record('base').savedTest,date);
const challengeQueue=queue.map(w=>({...w,q:{...w.q,type:'gap',prompt:'Wir müssen diese Möglichkeit ___.',note:'Ein neuer Kontext.'}}));
function unlockedTest() { return {...testBase,gold:{unlockedAt:date}}; }
function preparedTest() {return updateLibrary([unlockedTest()],testBase.id,testBase.change,{kind:'gold-queue',queue:challengeQueue},null,date)[0];}
function goldRecord(id,verdict='exact',props={}) {
  return record(id,verdict,{testStage:'gold',testRevision:1,originalQueue:challengeQueue,queue:challengeQueue,
    answers:challengeQueue.map(w=>({term:w.term,type:'gap',prompt:w.q.prompt,accepted:w.q.answers,answer:verdict==='exact'?w.term:'other',ok:verdict!=='wrong',verdict})),...props});
}
test('only a perfect full original attempt unlocks Gold; ordinary retakes never promote words',()=>{
  const first=record('1');
  assert.equal(perfectFullAttempt(first),true);
  for(const candidate of [record('2','wrong'),record('2','alternative'),record('2','exact',{answers:[]}),record('2','exact',{fullAttempt:false})]) {
    assert.equal(perfectFullAttempt(candidate),false);
    assert.equal(planSavedAttempt([],[],candidate,'de',[testBase]).unlocked,false);
  }
  const unlocked=planSavedAttempt([],[],first,'de',[testBase]);
  assert.equal(unlocked.unlocked,true);assert.equal(unlocked.words.length,0);
  assert.equal(unlocked.libraryToWrite[0].gold.unlockedAt,date);
  const repeated=planSavedAttempt([first],[],record('2'),'de',unlocked.libraryToWrite);
  assert.equal(repeated.mastered,false);assert.equal(repeated.words.length,0);
  assert.equal(planSavedAttempt([],[],first,'en',[testBase]).unlocked,false);
});
test('Gold requires the saved new questions and perfect full result; wrong, yellow, review and wrong revision are ineligible',()=>{
  const ready=preparedTest();
  for (const candidate of [goldRecord('2','wrong'),goldRecord('2','alternative'),goldRecord('2','exact',{fullAttempt:false}),goldRecord('2','exact',{answers:[]}),goldRecord('2','exact',{testRevision:2}),record('2','exact',{testStage:'gold'})]) {
    assert.equal(planSavedAttempt([record('1')],[],candidate,'de',[ready]).mastered,false);
  }
  assert.equal(planSavedAttempt([record('1')],[],goldRecord('2'),'de',[unlockedTest()]).mastered,false);
  const earned=planSavedAttempt([record('1')],[],goldRecord('2'),'de',[ready]);
  assert.equal(earned.mastered,true);assert.equal(earned.words.length,1);assert.equal(earned.words[0].medals[0].kind,'written');
  assert.equal(earned.libraryToWrite[0].gold.awardedAt,date);
  assert.equal(earned.libraryToWrite[0].deleted,true);assert.equal(earned.libraryToWrite[0].queue,undefined);assert.equal(earned.libraryToWrite[0].gold.queue,undefined);
  assert.equal(planSavedAttempt(earned.history,earned.words,goldRecord('3'),'de',earned.libraryToWrite).mastered,false);
});
test('medals preserve existing metadata and context, with no duplicate words or award events',()=>{
  const old=[{id:'old',term:'In Betracht ziehen',tags:['existing'],partOfSpeech:'phrase',createdAt:date,questions:[{type:'definition',prompt:'old',answers:['old'],note:''}]}];
  const result=awardWordMedals(old,testBase,date);
  assert.equal(result.added,0); assert.equal(result.awarded,1); assert.equal(result.words.length,1);
  assert.equal(result.words[0].id,'old'); assert.deepEqual(result.words[0].tags,['existing']);
  assert.deepEqual(result.words[0].questions,old[0].questions);
  assert.equal(result.words[0].medals[0].testId,'test-1');
  assert.equal(awardWordMedals(result.words,testBase,date).changed,false);
  const repeat=awardWordMedals(result.words,{...testBase,id:'test-2'},date);
  assert.equal(repeat.awarded,1); assert.equal(repeat.words[0].medals.length,2);
  assert.equal(awardWordMedals(repeat.words,{...testBase,id:'test-2'},date).changed,false);
  const standard={...testBase,queue:queue.map(w=>({...w,q:{...w.q,autoMechanic:'tiles'}}))};
  const both=awardWordMedals(result.words,standard,date);
  assert.equal(both.words.length,1);assert.deepEqual(both.words[0].medals.map(m=>m.kind),['written','standard']);
  const added=awardWordMedals([],testBase,date); assert.equal(added.added,1);
  assert.equal(added.words[0].partOfSpeech,'phrase');assert.deepEqual(added.words[0].questions,[]);
});
test('learning backups retain the replay payload and reject malformed or cross-language test snapshots',()=>{
  const r=goldRecord('2'); const {words}=awardWordMedals([],testBase,date);
  const backup={format:'language-trainer-data',version:1,exportedAt:date,languages:{de:{words,testHistory:[record('1'),r],testLibrary:[{...preparedTest(),gold:{...preparedTest().gold,awardedAt:date}}]},en:{words:[],testHistory:[]}}};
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
function database(history=[], words=[], fail=false, library=[]){
  const state={history:structuredClone(history),dictionary:{words:structuredClone(words)},library:structuredClone(library)};
  return {state,transaction(stores,mode){
    assert.deepEqual(stores,['testHistory','dictionary']); assert.equal(mode,'readwrite');
    const pending=structuredClone(state); let aborted=false;
    const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort());},objectStore(name){
      if(name==='testHistory')return {getAll(){const req={result:pending.history.slice()};queueMicrotask(()=>req.onsuccess());return req;},put(r){const i=pending.history.findIndex(old=>old.id===r.id);if(i<0)pending.history.push(structuredClone(r));else pending.history[i]=structuredClone(r);}};
      return {get(key){assert.ok(['current',LIBRARY_KEY].includes(key));const req={result:key==='current'?pending.dictionary:pending.library};queueMicrotask(()=>req.onsuccess());return req;},put(value,key){assert.ok(['current',LIBRARY_KEY].includes(key));if(fail&&key==='current')throw Error('quota');pending[key==='current'?'dictionary':'library']=structuredClone(value);}};
    }};
    setTimeout(()=>{if(!aborted){Object.assign(state,pending);tx.oncomplete();}},0);
    return tx;
  }};
}
test('history and promoted dictionary words commit together and duplicate attempt IDs are idempotent',async()=>{
  const db=database([record('1')],[],false,[preparedTest()]); const r=goldRecord('2');
  const result=await commitSavedAttempt(db,r,'de');
  assert.equal(result.mastered,true); assert.equal(db.state.history.length,2); assert.equal(db.state.dictionary.words.length,1);assert.equal(db.state.library[0].gold.awardedAt,date);
  assert.equal(db.state.library[0].deleted,true);assert.equal(db.state.library[0].queue,undefined);
  const backup={format:'language-trainer-data',version:1,exportedAt:date,languages:{de:{words:db.state.dictionary.words,testHistory:db.state.history,testLibrary:db.state.library},en:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup).languages.de.testLibrary,db.state.library);
  const duplicate=await commitSavedAttempt(db,r,'de'); assert.equal(duplicate.changed,false); assert.equal(db.state.history.length,2);
});
test('dictionary write failure does not leave a committed attempt or partial vocabulary',async()=>{
  const db=database([record('1')],[],true,[preparedTest()]);
  await assert.rejects(commitSavedAttempt(db,goldRecord('2'),'de'),/quota/);
  assert.equal(db.state.library[0].gold.awardedAt,undefined);
  assert.equal(db.state.library[0].deleted,false);assert.ok(db.state.library[0].queue.length);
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

test('already-owned medals still retire a perfect Gold test; history and backup cannot revive it',()=>{
  const existing=awardWordMedals([],testBase,date).words;
  const ready=preparedTest(), result=planSavedAttempt([record('1')],existing,goldRecord('2'),'de',[ready]);
  assert.equal(result.mastered,true);
  assert.equal(result.changed,false);
  assert.equal(result.added,0);assert.equal(result.awarded,0);
  assert.deepEqual(result.words,existing);
  assert.equal(result.libraryToWrite[0].deleted,true);
  const backup={format:'language-trainer-data',version:1,exportedAt:date,languages:{de:{words:result.words,testHistory:result.history,testLibrary:result.libraryToWrite},en:{words:[],testHistory:[]}}};
  const restored=validateBackup(backup).languages.de;
  assert.deepEqual(migrateLibrary(restored.testLibrary,restored.testHistory,'de'),result.libraryToWrite);
  const malformed=structuredClone(result.libraryToWrite);delete malformed[0].gold.awardedAt;
  assert.equal(validLibrary(malformed,'de'),false);
  const playable=structuredClone(result.libraryToWrite);playable[0].deleted=false;
  assert.equal(validLibrary(playable,'de'),false);
});
test('the achievements catalog has English explanations and preserves existing Gold translations',()=>{
  assert.deepEqual(MEDAL_TYPES.map(m=>m.kind),['standard','written','visual','all-types','assessment','lesson','platinum','diamond']);
  for(const medal of MEDAL_TYPES)for(const locale of ['de','uk']) {
    if (medal.kind !== 'assessment') assert.notEqual(translate(locale,medal.label),medal.label);
    assert.ok(translate(locale,medal.description).trim());
    // New assessment descriptions intentionally use the English fallback until localized.
    if (['standard','written'].includes(medal.kind)) assert.notEqual(translate(locale,medal.description),medal.description);
  }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextMorning,cycleStage,recallQueue} from '../src/services/learningCycle.js';
import {upgradeLearningCycles,newLibraryTest,recallSnapshot,goldSnapshot,updateLibrary,validLibrary} from '../src/services/aiTestLibrary.js';
import {planSavedAttempt} from '../src/services/savedAITests.js';
import {makeHistoryRecord} from '../src/services/aiSessionProgress.js';
const first = new Date(2026,11,21,19).toISOString();
const queue=[{id:'w',term:'Haus',tags:[],q:{type:'definition',prompt:'Wohngebäude',answers:['Haus'],distractors:['Baum'],note:'',autoMechanic:'standard'}}];
const base={...newLibraryTest({version:1,id:'t',language:'de',queue},first),cycle:{}};
function attempt(snapshot,at,ok=true){return makeHistoryRecord({id:Math.random().toString(),testId:'t',testRevision:1,testStage:snapshot.stage,language:'de',startedAt:at,durationMs:1000,originalQueue:snapshot.queue,queue:snapshot.queue,answers:snapshot.queue.map(w=>({term:w.term,prompt:w.q.prompt,type:w.q.type,accepted:w.q.answers,answer:ok?w.q.answers[0]:'wrong',ok,verdict:ok?'exact':'wrong'}))},at);}
const plan=(t,r)=>planSavedAttempt([],[],r,'de',[t]);
test('three stages require full perfect attempts and local next-day 06:00',()=>{
 assert.equal(plan(base,attempt(base,first,false)).libraryToWrite,null);
 const a=plan(base,attempt(base,first)).libraryToWrite[0];
 const morning=nextMorning(first); assert.equal(new Date(morning).getHours(),6);
 assert.equal(cycleStage(a,first),'waiting-recall');assert.equal(cycleStage(a,morning),'recall');
 const recall=recallSnapshot(a);assert.equal(recall.queue[0].q.autoMechanic,'typed');assert.deepEqual(recall.queue[0].q.distractors,[]);
 assert.equal(plan(a,attempt(recall,first)).libraryToWrite,null);
 assert.equal(plan(a,attempt(recall,morning,false)).libraryToWrite,null);
 const b=plan(a,attempt(recall,morning)).libraryToWrite[0];
 assert.equal(cycleStage(b,morning),'waiting-gold');
 const goldAt=nextMorning(morning);assert.equal(cycleStage(b,goldAt),'gold');
 const fresh=recallQueue(queue).map(w=>({...w,q:{...w.q,type:'gap',prompt:'Das ___ ist groß.',hint:'Ein Gebäude zum Wohnen.'}}));
 assert.throws(()=>updateLibrary([b],'t',b.change,{kind:'gold-queue',queue:fresh},null,morning));
 const c=updateLibrary([b],'t',b.change,{kind:'gold-queue',queue:fresh},null,goldAt)[0];
 assert.equal(validLibrary([c],'de'),true);
 assert.equal(plan(c,attempt(goldSnapshot(c),morning)).mastered,false);
 assert.equal(plan(c,attempt(goldSnapshot(c),goldAt,false)).mastered,false);
 const result=plan(c,attempt(goldSnapshot(c),goldAt));assert.equal(result.mastered,true);assert.equal(result.libraryToWrite[0].deleted,true);
});

test('legacy tests gain recall without losing original questions or recognition progress',()=>{
 const {cycle,...legacy}=base;
 const [fresh]=upgradeLearningCycles([legacy],null);
 assert.deepEqual(fresh.cycle,{});
 assert.deepEqual(fresh.queue,legacy.queue);
 const [passed]=upgradeLearningCycles([{...legacy,gold:{unlockedAt:first}}],null);
 assert.equal(passed.gold,undefined);
 assert.equal(passed.cycle.recallAt,nextMorning(first));
 assert.equal(cycleStage(passed,first),'waiting-recall');
 assert.equal(cycleStage(passed,nextMorning(first)),'recall');
 assert.deepEqual(upgradeLearningCycles([passed],null),[passed]);
 assert.deepEqual(upgradeLearningCycles([legacy],{testId:legacy.id,testStage:'gold'}),[legacy]);
});

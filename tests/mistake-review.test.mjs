import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pendingMistakes, mistakeReviewQueue } from '../src/services/mistakeReview.js';
import { isHistoryAttempt, planSavedAttempt, MISTAKE_PRACTICE_MODE } from '../src/services/savedAITests.js';
import { makeHistoryRecord, validCheckpoint } from '../src/services/aiSessionProgress.js';
import { migrateLibrary } from '../src/services/aiTestLibrary.js';
import { validateBackup } from '../src/services/backup.js';
const word = (term, prompt=term+' definition') => ({id:term,term,tags:[],q:{type:'definition',prompt,answers:[term],distractors:[],note:'',autoMechanic:'typed'}});
const answer = (w,verdict) => ({term:w.term,type:'definition',prompt:w.q.prompt,answer:verdict==='wrong'?'':w.term,accepted:w.q.answers,ok:verdict!=='wrong',verdict});
const at = n => new Date(Date.UTC(2026,0,1,0,n)).toISOString();
const attempt = (n,queue,verdicts,language='en') => ({id:'a'+n,mode:'ai-training',savedTest:{version:1,id:'t'+n,language,queue},fullAttempt:true,startedAt:at(n),finishedAt:at(n+1),durationMs:1000,total:queue.length,answered:verdicts.length,correct:verdicts.filter(v=>v!=='wrong').length,answers:verdicts.map((v,i)=>answer(queue[i],v))});
const practice = (n,queue,verdicts) => ({id:'p'+n,mode:MISTAKE_PRACTICE_MODE,language:'en',reviewQueue:queue,startedAt:at(n),finishedAt:at(n+1),durationMs:1000,total:queue.length,answered:verdicts.length,correct:verdicts.filter(v=>v!=='wrong').length,answers:verdicts.map((v,i)=>answer(queue[i],v))});
const terms = (records,language='en') => pendingMistakes(records,language).map(i=>i.word.term);

test('global review deduplicates words, clears exact answers, and reopens new mistakes across tests',()=>{
 const a=word('flood'),b=word('rough'),c=word('FLOOD','new context');
 const first=attempt(1,[a,b],['wrong','wrong']);
 const second=attempt(3,[c],['wrong']);
 assert.deepEqual(terms([second,first]),['rough','FLOOD']);
 assert.equal(pendingMistakes([first,second],'en')[1].word.q.prompt,'new context');
 const yellow=practice(5,[c],['alternative']);
 assert.deepEqual(terms([first,second,yellow]),['rough','FLOOD']);
 const correct=practice(7,[c],['exact']);
 assert.deepEqual(terms([first,second,yellow,correct]),['rough']);
 assert.deepEqual(terms([first,second,yellow,correct,attempt(9,[a],['wrong'])]),['rough','flood']);
 assert.deepEqual(terms([first,second,yellow,correct,attempt(9,[b],['exact'])]),[]);
});
test('per-test review rounds and old standalone reviews also clear global mistakes',()=>{
 const a=word('alpha'),b=word('beta');const first=attempt(1,[a,b],['wrong','wrong']);
 const review={...first,id:'old-review',fullAttempt:false,reviewParentId:first.id,total:1,answered:1,correct:1,answers:[answer(a,'exact')],startedAt:at(3),finishedAt:at(4)};
 const nested={id:'nested',total:1,answered:1,correct:1,answers:[answer(b,'exact')],startedAt:at(5),finishedAt:at(6),durationMs:100};
 assert.deepEqual(terms([first,review]),['beta']);
 assert.deepEqual(terms([{...first,reviewRounds:[nested]},review]),[]);
 assert.deepEqual(terms([attempt(1,[a],['wrong'],'de')],'en'),[]);
 assert.deepEqual(terms([practice(7,[a],['wrong'])],'de'),[]);
});
test('unbounded list uses fair batches of at most 100; skipped items remain pending',()=>{
 const all=Array.from({length:130},(_,i)=>word('word'+i));
 const history=[attempt(1,all.slice(0,100),Array(100).fill('wrong')),attempt(3,all.slice(100),Array(30).fill('wrong'))];
 const batch=mistakeReviewQueue(history,'en');assert.equal(batch.length,100);
 history.push(practice(5,batch,Array(100).fill('wrong')));
 assert.equal(mistakeReviewQueue(history,'en')[0].term,'word100');
 assert.equal(terms(history).length,130);
});
test('global review checkpoint is resumable and cannot become a test or mastery attempt',()=>{
 const a=word('alpha'),b=word('beta');const first=attempt(1,[a,b],['wrong','wrong']);
 const draft={version:1,language:'en',id:'review',testId:'review',globalReview:true,fullAttempt:false,originalQueue:[a,b],queue:[a,b],answers:[answer(a,'exact')],startedAt:at(3),durationMs:100,delaySeconds:0};
 assert.ok(validCheckpoint(draft,'en'));assert.equal(validCheckpoint({...draft,fullAttempt:true},'en'),false);
 assert.deepEqual(pendingMistakes([first],'en',draft).map(i=>i.word.term),['beta']);
 const record=makeHistoryRecord(draft,at(4));assert.equal(record.mode,MISTAKE_PRACTICE_MODE);assert.equal(record.savedTest,undefined);
 const committed=planSavedAttempt([first],[],record,'en');assert.equal(committed.history.length,2);assert.equal(committed.mastered,false);assert.equal(committed.words.length,0);assert.equal(committed.history.filter(isHistoryAttempt).length,1);
 assert.equal(migrateLibrary(undefined,committed.history,'en',draft).length,1);
 assert.deepEqual(terms(committed.history),['beta']);
 assert.equal(planSavedAttempt(committed.history,[],record,'en').recordToWrite,null);
 const backup={format:'language-trainer-data',version:1,exportedAt:at(5),languages:{de:{words:[],testHistory:[]},en:{words:[],testHistory:committed.history}}};
 assert.deepEqual(validateBackup(backup).languages.en.testHistory,committed.history);
 assert.throws(()=>validateBackup({...backup,languages:{...backup.languages,en:{words:[],testHistory:[{...record,reviewQueue:[]}]}}}));
});

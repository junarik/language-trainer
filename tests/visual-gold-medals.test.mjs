import {test} from 'node:test';
import assert from 'node:assert/strict';
import { CURRENT_MEDAL_TYPES, GOLD_MEDAL_TYPES, validMedals, summarizeMedals, medalKind } from '../src/services/goldMastery.js';
import { planSavedAttempt } from '../src/services/savedAITests.js';
import { svgIllustrationPhoto } from '../src/services/svgIllustration.js';
import {translate} from '../src/i18n/index.js';
const date='2026-12-15T12:00:00.000Z';
const photo=svgIllustrationPhoto('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="20" fill="#abc"/></svg>');
const queue=[{id:'word-1',term:'circle',tags:[],q:{type:'photo',photo,prompt:'Which word matches the illustration?',answers:['circle'],distractors:['square','triangle','oval'],note:'A round shape.',autoMechanic:'standard'}}];
const savedTest={version:1,id:'visual-1',language:'en',revision:1,queue};
const library=[{...savedTest,change:1}];
const answer={term:'circle',prompt:queue[0].q.prompt,ok:true,verdict:'exact'};
const record=(id,changes={})=>({id,mode:'ai-training',savedTest,fullAttempt:true,total:1,answered:1,correct:1,answers:[answer],finishedAt:date,...changes});
const run=(attempt,history=[],words=[],tests=library)=>planSavedAttempt(history,words,attempt,'en',tests);

test('Visual Gold is awarded after a perfect full illustrated test, without retiring or unlocking it',()=>{
  assert.ok(photo); const result=run(record('attempt-1'));
  assert.equal(result.medalLabel,'Gold');assert.equal(result.awarded,1);assert.equal(result.added,1);
  assert.equal(result.words[0].medals[0].kind,'standard');assert.equal(result.words[0].medals[0].earnedAt,date);
  assert.equal(result.unlocked,false);assert.equal(result.mastered,false);assert.equal(result.libraryToWrite,null);
  assert.ok(validMedals(result.words[0].medals));
  const repeated=run(record('attempt-2'),result.history,result.words);
  assert.equal(repeated.awarded,0);assert.equal(repeated.words[0].medals.length,1);
  const second={...savedTest,id:'visual-2'};
  const next=run(record('attempt-3',{savedTest:second}),repeated.history,repeated.words,[{...second,change:1}]);
  assert.equal(next.awarded,1);assert.equal(summarizeMedals(next.words[0].medals)[0].count,2);
});
test('No visual reward for partial, imperfect, alternative, historical, deleted, gold or mixed tests',()=>{
  for(const candidate of [record('partial',{answered:0,correct:0,answers:[]}),record('wrong',{correct:0,answers:[{...answer,ok:false,verdict:'wrong'}]}),record('alternative',{answers:[{...answer,verdict:'alternative'}]}),record('review',{fullAttempt:false}),record('old',{savedTest:{...savedTest,revision:2}}),record('gold',{savedTest:{...savedTest,stage:'gold'}})]) assert.equal(run(candidate).awarded,0,candidate.id);
  assert.equal(run(record('deleted'),[],[],[{...library[0],deleted:true}]).awarded,0);
  const mixed=[...queue,{...queue[0],id:'word-2',term:'oval',q:{...queue[0].q,type:'definition',photo:undefined,prompt:'An elongated circle.',answers:['oval']}}];
  const mixedTest={...savedTest,queue:mixed};
  const attempt=record('mixed',{savedTest:mixedTest,total:2,answered:2,correct:2,answers:[answer,{...answer,term:'oval',prompt:mixed[1].q.prompt}]});
  assert.equal(run(attempt,[],[],[mixedTest]).awarded,0);
  assert.notEqual(medalKind(mixed),'visual');
});
test('Only two current gold types; universal requires actual coverage',()=>{
  assert.deepEqual(CURRENT_MEDAL_TYPES.map(m=>m.kind),['standard','all-types','assessment','lesson']);
  assert.deepEqual(CURRENT_MEDAL_TYPES.filter(m=>m.planned).map(m=>m.kind),['lesson']);
  const q=(type,autoMechanic)=>({q:{type,autoMechanic}});
  const all=[q('photo','standard'),q('gap','tiles'),q('definition','typed')];
  assert.equal(medalKind(all),'all-types');
  assert.equal(medalKind(all.slice(0,2)),'standard');
  assert.equal(medalKind([q('photo','standard'),q('gap','tiles'),q('definition','standard')],[],true),'all-types');
  assert.equal(medalKind([q('photo','standard'),q('gap','standard'),q('definition','typed')]),'standard');
});

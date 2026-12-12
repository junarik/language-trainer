import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAssessment,validAssessment,validAssessmentLibrary,updateAssessment,nextMaterial,nextGrade,minimumWords,OPEN,closedGrades,validGrades} from '../src/services/assessments/model.js';
import {WORD_COUNTS,DURATIONS,TOPICS,medalCeiling,deadline,secondsLeft,medalForSubmission} from '../src/services/assessments/policy.js';
import {passedAssessmentWords,awardAssessmentMedals} from '../src/services/assessments/rewards.js';
import {planAssessmentSave} from '../src/services/assessments/storage.js';
import {gradePrompt,materialPrompt} from '../src/services/assessments/prompts.js';
import {validateBackup} from '../src/services/backup.js';
import {validMedals} from '../src/services/goldMastery.js';
import {translate} from '../src/i18n/index.js';
const time=Date.parse('2026-12-12T12:00:00Z');
const stamp=new Date(time).toISOString();
const words=Array.from({length:180},(_,i)=>({id:`word-${i}`,term:`term-${i}`,tags:[],questions:[],medals:[{kind:'standard',earnedAt:stamp,testId:'gold-test',revision:1}]}));
function make(count=120,minutes=45,random=()=>0){return createAssessment({id:'timed',language:'en',topic:'Education',topicCategory:'ielts',level:'B1',words:words.slice(0,count),minutes,random,now:stamp});}
function fixture(s){
  const grouped=['reading','writing','situation'].includes(s.kind),open=OPEN.includes(s.kind);
  const items=(grouped?[s.wordIds]:s.wordIds.map(id=>[id])).map((wordIds,i)=>({prompt:['correction','transformation'].includes(s.kind)?'Replace **this expression**.':`Task ${i+1}`,wordIds,accepted:open?[]:s.kind==='ordering'?['We study daily.']:[`answer-${i}`],tokens:s.kind==='ordering'?['daily.','We','study']:[],rubric:open?'Use the required terms correctly.':''}));
  return {passage:s.kind==='gaps'?items.map((_,i)=>`Sentence [[${i+1}]].`).join(' '):s.kind==='reading'?'A coherent passage.':'',items,bank:['gaps','matching','collocations'].includes(s.kind)?items.map(i=>i.accepted[0]):[]};
}
function prepare(a=make()){while(nextMaterial(a)>=0){const index=nextMaterial(a);a=updateAssessment(a,{kind:'material',index,data:fixture(a.sections[index])});}return a;}
function start(a=prepare()){return updateAssessment(a,{kind:'start',now:time});}
function answerAll(a){return updateAssessment(a,{kind:'draft',answers:Object.fromEntries(a.sections.map((s,i)=>[i,Object.fromEntries(s.material.items.map((item,j)=>[j,OPEN.includes(s.kind)?Array(minimumWords(s.kind,a.level)).fill('word').join(' '):item.accepted[0]]))]))});}
function gradeData(s){return OPEN.includes(s.kind)?s.material.items.map(i=>({points:2,feedback:'Good.',passedWordIds:i.wordIds})):closedGrades(s);}
function gradeAll(a){while(nextGrade(a)>=0){const index=nextGrade(a);a=updateAssessment(a,{kind:'grade',index,data:gradeData(a.sections[index])});}return a;}
test('new word counts and durations are exact, all targets are covered once in bounded batches',()=>{
  for(const n of WORD_COUNTS)for(const m of DURATIONS)for(const r of [0,.45,.99]){
    const a=make(n,m,()=>r);assert.ok(validAssessment(a,'en'));
    assert.equal(a.sections.flatMap(s=>s.wordIds).length,n);assert.equal(new Set(a.sections.flatMap(s=>s.wordIds)).size,n);
    assert.ok(a.sections.every(s=>s.wordIds.length<=10));assert.equal(a.sections.filter(s=>['reading','writing'].includes(s.kind)).length,1);
    assert.ok(validAssessment(prepare(a),'en'));
  }
  for(const n of [10,61,119,179])assert.throws(()=>make(n));
  for(const m of [0,25,90])assert.throws(()=>make(60,m));
});
test('all twelve combinations have the correct reward ceiling',()=>{for(const n of WORD_COUNTS)for(const m of DURATIONS)assert.equal(medalCeiling(n,m),n>=120&&m>=45?'diamond':'platinum');});
test('clock starts only after preparation, is persistent and cannot restart',()=>{
  const a=prepare();assert.equal(deadline(a),null);assert.throws(()=>updateAssessment(a,{kind:'answers',index:0,answers:{0:'x'}}));assert.throws(()=>updateAssessment(a,{kind:'submit',now:time}));
  const b=start(a);assert.equal(deadline(b),time+45*60000);assert.equal(secondsLeft(b,time+1234),2699);assert.equal(secondsLeft(JSON.parse(JSON.stringify(b)),time+45*60000),0);assert.throws(()=>updateAssessment(b,{kind:'start',now:time+10}));
});
test('full submission can earn Diamond, unfinished and expired submissions only Platinum',()=>{
  const a=answerAll(start());const full=updateAssessment(a,{kind:'submit',now:time+1000});assert.equal(full.timing.reason,'complete');assert.equal(medalForSubmission(full),'diamond');
  const early=updateAssessment(start(),{kind:'submit',now:time+1000});assert.equal(early.timing.reason,'early');assert.equal(medalForSubmission(early),'platinum');
  const expired=updateAssessment(a,{kind:'submit',now:deadline(a)});assert.equal(expired.timing.reason,'timeout');assert.equal(medalForSubmission(expired),'platinum');
  assert.throws(()=>updateAssessment(full,{kind:'draft',answers:{0:{0:'new'}}}));
  const invalid=structuredClone(early);invalid.timing.reason='complete';assert.equal(validAssessment(invalid,'en'),false);
});
test('partial submissions award only passed words; invented grades for blank responses are ignored',()=>{
  let a=start();const s=a.sections[0];a=updateAssessment(a,{kind:'answers',index:0,answers:{0:s.material.items[0].accepted[0]}});a=gradeAll(updateAssessment(a,{kind:'submit',now:time+1000}));
  assert.equal(a.status,'graded');assert.deepEqual(passedAssessmentWords(a).map(w=>w.id),s.material.items[0].wordIds);
  const result=awardAssessmentMedals(words,a,stamp);assert.equal(result.awarded,1);assert.equal(result.words.find(w=>w.id===s.wordIds[0]).medals.at(-1).kind,'platinum');assert.equal(awardAssessmentMedals(result.words,a,stamp).awarded,0);
});
test('individual word grades in grouped tasks cannot include foreign IDs',()=>{
  const a=answerAll(start()),index=a.sections.length-1,s=a.sections[index],ids=s.wordIds;
  assert.equal(validGrades([{points:1,feedback:'Partial.',passedWordIds:['foreign']}],s,true),false);
  assert.equal(validGrades([{points:2,feedback:'Partial.',passedWordIds:ids.slice(0,1)}],s,true),false);
  assert.equal(validGrades([{points:1,feedback:'Partial.',passedWordIds:ids.slice(0,1)}],s,true),true);
  let submitted=updateAssessment(a,{kind:'submit',now:time+1000});while(nextGrade(submitted)<index){const n=nextGrade(submitted);submitted=updateAssessment(submitted,{kind:'grade',index:n,data:gradeData(submitted.sections[n])});}
  const graded=updateAssessment(submitted,{kind:'grade',index,data:[{points:1,feedback:'Partial.',passedWordIds:ids.slice(0,1)}]});
  assert.equal(passedAssessmentWords(graded).length,a.words.length-ids.length+1);
  const reward=awardAssessmentMedals(words,graded,stamp);assert.equal(reward.awarded,118);assert.ok(reward.words.every(w=>validMedals(w.medals)));assert.equal(reward.words.find(w=>w.id===ids[1]).medals.length,1);
});
test('final grade and awards are planned together, duplicate/stale writes cannot repeat them, deleted words are not recreated',()=>{
  let a=updateAssessment(answerAll(start(makeReady(60,60))),{kind:'submit',now:time+1000});
  while(nextGrade(a)<a.sections.length-1){const index=nextGrade(a);a=updateAssessment(a,{kind:'grade',index,data:gradeData(a.sections[index])});}
  const index=nextGrade(a),final=updateAssessment(a,{kind:'grade',index,data:gradeData(a.sections[index])});
  const library={version:1,assessments:[a]},existing=words.filter(w=>w.id!==final.words[0].id);
  const result=planAssessmentSave(library,existing,final,a.revision,stamp);assert.equal(result.awarded,59);assert.equal(result.words.length,existing.length);assert.equal(result.library.assessments[0].status,'graded');
  assert.throws(()=>planAssessmentSave(result.library,result.words,final,a.revision,stamp));
  const backup={format:'language-trainer-data',version:1,exportedAt:stamp,languages:{en:{words:result.words,testHistory:[],assessmentLibrary:result.library},de:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup).languages.en.assessmentLibrary,result.library);
});
function makeReady(n,m){return prepare(make(n,m));}
test('legacy assessments remain valid and never receive retroactive timed medals',()=>{
  const old=createAssessment({id:'legacy',language:'en',topic:'Old',level:'B1',words:words.slice(0,10)});
  assert.ok(validAssessmentLibrary({version:1,assessments:[old,make()]},'en'));assert.equal(awardAssessmentMedals(words,old,stamp).awarded,0);
});
test('prompts carry category and per-word assessment grading; all presets are localized',()=>{
  const a=prepare();const n=a.sections.findIndex(s=>OPEN.includes(s.kind));assert.match(materialPrompt(a,n,'a'),/IELTS-style/);assert.match(gradePrompt(a,n,'b'),/passedWordIds/);
  for(const topics of Object.values(TOPICS))for(const topic of topics)for(const locale of ['de','uk'])assert.notEqual(translate(locale,topic),topic);
  const css=readFileSync(new URL('../src/pages/ai-assessments.css',import.meta.url),'utf8');assert.match(css,/\.assessment-steps button::before\s*\{\s*content:none/);
});

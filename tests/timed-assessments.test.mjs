import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAssessment,validAssessment,validAssessmentLibrary,updateAssessment,nextMaterial,nextGrade,minimumWords,OPEN,closedGrades,validGrades} from '../src/services/assessments/model.js';
import {WORD_COUNTS,DURATIONS,LEVELS,TOPICS,rewardOptions,validRewardSelection,assessmentTarget,deadline,secondsLeft,medalForSubmission} from '../src/services/assessments/policy.js';
import {passedAssessmentWords,awardAssessmentMedals} from '../src/services/assessments/rewards.js';
import {mergeAssessment,planAssessmentSave} from '../src/services/assessments/storage.js';
import {gradePrompt,materialPrompt} from '../src/services/assessments/prompts.js';
import {validateBackup} from '../src/services/backup.js';
import {validMedals} from '../src/services/goldMastery.js';
import {translate} from '../src/i18n/index.js';
const time=Date.parse('2026-12-12T12:00:00Z');
const stamp=new Date(time).toISOString();
const words=Array.from({length:180},(_,i)=>({id:`word-${i}`,term:`term-${i}`,tags:[],questions:[],medals:[{kind:'standard',earnedAt:stamp,testId:'gold-test',revision:1}]}));
function make(count=120,minutes=45,random=()=>0,targetMedal=count>=120&&minutes>=45?'diamond':'platinum',level=targetMedal==='diamond'?'C1':'B1',language='en'){
  return createAssessment({id:'timed',language,topic:'Education',topicCategory:'ielts',targetMedal,level,words:words.slice(0,count),minutes,random,now:stamp});
}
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
test('Platinum requires B1–B2; Diamond requires C1–C2, 120 words and 45 minutes',()=>{
  for(const level of LEVELS)for(const count of WORD_COUNTS)for(const minutes of DURATIONS){
    const settings={level,count,minutes};
    const platinum=validRewardSelection({...settings,targetMedal:'platinum'});
    assert.equal(platinum,['B1','B2'].includes(level));
    const diamond=validRewardSelection({...settings,targetMedal:'diamond'});
    assert.equal(diamond,['C1','C2'].includes(level)&&count>=120&&minutes>=45);
    if(platinum)assert.ok(validAssessment(make(count,minutes,()=>0,'platinum',level),'en'));
    else assert.throws(()=>make(count,minutes,()=>0,'platinum',level),/Invalid assessment settings/);
    if(diamond)assert.ok(validAssessment(make(count,minutes,()=>0,'diamond',level),'en'));
    else assert.throws(()=>make(count,minutes,()=>0,'diamond',level),/Invalid assessment settings/);
  }
  assert.deepEqual(rewardOptions('platinum'),{levels:['B1','B2'],counts:WORD_COUNTS,durations:DURATIONS});
  assert.deepEqual(rewardOptions('diamond'),{levels:['C1','C2'],counts:[120,180],durations:[45,60]});
});
test('new timed assessments reject missing or malformed reward targets and invalid saved combinations',()=>{
  const base=make();
  assert.throws(()=>createAssessment({id:'missing',language:'en',topic:'Education',topicCategory:'ielts',level:'B2',words:words.slice(0,120),minutes:45}));
  for(const targetMedal of [null,'gold',['diamond'],undefined])assert.equal(validAssessment({...base,targetMedal},'en'),false);
  for(const level of ['A1','A2','B1','B2'])assert.equal(validAssessment({...base,level},'en'),false);
  assert.equal(validAssessment({...base,timing:{...base.timing,minutes:30}},'en'),false);
  const platinum=make(60,45,()=>0,'platinum','B2');
  assert.equal(validAssessment({...platinum,targetMedal:'diamond'},'en'),false);
});
test('old Platinum settings remain readable; newly graded results use the unified medal in either study language',()=>{
  for(const language of ['en','de']){
    const a=make(180,60,()=>0,'platinum','B2',language);
    const submitted=updateAssessment(answerAll(start(prepare(a))),{kind:'submit',now:time+1000});
    const graded=gradeAll(submitted);
    assert.equal(graded.targetMedal,'platinum');
    assert.equal(medalForSubmission(graded),'assessment');
    const result=awardAssessmentMedals(words,graded,stamp);
    assert.equal(result.awarded,180);
    assert.ok(result.words.every(w=>w.medals.at(-1).kind==='assessment'));
  }
});
test('previous timed records without a target retain their original reward contract and backup compatibility',()=>{
  for(const count of WORD_COUNTS)for(const minutes of DURATIONS){
    const old=make(count,minutes,()=>0,'platinum','B1');delete old.targetMedal;delete old.rewardPolicyVersion;
    assert.ok(validAssessment(old,'en'));
    assert.equal(assessmentTarget(old),count>=120&&minutes>=45?'diamond':'platinum');
  }
  const old=make(120,45,()=>0,'platinum','B1');delete old.targetMedal;delete old.rewardPolicyVersion;
  const graded=gradeAll(updateAssessment(answerAll(start(prepare(old))),{kind:'submit',now:time+1000}));
  // Model the historical result as saved before the unified medal was introduced.
  delete graded.awardKind;
  assert.equal(medalForSubmission(graded),'diamond');
  const result=awardAssessmentMedals(words,graded,stamp);
  assert.equal(result.awarded,120);
  const backup={format:'language-trainer-data',version:1,exportedAt:stamp,languages:{en:{words:result.words,testHistory:[],assessmentLibrary:{version:1,assessments:[graded]}},de:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup).languages.en.assessmentLibrary.assessments[0],graded);
});
test('clock starts only after preparation, is persistent and cannot restart',()=>{
  const a=prepare();assert.equal(deadline(a),null);assert.throws(()=>updateAssessment(a,{kind:'answers',index:0,answers:{0:'x'}}));assert.throws(()=>updateAssessment(a,{kind:'submit',now:time}));
  const b=start(a);assert.equal(deadline(b),time+45*60000);assert.equal(secondsLeft(b,time+1234),2699);assert.equal(secondsLeft(JSON.parse(JSON.stringify(b)),time+45*60000),0);assert.throws(()=>updateAssessment(b,{kind:'start',now:time+10}));
});
test('all newly submitted timed work uses the unified medal; completion status remains accurate',()=>{
  const a=answerAll(start());const full=updateAssessment(a,{kind:'submit',now:time+1000});assert.equal(full.timing.reason,'complete');assert.equal(medalForSubmission(full),'assessment');
  const early=updateAssessment(start(),{kind:'submit',now:time+1000});assert.equal(early.timing.reason,'early');assert.equal(medalForSubmission(early),'assessment');
  const expired=updateAssessment(a,{kind:'submit',now:deadline(a)});assert.equal(expired.timing.reason,'timeout');assert.equal(medalForSubmission(expired),'assessment');
  assert.throws(()=>updateAssessment(full,{kind:'draft',answers:{0:{0:'new'}}}));
  const invalid=structuredClone(early);invalid.timing.reason='complete';assert.equal(validAssessment(invalid,'en'),false);
});
test('partial submissions award only passed words; invented grades for blank responses are ignored',()=>{
  let a=start();const s=a.sections[0];a=updateAssessment(a,{kind:'answers',index:0,answers:{0:s.material.items[0].accepted[0]}});a=gradeAll(updateAssessment(a,{kind:'submit',now:time+1000}));
  assert.equal(a.status,'graded');assert.deepEqual(passedAssessmentWords(a).map(w=>w.id),s.material.items[0].wordIds);
  const result=awardAssessmentMedals(words,a,stamp);assert.equal(result.awarded,1);assert.equal(result.words.find(w=>w.id===s.wordIds[0]).medals.at(-1).kind,'assessment');assert.equal(awardAssessmentMedals(result.words,a,stamp).awarded,0);
});
test('a different passed assessment earns another medal of the same kind',()=>{
  const base=gradeAll(updateAssessment(answerAll(start()),{kind:'submit',now:time+1000}));
  const first=awardAssessmentMedals(words,base,stamp);
  const second=awardAssessmentMedals(first.words,{...base,id:'another-assessment'},stamp);
  assert.equal(second.awarded,first.awarded);
  assert.equal(second.words.find(w=>w.id===base.words[0].id).medals.filter(m=>m.kind==='assessment').length,2);
  assert.ok(second.words.every(w=>validMedals(w.medals)));
  assert.equal(awardAssessmentMedals(second.words,{...base,id:'another-assessment'},stamp).awarded,0);
});
test('individual word grades in grouped tasks cannot include foreign IDs',()=>{
  const a=answerAll(start()),index=a.sections.length-1,s=a.sections[index],ids=s.wordIds;
  assert.equal(validGrades([{points:1,feedback:'Partial.',passedWordIds:['foreign']}],s,true),false);
  assert.equal(validGrades([{points:2,feedback:'Partial.',passedWordIds:ids.slice(0,1)}],s,true),false);
  assert.equal(validGrades([{points:1,feedback:'Partial.',passedWordIds:ids.slice(0,1)}],s,true),true);
  let submitted=updateAssessment(a,{kind:'submit',now:time+1000});while(nextGrade(submitted)<index){const n=nextGrade(submitted);submitted=updateAssessment(submitted,{kind:'grade',index:n,data:gradeData(submitted.sections[n])});}
  const graded=updateAssessment(submitted,{kind:'grade',index,data:[{points:1,feedback:'Partial.',passedWordIds:ids.slice(0,1)}]});
  assert.equal(passedAssessmentWords(graded).length,a.words.length-ids.length+1);
  const reward=awardAssessmentMedals(words,graded,stamp);assert.equal(reward.awarded,118);assert.equal(reward.words.find(w=>w.id===ids[0]).medals.at(-1).kind,'assessment');assert.ok(reward.words.every(w=>validMedals(w.medals)));assert.equal(reward.words.find(w=>w.id===ids[1]).medals.length,1);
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

test('a saved assessment cannot silently switch or lose its chosen medal',()=>{
  const a=make(120,45,()=>0,'platinum','B2');
  const next=updateAssessment(a,{kind:'material',index:0,data:fixture(a.sections[0])});
  const library={version:1,assessments:[a]};
  assert.equal(mergeAssessment(library,next,a.revision).assessments[0].targetMedal,'platinum');
  assert.throws(()=>mergeAssessment(library,{...next,targetMedal:'diamond'},a.revision));
  const missing={...next};delete missing.targetMedal;
  assert.throws(()=>mergeAssessment(library,missing,a.revision));
});


test('previous explicit-target assessments keep their level, progress and backup compatibility',()=>{
  const variants=[['platinum','A1'],['platinum','A2'],['platinum','C1'],['platinum','C2'],['diamond','B2']];
  for(const [target,level] of variants){
    const old=make(120,45,()=>0,target);
    delete old.rewardPolicyVersion;
    old.level=level;
    assert.ok(validAssessment(old,'en'));
    const library={version:1,assessments:[old]};
    const next=updateAssessment(old,{kind:'material',index:0,data:fixture(old.sections[0])});
    assert.deepEqual(mergeAssessment(library,next,old.revision).assessments[0],next);
    const backup={format:'language-trainer-data',version:1,exportedAt:stamp,languages:{en:{words,testHistory:[],assessmentLibrary:library},de:{words:[],testHistory:[]}}};
    assert.deepEqual(validateBackup(backup).languages.en.assessmentLibrary,library);
    assert.equal(medalForSubmission({...old,status:'graded',timing:{...old.timing,submittedAt:stamp,reason:'complete'}}),target);
    assert.throws(()=>mergeAssessment({version:1,assessments:[]},old,0),/current reward policy/);
  }
});

test('new policy is persisted and cannot be removed or changed on an existing assessment',()=>{
  const a=make();
  assert.equal(a.rewardPolicyVersion,2);
  assert.equal(validAssessment({...a,rewardPolicyVersion:1},'en'),false);
  assert.equal(validAssessment({...a,rewardPolicyVersion:undefined},'en'),false);
  const next=updateAssessment(a,{kind:'material',index:0,data:fixture(a.sections[0])});
  const library={version:1,assessments:[a]};
  const downgraded={...next};delete downgraded.rewardPolicyVersion;
  assert.throws(()=>mergeAssessment(library,downgraded,a.revision));
  assert.throws(()=>mergeAssessment(library,{...next,level:'C2'},a.revision));
  assert.equal(mergeAssessment(library,next,a.revision).assessments[0].rewardPolicyVersion,2);
});

test('sampled assessment rewards only assessed and passed words, even on early or expired submission',async()=>{
  const {createSampledAssessment}=await import('../src/services/assessments/model.js');
  for(const minutes of [20,30,45])for(const language of ['en','de']){
    const base=createSampledAssessment({id:'sample',language,topic:'Education',topicCategory:'ielts',words:words.slice(0,100),minutes,random:()=>0,now:stamp});
    const ready=start(prepare(base));
    const first=ready.sections[0];
    const answered=updateAssessment(ready,{kind:'answers',index:0,answers:{0:first.material.items[0].accepted[0]}});
    for(const now of [time+1000,deadline(answered)]){
      const graded=gradeAll(updateAssessment(answered,{kind:'submit',now}));
      assert.equal(medalForSubmission(graded),'assessment');
      assert.deepEqual(passedAssessmentWords(graded).map(w=>w.id),first.material.items[0].wordIds);
      const result=awardAssessmentMedals(words,graded,stamp);
      assert.equal(result.awarded,1);
      assert.equal(result.words.find(w=>w.id===first.wordIds[0]).medals.at(-1).kind,'assessment');
      assert.equal(result.words.filter(w=>w.medals.some(m=>m.kind==='assessment')).length,1);
      assert.equal(awardAssessmentMedals(result.words,graded,stamp).awarded,0);
      assert.ok(result.words.every(w=>validMedals(w.medals)));
    }
    const full=gradeAll(updateAssessment(answerAll(ready),{kind:'submit',now:time+1000}));
    const reward=awardAssessmentMedals(words,full,stamp);
    assert.equal(reward.awarded,base.words.length);
    assert.ok(reward.words.filter(w=>!base.words.some(target=>target.id===w.id)).every(w=>w.medals.length===1));
    assert.ok(validAssessment(full,language));
  }
});

test('sampled plans validate their immutable sample and save awards atomically',async()=>{
  const {createSampledAssessment}=await import('../src/services/assessments/model.js');
  const base=createSampledAssessment({id:'sample',language:'en',topic:'Education',topicCategory:'ielts',words,minutes:20,random:()=>0,now:stamp});
  const empty={version:1,assessments:[]};
  assert.ok(mergeAssessment(empty,base,0));
  assert.equal(validAssessment({...base,level:'B1'},'en'),false);
  assert.equal(validAssessment({...base,targetMedal:'diamond'},'en'),false);
  assert.equal(validAssessment({...base,poolCount:1},'en'),false);
  assert.equal(validAssessment({...base,timing:{...base.timing,minutes:60}},'en'),false);
  const changed=structuredClone(base);changed.revision++;changed.words[0].term='changed';
  assert.throws(()=>mergeAssessment({version:1,assessments:[base]},changed,base.revision));
  let a=updateAssessment(answerAll(start(prepare(base))),{kind:'submit',now:time+1000});
  while(nextGrade(a)<a.sections.length-1){const index=nextGrade(a);a=updateAssessment(a,{kind:'grade',index,data:gradeData(a.sections[index])});}
  const index=nextGrade(a),final=updateAssessment(a,{kind:'grade',index,data:gradeData(a.sections[index])});
  const existing=words.filter(w=>w.id!==final.words[0].id);
  const saved=planAssessmentSave({version:1,assessments:[a]},existing,final,a.revision,stamp);
  assert.equal(saved.awarded,base.words.length-1);
  assert.equal(saved.words.length,existing.length);
  assert.throws(()=>planAssessmentSave(saved.library,saved.words,final,a.revision,stamp));
  const backup={format:'language-trainer-data',version:1,exportedAt:stamp,languages:{en:{words:saved.words,testHistory:[],assessmentLibrary:saved.library},de:{words:[],testHistory:[]}}};
  assert.deepEqual(validateBackup(backup).languages.en.assessmentLibrary,saved.library);
  const prompt=materialPrompt(base,0,'sample');
  assert.match(prompt,/practical command/);assert.match(prompt,/"durationMinutes":20/);assert.doesNotMatch(prompt,/"level":/);
});


test('previously saved sampled assessments below the new pool threshold can still resume and be backed up', async () => {
  const {createSampledAssessment}=await import('../src/services/assessments/model.js');
  const {sampledSections}=await import('../src/services/assessments/sampling.js');
  for (const [minutes, count] of [[20,6],[30,8],[45,10]]) {
    const base=createSampledAssessment({id:'legacy-sample',language:'en',topic:'Education',
      topicCategory:'ielts',words,minutes,random:()=>0,now:stamp});
    const selected=base.words.slice(0,count);
    const old={...base,poolCount:count,words:selected,sections:sampledSections(selected,minutes,'matching','reading')};
    assert.ok(validAssessment(old,'en'));
    const library={version:1,assessments:[old]};
    const backup={format:'language-trainer-data',version:1,exportedAt:stamp,languages:{en:{words,testHistory:[],assessmentLibrary:library},de:{words:[],testHistory:[]}}};
    assert.deepEqual(validateBackup(backup).languages.en.assessmentLibrary,library);
    const ready=start(prepare(old));
    assert.ok(validAssessment(ready,'en'));
    const graded=gradeAll(updateAssessment(answerAll(ready),{kind:'submit',now:time+1000}));
    assert.ok(validAssessment(graded,'en'));
    assert.equal(awardAssessmentMedals(words,graded,stamp).awarded,count);
  }
});

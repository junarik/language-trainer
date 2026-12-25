import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBackup,restoreBackup,validateBackup,createSettingsBackup,validateSettingsBackup,restoreSettingsBackup,appendBackupWords,mergeBackupWords} from '../src/services/backup.js';
import {STUDY_DATABASES} from '../src/services/studyLanguage.js';
import {LIBRARY_KEY,newLibraryTest} from '../src/services/aiTestLibrary.js';
import {COURSE_LIBRARY_KEY,makeCourseSpec,createCourse} from '../src/services/lessons/curriculum.js';
import {ASSESSMENT_KEY,createAssessment,nextMaterial,updateAssessment,OPEN} from '../src/services/assessments/model.js';
import {PROMPT_REVIEW_KEY} from '../src/services/backupLocalState.js';
const stamp='2026-12-10T12:00:00.000Z';
const checkpointKey='language-trainer-ai-checkpoint-v1-en';
const word={id:'w',term:'reluctant',tags:['review'],partOfSpeech:'adjective',intendedMeaning:'unwilling',questions:[]};
const queue=[{id:'w',term:word.term,tags:[],q:{type:'definition',prompt:'Unwilling to do something.',answers:[word.term],distractors:[],note:'',autoMechanic:'typed'}}];
const checkpoint={version:1,id:'attempt',language:'en',testId:'test',startedAt:stamp,durationMs:1000,originalQueue:queue,queue,answers:[],delaySeconds:0};
const savedTest=newLibraryTest({version:1,id:'test',language:'en',queue},stamp);
const spec=makeCourseSpec({topic:'Restaurant',language:'de',level:'A2',unitCount:1,explanationLanguage:'uk'});
const course=createCourse('course',spec,{title:'Restaurant',summary:'Practical German',units:[{title:'Ordering',objective:'Order food',focus:['polite requests']}],finalObjective:'Complete an interaction'},stamp);
function assessment(){
 const words=Array.from({length:60},(_,i)=>({id:`w${i}`,term:`term-${i}`,tags:[],questions:[]}));
 let a=createAssessment({id:'assessment',language:'en',topic:'Education',topicCategory:'ielts',targetMedal:'platinum',level:'B1',words,minutes:45,random:()=>0,now:stamp});
 while(nextMaterial(a)>=0){const index=nextMaterial(a),s=a.sections[index],grouped=['reading','writing','situation'].includes(s.kind),open=OPEN.includes(s.kind);
   const items=(grouped?[s.wordIds]:s.wordIds.map(id=>[id])).map((wordIds,i)=>({prompt:['correction','transformation'].includes(s.kind)?'Replace **this expression**.':`Task ${i+1}`,wordIds,accepted:open?[]:s.kind==='ordering'?['We study daily.']:[`answer-${i}`],tokens:s.kind==='ordering'?['daily.','We','study']:[],rubric:open?'Use the required terms correctly.':''}));
   a=updateAssessment(a,{kind:'material',index,data:{passage:s.kind==='gaps'?items.map((_,i)=>`Sentence [[${i+1}]].`).join(' '):s.kind==='reading'?'A coherent passage.':'',items,bank:['gaps','matching','collocations'].includes(s.kind)?items.map(i=>i.accepted[0]):[]}});
 }
 return updateAssessment(a,{kind:'start',now:Date.parse(stamp)});
}
const a=assessment(),draftKey='assessment-draft:en:'+a.id,draft={revision:a.revision,startedAt:a.timing.startedAt,answers:{0:{0:'my answer'}}};
const initialState=()=>new Map([
 [STUDY_DATABASES.de,{dictionary:new Map([['current',{words:[{...word,id:'de-w',term:'Haus',intendedMeaning:'Gebäude'}]}],[COURSE_LIBRARY_KEY,{version:1,courses:[course]}]]),testHistory:[]}],
 [STUDY_DATABASES.en,{dictionary:new Map([['current',{words:[word]}],[LIBRARY_KEY,[savedTest]],[ASSESSMENT_KEY,{version:1,assessments:[a]}]]),testHistory:[]}]
]);
// A small transactional fake exercises the backup service's read/write/abort
// sequence. The real browser's IndexedDB is additionally covered by smoke tests.
function environment(){
 const dbs=structuredClone(initialState()), kv=new Map([[checkpointKey,JSON.stringify(checkpoint)],[draftKey,JSON.stringify(draft)],['assessment-draft:en:stale','{}'],[PROMPT_REVIEW_KEY,JSON.stringify(['reviewed text'])],['language-trainer-interface-language-v1','uk'],['language-trainer-palette-v1','forest'],['language-trainer-presets-v1',JSON.stringify({new:{count:17},written:{count:9}})],['language-trainer-chatgpt-model','model-slug'],['language-trainer-audio-settings-v1-en',JSON.stringify({answer:false,effects:35})],['unrelated-secret','do not export']]);
 let failStorage=null,failDb=null,beforeDbFailure;
 globalThis.localStorage={get length(){return kv.size;},key:i=>[...kv.keys()][i]??null,getItem:k=>kv.get(k)??null,setItem(k,v){if(failStorage===k){failStorage=null;throw Error('quota');}kv.set(k,String(v));},removeItem:k=>kv.delete(k)};
 globalThis.indexedDB={open(name,version){const req={};queueMicrotask(()=>{
   if(!dbs.has(name)){
     req.transaction={abort(){req.error={name:'AbortError'};req.onerror();}};
     if(version===undefined){req.onupgradeneeded({oldVersion:0});return;}
     dbs.set(name,{dictionary:new Map(),testHistory:[]});
   }
   req.result={name,version:1,objectStoreNames:['dictionary','testHistory'],close(){},transaction(stores,mode){
     const pending=structuredClone(dbs.get(name));let aborted=false;
     const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort());},objectStore(store){return store==='dictionary'?{
       get(k){const request={result:structuredClone(pending.dictionary.get(k))};queueMicrotask(()=>request.onsuccess?.());return request;},
       put(v,k){if(failDb===name){failDb=null;beforeDbFailure?.();throw Error('db failure');}pending.dictionary.set(k,structuredClone(v));},delete:k=>pending.dictionary.delete(k)
     }:{getAll:()=>({result:structuredClone(pending.testHistory)}),clear(){pending.testHistory=[];},add:r=>pending.testHistory.push(structuredClone(r))};}};
     setImmediate(()=>{if(!aborted){if(mode==='readwrite')dbs.set(name,pending);tx.oncomplete();}});return tx;
   }};req.onsuccess();
 });return req;}};
 return {dbs,kv,failStorage:k=>{failStorage=k;},failDb(name,beforeFailure){failDb=name;beforeDbFailure=beforeFailure;}};
}
const noWrite=()=>{};
test('separate backups round trip both languages, libraries, drafts and settings; old combined files are readable',async()=>{
 const {dbs,kv}=environment();const originalData=await createBackup(),originalSettings=createSettingsBackup();
 const old={format:'language-trainer-full',version:2,exportedAt:stamp,data:originalData,settings:originalSettings};
 const data=validateBackup(JSON.parse(JSON.stringify(old))),settings=validateSettingsBackup(JSON.parse(JSON.stringify(old)));
 assert.equal(data.languages.de.courseLibrary.courses[0].id,'course');
 assert.deepEqual(data.languages.en.testLibrary,[savedTest]);
 assert.deepEqual(data.languages.en.progress.checkpoint,checkpoint);
 assert.deepEqual(data.languages.en.progress.assessmentDrafts,{assessment:draft});
 assert.equal(settings.global.presets.new.count,17);assert.equal(settings.global.presets.illustration.count,17);assert.equal(settings.global.presets.written,undefined);assert.equal(settings.global.interfaceLanguage,'uk');assert.deepEqual(settings.global.promptReviews,['reviewed text']);
 assert.equal(JSON.stringify({data,settings}).includes('do not export'),false);
 dbs.get(STUDY_DATABASES.en).dictionary.set('current',{words:[]});kv.delete(checkpointKey);kv.delete(draftKey);kv.set('language-trainer-palette-v1','rose');
 let beforeData,beforeSettings;
 await restoreBackup(data,'all',1,b=>{beforeData=b;});
 assert.equal(kv.get('language-trainer-palette-v1'),'rose');
 await restoreSettingsBackup(settings,'all',b=>{beforeSettings=b;});
 assert.equal(beforeData.languages.en.words.length,0);assert.equal(beforeSettings.global.palette,'rose');
 const restored=await createBackup(),restoredSettings=createSettingsBackup();
 assert.deepEqual(JSON.parse(JSON.stringify(restored.languages)),data.languages);assert.deepEqual(restoredSettings.global,settings.global);assert.deepEqual(restoredSettings.languages,settings.languages);assert.equal(kv.has('assessment-draft:en:stale'),false);assert.equal(kv.get('unrelated-secret'),'do not export');
});
test('failed localStorage write rolls back learning data and exact previous browser state',async()=>{
 const {dbs,kv,failStorage}=environment();const backup=await createBackup();backup.languages.en.words=[];backup.languages.de.words=[];
 const previous=structuredClone(dbs),raw=structuredClone(kv);failStorage(checkpointKey);
 await assert.rejects(restoreBackup(backup,'all',1,noWrite),/quota/);assert.deepEqual(dbs,previous);assert.deepEqual(kv,raw);
});
test('learning backups round trip multiple unfinished tests for one language', async () => {
 const {kv} = environment();
 const other = {...checkpoint,id:'another-attempt',testId:'another-test'};
 kv.set(checkpointKey,JSON.stringify([checkpoint,other]));
 const backup = await createBackup();
 assert.deepEqual(backup.languages.en.progress.checkpoints,[checkpoint,other]);
 kv.delete(checkpointKey);
 await restoreBackup(backup,'en',1,noWrite);
 assert.deepEqual(JSON.parse(kv.get(checkpointKey)),[checkpoint,other]);
});
test('failed preference write restores previous settings',async()=>{
 const {dbs,kv,failStorage}=environment();const backup=createSettingsBackup();backup.global.palette='rose';
 const previous=structuredClone(dbs),raw=structuredClone(kv);failStorage('language-trainer-palette-v1');
 await assert.rejects(restoreSettingsBackup(backup,'all',noWrite),/quota/);assert.deepEqual(dbs,previous);assert.deepEqual(kv,raw);
});
test('second database failure rolls back the first without touching browser state',async()=>{
 const {dbs,kv,failDb}=environment();const backup=await createBackup();backup.languages.de.words=[];backup.languages.en.words=[];const previous=structuredClone(dbs),raw=structuredClone(kv);
 failDb(STUDY_DATABASES.en);await assert.rejects(restoreBackup(backup,'all',1,noWrite),/db failure/);assert.deepEqual(dbs,previous);assert.deepEqual(kv,raw);
});
test('invalid or incomplete file and pending generation cannot overwrite existing data',async()=>{
 const {dbs,kv}=environment();const backup=await createBackup(),previous=structuredClone(dbs);let calls=0;
 const invalid=structuredClone(backup);invalid.languages.en.progress.checkpoint.language='de';await assert.rejects(restoreBackup(invalid,'all',1,()=>calls++),/checkpoint/);
 const missing=structuredClone(backup);delete missing.languages.en.testLibrary;assert.throws(()=>validateBackup(missing),/Incomplete/);
 const corrupt=structuredClone(backup);corrupt.languages.en.progress.assessmentDrafts.assessment.revision++;assert.throws(()=>validateBackup(corrupt),/draft/);
 kv.set('language-trainer-pending-generation-v1-en','{}');await assert.rejects(restoreBackup(backup,'all',1,()=>calls++),/pending AI generation/);assert.equal(calls,0);assert.deepEqual(dbs,previous);
});
const demoMedal={kind:'standard',earnedAt:stamp,testId:'demo-standard',revision:1};
const demoWord={id:'w',term:'resilient',tags:['demo'],partOfSpeech:'adjective',questions:[],medals:[demoMedal]};
test('append skips duplicate terms, resolves ID collisions and leaves existing words untouched',()=>{
 const result=mergeBackupWords([word],[{...word,id:'other',term:' RELUCTANT ',medals:[demoMedal]},demoWord]);
 assert.equal(result.added,1);assert.equal(result.skipped,1);assert.deepEqual(result.words,[word,{...demoWord,id:'w-import'}]);
});
test('dictionary-only import preserves all other data and is safe to repeat',async()=>{
 const {dbs,kv}=environment();const backup=await createBackup();backup.languages.en.words=[demoWord,{...word,id:'duplicate'}];
 const previous=structuredClone(dbs),raw=structuredClone(kv);let before;
 assert.deepEqual(await appendBackupWords(backup,'en',1,b=>{before=b;}),{added:1,skipped:1});
 assert.deepEqual(before.languages.en.words,[word]);
 previous.get(STUDY_DATABASES.en).dictionary.set('current',{words:[word,{...demoWord,id:'w-import'}]});
 assert.deepEqual(dbs,previous);assert.deepEqual(kv,raw);
 assert.deepEqual(await appendBackupWords(backup,'en',1,noWrite),{added:0,skipped:2});assert.deepEqual(dbs,previous);
});
test('dictionary-only import merges with changes made after the backup snapshot', async () => {
 const {dbs} = environment();
 const backup = await createBackup();
 const concurrent = {...demoWord,id:'another-tab',intendedMeaning:'Meaning saved in another tab'};
 const fresh = {...word,id:'fresh',term:'patient'};
 backup.languages.en.words = [demoWord,fresh];

 const result = await appendBackupWords(backup,'en',1,before => {
   assert.deepEqual(before.languages.en.words,[word]);
   dbs.get(STUDY_DATABASES.en).dictionary.set('current',{words:[concurrent],metadata:'keep'});
 });

 assert.deepEqual(result,{added:1,skipped:1});
 assert.deepEqual(dbs.get(STUDY_DATABASES.en).dictionary.get('current'),{
   words:[concurrent,fresh],metadata:'keep'
 });
});
test('dictionary-only import rolls back on second database failure and respects the generation guard',async()=>{
 const {dbs,kv,failDb}=environment();const backup=await createBackup();backup.languages.en.words=[demoWord];backup.languages.de.words=[{...demoWord,id:'de-demo',term:'Geduld'}];
 const previous=structuredClone(dbs),raw=structuredClone(kv);failDb(STUDY_DATABASES.en);
 await assert.rejects(appendBackupWords(backup,'all',1,noWrite),/db failure/);assert.deepEqual(dbs,previous);assert.deepEqual(kv,raw);
 kv.set('language-trainer-pending-generation-v1-en','{}');await assert.rejects(appendBackupWords(backup,'en',1,noWrite),/pending AI generation/);assert.deepEqual(dbs,previous);
});
test('dictionary-only rollback removes unchanged additions and preserves concurrent edits', async () => {
 const {dbs,failDb} = environment();
 const backup = await createBackup();
 const [original] = backup.languages.de.words;
 const imported = {...word,id:'de-imported',term:'Geduld'};
 const unchanged = {...word,id:'de-unchanged',term:'Wasser'};
 const edited = {...imported,tags:['saved in another tab']};
 const concurrent = {...word,id:'de-concurrent',term:'Vertrauen'};
 backup.languages.de.words = [imported,unchanged];
 backup.languages.en.words = [demoWord];
 failDb(STUDY_DATABASES.en,() => {
   dbs.get(STUDY_DATABASES.de).dictionary.set('current',{
     words:[original,edited,unchanged,concurrent],metadata:'keep'
   });
 });

 await assert.rejects(appendBackupWords(backup,'all',1,noWrite),/db failure/);
 assert.deepEqual(dbs.get(STUDY_DATABASES.de).dictionary.get('current'),{
   words:[original,edited,concurrent],metadata:'keep'
 });
});
test('partial learning/settings imports leave the other language and global settings intact',async()=>{
 const {kv}=environment();const data=await createBackup(),settings=createSettingsBackup();data.languages.de.words=[];data.languages.en.words=[];settings.global.palette='rose';settings.languages.de.audio={answer:true};settings.languages.en.audio={answer:true};
 await restoreBackup(data,'de',1,noWrite);await restoreSettingsBackup(settings,'de',noWrite);const restored=await createBackup();assert.equal(restored.languages.de.words.length,0);assert.equal(restored.languages.en.words.length,1);assert.equal(kv.get('language-trainer-palette-v1'),'forest');assert.equal(kv.get('language-trainer-audio-settings-v1-en'),JSON.stringify({answer:false,effects:35}));assert.equal(kv.get(checkpointKey),JSON.stringify(checkpoint));
});
test('legacy v1 data import clears only replaced language checkpoints; backup callback failure writes nothing',async()=>{
 const {dbs,kv}=environment();const previous=structuredClone(dbs),raw=structuredClone(kv);const legacy={format:'language-trainer-data',version:1,exportedAt:stamp,languages:{de:{words:[],testHistory:[]},en:{words:[],testHistory:[]}}};
 await assert.rejects(restoreBackup(legacy,'en',1,()=>{throw Error('download failed');}),/download failed/);assert.deepEqual(dbs,previous);assert.deepEqual(kv,raw);
 await restoreBackup(legacy,'en',1,noWrite);assert.equal(kv.has(checkpointKey),false);assert.equal(kv.has(draftKey),false);assert.equal(kv.get('language-trainer-palette-v1'),'forest');
});

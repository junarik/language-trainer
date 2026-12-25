import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AI_MAX_WORDS, makeAIRequest, makeAIQueue, parseAIExercises } from '../src/services/aiTraining.js';
import { makeManualTrainingRequest } from '../src/services/manualTrainingWords.js';
import { readPresets,presetRequestOptions } from '../src/services/trainingPresets.js';
import { validIllustrationPhoto } from '../src/services/visualClue.js';
import { validIllustrationSvg, svgIllustrationPhoto } from '../src/services/svgIllustration.js';
import { generateVisualClue,validateVisualRequest,VISUAL_BATCH_SIZE } from '../server/chatgpt/visualClue.js';
import { validTestQueue,planSavedAttempt } from '../src/services/savedAITests.js';
import { newLibraryTest,validLibrary,editQuestion,migrateLibrary,goldRequest } from '../src/services/aiTestLibrary.js';
import { validCheckpoint,makeHistoryRecord,writeCheckpoint,readCheckpoints } from '../src/services/aiSessionProgress.js';
import { validateBackup } from '../src/services/backup.js';
import { questionPhotos } from '../src/services/questionTypes.js';
import { persistPendingGeneration,readPendingGeneration } from '../src/services/generationManager.js';
import { createGenerationJobs } from '../server/chatgpt/generationJobs.js';
const legacyPhoto = 'data:image/webp;base64,UklGRjQAAABXRUJQVlA4ICgAAABwAQCdASoCAAIAAUAmJaACdAFAAAD+5zBtlolA/+YJ/7/f9/vJcAAA';
const root = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">';
const svg = root + '<rect width="320" height="240" fill="#def"/><g transform="translate(10 5)"><circle cx="80" cy="90" r="18" fill="#a76"/><path d="M80 108L80 150 L110 170" stroke="#345" stroke-width="5" fill="none"/></g></svg>';
const photo = svgIllustrationPhoto(svg);
const id='visual-clue-test-1234';
const date='2026-12-10T12:00:00.000Z';
const words=[{id:'a',term:'reluctant',intendedMeaning:'unwilling'},{id:'b',term:'fragile'}];
const req = (list=words,language='en') => makeManualTrainingRequest(list,{...presetRequestOptions('illustration',{}),language,requestId:id},new Date(date),()=>0);
const plan = r => ({format:'language-trainer-ai-exercises',version:2,requestId:r.requestId,language:r.language,type:r.type,answerMode:r.answerMode,questions:r.words.map((w, i)=>({wordId:w.id,mechanic:(r.allowedAnswers[i % r.allowedAnswers.length].mode),questionType:'illustration',prompt:'Which word matches the illustration?',expectedAnswer:w.term,acceptedAlternatives:[],distractors:['eager','evident','reliable'],explanation:'Feedback about the meaning.',svg}))});
function generateTextFor(request, seen = []) {
  return async prompt => {
    assert.match(prompt,/VISUAL CLUE/);
    const input=JSON.parse(prompt.split(/\[\d+\. INPUT DATA\]\s*/).at(-1));
    seen.push(input.words.map(w=>w.id));
    return JSON.stringify(plan({...request,words:input.words}).questions);
  };
}
const signal=()=>new AbortController().signal;
function memory() { const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}; }
const many = n => Array.from({length:n},(_,i)=>({id:String(i),term:`word-${i}`}));

test('Visual Clue is a fixed illustration-only, four-option mode using the normal 100-word limit',()=>{
  const r=req();assert.deepEqual(r.allowedQuestionTypes,['illustration']);assert.equal(r.type,'illustration');assert.ok(r.words.every(w=>!Object.hasOwn(w,'mechanic')&&!Object.hasOwn(w,'choiceCount')));
  assert.equal(readPresets(memory()).illustration.type,'illustration');
  assert.equal(presetRequestOptions('illustration',{count:100}).count,AI_MAX_WORDS);
  assert.equal(req(many(100)).words.length,100);
  assert.throws(()=>req(many(101)));
  assert.deepEqual(makeAIRequest(words,{language:'en',type:'mixed',allowedQuestionTypes:['gap','illustration'],count:2,period:'all',requestId:id}).allowedQuestionTypes,['gap','illustration']);
  assert.throws(()=>validateVisualRequest({...r,answerMode:'mixed'},id));
  assert.equal(validateVisualRequest(req(many(100)),id).words.length,100);
  assert.deepEqual(r.allowedAnswers,[{mode:'standard',conditions:{choiceCount:4}}]);
  assert.throws(()=>validateVisualRequest({...r,allowedAnswers:[{mode:'standard',conditions:{choiceCount:5}}]},id));
  const legacy={...r,allowedAnswers:['standard'],words:r.words.map(w=>({...w,choiceCount:4}))};
  assert.equal(validateVisualRequest(legacy,id),legacy);
});

test('SVG accepts richer artwork, Unicode and large illustrations while rejecting active content',()=>{
  assert.ok(validIllustrationSvg(svg));assert.ok(photo);assert.ok(validIllustrationPhoto(photo));assert.ok(validIllustrationPhoto(legacyPhoto));
  const rich = '<svg width="100%"><defs><linearGradient id="g"><stop offset="0%" stop-color="red"/></linearGradient></defs><style>rect{fill:url(#g)}</style><!-- art --><rect width="100%" height="100%" style="stroke:blue"/><text>Größe &amp; café</text><use href="#g"/>' + ' '.repeat(7000) + '</svg>';
  assert.ok(validIllustrationSvg(rich));
  const richPhoto = svgIllustrationPhoto(rich);
  assert.ok(validIllustrationPhoto(richPhoto));
  assert.match(new TextDecoder().decode(Uint8Array.from(atob(richPhoto.split(',')[1]), c=>c.charCodeAt(0))), /Größe &amp; café/);
  const attacks=['<script>alert(1)</script>','<image href="https://example.com/a.png"/>','<foreignObject/>','<animate attributeName="x"/>','<rect onload="alert(1)"/>','<rect fill="url(https://example.com)"/>','<style>@import "https://example.com/a.css";</style>','<rect width="10" width="20"/>','<g><rect/></svg>'];
  for(const attack of attacks) {
    const bad=root+attack+'</svg>';
    assert.equal(validIllustrationSvg(bad),false,bad);
    assert.equal(validIllustrationPhoto('data:image/svg+xml;base64,'+btoa(bad)),false,bad);
  }
  for(const bad of ['<!DOCTYPE svg>'+svg,svg+svg,'https://example.com/a.svg']) assert.equal(validIllustrationSvg(bad),false);
  for(const bad of ['https://example.com/a.webp','data:image/svg+xml;base64,abc','data:image/webp;base64,AAAA','data:image/webp;base64,'+'A'.repeat(240000)]) assert.equal(validIllustrationPhoto(bad),false);
});

test('model SVG is required and validated, manual import accepts it, nonvisual responses reject it',async()=>{
  const r=req(), p=plan(r);const raw=JSON.stringify(p);
  assert.equal(parseAIExercises(raw,r,{requireSvg:true})[0].photo,photo);
  assert.equal(makeAIQueue(r,raw)[0].q.photo,photo);
  for (const modify of [p=>delete p.questions[0].svg,p=>p.questions[0].questionType='gap',p=>p.questions[0].photo=legacyPhoto,p=>{delete p.questions[0].svg;p.questions[0].photo=legacyPhoto;},p=>p.questions[0].svg='<svg/>',p=>p.questions.pop(),p=>p.questions[1].wordId=p.questions[0].wordId]) {
    const bad=structuredClone(p);modify(bad);
    await assert.rejects(generateVisualClue(r,'model','profile',signal(),{generateText:async()=>JSON.stringify(bad)}));
  }
  const normal=makeAIRequest(words,{language:'en',type:'definition',count:2,period:'all',requestId:id},new Date(date),()=>0);
  const wrong=plan(normal);for (const q of wrong.questions) q.questionType='definition';
  assert.throws(()=>parseAIExercises(JSON.stringify(wrong),normal),/Unexpected illustration/);
});

test('generated SVG is stored as a validated image, replayed, edited and included in history and backups',async()=>{
  const r=req(), p=plan(r);p.questions.reverse();p.questions[0].prompt='Leaking prompt with the answer';
  const result=await generateVisualClue(r,'model','profile',signal(),{generateText:async()=>JSON.stringify(p)});
  const queue=makeAIQueue(r,result);assert.deepEqual(queue.map(w=>w.id),r.words.map(w=>w.id));
  assert.ok(queue.every(w=>w.q.type==='photo'&&w.q.photo===photo&&w.q.prompt==='Which word matches the illustration?'&&!Object.hasOwn(w.q,'svg')));
  assert.equal(validTestQueue(queue),true);assert.equal(validTestQueue(queue.map(w=>({...w,q:{...w.q,photo:'https://example.com'}}))),false);
  assert.deepEqual(questionPhotos(queue[0].q),[photo]);
  const test=newLibraryTest({version:1,id,language:'en',queue},date);assert.ok(validLibrary([test],'en'));
  const edited=editQuestion(test,0,{prompt:'Which word fits?',expectedAnswer:queue[0].term,alternatives:[],distractors:queue[0].q.distractors,note:'Updated feedback.'});
  assert.equal(edited[0].q.photo,photo);assert.equal(edited[0].q.prompt,'Which word fits?');
  const cp={version:1,id:'attempt-1',testId:id,language:'en',startedAt:date,durationMs:1000,originalQueue:queue,queue,answers:[],delaySeconds:0};
  assert.ok(validCheckpoint(cp,'en'));const storage=memory();writeCheckpoint(storage,'en',cp);assert.deepEqual(readCheckpoints(storage,'en'),[cp]);
  const answers=queue.map(w=>({term:w.term,type:'photo',prompt:w.q.prompt,accepted:w.q.answers,answer:w.q.answers[0],ok:true,verdict:'exact',photos:questionPhotos(w.q)}));
  const record=makeHistoryRecord({...cp,answers},date);
  assert.equal(planSavedAttempt([],[],record,'en',[test]).unlocked,false);assert.equal(migrateLibrary([test],[record],'en')[0].gold,undefined);assert.throws(()=>goldRequest({...test,gold:{unlockedAt:date}},id));
  const backup={format:'language-trainer-data',version:1,exportedAt:date,languages:{de:{words:[],testHistory:[]},en:{words:[],testHistory:[record],testLibrary:[test]}}};
  const restored=validateBackup(JSON.parse(JSON.stringify(backup))).languages.en;
  assert.equal(restored.testLibrary[0].queue[0].q.photo,photo);
  assert.deepEqual(restored.testHistory[0].answers[0].photos,[photo]);
  const old=structuredClone(backup);old.languages.en.testLibrary[0].queue.forEach(w=>w.q.photo=legacyPhoto);assert.ok(validateBackup(old));
  const bad=structuredClone(backup);bad.languages.en.testHistory[0].answers[0].photos=['data:image/svg+xml;base64,'+btoa(root+'<script/>'+ '</svg>')];assert.throws(()=>validateBackup(bad));
});

test('all 100 words generated in batches, preserving order and German neutral instruction',async()=>{
  const r=req(many(100),'de'), seen=[];
  const result=await generateVisualClue(r,'model','profile',signal(),{generateText:generateTextFor(r,seen)});
  assert.equal(seen.length,Math.ceil(100/VISUAL_BATCH_SIZE));assert.deepEqual(seen.flat(),r.words.map(w=>w.id));
  assert.ok(Array.isArray(JSON.parse(result)));
  const queue=makeAIQueue(r,result);assert.equal(queue.length,100);assert.ok(queue.every(w=>w.q.prompt==='Welches Wort passt zur Illustration?'));
});

test('cancellation stops subsequent text batches and invalid later batch prevents any complete result',async()=>{
  const r=req(many(VISUAL_BATCH_SIZE+1));const controller=new AbortController();let calls=0;
  const text=generateTextFor(r);
  await assert.rejects(generateVisualClue(r,'model','profile',controller.signal,{generateText:async prompt=>{calls++;const raw=await text(prompt);controller.abort();return raw;}}),{name:'AbortError'});assert.equal(calls,1);
  calls=0;await assert.rejects(generateVisualClue(r,'model','profile',signal(),{generateText:async prompt=>++calls===1?text(prompt):'{}'}));assert.equal(calls,2);
});

test('visual job survives polling disconnection and duplicate submissions without more text requests',async()=>{
  let calls=0;const r=req();const text=generateTextFor(r);
  const jobs=createGenerationJobs((p,m,a,s,r)=>generateVisualClue(r,m,a,s,{generateText:async prompt=>{calls++;return text(prompt);}}));
  const job={id,presetId:'illustration',request:r};const storage=memory();persistPendingGeneration(job,storage);assert.deepEqual(readPendingGeneration('en',storage),job);
  jobs.start({id,visualRequest:job.request});jobs.start({id,visualRequest:job.request});await new Promise(r=>setImmediate(r));
  const result=jobs.status(id);assert.equal(result.phase,'ready');assert.equal(calls,1);assert.equal(makeAIQueue(job.request,result.text).length,2);
});

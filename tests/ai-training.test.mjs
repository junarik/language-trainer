import test from 'node:test';
import assert from 'node:assert/strict';
import { textualWord, eligibleAIWords, randomAIWords, makeAIRequest, buildAIPrompt, parseAIExercises, isAIAnswerCorrect } from '../src/services/aiTraining.js';
const now = new Date(2026, 11, 9, 20);
const words = [
  { id: 'a', term: 'abbauen', partOfSpeech: 'verb', createdAt: new Date(2026,11,9,10).toISOString(), tags: ['Sport'], extraInfo: 'abbauen – baute ab – abgebaut', questions: [{type:'gap',prompt:'Wir müssen Stress ___.',answers:['abbauen','abzubauen'],correctAlternatives:['abzubauen'],distractors:['aufbauen'],note:'Infinitiv',answerFormPreset:'infinitive',answerHint:'Custom hint',enabled:false,photo:'data:image/png;base64,SECRET', video:'SECRET_VIDEO',components:[{type:'photo',prompt:'Sport treiben',photo:'SECRET_PHOTO'},{type:'definition',prompt:'verringern'}]}]},
  { id: 'b', term: 'die Entscheidung', partOfSpeech: 'noun', createdAt: new Date(2026,11,7,10).toISOString(), questions: [] },
  { id: 'c', term: 'sorgfältig', partOfSpeech: 'adjective', createdAt: new Date(2026,11,1,10).toISOString(), questions: [] },
  { id: 'd', term: 'alt', createdAt: null, questions: [] },
  { id: 'e', term: 'neu', partOfSpeech: 'adjective', createdAt: new Date(2026,11,10).toISOString(), questions: [] }
];
const request = (type='gap', list=words, language='de') => makeAIRequest(list,{language,type,parts:[],period:'all',count:list.length,requestId:'test-123'},now,()=>0);
const response = r => ({format:'language-trainer-ai-exercises',version:1,requestId:r.requestId,language:r.language,type:r.type,questions:r.words.map(w=>({wordId:w.id,prompt:r.type==='gap'?'Das ist ___.':'Eine kurze Erklärung.',expectedAnswer:r.type==='definition'?w.definitionAnswer:w.term,acceptedAlternatives:[],explanation:'Eine Erklärung.'}))});
const parse = (r, value=response(r)) => parseAIExercises(JSON.stringify(value),r);
test('today, Monday week, month and unknown date filters',()=>{
  assert.deepEqual(eligibleAIWords(words,{period:'today'},now).map(w=>w.id),['a']);
  assert.deepEqual(eligibleAIWords(words,{period:'week'},now).map(w=>w.id),['a','b']);
  assert.deepEqual(eligibleAIWords(words,{period:'month'},now).map(w=>w.id),['a','b','c']);
  assert.equal(eligibleAIWords(words,{period:'all'},now).length,5);
});
test('multi-part-of-speech and unspecified filters',()=>{
  assert.deepEqual(eligibleAIWords(words,{parts:['verb','noun']},now).map(w=>w.id),['a','b']);
  assert.deepEqual(eligibleAIWords(words,{parts:['']},now).map(w=>w.id),['d']);
});
test('duplicate IDs and terms cannot appear twice',()=>assert.equal(eligibleAIWords([...words,{...words[0],id:'another'}, {...words[1],term:'another'}],{},now).length,5));
test('random sampling is nonmutating and clamps to available words',()=>{
  const sample=randomAIWords(words,100,()=>0.8);assert.equal(new Set(sample.map(w=>w.id)).size,5);assert.equal(words[0].id,'a');assert.equal(randomAIWords(words,2,()=>0.8).length,2);
});
test('invalid count and empty selection rejected',()=>{for(const n of [0,101,2.1,NaN])assert.throws(()=>randomAIWords(words,n));assert.throws(()=>request('gap',[]));});
test('text-only context includes old questions and all text components, never photo/video data',()=>{
  const w=textualWord(words[0],'de');const s=JSON.stringify(w);for(const v of ['Sport treiben','verringern','Custom hint','abzubauen','aufbauen','abbauen – baute ab – abgebaut','Infinitiv'])assert.ok(s.includes(v));assert.equal(w.questions[0].enabled,false);assert.ok(!s.includes('SECRET'));assert.ok(!s.includes('base64'));assert.ok(!Object.hasOwn(w.questions[0],'photo'));
});
test('legacy photo context and fallback effective answer',()=>{const w=textualWord({id:'z',term:'Haus',questions:[{type:'gap',prompt:'Ein ___.',secondaryType:'photo',secondaryPrompt:'ein Gebäude',photo:'SECRET'}]},'de');assert.deepEqual(w.questions[0].effectiveAnswers,['Haus']);assert.deepEqual(w.questions[0].components,[{type:'photo',prompt:'ein Gebäude'}]);});
test('embedded media data URL in textual field excluded',()=>assert.ok(!textualWord({id:'z',term:'Haus',extraInfo:'foo data:image/png;base64,SECRET'},'de').extraInfo.includes('SECRET')));
test('prompts contain only selected words and type-specific instructions',()=>{const r=makeAIRequest(words,{language:'de',type:'gap',parts:['verb'],period:'all',count:10,requestId:'r'},now,()=>0);const p=buildAIPrompt(r);assert.match(p,/one blank/);assert.match(p,/abbauen/);assert.doesNotMatch(p,/die Entscheidung|SECRET/);assert.match(buildAIPrompt(request('definition')),/definitionAnswer/);});
test('valid gap and definition import in original selection order',()=>{for(const type of ['gap','definition']){const r=request(type), res=response(r);res.questions.reverse();assert.deepEqual(parse(r,res).map(q=>q.wordId),r.words.map(w=>w.id));}});
test('raw and fenced JSON accepted',()=>{const r=request();assert.equal(parseAIExercises('```json\n'+JSON.stringify(response(r))+'\n```',r).length,5);assert.throws(()=>parseAIExercises('not JSON',r));});
test('wrong request, language, type or version rejected',()=>{const r=request();for(const [k,v] of [['requestId','stale'],['language','en'],['type','definition'],['version',2]])assert.throws(()=>parse(r,{...response(r),[k]:v}));});
test('wrong count, duplicate IDs and unknown IDs rejected',()=>{const r=request();const a=response(r);a.questions.pop();assert.throws(()=>parse(r,a));const b=response(r);b.questions[1].wordId=b.questions[0].wordId;assert.throws(()=>parse(r,b));const c=response(r);c.questions[0].wordId='unknown';assert.throws(()=>parse(r,c));});
test('invalid gap shape, missing text, extra payload rejected',()=>{const r=request();for(const prompt of ['none','___ und ___','____','__']){const x=response(r);x.questions[0].prompt=prompt;assert.throws(()=>parse(r,x));}const y=response(r);y.questions[0].photo='data:image/png;base64,A';assert.throws(()=>parse(r,y));const z=response(r);z.questions[0].expectedAnswer='';assert.throws(()=>parse(r,z));});
test('definition canonical answer and no article for English nouns',()=>{const r=request('definition',[{id:'a',term:'the house',partOfSpeech:'noun'}],'en');assert.equal(r.words[0].definitionAnswer,'house');assert.equal(parse(r)[0].expectedAnswer,'house');const x=response(r);x.questions[0].expectedAnswer='the house';assert.throws(()=>parse(r,x));const y=response(r);y.questions[0].acceptedAlternatives=['a house'];assert.throws(()=>parse(r,y));});
test('strict case, Unicode normalization and genuine supplied alternatives',()=>{const q={expectedAnswer:'Äpfel',acceptedAlternatives:['die Äpfel']};assert.ok(isAIAnswerCorrect(q,' A\u0308pfel '));assert.ok(isAIAnswerCorrect(q,'die   Äpfel'));assert.ok(!isAIAnswerCorrect(q,'äpfel'));assert.ok(!isAIAnswerCorrect(q,'Apfel'));});
test('oversize JSON and unsupported extra fields rejected',()=>{const r=request();assert.throws(()=>parseAIExercises('x'.repeat(2*1024*1024+1),r));assert.throws(()=>parse(r,{...response(r),extra:true}));});

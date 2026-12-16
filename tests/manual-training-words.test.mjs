import { sampleAnswerTiles } from './fixtures/answer-tiles.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseManualTrainingWords, makeManualTrainingRequest } from '../src/services/manualTrainingWords.js';
import { readPresets, presetRequestOptions, TRAINING_PRESETS } from '../src/services/trainingPresets.js';
import { AI_MAX_WORDS, buildAIPrompt, makeAIQueue, parseAIExercises } from '../src/services/aiTraining.js';
import { readFileSync } from 'node:fs';

const now = new Date('2026-12-10T12:00:00Z');

test('pasted lists preserve articles, phrases, umlauts and punctuation and ignore empty lines, bullets and duplicates', () => {
  const words = parseManualTrainingWords('  \r\n1. die Voraussetzung\r\n- in Betracht ziehen\n• berücksichtigen\n  berücksichtigen  \n2) sich Mühe geben\n* well-known\n  in   Betracht ziehen\n  Cafe\u0301\nCafé\n');
  assert.deepEqual(words.map(w => w.term), ['die Voraussetzung','in Betracht ziehen','berücksichtigen','sich Mühe geben','well-known','Café']);
  assert.equal(new Set(words.map(w=>w.id)).size,words.length);
  assert.ok(words.every(w=>Object.keys(w).sort().join(',')==='id,term'));
});
test('empty and invalid lists cannot generate; exactly 100 unique terms are supported without truncation', () => {
  assert.deepEqual(parseManualTrainingWords('  \n\t'), []);
  assert.throws(()=>makeManualTrainingRequest([],{}), /at least one/);
  const input = Array.from({length:AI_MAX_WORDS},(_,i)=>`word-${i}`).join('\n');
  assert.equal(parseManualTrainingWords(input).length,AI_MAX_WORDS);
  assert.throws(()=>parseManualTrainingWords(input+'\nextra'),/no more than 100/);
  assert.throws(()=>parseManualTrainingWords('x'.repeat(301)),/plain text/);
  assert.throws(()=>parseManualTrainingWords('data:image/png;base64,abc'),/plain text/);
});
test('all available presets use every explicit word, independently of dictionary count, dates and parts-of-speech filters',()=>{
  const presets=readPresets({getItem:()=>null});
  for(const language of ['en','de']) for(const preset of TRAINING_PRESETS.filter(p=>p.available)) {
    const words=parseManualTrainingWords(language==='de'?'die Voraussetzung\nin Betracht ziehen\nberücksichtigen':'the house\ntake into account\novercome');
    const options=presetRequestOptions(preset.id,{...presets[preset.id],count:1,period:'today',choiceMin:8,choiceMax:10},['verb']);
    const request=makeManualTrainingRequest(words,{...options,language,requestId:`${language}-${preset.id}`},now,()=>0);
    assert.deepEqual(request.words.map(w=>w.term),words.map(w=>w.term));
    assert.equal(request.answerMode,options.answerMode);
    assert.equal(request.language,language);
    assert.ok(request.words.every(w=>!Object.hasOwn(w,'choiceCount')));
    assert.deepEqual(request.allowedAnswers.find(entry => entry.mode === 'standard')?.conditions, request.allowedAnswers.some(entry => entry.mode === 'standard') ? {choiceCount:4} : undefined);
    assert.match(buildAIPrompt(request),/most common and practically useful meaning/);
    assert.doesNotMatch(buildAIPrompt(request),/infer its part of speech/);
    assert.ok(request.words.every(w=>!Object.hasOwn(w,'questions')));
  }
});
test('manual requests can use the existing response validator and session queue without dictionary entries',()=>{
  const words=parseManualTrainingWords('in Betracht ziehen\nberücksichtigen');
  const request=makeManualTrainingRequest(words,{language:'de',type:'gap',answerMode:'mixed',choiceMin:4,choiceMax:4,requestId:'new-list'},now,()=>0);
  const raw=JSON.stringify({format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language:request.language,type:request.type,answerMode:request.answerMode,questions:request.words.map((w, i)=>({wordId:w.id,mechanic:(request.allowedAnswers[i % request.allowedAnswers.length].mode),prompt:'Wir müssen das ___.',expectedAnswer:w.term,...((request.allowedAnswers[i % request.allowedAnswers.length].mode)==='tiles'?{tiles:sampleAnswerTiles(w.term)}:{}),acceptedAlternatives:[],distractors:(request.allowedAnswers[i % request.allowedAnswers.length].mode)==='standard'?['verwerfen','ignorieren','vergessen']:[],explanation:'A sample response for structural validation.'}))});
  assert.equal(parseAIExercises(raw,request).length,2);
  assert.deepEqual(makeAIQueue(request,raw).map(w=>w.term),words.map(w=>w.term));
  assert.ok(makeAIQueue(request,raw).every(w=>w.q.aiQuestion));
  assert.ok(words.every(w=>!Object.hasOwn(w,'questions')));
});
test('source chooser is shared by the preset grid and both generation paths use the same request',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const page=read('src/pages/AITraining.jsx');
  const grid=read('src/components/training/TrainingPresetGrid.jsx');
  assert.match(page,/manual \? makeManualTrainingRequest\(manualInput.words, options\) : makeDictionaryTrainingRequest\(data.words, options\)/);
  assert.match(page,/startGenerationJob\(job.id,buildAIPrompt\(next\)/);
  assert.match(page,/manualCount=\{manual \? manualInput.words.length : null\}/);
  assert.match(grid,/manualCount \?\? presetAvailability/);
  assert.match(grid,/\{children\}[\s\S]*training-preset-grid/);
});

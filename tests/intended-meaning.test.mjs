import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseManualTrainingWords, makeManualTrainingRequest } from '../src/services/manualTrainingWords.js';
import { writeManualWordRow, readManualWordRow, insertManualWordRow, removeManualWordRow, pasteManualWordRows } from '../src/services/manualWordRows.js';
import { makeAIRequest, makeDictionaryTrainingRequest, buildAIPrompt, makeAIQueue } from '../src/services/aiTraining.js';
import { mergeExtractedWords } from '../src/services/wordImageImport.js';
import { editQuestion, goldRequest } from '../src/services/aiTestLibrary.js';
import { awardWordMedals } from '../src/services/goldMastery.js';
import { validTestQueue } from '../src/services/savedAITests.js';
import { validateBackup } from '../src/services/backup.js';
const opts = {language:'en',type:'definition',answerMode:'typed',requestId:'sense',count:1,period:'all'};
const now = new Date('2026-12-10T12:00:00Z');
const input = request => JSON.parse(buildAIPrompt(request).split('[12. INPUT DATA]\n\n')[1]);
const saved = {id:'a',term:'charge',partOfSpeech:'verb',tags:[],questions:[{type:'definition',prompt:'To ask someone to pay.',answers:['charge'],note:''}]};

test('meaning follows its own row through insert/remove/paste, optional context is not a term', () => {
  const row=writeManualWordRow('charge','звинувачувати');
  assert.deepEqual(readManualWordRow(row),{term:'charge',meaning:'звинувачувати',expanded:true});
  const draft=insertManualWordRow('run\n'+row,0).draft;
  assert.equal(parseManualTrainingWords(draft)[1].intendedMeaning,'звинувачувати');
  assert.equal(removeManualWordRow(draft,0).draft,'\n'+row);
  assert.equal(parseManualTrainingWords(pasteManualWordRows(draft,0,'one\ntwo',0,3).draft)[2].intendedMeaning,'звинувачувати');
  assert.equal(parseManualTrainingWords(pasteManualWordRows(row,0,'\nrun',6,6).draft)[0].intendedMeaning,'звинувачувати');
  assert.equal(parseManualTrainingWords('charge\n'+row)[0].intendedMeaning,'звинувачувати');
  assert.throws(()=>parseManualTrainingWords(row+'\ncharge\tto pay'),/one intended meaning/);
  assert.throws(()=>parseManualTrainingWords('charge\tdata:abc'),/plain text/);
  assert.throws(()=>parseManualTrainingWords('\tto pay'),/each intended meaning/);
  const imported = mergeExtractedWords(row, JSON.stringify(['charge','run','take\tinto account']));
  assert.equal(parseManualTrainingWords(imported.draft)[0].intendedMeaning,'звинувачувати');
  assert.deepEqual(parseManualTrainingWords(imported.draft).map(w=>w.term),['charge','run','take into account']);
});
test('manual vocabulary ignores saved dictionary context even when a matching record exists', () => {
  const legacy = {...saved, intendedMeaning:'OLD_SAVED_MEANING', extraInfo:'OLD_NOTE', tags:['OLD_TAG']};
  const original = structuredClone(legacy);
  for (const language of ['en','de']) for (const answerMode of ['typed','standard','tiles','mixed']) {
    const options = {...opts,language,answerMode};
    const explicit = makeManualTrainingRequest(parseManualTrainingWords('charge\tзвинувачувати'),{...options,dictionaryWords:[legacy]},now,()=>0);
    assert.equal(input(explicit).words[0].intendedMeaning,'звинувачувати');
    const manual = makeManualTrainingRequest(parseManualTrainingWords('charge'),{...options,dictionaryWords:[legacy]},now,()=>0);
    const plain = makeManualTrainingRequest(parseManualTrainingWords('charge'),options,now,()=>0);
    assert.deepEqual(manual,plain);
    assert.deepEqual(input(manual),input(plain));
    assert.ok(!Object.hasOwn(input(manual).words[0],'intendedMeaning'));
    assert.doesNotMatch(buildAIPrompt(explicit),/OLD_|senseExamples|To ask someone to pay/);
    assert.doesNotMatch(buildAIPrompt(manual),/OLD_|senseExamples|To ask someone to pay/);
  }
  assert.deepEqual(legacy,original);
});
test('dictionary selection uses only target terms; dates and parts of speech remain local filters', () => {
  const legacy = {...saved, createdAt:now.toISOString(), intendedMeaning:'OLD_SAVED_MEANING', extraInfo:'OLD_NOTE', tags:['OLD_TAG']};
  const words = [legacy, {...legacy,id:'b',term:'house',partOfSpeech:'noun'}, {...legacy,id:'c',term:'run',createdAt:'2020-01-01'}];
  const original = structuredClone(words);
  for (const language of ['en','de']) for (const answerMode of ['typed','standard','tiles','mixed']) {
    const options = {...opts,language,answerMode,count:3,parts:['verb'],period:'today'};
    const request = makeDictionaryTrainingRequest(words,options,now,()=>0);
    const bare = makeAIRequest([{id:legacy.id,term:legacy.term}],{...options,parts:[],period:'all'},now,()=>0);
    assert.deepEqual(request,bare);
    assert.equal(input(request).words.length,1);
    assert.doesNotMatch(buildAIPrompt(request),/OLD_|senseExamples|To ask someone to pay/);
  }
  assert.deepEqual(words,original);
});
test('the prompt allowlist also excludes stale sense examples in old request objects', () => {
  const request = makeManualTrainingRequest(parseManualTrainingWords('charge'),opts,now,()=>0);
  const legacy = {...request,words:request.words.map(w=>({...w,senseExamples:saved.questions}))};
  assert.deepEqual(input(legacy),input(request));
  const prompt = buildAIPrompt(legacy);
  const meaning = prompt.split('[02. WORD MEANING & USAGE]')[1].split('[03. INPUT STRUCTURE]')[0];
  assert.match(meaning,/Use the meaning specified by the learner\. Otherwise, prioritize the most common and practically useful meaning of the word or expression\./);
  assert.match(prompt.split('[04. WORD PROPERTIES]')[1].split('[05. QUESTION TYPE SELECTION]')[0],/words\[\]\.intendedMeaning is optional learner-supplied meaning or context/);
  assert.doesNotMatch(meaning,/senseExamples|dictionary/i);
  assert.doesNotMatch(prompt,/senseExamples|To ask someone to pay/);
});
test('queue, Gold, manual edits, dictionary promotion and backup preserve the explicit meaning', () => {
  const request = makeManualTrainingRequest(parseManualTrainingWords('charge\tto accuse'),opts,now,()=>0);
  const raw = JSON.stringify({format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language:request.language,type:request.type,answerMode:request.answerMode,questions:[{wordId:request.words[0].id,mechanic:'typed',prompt:'To formally accuse someone of a crime.',expectedAnswer:'charge',acceptedAlternatives:[],distractors:[],explanation:'To accuse formally.'}]});
  const queue=makeAIQueue(request,raw);
  assert.equal(queue[0].intendedMeaning,'to accuse');
  assert.ok(validTestQueue(queue));
  const savedTest={id:'test',language:'en',queue,gold:{unlockedAt:now.toISOString()}};
  assert.equal(goldRequest(savedTest,'gold').words[0].intendedMeaning,'to accuse');
  assert.equal(editQuestion(savedTest,0,{prompt:'To accuse someone formally.', expectedAnswer:'charge', alternatives:[], distractors:[], note:'A legal meaning.'})[0].intendedMeaning,'to accuse');
  const awarded=awardWordMedals([],savedTest,now.toISOString());
  assert.equal(awarded.words[0].intendedMeaning,'to accuse');
  const preserved=awardWordMedals([{...awarded.words[0],intendedMeaning:'to demand payment'}],savedTest,now.toISOString());
  assert.equal(preserved.words[0].intendedMeaning,'to demand payment');
  const backup=validateBackup({format:'language-trainer-data',version:1,exportedAt:now.toISOString(),languages:{en:{words:awarded.words,testHistory:[]},de:{words:[],testHistory:[]}}});
  assert.equal(backup.languages.en.words[0].intendedMeaning,'to accuse');
});

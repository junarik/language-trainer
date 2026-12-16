import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRAINING_PRESETS, PRESET_STORAGE_KEY, normalizePreset, readPresets, savePreset, presetRequestOptions, presetAvailability } from '../src/services/trainingPresets.js';
import { makeAIRequest, makeDictionaryTrainingRequest, buildAIPrompt } from '../src/services/aiTraining.js';
import { makeManualTrainingRequest } from '../src/services/manualTrainingWords.js';
import { translate } from '../src/i18n/index.js';
import de from '../src/i18n/de.js';
import uk from '../src/i18n/uk.js';
const storage = () => { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; };
const now = new Date(2026, 11, 10, 12);
const words = [{id:'a',term:'Haus',partOfSpeech:'noun',createdAt:new Date(2026,11,9).toISOString()}, {id:'b',term:'gehen',partOfSpeech:'verb',createdAt:new Date(2026,10,9).toISOString()}, {id:'c',term:'gut',partOfSpeech:'adjective',createdAt:new Date(2026,11,5).toISOString()}];

test('Standard Practice, Written Recall and Visual Clue are generation modes', () => {
  assert.deepEqual(TRAINING_PRESETS.map(p=>p.id), ['new','written','illustration']);
  for(const id of ['quick','mixed','mistakes','custom']) {
    assert.throws(()=>presetRequestOptions(id, {}), RangeError);
    assert.throws(()=>savePreset(id, {},storage()), RangeError);
    assert.equal(presetAvailability(id,{},words,now),0);
  }
});
test('defaults match each mode and malformed preferences fall back safely', () => {
  const s=storage();s.setItem(PRESET_STORAGE_KEY,'invalid');
  const presets=readPresets(s);
  assert.equal(presets.new.type,'mixed'); assert.equal(presets.new.answerMode,'mixed'); assert.equal(presets.written.answerMode,'typed'); assert.equal(presets.written.type,'mixed');
  assert.equal(presets.new.period,'month'); assert.equal(presets.new.count,15);
  assert.deepEqual(normalizePreset('new',{ count:101,type:'bad',answerMode:'bad',period:'bad',parts:['verb','nope','verb'],choiceMin:9,choiceMax:4}), presets.new);
  assert.equal(readPresets({getItem(){throw Error('blocked')}}).written.count,15);
  assert.equal(presets.written.period,'month');
});
test('legacy preferences share Standard Practice filters and normalize both modes to mixed question types', () => {
  const s=storage();s.setItem(PRESET_STORAGE_KEY,JSON.stringify({quick:{count:5},mixed:{count:25},new:{count:7,type:'gap',answerMode:'typed',parts:['noun']},written:{count:9,answerMode:'standard',type:'definition'}}));
  const p=readPresets(s);
  assert.deepEqual(Object.keys(p),['new','written','illustration']);
  assert.equal(p.new.count,7);assert.equal(p.new.type,'mixed');assert.equal(p.new.answerMode,'mixed');assert.equal(p.new.parts,undefined);
  assert.equal(p.written.count,7);assert.equal(p.written.period,p.new.period);assert.equal(p.written.answerMode,'typed');assert.equal(p.written.type,'mixed');
});
test('dictionary filters persist across modes and cannot override mixed question types', () => {
  const s=storage();
  savePreset('new',{count:7,period:'week'},s);
  savePreset('written',{type:'definition'},s);
  for (const p of Object.values(readPresets(s))) {
    assert.equal(p.count,7);assert.equal(p.period,'week');
  }
  assert.equal(readPresets(s).written.type,'mixed');
  assert.equal(readPresets(s).new.type,'mixed');
  savePreset('new',{count:25,period:'all'},s);
  assert.equal(readPresets(s).written.count,25);
  assert.equal(readPresets(s).written.period,'all');
  const {count,period}=normalizePreset('new');
  savePreset('new',{count,period},s);
  assert.equal(readPresets(s).new.count,15);assert.equal(readPresets(s).written.count,15);
  assert.equal(readPresets(s).written.type,'mixed');
});
test('a legacy Written Recall-only preference is not lost when dictionary filters become shared', () => {
  const s=storage();
  s.setItem(PRESET_STORAGE_KEY,JSON.stringify({written:{count:9,period:'all',type:'mixed'}}));
  const p=readPresets(s);
  assert.equal(p.new.count,9);assert.equal(p.new.period,'all');
  assert.equal(p.written.type,'mixed');
});
test('both actual dictionary generation paths use the same count, date and part-of-speech filters', () => {
  const s=storage();
  savePreset('new',{count:1,period:'month'},s);
  savePreset('written',{type:'definition'},s);
  const configs=readPresets(s);
  for (const language of ['en','de']) for (const p of TRAINING_PRESETS) {
    const config=configs[p.id], parts=['noun'];
    const options=presetRequestOptions(p.id,config,parts);
    const available=presetAvailability(p.id,config,words,now,parts);
    const request=makeDictionaryTrainingRequest(words,{...options,language,requestId:`${language}-${p.id}`},now,()=>0);
    assert.equal(request.words.length,Math.min(config.count,available));
    assert.deepEqual(request.words.map(w=>w.id),['a']);
    assert.equal(request.type,p.defaults.type);
    assert.equal(request.answerMode,p.defaults.answerMode);
  }
});
test('manual and dictionary training always use mixed question types even with old fixed-type settings', () => {
  for (const language of ['en', 'de']) for (const mode of ['new', 'written']) {
    for (const type of ['gap', 'definition', 'mixed']) {
      const config = presetRequestOptions(mode, { type, period: 'all' });
      const options = { ...config, language, requestId: 'mixed-regression' };
      for (const request of [makeManualTrainingRequest(words, options, now, () => 0), makeDictionaryTrainingRequest(words, options, now, () => 0)]) {
        assert.equal(request.type, 'mixed');
        assert.ok(request.words.every(word => !Object.hasOwn(word, 'questionType')));
        if (mode === 'written') assert.ok(request.allowedAnswers.map(entry => entry.mode).join() === 'typed');
      }
    }
  }
});
test('all new multiple choice requests use four options, ignoring old settings', () => {
  for (const id of ['new','written']) {
    const options = presetRequestOptions(id,{choiceMin:8,choiceMax:10},{choiceMin:6,choiceMax:9});
    assert.equal(options.choiceMin,4);assert.equal(options.choiceMax,4);
    assert.deepEqual(options.parts,[]);
  }
});
test('availability reflects each mode’s date and part of speech filters', () => {
  assert.equal(presetAvailability('new',{},words,now),2);
  assert.equal(presetAvailability('written',{},words,now,['noun']),1);
  assert.equal(presetAvailability('written',{period:'today'},words,now),0);
});
test('both presets use the shared AI request and twelve-section prompt for both study languages', () => {
  for(const language of ['de','en']) for(const p of TRAINING_PRESETS) {
    const request=makeAIRequest(words,{...presetRequestOptions(p.id,{},{}),language,requestId:`${language}-${p.id}`},now,()=>0.5);
    assert.equal(request.language,language);assert.equal(request.answerMode,p.defaults.answerMode);
    assert.equal(request.words.length,2);
    assert.equal([...buildAIPrompt(request).matchAll(/^\[\d{2}\. /gm)].length,12);
    if(p.id==='new') {
      assert.ok(request.words.every(w=>!Object.hasOwn(w,'choiceCount')));
      assert.deepEqual(request.allowedAnswers,[{mode:'standard',conditions:{choiceCount:4}},{mode:'tiles'}]);
      assert.ok(request.words.every(w=>!Object.hasOwn(w,'questionType')));
      assert.match(buildAIPrompt(request), /Randomly choose a question type for each word from the allowedQuestionTypes array in the JSON input\./);
    }
    if(p.id==='written') assert.ok(request.allowedAnswers.map(entry => entry.mode).join() === 'typed');
  }
});
test('all mode names and descriptions are localized without changing preset IDs', () => {
  for(const key of [...TRAINING_PRESETS.flatMap(p=>[p.name,p.description]),'Mixed question types']) {
    assert.ok(Object.hasOwn(de,key),key);assert.ok(Object.hasOwn(uk,key),key);
    assert.notEqual(translate('de',key),translate('uk',key));
  }
});

test('current dictionary selection is shared by preview and generated requests, not saved settings', () => {
  const saved = normalizePreset('written',{parts:['verb']});
  assert.equal(presetAvailability('written',saved,words,now),2);
  for (const p of TRAINING_PRESETS) {
    const options = presetRequestOptions(p.id,{},['noun','noun','invalid']);
    assert.deepEqual(options.parts,['noun']);
    const count = presetAvailability(p.id,{},words,now,['noun']);
    const request = makeAIRequest(words,{...options,language:'de',requestId:'filtered'},now,()=>0);
    assert.equal(count,request.words.length);assert.equal(count,1);
    assert.equal(request.words[0].partOfSpeech,'noun');
  }
});

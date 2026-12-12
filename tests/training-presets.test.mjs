import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRAINING_PRESETS, PRESET_STORAGE_KEY, normalizePreset, readPresets, savePreset, presetRequestOptions, presetAvailability } from '../src/services/trainingPresets.js';
import { makeAIRequest, buildAIPrompt } from '../src/services/aiTraining.js';
import { translate } from '../src/i18n/index.js';
import de from '../src/i18n/de.js';
import uk from '../src/i18n/uk.js';
const storage = () => { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; };
const now = new Date(2026, 11, 10, 12);
const words = [{id:'a',term:'Haus',partOfSpeech:'noun',createdAt:new Date(2026,11,9).toISOString()}, {id:'b',term:'gehen',partOfSpeech:'verb',createdAt:new Date(2026,10,9).toISOString()}, {id:'c',term:'gut',partOfSpeech:'adjective',createdAt:new Date(2026,11,5).toISOString()}];

test('only Standard Practice and Written Recall are generation modes', () => {
  assert.deepEqual(TRAINING_PRESETS.map(p=>p.id), ['new','written']);
  for(const id of ['quick','mixed','mistakes','custom']) {
    assert.throws(()=>presetRequestOptions(id, {}), RangeError);
    assert.throws(()=>savePreset(id, {},storage()), RangeError);
    assert.equal(presetAvailability(id,{},words,now),0);
  }
});
test('defaults match each mode and malformed preferences fall back safely', () => {
  const s=storage();s.setItem(PRESET_STORAGE_KEY,'invalid');
  const presets=readPresets(s);
  assert.equal(presets.new.type,'mixed'); assert.equal(presets.new.answerMode,'mixed'); assert.equal(presets.written.answerMode,'typed');
  assert.equal(presets.new.period,'month'); assert.equal(presets.new.count,15);
  assert.deepEqual(normalizePreset('new',{ count:101,type:'bad',answerMode:'bad',period:'bad',parts:['verb','nope','verb'],choiceMin:9,choiceMax:4}), presets.new);
  assert.equal(readPresets({getItem(){throw Error('blocked')}}).written.count,10);
});
test('legacy preferences keep selection filters but cannot override mode mechanics', () => {
  const s=storage();s.setItem(PRESET_STORAGE_KEY,JSON.stringify({quick:{count:5},mixed:{count:25},new:{count:7,type:'gap',answerMode:'typed',parts:['noun']},written:{count:9,answerMode:'standard',type:'definition'}}));
  const p=readPresets(s);
  assert.deepEqual(Object.keys(p),['new','written']);
  assert.equal(p.new.count,7);assert.equal(p.new.type,'mixed');assert.equal(p.new.answerMode,'mixed');assert.equal(p.new.parts,undefined);
  assert.equal(p.written.count,9);assert.equal(p.written.answerMode,'typed');assert.equal(p.written.type,'definition');
});
test('mode preferences persist independently, and resetting one does not reset another', () => {
  const s=storage();
  savePreset('new',{count:7,parts:['noun']},s);
  savePreset('written',{count:25,type:'definition'},s);
  assert.equal(readPresets(s).new.count,7);assert.equal(readPresets(s).written.count,25);
  savePreset('new',normalizePreset('new'),s);
  assert.equal(readPresets(s).new.count,15);assert.equal(readPresets(s).written.count,25);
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
test('both presets use the shared AI request and nine-block prompt for both study languages', () => {
  for(const language of ['de','en']) for(const p of TRAINING_PRESETS) {
    const request=makeAIRequest(words,{...presetRequestOptions(p.id,{},{}),language,requestId:`${language}-${p.id}`},now,()=>0.5);
    assert.equal(request.language,language);assert.equal(request.answerMode,p.defaults.answerMode);
    assert.equal(request.words.length,p.id==='new'?2:3);
    assert.equal([...buildAIPrompt(request).matchAll(/^\[0[1-9]\. /gm)].length,9);
    if(p.id==='new') {
      assert.ok(request.words.every(w=>w.choiceCount === (w.mechanic==='standard'?4:0)));
      assert.deepEqual(new Set(request.words.map(w=>w.mechanic)),new Set(['standard','tiles']));
      assert.ok(request.words.every(w=>!Object.hasOwn(w,'questionType')));
      assert.match(buildAIPrompt(request), /Choose the most suitable question type/);
    }
    if(p.id==='written') assert.ok(request.words.every(w=>w.mechanic==='typed'));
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
  assert.equal(presetAvailability('written',saved,words,now),3);
  for (const p of TRAINING_PRESETS) {
    const options = presetRequestOptions(p.id,{},['noun','noun','invalid']);
    assert.deepEqual(options.parts,['noun']);
    const count = presetAvailability(p.id,{},words,now,['noun']);
    const request = makeAIRequest(words,{...options,language:'de',requestId:'filtered'},now,()=>0);
    assert.equal(count,request.words.length);assert.equal(count,1);
    assert.equal(request.words[0].partOfSpeech,'noun');
  }
});

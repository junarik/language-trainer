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

test('six stable mode IDs, only five enabled until AI results can be saved', () => {
  assert.deepEqual(TRAINING_PRESETS.map(p=>p.id), ['quick','mixed','written','new','mistakes','custom']);
  assert.equal(TRAINING_PRESETS.filter(p=>p.available).length, 5);
  assert.throws(()=>presetRequestOptions('mistakes', {}), RangeError);
  assert.throws(()=>savePreset('mistakes', {},storage()), RangeError);
  assert.equal(presetAvailability('mistakes',{},words,now),0);
});
test('defaults match each mode and malformed preferences fall back safely', () => {
  const s=storage();s.setItem(PRESET_STORAGE_KEY,'invalid');
  const presets=readPresets(s);
  assert.equal(presets.quick.count,10); assert.equal(presets.mixed.count,20);
  assert.equal(presets.mixed.answerMode,'mixed'); assert.equal(presets.written.answerMode,'typed');
  assert.equal(presets.new.period,'month'); assert.equal(presets.new.count,15);
  assert.deepEqual(normalizePreset('quick',{ count:101,type:'bad',answerMode:'bad',period:'bad',parts:['verb','nope','verb'],choiceMin:9,choiceMax:4}), {...presets.quick,parts:['verb']});
  assert.equal(readPresets({getItem(){throw Error('blocked')}}).quick.count,10);
});
test('mode preferences persist independently, and resetting one does not reset another', () => {
  const s=storage();
  savePreset('quick',{count:7,type:'definition',parts:['noun']},s);
  savePreset('mixed',{count:25,answerMode:'tiles'},s);
  assert.equal(readPresets(s).quick.count,7);assert.equal(readPresets(s).mixed.count,25);
  savePreset('quick',normalizePreset('quick'),s);
  assert.equal(readPresets(s).quick.count,10);assert.equal(readPresets(s).mixed.count,25);
});
test('per-mode choice count overrides or inherits the general choice settings', () => {
  assert.equal(presetRequestOptions('quick',{}, {choiceMin:6,choiceMax:9}).choiceMin,6);
  const options=presetRequestOptions('quick',{choiceMin:4,choiceMax:4},{choiceMin:6,choiceMax:9});
  assert.equal(options.choiceMin,4);assert.equal(options.choiceMax,4);
  assert.equal(presetRequestOptions('quick',{}, {choiceMin:9,choiceMax:4}).choiceMin,5);
});
test('availability reflects each mode’s date and part of speech filters', () => {
  assert.equal(presetAvailability('new',{},words,now),2);
  assert.equal(presetAvailability('quick',{parts:['noun']},words,now),1);
  assert.equal(presetAvailability('quick',{period:'today'},words,now),0);
});
test('all available presets use existing AI request and prompt generation for both datasets', () => {
  for(const language of ['de','en']) for(const p of TRAINING_PRESETS.filter(p=>p.available)) {
    const request=makeAIRequest(words,{...presetRequestOptions(p.id,{},{}),language,requestId:`${language}-${p.id}`},now,()=>0.5);
    assert.equal(request.language,language);assert.equal(request.answerMode,p.defaults.answerMode);
    assert.equal(request.words.length,p.id==='new'?2:3);assert.ok(buildAIPrompt(request).length>100);
    if(p.id==='mixed') assert.deepEqual(new Set(request.words.map(w=>w.mechanic)),new Set(['standard','tiles']));
    if(p.id==='written') assert.ok(request.words.every(w=>w.mechanic==='typed'));
  }
});
test('all mode names and descriptions are localized without changing preset IDs', () => {
  for(const p of TRAINING_PRESETS) for(const key of [p.name,p.description]) {
    assert.ok(Object.hasOwn(de,key),key);assert.ok(Object.hasOwn(uk,key),key);
    assert.notEqual(translate('de',key),translate('uk',key));
  }
});

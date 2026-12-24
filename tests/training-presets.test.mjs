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

test('only Standard Practice and Visual Clue are selectable generation modes', () => {
  assert.deepEqual(TRAINING_PRESETS.map(p => p.id), ['new', 'illustration']);
  for (const id of ['written', 'quick', 'mixed', 'mistakes', 'custom']) {
    assert.throws(() => normalizePreset(id), RangeError);
    assert.throws(() => presetRequestOptions(id, {}), RangeError);
    assert.throws(() => savePreset(id, {}, storage()), RangeError);
    assert.equal(presetAvailability(id, {}, words, now), 0);
  }
});

test('defaults match each active mode, and malformed preferences fall back safely', () => {
  const s = storage(); s.setItem(PRESET_STORAGE_KEY, 'invalid');
  const presets = readPresets(s);
  assert.deepEqual(Object.keys(presets), ['new', 'illustration']);
  assert.equal(presets.new.type, 'mixed');
  assert.equal(presets.new.answerMode, 'mixed');
  assert.equal(presets.illustration.answerMode, 'standard');
  assert.equal(presets.illustration.type, 'illustration');
  assert.equal(presets.new.period, 'month');
  assert.equal(presets.new.count, 15);
  assert.deepEqual(normalizePreset('new', {count:101,type:'bad',answerMode:'bad',period:'bad',parts:['verb'],choiceMin:9}), presets.new);
  assert.equal(readPresets({getItem(){throw Error('blocked')}}).new.count, 15);
});

test('legacy Written Recall-only preferences migrate dictionary filters without reviving that mode', () => {
  const s = storage();
  s.setItem(PRESET_STORAGE_KEY, JSON.stringify({written:{count:9,period:'all',type:'definition',answerMode:'typed'}}));
  const presets = readPresets(s);
  assert.deepEqual(Object.keys(presets), ['new', 'illustration']);
  assert.equal(presets.new.count, 9);
  assert.equal(presets.new.period, 'all');
  assert.equal(presets.new.type, 'mixed');
  assert.equal(presets.new.answerMode, 'mixed');
  savePreset('new', {count:7}, s);
  assert.deepEqual(Object.keys(JSON.parse(s.getItem(PRESET_STORAGE_KEY))), ['new', 'illustration']);
});

test('existing Standard Practice preferences take precedence over retired Written Recall settings', () => {
  const s = storage();
  s.setItem(PRESET_STORAGE_KEY, JSON.stringify({new:{count:7,period:'week',type:'gap',answerMode:'typed'}, written:{count:9,period:'all'}}));
  const presets = readPresets(s);
  assert.equal(presets.new.count, 7);
  assert.equal(presets.new.period, 'week');
  assert.equal(presets.new.type, 'mixed');
  assert.equal(presets.new.answerMode, 'mixed');
  assert.equal(presets.illustration.count, 7);
});

test('dictionary selection persists across both active modes', () => {
  const s = storage();
  savePreset('new', {count:7,period:'week'}, s);
  savePreset('illustration', {type:'gap'}, s);
  for (const p of Object.values(readPresets(s))) {
    assert.equal(p.count, 7); assert.equal(p.period, 'week');
  }
  assert.equal(readPresets(s).illustration.type, 'illustration');
  savePreset('new', {count:25,period:'all'}, s);
  assert.equal(readPresets(s).illustration.count, 25);
  assert.equal(readPresets(s).illustration.period, 'all');
});

test('manual and dictionary generation use the active mode configuration for both languages', () => {
  for (const language of ['en', 'de']) for (const mode of TRAINING_PRESETS) {
    const config = presetRequestOptions(mode.id, {period:'all'}, ['noun']);
    const options = {...config,language,requestId:`${language}-${mode.id}`};
    for (const [request, expected] of [[makeManualTrainingRequest(words, options, now, () => 0), ['a','b','c']], [makeDictionaryTrainingRequest(words, options, now, () => 0), ['a']]]) {
      assert.equal(request.type, mode.defaults.type);
      assert.equal(request.answerMode, mode.defaults.answerMode);
      assert.deepEqual(request.words.map(w => w.id), expected);
      assert.ok(request.words.every(w => !Object.hasOwn(w, 'questionType')));
    }
  }
});

test('active modes use four multiple-choice options and validate dictionary filters', () => {
  for (const mode of TRAINING_PRESETS) {
    const config = presetRequestOptions(mode.id, {choiceMin:8,choiceMax:10}, ['noun','noun','invalid']);
    assert.equal(config.choiceMin, 4); assert.equal(config.choiceMax, 4);
    assert.deepEqual(config.parts, ['noun']);
  }
  assert.equal(presetAvailability('new', {}, words, now), 2);
  assert.equal(presetAvailability('new', {}, words, now, ['noun']), 1);
  assert.equal(presetAvailability('illustration', {period:'today'}, words, now), 0);
});

test('both active modes compose real twelve-section prompts in both study languages', () => {
  for (const language of ['de','en']) for (const mode of TRAINING_PRESETS) {
    const request = makeAIRequest(words, {...presetRequestOptions(mode.id, {}), language,requestId:`${language}-${mode.id}`}, now, () => .5);
    assert.equal(request.language, language);
    assert.equal(request.answerMode, mode.defaults.answerMode);
    assert.equal(request.words.length, 2);
    assert.equal([...buildAIPrompt(request).matchAll(/^\[\d{2}\. /gm)].length, 12);
    if (mode.id === 'new') {
      assert.deepEqual(request.allowedAnswers, [{mode:'standard',conditions:{choiceCount:4}},{mode:'tiles'}]);
      assert.match(buildAIPrompt(request), /Randomly choose a question type for each word from the allowedQuestionTypes array/);
    }
  }
});

test('mode names and descriptions remain localized without changing preset IDs', () => {
  for (const key of [...TRAINING_PRESETS.flatMap(p => [p.name,p.description]),'Mixed question types']) {
    assert.ok(Object.hasOwn(de, key), key);
    assert.ok(Object.hasOwn(uk, key), key);
    assert.notEqual(translate('de',key),translate('uk',key));
  }
});

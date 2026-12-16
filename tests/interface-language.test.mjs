import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import de from '../src/i18n/de.js';
import uk from '../src/i18n/uk.js';
import { UI_LANGUAGE_KEY, UI_LANGUAGES, readUILocale, normalizeUILocale, saveUILocale, translate, partOfSpeechOptions } from '../src/i18n/index.js';
import { STUDY_LANGUAGE_KEY, STUDY_DATABASES, readStudyLanguage, studyStorageKey } from '../src/services/studyLanguage.js';
const root = new URL('../', import.meta.url);
const placeholders = text => [...new Set(text.match(/\{\d+\}/g) || [])].sort();
function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), values };
}
test('interface language defaults to English and is independent of study language', () => {
  const storage = memoryStorage({[STUDY_LANGUAGE_KEY]:'de'});
  assert.equal(readUILocale(storage), 'en');
  for (const locale of Object.keys(UI_LANGUAGES)) {
    saveUILocale(locale, storage);
    for (const study of ['en','de']) {
      storage.setItem(STUDY_LANGUAGE_KEY, study);
      assert.equal(readUILocale(storage), locale);
      assert.equal(readStudyLanguage('', storage), study);
      assert.equal(readStudyLanguage('#'+study, storage), study);
    }
  }
  assert.notEqual(UI_LANGUAGE_KEY, STUDY_LANGUAGE_KEY);
  assert.equal(normalizeUILocale('fr'), 'en');
  assert.equal(readUILocale({getItem(){throw Error('blocked');}}), 'en');
  assert.throws(() => saveUILocale('fr', storage), RangeError);
  assert.equal(readUILocale(storage), 'uk');
});
test('existing study databases and settings keys remain unchanged', () => {
  assert.deepEqual(STUDY_DATABASES, {de:'LanguageTrainerDB', en:'LanguageTrainerDB-EN'});
  assert.equal(studyStorageKey('language-trainer-mechanics-v1', 'de'), 'language-trainer-mechanics-v1');
  assert.equal(studyStorageKey('language-trainer-mechanics-v1', 'en'), 'language-trainer-mechanics-v1-en');
});
test('each available translation is nonempty and preserves English placeholders', () => {
  // Catalogs are independent extensions. Missing entries intentionally fall back
  // to English, so a core feature does not require simultaneous localization.
  for (const [locale, catalog] of Object.entries({ de, uk })) {
    for (const [key, value] of Object.entries(catalog)) {
      assert.equal(typeof value, 'string', `${locale}: ${key}`);
      assert.ok(value.trim(), `${locale}: ${key}`);
      assert.deepEqual(placeholders(value), placeholders(key), `${locale}: ${key}`);
      assert.equal(translate(locale, key), value);
    }
  }
});
test('new English-only messages work in every interface language without catalog changes', () => {
  const message = 'Core-only example: {0} of {1} items';
  assert.ok(!Object.hasOwn(de, message) && !Object.hasOwn(uk, message));
  for (const locale of ['en', 'de', 'uk', 'unsupported']) {
    assert.equal(translate(locale, message, 2, 5), 'Core-only example: 2 of 5 items');
  }
});
test('shared part-of-speech IDs and interface labels are independent of the study dataset', () => {
  const expected={en:['Settings','Noun'],de:['Einstellungen','Nomen'],uk:['Налаштування','Іменник']};
  for (const [locale,labels] of Object.entries(expected)) {
    assert.equal(translate(locale,'Settings'),labels[0]);
    const parts=partOfSpeechOptions(locale);
    assert.equal(parts.find(([id])=>id==='noun')[1],labels[1]);
    assert.deepEqual(parts.map(([id])=>id),partOfSpeechOptions('en').map(([id])=>id));
  }
  assert.equal(translate('de','Answer: {0}',translate('de','in the plural')),'Antwort: im Plural');
  assert.equal(translate('uk','Answer: {0}','custom text'),'Відповідь: custom text');
});
test('all six locale/study combinations retain the same AI prompt and content rules per study language', () => {
  const run = `globalThis.localStorage={getItem:k=>k==='${UI_LANGUAGE_KEY}'?process.argv[1]:null};
    const {makeAIRequest,buildAIPrompt,AI_TYPES}=await import('./src/services/aiTraining.js');
    const study=process.argv[2];const term=study==='de'?'das Haus':'the house';
    const r=makeAIRequest([{id:'one',term,partOfSpeech:'noun',questions:[]}],{language:study,type:'gap',period:'all',count:1,requestId:'same',answerMode:'standard',choiceMin:4,choiceMax:4},new Date('2026-01-01'),()=>.99);
    console.log(JSON.stringify({prompt:buildAIPrompt(r),label:AI_TYPES.gap,term:r.words[0].term}));`;
  for (const study of ['de','en']) {
    const results=Object.keys(UI_LANGUAGES).map(locale=>JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',run,locale,study],{cwd:root,encoding:'utf8'})));
    for (const result of results) {
      assert.equal(result.prompt,results[0].prompt);
      assert.match(result.prompt, /Write prompts, explanations and answers in the study language specified by the input field language\./);
      const input = JSON.parse(result.prompt.split('[08. INPUT DATA]')[1]);
      assert.equal(input.language, study);
      assert.equal(result.term,study==='de'?'das Haus':'the house');
    }
    assert.equal(new Set(results.map(r=>r.label)).size,3);
  }
});

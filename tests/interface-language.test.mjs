import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import de from '../src/i18n/de.js';
import uk from '../src/i18n/uk.js';
import { UI_LANGUAGE_KEY, UI_LANGUAGES, readUILocale, normalizeUILocale, saveUILocale, translate, partOfSpeechOptions } from '../src/i18n/index.js';
import { STUDY_LANGUAGE_KEY, STUDY_DATABASES, readStudyLanguage, studyStorageKey } from '../src/services/studyLanguage.js';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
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
test('translation catalogs cover static interface messages and preserve placeholders', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(uk).sort());
  for (const key of Object.keys(de)) {
    for (const catalog of [de,uk]) {
      assert.ok(catalog[key].trim(), key);
      assert.deepEqual(placeholders(catalog[key]), placeholders(key), key);
    }
  }
  function scan(dir) {
    for (const entry of readdirSync(new URL(dir+'/',root), {withFileTypes:true})) {
      const path=dir+'/'+entry.name;
      if (entry.isDirectory()) { if(entry.name!=='i18n') scan(path); continue; }
      if (!/\.jsx?$/.test(path)) continue;
      for (const match of read(path).matchAll(/\buiText\(\s*("(?:[^"\\]|\\.)*")/g)) {
        const key=JSON.parse(match[1]);
        assert.ok(Object.hasOwn(de,key), `${path}: ${key}`);
      }
      for (const match of read(path).matchAll(/\buiText\(\s*'([^'\\]*)'/g)) assert.ok(Object.hasOwn(de,match[1]), `${path}: ${match[1]}`);
    }
  }
  scan('src'); scan('public/legacy');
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
      assert.match(result.prompt, new RegExp('Write prompts, explanations and answers in '+(study==='de'?'German':'English')));
      assert.equal(result.term,study==='de'?'das Haus':'the house');
    }
    assert.equal(new Set(results.map(r=>r.label)).size,3);
  }
});

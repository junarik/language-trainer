import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as types from '../src/services/questionTypes.js';
import { validateBackup } from '../src/services/backup.js';
import { makeAIRequest, makeAIQueue } from '../src/services/aiTraining.js';

const photo = 'data:image/png;base64,iVBORw0KGgo=';
const prompts = { gap: 'Sport hilft, Stress ___.', definition: 'Stress reduzieren.', photo: '' };
const record = (primary, secondary) => ({
  type: primary, prompt: prompts[primary], answers: ['abzubauen', 'reduzieren'], note: 'Hinweis',
  enabled: true, distractors: ['aufbauen'], createdAt: '2026-12-08T12:00:00.000Z',
  answerFormPreset: 'infinitive', correctAlternatives: ['reduzieren'],
  ...(secondary ? { secondaryType: secondary, secondaryPrompt: prompts[secondary] } : {}),
  ...([primary, secondary].includes('photo') ? { photo } : {})
});
const word = q => ({ id: 'word-id', term: 'abbauen', tags: [], questions: [q] });
const backup = q => ({ format: 'language-trainer-data', version: 1, exportedAt: '2026-12-08T12:00:00.000Z', languages: { de: { words: [word(q)], testHistory: [] }, en: { words: [], testHistory: [] } } });

// Exercise the real legacy constructor, normalizer, grading and import validator
// without requiring a DOM or a running Vite server.
const source = readFileSync(new URL('../public/legacy/script.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `Missing legacy section: ${start}`);
  return source.slice(a, b);
}
function legacy(isEn = false) {
  const ctx = vm.createContext({ IS_EN: isEn, TYPES: types.getQuestionTypes(isEn), ...types });
  vm.runInContext([
    "const hasType = (q, type) => questionComponents(q).includes(type)",
    section('function validPhoto (', 'function importedCreationDate ('),
    section('function importedCreationDate (', 'function createAnswerFormEditor ('),
    section('function question (', 'async function compressPhoto ('),
    section('function cleanQuestion (', 'function upgrade ('),
    section('function answersFor (', 'function duplicateTerm ('),
    section('function explicitType (', 'function fillTypes ('),
    section('function normalize (', 'function check ('),
    section('function prepareDictionaryImport (', 'const dictionaryImportButton')
  ].join('\n'), ctx);
  return ctx;
}
const plain = x => JSON.parse(JSON.stringify(x));
const ctx = legacy();
const importDictionary = q => ctx.prepareDictionaryImport({ format: 'language-trainer-dictionary', version: 1, language: 'de', words: [word(q)] }, [], 'de');
for (const primary of Object.keys(prompts)) {
  test(`legacy single: ${primary}`, () => {
    const q = record(primary);
    assert.deepEqual(types.questionComponents(q), [primary]);
    assert.equal(types.combinedPrompt(q), q.prompt);
    assert.equal(types.combinationError(q), '');
    assert.deepEqual(plain(ctx.cleanQuestion(q)), q);
    assert.deepEqual(validateBackup(backup(q)).languages.de.words[0].questions[0], q);
  });
  for (const secondary of Object.keys(prompts).filter(t => t !== primary)) {
    test(`round-trip ${primary} + ${secondary}`, () => {
      const q = record(primary, secondary);
      assert.deepEqual(types.questionComponents(q), [primary, secondary]);
      assert.equal(types.combinationError(q), '');
      assert.equal(types.combinedPrompt(q), [prompts[primary], prompts[secondary]].filter(Boolean).join('\n\n'));
      if ([primary, secondary].includes('gap')) assert.equal(types.promptForType(q, 'gap'), prompts.gap);
      assert.deepEqual(plain(ctx.cleanQuestion(q)), q);
      assert.deepEqual(plain(importDictionary(q).next[0].questions[0]), q);
      assert.deepEqual(validateBackup(backup(q)).languages.de.words[0].questions[0], q);
      const original = [word(q)];
      const migrated = types.migrateStoredWords(original);
      assert.strictEqual(migrated.words, original);
      assert.equal(migrated.changed, false);
      assert.equal(ctx.answerVerdict(q.answers, 'abzubauen', true, false, q.correctAlternatives, q), 'exact');
      assert.equal(ctx.answerVerdict(q.answers, 'reduzieren', true, false, q.correctAlternatives, q), 'exact');
      assert.equal(ctx.answerVerdict(q.answers, 'aufbauen', true, false, q.correctAlternatives, q), 'wrong');
      assert.deepEqual(types.changeQuestionTypes(primary, secondary, secondary, secondary), { type: secondary, secondaryType: primary });
    });
  }
}
for (const [name, q] of [
  ['duplicate type', { ...record('gap','definition'), secondaryType: 'gap' }],
  ['unknown type', { ...record('gap','definition'), secondaryType: 'toString' }],
  ['non-string secondary type', { ...record('gap','definition'), secondaryType: ['definition'] }],
  ['missing additional text', { ...record('gap','definition'), secondaryPrompt: ' ' }],
  ['missing secondary gap marker', { ...record('definition','gap'), secondaryPrompt: 'No blank' }],
  ['missing secondary photo', { ...record('gap','photo'), photo: undefined }],
  ['orphan text', { ...record('gap'), secondaryPrompt: 'orphan' }],
  ['non-string secondary text', { ...record('gap','definition'), secondaryPrompt: 1 }],
]) {
  test(`reject ${name} without discarding data`, () => {
    assert.ok(types.combinationError(q));
    assert.throws(() => types.migrateStoredWords([word(q)]));
    assert.throws(() => validateBackup(backup(q)));
    assert.throws(() => importDictionary(q));
  });
}
test('English infinitive: optional to only if no gap context', () => {
  const en = legacy(true);
  const q = { ...record('definition','photo'), answers: ['to overcome'], answerFormPreset: 'infinitive' };
  assert.equal(en.answerVerdict(q.answers, 'overcome', true, false, [], q), 'exact');
  for (const gap of [{...q, type: 'gap'}, {...q, secondaryType: 'gap'}])
    assert.equal(en.answerVerdict(gap.answers, 'overcome', true, false, [], gap), 'wrong');
});
test('English plural without article remains one shared grading rule', () => {
  const en = legacy(true), q = { ...record('photo','gap'), answers: ['the windows'], answerFormPreset: 'bare-plural' };
  assert.equal(en.answerVerdict(q.answers, 'windows', true, false, [], q), 'exact');
  assert.equal(en.answerVerdict(q.answers, 'the windows', true, false, [], q), 'wrong');
});
test('disable combination and exclude duplicate selector value', () => {
  assert.deepEqual(types.changeQuestionTypes('gap','photo','gap',''), { type: 'gap', secondaryType: '' });
  assert.deepEqual(types.changeQuestionTypes('gap','','gap','gap'), { type: 'gap', secondaryType: '' });
});

const multi = {
  ...record('gap'),
  components: [
    {type:'gap', prompt:'Wir wollen Kosten ___.'},
    {type:'photo', prompt:'', photo},
    {type:'definition', prompt:'Etwas verringern.'},
    {type:'photo', prompt:'Noch ein Bild.', photo},
    {type:'definition', prompt:'Weniger machen.'}
  ]
};
test('five additional clues, repeated types, one shared answer and backup round trip', () => {
  assert.equal(types.combinationError(multi), '');
  assert.deepEqual(types.questionComponents(multi), ['gap','gap','photo','definition','photo','definition']);
  assert.equal(types.questionPhotos(multi).length, 2);
  assert.equal(types.promptForType(multi,'gap'), multi.prompt+'\n\n'+multi.components[0].prompt);
  assert.deepEqual(plain(ctx.cleanQuestion(multi)), multi);
  assert.deepEqual(plain(importDictionary(multi).next[0].questions[0]), multi);
  assert.deepEqual(validateBackup(backup(multi)).languages.de.words[0].questions[0], multi);
  assert.equal(ctx.answerVerdict(multi.answers,'abzubauen',true,false,multi.correctAlternatives,multi),'exact');
});
test('legacy secondary photo converts to a distinct component without changing the saved record', () => {
  const q = record('gap','photo');
  assert.deepEqual(types.additionalComponents(q), [{type:'photo',prompt:'',photo}]);
  assert.deepEqual(types.questionPhotos(q), [photo]);
  assert.equal(q.secondaryType,'photo');
});
for (const [name, components] of [
  ['six additions', [...multi.components, multi.components[0]]],
  ['bad later gap', [...multi.components.slice(0,4), {type:'gap',prompt:'no blank'}]],
  ['missing second photo', multi.components.map((part,i)=>i===3?{type:'photo',prompt:''}:part)],
  ['null component', [null]], ['invalid array', 'gap'], ['invalid type', [{type:'toString',prompt:'foo'}]]
]) test('reject multi: '+name, () => {
  const q = {...multi,components};
  assert.ok(types.combinationError(q));
  assert.throws(()=>validateBackup(backup(q)));
  assert.throws(()=>types.migrateStoredWords([word(q)]));
  assert.throws(()=>importDictionary(q));
});


test('AI exercises use existing yellow alternative grading, including English nouns', () => {
  for (const [language, type, term, alternative, incorrect, prompt] of [
    ['en', 'definition', 'exhaustion', 'fatigue', 'excitement', 'A state of extreme tiredness.'],
    ['de', 'gap', 'abbauen', 'reduzieren', 'aufbauen', 'Wir müssen Stress ___.']
  ]) {
    const grader = legacy(language === 'en');
    for (const answerMode of ['standard', 'tiles', 'typed']) {
      const request = makeAIRequest([{id:'a',term,partOfSpeech:language === 'en' ? 'noun' : 'verb'}], {
        language,type,parts:[],period:'all',count:1,requestId:'yellow-test',answerMode,choiceMin:4,choiceMax:4
      });
      const response = {format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language,type,answerMode,questions:[{
        wordId:'a',mechanic:answerMode,prompt,expectedAnswer:term,acceptedAlternatives:[alternative],
        distractors:answerMode === 'standard' ? [incorrect,'other option','third option'] : [],explanation:'Explanation.'
      }]};
      const [w] = makeAIQueue(request,JSON.stringify(response));
      const q = w.q, accepted = grader.answersFor(w,q), marked = grader.markedAlternatives(accepted,q.correctAlternatives);
      assert.equal(grader.answerVerdict(accepted,term,true,false,marked,q),'exact');
      assert.equal(grader.answerVerdict(accepted,alternative,true,false,marked,q),'alternative');
      assert.equal(grader.answerVerdict(accepted,incorrect,true,false,marked,q),'wrong');
      if (answerMode === 'standard') assert.equal(grader.answerVerdict(accepted,term,false,false,marked,q),'exact');
    }
  }
});

import { uiText, uiLocale, partOfSpeechOptions } from "../src/i18n/index.js";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeAIRequest, makeAIQueue } from '../src/services/aiTraining.js';
import { validateBackup } from '../src/services/backup.js';
import * as types from '../src/services/questionTypes.js';

const date = '2026-12-10T12:00:00.000Z';
const photo = 'data:image/png;base64,iVBORw0KGgo=';
const legacyWord = {
  id: 'legacy', term: 'abbauen', tags: ['old'], partOfSpeech: 'verb', createdAt: '2025-01-01T00:00:00.000Z',
  extraInfo: 'abbauen – baute ab – abgebaut', customMetadata: { untouched: true },
  questions: [{ type: 'gap', prompt: 'Wir wollen Stress ___.', answers: ['abbauen', 'reduzieren', 'verringern'],
    correctAlternatives: ['reduzieren'], distractors: ['aufbauen'], note: 'Hinweis', enabled: false,
    createdAt: null, answerFormPreset: 'custom', answerHint: 'Infinitiv',
    components: [{ type: 'photo', prompt: '', photo }, { type: 'definition', prompt: 'Weniger machen.' }],
    extraInfo: 'Legacy clue', futureField: { keep: true } }]
};
const source = readFileSync(new URL('../public/legacy/script.js', import.meta.url), 'utf8');
const section = (start, end) => {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return source.slice(a, b);
};
const newWord = () => ({ id: 'new-word', term: 'Haus', tags: [], partOfSpeech: 'noun', createdAt: date, questions: [] });

test('new questionless words and old context can be used together in AI generation and import', () => {
  const words = [newWord(), legacyWord];
  const request = makeAIRequest(words, { language: 'de', type: 'definition', parts: [], period: 'all', count: 2, requestId: 'r', answerMode: 'typed' }, new Date(date), () => 0.99);
  assert.deepEqual(request.words.find(w => w.id === 'new-word').questions, []);
  const context = request.words.find(w => w.id === 'legacy');
  assert.equal(context.questions[0].note, 'Hinweis');
  assert.deepEqual(context.questions[0].correctAlternatives, ['reduzieren']);
  assert.equal(context.extraInfo, legacyWord.extraInfo);
  const response = { format: 'language-trainer-ai-exercises', version: 2, requestId: 'r', language: 'de', type: 'definition', answerMode: 'typed', questions: request.words.map(w => ({ wordId: w.id, mechanic: 'typed', prompt: 'Eine Erklärung.', expectedAnswer: w.term, acceptedAlternatives: [], distractors: [], explanation: 'Ein Hinweis.' })) };
  const queue = makeAIQueue(request, JSON.stringify(response));
  assert.equal(queue.length, 2);
  assert.equal(legacyWord.questions.length, 1);
});
test('backup validation retains questionless words and all existing context', () => {
  const words = [newWord(), legacyWord];
  const backup = { format: 'language-trainer-data', version: 1, exportedAt: date, languages: { de: { words, testHistory: [] }, en: { words: [], testHistory: [] } } };
  assert.deepEqual(validateBackup(backup).languages.de.words, words);
});
test('stored question renders as read-only, with photos, existing answers and no fake test link', () => {
  const element = (tag, text = '', cls = '') => ({ tag, text, cls, children: [], append(...children) { this.children.push(...children); } });
  const ctx = vm.createContext({ uiText, uiLocale,  element, questionLabel: q => types.questionComponents(q).join(' + '), isHiddenQuestion: () => false,
    combinedPrompt: types.combinedPrompt, questionPhotos: types.questionPhotos, photoPreview: q => ({ tag: 'img', photo: q.photo, children: [] }), answersFor: (w,q) => q.answers.length ? q.answers : [w.term], answerFormText: q => q.answerHint, markedAlternatives: (_, values) => values, normalize: s => s, creationDate: () => null, dateText: String });
  vm.runInContext(section('function renderStoredQuestion (', 'function render ()'), ctx);
  const view = ctx.renderStoredQuestion(legacyWord, legacyWord.questions[0], 0);
  const all = n => [n, ...(n.children || []).flatMap(all)];
  const nodes = all(view);
  assert.ok(nodes.some(n => n.photo === photo));
  assert.ok(nodes.some(n => n.text?.includes('verringern')));
  assert.ok(nodes.some(n => n.text?.includes('Inactive')));
  assert.ok(nodes.every(n => !['button', 'input', 'textarea', 'select', 'a'].includes(n.tag)));
});
test('deleted editor controls and handlers are absent from the active code', () => {
  const page = readFileSync(new URL('../src/pages/Dictionary.jsx', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../public/legacy/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page + source + main, /\b(?:addEditor|toggleQuestion|createAnswerFormEditor|mountWordExtraInfo|questionEditors|addQuestion|numberedQuestionField|compactAnswerPanel|compressPhoto)\b/);
  assert.doesNotMatch(page + source + main, /\b(?:wordForm|formTitle|tagInput|tagPicker|addTag|editWord|resetForm|hasDraft|draftTags|saveWordMetadata|prepareDictionaryImport|importDictionary|dictionaryImportFile|dictionaryImportBusy|DictionaryExport)\b/);
  for (const id of ['dictionarySearch', 'dictionaryTag', 'wordList']) assert.match(page, new RegExp(`id='${id}'`));
});

test('real dictionary render supports term search, tag filtering, empty context and retained open cards', () => {
  const node = (tag, text = '', cls = '') => ({ tag, text, cls, value: '', dataset: {}, children: [], classList: { add() {} }, append(...children) { this.children.push(...children); }, replaceChildren(...children) { this.children = children; }, querySelectorAll() { return this.children.flatMap(n => n.children).filter(n => n.tag === 'details' && n.open); } });
  const nodes = new Map(['wordList', 'dictionaryTag', 'dictionarySearch', 'clearDictionarySearch', 'count', 'empty'].map(id => [id, node('div')]));
  const context = vm.createContext({ uiText, uiLocale,  $: id => nodes.get(id), words: [legacyWord, newWord()], element: node, document: { createElement: node },
    renderDictionaryTags() {}, cleanPartOfSpeech: v => v, partOfSpeechOptions: () => [['verb','Verb'], ['noun','Nomen']], creationDate: v => v, dateText: String,
    appendExtraInfo() {}, renderStoredQuestion: () => node('div'), iconButton: (name) => node('button', name) });
  vm.runInContext(section('function render ()', 'function clearWordSearch ()'), context);
  context.render(); assert.equal(nodes.get('count').textContent, '(2)');
  assert.deepEqual(nodes.get('wordList').children[0].children[1].children.map(n => n.text), ['trash']);
  nodes.get('wordList').children[0].children[0].open = true;
  nodes.get('dictionaryTag').value = 'old'; context.render();
  assert.equal(nodes.get('count').textContent, '(1)');
  assert.equal(nodes.get('wordList').children[0].children[0].open, true);
  nodes.get('dictionaryTag').value = ''; nodes.get('dictionarySearch').value = 'HAUS'; context.render();
  assert.equal(nodes.get('wordList').children[0].children[0].dataset.wordId, 'new-word');
  assert.match(nodes.get('wordList').children[0].children[0].children[1].children[0].text, /No saved questions/);
  nodes.get('dictionarySearch').value = 'missing'; context.render(); assert.equal(nodes.get('empty').hidden, false);
});

test('language switching requires no editor DOM and still protects active AI sessions', async () => {
  for (const language of ['de', 'en']) {
    const calls = []; let confirmed = false;
    const ctx = vm.createContext({ uiText, uiLocale,  LANGUAGE: language, LANGUAGE_KEY: 'language-key',
      confirm: () => confirmed, window: { ltNavigateLanguage: target => calls.push(['navigate',target]) },
      localStorage: { setItem: (key,value) => calls.push([key,value]) }, sessionStorage: { setItem: () => {} },
      saveWorkspace() {}, currentTab: () => 'dictionary', pauseAIRound: () => { calls.push(['pause']); return true; } });
    vm.runInContext('let switchingLanguage=false, writeBusy=false, startedAt=null;'+section('async function switchLanguage (', "$('languageDE').addEventListener"), ctx);
    const target = language === 'de' ? 'en' : 'de';
    vm.runInContext('startedAt=1', ctx);
    await ctx.switchLanguage(target); assert.deepEqual(calls, []);
    confirmed = true; await ctx.switchLanguage(target);
    assert.deepEqual(calls, [['pause'], ['language-key',target], ['navigate',target]]);
    calls.length = 0;
    vm.runInContext('startedAt=null', ctx);
    await ctx.switchLanguage(target);
    assert.deepEqual(calls, [['language-key',target], ['navigate',target]]);
  }
});

test('full backup restore still blocks an active AI session and releases the write lock without an editor', () => {
  const calls = [];
  const window = {
    removeEventListener: (name, fn) => calls.push(['remove', name, fn]),
    addEventListener: (name, fn) => calls.push(['add', name, fn])
  };
  const saveWorkspace = () => {};
  const ctx = vm.createContext({ uiText, uiLocale,  window, db: {}, DB_VERSION: 1, saveWorkspace,
    $: id => { assert.equal(id, 'storageStatus'); return { hidden: true }; },
    document: { querySelector: selector => { assert.equal(selector, 'main'); return { inert: false }; } },
    setWriteBusy: value => calls.push(['busy', value]) });
  vm.runInContext('let writeBusy=false, switchingLanguage=false, startedAt=1;\n' + source.slice(source.indexOf('window.languageTrainerBeginBackupRestore = function')), ctx);
  assert.throws(() => window.languageTrainerBeginBackupRestore(), /AI test/);
  assert.deepEqual(calls, []);
  vm.runInContext('startedAt=null', ctx);
  const restore = window.languageTrainerBeginBackupRestore();
  assert.equal(restore.schemaVersion, 1);
  restore.release();
  assert.deepEqual(calls, [['busy', true], ['remove', 'pagehide', saveWorkspace], ['add', 'pagehide', saveWorkspace], ['busy', false]]);
});

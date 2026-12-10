import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { saveWordMetadata } from '../src/services/dictionaryWords.js';
import { makeAIRequest, makeAIQueue } from '../src/services/aiTraining.js';
import { validateBackup } from '../src/services/backup.js';
import { createDictionaryExport } from '../src/services/dictionaryExport.js';
import * as types from '../src/services/questionTypes.js';

const date = '2026-12-10T12:00:00.000Z';
const ids = { newId: () => 'new-word', now: () => date };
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
const newWord = () => saveWordMetadata([], null, { term: 'Haus', tags: [], partOfSpeech: 'noun' }, ids)[0];

test('new word needs no questions or obsolete editor fields', () => {
  assert.deepEqual(newWord(), { id: 'new-word', term: 'Haus', tags: [], partOfSpeech: 'noun', createdAt: date, questions: [] });
});
test('editing metadata preserves word identity and every legacy context field, without mutation', () => {
  const original = structuredClone(legacyWord);
  const other = newWord();
  const next = saveWordMetadata([legacyWord, other], legacyWord.id, {
    term: 'Stress abbauen', tags: ['new'], partOfSpeech: 'phrase', questions: [], extraInfo: ''
  }, { newId() { throw Error('unexpected'); }, now() { throw Error('unexpected'); } });
  assert.deepEqual(next[0], { ...original, term: 'Stress abbauen', tags: ['new'], partOfSpeech: 'phrase' });
  assert.strictEqual(next[0].questions, legacyWord.questions);
  assert.strictEqual(next[1], other);
  assert.deepEqual(legacyWord, original);
});
test('editing never recreates a missing word or overwrites other records', () => {
  assert.throws(() => saveWordMetadata([legacyWord], 'missing', { term: 'a', tags: [], partOfSpeech: '' }, ids));
});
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
test('backup validation and dictionary import retain questionless words and all existing context', () => {
  const words = [newWord(), legacyWord];
  const backup = { format: 'language-trainer-data', version: 1, exportedAt: date, languages: { de: { words, testHistory: [] }, en: { words: [], testHistory: [] } } };
  assert.deepEqual(validateBackup(backup).languages.de.words, words);
  const ctx = vm.createContext({ ...types, TYPES: types.getQuestionTypes(), optionKey: s => s.trim().toLowerCase(), hasType: (q, t) => types.questionComponents(q).includes(t), explicitType: () => false });
  vm.runInContext(section('function validPhoto (', '// Grammatical instructions') + section('function prepareDictionaryImport (', 'const dictionaryImportButton'), ctx);
  const result = ctx.prepareDictionaryImport({ format: 'language-trainer-dictionary', version: 1, language: 'de', words }, [], 'de');
  assert.deepEqual(JSON.parse(JSON.stringify(result.next)), words);
});
function fixture(saveResult = true) {
  const nodes = new Map(['term', 'wordPartOfSpeech', 'tagInput', 'formStatus', 'wordForm', 'cancelEdit', 'saveButton', 'termDuplicate', 'storageWarning'].map(id => [id, { value: '', hidden: true, textContent: '', handlers: {}, focus() {}, setAttribute() {}, addEventListener(name, fn) { this.handlers[name] = fn; } }]));
  const writes = [], calls = { reset: 0, render: 0 };
  const ctx = vm.createContext({ $: id => nodes.get(id) || null, window: { languageTrainerDictionary: { saveWordMetadata } },
    addDraftTag() {}, resetForm() { calls.reset++; }, render() { calls.render++; },
    save: async next => { writes.push(next); return saveResult; }, cleanPartOfSpeech: v => v, optionKey: s => s.trim().toLowerCase() });
  vm.runInContext('let words = [], editing = null, draftTags = [], writeBusy = false;', ctx);
  vm.runInContext(section('function duplicateTerm (', '// User-configurable training mechanics') + section("$('cancelEdit').addEventListener", 'function showTab (') + section('function hasDraft ()', 'async function switchLanguage ('), ctx);
  const submit = () => nodes.get('wordForm').handlers.submit({ preventDefault() {} });
  return { nodes, writes, calls, ctx, submit, run: s => vm.runInContext(s, ctx) };
}
test('real metadata form saves without any question-editor DOM, guards empty and duplicate terms', async () => {
  const f = fixture();
  await f.submit(); assert.equal(f.writes.length, 0);
  f.nodes.get('term').value = 'Haus'; f.nodes.get('wordPartOfSpeech').value = 'noun';
  assert.equal(f.run('hasDraft()'), true);
  await f.submit(); assert.equal(f.writes.length, 1); assert.equal(f.writes[0][0].questions.length, 0);
  await f.submit(); assert.equal(f.writes.length, 1); assert.equal(f.nodes.get('termDuplicate').hidden, false);
});
test('real metadata form retains stored context and keeps the draft on a failed write', async () => {
  const f = fixture(false); f.ctx.original = legacyWord;
  f.run("words = [original]; editing = original.id; draftTags = ['new'];");
  f.nodes.get('term').value = 'Stress abbauen'; f.nodes.get('wordPartOfSpeech').value = 'phrase';
  await f.submit();
  assert.strictEqual(f.writes[0][0].questions, legacyWord.questions);
  assert.strictEqual(f.run('words[0]'), legacyWord);
  assert.equal(f.calls.reset, 0); assert.equal(f.calls.render, 0); assert.equal(f.run('hasDraft()'), true);
});
test('stored question renders as read-only, with photos, existing answers and no fake test link', () => {
  const element = (tag, text = '', cls = '') => ({ tag, text, cls, children: [], append(...children) { this.children.push(...children); } });
  const ctx = vm.createContext({ element, questionLabel: q => types.questionComponents(q).join(' + '), isHiddenQuestion: () => false,
    combinedPrompt: types.combinedPrompt, questionPhotos: types.questionPhotos, photoPreview: q => ({ tag: 'img', photo: q.photo, children: [] }), answersFor: (w,q) => q.answers.length ? q.answers : [w.term], answerFormText: q => q.answerHint, markedAlternatives: (_, values) => values, normalize: s => s, creationDate: () => null, dateText: String });
  vm.runInContext(section('function renderStoredQuestion (', 'function render ()'), ctx);
  const view = ctx.renderStoredQuestion(legacyWord, legacyWord.questions[0], 0);
  const all = n => [n, ...(n.children || []).flatMap(all)];
  const nodes = all(view);
  assert.ok(nodes.some(n => n.photo === photo));
  assert.ok(nodes.some(n => n.text?.includes('verringern')));
  assert.ok(nodes.some(n => n.text?.includes('Неактивне')));
  assert.ok(nodes.every(n => !['button', 'input', 'textarea', 'select', 'a'].includes(n.tag)));
});
test('deleted editor controls and handlers are absent from the active code', () => {
  const page = readFileSync(new URL('../src/pages/Dictionary.jsx', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../public/legacy/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page + source + main, /\b(?:addEditor|toggleQuestion|createAnswerFormEditor|mountWordExtraInfo|questionEditors|addQuestion|numberedQuestionField|compactAnswerPanel|compressPhoto)\b/);
  for (const id of ['wordForm', 'term', 'tagInput', 'dictionarySearch', 'dictionaryTag', 'wordList']) assert.match(page, new RegExp(`id='${id}'`));
});

test('real dictionary render supports term search, tag filtering, empty context and retained open cards', () => {
  const node = (tag, text = '', cls = '') => ({ tag, text, cls, value: '', dataset: {}, children: [], classList: { add() {} }, append(...children) { this.children.push(...children); }, replaceChildren(...children) { this.children = children; }, querySelectorAll() { return this.children.flatMap(n => n.children).filter(n => n.tag === 'details' && n.open); } });
  const nodes = new Map(['wordList', 'dictionaryTag', 'dictionarySearch', 'clearDictionarySearch', 'count', 'empty'].map(id => [id, node('div')]));
  const context = vm.createContext({ $: id => nodes.get(id), words: [legacyWord, newWord()], element: node, document: { createElement: node },
    renderDictionaryTags() {}, cleanPartOfSpeech: v => v, partOfSpeechOptions: () => [['verb','Verb'], ['noun','Nomen']], creationDate: v => v, dateText: String,
    appendExtraInfo() {}, renderStoredQuestion: () => node('div'), iconButton: () => node('button'), updateDuplicate() {} });
  vm.runInContext(section('function render ()', 'function clearWordSearch ()'), context);
  context.render(); assert.equal(nodes.get('count').textContent, '(2)');
  nodes.get('wordList').children[0].children[0].open = true;
  nodes.get('dictionaryTag').value = 'old'; context.render();
  assert.equal(nodes.get('count').textContent, '(1)');
  assert.equal(nodes.get('wordList').children[0].children[0].open, true);
  nodes.get('dictionaryTag').value = ''; nodes.get('dictionarySearch').value = 'HAUS'; context.render();
  assert.equal(nodes.get('wordList').children[0].children[0].dataset.wordId, 'new-word');
  assert.match(nodes.get('wordList').children[0].children[0].children[1].children[0].text, /ще немає/);
  nodes.get('dictionarySearch').value = 'missing'; context.render(); assert.equal(nodes.get('empty').hidden, false);
});

test('language switching no longer requires question editors and protects metadata drafts in both languages', async () => {
  for (const language of ['de', 'en']) {
    const nodes = new Map(['term','tagInput','wordPartOfSpeech'].map(id => [id, {value:''}]));
    const calls = []; let confirmed = false;
    const ctx = vm.createContext({ $: id => nodes.get(id) || null, LANGUAGE: language, LANGUAGE_KEY: 'language-key',
      confirm: () => confirmed, window: { ltNavigateLanguage: target => calls.push(['navigate',target]) },
      localStorage: { setItem: (key,value) => calls.push([key,value]) }, sessionStorage: { setItem: () => {} },
      saveWorkspace() {}, currentTab: () => 'dictionary' });
    vm.runInContext('let editing=null, draftTags=[], switchingLanguage=false, writeBusy=false, startedAt=null;'+section('function hasDraft ()', "$('languageDE').addEventListener"), ctx);
    const target = language === 'de' ? 'en' : 'de';
    nodes.get('term').value = 'draft'; await ctx.switchLanguage(target); assert.deepEqual(calls, []);
    confirmed = true; await ctx.switchLanguage(target);
    assert.deepEqual(calls, [['language-key',target], ['navigate',target]]);
  }
});

test('dictionary export reads both language databases without discarding context or questionless words', async () => {
  const words = [newWord(), legacyWord];
  const names = [], closed = [];
  globalThis.indexedDB = { open(name) {
    names.push(name);
    const request = { result: {
      close() { closed.push(name); },
      transaction(store, mode) {
        assert.equal(store, 'dictionary'); assert.equal(mode, 'readonly');
        const tx = { objectStore() { return { get(key) { assert.equal(key, 'current'); return { result: { words } }; } }; } };
        queueMicrotask(() => tx.oncomplete()); return tx;
      }
    } };
    queueMicrotask(() => request.onsuccess()); return request;
  } };
  try {
    for (const lang of ['de','en']) {
      const output = await createDictionaryExport(lang);
      assert.deepEqual(output.words, words); assert.equal(output.language, lang);
    }
    assert.deepEqual(names, ['LanguageTrainerDB','LanguageTrainerDB-EN']);
    assert.deepEqual(closed, names);
  } finally { delete globalThis.indexedDB; }
});

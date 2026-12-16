import { uiText, uiLocale, partOfSpeechOptions } from "../src/i18n/index.js";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeAIRequest, makeAIQueue, buildAIPrompt } from '../src/services/aiTraining.js';
import { validateBackup } from '../src/services/backup.js';
import * as types from '../src/services/questionTypes.js';
import { MEDAL_TYPES, summarizeMedals } from '../src/services/goldMastery.js';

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

test('new and legacy vocabulary can be used together without sending old exercise context', () => {
  const words = [newWord(), legacyWord];
  const request = makeAIRequest(words, { language: 'de', type: 'definition', parts: [], period: 'all', count: 2, requestId: 'r', answerMode: 'typed' }, new Date(date), () => 0.99);
  assert.ok(request.words.every(w => !Object.hasOwn(w, 'questions')));
  const context = request.words.find(w => w.id === 'legacy');
  assert.doesNotMatch(buildAIPrompt(request), /Hinweis|reduzieren|Legacy clue|aufbauen/);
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
test('dictionary no longer renders saved exercise context or links to removed tests', () => {
  assert.doesNotMatch(source, /function renderStoredQuestion/);
  const render = section('function render ()', 'function clearWordSearch ()');
  assert.doesNotMatch(render, /Questions:|Open test|renderStoredQuestion|appendExtraInfo/);
});
test('deleted editor controls and handlers are absent from the active code', () => {
  const page = readFileSync(new URL('../src/pages/Dictionary.jsx', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../public/legacy/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page + source + main, /\b(?:addEditor|toggleQuestion|createAnswerFormEditor|mountWordExtraInfo|questionEditors|addQuestion|numberedQuestionField|compactAnswerPanel|compressPhoto)\b/);
  assert.doesNotMatch(page + source + main, /\b(?:wordForm|formTitle|tagInput|tagPicker|addTag|editWord|resetForm|hasDraft|draftTags|saveWordMetadata|prepareDictionaryImport|importDictionary|dictionaryImportFile|dictionaryImportBusy|DictionaryExport)\b/);
  for (const id of ['dictionarySearch', 'dictionaryTag', 'wordList']) assert.match(page, new RegExp(`id='${id}'`));
});

function dictionaryRenderContext (words) {
  const node = (tag, text = '', cls = '') => ({ tag, text, cls, value: '', dataset: {}, children: [], classList: { add() {} }, setAttribute(key,value) { this[key]=value; }, append(...children) { this.children.push(...children); }, replaceChildren(...children) { this.children = children; }, querySelectorAll() { return this.children.flatMap(n => n.children).filter(n => n.tag === 'details' && n.open); } });
  const nodes = new Map(['wordList', 'dictionaryTag', 'dictionarySearch', 'clearDictionarySearch', 'count', 'empty', 'dictionaryHeading', 'dictionaryPagination', 'dictionaryPageRange', 'dictionaryPageSize', 'dictionaryPageButtons'].map(id => [id, node('div')]));
  nodes.get('dictionaryPageSize').value = '25';
  nodes.get('dictionaryHeading').focus = () => {};
  nodes.get('dictionaryHeading').scrollIntoView = () => {};
  const context = vm.createContext({ uiText, uiLocale, $: id => nodes.get(id), words, window:{languageTrainerMedals:MEDAL_TYPES,languageTrainerSummarizeMedals:summarizeMedals}, element: node, document: { createElement: node },
    renderDictionaryTags() {}, cleanPartOfSpeech: v => v, partOfSpeechOptions: () => [['verb','Verb'], ['noun','Nomen']], creationDate: v => v, dateText: String,
    iconButton: (name) => node('button', name),
    makeButton: (text, click) => ({...node('button', text), click}) });
  vm.runInContext(section('function renderWordMedal (', 'function clearWordSearch ()'), context);
  return { context, nodes };
}

test('real dictionary render supports term search, tag filtering, medal-only details and retained open cards', () => {
  const { context, nodes } = dictionaryRenderContext([legacyWord, {...newWord(),medals:[{kind:'standard',earnedAt:date,testId:'retired',revision:1},{kind:'written',earnedAt:date,testId:'another',revision:1},{kind:'assessment',earnedAt:date,testId:'assessment',revision:1},{kind:'diamond',earnedAt:date,testId:'legacy',revision:1},{kind:'standard',earnedAt:'2026-12-11T12:00:00Z',testId:'newer',revision:1}]}]);
  context.render(); assert.equal(nodes.get('count').textContent, '(2)');
  assert.deepEqual(nodes.get('wordList').children[0].children[1].children.map(n => n.text), ['trash']);
  nodes.get('wordList').children[0].children[0].open = true;
  nodes.get('dictionaryTag').value = 'old'; context.render();
  assert.equal(nodes.get('count').textContent, '(1)');
  assert.equal(nodes.get('wordList').children[0].children[0].open, true);
  nodes.get('dictionaryTag').value = ''; nodes.get('dictionarySearch').value = 'HAUS'; context.render();
  assert.equal(nodes.get('wordList').children[0].children[0].dataset.wordId, 'new-word');
  const medals = nodes.get('wordList').children[0].children[0].children[1].children;
  assert.deepEqual(medals.map(n=>n.children[1].text), ['Standard Gold','Diamond','Assessment Medal','Written Gold']);
  assert.ok(medals.every(n=>n.children[0].cls.includes('word-medal')));
  assert.ok(medals.every(n=>n.children.length===3 && n.cls.includes('dictionary-medal-tile')));
  const header = nodes.get('wordList').children[0].children[0].children[0].children[1].children;
  const dateOnly = value => new Date(value).toLocaleDateString(uiLocale, {year:'numeric', month:'2-digit', day:'2-digit'});
  assert.deepEqual(header.map(n=>n['aria-label']), [`Standard Gold ×2 — Last earned: ${dateOnly('2026-12-11T12:00:00Z')}`,`Diamond — Earned: ${dateOnly(date)}`,`Assessment Medal — Earned: ${dateOnly(date)}`]);
  assert.deepEqual(header.map(n=>n.title), header.map(n=>n['aria-label']));
  const timestamps = tile => tile.children[2].children[1].children.map(item => item.children[0]);
  assert.deepEqual(timestamps(medals[0]).map(n=>n.text), [dateOnly('2026-12-11T12:00:00Z'),dateOnly(date)]);
  assert.deepEqual(timestamps(medals[0]).map(n=>n.datetime), ['2026-12-11T12:00:00Z',date]);
  assert.deepEqual(timestamps(medals[1]).map(n=>n.text), [dateOnly(date)]);
  assert.equal(header[0].children[1].text, '×2');
  assert.equal(medals[0].children[0].children[1].text, '×2');
  nodes.get('dictionarySearch').value = 'missing'; context.render(); assert.equal(nodes.get('empty').hidden, false);
});

test('dictionary paginates 1000 words without losing results, search, tags or page boundaries', () => {
  const words = Array.from({length: 1000}, (_, i) => ({
    ...newWord(), id: `word-${i + 1}`, term: `Word ${String(i + 1).padStart(4, '0')}`,
    tags: i >= 970 ? ['last-group'] : []
  }));
  const { context, nodes } = dictionaryRenderContext(words);
  const ids = () => nodes.get('wordList').children.map(row => row.children[0].dataset.wordId);
  const buttons = () => nodes.get('dictionaryPageButtons').children;
  const range = () => nodes.get('dictionaryPageRange').textContent;
  const click = text => buttons().find(button => button.text === text).click();
  const active = () => buttons().find(button => button['aria-current'] === 'page')?.text;
  context.render();
  assert.equal(nodes.get('count').textContent, '(1000)');
  assert.equal(ids().length, 25);
  assert.equal(range(), 'Showing 1–25 of 1000 words');
  assert.equal(active(), '1');
  assert.equal(buttons()[0].disabled, true);
  assert.ok(buttons().length <= 11);
  click('Next');
  assert.equal(ids()[0], 'word-26');
  assert.equal(active(), '2');
  click('40');
  assert.equal(range(), 'Showing 976–1000 of 1000 words');
  assert.equal(ids().at(-1), 'word-1000');
  assert.equal(buttons().at(-1).disabled, true);
  // Search must cover the complete dictionary, not just the current page.
  nodes.get('dictionarySearch').value = 'Word 0001';
  context.render();
  assert.deepEqual(ids(), ['word-1']);
  assert.equal(nodes.get('count').textContent, '(1)');
  assert.equal(buttons().length, 0);
  nodes.get('dictionarySearch').value = '';
  context.render();
  assert.equal(active(), '1');
  click('40');
  nodes.get('dictionaryTag').value = 'last-group';
  context.render();
  assert.equal(range(), 'Showing 1–25 of 30 words');
  assert.equal(ids()[0], 'word-971');
  click('2');
  assert.equal(ids().length, 5);
  // Deletion of the entire final page clamps to the last available page.
  words.splice(995);
  context.render();
  assert.equal(range(), 'Showing 1–25 of 25 words');
  assert.equal(ids().length, 25);
  nodes.get('dictionaryTag').value = '';
  nodes.get('dictionaryPageSize').value = '100';
  context.showDictionaryPage(1);
  assert.equal(ids().length, 100);
  click('10');
  assert.equal(range(), 'Showing 901–995 of 995 words');
  nodes.get('dictionaryPageSize').value = '50';
  context.showDictionaryPage(1);
  assert.equal(ids().length, 50);
  assert.equal(active(), '1');
  nodes.get('dictionarySearch').value = 'no matching word';
  context.render();
  assert.equal(ids().length, 0);
  assert.equal(nodes.get('dictionaryPagination').hidden, true);
  assert.equal(nodes.get('empty').hidden, false);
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

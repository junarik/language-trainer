import { uiText, uiLocale, partOfSpeechOptions } from "../src/i18n/index.js";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { makeAIRequest, makeAIQueue, buildAIPrompt } from '../src/services/aiTraining.js';
import { getQuestionTypes } from '../src/services/questionTypes.js';

// Exercise the real session entry points against strict DOM fixtures. Missing
// nodes return null, just as in the browser. The AI-only fixture has neither
// the manual test page nor any of its settings or controls.
const source = readFileSync(new URL('../public/legacy/script.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `Missing legacy section: ${start}`);
  return source.slice(a, b);
}
function node() {
  const events = new Map(), attrs = new Map();
  return {
    hidden: true, disabled: false, value: '', checked: false, dataset: {}, textContent: '', children: [],
    setAttribute: (key, value) => attrs.set(key, value), getAttribute: key => attrs.get(key),
    addEventListener: (key, fn) => events.set(key, fn), click: () => events.get('click')?.(),
    querySelector: () => node(), querySelectorAll: () => [], replaceChildren() {}, append() {}, focus() {}
  };
}
function runtime(language = 'de', settings = {}) {
  const sharedIds = ['dictionary', 'aiTraining', 'history', 'trainingSettings', 'settings', 'trainingSession',
    'testRound', 'testResult', 'restartTest', 'perfectBanner', 'delayPanel',
    'delayProgress', 'delayMessage', 'revealChoices', 'resultSaveStatus',
    'resultMeta', 'score', 'mistakes', 'retryMistakes', 'backToSetup', 'answerForm',
    'skipAnswer', 'nextAnswer', 'stopTest', 'dictionaryTag', 'dictionarySearch', 'learnedSort', 'learnedSearch'];
  const nodes = new Map(sharedIds.map(id => [id, node()]));
  for (const id of ['dictionaryTag', 'learnedSort']) nodes.get(id).options = [];
  const stored = new Map(Object.entries(settings).map(([k, v]) => [k, JSON.stringify(v)]));
  const events = [], calls = { questions: 0, history: 0, writes: 0 };
  const context = vm.createContext({ uiText, uiLocale,
    $: id => nodes.get(id) || null, LANGUAGE: language, TYPES: getQuestionTypes(language === 'en'),
    window: { languageTrainerAI: { makeAIQueue }, dispatchEvent: event => events.push(event.detail) },
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
    localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    performance: { now: () => 100 }, languageKey: key => key, confirm: () => true,
    renderDaily() {}, renderHistory() { calls.history++; }, render() {},
    normalizeHiddenTypes: ids => Array.isArray(ids) ? ids : [],
    primeCelebrationAudio() {}, showPerfect() {}, dateText: String, durationText: String, accuracy: String,
    showQuestion() { calls.questions++; }, cancelDelay() { nodes.get('delayPanel').hidden = true; },
    dbOperation() { calls.writes++; throw new Error('Unexpected history write'); },
    check() {}, element: () => node(), questionLabel: q => q.type, combinedPrompt: q => q.prompt,
    answersFor: (w, q) => q.answers, questionPhotos: () => [],
  });
  const run = script => vm.runInContext(script, context);
  run(`let startedAt = null, writeBusy = false, switchingLanguage = false,
    startedTick = 0, roundAnswers = [], db = null, queue = [], errors = [], index = 0, correct = 0, checked = true,
    alternativeAnswer = '', words = [], hiddenQuestionTypes = new Set();`);
  run([
    section('// AI exercises are imported once', 'function openDatabase ('),
    section('function showTab (', 'const DIFFICULTY_SETTINGS'),
    section('const DIFFICULTY_SETTINGS', 'function syncQuestionTypeVisibility()'),
    section('function startAI (', 'let delayTimer'),
    section('async function finish (', '// Analytics are derived'),
    section('const WORKSPACE_KEY', 'let switchingLanguage = false'),
  ].join('\n'));
  run('restoreDifficultySettings()');
  return { run, nodes, stored, events, calls };
}
function fixture(language, mode = 'standard') {
  const words = [{ id: 'a', term: 'alpha', tags: [], questions: [] }, { id: 'b', term: 'two words', tags: [], questions: [] }];
  const request = makeAIRequest(words, { language, type: 'definition', period: 'all', count: 2, answerMode: mode, choiceMin: 4, choiceMax: 4, requestId: 'session' }, new Date(), () => 0.99);
  const raw = JSON.stringify({ format: 'language-trainer-ai-exercises', version: 2, requestId: request.requestId, language, type: request.type, answerMode: mode,
    questions: request.words.map(w => ({ wordId: w.id, mechanic: w.mechanic, prompt: 'A definition.', expectedAnswer: w.term, acceptedAlternatives: ['alternative'], distractors: Array.from({length: Math.max(0, (w.choiceCount || 0)-1)}, (_, i) => `wrong ${i}`), explanation: 'An explanation.' })) });
  return { request, raw };
}
for (const language of ['de', 'en']) {
  for (const mode of ['standard', 'tiles', 'typed', 'mixed']) {
    test(`AI ${language}/${mode}: lifecycle without the manual test page`, async () => {
      const { run, nodes, events, calls } = runtime(language);
      const { request, raw } = fixture(language, mode);
      assert.match(buildAIPrompt(request), /session/);
      run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
      assert.equal(nodes.get('trainingSession').hidden, false);
      assert.equal(nodes.get('aiTraining').hidden, true);
      assert.equal(nodes.get('testRound').hidden, false);
      assert.equal(run('queue.length'), 2);
      assert.equal(run('roundDelaySeconds'), 0);
      assert.throws(() => run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`));
      run("showTab('history')");
      assert.equal(nodes.get('trainingSession').hidden, true);
      run("showTab('aiTraining')");
      assert.equal(nodes.get('trainingSession').hidden, false);
      // A completed AI round must not enter the manual history persistence path.
      run("correct = 1; roundAnswers = [{verdict:'alternative'}]");
      await run('finish()');
      assert.equal(nodes.get('testResult').hidden, false);
      assert.match(nodes.get('score').textContent, /Acceptable: 1/);
      assert.equal(calls.writes, 0);
      nodes.get('restartTest').click();
      assert.equal(run('queue.length'), 2);
      assert.equal(nodes.get('testRound').hidden, false);
      run('errors = [{...queue[0], answer: "wrong"}]');
      await run('finish()');
      nodes.get('retryMistakes').click();
      assert.equal(run('queue.length'), 1);
      await run('finish()');
      nodes.get('backToSetup').click();
      assert.equal(run('aiSession'), null);
      assert.equal(nodes.get('trainingSession').hidden, true);
      assert.equal(nodes.get('aiTraining').hidden, false);
      assert.equal(events.at(-1), 'aiTraining');
    });
  }
}
test('AI recall delay is restored without reading the manual setup DOM', () => {
  const { run } = runtime('de', {'language-trainer-difficulty-settings-v1': {delay:true, seconds:7, hiddenTypes:[]}});
  const { request, raw } = fixture('de');
  run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  assert.equal(run('roundDelaySeconds'), 7);
});
test('removed manual tab falls back safely; shared workspace and visibility preferences remain writable', () => {
  const { run, nodes, stored } = runtime('de', {
    'language-trainer-workspace-v1': { count: '30', dictionarySearch: 'alpha' },
    'language-trainer-difficulty-settings-v1': { hiddenTypes: ['photo'], delay: true, seconds: 6 }
  });
  run("showTab('test'); restoreWorkspace(); saveDifficultySettings()");
  assert.equal(run('currentTab()'), 'dictionary');
  assert.equal(nodes.get('dictionarySearch').value, 'alpha');
  nodes.get('dictionarySearch').value = 'beta';
  run('saveWorkspace()');
  assert.equal(JSON.parse(stored.get('language-trainer-workspace-v1')).dictionarySearch, 'beta');
  assert.equal(JSON.parse(stored.get('language-trainer-workspace-v1')).count, undefined);
  const difficulty = JSON.parse(stored.get('language-trainer-difficulty-settings-v1'));
  assert.deepEqual(difficulty.hiddenTypes, ['photo']);
  assert.equal(difficulty.seconds, 6);
});
test('only AI Training can start a session; obsolete setup files and controls are absent', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const nav = readFileSync(new URL('../src/components/Navigation.jsx', import.meta.url), 'utf8');
  const shared = readFileSync(new URL('../src/components/TrainingSession.jsx', import.meta.url), 'utf8');
  assert.match(app, /<TrainingSession\s*\/>/);
  assert.doesNotMatch(app, /<Testing\b|pages\/Testing/);
  assert.doesNotMatch(nav, /\["test",/);
  for (const file of ['pages/Testing.jsx','test-setup-ui.js','test-setup-ui.css']) {
    assert.equal(existsSync(new URL('../src/'+file, import.meta.url)), false);
  }
  assert.match(shared, /aria-labelledby="aiTrainingTab"/);
  for (const id of ['trainingSession', 'testRound', 'testResult', 'answerForm', 'gapChoices', 'tilePanel']) {
    assert.equal([...shared.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1);
  }
  assert.doesNotMatch(source, /\b(?:buildQueue|hasManualTesting|applyAutoMechanic|updateAvailability|savePendingResult)\b/);
  assert.doesNotMatch(source, /\$\('(?:testSetup|testWordCount|startTest|typeFilters|tagFilters)'\)/);
});

test('previously saved history remains available to vocabulary statistics', () => {
  const history = [{ id: 'legacy', finishedAt: '2026-01-02T10:00:00Z', answers: [
    { term: 'alpha', ok: true }, { term: 'alpha', ok: false }, { term: 'beta', ok: true }
  ] }];
  const original = JSON.stringify(history);
  const ctx = vm.createContext({ uiText, uiLocale,  testHistory: history, words: [{ term: 'alpha', tags: ['old-tag'] }], normalize: s => s.trim() });
  vm.runInContext(section('function learningData ()', 'function renderLearnedList ('), ctx);
  const result = JSON.parse(JSON.stringify(vm.runInContext('learningData()', ctx)));
  assert.deepEqual(result.items.map(({term, total, right, tags}) => ({term, total, right, tags})), [
    {term:'alpha', total:2, right:1, tags:['old-tag']}, {term:'beta', total:1, right:1, tags:[]}
  ]);
  assert.equal(JSON.stringify(history), original);
});

for (const language of ['de', 'en']) {
  test(`separate settings tabs in ${language} preserve an active AI session`, () => {
    const { run, nodes, events } = runtime(language);
    const { request, raw } = fixture(language);
    run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
    for (const tab of ['trainingSettings', 'settings', 'trainingSettings']) {
      run(`showTab('${tab}')`);
      assert.equal(run('currentTab()'), tab);
      assert.equal(events.at(-1), tab);
      for (const id of ['dictionary', 'aiTraining', 'history', 'trainingSettings', 'settings', 'trainingSession']) {
        assert.equal(nodes.get(id).hidden, id !== tab, id);
      }
      assert.equal(run('queue.length'), 2);
      assert.ok(run('aiSession'));
    }
    run("showTab('aiTraining')");
    assert.equal(nodes.get('trainingSession').hidden, false);
    assert.equal(nodes.get('trainingSettings').hidden, true);
    assert.equal(nodes.get('settings').hidden, true);
  });
}

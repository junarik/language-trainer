import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
function runtime(manual = false, language = 'de', settings = {}) {
  const sharedIds = ['dictionary', 'aiTraining', 'history', 'settings', 'trainingSession',
    'testRound', 'testResult', 'viewHistory', 'restartTest', 'perfectBanner', 'delayPanel',
    'delayProgress', 'delayMessage', 'revealChoices', 'retrySaveResult', 'resultSaveStatus',
    'resultMeta', 'score', 'mistakes', 'retryMistakes', 'backToSetup', 'answerForm',
    'skipAnswer', 'nextAnswer', 'stopTest', 'dictionaryTag', 'dictionarySearch', 'learnedSort', 'learnedSearch'];
  const manualIds = ['test', 'testSetup', 'startTest', 'testWordCount', 'creationPeriod', 'includeNewQuestions',
    'includeOldQuestions', 'tagFilters', 'typeFilters', 'autoHard', 'adaptiveDifficulty', 'recallDelay', 'delaySeconds',
    'typedEnabled', 'typedMixed', 'clearTestTags', 'allTestTags', 'allTestTypes', 'noTestTypes', 'easyTestTypes', 'hardTestTypes'];
  const nodes = new Map([...sharedIds, ...(manual ? manualIds : [])].map(id => [id, node()]));
  for (const id of ['dictionaryTag', 'learnedSort']) nodes.get(id).options = [];
  if (manual) nodes.get('delaySeconds').value = '5';
  const stored = new Map(Object.entries(settings).map(([k, v]) => [k, JSON.stringify(v)]));
  const events = [], calls = { availability: 0, questions: 0, history: 0, saved: 0 };
  const context = vm.createContext({
    $: id => nodes.get(id) || null, LANGUAGE: language, TYPES: getQuestionTypes(language === 'en'),
    window: { languageTrainerAI: { makeAIQueue }, dispatchEvent: event => events.push(event.detail) },
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
    localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    performance: { now: () => 100 }, languageKey: key => key, confirm: () => true,
    syncMusic() {}, renderDaily() {}, renderHistory() { calls.history++; }, render() {},
    normalizeHiddenTypes: ids => Array.isArray(ids) ? ids : [],
    primeCelebrationAudio() {}, showPerfect() {}, dateText: String, durationText: String, accuracy: String,
    showQuestion() { calls.questions++; }, cancelDelay() { nodes.get('delayPanel').hidden = true; },
    updateAvailability() { calls.availability++; if (!manual) throw new Error('AI called manual availability'); },
    difficultyOptionsAvailable: () => ({ adaptive: true }),
    buildQueue: list => list, savePendingResult() { calls.saved++; },
    check() {}, element: () => node(), questionLabel: q => q.type, combinedPrompt: q => q.prompt,
    answersFor: (w, q) => q.answers, questionPhotos: () => [],
    eligibleWords: list => list,
  });
  const run = script => vm.runInContext(script, context);
  run(`let startedAt = null, pendingResult = null, writeBusy = false, switchingLanguage = false,
    startedTick = 0, roundAnswers = [], db = null, roundAdaptive = false, musicPreview = false,
    roundMusicMuted = false, queue = [], errors = [], index = 0, correct = 0, checked = true,
    alternativeAnswer = '', words = [], hiddenQuestionTypes = new Set();`);
  run([
    section('// Shared round state belongs', 'function openDatabase ('),
    section('function showTab (', "$('viewHistory').addEventListener"),
    section('const DIFFICULTY_SETTINGS', 'for (const id of [\n  \'autoHard\''),
    section('function start (source', 'let delayTimer'),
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
      const { run, nodes, events, calls } = runtime(false, language);
      const { request, raw } = fixture(language, mode);
      assert.match(buildAIPrompt(request), /session/);
      run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
      assert.equal(nodes.get('trainingSession').hidden, false);
      assert.equal(nodes.get('trainingSession').getAttribute('aria-labelledby'), 'aiTrainingTab');
      assert.equal(nodes.get('trainingSession').dataset.owner, 'aiTraining');
      assert.equal(nodes.get('aiTraining').hidden, true);
      assert.equal(nodes.get('testRound').hidden, false);
      assert.equal(run('queue.length'), 2);
      assert.equal(run('roundAdaptive'), false);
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
      assert.match(nodes.get('score').textContent, /Допустимих: 1/);
      assert.equal(calls.saved, 0);
      assert.equal(nodes.get('viewHistory').hidden, true);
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
      assert.equal(calls.availability, 0);
      assert.equal(events.at(-1), 'aiTraining');
    });
  }
}
test('manual testing retains its own setup, shared round, result and navigation', async () => {
  const { run, nodes, calls } = runtime(true);
  run("showTab('test'); words = [{id:'a', term:'alpha'}]; start()");
  assert.equal(nodes.get('test').hidden, true);
  assert.equal(nodes.get('trainingSession').hidden, false);
  assert.equal(nodes.get('trainingSession').getAttribute('aria-labelledby'), 'testTab');
  run('correct = 1');
  await run('finish()');
  assert.equal(calls.saved, 1);
  nodes.get('backToSetup').click();
  assert.equal(nodes.get('test').hidden, false);
  assert.equal(nodes.get('trainingSession').hidden, true);
});
test('AI recall delay is restored without reading the manual setup DOM', () => {
  const { run } = runtime(false, 'de', {'language-trainer-difficulty-settings-v1': {delay:true, seconds:7, hiddenTypes:[]}});
  const { request, raw } = fixture('de');
  run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  assert.equal(run('roundDelaySeconds'), 7);
});
test('removed manual tab falls back safely; shared workspace and visibility preferences remain writable', () => {
  const { run, nodes, stored } = runtime(false, 'de', {
    'language-trainer-workspace-v1': { count: '30', dictionarySearch: 'alpha' },
    'language-trainer-difficulty-settings-v1': { hiddenTypes: ['photo'], delay: true, seconds: 6 }
  });
  run("showTab('test'); restoreWorkspace(); saveDifficultySettings()");
  assert.equal(run('currentTab()'), 'dictionary');
  assert.equal(nodes.get('dictionarySearch').value, 'alpha');
  nodes.get('dictionarySearch').value = 'beta';
  run('saveWorkspace()');
  assert.equal(JSON.parse(stored.get('language-trainer-workspace-v1')).dictionarySearch, 'beta');
  assert.equal(JSON.parse(stored.get('language-trainer-workspace-v1')).count, '30');
  const difficulty = JSON.parse(stored.get('language-trainer-difficulty-settings-v1'));
  assert.deepEqual(difficulty.hiddenTypes, ['photo']);
  assert.equal(difficulty.seconds, 6);
});
test('round and result nodes are owned by one standalone component, not Testing', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const manual = readFileSync(new URL('../src/pages/Testing.jsx', import.meta.url), 'utf8');
  const shared = readFileSync(new URL('../src/components/TrainingSession.jsx', import.meta.url), 'utf8');
  assert.match(app, /<TrainingSession\s*\/>/);
  assert.match(manual, /id="testSetup"/);
  assert.doesNotMatch(manual, /id="(?:testRound|testResult|trainingSession)"/);
  for (const id of ['trainingSession', 'testRound', 'testResult', 'answerForm', 'gapChoices', 'tilePanel']) {
    assert.equal([...shared.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1);
  }
});

test('manual setup initialization and availability are safe when its DOM is absent', () => {
  const run = script => vm.runInContext(script, ctx);
  const ctx = vm.createContext({ $: () => null });
  run(section('// Shared round state belongs', 'function openDatabase ('));
  run(section('function drawTypeFilters (', 'function activeTypes ('));
  run(section('function syncCreationQuestionOptions()', 'const DIFFICULTY_SETTINGS'));
  assert.doesNotThrow(() => run('drawTypeFilters(); syncCreationQuestionOptions(); updateAvailability(); initManualSetupControls()'));
});

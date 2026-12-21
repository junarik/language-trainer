import { sampleAnswerTiles } from './fixtures/answer-tiles.mjs';
import { summarizeStreak } from '../src/services/learningStreak.js';
import * as mistakeReview from '../src/services/mistakeReview.js';
import { navigationPageIds } from '../src/services/navigationPages.js';
import * as savedAITests from '../src/services/savedAITests.js';
import * as aiTestLibrary from '../src/services/aiTestLibrary.js';
import * as aiSessionProgress from '../src/services/aiSessionProgress.js';
import { validateBackup } from '../src/services/backup.js';
import { uiText, uiLocale, partOfSpeechOptions, displayExercisePrompt } from "../src/i18n/index.js";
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
  const sharedIds = [...navigationPageIds, 'trainingSession',
    'testRound', 'testResult', 'sessionName', 'sessionResultTitle', 'restartTest', 'perfectBanner', 'delayPanel',
    'delayProgress', 'delayMessage', 'revealChoices', 'resultSaveStatus',
    'resultGoldAction', 'goldReward', 'goldRewardTitle', 'goldRewardCount', 'rewardDictionary', 'rewardMedal', 'rewardMedalFace', 'resultMeta', 'score', 'mistakes', 'retryMistakes', 'backToSetup', 'answerForm',
    'skipAnswer', 'nextAnswer', 'stopTest', 'pauseTest', 'roundSaveStatus', 'storageWarning', 'trainingPausedAI', 'trainingPausedProgress', 'historyPausedAI', 'historyPausedProgress', 'dictionaryTag', 'dictionarySearch', 'learnedSort', 'learnedSearch'];
  const nodes = new Map(sharedIds.map(id => [id, node()]));
  for (const id of ['dictionaryTag', 'learnedSort']) nodes.get(id).options = [];
  const stored = new Map(Object.entries(settings).map(([k, v]) => [k, JSON.stringify(v)]));
  const events = [], calls = { questions: 0, history: 0, writes: 0, records: [], alerts: [], fail: false, library: undefined, libraryFail: false };
  const context = vm.createContext({ uiText, uiLocale, displayExercisePrompt,
    $: id => nodes.get(id) || null, LANGUAGE: language, TYPES: getQuestionTypes(language === 'en'),
    window: { languageTrainerTestLibrary: {...aiTestLibrary, async mutateLibrary(db,language,paused,transform=x=>x) {
      if(calls.libraryFail) throw Error('library write failed');
      const history=JSON.parse(run('JSON.stringify(testHistory)'));
      calls.library=JSON.parse(JSON.stringify(transform(aiTestLibrary.migrateLibrary(calls.library,history,language,paused))));
      return {library:calls.library,history};
    }}, languageTrainerMistakes: mistakeReview, languageTrainerPageIds: navigationPageIds, languageTrainerAIProgress: aiSessionProgress, languageTrainerSavedTests: {...savedAITests, async commitSavedAttempt(db,record,language) {
      calls.writes++; if (calls.fail) throw new Error('write failed');
      const history = JSON.parse(run('JSON.stringify(testHistory)')), words = JSON.parse(run('JSON.stringify(words)'));
      const {recordToWrite, libraryToWrite, ...result} = savedAITests.planSavedAttempt(history,words,record,language,calls.library);
      if (libraryToWrite) { calls.library=JSON.parse(JSON.stringify(libraryToWrite)); result.library=calls.library; }
      if (recordToWrite) calls.records.push(JSON.parse(JSON.stringify(recordToWrite)));
      return result;
    }}, languageTrainerAI: { makeAIQueue }, dispatchEvent: event => events.push(event.detail) },
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
    localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: key => stored.delete(key) },
    performance: { now: () => 100 }, languageKey: key => key, confirm: () => true,
    renderDaily() {}, renderHistory() { calls.history++; }, render() {},
    normalizeHiddenTypes: ids => Array.isArray(ids) ? ids : [],
    primeCelebrationAudio() {}, playCelebration() {}, showPerfect() {}, dateText: String, durationText: String, accuracy: String,
    showQuestion() { calls.questions++; }, cancelDelay() { nodes.get('delayPanel').hidden = true; },
    async dbOperation(store, mode, action) { assert.equal(store, 'testHistory'); assert.equal(mode, 'readwrite'); calls.writes++; if (calls.fail) throw new Error('write failed'); return action({ put(record) { calls.records.push(JSON.parse(JSON.stringify(record))); } }); },
    setWriteBusy(value) { run('writeBusy = '+value); }, storageFailure() {}, alert(message) { calls.alerts.push(message); },
    check() {}, element: () => node(), questionLabel: q => q.type, combinedPrompt: q => q.prompt,
    answersFor: (w, q) => q.answers, questionPhotos: () => [],
  });
  const run = script => vm.runInContext(script, context);
  run(`let startedAt = null, writeBusy = false, switchingLanguage = false,
    startedTick = 0, roundAnswers = [], db = null, queue = [], errors = [], index = 0, correct = 0, checked = true,
    alternativeAnswer = '', testHistory = [], words = [], hiddenQuestionTypes = new Set();`);
  run([
    section('// The live round uses a local checkpoint', 'function openDatabase ('),
    section('function showTab (', 'const DIFFICULTY_SETTINGS'),
    section('const DIFFICULTY_SETTINGS', 'function shuffled ('),
    section('function snapshotAIRound (', 'let delayTimer'),
    section('async function finish (', '// Analytics are derived'),
    section('const WORKSPACE_KEY', 'let switchingLanguage = false'),
    section('async function refreshDictionaryWords ()', 'function durationText ('),
    section('// Library persistence is separate from attempts;', '// Full backup import bridge:'),
  ].join('\n'));
  run('restoreDifficultySettings()');
  return { run, nodes, stored, events, calls };
}
function fixture(language, mode = 'standard') {
  const words = [{ id: 'a', term: 'alpha', tags: [], questions: [] }, { id: 'b', term: 'two words', tags: [], questions: [] }];
  const request = makeAIRequest(words, { language, type: 'definition', period: 'all', count: 2, answerMode: mode, choiceMin: 4, choiceMax: 4, requestId: 'session' }, new Date(), () => 0.99);
  const raw = JSON.stringify({ format: 'language-trainer-ai-exercises', version: 2, requestId: request.requestId, language, type: request.type, answerMode: mode,
    questions: request.words.map((w, i) => ({ wordId: w.id, mechanic: (request.allowedAnswers[i % request.allowedAnswers.length].mode), prompt: 'A definition.', expectedAnswer: w.term, ...((request.allowedAnswers[i % request.allowedAnswers.length].mode) === 'tiles' ? {tiles: sampleAnswerTiles(w.term)} : {}), acceptedAlternatives: ['alternative'], distractors: Array.from({length: request.allowedAnswers[i % request.allowedAnswers.length].mode === 'standard' ? request.allowedAnswers.find(entry => entry.mode === 'standard').conditions.choiceCount - 1 : 0}, (_, i) => `wrong ${i}`), explanation: 'An explanation.' })) });
  return { request, raw };
}
for (const language of ['de', 'en']) {
  for (const mode of ['standard', 'tiles', 'typed', 'mixed']) {
    test(`AI ${language}/${mode}: lifecycle without the manual test page`, async () => {
      const { run, nodes, events, calls } = runtime(language);
      const { request, raw } = fixture(language, mode);
      assert.doesNotMatch(buildAIPrompt(request), /session/);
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
      // A completed AI round is persisted, including yellow verdicts.
      run("correct = 1; roundAnswers = [{term:queue[0].term,type:'definition',prompt:queue[0].q.prompt,answer:'alternative',accepted:queue[0].q.answers,ok:true,verdict:'alternative'}]");
      await run('finish()');
      assert.equal(nodes.get('testResult').hidden, false);
      assert.match(nodes.get('score').textContent, /Acceptable: 1/);
      assert.equal(calls.writes, 1);
      assert.equal(calls.records[0].correct, 1);
      assert.equal(calls.records[0].mode, 'ai-training');
      nodes.get('restartTest').click();
      assert.equal(run('queue.length'), 2);
      assert.equal(nodes.get('testRound').hidden, false);
      run('errors = [{...queue[0], answer: "wrong"}]; roundAnswers = [{term:queue[0].term,type:"definition",prompt:queue[0].q.prompt,answer:"wrong",accepted:queue[0].q.answers,ok:false,verdict:"wrong"}]');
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
  const ctx = vm.createContext({ savedTests:savedAITests, uiText, uiLocale,  testHistory: history, words: [{ term: 'alpha', tags: ['old-tag'] }], normalize: s => s.trim() });
  vm.runInContext(section('function learningData ()', 'function renderLearnedList ('), ctx);
  const result = JSON.parse(JSON.stringify(vm.runInContext('learningData()', ctx)));
  assert.deepEqual(result.items.map(({term, total, right, tags}) => ({term, total, right, tags})), [
    {term:'alpha', total:2, right:1, tags:['old-tag']}, {term:'beta', total:1, right:1, tags:[]}
  ]);
  assert.equal(JSON.stringify(history), original);
});

for (const language of ['de', 'en']) {
  test(`remaining settings tabs in ${language} preserve an active AI session`, () => {
    const { run, nodes, events } = runtime(language);
    const { request, raw } = fixture(language);
    run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
    for (const tab of ['settings', 'dashboard', 'aiLessons', 'myTests', 'reviewMistakes', 'lessonSettings', 'aiPrompts']) {
      run(`showTab('${tab}')`);
      assert.equal(run('currentTab()'), tab);
      assert.equal(events.at(-1), tab);
      for (const id of [...navigationPageIds, 'trainingSession']) {
        assert.equal(nodes.get(id).hidden, id !== tab, id);
      }
      assert.equal(run('queue.length'), 2);
      assert.ok(run('aiSession'));
    }
    // A legacy link to the retired settings page returns to AI Training.
    run("showTab('trainingSettings')");
    assert.equal(run('currentTab()'), 'aiTraining');
    assert.equal(nodes.get('trainingSession').hidden, false);
    assert.equal(nodes.has('trainingSettings'), false);
    assert.equal(nodes.get('settings').hidden, true);
  });
}

function recordAnswer(run, verdict) {
  run(`{
    const w = queue[roundAnswers.length];
    const answer = {term:w.term,type:'definition',prompt:w.q.prompt,answer:${JSON.stringify(verdict === 'wrong' ? 'wrong' : 'alternative')},accepted:w.q.answers,ok:${verdict !== 'wrong'},verdict:${JSON.stringify(verdict)}};
    roundAnswers.push(answer);
    if (answer.ok) correct++; else errors.push({...w, answer:answer.answer});
    checked=true;
    index=roundAnswers.length-1;
    checkpointAIRound();
  }`);
}
function reloadFrom(original, language) {
  return runtime(language, Object.fromEntries([...original.stored].map(([key,value]) => [key,JSON.parse(value)])));
}
for (const language of ['de', 'en']) {
  for (const mode of ['standard', 'tiles', 'typed', 'mixed']) {
    test(`save and exit, reload, resume and finish (${language}/${mode})`, async () => {
      const first = runtime(language);
      const { request, raw } = fixture(language, mode);
      const start = `startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`;
      first.run(start);
      const id = first.run('attemptId');
      recordAnswer(first.run, 'alternative');
      assert.equal(first.run('pauseAIRound()'), true);
      assert.equal(first.calls.writes, 0);
      assert.equal(first.nodes.get('trainingSession').hidden, true);
      assert.equal(first.nodes.get('trainingPausedAI').hidden, false);
      assert.equal(first.nodes.get('trainingPausedProgress').textContent, '1 of 2 questions answered');
      assert.throws(() => first.run(start), /unfinished test/);
      const second = reloadFrom(first, language);
      second.run('loadPausedAI()');
      assert.equal(second.nodes.get('historyPausedAI').hidden, false);
      await second.run('resumeAIRound()');
      assert.equal(second.run('index'), 1);
      assert.equal(second.run('attemptId'), id);
      assert.equal(second.run('correct'), 1);
      assert.equal(second.run('roundAnswers[0].verdict'), 'alternative');
      assert.equal(second.nodes.get('trainingPausedAI').hidden, true);
      recordAnswer(second.run, 'wrong');
      await second.run('finish()');
      const [saved] = second.calls.records;
      assert.equal(saved.id, id);
      assert.equal(saved.answered, 2);
      assert.equal(saved.correct, 1);
      assert.deepEqual(saved.answers.map(a => a.verdict), ['alternative','wrong']);
      assert.equal(second.run('testHistory.length'), 1);
      assert.equal(second.nodes.get('resultSaveStatus').textContent, 'Saved to test history.');
      assert.equal(await second.run('finish()'), false);
      assert.equal(second.calls.writes, 1);
      assert.equal(second.stored.has('language-trainer-ai-checkpoint-v1'+(language==='en'?'-en':'')), false);
      const languages = {de:{words:[],testHistory:[]},en:{words:[],testHistory:[]}};
      languages[language].testHistory.push(saved);
      assert.equal(validateBackup({format:'language-trainer-data',version:1,exportedAt:saved.finishedAt,languages}).languages[language].testHistory.length, 1);
    });
  }
}

test('all answers saved before exiting: resume commits once without re-answering', async () => {
  const first = runtime('en');
  const {request, raw} = fixture('en');
  first.run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  recordAnswer(first.run, 'exact');
  recordAnswer(first.run, 'wrong');
  first.run('pauseAIRound()');
  const next = reloadFrom(first, 'en');
  next.run('loadPausedAI()');
  await next.run('resumeAIRound()');
  assert.equal(next.calls.questions, 0);
  assert.equal(next.calls.writes, 1);
  assert.equal(next.nodes.get('testResult').hidden, false);
  assert.equal(next.calls.records[0].answers.length, 2);
});

test('failed history write preserves the session and checkpoint; retry saves it once', async () => {
  const r = runtime('de');
  const {request, raw} = fixture('de');
  r.run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  recordAnswer(r.run, 'wrong');
  r.calls.fail = true;
  assert.equal(await r.run('finish()'), false);
  assert.ok(r.run('startedAt'));
  assert.equal(r.run('testHistory.length'), 0);
  assert.equal(r.nodes.get('testRound').hidden, false);
  assert.ok(r.stored.has('language-trainer-ai-checkpoint-v1'));
  r.calls.fail = false;
  assert.equal(await r.run('finish()'), true);
  assert.equal(r.calls.records.length, 1);
  assert.equal(r.calls.records[0].answered, 1);
  assert.equal(r.calls.records[0].total, 2);
});

test('paused attempts are isolated by study language and can be discarded without a history write', () => {
  const german = runtime('de');
  const {request, raw} = fixture('de');
  german.run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  german.run('pauseAIRound()');
  const english = reloadFrom(german, 'en');
  english.run('loadPausedAI()');
  assert.equal(english.run('pausedAI'), null);
  german.run('discardPausedAI()');
  assert.equal(german.run('pausedAI'), null);
  assert.equal(german.calls.writes, 0);
  assert.equal(german.stored.has('language-trainer-ai-checkpoint-v1'), false);
});

test('committed history takes priority over a lingering checkpoint after reload', async () => {
  const r = runtime('en');
  const {request, raw} = fixture('en');
  r.run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  recordAnswer(r.run,'exact');
  const next = reloadFrom(r,'en');
  await r.run('finish()');
  next.run(`testHistory = ${JSON.stringify(r.calls.records)}`);
  next.run('loadPausedAI()');
  assert.equal(next.run('pausedAI'), null);
  assert.equal(next.stored.has('language-trainer-ai-checkpoint-v1-en'), false);
});

test('new AI history contributes to daily statistics without changing dictionary data', async () => {
  const r = runtime('de');
  const {request, raw} = fixture('de');
  r.run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
  recordAnswer(r.run,'exact'); recordAnswer(r.run,'wrong');
  await r.run('finish()');
  const history = r.calls.records;
  const dictionary = [{term:'unrelated',tags:[]}];
  const ctx = vm.createContext({ savedTests:savedAITests, testHistory:history, words:dictionary, normalize: s => s.trim() });
  vm.runInContext(section('function learningData ()', 'function renderLearnedList ('), ctx);
  const streak = summarizeStreak([history], new Date(history[0].finishedAt));
  assert.equal(streak.length,1);
  assert.equal(streak.days.at(-1).tests,1);
  assert.equal(vm.runInContext('learningData().items.length',ctx),2);
  assert.deepEqual(dictionary,[{term:'unrelated',tags:[]}]);
});

for (const language of ['de','en']) {
  test(`saved full test can be replayed after reload and does not promote vocabulary on ordinary perfect retakes (${language})`, async () => {
    const first = runtime(language);
    const { request, raw } = fixture(language,'mixed');
    first.run(`startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
    recordAnswer(first.run,'exact'); recordAnswer(first.run,'wrong');
    await first.run('finish()');
    const original = first.calls.records[0];
    assert.equal(original.fullAttempt,true);
    assert.equal(original.savedTest.queue.length,2);
    assert.equal(first.run('words.length'),0);
    const second = reloadFrom(first,language);
    second.run(`testHistory = ${JSON.stringify([original])}`);
    assert.equal(second.run(`retakeSavedTest(${JSON.stringify(original.id)})`),true);
    assert.notEqual(second.run('attemptId'),original.id);
    assert.equal(second.run('aiSession.testId'),original.savedTest.id);
    assert.deepEqual(JSON.parse(second.run('JSON.stringify(queue)')),original.savedTest.queue);
    assert.equal(second.run('correct'),0);
    recordAnswer(second.run,'exact');
    second.run('pauseAIRound()');
    await second.run('resumeAIRound()');
    assert.equal(second.run('aiSession.testId'),original.savedTest.id);
    recordAnswer(second.run,'exact');
    assert.equal(await second.run('finish()'),true);
    assert.equal(second.run('words.length'),0);
    assert.equal(second.run('testHistory.length'),2);
    const words = JSON.parse(second.run('JSON.stringify(words)'));
    second.nodes.get('restartTest').click();
    recordAnswer(second.run,'exact'); recordAnswer(second.run,'exact');
    await second.run('finish()');
    assert.deepEqual(JSON.parse(second.run('JSON.stringify(words)')),words);
  });
}

test('ended-early attempt retains every original question, but does not count as a completed mastery attempt', async () => {
  const r = runtime('en');
  const {request,raw}=fixture('en');
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'exact'); await r.run('finish()');
  assert.equal(r.calls.records[0].answered,1);
  assert.equal(r.calls.records[0].savedTest.queue.length,2);
  r.nodes.get('backToSetup').click();
  assert.equal(r.run(`retakeSavedTest(${JSON.stringify(r.calls.records[0].id)})`),true);
  recordAnswer(r.run,'exact'); recordAnswer(r.run,'exact'); await r.run('finish()');
  assert.equal(r.run('words.length'),0);
  r.nodes.get('restartTest').click();
  recordAnswer(r.run,'exact'); recordAnswer(r.run,'exact'); await r.run('finish()');
  assert.equal(r.run('words.length'),0);
});

test('mistakes-only retry cannot promote words even if its queue contains every original question', async () => {
  const r = runtime('en'); const {request,raw}=fixture('en');
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'wrong'); recordAnswer(r.run,'wrong'); await r.run('finish()');
  r.nodes.get('retryMistakes').click();
  recordAnswer(r.run,'exact'); recordAnswer(r.run,'exact'); await r.run('finish()');
  assert.equal(r.run('testHistory.length'),1);
  assert.equal(r.run('testHistory[0].fullAttempt'),true);
  assert.equal(r.run('testHistory[0].correct'),0);
  assert.equal(r.run('testHistory[0].reviewRounds[0].correct'),2);
  assert.equal(r.run('words.length'),0);
});

test('a yellow alternative is not mastery, even if the existing history accuracy is 100%', async () => {
  const r = runtime('en'); const {request,raw}=fixture('en');
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'exact'); recordAnswer(r.run,'exact'); await r.run('finish()');
  assert.equal(r.run('words.length'),0);
  r.nodes.get('restartTest').click();
  recordAnswer(r.run,'exact'); recordAnswer(r.run,'alternative'); await r.run('finish()');
  assert.equal(r.calls.records[1].correct,2);
  assert.equal(r.run('words.length'),0);
});

test('retake is blocked while another test is paused and old records cannot be replayed', async () => {
  const r=runtime('de'); const {request,raw}=fixture('de');
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'exact'); await r.run('finish()');
  r.nodes.get('backToSetup').click();
  r.run('testHistory.push({id:"legacy",mode:"ai-training"})');
  assert.equal(r.run('retakeSavedTest("legacy")'),false);
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  r.run('pauseAIRound()');
  assert.equal(r.run(`retakeSavedTest(${JSON.stringify(r.calls.records[0].id)})`),false);
  assert.ok(r.run('pausedAI'));
});

for (const language of ['de','en']) {
  test(`mistake review preserves original attempt across pause, reload and repeated rounds (${language})`, async () => {
    const r=runtime(language); const {request,raw}=fixture(language);
    r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
    recordAnswer(r.run,'wrong'); recordAnswer(r.run,'exact'); await r.run('finish()');
    const original=r.calls.records[0];
    r.nodes.get('retryMistakes').click();
    assert.equal(r.run('queue.length'),1);
    const reviewId=r.run('attemptId');
    r.run('pauseAIRound()');
    const resumed=reloadFrom(r,language);
    resumed.run(`testHistory = ${JSON.stringify([original])}`);
    resumed.run('loadPausedAI()'); await resumed.run('resumeAIRound()');
    assert.equal(resumed.run('aiSession.reviewParentId'),original.id);
    recordAnswer(resumed.run,'wrong');
    await resumed.run('finish()');
    assert.equal(resumed.run('testHistory.length'),1);
    assert.equal(resumed.run('testHistory[0].reviewRounds[0].id'),reviewId);
    resumed.nodes.get('retryMistakes').click();
    recordAnswer(resumed.run,'exact'); await resumed.run('finish()');
    const history=JSON.parse(resumed.run('JSON.stringify(testHistory)'));
    const {reviewRounds,...unchanged}=history[0];
    assert.deepEqual(unchanged,original);
    assert.equal(reviewRounds.length,2);
    assert.equal(reviewRounds[1].correct,1);
    assert.equal(resumed.run('words.length'),0);
    assert.match(resumed.nodes.get('resultSaveStatus').textContent,/No new test/);
    resumed.nodes.get('restartTest').click();
    recordAnswer(resumed.run,'exact'); recordAnswer(resumed.run,'exact'); await resumed.run('finish()');
    assert.equal(resumed.run('testHistory.length'),2);
    assert.equal(resumed.run('words.length'),0);
  });
}

test('legacy review rows are excluded from statistics and preserved with their original attempt', async () => {
  const r=runtime('en'); const {request,raw}=fixture('en');
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'wrong'); recordAnswer(r.run,'exact'); await r.run('finish()');
  const original=r.calls.records[0];
  const review={...original,id:'old-review',fullAttempt:false,total:1,answered:1,correct:1,startedAt:original.finishedAt,answers:[{...original.answers[0],ok:true,verdict:'exact'}]};
  const history=[original,review];
  assert.deepEqual(history.filter(savedAITests.isHistoryAttempt),[original]);
  assert.deepEqual(savedAITests.reviewRoundsFor(original,history,'en'),[review]);
  const ctx=vm.createContext({savedTests:savedAITests,testHistory:history,words:[],normalize:s=>s.trim()});
  vm.runInContext(section('function learningData ()','function renderLearnedList ('),ctx);
  const streak = summarizeStreak([history], new Date(original.finishedAt));
  assert.equal(streak.days.at(-1).tests,1);
  assert.equal(vm.runInContext('learningData().items.reduce((sum,w)=>sum+w.total,0)',ctx),2);
});

test('review write failure retains progress and committed review checkpoint cannot replay twice', async () => {
  const r=runtime('en'); const {request,raw}=fixture('en');
  r.run(`startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'wrong'); recordAnswer(r.run,'exact'); await r.run('finish()');
  r.nodes.get('retryMistakes').click();
  recordAnswer(r.run,'exact');
  const savedCheckpoint = reloadFrom(r,'en');
  r.calls.fail=true;
  assert.equal(await r.run('finish()'),false);
  assert.equal(r.run('testHistory.length'),1);
  assert.equal(r.run('testHistory[0].reviewRounds'),undefined);
  assert.ok(r.stored.has('language-trainer-ai-checkpoint-v1-en'));
  r.calls.fail=false;
  assert.equal(await r.run('finish()'),true);
  assert.equal(r.run('testHistory[0].reviewRounds.length'),1);
  savedCheckpoint.run(`testHistory = ${r.run('JSON.stringify(testHistory)')}`);
  savedCheckpoint.run('loadPausedAI()');
  assert.equal(savedCheckpoint.run('pausedAI'),null);
  assert.equal(savedCheckpoint.stored.has('language-trainer-ai-checkpoint-v1-en'),false);
  assert.equal(savedCheckpoint.calls.writes,0);
});


test('new AI generation persists exactly one library test before launching a round', async()=>{
  const r=runtime('en'); const {request,raw}=fixture('en');
  await r.run(`startLibraryAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  assert.equal(r.calls.library.length,1);assert.equal(r.run('testHistory.length'),0);
  assert.equal(r.run('aiSession.testId'),r.calls.library[0].id);assert.equal(r.run('aiSession.revision'),1);
  recordAnswer(r.run,'wrong');recordAnswer(r.run,'exact');await r.run('finish()');
  r.nodes.get('backToSetup').click();
  assert.equal(r.calls.records[0].savedTest.revision,1);
  await r.run(`reviewLibraryMistakes(${JSON.stringify(r.calls.library[0].id)})`);
  assert.equal(r.run('queue.length'),1);assert.equal(r.run('fullAttempt'),false);
  recordAnswer(r.run,'exact');await r.run('finish()');
  assert.equal(r.run('testHistory.length'),1);assert.equal(r.run('testHistory[0].reviewRounds.length'),1);
  r.nodes.get('backToSetup').click();
  await r.run(`practiceLibraryTest(${JSON.stringify(r.calls.library[0].id)})`);
  assert.equal(r.run('queue.length'),2);assert.equal(r.run('fullAttempt'),true);assert.equal(r.calls.library.length,1);
});
test('library write failure does not start a test or lose the original generated request',async()=>{
  const r=runtime('en');const {request,raw}=fixture('en');r.calls.libraryFail=true;
  await assert.rejects(r.run(`startLibraryAI(${JSON.stringify(request)},${JSON.stringify(raw)})`),/library write failed/);
  assert.equal(r.run('aiSession'),null);assert.equal(r.run('writeBusy'),false);assert.equal(r.calls.library,undefined);
});

// Regression: React calls the frozen public bridge in main.js, not the
// controller functions directly. Exercise that exact bridge in the fixture.
function libraryBridgeRuntime(language) {
  const r = runtime(language);
  r.run('db = {}; function initializeStorage() { return new Promise(() => {}); }');
  r.run(readFileSync(new URL('../public/legacy/main.js', import.meta.url), 'utf8'));
  return r;
}
test('detached result is saved once without navigating or replacing an active round', async () => {
  const r = libraryBridgeRuntime('en'); const {request,raw} = fixture('en');
  const args = `${JSON.stringify(request)},${JSON.stringify(raw)}`;
  r.run("showTab('dictionary')");
  assert.equal(await r.run(`window.languageTrainer.saveGeneratedAI(${args})`),request.requestId);
  assert.equal(r.run('currentTab()'),'dictionary');
  assert.equal(r.run('aiSession'),null);
  assert.equal(r.run(`window.languageTrainer.startGeneratedAI(${JSON.stringify(request.requestId)})`),false);
  await r.run(`window.languageTrainer.saveGeneratedAI(${args})`);
  assert.equal(r.calls.library.length,1);
  r.run("showTab('aiTraining')");
  assert.equal(r.run(`window.languageTrainer.startGeneratedAI(${JSON.stringify(request.requestId)})`),true);
  assert.equal(r.run('aiSession.testId'),request.requestId);
  await r.run(`window.languageTrainer.saveGeneratedAI(${args})`);
  assert.equal(r.calls.library.length,1);
  assert.equal(r.run('aiSession.testId'),request.requestId);
});
for (const language of ['en', 'de']) {
  test(`My Tests ${language}: public bridge reads, saves, edits, reviews and retakes`, async () => {
    const r = libraryBridgeRuntime(language);
    const { request, raw } = fixture(language);
    const bridge = 'window.languageTrainer';
    const empty = await r.run(`${bridge}.readTestLibrary()`);
    assert.equal(empty.language, language);
    assert.equal(empty.items.length, 0);
    await r.run(`${bridge}.startAI(${JSON.stringify(request)}, ${JSON.stringify(raw)})`);
    assert.equal(r.calls.library.length, 1);
    const id = r.calls.library[0].id;
    assert.equal(r.run('aiSession.testId'), id);
    assert.equal(r.run('aiSession.revision'), 1);
    recordAnswer(r.run, 'wrong'); recordAnswer(r.run, 'exact');
    await r.run('finish()');
    r.nodes.get('backToSetup').click();
    const saved = await r.run(`${bridge}.readTestLibrary()`);
    assert.equal(saved.items.length, 1);
    assert.equal(saved.items[0].attempts.length, 1);
    assert.equal(saved.items[0].canReview, true);
    const action = {kind: 'metadata', title: 'Renamed test', tags: ['B2']};
    const changed = await r.run(`${bridge}.changeLibraryTest(${JSON.stringify(id)}, 1, ${JSON.stringify(action)})`);
    assert.equal(changed.items[0].test.title, action.title);
    assert.equal(changed.items[0].test.revision, 1);
    await r.run(`${bridge}.reviewLibraryMistakes(${JSON.stringify(id)})`);
    assert.equal(r.run('queue.length'), 1);
    assert.equal(r.run('fullAttempt'), false);
    recordAnswer(r.run, 'exact'); await r.run('finish()');
    r.nodes.get('backToSetup').click();
    assert.equal(r.run('testHistory.length'), 1);
    await r.run(`${bridge}.practiceLibraryTest(${JSON.stringify(id)})`);
    assert.equal(r.run('queue.length'), 2);
    assert.equal(r.run('fullAttempt'), true);
    assert.equal(r.run('aiSession.testId'), id);
    recordAnswer(r.run, 'exact'); recordAnswer(r.run, 'exact'); await r.run('finish()');
    r.nodes.get('backToSetup').click();
    const mastered = await r.run(`${bridge}.readTestLibrary()`);
    assert.equal(mastered.items.length, 1);
    assert.equal(mastered.items[0].attempts.length, 2);
    assert.equal(mastered.items[0].test.deleted, false);
    assert.ok(mastered.items[0].test.gold);
    assert.equal(r.run('words.length'),0);
    const savedTest=mastered.items[0].test;
    const goldQueue=savedTest.queue.map(w=>({...w,q:{...w.q,type:'gap',prompt:'A new sentence with ___.'}}));
    const ready=await r.run(`${bridge}.changeLibraryTest(${JSON.stringify(id)}, ${savedTest.change}, ${JSON.stringify({kind:'gold-queue',queue:goldQueue})})`);
    assert.equal(ready.items.length,1);
    await r.run(`${bridge}.practiceLibraryTest(${JSON.stringify(id)}, 'gold')`);
    assert.equal(r.run('aiSession.stage'),'gold');
    assert.equal(r.run('aiSession.testId'),id);
    recordAnswer(r.run,'exact');
    assert.equal(r.run('pauseAIRound()'),true);
    await r.run('resumeAIRound()');
    assert.equal(r.run('aiSession.stage'),'gold');
    recordAnswer(r.run,'exact'); await r.run('finish()');
    assert.equal(r.run('words.length'),2);
    assert.equal(r.run('testHistory.at(-1).savedTest.stage'),'gold');
    assert.equal(r.nodes.get('goldReward').hidden,false);
    assert.equal(r.nodes.get('restartTest').hidden,true);
    assert.equal(r.nodes.get('retryMistakes').hidden,true);
    r.nodes.get('restartTest').click();
    assert.equal(r.run('startedAt'),null);
    r.nodes.get('backToSetup').click();
    assert.equal(r.run('selectedTab'),'myTests');
    const earned=await r.run(`${bridge}.readTestLibrary()`);
    assert.equal(earned.items.length,0);assert.equal(r.run('testHistory.length'),3);
    assert.equal(r.run('testLibrary[0].deleted'),true);assert.equal(r.run('testLibrary[0].queue'),undefined);
    assert.equal(r.run('retakeSavedTest(testHistory[0].id)'),false);
    assert.equal(r.run('retakeSavedTest(testHistory.at(-1).id)'),false);
    await assert.rejects(r.run(`${bridge}.practiceLibraryTest(${JSON.stringify(id)}, 'gold')`),/changed/);
    assert.ok(JSON.parse(r.run('JSON.stringify(words)')).every(w=>w.medals[0].kind==='standard' && w.questions.length===0));
  });
}

for (const language of ['en','de']) {
  test(`global review ${language}: public bridge, pause/resume, unlimited rounds and no quasi-tests`, async () => {
    const r=libraryBridgeRuntime(language); const {request,raw}=fixture(language);
    const bridge='window.languageTrainer';
    await r.run(`${bridge}.startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
    recordAnswer(r.run,'wrong'); recordAnswer(r.run,'wrong'); await r.run('finish()');
    // Opening the review page directly from results releases the completed session.
    r.run("showTab('reviewMistakes')");
    assert.equal(r.run('aiSession'),null);
    assert.equal((await r.run(`${bridge}.readMistakeReview()`)).items.length,2);
    await r.run(`${bridge}.startMistakeReview()`);
    assert.equal(r.run('fullAttempt'),false); assert.equal(r.run('aiSession.globalReview'),true);
    assert.equal(r.run('currentTab()'),'reviewMistakes');
    assert.equal(r.nodes.get('reviewMistakes').hidden,true);
    assert.equal(r.nodes.get('trainingSession').hidden,false);
    assert.equal(r.nodes.get('sessionName').textContent,'Review Mistakes');
    recordAnswer(r.run,'exact'); r.run('pauseAIRound()');
    assert.equal(r.run('currentTab()'),'reviewMistakes');
    assert.equal((await r.run(`${bridge}.readMistakeReview()`)).items.length,1);
    await r.run(`${bridge}.resumeAI()`);
    recordAnswer(r.run,'wrong'); await r.run('finish()');
    assert.equal(r.run('testHistory.filter(savedTests.isHistoryAttempt).length'),1);
    assert.equal(r.run('words.length'),0);
    assert.equal(r.nodes.get('restartTest').textContent,'Continue reviewing');
    await r.nodes.get('restartTest').click();
    assert.equal(r.run('queue.length'),1); recordAnswer(r.run,'alternative'); await r.run('finish()');
    await r.nodes.get('restartTest').click();
    assert.equal(r.run('queue.length'),1); recordAnswer(r.run,'exact'); await r.run('finish()');
    assert.equal(r.nodes.get('restartTest').hidden,true);
    r.nodes.get('backToSetup').click();
    assert.equal(r.run('currentTab()'),'reviewMistakes');
    assert.equal((await r.run(`${bridge}.readMistakeReview()`)).items.length,0);
    assert.equal(await r.run(`${bridge}.startMistakeReview()`),false);
    assert.equal((await r.run(`${bridge}.readTestLibrary()`)).items.length,1);
    assert.equal(r.run('testHistory.filter(savedTests.isHistoryAttempt).length'),1);
    assert.equal(r.run('words.length'),0);
  });
}


test('leaving a completed result for History or My Tests releases the session for a retake',async()=>{
  const r=libraryBridgeRuntime('en'); const {request,raw}=fixture('en');
  await r.run(`startLibraryAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  recordAnswer(r.run,'wrong');recordAnswer(r.run,'exact');await r.run('finish()');
  r.run("showTab('history')");
  assert.equal(r.run('aiSession'),null);
  assert.equal(r.run(`retakeSavedTest(${JSON.stringify(r.calls.records[0].id)})`),true);
  recordAnswer(r.run,'wrong');recordAnswer(r.run,'exact');await r.run('finish()');
  r.run("showTab('myTests')");
  assert.equal(r.run('aiSession'),null);
  const id=r.calls.library[0].id;
  await r.run(`reviewLibraryMistakes(${JSON.stringify(id)})`);
  assert.equal(r.run('queue.length'),1);
  recordAnswer(r.run,'exact');await r.run('finish()');
  r.run("showTab('myTests')");
  const data=await r.run('readTestLibrary()');
  assert.equal(data.items[0].canReview,false);
  assert.equal(data.items[0].attempts.length,2);
  assert.equal(data.items.length,1);
});

test('a stale checkpoint cannot revive a Gold-completed test', async()=>{
  const r=libraryBridgeRuntime('en'); const {request,raw}=fixture('en');
  const bridge='window.languageTrainer';
  await r.run(`${bridge}.startAI(${JSON.stringify(request)},${JSON.stringify(raw)})`);
  const id=r.run('aiSession.testId');
  recordAnswer(r.run,'exact');recordAnswer(r.run,'exact');await r.run('finish()');
  r.nodes.get('backToSetup').click();
  const {test}= (await r.run(`${bridge}.readTestLibrary()`)).items[0];
  const queue=test.queue.map(w=>({...w,q:{...w.q,type:'gap',prompt:'A fresh ___.'}}));
  await r.run(`${bridge}.changeLibraryTest(${JSON.stringify(id)},${test.change},${JSON.stringify({kind:'gold-queue',queue})})`);
  await r.run(`${bridge}.practiceLibraryTest(${JSON.stringify(id)},'gold')`);
  recordAnswer(r.run,'exact');assert.equal(r.run('pauseAIRound()'),true);
  const stale=JSON.parse(r.run('JSON.stringify(pausedAI)'));
  await r.run('resumeAIRound()');recordAnswer(r.run,'exact');await r.run('finish()');
  r.nodes.get('backToSetup').click();
  r.run(`pausedAI=${JSON.stringify(stale)}`);
  const result=await r.run(`${bridge}.readTestLibrary()`);
  assert.equal(result.items.length,0);assert.equal(result.paused,null);
  assert.equal(r.run('pausedAI'),null);
});

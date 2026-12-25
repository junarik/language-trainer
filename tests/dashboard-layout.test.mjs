import { navigationGroups, navigationPages, navigationPageIds } from '../src/services/navigationPages.js';
import * as studyLanguage from "../src/services/studyLanguage.js";
import { uiText, uiLocale, partOfSpeechOptions } from "../src/i18n/index.js";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const legacy = read('public/legacy/script.js').replace(/\r\n/g, '\n');
const session = read('src/components/TrainingSession.jsx');
const css = read('src/dashboard.css');

test('each learning stage has a floating tooltip even while the stage is locked', () => {
  const page = read('src/pages/MyTests.jsx');
  const stages = page.slice(page.indexOf('function StageInfo('), page.indexOf('function practiceLabel('));
  for (const [label, purpose] of [
    ['Recognition Test', 'recognizing the target words'],
    ['Recall Test', 'from memory'],
    ['Golden Test', 'earn a medal for each word']
  ]) {
    assert.match(stages, new RegExp(`label: '${label}'[^\\n]*\\n\\s+description: '[^']*${purpose}`));
  }
  const control = stages.match(/<Button ref=\{trigger\} size="small" className="cycle-stage-info"[\s\S]*?<\/Button>/)?.[0];
  assert.ok(control);
  assert.match(control, /aria-label=\{uiText\('About \{0\}', uiText\(label\)\)\}/);
  assert.match(control, /aria-describedby=\{id\}/);
  assert.match(control, /onPointerEnter=/);
  assert.match(control, /onFocus=/);
  assert.match(control, /onClick=/);
  assert.doesNotMatch(control, /disabled=/);
  assert.match(stages, /createPortal\([\s\S]*?role="tooltip"[\s\S]*?document\.body/);
  assert.match(stages, /event.key === 'Escape'/);
  assert.match(stages, /<StageInfo label=\{label\} description=\{description\} \/>/);
  assert.match(read('src/pages/my-tests.css'), /\.library-stage-tooltip\s*\{[^}]*position:fixed/);
});

test('dashboard keeps all twelve tabs in the sidebar and mounts a single round', () => {
  const app = read('src/App.jsx');
  const nav = read('src/components/Navigation.jsx');
  assert.match(app, /<aside className="app-rail"[^>]*>\s*<Header \/>\s*<Navigation \/>\s*<\/aside>/);
  assert.deepEqual(navigationPageIds, ['dashboard','achievements','aiTraining','myTests','aiAssessments','aiLessons','reviewMistakes','dictionary','history','lessonSettings','settings']);
  assert.deepEqual(navigationGroups.map(g => g.label), ['Overview','Learn','Review','Analytics','Preferences']);
  assert.match(nav, /navigationGroups.map/);
  assert.match(app, /navigationPages.filter\(page => page.placeholder\)/);
  assert.deepEqual(navigationPages.filter(p=>p.placeholder).map(p=>p.id), ['dashboard','lessonSettings']);
  assert.match(app, /<MyTests \/>/);
  assert.match(app, /<Achievements \/>/);
  assert.doesNotMatch(app, /AIPrompts/);
  assert.match(read('src/components/DevelopmentPage.jsx'), /uiText\("Under development"\)/);
  assert.equal((app.match(/<TrainingSession\s*\/>/g) || []).length, 1);
  assert.match(css, /:has\(#trainingSession:not\(\[hidden\]\) #testRound:not\(\[hidden\]\)\)/);
});

test('round layout retains submit, feedback, answer modes and the return to My Tests', () => {
  for (const id of ['answerForm', 'answer', 'gapChoices', 'tilePanel', 'checkAnswer', 'skipAnswer', 'retryAlternative', 'acceptAlternative', 'nextAnswer', 'feedback', 'review', 'stopTest', 'ltAnswerFormHint']) {
    assert.equal((session.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
  }
  assert.match(session, /<form id="answerForm">[\s\S]*<footer className="session-feedback-bar">[\s\S]*id="checkAnswer"[^>]*type="submit"[\s\S]*<\/footer>\s*<\/form>/);
  assert.match(session, /id="pauseTest"[^>]*>[\s\S]*?\{uiText\("My Tests"\)\}/);
  for (const verdict of ['good', 'bad', 'lt-alternative-feedback']) assert.ok(css.includes(`#feedback.${verdict}`));
});

test('numbered progress is a read-only snapshot of the engine including yellow alternatives', () => {
  const from = legacy.indexOf('function publishRoundProgress () {');
  const to = legacy.indexOf('function showQuestion () {', from);
  assert.ok(from >= 0 && to > from);
  const events = [];
  const context = vm.createContext({ uiText, uiLocale,
    index: 2, queue: [{}, {}, {}, {}], roundAnswers: [{verdict:'exact'}, {verdict:'wrong'}, {verdict:'alternative'}],
    CustomEvent: class { constructor(type, {detail}) {this.type=type; this.detail=detail;} },
    window: {dispatchEvent: event => events.push(event)}
  });
  vm.runInContext(legacy.slice(from, to) + '\npublishRoundProgress()', context);
  assert.deepEqual(JSON.parse(JSON.stringify(events[0])), {type:'trainer:round-progress', detail:{current:2,total:4,verdicts:['exact','wrong','alternative']}});
  context.index = 0;
  context.roundAnswers = [];
  vm.runInContext('publishRoundProgress()', context);
  assert.deepEqual(JSON.parse(JSON.stringify(events[1].detail)), {current:0,total:4,verdicts:[]});
  assert.match(legacy, /\$\('testProgress'\)\.value = index\s+publishRoundProgress\(\)/);
  assert.match(legacy, /\$\('testProgress'\)\.value = index \+ 1\s+publishRoundProgress\(\)/);
});

test('startup no longer accesses the removed dictionary term field', () => {
  assert.doesNotMatch(legacy, /\$\('term'\)/);
  const startup = legacy.slice(0, legacy.indexOf('const starterWords'));
  for (const language of ['de', 'en']) {
    const nodes = new Map(['languageDE','languageEN','languageName','answer'].map(id => [id, {setAttribute(){}}]));
    const context = vm.createContext({ window:{languageTrainerStudy:studyLanguage,languageTrainerI18n:{uiText,uiLocale,partOfSpeechOptions}}, document:{getElementById:id=>nodes.get(id)||null}, location:{hash:'#'+language} });
    vm.runInContext(startup, context);
    assert.equal(nodes.get('answer').lang, language);
  }
});


test('Settings sits at the bottom of the desktop sidebar with a responsive mobile grid', () => {
  const desktop = css.slice(css.indexOf('@media (min-width: 701px)'), css.indexOf('.trainer-shell .app-rail nav button::before'));
  assert.match(desktop, /\.app-rail \{ display: grid; grid-template-rows: auto minmax\(0, 1fr\);/);
  assert.match(desktop, /\.app-rail nav \{[^}]*min-height: 0;[^}]*flex-direction: column;/);
  assert.match(desktop, /#settingsTab \{ margin-top: auto; \}/);
  assert.match(css, /@media \(max-width: 700px\) \{[\s\S]*?\.app-rail nav \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test('training preferences live on AI Training rather than a separate settings page', () => {
  const app = read('src/App.jsx');
  const general = read('src/pages/Settings.jsx');
  const training = read('src/pages/AITraining.jsx');
  const source = read('src/components/training/TrainingWordSource.jsx');
  const controls = read('src/components/training/TrainingPresetSettings.jsx');
  const grid = read('src/components/training/TrainingPresetGrid.jsx');
  assert.equal((app.match(/<Settings\s*\/>/g) || []).length, 1);
  assert.doesNotMatch(app, /<TrainingSettings|pages\/TrainingSettings/);
  assert.match(general, /id='settings' role='tabpanel' aria-labelledby='settingsTab' hidden/);
  for (const component of ['InterfaceLanguageSettings', 'DataManagement']) assert.ok(general.includes(`<${component} />`));
  assert.doesNotMatch(general, /<TrainingPresetSettings/);
  assert.match(training, /dictionarySettings=\{<TrainingPresetSettings/);
  assert.match(source, /\{!manual && dictionarySettings\}/);
  assert.match(controls, /Applies to all AI Training modes/);
  assert.match(controls, /AI_MAX_WORDS/);
  assert.match(controls, /Object.entries\(AI_PERIODS\)/);
  assert.match(controls, /aria-invalid=\{!validCount\}/);
  assert.match(training, /selectionInvalid=\{!manual && !validDictionaryCount\}/);
  assert.match(training, /!manual && !validDictionaryCount/);
  assert.match(training, /savePreset\(id, changes\)/);
  assert.doesNotMatch(training, /showTab\('trainingSettings'\)/);
  assert.doesNotMatch(grid, /onSettings|Training preferences/);
  assert.doesNotMatch(grid, /training-mode-options|onWrittenType|Exercise type/);
  assert.doesNotMatch(training, /onWrittenType/);
  assert.match(grid, /<TrainingArtwork kind=\{p.id\}/);
  for (const id of ['trainingChoiceMin', 'trainingChoiceMax', 'trainingTileMin', 'trainingTileMax', 'trainingTileExtras', 'resetTrainingSettings', 'questionTypeVisibility']) {
    assert.ok(!legacy.includes(`$('${id}')`), id);
    assert.ok(!general.includes(`id='${id}'`), id);
  }
  for (const id of ['answerSound', 'celebrationSound', 'effectVolume']) assert.ok(general.includes(`id='${id}'`), id);
  assert.match(css, /@media \(max-width: 480px\) \{[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(read('src/components/training/training-presets.css'), /@media \(max-width:620px\).*training-dictionary-settings-grid/);
  assert.match(read('src/styles.css'), /\.app-brand h1::before \{/);
  assert.doesNotMatch(read('src/styles.css'), /^h1::before /m);
  assert.match(read('src/pages/MyTests.jsx'), /className="workspace-page-title"/);
  assert.match(read('src/pages/ReviewMistakes.jsx'), /className="workspace-page-title"/);
});

test('parts of speech are available only in dictionary source and used by both preview and generation', () => {
  const source = read('src/components/training/TrainingWordSource.jsx');
  const page = read('src/pages/AITraining.jsx');
  const grid = read('src/components/training/TrainingPresetGrid.jsx');
  assert.match(source, /\{!manual && <fieldset className="training-dictionary-parts" disabled=\{busy\}/);
  assert.match(source, /onDictionaryParts\(\[\]\)/);
  assert.match(page, /presetRequestOptions\(presetId, configs\[presetId\], dictionaryParts\)/);
  assert.match(page, /onDictionaryParts=\{setDictionaryParts\}/);
  assert.match(grid, /presetAvailability\(p.id, config, source.words, new Date\(\), dictionaryParts\)/);
});

test('word source buttons show manual entry first and manual entry is the default', () => {
  const source = read('src/components/training/TrainingWordSource.jsx');
  const page = read('src/pages/AITraining.jsx');
  assert.match(source, /aria-pressed=\{manual\}[^>]*onClick=\{\(\) => onMode\('manual'\)\}[\s\S]*aria-pressed=\{!manual\}[^>]*onClick=\{\(\) => onMode\('dictionary'\)\}/);
  assert.match(page, /\[wordSource, setWordSource\] = useState\('manual'\)/);
});

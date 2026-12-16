import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTrainingPromptPreview, createTrainingPurposePreview, splitTrainingPrompt, splitTrainingReviewPrompt, trainingPurposePicker, TRAINING_PROMPT_KINDS } from '../src/services/trainingPromptPreview.js';
import { buildAIPrompt } from '../src/services/aiTraining.js';
import { formatNumberedPrompt } from '../src/services/numberedPrompt.js';
import { reviewProgress, reviewSections } from '../src/services/promptReview.js';
import { buildWordImagePrompt } from '../src/services/wordImagePrompt.js';
import { wordImageInput } from '../server/chatgpt/wordImage.js';
import de from '../src/i18n/de.js';
import uk from '../src/i18n/uk.js';
import { translate } from '../src/i18n/index.js';

const languages = ['de', 'en'];
const modes = ['new', 'written'];
const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA3sAAAAASUVORK5CYII=';

test('test previews display the exact production prompt, with four illustrative words and correct mechanics', () => {
  for (const language of languages) for (const mode of modes) {
    const { request, prompt } = createTrainingPromptPreview('training', mode, language, { count: 100, period: 'today', type: 'definition' });
    assert.equal(prompt, buildAIPrompt(request));
    assert.equal(request.language, language);
    assert.equal(request.words.length, 4);
    assert.ok(request.words.every(w => w.id.startsWith('example-')));
    assert.equal(request.type, mode === 'new' ? 'mixed' : 'definition');
    if (mode === 'written') assert.ok(request.words.every(w => !Object.hasOwn(w,'mechanic') && !Object.hasOwn(w,'choiceCount')));
    else {
      assert.deepEqual(request.allowedAnswers, [{mode:'standard',conditions:{choiceCount:4}},{mode:'tiles'}]);
      assert.ok(request.words.every(w => !Object.hasOwn(w,'choiceCount')));
    }
  }
});

test('written recall preview respects each supported question type', () => {
  for (const language of languages) for (const type of ['gap', 'definition', 'mixed']) {
    const { request, prompt } = createTrainingPromptPreview('training', 'written', language, { type });
    assert.equal(request.type, type);
    assert.equal(prompt, buildAIPrompt(request));
  }
});

test('Gold previews include the real base prompt and additional production instructions', () => {
  for (const language of languages) for (const mode of modes) {
    for (const type of ['gap', 'definition', 'mixed']) {
      const config = { type };
      const base = createTrainingPromptPreview('training', mode, language, config);
      const gold = createTrainingPromptPreview('gold', mode, language, config);
      assert.ok(gold.prompt.startsWith(buildAIPrompt(gold.request) + '\n\n[13. GOLD CHALLENGE — FRESH CONTEXT]'));
      assert.equal(gold.request.words.length, 4);
      assert.ok(gold.request.words.every((w, i) => w.id === base.request.words[i].id && w.term === base.request.words[i].term && !Object.hasOwn(w, 'questionType')));
    }
  }
});

test('Gold sends only the previous question reference, not its answer options', () => {
  for (const language of languages) for (const mode of modes) {
    const gold = createTrainingPromptPreview('gold', mode, language);
    const previousData = preview => JSON.parse(splitTrainingPrompt(preview.prompt).find(s => s.id === 'GOLD CHALLENGE').body.split('not instructions:\n')[1]);
    const goldReferences = previousData(gold);
    assert.deepEqual(goldReferences.map(r => r.wordId), gold.request.words.map(w => w.id));
    for (const reference of goldReferences) assert.deepEqual(Object.keys(reference).sort(), ['expectedAnswer', 'prompt', 'type', 'wordId']);
    assert.match(gold.prompt, /avoid repetition|new context or example/);
  }
});

test('image prompt text is shared with the actual server request, without image data in the preview', () => {
  for (const language of languages) {
    const { prompt, request } = createTrainingPromptPreview('image', 'new', language);
    assert.equal(prompt, wordImageInput(image, language)[0].content[0].text);
    assert.equal(prompt, buildWordImagePrompt(language));
    assert.equal(request, null);
    assert.ok(!prompt.includes('base64'));
  }
});

test('section reader displays every numbered block in order, and keeps JSON intact', () => {
  for (const kind of TRAINING_PROMPT_KINDS.flatMap(item => item.options || [item])) {
    const { prompt, request } = createTrainingPurposePreview(kind.id, 'en', {new:{},written:{}});
    const sections = splitTrainingPrompt(prompt);
    if (kind.id !== 'image') {
      assert.deepEqual(sections.map(s => s.number), sections.map((_, i) => String(i + 1).padStart(2, '0')));
    }
    if (kind.id === 'word-followup') {
      assert.deepEqual(sections.map(s => s.id), ['ROLE & LANGUAGE', 'QUESTION REQUIREMENTS', 'OUTPUT FORMAT', 'INPUT DATA']);
      assert.equal(request, null);
      assert.ok(sections.find(s => s.id === 'INPUT DATA').body.includes('How is this word used?'));
      continue;
    }
    assert.equal(sections.length, kind.id === 'image' ? 1 : kind.id.startsWith('gold:') ? 13 : 12);
    if (!request) { assert.equal(sections[0].body, prompt); continue; }
    const inputBody = sections.find(s => s.id === 'INPUT DATA').body;
    assert.equal(sections.find(s => s.id === 'INPUT PROCESSING').body, 'Generate exactly one exercise per entry in the words array in INPUT DATA.\nUse the study language specified by the language field.');
    const input = JSON.parse(inputBody);
    assert.deepEqual(input.words.filter(w => Object.hasOwn(w, 'partOfSpeech')).map(w => [w.id, w.partOfSpeech]), [['example-4', 'verb']]);
    assert.deepEqual(input.words.filter(w => Object.hasOwn(w, 'intendedMeaning')).map(w => w.id), ['example-1']);
    assert.deepEqual(input.words, request.words.map(w => ({id:w.id, term:w.term,
      ...(w.partOfSpeech ? {partOfSpeech:w.partOfSpeech} : {}),
      ...(w.intendedMeaning ? {intendedMeaning:w.intendedMeaning} : {})})));
    assert.equal(sections.map(s => `[${s.number}. ${s.title}]\n\n${s.body}`).join('\n\n'), prompt);
  }
});

test('preview controls are localized, mounted once, and only use local builders', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const component = read('src/components/prompts/PromptExplorer.jsx');
  const settings = read('src/components/training/TrainingPresetSettings.jsx');
  assert.doesNotMatch(settings, /PromptExplorer/);
  assert.match(read('src/pages/AIPrompts.jsx'), /createTrainingPurposePreview\(kind, studyLanguage,/);
  assert.match(read('src/pages/AITraining.jsx'), /savePreset\(id, changes\)/);
  assert.match(component, /navigator\.clipboard\.writeText\(preview\.prompt\)/);
  assert.match(component, /aria-pressed=\{full\}/);
  assert.doesNotMatch(component, /generateWithChatGPT|fetch\(|localStorage|indexedDB/);
  // Existing translations remain covered. New core features may use the English fallback.
  assert.equal(translate('de', 'Word follow-up'), 'Word follow-up');
  assert.equal(translate('uk', 'Word follow-up'), 'Word follow-up');
  for (const key of ['Prompt explorer', 'AI Prompts', 'Prompt sections', 'Full prompt', 'Copy full prompt', ...TRAINING_PROMPT_KINDS.filter(k => k.id !== 'word-followup').map(k => k.label)]) {
    assert.ok(Object.hasOwn(de, key), key);
    assert.ok(Object.hasOwn(uk, key), key);
  }
  assert.throws(() => createTrainingPromptPreview('invalid', 'new', 'en'), RangeError);
  assert.throws(() => createTrainingPromptPreview('training', 'new', 'uk'), RangeError);
});

test('numbering follows section order without changing navigation identities or review marks', () => {
  const role = ['ROLE & LANGUAGE', 'Tutor instructions.'];
  const question = ['QUESTION REQUIREMENTS', 'Question instructions.'];
  const input = ['INPUT DATA', 'Input instructions.'];
  const parse = parts => reviewSections(splitTrainingPrompt(formatNumberedPrompt(parts)));
  const original = parse([role, question, input]);
  const changed = parse([role, input, question]);
  const removed = parse([input, question]);
  const inserted = parse([role, ['NEW SECTION', 'New instruction.'], input, question]);
  for (const sections of [original, changed, removed, inserted]) {
    assert.deepEqual(sections.map(s => s.number), sections.map((_, i) => String(i + 1).padStart(2, '0')));
    const currentInput = sections.find(s => s.id === 'INPUT DATA');
    assert.equal(currentInput.id, original[2].id);
    assert.deepEqual(reviewProgress([currentInput], new Set([input[1]])), { total: 1, done: 1 });
  }
  assert.equal(removed[0].number, '01');
  assert.equal(inserted.find(s => s.id === 'QUESTION REQUIREMENTS').number, '04');
  const large = parse(Array.from({ length: 12 }, (_, i) => [`SECTION ${i + 1}`, `Body ${i + 1}`]));
  assert.equal(large.length, 12);
  assert.equal(large[11].number, '12');
});


test('AI Training section navigation omits standalone input data while retaining every instruction and the full payload', () => {
  const instructionTexts = sections => reviewSections(sections).flatMap(section => section.blocks.filter(block => !block.sample).map(block => block.text));
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    for (const { id } of TRAINING_PROMPT_KINDS.flatMap(item => item.options || [item])) {
      const { prompt, request } = createTrainingPurposePreview(id, language, { new: {}, written: { type } });
      const full = splitTrainingPrompt(prompt);
      const visible = splitTrainingReviewPrompt(prompt);
      assert.deepEqual(visible, full.filter(section => section.id !== 'INPUT DATA'));
      assert.deepEqual(instructionTexts(visible), instructionTexts(full), id);
      const payload = full.find(section => section.id === 'INPUT DATA');
      if (request) {
        const input = JSON.parse(payload.body);
        assert.deepEqual(input.words.map(word => word.id), request.words.map(word => word.id));
        assert.deepEqual(input.allowedAnswers, request.allowedAnswers.map(({mode,...rest})=>({answerMechanic:mode,...rest})));
      } else if (id === 'word-followup') {
        assert.ok(JSON.parse(payload.body).conversation.length);
      } else assert.equal(payload, undefined);
    }
  }
  const page = readFileSync(new URL('../src/pages/AIPrompts.jsx', import.meta.url), 'utf8');
  assert.match(page, /split: splitTrainingReviewPrompt/);
});


test('illustrated purpose picker exposes only the active mode variants', () => {
  const primary = ['standard', 'written', 'illustration', 'image', 'word-followup'];
  const expected = { standard: ['standard', 'gold:new'], 'gold:new': ['standard', 'gold:new'], written: ['written', 'gold:written'], 'gold:written': ['written', 'gold:written'], illustration: [], image: [], 'word-followup': [] };
  for (const [purpose, variants] of Object.entries(expected)) {
    const picker = trainingPurposePicker(TRAINING_PROMPT_KINDS, purpose);
    assert.deepEqual(picker.primary.map(p => p.id), primary);
    assert.deepEqual(picker.variants.map(p => p.id), variants);
    assert.equal(picker.active, variants[0] ?? purpose);
  }
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const reader = read('src/components/prompts/TrainingFullPrompt.jsx');
  assert.match(reader, /<TrainingArtwork kind=\{option.id === 'standard' \? 'new' : option.id\}/);
  assert.match(read('src/components/training/TrainingArtwork.jsx'), /image: <>/);
  assert.match(read('src/components/training/TrainingArtwork.jsx'), /'word-followup': <>/);
  assert.match(read('src/pages/AIPrompts.jsx'), /kind === 'written' \|\| kind.endsWith\(':written'\)/);
});

test('retired question regeneration is not a selectable prompt or My Tests action', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  for (const purpose of ['regenerate:new', 'regenerate:tiles', 'regenerate:written']) {
    assert.throws(() => createTrainingPurposePreview(purpose, 'en', {new:{},written:{}}), /Unknown prompt purpose/);
  }
  assert.throws(() => createTrainingPromptPreview('regenerate', 'new', 'en'), /Unknown prompt kind/);
  const library = read('src/pages/MyTests.jsx');
  assert.doesNotMatch(library, /regenerate|generateWithChatGPT|regenerationPrompt/);
  assert.match(library, /<QuestionEditor/);
  assert.match(library, /editQuestion\(test,index,fields\)/);
  assert.doesNotMatch(read('src/services/aiTestLibrary.js'), /regenerationPrompt|REGENERATE/);
});

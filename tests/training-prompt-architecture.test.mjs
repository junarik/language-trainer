import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrainingPromptArchitecture } from '../src/services/trainingPromptArchitecture.js';
import { buildAIPrompt, exercisePromptSections } from '../src/services/aiPrompts.js';
import { TRAINING_PROMPT_KINDS, createTrainingPurposePreview, splitTrainingPrompt } from '../src/services/trainingPromptPreview.js';
import { makeAIRequest, makeAIQueue } from '../src/services/aiTraining.js';
import { readFileSync } from 'node:fs';
import { promptPurposes, reviewProgress, reviewSections } from '../src/services/promptReview.js';

test('architecture covers reusable live instructions, including response instructions but excluding standalone JSON samples', () => {
  for (const language of ['en', 'de']) {
    const nodes = createTrainingPromptArchitecture(language).flatMap(group => group.items);
    const actual = new Set(nodes.filter(node => !node.draft).flatMap(node => node.blocks.map(block => block.text)));
    const expected = new Set();
    for (const type of ['gap', 'definition', 'mixed']) for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const preview = createTrainingPurposePreview(id, language, { new: {}, written: { type } });
      for (const section of reviewSections(splitTrainingPrompt(preview.prompt))) {
        for (const block of section.blocks) {
          if (block.sample) continue;
          expected.add(block.text);
        }
      }
    }
    assert.deepEqual(actual, expected);
    assert.ok(!nodes.some(node => node.id === 'base:INPUT DATA'));
    assert.ok(nodes.some(node => node.id === 'base:OUTPUT FORMAT'));
    assert.deepEqual(createTrainingPromptArchitecture(language)[0].subgroups.map(group => group.label), ['General Instructions', 'Input JSON', 'Output JSON']);
    assert.ok(nodes.every(node => node.id.startsWith('preview:') ? node.blocks.length === 0 : node.blocks.length > 0));
    for (const node of nodes) assert.equal(new Set(node.blocks.map(block => block.text)).size, node.blocks.length);
    assert.deepEqual(nodes.filter(node => ['standard', 'tiles', 'typed'].includes(node.id)).map(node => node.id), ['standard', 'tiles', 'typed']);
  }
});

test('a dedicated input example article displays the full synthetic payload without adding reviewable instructions', () => {
  for (const language of ['en', 'de']) {
    const presets = { new: { count: 25 }, written: { type: 'definition' } };
    const nodes = createTrainingPromptArchitecture(language, presets).flatMap(group => group.items);
    const input = nodes.find(node => node.id === 'preview:input-data');
    const inputGroup = createTrainingPromptArchitecture(language, presets)[0].subgroups.find(group => group.id === 'input');
    assert.equal(inputGroup.items.at(-1).id, input.id);
    assert.equal(input.title, 'Illustrative INPUT DATA');
    assert.deepEqual(input.blocks, []);
    const processing = nodes.find(node => node.id === 'base:INPUT PROCESSING');
    assert.equal(processing.title, 'Input processing');
    assert.equal(processing.blocks.length, 1);
    assert.equal(processing.blocks[0].text, 'Generate exactly one exercise per entry in the words array in INPUT DATA.\nUse the study language specified by the language field.');
    assert.ok(!Object.hasOwn(processing, 'inputExample'));
    assert.equal(inputGroup.items[0].id, processing.id);
    assert.ok(!nodes.some(node => node.id === 'base:INPUT STRUCTURE'));
    const { prompt, request } = createTrainingPurposePreview('standard', language, presets);
    const sections = splitTrainingPrompt(prompt);
    assert.equal(sections.find(section => section.id === 'INPUT PROCESSING').body, processing.blocks[0].text);
    const data = sections.filter(section => section.id === 'INPUT DATA');
    assert.equal(data.length, 1);
    assert.equal(input.inputExample, data[0].body);
    const parsed = JSON.parse(input.inputExample);
    assert.equal(parsed.language, language);
    assert.deepEqual(parsed.allowedQuestionTypes, request.allowedQuestionTypes);
    assert.deepEqual(parsed.allowedAnswers, request.allowedAnswers.map(({mode,...rest})=>({answerMechanic:mode,...rest})));
    assert.equal(parsed.words.length, 4);
    assert.ok(parsed.words.every(word => word.id.startsWith('example-')));
    assert.ok(parsed.words.every(word => !Object.hasOwn(word, 'mechanic') && !Object.hasOwn(word, 'questionType')));
    assert.deepEqual(nodes.filter(node => Object.hasOwn(node, 'inputExample')).map(node => node.id), [input.id]);
    assert.ok(!input.blocks.some(block => block.text === input.inputExample));
    assert.deepEqual(reviewProgress([input], new Set([input.inputExample])), { total: 0, done: 0 });
    const reviewed = new Set(nodes.flatMap(node => node.blocks.map(block => block.text)));
    assert.deepEqual(reviewProgress(nodes, reviewed), reviewProgress(nodes.filter(node => node !== input), reviewed));
    assert.doesNotMatch(prompt, /Illustrative INPUT DATA|Preview only/);
    assert.equal(buildAIPrompt(request), prompt);
  }
  const component = readFileSync(new URL('../src/components/prompts/TrainingPromptArchitecture.jsx', import.meta.url), 'utf8');
  assert.match(component, /Illustrative INPUT DATA — Standard Practice/);
  assert.match(component, /This example is not added to AI prompts/);
  assert.match(component, /<pre[^>]*>\{item\.inputExample\}<\/pre>/);
  assert.match(component, /item\.inputExample !== undefined \? <article/);
  assert.match(component, /item\.inputExample === undefined && item\.outputExample === undefined && <span>/);
  assert.match(component, /node\.inputExample !== undefined \? <small>Preview only<\/small> : node\.outputExample !== undefined \? <small>Included in prompt/);
  assert.match(component, /find\(node => node\.blocks\.length > 0 && !complete\(node\)\)/);
  assert.match(component, /item\.id === 'base:INPUT PROCESSING' \? \(\) => onSelect\('preview:input-data'\)/);
});

test('word properties are four separate bullet lines in the live instruction and reader', () => {
  const expected = [
    '- words[].id — Identifies the input word.',
    '- words[].term — Specifies the target word.',
    '- words[].intendedMeaning — Optional learner-supplied meaning or context.',
    '- words[].partOfSpeech — Optional. Use the specified part of speech when provided; otherwise, determine the appropriate part of speech independently.'
  ];
  for (const language of ['en', 'de']) {
    const node = createTrainingPromptArchitecture(language)[0].items.find(node => node.id === 'base:WORD PROPERTIES');
    assert.equal(node.blocks.length, 1);
    assert.deepEqual(node.blocks[0].text.split('\n'), expected);
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt, request } = createTrainingPurposePreview(id, language, { new: {}, written: {} });
      if (!request) continue;
      const section = splitTrainingPrompt(prompt).find(section => section.id === 'WORD PROPERTIES');
      assert.equal(section.body, node.blocks[0].text);
    }
  }
});

test('base subgroups separate general rules, input interpretation and output instructions', () => {
  for (const language of ['en', 'de']) {
    const base = createTrainingPromptArchitecture(language)[0];
    const [general, input, output] = base.subgroups;
    assert.deepEqual(base.items.map(node => node.id), base.subgroups.flatMap(group => group.items.map(node => node.id)));
    assert.equal(new Set(base.items.map(node => node.id)).size, base.items.length);
    const text = group => group.items.flatMap(node => node.blocks.map(block => block.text)).join('\n');
    assert.doesNotMatch(text(general), /(?:Input|Output) JSON example|words\[\]|questions\[\]/);
    assert.match(text(input), /Randomly choose a question type for each word from the allowedQuestionTypes array/);
    assert.match(text(input), /Randomly choose an answer mechanic for each word from the allowedAnswers array/);
    assert.doesNotMatch(text(input), /words\[\]\.questionType/);
    assert.equal(input.items.find(node => node.id === 'base:QUESTION TYPE SELECTION').blocks.length, 1);
    assert.doesNotMatch(text(input), /Output JSON example/);
    assert.match(text(output), /Return a JSON array containing all exercises of the test/);
    assert.match(text(output), /expectedAnswer/);
    assert.doesNotMatch(text(output), /Input JSON example|Randomly choose/);
  }
});

test('production composition uses only selected mechanic and question modules; common text is inherited', () => {
  const presets = { new: {}, written: {} };
  const purposes = [['standard', ['standard', 'tiles', 'gap', 'definition', 'illustration']], ['gold:new', ['typed', 'gap', 'definition']]];
  for (const [purpose, expected] of purposes) {
    const { request } = createTrainingPurposePreview(purpose, 'en', presets);
    const sections = exercisePromptSections(request);
    const owners = new Set(sections.flatMap(section => section.fragments.map(fragment => fragment.module)));
    assert.deepEqual(owners, new Set(['base', 'response-contract', ...expected]));
    const actual = buildAIPrompt(request);
    assert.deepEqual(splitTrainingPrompt(actual).map(section => section.body), sections.map(section => section.fragments.map(fragment => fragment.text).join('\n\n')));
  }
});

test('reviewing a module instruction updates all assembled occurrences without new storage keys', () => {
  const node = createTrainingPromptArchitecture('en').flatMap(group => group.items).find(node => node.id === 'tiles');
  const marks = new Set(node.blocks.map(block => block.text));
  assert.deepEqual(reviewProgress([node], marks), { total: node.blocks.length, done: node.blocks.length });
  for (const id of ['standard']) {
    const preview = createTrainingPurposePreview(id, 'en', { new: {} });
    const blocks = reviewSections(splitTrainingPrompt(preview.prompt)).flatMap(section => section.blocks);
    assert.ok(node.blocks.every(block => blocks.some(candidate => candidate.text === block.text && marks.has(candidate.text))));
  }
  const gold = createTrainingPurposePreview('gold:new', 'en', {new:{}});
  const typed = createTrainingPromptArchitecture('en').flatMap(group => group.items).find(node => node.id === 'typed');
  assert.ok(typed.blocks.every(block => gold.prompt.includes(block.text)));
});

test('question clarity rules belong to their question type, not the shared base', () => {
  const gapRule = 'Avoid gaps that leave the intended answer unclear.';
  const definitionRule = 'Avoid vague definitions.';
  const mediaBan = 'No photos, videos, external links or Markdown.';
  for (const language of ['en', 'de']) {
    const nodes = createTrainingPromptArchitecture(language).flatMap(group => group.items);
    for (const [rule, owner] of [[gapRule, 'gap'], [definitionRule, 'definition']]) {
      assert.deepEqual(nodes.filter(node => node.blocks.some(block => block.text.includes(rule))).map(node => node.id), [owner]);
    }
    for (const type of ['gap', 'definition', 'mixed']) {
      // Recall/Gold requires typing, but it no longer has a separate preset.
      const request = makeAIRequest([{id:'example',term:'gehen'}],
        {language,type,answerMode:'typed',count:1,period:'all',requestId:'type-clarity'});
      const prompt = buildAIPrompt(request);
      assert.equal(prompt.includes(gapRule), type !== 'definition');
      assert.equal(prompt.includes(definitionRule), type !== 'gap');
      assert.ok(!prompt.includes(mediaBan));
      assert.ok(prompt.includes('Do not include additional text or Markdown fences'));
      assert.ok(prompt.includes('Avoid artificial contexts and questions that reveal their own answer.'));
    }
  }
});

test('generic type selection is shared by all training, with Gold using previous-question references', () => {
  const randomRule = 'Randomly choose a question type for each word from the allowedQuestionTypes array in the JSON input.';
  const assignedRule = 'Use the specified question type for each exercise.';
  for (const language of ['en', 'de']) {
    for (const type of ['gap', 'definition', 'mixed']) {
      const presets = { new: {}, written: { type } };
      for (const id of ['standard', 'gold:new', 'illustration']) {
        const { prompt, request } = createTrainingPurposePreview(id, language, presets);
        assert.equal(prompt.split(randomRule).length - 1, 1, id);
        assert.doesNotMatch(prompt, /words\[\]\.questionType/, id);
        assert.equal(prompt.includes('instead of random question-type selection, use definition if the previous type is gap, and gap if the previous type is definition'), id.startsWith('gold:'), id);
        assert.ok(!prompt.includes(assignedRule), id);
        assert.doesNotMatch(prompt, /most suitable question type|approximately balanced mix|including within each answer mechanic/);
        assert.ok(request.words.every(word => !Object.hasOwn(word, 'questionType')));
        const data = JSON.parse(splitTrainingPrompt(prompt).find(section => section.id === 'INPUT DATA').body);
        assert.ok(data.words.every(word => !Object.hasOwn(word, 'questionType')));
      }
    }
  }
});


test('mechanic blocks contain generation instructions without input assignments', () => {
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    const presets = { new: {}, written: { type } };
    const nodes = new Map(createTrainingPromptArchitecture(language, presets).flatMap(group => group.items).map(node => [node.id, node]));
    for (const [mechanic, purpose] of [['standard', 'standard'], ['tiles', 'standard'], ['typed', 'gold:new']]) {
      const block = nodes.get(mechanic).blocks.find(block => block.section === 'ANSWER MECHANICS');
      assert.ok(block);
      if (mechanic === 'standard') assert.match(block.text, /choiceCount/);
      assert.doesNotMatch(block.text, /words\[\]\.mechanic/);
      const { prompt, request } = createTrainingPurposePreview(purpose, language, presets);
      assert.ok(prompt.includes(block.text));
      const payload = JSON.parse(reviewSections(splitTrainingPrompt(prompt)).find(s => s.id === 'INPUT DATA').blocks.find(b => b.sample).text);
      assert.ok(payload.allowedAnswers.some(entry => entry.answerMechanic === mechanic));
      assert.equal(payload.words.length, request.words.length);
      if (mechanic === 'tiles') {
        const output = nodes.get(mechanic).blocks.find(block => block.section === 'OUTPUT FORMAT');
        assert.match(output.text, /tiles\.parts.*tiles\.extras/);
        assert.match(output.text, /tiles\.parts in any order/);
        assert.doesNotMatch(output.text, /with spaces inserted|separator/);
        assert.doesNotMatch(output.text, /empty distractors array/);
        assert.ok(prompt.includes(output.text));
      } else if (mechanic === 'standard') {
        assert.ok(!nodes.get(mechanic).blocks.some(block => block.section === 'OUTPUT FORMAT'));
      }
    }
    for (const questionType of ['gap', 'definition']) {
      const block = nodes.get(questionType).blocks.find(block => block.section === 'QUESTION TYPE');
      assert.ok(block);
      assert.doesNotMatch(block.text, /words\[\]\.questionType|allowedQuestionTypes/);
    }
    assert.match(nodes.get('base:QUESTION TYPE SELECTION').blocks[0].text, /allowedQuestionTypes/);
    assert.match(nodes.get('base:WORD PROPERTIES').blocks[0].text, /words\[\]\.intendedMeaning/);
    assert.match(nodes.get('base:ANSWER TYPE SELECTION').blocks[0].text, /allowedAnswers/);
    assert.ok(nodes.get('gold').blocks.some(block => block.text.includes('words[].id') && block.text.includes('prompt, type and expectedAnswer')));
    assert.ok(!nodes.has('regenerate'));
    assert.ok(nodes.get('word-followup').blocks.some(block => block.text.includes('exercise.term') && block.text.includes('final user entry in conversation')));
    assert.ok([...nodes.values()].every(node => node.blocks.every(block => !/JSON example \(partial|illustrative fragments|Array examples show structure/.test(block.text))));
    assert.ok([...nodes.values()].every(node => !Object.hasOwn(node, 'inputExamples')));
  }
});

test('mechanic modules are included by allowed answers even for a single word', () => {
  const options = { language: 'en', type: 'mixed', answerMode: 'mixed', period: 'all', count: 1, requestId: 'one-word', choiceMin: 7, choiceMax: 7 };
  for (const random of [() => 0, () => .99]) {
    const request = makeAIRequest([{ id: 'real-id', term: 'real-vocabulary' }], options, new Date(), random);
    const mechanic = 'standard';
    const other = mechanic === 'tiles' ? 'standard' : 'tiles';
    const fragments = exercisePromptSections(request).flatMap(section => section.fragments);
    assert.ok(fragments.some(fragment => fragment.module === mechanic));
    assert.ok(fragments.some(fragment => fragment.module === other));
    const prompt = buildAIPrompt(request);
    const data = JSON.parse(reviewSections(splitTrainingPrompt(prompt)).find(s => s.id === 'INPUT DATA').blocks.find(b => b.sample).text);
    assert.equal(data.words.length, 1);
    assert.equal(data.words[0].term, 'real-vocabulary');
    assert.ok(!Object.hasOwn(data.words[0], 'mechanic'));
    assert.deepEqual(data.allowedAnswers, [{answerMechanic:'standard',conditions:{choiceCount:7}},{answerMechanic:'tiles'}]);
    assert.ok(!Object.hasOwn(data.words[0], 'choiceCount'));
    if (mechanic === 'standard') assert.match(prompt, /the number of answer options specified by conditions\.choiceCount of the standard answerMechanic/);
  }
});

test('the two reader views use the same instruction text and no detached JSON examples', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const page = read('src/pages/AIPrompts.jsx');
  assert.match(page, />Prompt Blocks</);
  assert.match(page, />Prompts to AI</);
  for (const component of ['TrainingPromptArchitecture', 'PromptExplorer']) {
    const source = read(`src/components/prompts/${component}.jsx`);
    assert.match(source, /<PromptInstructionText text=\{block.text\}/);
    assert.doesNotMatch(source, /inputExamples|onOpenJson|initialTarget/);
  }
  assert.match(read('src/components/prompts/PromptExplorer.jsx'), /writeText\(preview.prompt\)/);
  assert.doesNotMatch(read('src/components/prompts/PromptInstructionText.jsx'), /partial, illustrative only|prompt-inline-json/);
  assert.doesNotMatch(read('src/components/prompts/TrainingPromptArchitecture.jsx'), /including its JSON references/);
});

test('AI input omits internal headers, but output is a bare array across all exercise purposes', () => {
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt, request } = createTrainingPurposePreview(id, language, { new: {}, written: { type } });
      if (!request) continue;
      const sections = reviewSections(splitTrainingPrompt(prompt));
      const sample = section => JSON.parse(sections.find(s => s.id === section).blocks.find(b => b.sample).text);
      const input = sample('INPUT DATA');
      assert.deepEqual(Object.keys(input), ['language', 'allowedQuestionTypes', 'allowedAnswers', 'words']);
      assert.equal(input.language, request.language);
      assert.deepEqual(input.allowedAnswers, request.allowedAnswers.map(({mode,...rest})=>({answerMechanic:mode,...rest})));
      const output = sample('OUTPUT FORMAT');
      assert.ok(Array.isArray(output));
      assert.equal(output[0].wordId, request.words[0].id);
      assert.match(prompt, /Return a JSON array containing all exercises of the test/);
      assert.doesNotMatch(prompt, /language-trainer-ai-exercises|requestId|top-level type/);
    }
  }
});

test('actual input retains vocabulary and never sends legacy per-word question-type assignments', () => {
  for (const language of ['en', 'de']) {
    const base = createTrainingPromptArchitecture(language)[0].items;
    const { request } = createTrainingPurposePreview('standard', language, { new: {}, written: {} });
    const prompt = buildAIPrompt(request);
    const data = JSON.parse(splitTrainingPrompt(prompt).find(section => section.id === 'INPUT DATA').body);
    assert.equal(data.language, language);
    assert.deepEqual(data.allowedQuestionTypes, request.allowedQuestionTypes);
    assert.deepEqual(data.words, request.words.map(({ id, term, partOfSpeech, intendedMeaning, mechanic }) => ({
      id, term, ...(partOfSpeech ? { partOfSpeech } : {}), ...(intendedMeaning ? { intendedMeaning } : {})
    })));

    // A recovered old request can contain assignments; they are not sent in new prompts.
    const partial = { ...request, words: request.words.map((word, i) => i === 0 ? { ...word, questionType: 'definition' } : word) };
    const section = exercisePromptSections(partial).find(section => section.title === 'QUESTION TYPE SELECTION');
    const partialRule = section.fragments.find(fragment => fragment.module === 'base');
    assert.match(partialRule.text, /allowedQuestionTypes/);
    assert.equal(partialRule.text, base.find(node => node.id === 'base:QUESTION TYPE SELECTION').blocks[0].text);
    assert.doesNotMatch(buildAIPrompt(partial), /words\[\]\.questionType/);
    const actual = JSON.parse(splitTrainingPrompt(buildAIPrompt(partial)).find(section => section.id === 'INPUT DATA').body);
    assert.deepEqual(actual, data);
  }
});

// A full exercise array is the only output example. Gold additionally sends
// real earlier questions; word follow-up sends real context and expects text.
test('all training purposes omit partial JSON fragments and keep only their actual payloads and complete response contract', () => {
  const obsolete = /JSON example \(partial|illustrative fragments|Array examples show structure|<study language code>|<selected question type>|<piece 1>|<previous question>|<learner question>/;
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    const presets = { new: {}, written: { type } };
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt, request } = createTrainingPurposePreview(id, language, presets);
      assert.doesNotMatch(prompt, obsolete, id);
      if (id === 'image') continue; // Independent image extraction has its own complete success/failure responses.
      const sections = reviewSections(splitTrainingPrompt(prompt));
      const samples = sections.flatMap(section => section.blocks.filter(block => block.sample).map(block => section.id));
      assert.deepEqual(samples, request ? ['OUTPUT FORMAT', 'INPUT DATA', ...(id.startsWith('gold:') ? ['GOLD CHALLENGE'] : [])] : ['INPUT DATA'], id);
      for (const block of sections.flatMap(section => section.blocks).filter(block => !block.sample)) {
        assert.doesNotMatch(block.text, /^(?:\{|\[)/m, id);
      }
      if (!request) {
        const input = JSON.parse(sections.find(section => section.id === 'INPUT DATA').body);
        assert.equal(input.exercise.studyLanguage, language === 'de' ? 'German' : 'English');
        assert.equal(input.conversation.at(-1).role, 'user');
        continue;
      }
      const data = JSON.parse(sections.find(section => section.id === 'INPUT DATA').body);
      assert.deepEqual(data.allowedQuestionTypes, request.allowedQuestionTypes);
      assert.deepEqual(data.allowedAnswers, request.allowedAnswers.map(({mode,...rest})=>({answerMechanic:mode,...rest})));
      assert.deepEqual(data.words.map(word => word.id), request.words.map(word => word.id));
      const example = JSON.parse(sections.find(section => section.id === 'OUTPUT FORMAT').blocks.find(block => block.sample).text);
      const question = example[0];
      assert.equal(example.length, request.type === 'illustration' ? 2 : 4);
      assert.equal(question.answerMechanic, request.allowedAnswers[0].mode);
      assert.equal(Object.hasOwn(question, 'svg'), request.type === 'illustration');
      assert.ok(request.allowedQuestionTypes.includes(question.questionType));
      if (id.startsWith('gold:')) {
        const previous = JSON.parse(sections.find(section => section.id === 'GOLD CHALLENGE').blocks.find(block => block.sample).text);
        assert.deepEqual(previous.map(question => question.wordId), data.words.map(word => word.id));
        assert.ok(data.words.every(word => !Object.hasOwn(word, 'questionType')));
        assert.match(prompt, /use definition if the previous type is gap, and gap if the previous type is definition/);
      }
    }
    const groups = createTrainingPromptArchitecture(language, presets);
    for (const block of groups.flatMap(group => group.items).flatMap(node => node.blocks)) {
      assert.doesNotMatch(block.text, obsolete);
    }
  }
});

test('INPUT DATA links have matching payloads; Input processing opens the dedicated preview article', async () => {
  const { findPromptInputDataHeading } = await import('../src/services/promptInputLinks.js');
  for (const language of ['en', 'de']) {
    const groups = createTrainingPromptArchitecture(language);
    const linked = groups.flatMap(group => group.items).flatMap(node => node.blocks).filter(block => /\bINPUT DATA\b/.test(block.text));
    assert.ok(linked.length >= 2); // Base role and Gold Challenge reference.
    for (const block of linked) {
      const { prompt, request } = createTrainingPurposePreview(block.purposes[0], language, { new: {}, written: {} });
      assert.ok(prompt.includes(block.text));
      const target = findPromptInputDataHeading(prompt);
      assert.ok(target);
      assert.match(target.text, /^\[\d+\. INPUT DATA\]$/);
      const input = JSON.parse(prompt.slice(target.index + target.text.length, target.end));
      assert.equal(input.language, language);
      assert.deepEqual(input.words.map(word => word.id), request.words.map(word => word.id));
    }
  }
  assert.equal(findPromptInputDataHeading('Use INPUT DATA.\n{ "words": [] }'), null);
  assert.equal(findPromptInputDataHeading('Use INPUT DATA.\n[12. INPUT DATA]\n\n{}').text, '[12. INPUT DATA]');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  assert.match(read('src/components/prompts/PromptInstructionText.jsx'), /href=\{input \? \'#training-prompt-input-data\'/);
  assert.match(read('src/components/prompts/TrainingFullPrompt.jsx'), /id: 'training-prompt-input-data', ref: inputDataHeading/);
  assert.match(read('src/components/prompts/TrainingFullPrompt.jsx'), /scrollIntoView\(\{ block: 'start' \}\)/);
  assert.match(read('src/components/prompts/TrainingPromptArchitecture.jsx'), /onOpenInputData\(block.purposes\[0\]\)/);
  assert.match(read('src/pages/AIPrompts.jsx'), /initialKind=\{familyId === 'training' \? trainingPreviewTarget : null\}/);
});

test('output example hyperlinks point to the existing complete response example for each exercise purpose', () => {
  for (const language of ['en', 'de']) for (const type of ['mixed', 'gap', 'definition']) {
    const presets = { new: {}, written: { type } };
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt, request } = createTrainingPurposePreview(id, language, presets);
      if (!request) continue;
      const section = reviewSections(splitTrainingPrompt(prompt)).find(s => s.id === 'OUTPUT FORMAT');
      assert.ok(section.blocks.some(b => !b.sample && b.text.includes('Every exercise must contain:') && b.text.includes('- questionType')));
      const samples = section.blocks.filter(b => b.sample);
      assert.equal(samples.length, 1);
      const json = JSON.parse(samples[0].text);
      assert.ok(Array.isArray(json));
      assert.equal(json[0].wordId, 'example-1');
      assert.equal(json[0].answerMechanic, request.allowedAnswers[0].mode);
      assert.equal(Object.hasOwn(json[0], 'tiles'), request.allowedAnswers[0].mode === 'tiles');
    }
  }
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  assert.match(read('src/components/prompts/PromptInstructionText.jsx'), /#training-prompt-output-example/);
  assert.match(read('src/components/prompts/TrainingPromptArchitecture.jsx'), /onOpenOutputExample=\{item.id === 'base:OUTPUT FORMAT' \? \(\) => onSelect\('preview:output-data'\)/);
  assert.match(read('src/pages/AIPrompts.jsx'), /setTrainingPreviewSection\('output-example-link'\)/);
  assert.match(read('src/components/prompts/TrainingFullPrompt.jsx'), /initialSection === 'output-example-link'\) jumpTo\(outputExample\)/);
  assert.match(read('src/components/prompts/TrainingPromptArchitecture.jsx'), /Input JSON has a local example; the Output JSON example is included in the AI prompt/);
  const reader = read('src/components/prompts/TrainingFullPrompt.jsx');
  assert.match(reader, /id: 'training-prompt-output-example', ref: outputExample/);
  assert.match(reader, /onClick=\{\(\) => jumpTo\(outputExample\)\}/);
  assert.match(reader, /target.current\?\.scrollIntoView\(\{ block: 'start' \}\)/);
});

test('training full-prompt tiles preserve every purpose and jump to the real response example', async () => {
  const { findTrainingPromptOutputTarget, findPromptInputDataHeading } = await import('../src/services/promptInputLinks.js');
  for (const language of ['en', 'de']) for (const type of ['mixed', 'gap', 'definition']) {
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt, request } = createTrainingPurposePreview(id, language, { new: {}, written: { type } });
      const output = findTrainingPromptOutputTarget(prompt);
      assert.ok(output, id);
      assert.equal(prompt.slice(output.index, output.index + output.text.length), output.text);
      if (request) {
        const expected = reviewSections(splitTrainingPrompt(prompt)).find(s => s.id === 'OUTPUT FORMAT').blocks.find(b => b.sample);
        assert.equal(output.text, expected.text, id);
        assert.equal(output.json, true);
        assert.equal(JSON.parse(output.text)[0].wordId, 'example-1');
        assert.ok(output.index < findPromptInputDataHeading(prompt).index);
      } else if (id === 'image') {
        assert.equal(output.json, true);
        assert.ok(Array.isArray(JSON.parse(output.text).words));
      } else {
        assert.equal(output.json, false);
        assert.match(output.text, /OUTPUT FORMAT/);
      }
    }
  }
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const reader = read('src/components/prompts/TrainingFullPrompt.jsx');
  assert.match(reader, /primary.map\(option => <Button/);
  assert.match(reader, /aria-pressed=\{active === option.id\}/);
  assert.match(reader, /onClick=\{\(\) => onSelect\(option.id\)\}/);
  assert.match(reader, /Go to output JSON/);
  assert.doesNotMatch(reader, /prompt-explorer-sections|prompt-review-toolbar|Mark reviewed/);
  assert.match(read('src/pages/AIPrompts.jsx'), /fullPromptOnly=\{familyId === 'training'\}/);
});

// The preview labels sample input without changing the source text or anchors.
test('training full prompt explicitly labels sample input data only in the reader', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const reader = read('src/components/prompts/TrainingFullPrompt.jsx');
  assert.ok(reader.includes("displayText: input.text.replace('INPUT DATA]', 'INPUT DATA — EXAMPLE]')"));
  assert.ok(reader.includes('{target.displayText ?? target.text}'));
  assert.ok(reader.includes('position = target.index + target.text.length;'));
  assert.ok(read('src/components/prompts/PromptExplorer.jsx').includes('navigator.clipboard.writeText(preview.prompt)'));
  for (const language of ['en', 'de']) {
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt } = createTrainingPurposePreview(id, language, { new: {}, written: {} });
      assert.doesNotMatch(prompt, /INPUT DATA — EXAMPLE/);
    }
  }
});

test('output preview displays the same complete example sent in the AI prompt', () => {
  for (const language of ['en', 'de']) {
    const base = createTrainingPromptArchitecture(language)[0];
    const output = base.subgroups.find(group => group.id === 'output').items.at(-1);
    assert.equal(output.id, 'preview:output-data');
    assert.deepEqual(output.blocks, []);
    const { request, prompt, outputExample } = createTrainingPurposePreview('standard', language, {new: {}, written: {}});
    assert.equal(output.outputExample, outputExample);
    const response = JSON.parse(outputExample);
    assert.deepEqual(response.map(q => q.wordId), request.words.map(w => w.id));
    assert.ok(Array.isArray(response));
    assert.equal(makeAIQueue(request, outputExample).length, request.words.length);
    assert.deepEqual(new Set(response.map(q => q.answerMechanic)), new Set(['standard', 'tiles']));
    assert.deepEqual(reviewProgress([output], new Set()), {total: 0, done: 0});
    assert.ok(prompt.includes(outputExample));
    assert.equal(buildAIPrompt(request), prompt);
  }
});

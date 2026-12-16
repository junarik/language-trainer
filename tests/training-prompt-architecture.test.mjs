import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrainingPromptArchitecture } from '../src/services/trainingPromptArchitecture.js';
import { buildAIPrompt, exercisePromptSections } from '../src/services/aiPrompts.js';
import { TRAINING_PROMPT_KINDS, createTrainingPurposePreview, splitTrainingPrompt } from '../src/services/trainingPromptPreview.js';
import { makeAIRequest } from '../src/services/aiTraining.js';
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
    assert.ok(nodes.every(node => node.blocks.length > 0));
    for (const node of nodes) assert.equal(new Set(node.blocks.map(block => block.text)).size, node.blocks.length);
    assert.deepEqual(nodes.filter(node => ['standard', 'tiles', 'typed'].includes(node.id)).map(node => node.id), ['standard', 'tiles', 'typed']);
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
    assert.match(text(input), /Randomly choose an answer type for each word from the allowedAnswers array/);
    assert.match(text(input), /Assigned words\[\]\.questionType values take precedence/);
    assert.doesNotMatch(text(input), /Output JSON example/);
    assert.match(text(output), /Return exactly one JSON object/);
    assert.match(text(output), /questions\[\]\.expectedAnswer/);
    assert.doesNotMatch(text(output), /Input JSON example|Randomly choose/);
  }
});

test('production composition uses only selected mechanic and question modules; common text is inherited', () => {
  const presets = { new: {}, written: {} };
  const purposes = [['standard', ['standard', 'tiles', 'gap', 'definition']], ['written', ['typed', 'gap', 'definition']]];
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
  for (const id of ['standard', 'gold:new']) {
    const preview = createTrainingPurposePreview(id, 'en', { new: {}, written: {} });
    const blocks = reviewSections(splitTrainingPrompt(preview.prompt)).flatMap(section => section.blocks);
    assert.ok(node.blocks.every(block => blocks.some(candidate => candidate.text === block.text && marks.has(candidate.text))));
  }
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
      const { request } = createTrainingPurposePreview('written', language, { new: {}, written: { type } });
      const prompt = buildAIPrompt(request);
      assert.equal(prompt.includes(gapRule), type !== 'definition');
      assert.equal(prompt.includes(definitionRule), type !== 'gap');
      assert.ok(!prompt.includes(mediaBan));
      assert.ok(prompt.includes('no prose and no Markdown fences'));
      assert.ok(prompt.includes('Avoid artificial contexts and questions that reveal their own answer.'));
    }
  }
});

test('generic type selection is shared by all training, with assigned types taking precedence', () => {
  const randomRule = 'Randomly choose a question type for each word from the allowedQuestionTypes array in the JSON input.';
  const assignedRule = 'Use the specified question type for each exercise.';
  for (const language of ['en', 'de']) {
    for (const type of ['gap', 'definition', 'mixed']) {
      const presets = { new: {}, written: { type } };
      for (const [id, random, assigned] of [
        ['standard', true, false],
        ['written', type === 'mixed', false],
        ['gold:new', false, true],
        ['gold:written', false, true]
      ]) {
        const { prompt, request } = createTrainingPurposePreview(id, language, presets);
        assert.equal(prompt.split(randomRule).length - 1, 1, id);
        assert.equal(prompt.includes('Assigned words[].questionType values take precedence over random selection.'), assigned, id);
        assert.ok(!prompt.includes(assignedRule), id);
        assert.doesNotMatch(prompt, /most suitable question type|approximately balanced mix|including within each answer mechanic/);
        if (random) assert.ok(request.words.every(word => !Object.hasOwn(word, 'questionType')));
        if (assigned) assert.ok(request.words.every(word => ['gap', 'definition'].includes(word.questionType)));
      }
    }
  }
});


// These references are instructions in the real prompt, not UI-only examples.
function reference(block, direction = 'Input') {
  const marker = `\n${direction} JSON example (partial, illustrative only):\n`;
  assert.ok(block.text.includes(marker), block.text);
  return JSON.parse(block.text.split(marker)[1]);
}
function instruction(node, section, direction = 'Input') {
  const marker = `${direction} JSON example (partial, illustrative only):`;
  const block = node.blocks.find(block => block.section === section && block.text.includes(marker));
  assert.ok(block, `${node.id} / ${section}`);
  return block;
}

test('mechanic blocks contain generation instructions without input assignments', () => {
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    const presets = { new: {}, written: { type } };
    const nodes = new Map(createTrainingPromptArchitecture(language, presets).flatMap(group => group.items).map(node => [node.id, node]));
    for (const [mechanic, purpose] of [['standard', 'standard'], ['tiles', 'standard'], ['typed', 'written']]) {
      const block = nodes.get(mechanic).blocks.find(block => block.section === 'ANSWER MECHANICS');
      assert.ok(block);
      if (mechanic === 'standard') assert.match(block.text, /choiceCount/);
      assert.doesNotMatch(block.text, /words\[\]\.mechanic/);
      const { prompt, request } = createTrainingPurposePreview(purpose, language, presets);
      assert.ok(prompt.includes(block.text));
      const payload = JSON.parse(reviewSections(splitTrainingPrompt(prompt)).find(s => s.id === 'INPUT DATA').blocks.find(b => b.sample).text);
      assert.ok(payload.allowedAnswers.includes(mechanic));
      assert.equal(payload.words.length, request.words.length);
      if (mechanic === 'tiles') {
        const output = instruction(nodes.get(mechanic), 'OUTPUT FORMAT', 'Output');
        assert.equal(reference(output, 'Output').questions[0].mechanic, mechanic);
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
    assert.ok(nodes.get('gold').blocks.some(block => block.text.includes('words[].id') && Array.isArray(reference(block))));
    assert.ok(!nodes.has('regenerate'));
    assert.ok(nodes.get('word-followup').blocks.some(block => block.text.includes('exercise.term') && reference(block).conversation[0].role === 'user'));
    assert.ok(nodes.get('image').blocks.every(block => !block.text.includes('Input JSON example (partial')));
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
    assert.deepEqual(data.allowedAnswers, ['standard', 'tiles']);
    assert.equal(data.words[0].choiceCount, 7);
    if (mechanic === 'standard') assert.match(prompt, /the number of answer options specified by that word's choiceCount/);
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
});

test('AI input omits internal headers, but output metadata remains exact across all exercise purposes', () => {
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
      const { prompt, request } = createTrainingPurposePreview(id, language, { new: {}, written: { type } });
      if (!request) continue;
      const sections = reviewSections(splitTrainingPrompt(prompt));
      const sample = section => JSON.parse(sections.find(s => s.id === section).blocks.find(b => b.sample).text);
      const input = sample('INPUT DATA');
      assert.deepEqual(Object.keys(input), ['language', 'allowedQuestionTypes', 'allowedAnswers', 'words']);
      assert.equal(input.language, request.language);
      assert.deepEqual(input.allowedAnswers, request.allowedAnswers);
      const output = sample('OUTPUT FORMAT');
      assert.equal(output.format, 'language-trainer-ai-exercises');
      for (const key of ['version', 'requestId', 'language', 'type', 'answerMode']) assert.equal(output[key], request[key]);
      assert.match(prompt, /Use format, version, requestId, type and answerMode exactly as shown in the output example/);
    }
  }
});

test('all base JSON references are generic placeholders, while specialized modules and real data retain concrete values', () => {
  const expected = new Map([
    ['INPUT STRUCTURE', [{ language: '<study language code>', allowedQuestionTypes: ['<question type>'], allowedAnswers: ['<answer type>'], words: [{ id: '<word id>', term: '<target word>', partOfSpeech: '<part of speech>', intendedMeaning: '<learner context>', choiceCount: 4 }] }]],
    ['QUESTION REQUIREMENTS', [{ questions: [{ prompt: '<question>', explanation: '<feedback>' }] }]],
    ['ANSWER REQUIREMENTS', [{ questions: [{ expectedAnswer: '<answer>' }] }]],
    ['OUTPUT FORMAT', [{ questions: [{ questionType: '<selected question type>' }] }]]
  ]);
  const genericTexts = [];
  for (const language of ['en', 'de']) {
    const base = createTrainingPromptArchitecture(language)[0].items;
    const references = base.flatMap(node => node.blocks.filter(block => /JSON example \(partial, illustrative only\):/.test(block.text)));
    assert.deepEqual(new Set(references.map(block => block.section)), new Set(expected.keys()));
    for (const [section, examples] of expected) {
      assert.deepEqual(references.filter(block => block.section === section).map(block => reference(block, block.text.includes('Output JSON example') ? 'Output' : 'Input')), examples);
    }
    genericTexts.push(references.map(block => block.text));
    const { request } = createTrainingPurposePreview('standard', language, { new: {}, written: {} });
    const prompt = buildAIPrompt(request);
    for (const block of references) assert.ok(prompt.includes(block.text), block.section);
    const data = JSON.parse(splitTrainingPrompt(prompt).find(section => section.id === 'INPUT DATA').body);
    assert.equal(data.language, language);
    assert.deepEqual(data.allowedQuestionTypes, request.allowedQuestionTypes);
    assert.deepEqual(data.words, request.words.map(({ id, term, partOfSpeech, intendedMeaning, mechanic, choiceCount }) => ({
      id, term, ...(partOfSpeech ? { partOfSpeech } : {}), ...(intendedMeaning ? { intendedMeaning } : {}), choiceCount
    })));

    // A real request can also contain assigned and unassigned words together.
    const partial = { ...request, words: request.words.map((word, i) => i === 0 ? { ...word, questionType: 'definition' } : word) };
    const section = exercisePromptSections(partial).find(section => section.title === 'QUESTION TYPE SELECTION');
    const partialRule = section.fragments.find(fragment => fragment.module === 'base');
    assert.match(partialRule.text, /allowedQuestionTypes/);
    assert.equal(partialRule.text, base.find(node => node.id === 'base:QUESTION TYPE SELECTION').blocks[0].text);
    assert.match(buildAIPrompt(partial), /Assigned words\[\]\.questionType values take precedence over random selection/);
    const actual = JSON.parse(splitTrainingPrompt(buildAIPrompt(partial)).find(section => section.id === 'INPUT DATA').body);
    assert.equal(actual.words[0].questionType, 'definition');
    assert.ok(actual.words.slice(1).every(word => !Object.hasOwn(word, 'questionType')));
  }
  assert.deepEqual(genericTexts[0], genericTexts[1]);
});

test('INPUT DATA hyperlinks resolve to the real payload in the matching training purpose, not inline examples', async () => {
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
      assert.ok(section.blocks.some(b => !b.sample && b.text.includes('following keys') && b.text.includes('output example')));
      const samples = section.blocks.filter(b => b.sample);
      assert.equal(samples.length, 1);
      const json = JSON.parse(samples[0].text);
      assert.deepEqual(Object.keys(json), ['format', 'version', 'requestId', 'language', 'type', 'answerMode', 'questions']);
      assert.equal(json.requestId, request.requestId);
      assert.equal(json.questions[0].wordId, request.words[0].id);
      assert.equal(json.questions[0].mechanic, request.allowedAnswers[0]);
      assert.equal(Object.hasOwn(json.questions[0], 'tiles'), request.allowedAnswers[0] === 'tiles');
    }
  }
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  assert.match(read('src/components/prompts/PromptInstructionText.jsx'), /#training-prompt-output-example/);
  assert.match(read('src/components/prompts/TrainingPromptArchitecture.jsx'), /onOpenOutputExample\(block.purposes\[0\]\)/);
  assert.match(read('src/pages/AIPrompts.jsx'), /setTrainingPreviewSection\('output-example-link'\)/);
  assert.match(read('src/components/prompts/TrainingFullPrompt.jsx'), /initialSection === 'output-example-link'\) jumpTo\(outputExample\)/);
  assert.match(read('src/components/prompts/TrainingPromptArchitecture.jsx'), /Complete configuration-specific JSON examples are in Prompts to AI/);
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
        assert.equal(JSON.parse(output.text).requestId, request.requestId);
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

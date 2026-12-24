import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTION_TYPES } from '../src/services/trainingPromptModules.js';
import { createTrainingPromptArchitecture } from '../src/services/trainingPromptArchitecture.js';
import { currentPromptReviewKeys } from '../src/services/currentPromptReviews.js';
import { TRAINING_PROMPT_KINDS, createTrainingPurposePreview, trainingPurposePicker, splitTrainingPrompt } from '../src/services/trainingPromptPreview.js';
import { promptPurposes } from '../src/services/promptReview.js';

const module = QUESTION_TYPES.illustration;

test('Visual Clue retains the reviewed specialized prompt and is an actual generation recipe', () => {
  assert.equal(module.label, 'Visual Clue');
  assert.doesNotMatch(module.instructions, /words\[\]\.questionType|allowedQuestionTypes/);
  assert.equal(module.outputRequirements, `For question type: "illustration", generate an SVG illustration representing the intended meaning of the target word and return it in svg.
Provide a neutral instruction in prompt without revealing the answer. Include svg only for illustration exercises.`);
  assert.doesNotMatch(module.outputRequirements, /JSON example|<neutral learner instruction>/);
  assert.match(module.instructions, /requires the learner to infer the answer/);
  assert.deepEqual(trainingPurposePicker(TRAINING_PROMPT_KINDS, 'illustration').variants, []);
  const keys = currentPromptReviewKeys();
  for (const language of ['en', 'de']) {
    const group = createTrainingPromptArchitecture(language).find(group => group.id === 'types');
    const node = group.items.find(node => node.id === 'illustration');
    assert.ok(!node.draft);
    assert.deepEqual(node.blocks.map(block => block.text), [module.instructions,module.answerRequirements,module.outputRequirements]);
    assert.ok(node.blocks.every(block => block.purposes.includes('illustration') && keys.has(block.text)));
    const {prompt,request} = createTrainingPurposePreview('illustration', language, {new:{},written:{}});
    assert.equal(request.type, 'illustration');
    assert.deepEqual(JSON.parse(splitTrainingPrompt(prompt).find(s=>s.id==='INPUT DATA').body).allowedQuestionTypes,['illustration']);
    assert.ok(node.blocks.every(block=>prompt.includes(block.text)));
  }
});

test('all other training prompts remain text-only and do not inherit Visual Clue', () => {
  for (const language of ['en','de']) for (const {id} of promptPurposes(TRAINING_PROMPT_KINDS)) {
    if (id === 'illustration' || id === 'standard') continue;
    const {prompt,request} = createTrainingPurposePreview(id, language, {new:{},written:{}});
    assert.ok(!prompt.includes(module.instructions), id);
    assert.ok(!prompt.includes(module.outputRequirements), id);
    if (request) assert.ok(!request.allowedQuestionTypes.includes('illustration'), id);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAIPrompt, makeAIRequest } from '../src/services/aiTraining.js';
import { QUESTION_TYPES } from '../src/services/trainingPromptModules.js';
import { validIllustrationSvg } from '../src/services/svgIllustration.js';

const words = [{id:'target', term:'notebook'}];
const request = (language, type) => makeAIRequest(words, {language, type, count:1, period:'all', requestId:'prompt-check'});
const visual = QUESTION_TYPES.illustration;

test('Visual Clue sends its specialized instructions and usable SVG examples', () => {
  for (const language of ['en', 'de']) {
    const prompt = buildAIPrompt(request(language, 'illustration'));
    for (const instruction of [visual.instructions, visual.answerRequirements, visual.outputRequirements]) {
      assert.ok(prompt.includes(instruction));
    }
    const [format, input] = prompt.split(/\[\d+\. INPUT DATA\]\s*/);
    assert.deepEqual(JSON.parse(input).allowedQuestionTypes, ['illustration']);
    const examples = JSON.parse(format.trim().split('\n\n').at(-1));
    assert.ok(examples.length > 0);
    assert.ok(examples.every(exercise => exercise.questionType === 'illustration' && validIllustrationSvg(exercise.svg)));
  }
});

test('ordinary text generation omits Visual Clue instructions', () => {
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    const prompt = buildAIPrompt(request(language, type));
    assert.ok(!prompt.includes(visual.instructions));
    assert.ok(!prompt.includes(visual.outputRequirements));
  }
});

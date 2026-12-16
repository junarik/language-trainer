import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCurrentPromptReviews, currentPromptReviewKeys } from '../src/services/currentPromptReviews.js';
import { readPromptReviews, savePromptReviews, reviewProgress, reviewSections, PROMPT_REVIEW_KEY } from '../src/services/promptReview.js';
import { createTrainingPurposePreview, splitTrainingPrompt } from '../src/services/trainingPromptPreview.js';
import { createLessonPromptPreview } from '../src/services/lessons/promptPreview.js';
import { createAssessmentPromptPreview } from '../src/services/assessments/promptPreview.js';
import { splitStructuredPrompt } from '../src/services/structuredPromptPreview.js';

function instructionKeys(preview, split) {
  return reviewSections(split(preview.prompt)).flatMap(section => section.blocks
    .filter(block => !block.sample).map(block => block.text));
}

test('cleanup retains valid reviews across languages, families and preview settings', () => {
  const valid = currentPromptReviewKeys();
  const previews = [
    ['written', createTrainingPurposePreview('written', 'de', { new: {}, written: { type: 'definition' } }), splitTrainingPrompt],
    ['written', createTrainingPurposePreview('written', 'en', { new: {}, written: { type: 'mixed' } }), splitTrainingPrompt],
    ['word-followup', createTrainingPurposePreview('word-followup', 'en', { new: {}, written: {} }), splitTrainingPrompt],
    ['plan', createLessonPromptPreview('plan', 'de', { level: 'C2', unitCount: 8, explanationLanguage: 'uk' }), splitStructuredPrompt],
    ['grade:writing', createAssessmentPromptPreview('grade:writing', 'en', { category: 'gaming', minutes: 45, locale: 'de' }), splitStructuredPrompt],
  ];
  for (const [purpose, preview, split] of previews) {
    const keys = instructionKeys(preview, split);
    assert.ok(keys.length > 0);
    for (const key of keys) assert.ok(valid.has(key), key);
  }
});

test('startup removes obsolete reviews; a restored instruction must be reviewed again', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const purpose = 'word-followup';
  const preview = createTrainingPurposePreview(purpose, 'en', { new: {}, written: {} });
  const valid = instructionKeys(preview, splitTrainingPrompt);
  const obsoleteText = 'Act as a precise language tutor. Answer the learner’s latest question about the current vocabulary item, using the exercise and the conversation as reference.';
  savePromptReviews(new Set([...valid, obsoleteText]), storage);
  const cleaned = readCurrentPromptReviews(storage);
  assert.deepEqual(cleaned, new Set(valid));
  // Match the page's persistence effect after initialization.
  savePromptReviews(cleaned, storage);
  const restored = reviewSections([{ id: '01', body: obsoleteText }]);
  assert.deepEqual(reviewProgress(restored, readPromptReviews(storage)), { total: 1, done: 0 });
  assert.deepEqual(readPromptReviews(storage), new Set(valid));
});


test('migrates valid purpose-specific reviews without resurrecting obsolete or removed marks', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
  const oldKey = 'language-trainer-prompt-reviews-v2';
  const options = { new: {}, written: { type: 'gap' } };
  const standard = createTrainingPurposePreview('standard', 'en', options);
  const sections = reviewSections(splitTrainingPrompt(standard.prompt));
  const [role, language] = sections[0].blocks.map(block => block.text);
  data.set(oldKey, JSON.stringify([
    JSON.stringify(['standard', role]), JSON.stringify(['gold:new', role]),
    JSON.stringify(['deleted-purpose', language]), JSON.stringify(['standard', 'obsolete text']), 'bad key'
  ]));
  const shared = readCurrentPromptReviews(storage);
  assert.deepEqual(shared, new Set([role]));
  const gold = createTrainingPurposePreview('gold:new', 'en', options);
  assert.equal(reviewProgress(reviewSections(splitTrainingPrompt(gold.prompt)), shared).done, 1);
  savePromptReviews(shared, storage);
  assert.equal(data.has(oldKey), false);
  assert.deepEqual(JSON.parse(data.get(PROMPT_REVIEW_KEY)), [role]);
  savePromptReviews(new Set(), storage);
  // Even if a leftover v2 value exists, never re-import once v3 was saved.
  data.set(oldKey, JSON.stringify([JSON.stringify(['standard', role])]));
  assert.deepEqual(readCurrentPromptReviews(storage), new Set());
});

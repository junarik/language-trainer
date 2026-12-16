import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildPromptReviewIndex, promptPurposes, reviewProgress, reviewSections, readPromptReviews, savePromptReviews } from '../src/services/promptReview.js';
import { createTrainingPurposePreview, TRAINING_PROMPT_KINDS, splitTrainingPrompt } from '../src/services/trainingPromptPreview.js';
import { createLessonPromptPreview, LESSON_PROMPT_KINDS } from '../src/services/lessons/promptPreview.js';
import { createAssessmentPromptPreview, ASSESSMENT_PROMPT_KINDS } from '../src/services/assessments/promptPreview.js';
import { splitStructuredPrompt } from '../src/services/structuredPromptPreview.js';
import { buildAIPrompt } from '../src/services/aiTraining.js';
import { TOPICS } from '../src/services/assessments/policy.js';

const trainingIndex = (language, type) => buildPromptReviewIndex(
  TRAINING_PROMPT_KINDS,
  (purpose, lang) => createTrainingPurposePreview(purpose, lang, { new: {}, written: { type } }),
  splitTrainingPrompt, language
);

function checkReferences(index) {
  for (const [purpose, preview] of index.previews) {
    for (const source of preview.sources) assert.ok(existsSync(new URL('../' + source, import.meta.url)), source);
    for (const section of preview.sections) for (const block of section.blocks) {
      if (block.sample) {
        assert.doesNotThrow(() => JSON.parse(block.text));
        assert.equal(index.references.has(block.text), false);
      } else {
        const refs = index.references.get(block.text);
        assert.ok(refs.some(ref => ref.purpose === purpose && ref.section === section.id));
        for (const ref of refs) {
          const actual = index.previews.get(ref.purpose).sections.find(s => s.id === ref.section);
          assert.ok(actual.blocks.some(b => b.text === block.text && !b.sample));
        }
      }
    }
  }
}

test('training purpose options resolve every actual builder path in both languages', () => {
  assert.deepEqual(promptPurposes(TRAINING_PROMPT_KINDS).map(p => p.id), [
    'standard', 'written', 'illustration', 'gold:new', 'gold:written', 'image', 'word-followup'
  ]);
  for (const language of ['en', 'de']) for (const type of ['gap', 'definition', 'mixed']) {
    const index = trainingIndex(language, type);
    const p = id => index.previews.get(id);
    assert.equal(p('standard').prompt, buildAIPrompt(p('standard').request));
    assert.equal(p('written').prompt, buildAIPrompt(p('written').request));
    assert.equal(p('illustration').prompt, buildAIPrompt(p('illustration').request));
    assert.equal(p('written').request.type, type);
    for (const id of ['gold:new', 'gold:written']) {
      const preview = p(id);
      assert.deepEqual(preview.uses, [id.endsWith(':written') ? 'written' : 'standard']);
      assert.ok(preview.prompt.startsWith(buildAIPrompt(preview.request) + '\n\n[13.'));
      assert.ok(preview.sections.find(s => s.id === 'GOLD CHALLENGE').blocks.some(b => b.sample));
    }
    assert.deepEqual(p('image').uses, []);
    checkReferences(index);
  }
});

test('identical instruction blocks share review marks across all purposes', () => {
  const index = trainingIndex('en', 'gap');
  const p = id => index.previews.get(id);
  const roleSection = p('standard').sections.find(s => s.id === 'ROLE & LANGUAGE');
  assert.equal(roleSection.title, 'ROLE & LANGUAGE');
  assert.equal(roleSection.blocks.length, 1);
  const [role] = roleSection.blocks.map(block => block.text);
  const language = p('standard').sections.find(s => s.id === 'INPUT PROCESSING').blocks[0].text;
  const reviewed = new Set([role]);
  const related = ['standard', 'written', 'gold:new', 'gold:written'];
  for (const id of related) {
    assert.equal(reviewProgress(p(id).sections, reviewed).done, 1);
    assert.ok(!p(id).sections.some(s => s.id === 'LANGUAGE'));
  }
  assert.equal(reviewProgress(p('word-followup').sections, reviewed).done, 0);
  assert.equal(reviewProgress(trainingIndex('de', 'gap').previews.get('standard').sections, reviewed).done, 1);
  reviewed.add(language);
  for (const id of related) assert.deepEqual(reviewProgress(p(id).sections.filter(s => ['ROLE & LANGUAGE', 'INPUT PROCESSING'].includes(s.id)), reviewed), { total: 2, done: 2 });
  reviewed.delete(role);
  for (const id of related) assert.deepEqual(reviewProgress(p(id).sections.filter(s => ['ROLE & LANGUAGE', 'INPUT PROCESSING'].includes(s.id)), reviewed), { total: 2, done: 1 });
  const updated = reviewSections([{ id: '01', body: role + ' Edited.' }]);
  assert.deepEqual(reviewProgress(updated, reviewed), { total: 1, done: 0 });
});

test('all lesson and assessment variants expose actual shared text, with samples kept outside review tracking', () => {
  for (const language of ['en', 'de']) {
    const lessons = buildPromptReviewIndex(LESSON_PROMPT_KINDS,
      (id, lang) => createLessonPromptPreview(id, lang, { level: 'B1', unitCount: 3 }), splitStructuredPrompt, language);
    checkReferences(lessons);
    assert.ok([...lessons.references.values()].some(refs => refs.length === LESSON_PROMPT_KINDS.length));
    for (const category of Object.keys(TOPICS)) {
      const assessments = buildPromptReviewIndex(ASSESSMENT_PROMPT_KINDS,
        (id, lang) => createAssessmentPromptPreview(id, lang, { category, minutes: 45 }), splitStructuredPrompt, language);
      checkReferences(assessments);
      assert.ok([...assessments.references.values()].some(refs => refs.filter(r => r.purpose.startsWith('material:')).length > 1));
      const grades = promptPurposes(ASSESSMENT_PROMPT_KINDS).filter(p => p.id.startsWith('grade:'));
      assert.ok([...assessments.references.values()].some(refs => refs.filter(r => r.purpose.startsWith('grade:')).length === grades.length));
    }
  }
});

test('review storage preserves exact instruction marks across reloads, handles invalid or disabled storage', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const marked = new Set(['Read this instruction.', 'Another instruction.']);
  data.set('language-trainer-prompt-reviews-v1', JSON.stringify(['Read this instruction.']));
  assert.deepEqual(readPromptReviews(storage), new Set());
  savePromptReviews(marked, storage);
  assert.deepEqual(readPromptReviews(storage), marked);
  const sections = reviewSections([{id:'09', body:'Read this instruction.\n\n{"requestId":"different example"}'}]);
  assert.deepEqual(reviewProgress(sections, readPromptReviews(storage)), {total:1,done:1});
  assert.deepEqual(reviewProgress(reviewSections([{id:'09',body:'Read this edited instruction.\n\n{"requestId":"same example"}'}]), readPromptReviews(storage)), {total:1,done:0});
  assert.deepEqual(readPromptReviews({ getItem: () => 'invalid JSON' }), new Set());
  assert.deepEqual(readPromptReviews({ getItem: () => { throw Error('unavailable'); } }), new Set());
  assert.doesNotThrow(() => savePromptReviews(marked, {setItem: () => {throw Error('quota');}}));
});

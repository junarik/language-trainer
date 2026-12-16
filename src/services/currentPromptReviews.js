import { UI_LANGUAGES } from '../i18n/index.js';
import { STUDY_LANGUAGES } from './studyLanguage.js';
import { readPromptReviews, readLegacyPromptReviews, promptPurposes, reviewSections } from './promptReview.js';
import { TRAINING_PROMPT_KINDS, createTrainingPurposePreview, splitTrainingPrompt } from './trainingPromptPreview.js';
import { LESSON_PROMPT_KINDS, createLessonPromptPreview } from './lessons/promptPreview.js';
import { ASSESSMENT_PROMPT_KINDS, createAssessmentPromptPreview } from './assessments/promptPreview.js';
import { LEVELS, MAX_UNITS } from './lessons/curriculum.js';
import { ASSESSMENT_DURATIONS } from './assessments/sampling.js';
import { TOPICS } from './assessments/policy.js';
import { splitStructuredPrompt } from './structuredPromptPreview.js';

// Include every supported preview setting, not just the visible tab. Switching
// language, level or question type must not erase valid marks in other previews.
function currentPromptReviewInventory() {
  const inventory = new Map();
  function collectSections(purpose, sections) {
    for (const section of reviewSections(sections)) {
      for (const block of section.blocks) {
        if (block.sample) continue;
        if (!inventory.has(block.text)) inventory.set(block.text, new Set());
        inventory.get(block.text).add(purpose);
      }
    }
  }
  function collect(purpose, preview, split) {
    collectSections(purpose, split(preview.prompt));
  }
  for (const language of Object.keys(STUDY_LANGUAGES)) {
    for (const type of ['gap', 'definition', 'mixed']) {
      for (const { id } of promptPurposes(TRAINING_PROMPT_KINDS)) {
        collect(id, createTrainingPurposePreview(id, language, { new: {}, written: { type } }), splitTrainingPrompt);
      }
    }
    for (const locale of Object.keys(UI_LANGUAGES)) {
      for (const level of LEVELS) {
        for (let unitCount = 1; unitCount <= MAX_UNITS; unitCount++) {
          for (const { id } of promptPurposes(LESSON_PROMPT_KINDS)) {
            collect(id, createLessonPromptPreview(id, language, { level, unitCount, explanationLanguage: locale }), splitStructuredPrompt);
          }
        }
      }
      for (const [category, topics] of Object.entries(TOPICS)) {
        for (const topic of topics) for (const minutes of ASSESSMENT_DURATIONS) {
          for (const { id } of promptPurposes(ASSESSMENT_PROMPT_KINDS)) {
            collect(id, createAssessmentPromptPreview(id, language, { category, topic, minutes, locale }), splitStructuredPrompt);
          }
        }
      }
    }
  }
  return inventory;
}

export function currentPromptReviewKeys() {
  return new Set(currentPromptReviewInventory().keys());
}

// Reconcile at startup. The existing React persistence effect saves the result.
// If a preview builder fails, do not erase marks using an incomplete inventory.
export function readCurrentPromptReviews(storage) {
  const reviewed = readPromptReviews(storage);
  const legacy = readLegacyPromptReviews(storage);
  if (!reviewed.size && !legacy.length) return reviewed;
  try {
    const current = currentPromptReviewInventory();
    const shared = new Set([...reviewed].filter(text => current.has(text)));
    // Preserve a legacy review only if its original purpose still contains
    // exactly that text. Then all identical occurrences inherit the review.
    for (const [purpose, text] of legacy) {
      if (current.get(text)?.has(purpose)) shared.add(text);
    }
    return shared;
  } catch {
    return new Set([...reviewed, ...legacy.map(([, text]) => text)]);
  }
}

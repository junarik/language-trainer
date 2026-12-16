// Build a review index from actual generated text, not a second set of prompt
// instructions. Identical instruction paragraphs share a review mark.
export function promptPurposes(kinds) {
  return kinds.flatMap(kind => kind.options
    ? kind.options.map(option => ({ ...option, labelTemplate: kind.labelTemplate }))
    : [kind]);
}

// Separate illustrative JSON from instruction text. It stays visible, but
// changing an example request ID should not reset instructional review progress.
function isSample(text) {
  if (!/^(?:\{|\[)/.test(text)) return false;
  try { return typeof JSON.parse(text) === 'object'; }
  catch { return false; }
}

export function reviewSections(sections) {
  return sections.map(section => ({
    ...section,
    blocks: (section.json ? [section.body] : section.body.split(/\n[ \t]*\n+/))
      .filter(Boolean).map((text, index) => ({ id: `${section.id}:${index}`, text, sample: Boolean(section.json) || isSample(text) }))
  }));
}

export function buildPromptReviewIndex(kinds, buildPreview, splitPrompt, language) {
  const previews = new Map(), references = new Map();
  for (const purpose of promptPurposes(kinds)) {
    const preview = buildPreview(purpose.id, language);
    const sections = reviewSections(splitPrompt(preview.prompt));
    previews.set(purpose.id, { ...preview, sections });
    for (const section of sections) for (const block of section.blocks) {
      if (block.sample) continue;
      const list = references.get(block.text) || [];
      if (!list.some(ref => ref.purpose === purpose.id && ref.section === section.id)) {
        list.push({ purpose: purpose.id, section: section.id });
      }
      references.set(block.text, list);
    }
  }
  return { previews, references };
}

// Only synthetic preview instruction strings are saved, never learner data.
// The exact text is the shared key, independent of purpose or section.
export const PROMPT_REVIEW_KEY = 'language-trainer-prompt-reviews-v3';
const LEGACY_REVIEW_KEY = 'language-trainer-prompt-reviews-v2';

// Read purpose-specific marks once, only until the shared store has been saved.
export function readLegacyPromptReviews(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    if (target?.getItem(PROMPT_REVIEW_KEY) != null) return [];
    const saved = JSON.parse(target?.getItem(LEGACY_REVIEW_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.flatMap(key => {
      try {
        const pair = JSON.parse(key);
        return Array.isArray(pair) && pair.length === 2 && pair.every(value => typeof value === 'string') ? [pair] : [];
      } catch { return []; }
    });
  } catch { return []; }
}

export function readPromptReviews(storage) {
  try {
    const saved = JSON.parse((storage ?? globalThis.localStorage)?.getItem(PROMPT_REVIEW_KEY) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter(text => typeof text === 'string') : []);
  } catch { return new Set(); }
}

export function savePromptReviews(reviewed, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(PROMPT_REVIEW_KEY, JSON.stringify([...reviewed]));
    // Remove the old store only after the new one has been written successfully.
    target?.removeItem?.(LEGACY_REVIEW_KEY);
  } catch { /* Preview remains usable when browser storage is unavailable. */ }
}

export function reviewProgress(sections, reviewed) {
  const instructions = sections.flatMap(section => section.blocks).filter(block => !block.sample);
  return { total: instructions.length, done: instructions.filter(block => reviewed.has(block.text)).length };
}

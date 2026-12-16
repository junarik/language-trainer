import { uiText } from '../i18n/index.js';
import { readManualWordRow } from './manualWordRows.js';
import { AI_MAX_WORDS, normalizeAIAnswer, makeAIRequest } from './aiTraining.js';

// A pasted list is a session input, not a dictionary import. Keep expressions
// intact, use temporary IDs, and apply the same duplicate rule as AI selection.
export function parseManualTrainingWords(input) {
  const terms = new Map();
  for (const line of input.split(/\r\n|\n|\r/)) {
    const row = readManualWordRow(line);
    const term = normalizeAIAnswer(row.term.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/u, ''));
    if (!term) {
      if (row.meaning.trim()) throw new Error(uiText('Enter a word or expression for each intended meaning.'));
      continue;
    }
    if (term.length > 300 || /\b(?:data:|blob:)/i.test(term)) {
      throw new Error(uiText('Each word or expression must be plain text, up to 300 characters.'));
    }
    const key = term.toLowerCase();
    const intendedMeaning = normalizeAIAnswer(row.meaning);
    if (intendedMeaning.length > 1000 || /\b(?:data:|blob:)/i.test(intendedMeaning)) {
      throw new Error(uiText('Meaning or context must be plain text, up to 1000 characters.'));
    }
    const previous = terms.get(key);
    if (previous?.intendedMeaning && intendedMeaning && previous.intendedMeaning !== intendedMeaning) {
      throw new Error(uiText('Enter only one intended meaning per word in this test: {0}.', term));
    }
    if (!previous || (!previous.intendedMeaning && intendedMeaning)) {
      terms.set(key, { term: previous?.term || term, ...(intendedMeaning ? { intendedMeaning } : {}) });
    }
    if (terms.size > AI_MAX_WORDS) throw new Error(uiText('Enter no more than {0} different words or expressions.', AI_MAX_WORDS));
  }
  return [...terms.values()].map((word, index) => ({
    id: `manual-${index + 1}`, ...word
  }));
}

// Manual and image-imported vocabulary is independent of the dictionary.
export function makeManualTrainingRequest(words, options, now, random) {
  if (!words.length) throw new Error(uiText('Enter at least one word or expression.'));
  return makeAIRequest(words, { ...options, count: words.length, parts: [], period: 'all' }, now, random);
}

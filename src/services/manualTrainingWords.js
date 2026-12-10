import { uiText } from '../i18n/index.js';
import { AI_MAX_WORDS, normalizeAIAnswer, makeAIRequest } from './aiTraining.js';

// A pasted list is a session input, not a dictionary import. Keep expressions
// intact, use temporary IDs, and apply the same duplicate rule as AI selection.
export function parseManualTrainingWords(input) {
  const terms = new Map();
  for (const line of input.split(/\r\n|\n|\r/)) {
    const term = normalizeAIAnswer(line.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/u, ''));
    if (!term) continue;
    if (term.length > 300 || /\b(?:data:|blob:)/i.test(term)) {
      throw new Error(uiText('Each word or expression must be plain text, up to 300 characters.'));
    }
    const key = term.toLowerCase();
    if (!terms.has(key)) terms.set(key, term);
    if (terms.size > AI_MAX_WORDS) throw new Error(uiText('Enter no more than {0} different words or expressions.', AI_MAX_WORDS));
  }
  return [...terms.values()].map((term, index) => ({
    id: `manual-${index + 1}`, term, partOfSpeech: '', tags: [], questions: []
  }));
}

// Explicitly selected words take precedence over dictionary-selection preferences.
// All other preset options and the original request/response format stay intact.
export function makeManualTrainingRequest(words, options, now, random) {
  if (!words.length) throw new Error(uiText('Enter at least one word or expression.'));
  return makeAIRequest(words, { ...options, count: words.length, parts: [], period: 'all' }, now, random);
}

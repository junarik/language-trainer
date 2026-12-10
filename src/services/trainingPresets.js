import { AI_MAX_WORDS, AI_TYPES, AI_MODES, AI_PERIODS, eligibleAIWords } from './aiTraining.js';
import { partOfSpeechOptions } from '../i18n/index.js';

// Presets are UI preferences, not vocabulary or test data. Stable IDs are
// shared across interface locales and study languages.
export const PRESET_STORAGE_KEY = 'language-trainer-presets-v1';
const base = { count: 10, type: 'gap', answerMode: 'standard', period: 'all', parts: [], choiceMin: null, choiceMax: null };
const preset = (id, name, description, changes = {}, available = true) => Object.freeze({
  id, name, description, available, defaults: Object.freeze({ ...base, ...changes, parts: Object.freeze([]) })
});
export const TRAINING_PRESETS = Object.freeze([
  preset('quick', 'Quick Practice', 'A short daily vocabulary session.'),
  preset('mixed', 'Mixed Practice', 'Combine multiple choice and answer tiles.', { count: 20, answerMode: 'mixed' }),
  preset('written', 'Written Recall', 'Recall words from memory and type the answer.', { answerMode: 'typed' }),
  preset('new', 'New Vocabulary', 'Focus on recently added words.', { count: 15, period: 'month' }),
  preset('mistakes', 'Review Mistakes', 'Practice words you previously answered incorrectly.', { count: 15 }, false),
  preset('custom', 'Custom Training', 'Use your own saved training preferences.')
]);
const byId = new Map(TRAINING_PRESETS.map(p => [p.id, p]));
const validParts = new Set(partOfSpeechOptions('en').map(([id]) => id));
const intIn = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function normalizePreset(id, value = {}) {
  const defaults = byId.get(id)?.defaults;
  if (!defaults) throw new RangeError('Unknown training preset');
  if (!value || typeof value !== 'object') value = {};
  const rangeValid = intIn(value.choiceMin, 4, 10) && intIn(value.choiceMax, value.choiceMin, 10);
  return {
    count: intIn(value.count, 1, AI_MAX_WORDS) ? value.count : defaults.count,
    type: Object.hasOwn(AI_TYPES, value.type) ? value.type : defaults.type,
    answerMode: Object.hasOwn(AI_MODES, value.answerMode) ? value.answerMode : defaults.answerMode,
    period: Object.hasOwn(AI_PERIODS, value.period) ? value.period : defaults.period,
    parts: Array.isArray(value.parts) ? [...new Set(value.parts.filter(part => validParts.has(part)))] : [],
    choiceMin: rangeValid ? value.choiceMin : null,
    choiceMax: rangeValid ? value.choiceMax : null
  };
}
export function readPresets(storage) {
  let saved;
  try { saved = JSON.parse((storage ?? globalThis.localStorage)?.getItem(PRESET_STORAGE_KEY) || '{}'); } catch { saved = {}; }
  return Object.fromEntries(TRAINING_PRESETS.map(p => [p.id, normalizePreset(p.id, saved?.[p.id])]));
}
export function savePreset(id, value, storage = globalThis.localStorage) {
  if (!byId.get(id)?.available) throw new RangeError('Unavailable training preset');
  const all = readPresets(storage);
  all[id] = normalizePreset(id, value);
  storage.setItem(PRESET_STORAGE_KEY, JSON.stringify(all));
  return all[id];
}
export function presetRequestOptions(id, config, mechanics = {}) {
  if (!byId.get(id)?.available) throw new RangeError('Unavailable training preset');
  const normalized = normalizePreset(id, config);
  const validGeneralRange = intIn(mechanics.choiceMin, 4, 10) && intIn(mechanics.choiceMax, mechanics.choiceMin, 10);
  return { ...normalized, choiceMin: normalized.choiceMin ?? (validGeneralRange ? mechanics.choiceMin : 5), choiceMax: normalized.choiceMax ?? (validGeneralRange ? mechanics.choiceMax : 8) };
}
export function presetAvailability(id, config, words, now = new Date()) {
  if (!byId.get(id)?.available) return 0;
  return eligibleAIWords(words, normalizePreset(id, config), now).length;
}

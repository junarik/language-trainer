import { AI_MAX_WORDS, AI_PERIODS, eligibleAIWords, DEFAULT_AI_CHOICE_COUNT } from './aiTraining.js';
import { partOfSpeechOptions } from '../i18n/index.js';

// Presets are UI preferences, not vocabulary or test data. Stable IDs are
// shared across interface locales and study languages.
export const PRESET_STORAGE_KEY = 'language-trainer-presets-v1';
// Dictionary selection is shared by every training mode.
const base = { count: 15, type: 'mixed', answerMode: 'standard', period: 'month' };
const preset = (id, name, description, changes = {}, available = true) => Object.freeze({
  id, name, description, available, defaults: Object.freeze({ ...base, ...changes })
});
export const TRAINING_PRESETS = Object.freeze([
  preset('new', 'Standard Practice', 'The main AI practice mode: varied questions, multiple choice and answer tiles.', { answerMode: 'mixed' }),
  preset('written', 'Written Recall', 'Recall words from memory and type the answer.', { answerMode: 'typed' }),
  preset('illustration', 'Visual Clue', 'Identify words from AI-generated illustrations. Multiple choice, images only.', { type: 'illustration', answerMode: 'standard' })
]);
const byId = new Map(TRAINING_PRESETS.map(p => [p.id, p]));
const validParts = new Set(partOfSpeechOptions('en').map(([id]) => id));
const intIn = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function normalizePreset(id, value = {}) {
  const defaults = byId.get(id)?.defaults;
  if (!defaults) throw new RangeError('Unknown training preset');
  if (!value || typeof value !== 'object') value = {};
  return {
    count: intIn(value.count, 1, AI_MAX_WORDS) ? value.count : defaults.count,
    // Each mode owns its fixed question-type configuration. Ignore legacy
    // overrides, including when restoring an old backup.
    type: defaults.type,
    answerMode: defaults.answerMode,
    period: Object.hasOwn(AI_PERIODS, value.period) ? value.period : defaults.period
  };
}
export function readPresets(storage) {
  let saved;
  try { saved = JSON.parse((storage ?? globalThis.localStorage)?.getItem(PRESET_STORAGE_KEY) || '{}'); } catch { saved = {}; }
  // Existing backups can contain different dictionary filters per mode.
  // Use Standard Practice as the shared selection, or Written Recall if
  // that was the only saved preset. Each mode retains its own question type.
  const { count, period } = normalizePreset('new', saved?.new ?? saved?.written);
  return Object.fromEntries(TRAINING_PRESETS.map(p => [p.id, normalizePreset(p.id, { ...saved?.[p.id], count, period })]));
}
export function savePreset(id, value, storage = globalThis.localStorage) {
  if (!byId.get(id)?.available) throw new RangeError('Unavailable training preset');
  const all = readPresets(storage);
  all[id] = normalizePreset(id, { ...all[id], ...value });
  const { count, period } = all[id];
  for (const p of TRAINING_PRESETS) all[p.id] = { ...all[p.id], count, period };
  storage.setItem(PRESET_STORAGE_KEY, JSON.stringify(all));
  return all[id];
}
// Parts of speech belong to the current dictionary selection, not saved presets.
export function presetRequestOptions(id, config, parts = []) {
  if (!byId.get(id)?.available) throw new RangeError('Unavailable training preset');
  const normalized = normalizePreset(id, config);
  const selectedParts = Array.isArray(parts) ? [...new Set(parts.filter(part => validParts.has(part)))] : [];
  return { ...normalized, parts: selectedParts, choiceMin: DEFAULT_AI_CHOICE_COUNT, choiceMax: DEFAULT_AI_CHOICE_COUNT };
}
export function presetAvailability(id, config, words, now = new Date(), parts = []) {
  if (!byId.get(id)?.available) return 0;
  return eligibleAIWords(words, presetRequestOptions(id, config, parts), now).length;
}

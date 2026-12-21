import de from './de.js';
import uk from './uk.js';

// UI locale is global, independent of the selected vocabulary/learning dataset.
// English message keys are canonical. Missing optional translations fall back to
// the source message. Translations never touch user data or AI prompts.
export const UI_LANGUAGE_KEY = 'language-trainer-interface-language-v1';
export const UI_LANGUAGES = Object.freeze({ en: 'English', de: 'Deutsch', uk: 'Українська' });
const catalogs = Object.freeze({ en: Object.freeze({}), de, uk });
export function normalizeUILocale(value) {
  return Object.hasOwn(UI_LANGUAGES, value) ? value : 'en';
}
export function readUILocale(storage) {
  try { return normalizeUILocale((storage ?? globalThis.localStorage)?.getItem(UI_LANGUAGE_KEY)); }
  catch { return 'en'; }
}
export const uiLocale = readUILocale();
export function translate(locale, message, ...values) {
  const catalog = catalogs[normalizeUILocale(locale)];
  const template = Object.hasOwn(catalog, message) ? catalog[message] : message;
  return template.replace(/\{(\d+)\}/g, (match, index) => index < values.length ? String(values[index]) : match);
}
export const uiText = (message, ...values) => translate(uiLocale, message, ...values);
// Fixed application instructions are localized at display time, not by dataset.
// Recognize the historic German instruction without rewriting saved exercises.
export function displayExercisePrompt(prompt) {
  return prompt === "Which word matches the illustration?" || prompt === "Welches Wort passt zur Illustration?"
    ? uiText("Which word matches the illustration?") : prompt;
}
export function saveUILocale(locale, storage = globalThis.localStorage) {
  if (!Object.hasOwn(UI_LANGUAGES, locale)) throw new RangeError('Unsupported interface language');
  storage.setItem(UI_LANGUAGE_KEY, locale);
}

// One set of stable part-of-speech IDs for all study and interface languages.
const PARTS = Object.freeze([
  ['', 'Not specified'], ['verb', 'Verb'], ['noun', 'Noun'],
  ['adjective', 'Adjective'], ['adverb', 'Adverb'], ['pronoun', 'Pronoun'],
  ['preposition', 'Preposition'], ['conjunction', 'Conjunction'],
  ['determiner', 'Determiner'], ['numeral', 'Numeral'], ['interjection', 'Interjection'],
  ['phrase', 'Phrase / expression'], ['other', 'Other'],
]);
export function partOfSpeechOptions(locale = uiLocale) {
  return PARTS.map(([id, label]) => [id, translate(locale, label)]);
}

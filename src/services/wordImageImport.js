import { uiText } from '../i18n/index.js';
import { parseManualTrainingWords } from './manualTrainingWords.js';
import { normalizeAIAnswer } from './aiTraining.js';

export const WORD_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
export const WORD_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export function validateWordImageFile(file) {
  if (!file || !WORD_IMAGE_ACCEPT.split(',').includes(file.type) || !file.size) throw Error(uiText('Choose a JPEG, PNG or WebP image.'));
  if (file.size > WORD_IMAGE_MAX_BYTES) throw Error(uiText('Image too large: maximum 5 MB.'));
}

export function readWordImage(file) {
  validateWordImageFile(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reader.onabort = () => reject(Error(uiText('Could not read the image.')));
    reader.readAsDataURL(file);
  });
}

export function parseExtractedWords(raw) {
  let value;
  try { value = JSON.parse(raw.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1')); }
  catch { throw Error(uiText('ChatGPT returned an invalid word list. Try again.')); }
  if (!Array.isArray(value) || value.some(word => typeof word !== 'string' || /[\r\n]/.test(word) || !word.trim())) {
    throw Error(uiText('ChatGPT returned an invalid word list. Try again.'));
  }
  return parseManualTrainingWords(value.join('\n')).map(word => word.term);
}

// Append to existing fields instead of overwriting manual edits. Validate the
// complete result before committing it; never silently truncate a large list.
export function mergeExtractedWords(draft, raw) {
  const words = parseExtractedWords(raw);
  const existing = new Set(parseManualTrainingWords(draft).map(word => normalizeAIAnswer(word.term).toLowerCase()));
  const added = words.filter(word => !existing.has(normalizeAIAnswer(word).toLowerCase()));
  if (!added.length) return { draft, added: 0, found: words.length };
  const next = [draft.trimEnd(), ...added].filter(Boolean).join('\n');
  parseManualTrainingWords(next);
  return { draft: next, added: added.length, found: words.length };
}

import { uiText } from '../i18n/index.js';
import { parseManualTrainingWords } from './manualTrainingWords.js';
import { normalizeAIAnswer } from './aiTraining.js';
import { WORD_IMAGE_DETAIL_LIMIT, WORD_IMAGE_ISSUES } from './wordImagePrompt.js';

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

function invalidResponse() {
  return Error(uiText('ChatGPT returned an invalid word list. Try again.'));
}

export function parseWordImageResult(raw) {
  let value;
  try { value = JSON.parse(raw.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1')); }
  catch { throw invalidResponse(); }

  // Accept older array responses, including an empty array without diagnostics.
  const legacy = Array.isArray(value);
  const words = legacy ? value : value?.words;
  if (!Array.isArray(words) || words.some(word => typeof word !== 'string' || /[\r\n]/.test(word) || !word.trim())) {
    throw invalidResponse();
  }

  let issue = legacy ? (words.length ? null : { code: 'other', detail: '' }) : value.issue;
  if (issue === null) {
    if (!words.length) throw invalidResponse();
  } else {
    if (!issue || typeof issue.code !== 'string' || !Object.hasOwn(WORD_IMAGE_ISSUES, issue.code) ||
        typeof issue.detail !== 'string' ||
        /[\r\n]/.test(issue.detail) || issue.detail.length > 240 || (!legacy && !issue.detail.trim())) {
      throw invalidResponse();
    }
    issue = { code: issue.code, detail: issue.detail.trim() };
  }
  const terms = parseManualTrainingWords(words.join('\n')).map(word => word.term);
  if (!terms.length && words.length) throw invalidResponse();
  return { words: terms, issue };
}

// Render diagnostics as plain text, never as HTML or as instructions to execute.
export function wordImageIssueMessage(issue) {
  if (!issue) return '';
  if (issue.code === 'other') {
    const detail = issue.detail.trim();
    // Keep unfamiliar/unknown reasons brief without discarding recognized words.
    return detail.length > WORD_IMAGE_DETAIL_LIMIT
      ? `${detail.slice(0, WORD_IMAGE_DETAIL_LIMIT - 1).trimEnd()}…`
      : detail || uiText('No readable vocabulary found. Reason unknown.');
  }
  const advice = uiText(WORD_IMAGE_ISSUES[issue.code].advice);
  return issue.detail
    ? `${uiText('ChatGPT reported: {0}', issue.detail)} ${advice}`
    : `${uiText('No readable vocabulary found in the image.')} ${advice}`;
}

// Append to existing fields instead of overwriting manual edits. Validate the
// complete result before committing it; never silently truncate a large list.
export function mergeExtractedWords(draft, raw) {
  const { words, issue } = parseWordImageResult(raw);
  const existing = new Set(parseManualTrainingWords(draft).map(word => normalizeAIAnswer(word.term).toLowerCase()));
  const added = words.filter(word => !existing.has(normalizeAIAnswer(word).toLowerCase()));
  if (!added.length) return { draft, added: 0, found: words.length, issue };
  const next = [draft.trimEnd(), ...added].filter(Boolean).join('\n');
  parseManualTrainingWords(next);
  return { draft: next, added: added.length, found: words.length, issue };
}

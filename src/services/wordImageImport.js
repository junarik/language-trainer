import { uiText } from '../i18n/index.js';
import { parseManualTrainingWords } from './manualTrainingWords.js';
import { AI_MAX_WORDS, normalizeAIAnswer } from './aiTraining.js';
import { readManualWordRow, splitManualWordRows, writeManualWordRow } from './manualWordRows.js';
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
  if (!Array.isArray(words)) throw invalidResponse();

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
  // Accept both the new object contract and older string entries. Reuse the
  // manual editor's validation and normalization, without interpreting context
  // as another vocabulary term or allowing it to introduce additional rows.
  const terms = new Map();
  const conflicts = [];
  for (const entry of words) {
    const { word, intendedMeaning } = typeof entry === 'string'
      ? { word: entry, intendedMeaning: '' } : entry || {};
    if (typeof word !== 'string' || /[\r\n]/.test(word) || !word.trim() ||
        typeof intendedMeaning !== 'string') throw invalidResponse();
    const [parsed] = parseManualTrainingWords(writeManualWordRow(word.replace(/\t/g, ' '), intendedMeaning));
    if (!parsed) throw invalidResponse();
    const key = termKey(parsed.term);
    const meaning = parsed.intendedMeaning || '';
    const previous = terms.get(key);
    if (!previous) terms.set(key, { word: parsed.term, intendedMeaning: meaning });
    else if (!previous.intendedMeaning) previous.intendedMeaning = meaning;
    else if (meaning && previous.intendedMeaning !== meaning) conflicts.push({ word: previous.word, intendedMeaning: meaning });
    if (terms.size > AI_MAX_WORDS) throw Error(uiText('Enter no more than {0} different words or expressions.', AI_MAX_WORDS));
  }
  return { words: [...terms.values()], issue, conflicts };
}

function termKey(term) {
  return normalizeAIAnswer(term).toLowerCase();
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

// Append new entries and fill only empty meaning fields. Preserve manual edits
// and expose competing meanings for review rather than silently replacing them.
// Validate the full draft before committing it, including the combined limit.
export function mergeExtractedWords(draft, raw) {
  const { words, issue, conflicts: extractedConflicts } = parseWordImageResult(raw);
  const existing = new Map(parseManualTrainingWords(draft).map(word => [termKey(word.term), word]));
  const rows = splitManualWordRows(draft);
  const rowIndices = new Map();
  rows.forEach((row, index) => {
    const [parsed] = parseManualTrainingWords(row);
    if (parsed && !rowIndices.has(termKey(parsed.term))) rowIndices.set(termKey(parsed.term), index);
  });
  const appended = [];
  const conflicts = [];
  let meaningsAdded = 0;
  for (const { word, intendedMeaning } of words) {
    const key = termKey(word);
    const previous = existing.get(key);
    if (!previous) {
      appended.push(writeManualWordRow(word, intendedMeaning));
      existing.set(key, { term: word, intendedMeaning });
      if (intendedMeaning) meaningsAdded++;
    } else if (intendedMeaning && !previous.intendedMeaning) {
      const index = rowIndices.get(key);
      rows[index] = writeManualWordRow(readManualWordRow(rows[index]).term, intendedMeaning);
      previous.intendedMeaning = intendedMeaning;
      meaningsAdded++;
    } else if (intendedMeaning && previous.intendedMeaning !== intendedMeaning) {
      conflicts.push({ word: previous.term, intendedMeaning });
    }
  }
  for (const entry of extractedConflicts) {
    const previous = existing.get(termKey(entry.word));
    if (previous.intendedMeaning !== entry.intendedMeaning && !conflicts.some(conflict =>
      termKey(conflict.word) === termKey(entry.word) && conflict.intendedMeaning === entry.intendedMeaning)) {
      conflicts.push({ word: previous.term, intendedMeaning: entry.intendedMeaning });
    }
  }
  if (appended.length) {
    while (rows.length && !rows.at(-1).trim()) rows.pop();
    rows.push(...appended);
  }
  const next = appended.length || meaningsAdded ? rows.join('\n') : draft;
  parseManualTrainingWords(next);
  return { draft: next, added: appended.length, meaningsAdded, found: words.length, issue, conflicts };
}

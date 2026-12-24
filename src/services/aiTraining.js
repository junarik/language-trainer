import { uiText } from "../i18n/index.js";
import { validAnswerTiles } from "./answerTiles.js";
import { cleanExerciseExplanation } from "./exerciseFeedback.js";
// Vocabulary selection and versioned, request-bound AI exercise exchange.
// Preserve the existing public import path; prompt templates live separately.
import { allowedTrainingQuestionTypes, allowedTrainingAnswers, trainingChoiceCount } from './aiPrompts.js';
import { validIllustrationPhoto } from './visualClue.js';
import { svgIllustrationPhoto } from './svgIllustration.js';
export { buildAIPrompt } from './aiPrompts.js';
export const AI_MAX_WORDS = 100;
export const DEFAULT_AI_CHOICE_COUNT = 4;
export const AI_MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const AI_TYPES = Object.freeze({ gap: uiText("Missing word"), definition: uiText("Word definition"), illustration: uiText("Visual Clue"), mixed: uiText("Mixed question types") });
export const AI_MODES = Object.freeze({ standard: uiText("Multiple choice"), tiles: uiText("Answer tiles"), mixed: uiText("All"), typed: uiText("Written recall") });
// The existing v2 wire value 'mixed' means both non-written mechanics.
export const AI_SELECTABLE_MODES = Object.freeze(['standard', 'tiles']);
export function resolveAIAnswerMode(modes, typed = false) {
  if (typed) return 'typed';
  if (!Array.isArray(modes) || !modes.length || modes.some(mode => !AI_SELECTABLE_MODES.includes(mode))) return null;
  const selected = new Set(modes);
  return selected.size === 2 ? 'mixed' : modes[0];
}
export const AI_PERIODS = Object.freeze({ today: uiText("Today"), week: uiText("This week"), month: uiText("This month"), all: uiText("All time") });
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string'
  // Never include embedded media/data URLs or blob URLs, even in a text field.
  ? value.replace(/\b(?:data:|blob:)[^\s"'<>]+/gi, '[вилучено нетекстові дані]').trim() : '';
const strings = value => Array.isArray(value) ? value.filter(v => typeof v === 'string').map(text).filter(Boolean) : [];
export const normalizeAIAnswer = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ');

// Keep metadata needed by the local queue, not the retired dictionary editor.
// aiPrompts.js separately allowlists what can be sent to AI.
export function textualWord(word) {
  return {
    id: word.id,
    term: text(word.term),
    partOfSpeech: text(word.partOfSpeech),
    tags: strings(word.tags),
    extraInfo: text(word.extraInfo),
    ...(text(word.intendedMeaning) ? { intendedMeaning: text(word.intendedMeaning).slice(0, 1000) } : {})
  };
}

// Calendar periods match the existing trainer's local-day / Monday-week rules.
export function eligibleAIWords(words, { parts = [], period = 'all' } = {}, now = new Date()) {
  if (!Object.hasOwn(AI_PERIODS, period)) throw new Error(uiText("Unknown period."));
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  if (period === 'month') start.setDate(1);
  const seen = new Set(), terms = new Set();
  return words.filter(w => {
    if (!object(w) || typeof w.id !== 'string' || !w.id || !text(w.term)) return false;
    if (parts.length && !parts.includes(w.partOfSpeech || '')) return false;
    const date = Date.parse(w.createdAt || '');
    if (period !== 'all' && (!Number.isFinite(date) || date < +start || date > +now)) return false;
    const term = normalizeAIAnswer(w.term).toLowerCase();
    if (seen.has(w.id) || terms.has(term)) return false;
    seen.add(w.id); terms.add(term);
    return true;
  });
}
export function randomAIWords(words, count, random = Math.random) {
  if (!Number.isInteger(count) || count < 1 || count > AI_MAX_WORDS) throw new Error(uiText("Word count: 1 to {0}.", AI_MAX_WORDS));
  const pool = words.slice();
  const take = Math.min(count, pool.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, take);
}
export function makeAIRequest(words, { language, type, parts, period, count, requestId, allowedQuestionTypes, answerMode = 'standard', choiceMin = DEFAULT_AI_CHOICE_COUNT, choiceMax = DEFAULT_AI_CHOICE_COUNT }, now = new Date(), random = Math.random) {
  if (!['de', 'en'].includes(language) || !Object.hasOwn(AI_TYPES, type) || typeof requestId !== 'string' || !requestId) throw new Error(uiText("Invalid generation parameters."));
  if (!Object.hasOwn(AI_MODES, answerMode) || !Number.isInteger(choiceMin) || !Number.isInteger(choiceMax) || choiceMin < 4 || choiceMax > 10 || choiceMin > choiceMax) throw new Error(uiText("Invalid answer mode parameters."));
  const questionTypes = allowedTrainingQuestionTypes({ type, allowedQuestionTypes });
  const selected = randomAIWords(eligibleAIWords(words, { parts, period }, now), count, random);
  if (!selected.length) throw new Error(uiText("No words match the selected filters."));
  const modes = answerMode === 'mixed' ? AI_SELECTABLE_MODES : [answerMode];
  const allowedAnswers = modes.map(mode => mode === 'standard'
    ? { mode, conditions: { choiceCount: choiceMin + Math.floor(random() * (choiceMax - choiceMin + 1)) } }
    : { mode });
  return { format: 'language-trainer-ai-request', version: 2, requestId, language, type, answerMode, allowedQuestionTypes: questionTypes, allowedAnswers, tileSource: 'ai', words: selected.map(textualWord) };
}
// Learned words can be selected by their local metadata, but the dictionary
// is not a source of linguistic context. Start a fresh exercise from each term.
export function makeDictionaryTrainingRequest(words, options, now = new Date(), random = Math.random) {
  const selected = eligibleAIWords(words, options, now).map(({ id, term }) => ({ id, term }));
  return makeAIRequest(selected, { ...options, parts: [], period: 'all' }, now, random);
}
function invalid(message) { throw new Error(message); }
function keys(value, allowed) { return object(value) && Object.keys(value).every(k => allowed.includes(k)); }
function validText(value, max) { return typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/\b(?:data:|blob:)/i.test(value); }
export function parseAIExercises(raw, request, { requireSvg = false } = {}) {
  if (!request) invalid(uiText("Generate a prompt first."));
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > AI_MAX_IMPORT_BYTES) invalid(uiText("JSON too large: maximum 2 MB."));
  let input = raw.trim().replace(/^\uFEFF/, '');
  const fence = input.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);
  if (fence) input = fence[1];
  let parsed;
  try { parsed = JSON.parse(input); } catch { invalid(uiText("Invalid JSON. Copy only the JSON response.")); }
  // Older pending jobs and manually copied responses may still use the old envelope.
  // New prompts and all new producers return a bare array.
  if (!Array.isArray(parsed)) {
    if (!keys(parsed, ['format', 'version', 'requestId', 'language', 'type', 'answerMode', 'questions']) || parsed.format !== 'language-trainer-ai-exercises' || parsed.version !== 2) invalid(uiText("Unsupported exercise format."));
    if (parsed.requestId !== request.requestId || parsed.language !== request.language || parsed.type !== request.type || parsed.answerMode !== request.answerMode) invalid(uiText("The response belongs to another request, language or exercise type."));
    parsed = parsed.questions;
  }
  if (!Array.isArray(parsed) || parsed.length !== request.words.length) invalid(uiText("Expected exactly {0} exercises.", request.words.length));
  const questionTypes = allowedTrainingQuestionTypes(request);
  const allowedAnswers = allowedTrainingAnswers(request);
  const source = new Map(request.words.map(w => [w.id, w]));
  const imported = new Map();
  for (const [i, q] of parsed.entries()) {
    const prefix = uiText("Exercise {0}:", i + 1) + " ";
    if (!keys(q, ['wordId', 'answerMechanic', 'mechanic', 'prompt', 'expectedAnswer', 'acceptedAlternatives', 'distractors', 'explanation', 'questionType', 'tiles', 'svg', 'photo', 'hint']) || !source.has(q.wordId) || imported.has(q.wordId)) invalid(prefix + uiText("unknown or duplicate word ID, or extra fields."));
    if (!validText(q.prompt, 4000) || !validText(q.expectedAnswer, 300) || (typeof q.explanation !== 'string' || q.explanation.length > 4000 || /\b(?:data:|blob:)/i.test(q.explanation))) invalid(prefix + uiText("invalid text, answer or explanation."));
    // Older responses used mechanic and included alternative answers and empty distractors.
    // Accept those responses without importing alternatives; enforce the new contract otherwise.
    if (q.hint !== undefined && !validText(q.hint, 500)) invalid(prefix + 'Invalid hint.');
    const legacy = q.answerMechanic === undefined && q.mechanic !== undefined;
    if (!legacy && (Object.hasOwn(q, 'mechanic') || Object.hasOwn(q, 'acceptedAlternatives'))) invalid(prefix + uiText("unknown or duplicate word ID, or extra fields."));
    const mechanic = legacy ? q.mechanic : q.answerMechanic;
    // Per-word assignments are read only for importing responses to older pending requests.
    const assignedType = request.type === 'mixed' ? source.get(q.wordId).questionType : request.type;
    const questionType = q.questionType === undefined ? assignedType : q.questionType;
    if (!questionTypes.includes(questionType) || (assignedType && questionType !== assignedType)) invalid(prefix + uiText("Invalid generation parameters."));
    let photo;
    if (questionType === 'illustration') {
      photo = q.svg !== undefined && q.photo === undefined ? svgIllustrationPhoto(q.svg)
        : !requireSvg && q.svg === undefined && validIllustrationPhoto(q.photo) ? q.photo : null;
      if (q.questionType !== 'illustration' || !photo) invalid(prefix + uiText('Invalid or missing illustration.'));
    } else if (q.svg !== undefined || q.photo !== undefined) invalid(prefix + uiText('Unexpected illustration.'));
    const runs = q.prompt.match(/_+/g) || [];
    if (questionType === 'gap' && (!runs.length || runs.some(run => run !== '___'))) invalid(prefix + uiText("at least one blank is required; each blank must be ___."));
    if (questionType !== 'gap' && runs.some(run => run.length >= 3)) invalid(prefix + uiText("the definition must not contain a blank."));
    const expectedAnswer = normalizeAIAnswer(q.expectedAnswer);
    // A definition may correct a saved spelling or answer form. The prompt requires
    // the same lexical target; JSON validation cannot establish linguistic equivalence.
    const word = source.get(q.wordId);
    if (!allowedAnswers.includes(mechanic) || (word.mechanic !== undefined && mechanic !== word.mechanic)) invalid(prefix + uiText("incorrect answer mode."));
    const count = mechanic === 'standard' ? trainingChoiceCount(request, word) - 1 : 0;
    if (mechanic !== 'standard' && Object.hasOwn(q, 'distractors') && !(legacy && Array.isArray(q.distractors) && q.distractors.length === 0)) invalid(prefix + uiText("exactly {0} incorrect options are required.", 0));
    if (mechanic === 'standard' && (!Array.isArray(q.distractors) || q.distractors.length !== count || !q.distractors.every(a => validText(a, 300)))) invalid(prefix + uiText("exactly {0} incorrect options are required.", count));
    const distractors = mechanic === 'standard' ? q.distractors.map(normalizeAIAnswer) : [];
    const excluded = new Set([expectedAnswer.toLowerCase()]);
    for (const option of distractors) {
      const key = option.toLowerCase();
      if (excluded.has(key)) invalid(prefix + uiText("an option is duplicated or matches a correct answer."));
      excluded.add(key);
    }
    const needsTiles = mechanic === 'tiles' && request.tileSource === 'ai';
    if ((needsTiles || q.tiles !== undefined) && (mechanic !== 'tiles' || !validAnswerTiles(q.tiles, expectedAnswer, legacy))) {
      invalid(prefix + uiText("Invalid answer tiles. The pieces must assemble the expected answer."));
    }
    const tiles = q.tiles === undefined ? undefined : {
      parts: q.tiles.parts.map(part => part.normalize('NFC')),
      extras: q.tiles.extras.map(part => part.normalize('NFC')),
      ...(q.tiles.separator !== undefined ? { separator: q.tiles.separator } : {})
    };
    imported.set(q.wordId, { wordId: q.wordId, mechanic, questionType, prompt: q.svg !== undefined ? (request.language === 'de' ? 'Welches Wort passt zur Illustration?' : 'Which word matches the illustration?') : q.prompt.trim(), expectedAnswer, distractors, ...(q.hint ? {hint:q.hint.trim()} : {}), explanation: cleanExerciseExplanation(q.explanation, q.prompt, expectedAnswer, word.term), ...(tiles ? { tiles } : {}), ...(photo ? { photo } : {}) });
  }
  return request.words.map(w => imported.get(w.id));
}
export function isAIAnswerCorrect(question, value) {
  return normalizeAIAnswer(question.expectedAnswer) === normalizeAIAnswer(value);
}

// Adapt imported text to the existing test engine without writing to the dictionary.
export function makeAIQueue(request, raw) {
  const exercises = parseAIExercises(raw, request);
  return exercises.map((exercise, i) => {
    const word = request.words[i];
    const questionType = exercise.questionType;
    return { id: word.id, term: word.term, tags: [...word.tags], partOfSpeech: word.partOfSpeech, extraInfo: word.extraInfo,
      ...(word.intendedMeaning ? { intendedMeaning: word.intendedMeaning } : {}),
      q: { type: questionType === 'illustration' ? 'photo' : questionType, prompt: exercise.prompt,
        ...(exercise.photo ? { photo: exercise.photo } : {}), answers: [exercise.expectedAnswer],
        distractors: [...exercise.distractors], note: exercise.explanation,
        autoMechanic: exercise.mechanic, aiQuestion: true, ...(exercise.hint ? {hint:exercise.hint} : {}),
        ...(exercise.tiles ? { tiles: exercise.tiles } : {}) }
    };
  });
}

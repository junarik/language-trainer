import { uiText } from "../i18n/index.js";
// Read-only vocabulary context and versioned, request-bound AI exercise exchange.
// Preserve the existing public import path; prompt templates live separately.
export { buildAIPrompt } from './aiPrompts.js';
export const AI_MAX_WORDS = 100;
export const DEFAULT_AI_CHOICE_COUNT = 4;
export const AI_MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const AI_TYPES = Object.freeze({ gap: uiText("Missing word"), definition: uiText("Word definition"), mixed: uiText("Mixed question types") });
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

export function textualWord(word, language) {
  const term = text(word.term);
  return {
    id: word.id, term, partOfSpeech: text(word.partOfSpeech), createdAt: text(word.createdAt) || null,
    tags: strings(word.tags), extraInfo: text(word.extraInfo),
    ...(text(word.meaning) ? { meaning: text(word.meaning) } : {}),
    questions: (Array.isArray(word.questions) ? word.questions : []).filter(object).map(q => ({
      type: text(q.type), prompt: text(q.prompt), answers: strings(q.answers),
      // An empty saved answers array means the dictionary term is expected.
      effectiveAnswers: strings(q.answers).length ? strings(q.answers) : [term],
      correctAlternatives: strings(q.correctAlternatives), distractors: strings(q.distractors),
      note: text(q.note), extraInfo: text(q.extraInfo), answerFormPreset: text(q.answerFormPreset),
      answerHint: text(q.answerHint), enabled: q.enabled !== false, createdAt: text(q.createdAt) || null,
      ...(Array.isArray(q.components) ? { components: q.components.filter(object).map(c => ({ type: text(c.type), prompt: text(c.prompt) })) }
        : q.secondaryType ? { components: [{ type: text(q.secondaryType), prompt: text(q.secondaryPrompt) }] } : {})
    })),
    definitionAnswer: language === 'en' && word.partOfSpeech === 'noun' ? term.replace(/^(?:a|an|the)\s+/i, '') : term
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
export function makeAIRequest(words, { language, type, parts, period, count, requestId, answerMode = 'standard', choiceMin = DEFAULT_AI_CHOICE_COUNT, choiceMax = DEFAULT_AI_CHOICE_COUNT }, now = new Date(), random = Math.random) {
  if (!['de', 'en'].includes(language) || !Object.hasOwn(AI_TYPES, type) || typeof requestId !== 'string' || !requestId) throw new Error(uiText("Invalid generation parameters."));
  if (!Object.hasOwn(AI_MODES, answerMode) || !Number.isInteger(choiceMin) || !Number.isInteger(choiceMax) || choiceMin < 4 || choiceMax > 10 || choiceMin > choiceMax) throw new Error(uiText("Invalid answer mode parameters."));
  const selected = randomAIWords(eligibleAIWords(words, { parts, period }, now), count, random);
  if (!selected.length) throw new Error(uiText("No words match the selected filters."));
  // Assign question types and mechanics before prompting. When both are
  // mixed, cycle through all four combinations, with complementary pairs
  // first so even a two-word test includes both types and mechanics.
  const first = random() < 0.5 ? 'standard' : 'tiles';
  const other = first === 'standard' ? 'tiles' : 'standard';
  const firstType = type === 'mixed' && random() < 0.5 ? 'definition' : 'gap';
  const otherType = firstType === 'gap' ? 'definition' : 'gap';
  const typePlan = type === 'mixed' ? [firstType, otherType] : [type];
  const mechanicPlan = answerMode !== 'mixed' ? [answerMode]
    : type === 'mixed' ? [first, other, other, first] : [first, other];
  const wordsWithModes = selected.map((w, i) => {
    const questionType = typePlan[i % typePlan.length];
    const mechanic = mechanicPlan[i % mechanicPlan.length];
    return { ...textualWord(w, language), ...(type === 'mixed' ? { questionType } : {}), mechanic, choiceCount: mechanic === 'standard' ? choiceMin + Math.floor(random() * (choiceMax - choiceMin + 1)) : 0 };
  });
  return { format: 'language-trainer-ai-request', version: 2, requestId, language, type, answerMode, words: wordsWithModes };
}
function invalid(message) { throw new Error(message); }
function keys(value, allowed) { return object(value) && Object.keys(value).every(k => allowed.includes(k)); }
function validText(value, max) { return typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/\b(?:data:|blob:)/i.test(value); }
export function parseAIExercises(raw, request) {
  if (!request) invalid(uiText("Generate a prompt first."));
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > AI_MAX_IMPORT_BYTES) invalid(uiText("JSON too large: maximum 2 MB."));
  let input = raw.trim().replace(/^\uFEFF/, '');
  const fence = input.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);
  if (fence) input = fence[1];
  let parsed;
  try { parsed = JSON.parse(input); } catch { invalid(uiText("Invalid JSON. Copy only the JSON response.")); }
  if (!keys(parsed, ['format', 'version', 'requestId', 'language', 'type', 'answerMode', 'questions']) || parsed.format !== 'language-trainer-ai-exercises' || parsed.version !== 2) invalid(uiText("Unsupported exercise format."));
  if (parsed.requestId !== request.requestId || parsed.language !== request.language || parsed.type !== request.type || parsed.answerMode !== request.answerMode) invalid(uiText("The response belongs to another request, language or exercise type."));
  if (!Array.isArray(parsed.questions) || parsed.questions.length !== request.words.length) invalid(uiText("Expected exactly {0} exercises.", request.words.length));
  const source = new Map(request.words.map(w => [w.id, w]));
  const imported = new Map();
  for (const [i, q] of parsed.questions.entries()) {
    const prefix = uiText("Exercise {0}:", i + 1) + " ";
    if (!keys(q, ['wordId', 'mechanic', 'prompt', 'expectedAnswer', 'acceptedAlternatives', 'distractors', 'explanation']) || !source.has(q.wordId) || imported.has(q.wordId)) invalid(prefix + uiText("unknown or duplicate word ID, or extra fields."));
    if (!validText(q.prompt, 4000) || !validText(q.expectedAnswer, 300) || !validText(q.explanation, 4000)) invalid(prefix + uiText("invalid text, answer or explanation."));
    if (!Array.isArray(q.acceptedAlternatives) || q.acceptedAlternatives.length > 10 || !q.acceptedAlternatives.every(a => validText(a, 300))) invalid(prefix + uiText("invalid alternatives."));
    const questionType = request.type === 'mixed' ? source.get(q.wordId).questionType : request.type;
    if (!['gap', 'definition'].includes(questionType)) invalid(prefix + uiText("Invalid generation parameters."));
    const runs = q.prompt.match(/_+/g) || [];
    if (questionType === 'gap' && (runs.length !== 1 || runs[0] !== '___')) invalid(prefix + uiText("exactly one blank ___ is required."));
    if (questionType === 'definition' && runs.some(run => run.length >= 3)) invalid(prefix + uiText("the definition must not contain a blank."));
    const expectedAnswer = normalizeAIAnswer(q.expectedAnswer);
    // A definition may correct a saved spelling or answer form. The prompt requires
    // the same lexical target; JSON validation cannot establish linguistic equivalence.
    const acceptedAlternatives = [...new Set(q.acceptedAlternatives.map(normalizeAIAnswer))].filter(a => a !== expectedAnswer);
    if (request.language === 'en' && questionType === 'definition' && source.get(q.wordId).partOfSpeech === 'noun' && [expectedAnswer, ...acceptedAlternatives].some(a => /^(?:a|an|the) /i.test(a))) invalid(prefix + uiText("English nouns must be entered without an article."));
    const word = source.get(q.wordId);
    if (q.mechanic !== word.mechanic) invalid(prefix + uiText("incorrect answer mode."));
    const count = word.mechanic === 'standard' ? word.choiceCount - 1 : 0;
    if (!Array.isArray(q.distractors) || q.distractors.length !== count || !q.distractors.every(a => validText(a, 300))) invalid(prefix + uiText("exactly {0} incorrect options are required.", count));
    const distractors = q.distractors.map(normalizeAIAnswer);
    const excluded = new Set([expectedAnswer, ...acceptedAlternatives].map(a => a.toLowerCase()));
    for (const option of distractors) {
      const key = option.toLowerCase();
      if (excluded.has(key)) invalid(prefix + uiText("an option is duplicated or matches a correct answer."));
      excluded.add(key);
    }
    imported.set(q.wordId, { wordId: q.wordId, mechanic: q.mechanic, prompt: q.prompt.trim(), expectedAnswer, acceptedAlternatives, distractors, explanation: q.explanation.trim() });
  }
  return request.words.map(w => imported.get(w.id));
}
export function isAIAnswerCorrect(question, value) {
  return [question.expectedAnswer, ...question.acceptedAlternatives].some(a => normalizeAIAnswer(a) === normalizeAIAnswer(value));
}

// Adapt imported text to the existing test engine without writing to the dictionary.
export function makeAIQueue(request, raw) {
  const exercises = parseAIExercises(raw, request);
  return exercises.map((exercise, i) => {
    const word = request.words[i];
    const questionType = request.type === 'mixed' ? word.questionType : request.type;
    return { id: word.id, term: word.term, tags: [...word.tags], partOfSpeech: word.partOfSpeech, extraInfo: word.extraInfo,
      q: { type: questionType, prompt: exercise.prompt, answers: [exercise.expectedAnswer, ...exercise.acceptedAlternatives],
        // Unmarked alternatives use the shared yellow, valid-but-not-target verdict.
        distractors: [...exercise.distractors], note: exercise.explanation,
        autoMechanic: exercise.mechanic, aiQuestion: true,
        ...(request.language === 'en' && questionType === 'definition' && word.partOfSpeech === 'noun' ? { answerFormPreset: 'bare-noun' } : {}) }
    };
  });
}

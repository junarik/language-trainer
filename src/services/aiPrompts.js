// AI Training prompt templates. Section numbers follow their order automatically.
// Request creation and JSON validation live in aiTraining.js.
// Each fragment belongs to a reusable module; both the actual prompt and the
// architecture reader use this composition, never separate instruction copies.
import { formatNumberedPrompt } from './numberedPrompt.js';
import { QUESTION_TYPES, ANSWER_MECHANICS, TEXT_QUESTION_TYPES } from './trainingPromptModules.js';
export { QUESTION_TYPES } from './trainingPromptModules.js';
const fragment = (module, text) => ({ module, text });
const base = text => fragment('base', text);

// [ROLE & LANGUAGE]
const ROLE_AND_LANGUAGE = 'You are a vocabulary exercise author.';
const INPUT_PROCESSING = `Generate exactly one exercise per entry in the words array in INPUT DATA.
Use the study language specified by the language field.`;
const WORD_PROPERTIES = `- words[].id — Identifies the input word.
- words[].term — Specifies the target word.
- words[].intendedMeaning — Optional learner-supplied meaning or context.
- words[].partOfSpeech — Consider the supplied part of speech when present.`;

// The registry defines which types are implemented for AI Training. A request
// may narrow that set; old pending requests without a list use the same defaults.
export function allowedTrainingQuestionTypes({ type, allowedQuestionTypes, words = [] }) {
  const supported = TEXT_QUESTION_TYPES;
  const types = allowedQuestionTypes === undefined
    ? (type === 'mixed' ? supported : [type])
    : allowedQuestionTypes;
  if ((type !== 'mixed' && !Object.hasOwn(QUESTION_TYPES, type)) ||
      !Array.isArray(types) || !types.length || new Set(types).size !== types.length ||
      types.some(value => typeof value !== 'string' || !Object.hasOwn(QUESTION_TYPES, value)) ||
      (type !== 'mixed' && (types.length !== 1 || types[0] !== type)) ||
      (type === 'mixed' && types.includes('illustration')) ||
      words.some(word => word.questionType !== undefined && !types.includes(word.questionType))) {
    throw new RangeError('Invalid allowed question types.');
  }
  return [...types];
}

// New requests carry mode-specific conditions. Old pending requests retain their
// string IDs and per-word counts so already generated responses remain importable.
const legacyAnswerConfig = request => request.allowedAnswers === undefined ||
  (Array.isArray(request.allowedAnswers) && request.allowedAnswers.every(entry => typeof entry === 'string'));
const validChoiceCount = count => Number.isInteger(count) && count >= 4 && count <= 10;
export function trainingChoiceCount(request, word) {
  return legacyAnswerConfig(request) ? word.choiceCount
    : request.allowedAnswers.find(entry => entry.mode === 'standard')?.conditions.choiceCount;
}
export function allowedTrainingAnswers(request) {
  const expected = request.answerMode === 'mixed' ? ['standard', 'tiles'] : [request.answerMode];
  const allowed = request.allowedAnswers === undefined ? expected : request.allowedAnswers;
  const legacy = legacyAnswerConfig(request);
  const modes = Array.isArray(allowed) ? allowed.map(entry => legacy ? entry : entry?.mode) : [];
  const validEntry = entry => entry && Object.hasOwn(entry, 'mode') && typeof entry === 'object' && !Array.isArray(entry) &&
    (entry.mode === 'standard'
      ? Object.keys(entry).length === 2 && entry.conditions &&
        Object.keys(entry.conditions).length === 1 && validChoiceCount(entry.conditions.choiceCount)
      : Object.keys(entry).length === 1);
  if (!modes.length || new Set(modes).size !== modes.length ||
      modes.some(mode => !Object.hasOwn(ANSWER_MECHANICS, mode) || !expected.includes(mode)) ||
      (!legacy && !allowed.every(validEntry)) ||
      request.words.some(word => word.mechanic !== undefined && !modes.includes(word.mechanic))) {
    throw new RangeError('Invalid allowed answers.');
  }
  return modes;
}

// [WORD MEANING & USAGE]
const WORD_MEANING_USAGE = `Use the meaning specified by the learner. Otherwise, prioritize the most common and practically useful meaning of the word or expression.

Use natural, authentic contexts that reflect how native speakers use the language.

Correct obvious spelling mistakes while preserving the intended vocabulary.`;

// [QUESTION REQUIREMENTS]
const QUESTION_REQUIREMENTS = 'Use natural, idiomatic language and difficulty appropriate to the target vocabulary. Avoid artificial contexts and questions that reveal their own answer. Write the question in questions[].prompt. Give brief, useful feedback about the meaning or usage of the target word in questions[].explanation. Do not restate the question, reproduce its completed sentence, or merely repeat the target word or answer.';

// [ANSWER REQUIREMENTS]
function answerRequirements(request, types) {
  const languageSpecific = request.language === 'de'
    ? 'Respect German noun capitalization and articles as required by the selected exercise.'
    : '';
  return [
    base('Provide only the complete target word or expression in the grammatical form required by the question. Use questions[].expectedAnswer for this answer.'),
    ...types.map(type => fragment(type, QUESTION_TYPES[type].answerRequirements)),
    base(languageSpecific)
  ];
}

// [OUTPUT FORMAT] -- shared rules plus the configuration-specific response example.
const responseContract = text => fragment('response-contract', text);
function outputFormat(request, types, mechanics) {
  const first = request.words[0];
  const exampleMechanic = first.mechanic ?? mechanics[0];
  const example = {
    format: 'language-trainer-ai-exercises',
    version: 2,
    requestId: request.requestId,
    language: request.language,
    type: request.type,
    answerMode: request.answerMode,
    questions: [{
      wordId: first.id,
      mechanic: exampleMechanic,
      prompt: '...',
      expectedAnswer: '...',
      acceptedAlternatives: [],
      distractors: Array.from({ length: exampleMechanic === 'standard' ? trainingChoiceCount(request, first) - 1 : 0 }, (_, i) => `incorrect option ${i + 1}`),
      explanation: '...',
      ...(request.type === 'mixed' ? { questionType: types[0] } : {}),
      ...(request.type === 'illustration' ? { questionType: 'illustration', svg: '<complete SVG markup>' } : {}),
      ...(exampleMechanic === 'tiles' ? { tiles: { parts: ['...', '...'], extras: [], separator: '' } } : {})
    }]
  };
  return [
    responseContract("Return exactly one JSON object with the following keys, no prose and no Markdown fences. Use format, version, requestId, type and answerMode exactly as shown in the output example. Copy language exactly. For each input word, copy words[].id to questions[].wordId and put the selected answer type in questions[].mechanic. Each selected wordId must occur exactly once. Use only the keys specified here, including conditional fields below when applicable."),
    responseContract(request.type === 'mixed' ? 'Include questions[].questionType for each exercise, using a value from allowedQuestionTypes. The top-level type remains mixed.' : ''),
    responseContract('Prompts must be nonempty and at most 4000 characters. All answers, alternatives and distractors must be nonempty and at most 300 characters each. Put acceptable alternative answers in acceptedAlternatives (up to 10 entries; use [] if none).'),
    responseContract('explanation: a string of at most 4000 characters containing the additional feedback described above. Use an empty string if no additional feedback is useful.'),
    ...types.map(type => fragment(type, QUESTION_TYPES[type].outputRequirements)),
    ...mechanics.map(mechanic => fragment(mechanic, ANSWER_MECHANICS[mechanic].outputRequirements)),
    responseContract('Return the JSON directly as response text, not as a file.'),
    responseContract("The following structural example shows one entry for the first word. Replace placeholders with real content; the example does not assign a question or answer type to any word:"),
    responseContract(JSON.stringify(example, null, 2)),
  ];
}

// [INPUT DATA]
// Only send fields needed for generation. Exclude local metadata and saved dictionary context.
function promptInput(request, types) {
  const { language, words } = request;
  return {
    language,
    allowedQuestionTypes: types,
    allowedAnswers: legacyAnswerConfig(request) ? allowedTrainingAnswers(request) : request.allowedAnswers,
    words: words.map(({ id, term, partOfSpeech, intendedMeaning, mechanic, choiceCount }) => ({
      id, term,
      ...(partOfSpeech ? { partOfSpeech } : {}),
      ...(intendedMeaning ? { intendedMeaning } : {}),
      ...(mechanic !== undefined ? { mechanic } : {}),
      ...(legacyAnswerConfig(request) ? { choiceCount } : {})
    }))
  };
}

// Composition order separates general instructions, input interpretation,
// specialized generation instructions and output requirements. Owners are stable module IDs,
// not section numbers, so modules can be reviewed independently of a recipe.
export function exercisePromptSections(request) {
  const mixed = request.type === 'mixed';
  const types = allowedTrainingQuestionTypes(request);
  const mechanics = allowedTrainingAnswers(request);
  return [
    ['ROLE & LANGUAGE', [base(ROLE_AND_LANGUAGE)]],
    ['WORD MEANING & USAGE', [base(WORD_MEANING_USAGE)]],
    ['INPUT PROCESSING', [base(INPUT_PROCESSING)]],
    ['WORD PROPERTIES', [base(WORD_PROPERTIES)]],
    ['QUESTION TYPE SELECTION', [base('Randomly choose a question type for each word from the allowedQuestionTypes array in the JSON input.')]],
    ['ANSWER TYPE SELECTION', [base(legacyAnswerConfig(request)
      ? 'Randomly choose an answer type for each word from the allowedAnswers array in the JSON input.'
      : 'Randomly choose an answer type for each word from allowedAnswers[].mode in the JSON input. Apply any conditions of the selected mode.'),
      base(request.words.some(word => word.mechanic !== undefined) ? 'Preserve any assigned words[].mechanic values in questions[].mechanic.' : '')]],
    [`QUESTION TYPE — ${mixed ? 'MIXED QUESTION TYPES' : QUESTION_TYPES[request.type].title}`, types.map(type => fragment(type, QUESTION_TYPES[type].instructions))],
    ['ANSWER MECHANICS', mechanics.map(mode => fragment(mode, (legacyAnswerConfig(request) && ANSWER_MECHANICS[mode].legacyInstructions) || ANSWER_MECHANICS[mode].instructions))],
    ['QUESTION REQUIREMENTS', [base(QUESTION_REQUIREMENTS)]],
    ['ANSWER REQUIREMENTS', answerRequirements(request, types)],
    ['OUTPUT FORMAT', outputFormat(request, types, mechanics)],
    ['INPUT DATA', [base(JSON.stringify(promptInput(request, types), null, 2))]]
  ].map(([title, fragments]) => ({ title, fragments: fragments.filter(item => item.text) }));
}

export function buildAIPrompt(request, additionalSections = []) {
  return formatNumberedPrompt([
    ...exercisePromptSections(request).map(({ title, fragments }) => [title, fragments.map(item => item.text).join('\n\n')]),
    ...additionalSections
  ]);
}

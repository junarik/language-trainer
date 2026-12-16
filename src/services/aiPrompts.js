// AI Training prompt templates. Section numbers follow their order automatically.
// Request creation and JSON validation live in aiTraining.js.
// Each fragment belongs to a reusable module; both the actual prompt and the
// architecture reader use this composition, never separate instruction copies.
import { examples } from './trainingOutputExamples.js';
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
- words[].partOfSpeech — Optional. Use the specified part of speech when provided; otherwise, determine the appropriate part of speech independently.`;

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
const QUESTION_REQUIREMENTS = 'Use natural, idiomatic language and difficulty appropriate to the target vocabulary. Avoid artificial contexts and questions that reveal their own answer. Write the question in prompt. Give brief, useful feedback about the meaning or usage of the target word in explanation. Do not restate the question, reproduce its completed sentence, or merely repeat the target word or answer.';

// [ANSWER REQUIREMENTS]
function answerRequirements(request, types) {
  const languageSpecific = request.language === 'de'
    ? 'Respect German noun capitalization and articles as required by the selected exercise.'
    : '';
  return [
    base('Provide only the complete target word or expression in the grammatical form required by the question. Use expectedAnswer for this answer.'),
    ...types.map(type => fragment(type, QUESTION_TYPES[type].answerRequirements)),
    base(languageSpecific)
  ];
}

// [OUTPUT FORMAT] -- shared rules plus the configuration-specific response example.
const responseContract = text => fragment('response-contract', text);
// Use synthetic vocabulary, never actual input IDs or words, in the example.
export function trainingOutputExample(request, types = allowedTrainingQuestionTypes(request), mechanics = allowedTrainingAnswers(request)) {
  const visual = request.type === 'illustration';
  const german = request.language === 'de';
  const visualSamples = german ? [
    ['Regenschirm', 'noun', '', 'Schützt vor Regen.', ['Hut', 'Mantel', 'Schal', 'Handschuh', 'Stiefel', 'Rucksack', 'Koffer', 'Gürtel', 'Helm']],
    ['Apfel', 'noun', '', 'Eine runde Obstfrucht.', ['Birne', 'Pflaume', 'Orange', 'Banane', 'Kirsche', 'Zitrone', 'Melone', 'Traube', 'Aprikose']]
  ] : [
    ['umbrella', 'noun', '', 'Protects against rain.', ['hat', 'coat', 'scarf', 'glove', 'boot', 'backpack', 'suitcase', 'belt', 'helmet']],
    ['apple', 'noun', '', 'A round fruit.', ['pear', 'plum', 'orange', 'banana', 'cherry', 'lemon', 'melon', 'grape', 'apricot']]
  ];
  const svgSamples = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 55 Q50 -15 90 55 Z" fill="#3578aa"/><path d="M50 55 V82 Q50 95 63 85" fill="none" stroke="#333333" stroke-width="4"/><path d="M15 5 L10 18 M40 0 L35 13 M75 5 L70 18" stroke="#3578aa" stroke-width="2"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 32 C15 8 5 48 22 75 Q36 95 50 85 Q65 95 80 75 C95 48 85 8 50 32 Z" fill="#ca3434"/><path d="M50 32 Q47 15 57 9" fill="none" stroke="#633b20" stroke-width="5"/><ellipse cx="68" cy="17" rx="13" ry="6" fill="#388342"/></svg>'
  ];
  const sampleTypes = ['gap', 'definition', 'definition', 'gap'];
  return (visual ? visualSamples : examples[request.language]).map(([term, , gap, definition, incorrect], i) => {
    const answerMechanic = mechanics[i % mechanics.length];
    const questionType = types.includes(sampleTypes[i]) ? sampleTypes[i] : types[0];
    const question = questionType === 'gap' ? gap : definition;
    const standardWord = request.words.find(word => word.mechanic === 'standard') ?? request.words[0];
    return {
      wordId: `example-${i + 1}`, answerMechanic, questionType,
      ...(answerMechanic === 'tiles' ? { tiles: { parts: term.match(/[^\s]{1,3}/gu), extras: ['xy', 'zz', 'qq'] } } : {}),
      prompt: visual ? (german ? 'Welches Wort passt zum Bild?' : 'Which word matches the picture?') : answerMechanic === 'typed' ? question : question.replace(/ \([^)]*\)$/, ''),
      expectedAnswer: term,
      ...(answerMechanic === 'standard' ? { distractors: Array.from({ length: trainingChoiceCount(request, standardWord) - 1 }, (_, j) => incorrect[j]) } : {}),
      explanation: questionType === 'definition' ? '' : definition.replace(/ \([^)]*\)$/, ''),
      ...(visual ? { svg: svgSamples[i] } : {})
    };
  });
}
function outputFormat(request, types, mechanics) {
  const example = trainingOutputExample(request, types, mechanics);
  return [
    responseContract("Return a JSON array containing all exercises of the test. Represent each exercise as a separate JSON object. Do not include additional text or Markdown fences.\n\nGenerate one exercise per input word and copy its id to wordId.\n\nEvery exercise must contain:\n- wordId\n- answerMechanic\n- questionType\n- prompt\n- expectedAnswer\n- explanation\n\nInclude additional properties only when required by the selected question type or answer mechanic.\n\nDo not include any other properties."),
    ...types.map(type => fragment(type, QUESTION_TYPES[type].outputRequirements)),
    ...mechanics.map(mechanic => fragment(mechanic, ANSWER_MECHANICS[mechanic].outputRequirements)),
    responseContract('Return the JSON directly as response text, not as a file.'),
    responseContract("The following JSON shows examples of generated test exercises. Use the actual input data, not the example words or IDs:"),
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
    allowedAnswers: legacyAnswerConfig(request) ? allowedTrainingAnswers(request) : request.allowedAnswers.map(({ mode, ...conditions }) => ({ answerMechanic: mode, ...conditions })),
    words: words.map(({ id, term, partOfSpeech, intendedMeaning, mechanic, choiceCount }) => ({
      id, term,
      ...(partOfSpeech ? { partOfSpeech } : {}),
      ...(intendedMeaning ? { intendedMeaning } : {}),
      ...(mechanic !== undefined ? { answerMechanic: mechanic } : {}),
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
    ['QUESTION TYPE SELECTION', [base('Randomly choose a question type for each word from the allowedQuestionTypes array in the JSON input. Put the selected question type in questionType.')]],
    ['ANSWER TYPE SELECTION', [base(legacyAnswerConfig(request)
      ? 'Randomly choose an answer mechanic for each word from the allowedAnswers array in the input JSON.'
      : 'Randomly choose an answer mechanic for each word from the allowedAnswers array in the input JSON. Apply any conditions of the selected answer mechanic.'),
      base('Put the selected answer mechanic in answerMechanic.'),
      base(request.words.some(word => word.mechanic !== undefined) ? 'Preserve any assigned words[].answerMechanic values in answerMechanic.' : '')]],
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

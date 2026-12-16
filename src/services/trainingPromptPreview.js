import { trainingChoiceCount } from './aiPrompts.js';
import { AI_TYPES, buildAIPrompt, makeAIQueue } from './aiTraining.js';
import { makeManualTrainingRequest } from './manualTrainingWords.js';
import { presetRequestOptions } from './trainingPresets.js';
import { goldRequest, goldPrompt } from './aiTestLibrary.js';
import { buildWordImagePrompt } from './wordImagePrompt.js';
import { buildWordFollowupPrompt } from './wordFollowup.js';


export const TRAINING_PROMPT_KINDS = Object.freeze([
  { id: 'standard', label: 'Standard Practice' },
  { id: 'written', label: 'Written Recall' },
  { id: 'illustration', label: 'Visual Clue' },
  { id: 'gold', label: 'Gold Challenge', options: [
    { id: 'gold:new', label: 'Gold Challenge — Standard Practice' },
    { id: 'gold:written', label: 'Gold Challenge — Written Recall' }
  ] },
  { id: 'image', label: 'Image vocabulary extraction' },
  { id: 'word-followup', label: 'Word follow-up' }
]);

// Only the selected exercise mode exposes its related Gold variant. Independent
// tasks remain top-level tiles, and links can still select any actual purpose.
export function trainingPurposePicker(kinds, purpose) {
  const primary = kinds.filter(item => !item.options);
  const gold = kinds.find(item => item.id === 'gold')?.options ?? [];
  const active = purpose === 'gold:new' ? 'standard' : purpose === 'gold:written' ? 'written' : purpose;
  const variant = active === 'standard' ? 'gold:new' : active === 'written' ? 'gold:written' : null;
  const base = primary.find(item => item.id === active);
  const extension = gold.find(item => item.id === variant);
  return { primary, active, variants: base && extension ? [base, extension] : [] };
}

// A purpose describes a real generation path. Gold composes
// the same production base builder, but with its own request parameters.
export function createTrainingPurposePreview(purpose, language, presets) {
  const [kind, variant] = purpose.split(':');
  const mode = kind === 'illustration' ? 'illustration' : kind === 'written' || variant === 'written' ? 'written' : 'new';
  const base = mode === 'new' ? 'standard' : 'written';
  if (!TRAINING_PROMPT_KINDS.flatMap(item => item.options || [item]).some(item => item.id === purpose)) {
    throw new RangeError('Unknown prompt purpose');
  }
  if (kind === 'word-followup') {
    const [term, partOfSpeech, question, , incorrect] = examples[language][0];
    const context = {language, term, partOfSpeech, question, questionType: 'gap', answerMechanic: 'standard',
      expectedAnswer: term, learnerAnswer: incorrect[0], incorrectOptions: incorrect, choicesSeen: true, verdict: 'wrong',
      intendedMeaning: language === 'de' ? 'eine Schwierigkeit bewältigen' : 'to deal successfully with a difficulty'};
    return {prompt: buildWordFollowupPrompt(context, [{role: 'user', text: language === 'de' ? 'Wie wird dieses Wort verwendet?' : 'How is this word used?'}]),
      request: null, uses: [], sources: ['src/services/wordFollowup.js'], note: 'Uses an illustrative answered exercise and learner question. The actual request uses the current exercise and recent conversation.'};
  }
  const generation = ['standard', 'written', 'illustration'].includes(kind);
  const preview = createTrainingPromptPreview(generation ? 'training' : kind, mode, language, presets[mode]);
  return {
    ...preview,
    uses: kind === 'gold' ? [base] : [],
    sources: kind === 'image' ? ['src/services/wordImagePrompt.js'] : [
      'src/services/aiPrompts.js',
      ...(kind === 'gold' ? ['src/services/aiTestLibrary.js'] : [])
    ],
    note: kind === 'image'
      ? 'This is the actual text instruction sent with an uploaded image. No image is included in this preview.'
      : 'Uses saved exercise settings and example vocabulary. Live input data varies by test.'
  };
}

// Synthetic vocabulary only. Never read a dictionary, previous session, photo,
// profile or account token to construct a preview. The production builders
// remain the sole source of instructions and JSON schemas.
const examples = {
  en: [
    ['overcome', 'verb', 'She hopes to ___ her fear. (bare infinitive)', 'To successfully deal with a difficulty. (bare infinitive)', ['avoid', 'ignore', 'create']],
    ['reluctant', 'adjective', 'He was ___ to leave his family. (adjective)', 'Unwilling to do something. (adjective)', ['eager', 'delighted', 'determined']],
    ['disparity', 'noun', 'There is a large ___ in income between the groups. (singular noun)', 'A significant inequality or difference. (singular noun)', ['similarity', 'agreement', 'balance']],
    ['foster', 'verb', 'The project aims to ___ cooperation. (bare infinitive)', 'To encourage the development of something. (bare infinitive)', ['prevent', 'restrict', 'oppose']]
  ],
  de: [
    ['überwinden', 'verb', 'Sie möchte ihre Angst ___. (Infinitiv)', 'Eine Schwierigkeit erfolgreich bewältigen. (Infinitiv)', ['vermeiden', 'ignorieren', 'verursachen']],
    ['zögerlich', 'adjective', 'Er reagierte ___ auf die Einladung. (Adverbialform)', 'Unsicher und nicht sofort entschlossen. (Grundform)', ['entschlossen', 'begeistert', 'selbstbewusst']],
    ['Unterschied', 'noun', 'Der ___ zwischen den Ergebnissen ist groß. (Nominativ Singular, ohne Artikel)', 'Das Merkmal, das zwei Dinge voneinander unterscheidet. (Nominativ Singular, ohne Artikel)', ['Vorteil', 'Zusammenhang', 'Ausgleich']],
    ['fördern', 'verb', 'Das Projekt soll die Zusammenarbeit ___. (Infinitiv)', 'Die Entwicklung von etwas unterstützen. (Infinitiv)', ['verhindern', 'begrenzen', 'erschweren']]
  ]
};

export function createTrainingPromptPreview(kind, mode, language, config) {
  if (!Object.hasOwn(examples, language)) throw new RangeError('Unsupported study language');
  if (!['training', 'gold', 'image'].includes(kind)) throw new RangeError('Unknown prompt kind');
  if (kind === 'image') return { prompt: buildWordImagePrompt(language), request: null };
  const sample = examples[language];
  const sampleTypes = ['gap', 'definition', 'definition', 'gap'];
  const words = sample.map(([term, partOfSpeech], index) => ({ id: `example-${index + 1}`, term, partOfSpeech, ...(index === 0 ? {intendedMeaning: language === 'de' ? 'eine Schwierigkeit bewältigen' : 'to deal successfully with a difficulty'} : {}) }));
  const options = presetRequestOptions(mode, config);
  // Explicit alternate types are supported only in the read-only prompt preview.
  if (mode === 'written' && Object.hasOwn(AI_TYPES, config?.type)) options.type = config.type;
  const request = makeManualTrainingRequest(words, {
    ...options, language, requestId: 'example-training'
  }, new Date('2026-01-01T12:00:00Z'), () => 0);
  if (kind === 'training') return { prompt: buildAIPrompt(request), request };

  // Model a previously generated test with valid illustrative questions, using
  // the real response parser to avoid inventing a second queue format.
  const response = {
    format: 'language-trainer-ai-exercises', version: 2, requestId: request.requestId,
    language, type: request.type, answerMode: request.answerMode,
    questions: request.words.map((word, i) => {
      const [term, , gap, definition, incorrect] = sample[i];
      const mechanic = request.allowedAnswers[i % request.allowedAnswers.length].mode;
      const type = request.type === 'mixed' ? sampleTypes[i] : request.type;
      const question = type === 'gap' ? gap : definition;
      return { wordId: word.id, mechanic, ...(request.type === 'mixed' ? { questionType: type } : {}),
        ...(mechanic === 'tiles' ? { tiles: { parts: term.match(/.{1,3}/gu), extras: ['xy', 'zz', 'qq'] } } : {}), prompt: mechanic === 'typed' ? question : question.replace(/ \([^)]*\)$/, ''),
        expectedAnswer: term, acceptedAlternatives: [], distractors: mechanic === 'standard' ? Array.from({ length: trainingChoiceCount(request, word) - 1 }, (_, j) => incorrect[j] ?? `option ${j + 1}`) : [],
        explanation: language === 'en' ? 'Illustrative previous answer.' : 'Beispiel für eine frühere Antwort.' };
    })
  };
  const test = { id: 'example-test', language, queue: makeAIQueue(request, JSON.stringify(response)), gold: { unlockedAt: '2026-01-01T12:00:00Z' } };
  const next = goldRequest(test, 'example-gold');
  return { prompt: goldPrompt(test, next), request: next };
}

// Preserve the full original string for copying. Section navigation is only
// a presentation of the generated prompt, not a second set of instructions.
export function splitTrainingPrompt(prompt) {
  const headings = [...prompt.matchAll(/^\[(\d{2,})\. ([^\r\n\]]+)\]\r?$/gm)];
  if (!headings.length) return [{ id: 'text', title: '', body: prompt }];
  return headings.map((heading, index) => ({
    id: heading[2].split(' — ')[0], number: heading[1], title: heading[2],
    body: prompt.slice(heading.index + heading[0].length, headings[index + 1]?.index ?? prompt.length).trim()
  }));
}

// Payloads are not reusable instructions. The complete input remains available
// in Full prompt and Copy full prompt, which use the original prompt string.
export function splitTrainingReviewPrompt(prompt) {
  return splitTrainingPrompt(prompt).filter(section => section.id !== 'INPUT DATA');
}

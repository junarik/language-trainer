import { buildAIPrompt, makeAIQueue } from './aiTraining.js';
import { makeManualTrainingRequest } from './manualTrainingWords.js';
import { presetRequestOptions } from './trainingPresets.js';
import { goldRequest, goldPrompt, questionRequest, regenerationPrompt } from './aiTestLibrary.js';
import { buildWordImagePrompt } from './wordImagePrompt.js';

export const TRAINING_PROMPT_KINDS = Object.freeze([
  { id: 'standard', label: 'Standard Practice' },
  { id: 'written', label: 'Written Recall' },
  { id: 'gold', label: 'Gold Challenge', options: [
    { id: 'gold:new', label: 'Gold Challenge — Standard Practice' },
    { id: 'gold:written', label: 'Gold Challenge — Written Recall' }
  ] },
  { id: 'regenerate', label: 'Question regeneration', options: [
    { id: 'regenerate:new', label: 'Question regeneration — Multiple choice' },
    { id: 'regenerate:tiles', label: 'Question regeneration — Answer tiles' },
    { id: 'regenerate:written', label: 'Question regeneration — Written Recall' }
  ] },
  { id: 'image', label: 'Image vocabulary extraction' }
]);

// A purpose describes a real generation path. Gold and regeneration compose
// the same production base builder, but with their own request parameters.
export function createTrainingPurposePreview(purpose, language, presets) {
  const [kind, variant] = purpose.split(':');
  const mode = kind === 'written' || variant === 'written' ? 'written' : 'new';
  const base = mode === 'new' ? 'standard' : 'written';
  if (!TRAINING_PROMPT_KINDS.flatMap(item => item.options || [item]).some(item => item.id === purpose)) {
    throw new RangeError('Unknown prompt purpose');
  }
  const generation = ['standard', 'written'].includes(kind);
  const mechanic = kind === 'regenerate' && mode === 'new' ? (variant === 'tiles' ? 'tiles' : 'standard') : undefined;
  const preview = createTrainingPromptPreview(generation ? 'training' : kind, mode, language, presets[mode], mechanic);
  return {
    ...preview,
    uses: ['gold', 'regenerate'].includes(kind) ? [base] : [],
    sources: kind === 'image' ? ['src/services/wordImagePrompt.js'] : [
      'src/services/aiPrompts.js',
      ...(['gold', 'regenerate'].includes(kind) ? ['src/services/aiTestLibrary.js'] : [])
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

export function createTrainingPromptPreview(kind, mode, language, config, mechanic) {
  if (!Object.hasOwn(examples, language)) throw new RangeError('Unsupported study language');
  if (!['training', 'gold', 'regenerate', 'image'].includes(kind)) throw new RangeError('Unknown prompt kind');
  if (kind === 'image') return { prompt: buildWordImagePrompt(language), request: null };
  const sample = examples[language];
  const sampleTypes = ['gap', 'definition', 'definition', 'gap'];
  const words = sample.map(([term, partOfSpeech], index) => ({ id: `example-${index + 1}`, term, partOfSpeech, tags: [], questions: [] }));
  const request = makeManualTrainingRequest(words, {
    ...presetRequestOptions(mode, config), language, requestId: 'example-training'
  }, new Date('2026-01-01T12:00:00Z'), () => 0);
  if (kind === 'training') return { prompt: buildAIPrompt(request), request };

  // Model a previously generated test with valid illustrative questions, using
  // the real response parser to avoid inventing a second queue format.
  const response = {
    format: 'language-trainer-ai-exercises', version: 2, requestId: request.requestId,
    language, type: request.type, answerMode: request.answerMode,
    questions: request.words.map((word, i) => {
      const [term, , gap, definition, incorrect] = sample[i];
      const type = request.type === 'mixed' ? sampleTypes[i] : request.type;
      const question = type === 'gap' ? gap : definition;
      return { wordId: word.id, mechanic: word.mechanic, ...(request.type === 'mixed' ? { questionType: type } : {}),
        ...(word.mechanic === 'tiles' ? { tiles: { parts: term.match(/.{1,3}/gu), extras: ['xy', 'zz', 'qq'] } } : {}), prompt: word.mechanic === 'typed' ? question : question.replace(/ \([^)]*\)$/, ''),
        expectedAnswer: term, acceptedAlternatives: [], distractors: word.mechanic === 'standard' ? incorrect : [],
        explanation: language === 'en' ? 'Illustrative previous answer.' : 'Beispiel für eine frühere Antwort.' };
    })
  };
  const test = { id: 'example-test', language, queue: makeAIQueue(request, JSON.stringify(response)), gold: { unlockedAt: '2026-01-01T12:00:00Z' } };
  if (kind === 'gold') {
    const next = goldRequest(test, 'example-gold');
    return { prompt: goldPrompt(test, next), request: next };
  }
  const index = mechanic ? test.queue.findIndex(word => word.q.autoMechanic === mechanic) : 0;
  const next = questionRequest(test, index, 'example-regeneration');
  return { prompt: regenerationPrompt(test, index, next), request: next };
}

// Preserve the full original string for copying. Section navigation is only
// a presentation of the generated prompt, not a second set of instructions.
export function splitTrainingPrompt(prompt) {
  const headings = [...prompt.matchAll(/^\[((?:0[1-9]|10)\. [^\r\n\]]+)\]\r?$/gm)];
  if (!headings.length) return [{ id: 'text', title: '', body: prompt }];
  return headings.map((heading, index) => ({
    id: heading[1].slice(0, 2), title: heading[1].slice(4),
    body: prompt.slice(heading.index + heading[0].length, headings[index + 1]?.index ?? prompt.length).trim()
  }));
}

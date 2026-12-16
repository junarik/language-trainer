// A module owns its instructions and any specialized
// answer/output rules. The composer only selects modules; the explorer reads
// the same modules through the composer. No separate UI example registry.
function questionModule(id, { label, title, name, task, answerRequirements, outputRequirements }) {
  return [id, Object.freeze({
    label, title,
    instructions: `${name} (${id}): ${task[0].toUpperCase()}${task.slice(1)}`,
    answerRequirements,
    ...(outputRequirements ? { outputRequirements } : {})
  })];
}

export const QUESTION_TYPES = Object.freeze(Object.fromEntries([
  questionModule('gap', {
    label: 'Missing Word', title: 'MISSING WORD', name: 'Missing word',
    task: 'create a natural sentence with a clear intended meaning. Avoid gaps that leave the intended answer unclear. Replace the target word or expression with one or more blanks, each written as ___ (exactly three underscores). Use multiple blanks when the target naturally occurs in separated parts.',
    answerRequirements: 'If the question contains multiple blanks, return the missing words or word parts in the `expectedAnswer` field, in the order in which the blanks appear, separated by a single space. Apply the same format to incorrect answers.'
  }),
  questionModule('definition', {
    label: 'Word Explanation', title: 'WORD EXPLANATION', name: 'Word explanation',
    task: 'create one concise monolingual definition or paraphrase that accurately describes the target term in the selected meaning. Avoid vague definitions. Do not include the word itself, a transparent inflection, or a translation in the definition.',
    answerRequirements: 'For a definition, normally use the base form of the target word or expression unless the definition explicitly requires another form.'
  }),
  questionModule('illustration', {
    label: 'Visual Clue', title: 'VISUAL CLUE', name: 'Visual clue',
    task: 'design an illustration that conveys the intended meaning of the target word or expression through visual context. Use situations, actions, objects, contrasts, facial expressions or visual metaphors as appropriate. Provide a strong, distinctive clue that requires the learner to infer the answer. Avoid generic scenes, isolated objects when a contextual scene is more informative, and any visible words, captions, labels or signs that reveal the answer. Keep the illustration visually coherent and focused on the intended meaning. Adapt its complexity to the target vocabulary.',
    answerRequirements: 'Fill the `expectedAnswer` field with the target word or expression in its usual base form unless the visual context requires a different grammatical form. Do not reveal the answer in the `prompt` field.',
    outputRequirements: `For question type: "illustration", generate an SVG illustration representing the intended meaning of the target word and return it in svg.
Provide a neutral instruction in prompt without revealing the answer. Include svg only for illustration exercises.`
  })
]));

// Text-only practice deliberately excludes the separately generated image type.
export const TEXT_QUESTION_TYPES = Object.freeze(Object.keys(QUESTION_TYPES).filter(id => id !== 'illustration'));

function mechanicModule(id, { label, introduction, task, outputTask }) {
  return [id, Object.freeze({
    label,
    instructions: `${introduction}, ${task}`,
    outputRequirements: outputTask ? `${introduction}, ${outputTask}` : ''
  })];
}

const standardInstructions = countSource => `For multiple-choice questions, generate the number of answer options specified by ${countSource}, with one expected answer and the remaining options incorrect.
Put the incorrect options in distractors. They must be distinct, must not match expectedAnswer, and must be plausible and match the grammatical form and part of speech of the expected answer.`;

export const ANSWER_MECHANICS = Object.freeze(Object.fromEntries([
  ['standard', Object.freeze({
    label: 'Multiple Choice',
    instructions: standardInstructions('conditions.choiceCount of the standard answerMechanic in allowedAnswers'),
    legacyInstructions: standardInstructions("that word's choiceCount")
  })],
  mechanicModule('tiles', {
    label: 'Answer Tiles', introduction: 'For tiles (assemble the answer)',
    task: 'decide how to divide the answer and whether to include extra tiles, based on what makes a meaningful challenge for the learner.',
    outputTask: 'split expectedAnswer into correct answer pieces and put them in tiles.parts in any order. Put any additional incorrect tiles in tiles.extras (which may be empty). Do not include spaces inside tiles. Provide at least two tiles in total.'
  }),
  mechanicModule('typed', {
    label: 'Written Recall', introduction: 'For answer type: "typed (written recall)"',
    task: 'Specify the required grammatical form in the question only when necessary to avoid ambiguity, without revealing the answer.'
  })
]));

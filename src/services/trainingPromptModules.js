import { inputReference, outputReference } from './trainingPromptReferences.js';
import { MAX_SVG_CHARS } from './svgIllustration.js';

// A module owns its instructions, input selector/example, and any specialized
// answer/output rules. The composer only selects modules; the explorer reads
// the same modules through the composer. No separate UI example registry.
function questionModule(id, { label, title, name, task, answerRequirements, outputRequirements }) {
  const selector = `When words[].questionType is "${id}", or "${id}" is selected from allowedQuestionTypes for a word without an assigned type (including when it is the only allowed value),`;
  return [id, Object.freeze({
    label, title,
    instructions: inputReference(`${name} (${id}): ${selector} ${task}`, {
      allowedQuestionTypes: [id], words: [{ questionType: id }]
    }),
    answerRequirements,
    ...(outputRequirements ? { outputRequirements } : {})
  })];
}

export const QUESTION_TYPES = Object.freeze(Object.fromEntries([
  questionModule('gap', {
    label: 'Missing Word', title: 'MISSING WORD', name: 'Missing word',
    task: 'create a natural sentence with a clear intended meaning. Avoid gaps that leave the intended answer unclear. Replace the target word or expression with one or more blanks, each written as ___ (exactly three underscores). Use multiple blanks when the target naturally occurs in separated parts.',
    answerRequirements: 'For multiple blanks, join the missing parts in sentence order with a single space. Apply the same format to incorrect answers.'
  }),
  questionModule('definition', {
    label: 'Word Explanation', title: 'WORD EXPLANATION', name: 'Word explanation',
    task: 'create one concise monolingual definition or paraphrase that accurately describes the target term in the selected meaning. Avoid vague definitions. Do not include the word itself, a transparent inflection, or a translation in the definition.',
    answerRequirements: 'For a definition, normally use the base form of the target word or expression unless the definition explicitly requires another form.'
  }),
  questionModule('illustration', {
    label: 'Visual Clue', title: 'VISUAL CLUE', name: 'Visual clue',
    task: 'design an illustration that conveys the intended meaning of the target word or expression through visual context. Use situations, actions, objects, contrasts, facial expressions or visual metaphors as appropriate. Provide a strong, distinctive clue that requires the learner to infer the answer. Avoid generic scenes, isolated objects when a contextual scene is more informative, and any visible words, captions, labels or signs that reveal the answer. Keep the illustration visually coherent and focused on the intended meaning. Adapt its complexity to the target vocabulary.',
    answerRequirements: 'Use the target word or expression in its usual base form unless the visual context requires a different grammatical form. Do not give away the answer in the question text.',
    outputRequirements: outputReference(`For an illustration exercise, draw the scene yourself and return complete SVG markup as a JSON string in questions[].svg, not an image description. Use a single svg root with xmlns="http://www.w3.org/2000/svg" and a numeric viewBox. Use only g, path, rect, circle, ellipse, line, polyline and polygon elements, with geometry attributes, fill and stroke (hex or named colors), opacity, line caps/joins, fill-rule, stroke-dasharray and numeric transforms. Do not use text, CSS, style, defs, gradients, links, scripts, external resources, animation, entities or comments. Use at most ${MAX_SVG_CHARS} ASCII characters per SVG; keep shapes and paths compact. Put a neutral instruction in questions[].prompt in the study language, without describing the answer. Use questions[].questionType as "illustration". Include svg only for this question type.`, {
      questions: [{ questionType: 'illustration', prompt: '<neutral learner instruction>', svg: '<complete SVG markup>' }]
    })
  })
]));

// Text-only practice deliberately excludes the separately generated image type.
export const TEXT_QUESTION_TYPES = Object.freeze(Object.keys(QUESTION_TYPES).filter(id => id !== 'illustration'));

function mechanicModule(id, { label, introduction, task, inputFields = {}, outputTask, outputFields }) {
  const condition = `when words[].mechanic is "${id}"`;
  return [id, Object.freeze({
    label,
    instructions: inputReference(`${introduction}, ${condition}, ${task}`, {
      words: [{ mechanic: id, ...inputFields }]
    }),
    outputRequirements: outputTask ? outputReference(`${introduction}, ${condition}, ${outputTask}`, {
      questions: [{ mechanic: id, ...outputFields }]
    }) : ''
  })];
}

export const ANSWER_MECHANICS = Object.freeze(Object.fromEntries([
  mechanicModule('standard', {
    label: 'Multiple Choice', introduction: 'For multiple-choice questions',
    task: `generate the number of answer options specified by that word's choiceCount, with one expected answer and the remaining options incorrect.
The incorrect answers must be plausible and match the grammatical form and part of speech of the expected answer.`,
    inputFields: { choiceCount: 4 }, // Illustrative only; actual count comes from the word.
    outputTask: 'words[].choiceCount is the total number of displayed options, including the expected answer. Put only incorrect options in questions[].distractors, with exactly choiceCount minus one entries. Do not duplicate any option or include the expected answer or an acceptable alternative in distractors, even with different capitalization.',
    outputFields: { distractors: ['<incorrect option 1>', '<incorrect option 2>', '<incorrect option 3>'] }
  }),
  mechanicModule('tiles', {
    label: 'Answer Tiles', introduction: 'For tiles (assemble the answer)',
    task: 'decide how to divide the answer and whether to include extra tiles, based on what makes a meaningful challenge for the learner.',
    outputTask: 'include tiles.parts (ordered array of correct answer pieces), tiles.extras (array of extra tiles, which may be empty), and tiles.separator (an empty string for direct concatenation or a single space for joining pieces) in the corresponding questions[] entry. Use an empty distractors array. For other exercises, omit tiles. Array examples show structure, not tile counts.',
    outputFields: { tiles: { parts: ['<piece 1>', '<piece 2>'], extras: [], separator: '' }, distractors: [] }
  }),
  mechanicModule('typed', {
    label: 'Written Recall', introduction: 'For typed (written recall)',
    task: 'provide no distractors and list genuinely valid alternatives explicitly. Use distractors: []. Specify the required grammatical form in the question only when necessary to avoid ambiguity, without revealing the answer.'
  })
]));

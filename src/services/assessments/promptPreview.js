import { OPEN, TYPES } from './model.js';
import { SAMPLED_FORMAT, ASSESSMENT_DURATIONS } from './sampling.js';
import { TOPICS } from './policy.js';
import { materialPrompt, gradePrompt, topicPrompt } from './prompts.js';

export const ASSESSMENT_PROMPT_KINDS = Object.freeze([
  { id: 'material', label: 'Exercise generation', options: Object.entries(TYPES).map(([id, label]) => ({ id: `material:${id}`, label })) },
  { id: 'grade', label: 'Open-answer evaluation', labelTemplate: 'Evaluate: {0}', options: OPEN.map(id => ({ id: `grade:${id}`, label: TYPES[id] })) },
  { id: 'planning', label: 'Assessment planning', options: [{id: 'topic:auto', label: 'Automatic topic selection'}] }
]);
const samples = {
  en: { terms: ['overcome', 'reluctant'], transformation: 'Rewrite using overcome: She **successfully dealt with** a difficulty.', sentence: 'Use overcome in a sentence explaining how a person handled a challenge and why it mattered.', discrimination: 'Explain the difference between overcome and endure. Which fits successfully resolving a problem?', situation: 'Explain a problem you overcame and why a friend was reluctant to help. Use both target terms.', reading: 'Explain why the characters were reluctant and how they could overcome their problem. Use both target terms.', writing: 'Write about overcoming a challenge despite feeling reluctant. Use both target terms.', passage: 'Two friends faced a difficult decision. One was reluctant to act, but they found a way to overcome the obstacle.', answer: 'Although I was reluctant to accept help, I managed to overcome the difficulty by working with a friend.' },
  de: { terms: ['überwinden', 'zögerlich'], transformation: 'Formuliere mit überwinden um: Sie **bewältigte** eine Schwierigkeit.', sentence: 'Verwende überwinden in einem Satz und erkläre, wie jemand ein Problem gelöst hat und warum es wichtig war.', discrimination: 'Erkläre den Unterschied zwischen überwinden und ertragen. Was passt zu einem gelösten Problem?', situation: 'Erkläre, wie du ein Problem überwunden hast und warum ein Freund zögerlich war. Verwende beide Zielwörter.', reading: 'Erkläre, warum die Figuren zögerlich waren und wie sie ihr Problem überwinden konnten. Verwende beide Zielwörter.', writing: 'Schreibe über eine Herausforderung, die du überwinden musstest, obwohl du zunächst zögerlich warst. Verwende beide Zielwörter.', passage: 'Zwei Freunde standen vor einer schwierigen Entscheidung. Einer reagierte zögerlich, aber gemeinsam konnten sie das Hindernis überwinden.', answer: 'Obwohl ich zunächst zögerlich war, konnte ich die Schwierigkeit mit der Hilfe eines Freundes überwinden.' }
};

// One representative generation batch, not a complete assessment. Real
// builders need only these fields; the selected vocabulary is synthetic.
export function createAssessmentPromptPreview(id, language, { minutes = 30, category = 'ielts', topic, locale = 'en' } = {}) {
  const [purpose, kind] = id.split(':');
  if (!ASSESSMENT_PROMPT_KINDS.some(group => group.options.some(option => option.id === id)) || !Object.hasOwn(samples, language) || !Object.hasOwn(TOPICS, category)) throw new RangeError('Unknown assessment prompt option');
  const sample = samples[language];
  const grouped = ['situation', 'reading', 'writing'].includes(kind);
  const words = sample.terms.slice(0, purpose === 'grade' && !grouped ? 1 : 2).map((term, i) => ({ id: `example-${i + 1}`, term }));
  const section = { kind, wordIds: words.map(w => w.id), material: null, answers: {}, grades: null };
  const duration = ASSESSMENT_DURATIONS.includes(minutes) ? minutes : 30;
  const assessment = { format: SAMPLED_FORMAT, language, topic: TOPICS[category].includes(topic) ? topic : TOPICS[category][0], topicCategory: category, words, sections: [section], timing: { minutes: duration } };
  if (purpose === 'grade') {
    section.material = { passage: kind === 'reading' ? sample.passage : '', bank: [], items: [{ prompt: sample[kind], wordIds: section.wordIds, accepted: [], tokens: [], rubric: 'Assess target usage, meaning, grammar and task completion.' }] };
    section.answers = { 0: sample.answer };
  }
  const requestId = `example-${purpose}-${kind}`;
  if (purpose === 'topic') return {
    prompt: topicPrompt(assessment, '', requestId), sources: ['src/services/assessments/prompts.js'], assessment, requestId, badge: `${duration} min`,
    note: 'AI chooses a topic from example vocabulary. The manual topic selectors do not affect this prompt.'
  };
  const prompt = purpose === 'grade' ? gradePrompt(assessment, 0, requestId, locale) : materialPrompt(assessment, 0, requestId);
  return { prompt, sources: ['src/services/assessments/prompts.js'], assessment, requestId, badge: `${duration} min`, note: 'Uses the selected duration and topic with example vocabulary and answers instead of personal data. Grading feedback uses the interface language.' };
}

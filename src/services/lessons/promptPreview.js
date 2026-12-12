import { applyCourseStage, createCourse, lessonId, makeCourseSpec, nextCourseStage } from './curriculum.js';
import { buildLessonPrompt } from './prompts.js';

export const LESSON_PROMPT_KINDS = Object.freeze([
  { id: 'plan', label: 'Course planning' },
  { id: 'outline', label: 'Unit planning' },
  { id: 'lesson', label: 'Lesson generation' },
  { id: 'checkpoint', label: 'Unit checkpoint generation' },
  { id: 'final', label: 'Final assessment generation' }
]);

// Illustrative prior-stage data, never read from a saved learner course.
const date = '2026-01-01T12:00:00Z';
const topics = [
  ['Greetings', 'Greet staff politely', 'Polite requests', 'Ask for a table'],
  ['Ordering', 'Choose a meal', 'Food preferences', 'Explain a preference'],
  ['Payment', 'Ask for the bill', 'Closing a visit', 'Thank the staff'],
  ['Reservations', 'Reserve a table', 'Availability', 'Ask about opening times'],
  ['Directions', 'Find a restaurant', 'Transport', 'Ask about routes'],
  ['Problems', 'Explain a problem', 'Solutions', 'Request a replacement'],
  ['Shopping', 'Ask about prices', 'Choices', 'Compare products'],
  ['Socializing', 'Make conversation', 'Plans', 'Arrange a meeting']
];
const samples = {
  en: [['Could we have a table, please?', 'Ask for a table'], ['Could I see the menu, please?', 'Ask for the menu'], ['Could we have the bill, please?', 'Ask for the bill']],
  de: [['Könnten wir bitte einen Tisch bekommen?', 'Ask for a table'], ['Könnte ich bitte die Speisekarte sehen?', 'Ask for the menu'], ['Könnten wir bitte die Rechnung bekommen?', 'Ask for the bill']]
};
function question(language, n) {
  const phrases = samples[language];
  const choices = [...phrases.map(p => p[0]), language === 'de' ? 'Ich wohne in Berlin.' : 'I live in Berlin.'];
  return { prompt: language === 'de' ? `Welche Bitte passt zu Situation ${n + 1}: ${['Tisch', 'Speisekarte', 'Rechnung'][n % 3]}?` : `Which request fits situation ${n + 1}: ${phrases[n % 3][1]}?`, choices, correctIndex: n % 3, explanation: 'Illustrative feedback.' };
}
export function createLessonPromptPreview(kind, language, { level = 'A2', unitCount = 3, explanationLanguage = 'en' } = {}) {
  if (!LESSON_PROMPT_KINDS.some(k => k.id === kind)) throw new RangeError('Unknown lesson prompt kind');
  const count = Number(unitCount);
  const spec = makeCourseSpec({ topic: 'Communicate confidently at a restaurant and in everyday situations.', language, level, unitCount: Number.isInteger(count) && count >= 1 && count <= topics.length ? count : 3, explanationLanguage });
  const requestId = `example-lesson-${kind}`;
  const result = (stage, context) => ({ stage, context, requestId, sources: ['src/services/lessons/prompts.js'], prompt: buildLessonPrompt(stage, context, requestId), badge: `${spec.level} · ${spec.unitCount}`, note: 'Uses an illustrative course and your selected level and unit count. Explanations use the interface language. No saved course is read.' });
  if (kind === 'plan') return result({ kind }, spec);
  const units = topics.slice(0, spec.unitCount);
  let course = createCourse('example-course', spec, { title: 'Everyday communication', summary: 'Practise common communicative situations.', units: units.map(([title, objective]) => ({ title, objective, focus: ['Useful expressions'] })), finalObjective: 'Communicate in new everyday situations.' }, date);
  let stage;
  // Walk the same production state machine used for real course preparation.
  while ((stage = nextCourseStage(course))) {
    if (stage.kind === kind && (kind !== 'lesson' || stage.lesson === 1)) return result(stage, course);
    const [title, objective, nextTitle, nextObjective] = units[stage.unit];
    let data;
    if (stage.kind === 'outline') data = { lessons: [{ title, objective, focus: ['Polite requests'] }, { title: nextTitle, objective: nextObjective, focus: ['Contextual vocabulary'] }], checkpointObjective: 'Apply the expressions in context.' };
    if (stage.kind === 'lesson') data = { explanation: 'Use a polite request in the appropriate situation.', examples: samples[language].slice(0, 2).map(([target, meaning]) => ({ target, meaning })), practice: [0, 1, 2].map(n => question(language, n)) };
    if (stage.kind === 'checkpoint') data = { questions: Array.from({ length: 5 }, (_, n) => ({ sourceId: lessonId(stage.unit, n % 2), question: question(language, n + 3) })) };
    course = applyCourseStage(course, stage, data, date);
  }
  throw new Error('Unknown lesson stage');
}

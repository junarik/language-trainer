// Course preparation is separate from the assessment/session engine.
export const COURSE_LIBRARY_KEY = 'ai-lesson-courses-v1';
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const MAX_UNITS = 8;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 500) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const list = (value, min, max, check) => Array.isArray(value) && value.length >= min && value.length <= max && value.every(check);
const keys = (value, expected) => record(value) && Object.keys(value).length === expected.length && expected.every(k => Object.hasOwn(value, k));
const unique = values => new Set(values).size === values.length;
const norm = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
const validSpec = spec => keys(spec, ['topic', 'language', 'level', 'unitCount', 'explanationLanguage']) && text(spec.topic, 1000) && ['de', 'en'].includes(spec.language) && LEVELS.includes(spec.level) && Number.isInteger(spec.unitCount) && spec.unitCount >= 1 && spec.unitCount <= MAX_UNITS && ['en', 'de', 'uk'].includes(spec.explanationLanguage);
const validUnit = unit => keys(unit, ['title', 'objective', 'focus']) && text(unit.title, 120) && text(unit.objective) && list(unit.focus, 1, 6, item => text(item, 180));
const validPlan = (plan, count) => keys(plan, ['title', 'summary', 'units', 'finalObjective']) && text(plan.title, 120) && text(plan.summary, 1000) && list(plan.units, count, count, validUnit) && unique(plan.units.map(unit => norm(unit.title))) && text(plan.finalObjective);
const validOutline = outline => keys(outline, ['lessons', 'checkpointObjective']) && list(outline.lessons, 2, 5, validUnit) && unique(outline.lessons.map(lesson => norm(lesson.title))) && text(outline.checkpointObjective);
const validQuestion = question => keys(question, ['prompt', 'choices', 'correctIndex', 'explanation']) && text(question.prompt, 1000) && list(question.choices, 4, 4, choice => text(choice, 300)) && unique(question.choices.map(norm)) && Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < 4 && text(question.explanation, 1000);
const validQuestions = (questions, min, max) => list(questions, min, max, validQuestion) && unique(questions.map(q => norm(q.prompt)));
const validLesson = lesson => keys(lesson, ['explanation', 'examples', 'practice']) && text(lesson.explanation, 4000) && list(lesson.examples, 2, 6, example => keys(example, ['target', 'meaning']) && text(example.target, 500) && text(example.meaning, 500)) && validQuestions(lesson.practice, 3, 6);
function validAssessment(assessment, ids, min, max) {
  return keys(assessment, ['questions']) && list(assessment.questions, min, max, item => keys(item, ['sourceId', 'question']) && ids.includes(item.sourceId) && validQuestion(item.question)) && ids.every(id => assessment.questions.some(item => item.sourceId === id)) && unique(assessment.questions.map(item => norm(item.question.prompt)));
}
export function makeCourseSpec({topic, language, level, unitCount, explanationLanguage}) {
  const spec = {topic: typeof topic === 'string' ? topic.trim() : topic, language, level, unitCount, explanationLanguage};
  if (!validSpec(spec)) throw new Error('Invalid course settings.');
  return spec;
}
export const unitId = index => `u${index + 1}`;
export const lessonId = (unitIndex, lessonIndex) => `${unitId(unitIndex)}-l${lessonIndex + 1}`;
export function createCourse(id, spec, plan, now = new Date().toISOString()) {
  if (!text(id, 100) || !validSpec(spec) || !validPlan(plan, spec.unitCount)) throw new Error('Invalid course plan.');
  return {id, revision: 1, createdAt: now, updatedAt: now, spec, plan, units: plan.units.map(() => ({outline: null, lessons: [], checkpoint: null})), final: null};
}
export function nextCourseStage(course) {
  // Prepare all unit outlines before generating individual materials.
  for (let u = 0; u < course.units.length; u++) if (!course.units[u].outline) return {kind: 'outline', unit: u};
  for (let u = 0; u < course.units.length; u++) {
    const unit = course.units[u];
    for (let l = 0; l < unit.lessons.length; l++) if (!unit.lessons[l]) return {kind: 'lesson', unit: u, lesson: l};
    if (!unit.checkpoint) return {kind: 'checkpoint', unit: u};
  }
  return course.final ? null : {kind: 'final'};
}
export function validStageData(stage, data, courseOrSpec) {
  const course = courseOrSpec;
  if (stage.kind === 'plan') return validPlan(data, course.unitCount);
  if (stage.kind === 'outline') return validOutline(data);
  if (stage.kind === 'lesson') return validLesson(data);
  if (stage.kind === 'checkpoint') return validAssessment(data, course.units[stage.unit].outline.lessons.map((_, l) => lessonId(stage.unit, l)), 5, 12);
  if (stage.kind === 'final') return validAssessment(data, course.units.map((_, u) => unitId(u)), Math.max(8, course.units.length), 20);
  return false;
}
export function parseStageResponse(raw, requestId, stage, context) {
  if (typeof raw !== 'string' || raw.length > 200000) throw new Error('Invalid AI lesson response.');
  const source = raw.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1');
  let response;
  try { response = JSON.parse(source); } catch { throw new Error('Invalid AI lesson response.'); }
  if (!keys(response, ['requestId', 'stage', 'data']) || response.requestId !== requestId || response.stage !== stage.kind || !validStageData(stage, response.data, context)) throw new Error('Invalid AI lesson response.');
  return response.data;
}
export function applyCourseStage(course, stage, data, now = new Date().toISOString()) {
  const expected = nextCourseStage(course);
  if (!expected || expected.kind !== stage.kind || expected.unit !== stage.unit || expected.lesson !== stage.lesson || !validStageData(stage, data, course)) throw new Error('Unexpected course stage.');
  const next = structuredClone(course);
  if (stage.kind === 'outline') {
    const unit = next.units[stage.unit];
    unit.outline = data; unit.lessons = data.lessons.map(() => null);
  } else if (stage.kind === 'lesson') next.units[stage.unit].lessons[stage.lesson] = data;
  else if (stage.kind === 'checkpoint') next.units[stage.unit].checkpoint = data;
  else next.final = data;
  next.revision++; next.updatedAt = now;
  return next;
}
export function validCourse(course, language) {
  if (!keys(course, ['id', 'revision', 'createdAt', 'updatedAt', 'spec', 'plan', 'units', 'final']) || !text(course.id, 100) || !Number.isInteger(course.revision) || course.revision < 1 || ![course.createdAt, course.updatedAt].every(value => typeof value === 'string' && Number.isFinite(Date.parse(value))) || !validSpec(course.spec) || course.spec.language !== language || !validPlan(course.plan, course.spec.unitCount) || !Array.isArray(course.units) || course.units.length !== course.spec.unitCount) return false;
  // Rebuild in generation order: invalid/out-of-order partial records are rejected.
  try {
    let rebuilt = createCourse(course.id, course.spec, course.plan, course.createdAt);
    for (const unit of course.units) if (!keys(unit, ['outline', 'lessons', 'checkpoint']) || !Array.isArray(unit.lessons) || (!unit.outline && unit.lessons.length) || (unit.outline && (!validOutline(unit.outline) || unit.lessons.length !== unit.outline.lessons.length))) return false;
    for (let stage = nextCourseStage(rebuilt); stage; stage = nextCourseStage(rebuilt)) {
      const unit = course.units[stage.unit];
      const value = stage.kind === 'outline' ? unit.outline : stage.kind === 'lesson' ? unit.lessons[stage.lesson] : stage.kind === 'checkpoint' ? unit.checkpoint : course.final;
      if (value === null) break;
      rebuilt = applyCourseStage(rebuilt, stage, value, course.updatedAt);
    }
    return rebuilt.revision === course.revision && JSON.stringify(rebuilt.units) === JSON.stringify(course.units) && JSON.stringify(rebuilt.final) === JSON.stringify(course.final);
  } catch { return false; }
}
export function validCourseLibrary(value, language) {
  return keys(value, ['version', 'courses']) && value.version === 1 && Array.isArray(value.courses) && unique(value.courses.map(course => course?.id)) && value.courses.every(course => validCourse(course, language));
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSON_PROMPT_KINDS, createLessonPromptPreview } from '../src/services/lessons/promptPreview.js';
import { buildLessonPrompt } from '../src/services/lessons/prompts.js';
import { validCourse, nextCourseStage } from '../src/services/lessons/curriculum.js';
import { ASSESSMENT_PROMPT_KINDS, createAssessmentPromptPreview } from '../src/services/assessments/promptPreview.js';
import { materialPrompt, gradePrompt } from '../src/services/assessments/prompts.js';
import { OPEN, TYPES, validMaterial } from '../src/services/assessments/model.js';
import { TOPICS } from '../src/services/assessments/policy.js';
import { splitStructuredPrompt, formatPromptSection } from '../src/services/structuredPromptPreview.js';
import de from '../src/i18n/de.js';
import uk from '../src/i18n/uk.js';

const languages = ['en', 'de'];
const locales = ['en', 'de', 'uk'];
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('all five course stages preview the exact production builder with valid preceding course state', () => {
  for (const language of languages) for (const explanationLanguage of locales) for (const unitCount of [1, 3, 8]) for (const { id } of LESSON_PROMPT_KINDS) {
    const p = createLessonPromptPreview(id, language, { level: 'B2', unitCount, explanationLanguage });
    const spec = id === 'plan' ? p.context : p.context.spec;
    assert.deepEqual([spec.language, spec.level, spec.unitCount, spec.explanationLanguage], [language, 'B2', unitCount, explanationLanguage]);
    assert.equal(p.prompt, buildLessonPrompt(p.stage, p.context, p.requestId));
    if (id !== 'plan') {
      assert.ok(validCourse(p.context, language));
      assert.deepEqual(nextCourseStage(p.context), p.stage);
    }
    if (id === 'lesson') assert.match(p.prompt, /precedingExamples.*target/);
    if (id === 'final') assert.match(p.prompt, /checkpointPrompts/);
  }
});
test('invalid transient unit counts in the creation form do not crash the preview', () => {
  for (const unitCount of ['', '0', '99', '1.5']) assert.equal(createLessonPromptPreview('plan','en',{unitCount}).context.unitCount,3);
});
test('every assessment material and open grading preview uses the corresponding production prompt', () => {
  assert.deepEqual(ASSESSMENT_PROMPT_KINDS[0].options.map(x=>x.id),Object.keys(TYPES).map(x=>`material:${x}`));
  assert.deepEqual(ASSESSMENT_PROMPT_KINDS[1].options.map(x=>x.id),OPEN.map(x=>`grade:${x}`));
  for (const language of languages) for (const locale of locales) for (const [category, topics] of Object.entries(TOPICS)) for (const {id} of ASSESSMENT_PROMPT_KINDS.flatMap(group=>group.options)) {
    const p = createAssessmentPromptPreview(id,language,{level:'C1',category,topic:topics.at(-1),locale});
    const a = p.assessment;
    assert.equal(a.language, language);assert.equal(a.level,'C1');assert.equal(a.topicCategory,category);assert.equal(a.topic,topics.at(-1));
    assert.ok(a.words.every(w=>w.id.startsWith('example-')));
    if (id.startsWith('grade:')) {
      assert.ok(validMaterial(a.sections[0].material,a.sections[0]),id);
      assert.equal(p.prompt,gradePrompt(a,0,p.requestId,locale));
      assert.match(p.prompt,/passedWordIds/);
    } else assert.equal(p.prompt,materialPrompt(a,0,p.requestId));
  }
});
test('structured display preserves every instruction and both exact JSON blocks', () => {
  const previews = [...LESSON_PROMPT_KINDS.map(k=>createLessonPromptPreview(k.id,'en')), ...ASSESSMENT_PROMPT_KINDS.flatMap(g=>g.options.map(k=>createAssessmentPromptPreview(k.id,'de')))];
  for (const {prompt,requestId} of previews) {
    const parts=splitStructuredPrompt(prompt);
    assert.deepEqual(parts.map(p=>p.id),['instructions','output','input']);
    assert.ok(parts[0].body.length>100);
    assert.equal(JSON.parse(parts[1].body).requestId,requestId);
    assert.ok(JSON.parse(parts[2].body));
    for (const section of parts.slice(1)) assert.deepEqual(JSON.parse(formatPromptSection(section)), JSON.parse(section.body));
    assert.equal(formatPromptSection(parts[0]),parts[0].body);
    assert.equal(prompt.trim().replace(/\n+OUTPUT STRUCTURE\n/g,'\nOUTPUT STRUCTURE\n').replace(/\n+INPUT DATA\n/g,'\nINPUT DATA\n'),`${parts[0].body}\nOUTPUT STRUCTURE\n${parts[1].body}\nINPUT DATA\n${parts[2].body}`);
  }
  assert.equal(formatPromptSection({json:true,body:'invalid JSON'}),'invalid JSON');
  assert.deepEqual(splitStructuredPrompt('plain text'),[{id:'text',title:'Prompt text',body:'plain text'}]);
});
test('shared reader is mounted only on the creation/library pages and has translated controls', () => {
  assert.match(read('src/pages/AILessons.jsx'),/!course && <LessonPromptExplorer/);
  assert.match(read('src/pages/AIAssessments.jsx'),/!current && <AssessmentPromptExplorer/);
  for (const name of ['LessonPromptExplorer','AssessmentPromptExplorer']) assert.match(read(`src/components/prompts/${name}.jsx`),/<PromptExplorer /);
  const reader=read('src/components/prompts/PromptExplorer.jsx');
  assert.match(reader,/useId\(\)/);assert.match(reader,/navigator\.clipboard\.writeText\(preview\.prompt\)/);
  for (const file of ['lessons/promptPreview.js','assessments/promptPreview.js']) assert.doesNotMatch(read(`src/services/${file}`),/generateWithChatGPT|fetch\(|localStorage|indexedDB/);
  for(const key of ['Instructions','Evaluate: {0}',...LESSON_PROMPT_KINDS.map(k=>k.label),...ASSESSMENT_PROMPT_KINDS.flatMap(g=>[g.label,...g.options.map(k=>k.label)])]) for(const catalog of [de,uk]) assert.ok(Object.hasOwn(catalog,key),key);
});

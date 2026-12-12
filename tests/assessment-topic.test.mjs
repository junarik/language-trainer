import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessmentSetupPlan, AUTO_TOPIC, defaultSetup} from '../src/services/assessments/setup.js';
import {createSampledAssessment, validAssessment} from '../src/services/assessments/model.js';
import {materialPrompt, topicPrompt} from '../src/services/assessments/prompts.js';
import {resolveAssessmentTopic} from '../src/services/assessments/topic.js';
import {createAssessmentPromptPreview} from '../src/services/assessments/promptPreview.js';

const today = new Date(2026, 11, 12, 12);
const words = Array.from({length: 100}, (_, i) => ({
  id: `id-${i}`, term: `term ${i}`, medals: [{kind: 'standard', earnedAt: today.toISOString()}],
}));
const auto = {...defaultSetup, category: AUTO_TOPIC, topic: ''};
function sample(language = 'en', minutes = 30) {
  const plan = assessmentSetupPlan(words, {...auto, minutes}, today);
  return createSampledAssessment({id:'sample', language, topic:'Vocabulary practice',
    topicCategory:'casual', minutes, words:plan.eligible, random:()=>0.5});
}
const response = (data, requestId = 'topic-1', index = 0) => JSON.stringify({requestId,index,data});
const inputFrom = prompt => JSON.parse(prompt.split('\nINPUT DATA\n')[1]);

test('automatic topic mode needs vocabulary but no manual topic; manual modes retain validation', () => {
  assert.equal(assessmentSetupPlan(words, auto, today).canGenerate, true);
  for (const minutes of [20,30,45]) {
    assert.equal(assessmentSetupPlan(words.slice(0,59), {...auto,minutes}, today).canGenerate, false);
    assert.equal(assessmentSetupPlan(words.slice(0,60), {...auto,minutes}, today).canGenerate, true);
  }
  assert.equal(assessmentSetupPlan(words,{...auto,category:'gaming'},today).canGenerate,false);
  assert.equal(assessmentSetupPlan(words,{...auto,category:'gaming',topic:'Fantasy and RPGs'},today).canGenerate,true);
  assert.equal(assessmentSetupPlan(words,{...auto,category:'unknown'},today).canGenerate,false);
});

test('planning sends only the actual sample, study language, duration and optional context', () => {
  for(const [language, name] of [['en','English'],['de','German']]) {
    for(const minutes of [20,30,45]) {
      const a=sample(language,minutes);
      const input=inputFrom(topicPrompt(a,'  Adventure  ','topic-1'));
      assert.deepEqual(input.vocabulary,a.words.map(w=>w.term));
      assert.equal(input.language,name);
      assert.equal(input.durationMinutes,minutes);
      assert.equal(input.optionalContext,'Adventure');
      assert.ok(input.vocabulary.length<words.length);
      assert.deepEqual(Object.keys(input),['language','durationMinutes','vocabulary','optionalContext','categories']);
    }
  }
});

test('one valid planning reply preserves the sample, allocation and timing, and supplies every material prompt', async () => {
  const a=sample();
  const before=structuredClone(a);
  let calls=0;
  const chosen=await resolveAssessmentTopic(a,'','topic-1',async prompt=>{
    calls++;
    assert.equal(prompt,topicPrompt(a,'','topic-1'));
    return response({category:'ielts',topic:'  Decisions under uncertainty  '});
  });
  assert.equal(calls,1);
  assert.deepEqual(a,before);
  assert.deepEqual(chosen,{...before,topic:'Decisions under uncertainty',topicCategory:'ielts'});
  assert.ok(validAssessment(chosen,'en'));
  assert.equal(chosen.timing.startedAt,null);
  for(const i of chosen.sections.keys()) {
    const input=inputFrom(materialPrompt(chosen,i,'section-'+i));
    assert.equal(input.topic,chosen.topic);
    assert.equal(input.topicCategory,chosen.topicCategory);
    assert.deepEqual(input.targets.map(w=>w.id),chosen.sections[i].wordIds);
  }
});

test('malformed, stale or invalid planning responses fail without a fallback topic', async () => {
  const a=sample();
  const invalid=[
    'not JSON', response({category:'auto',topic:'Theme'}),
    response({category:['casual'],topic:'Theme'}),
    response({category:'casual',topic:' '}), response({category:'casual',topic:'x'.repeat(121)}),
    response({category:'casual',topic:'Two\nlines'}), response({category:'casual',topic:'Theme',words:[]}),
    response({category:'casual',topic:'Theme'},'other'),
    response({category:'casual',topic:'Theme'},'topic-1',1),
  ];
  for(const raw of invalid) await assert.rejects(resolveAssessmentTopic(a,'','topic-1',async()=>raw),/Invalid assessment AI response/);
  assert.equal(a.topic,'Vocabulary practice');
});

test('cancellation prevents accepting a planning reply and can avoid the request entirely', async () => {
  const a=sample();
  const stopped=new AbortController();stopped.abort();
  await assert.rejects(resolveAssessmentTopic(a,'','topic-1',()=>assert.fail('should not call AI'),stopped.signal),{name:'AbortError'});
  const running=new AbortController();
  await assert.rejects(resolveAssessmentTopic(a,'','topic-1',async (_,signal)=>{
    assert.equal(signal,running.signal);running.abort();return response({category:'gaming',topic:'A quest'});
  },running.signal),{name:'AbortError'});
});

test('prompt explorer uses the exact planning builder, independent of manual topic choices', () => {
  const p=createAssessmentPromptPreview('topic:auto','de',{minutes:45,category:'gaming'});
  const q=createAssessmentPromptPreview('topic:auto','de',{minutes:45,category:'casual'});
  assert.equal(p.prompt,topicPrompt(p.assessment,'',p.requestId));
  assert.equal(p.prompt,q.prompt);
  assert.equal(inputFrom(p.prompt).language,'German');
});

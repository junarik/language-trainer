import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessmentSetupPlan, defaultSetup, studyPeriodRange} from '../src/services/assessments/setup.js';
import {sampleBudget, ASSESSMENT_DURATIONS} from '../src/services/assessments/sampling.js';
import {createSampledAssessment, validAssessment} from '../src/services/assessments/model.js';

// Local dates make these checks deterministic regardless of the test machine's timezone.
const today = new Date(2026, 11, 12, 12);
function stamp(daysAgo) {
  const day = new Date(today);
  day.setDate(day.getDate() - daysAgo);
  return day.toISOString();
}
function word(id, medals = [{kind: 'standard', earnedAt: stamp(0)}]) {
  return {id: `w${id}`, term: `term ${id}`, medals};
}
const vocabulary = Array.from({length: 190}, (_, index) => word(index));
const plan = (size, minutes, settings = {}) => assessmentSetupPlan(
  vocabulary.slice(0, size), {...defaultSetup, minutes, ...settings}, today,
);

test('period presets use inclusive calendar days across month and year boundaries', () => {
  assert.deepEqual(studyPeriodRange(7, today), {from: '2026-12-06', to: '2026-12-12'});
  assert.deepEqual(studyPeriodRange(30, today), {from: '2026-11-13', to: '2026-12-12'});
  assert.deepEqual(studyPeriodRange(90, today), {from: '2026-09-14', to: '2026-12-12'});
  assert.deepEqual(studyPeriodRange(7, new Date(2027, 0, 3, 12)), {from: '2026-12-28', to: '2027-01-03'});
  assert.throws(() => studyPeriodRange(0, today));
});

test('both Gold medal types qualify by award date, not word creation date; each word appears once', () => {
  const candidates = [
    {...word(1, [{kind: 'standard', earnedAt: stamp(6)}, {kind: 'written', earnedAt: stamp(0)}]), createdAt: stamp(100)},
    word(2, [{kind: 'written', earnedAt: stamp(6)}]),
    word(3, [{kind: 'standard', earnedAt: stamp(7)}]),
    word(4, [{kind: 'platinum', earnedAt: stamp(0)}]),
    word(5, [{kind: 'standard', earnedAt: stamp(-1)}]),
    word(6, []),
    word(7, [{kind: 'standard', earnedAt: stamp(89)}]),
    word(8, [{kind: 'written', earnedAt: stamp(90)}]),
  ];
  const eligible = period => assessmentSetupPlan(candidates, {...defaultSetup, period}, today).eligible.map(w => w.id);
  assert.deepEqual(eligible(7), ['w1', 'w2']);
  assert.deepEqual(eligible(30), ['w1', 'w2', 'w3']);
  assert.deepEqual(eligible(90), ['w1', 'w2', 'w3', 'w7']);
});

test('all durations require a pool of 60 words but retain different sample sizes', () => {
  for (const [minutes, maximum, sections] of [[20,12,4],[30,20,6],[45,30,8]]) {
    for (const available of [0,6,12,30,59,60,61,100,190]) {
      const setup = plan(available, minutes);
      assert.equal(setup.count, available < 60 ? 0 : maximum);
      assert.equal(setup.minimumCount, 60);
      assert.equal(setup.canGenerate, available >= 60);
      assert.equal(setup.minutes, minutes);
      const create = () => createSampledAssessment({id:'sample',language:'en',topic:defaultSetup.topic,
        topicCategory:defaultSetup.category,minutes,words:setup.eligible});
      if (setup.canGenerate) {
        const a = create();
        assert.ok(validAssessment(a,'en'));
        assert.equal(a.words.length,maximum);
        assert.equal(a.poolCount,available);
        assert.equal(a.sections.length,sections);
        assert.equal(new Set(a.sections.flatMap(s=>s.wordIds)).size,maximum);
        assert.ok(!Object.hasOwn(a,'targetMedal') && !Object.hasOwn(a,'level'));
      } else {
        assert.throws(create,/At least 60 learned words/);
      }
    }
  }
  assert.deepEqual(ASSESSMENT_DURATIONS,[20,30,45]);
  assert.throws(()=>sampleBudget(60,100));
  assert.equal(plan(100,30,{category:'gaming',topic:'Education'}).canGenerate,false);
});

test('only distinct words with qualifying Gold medals in the selected period count toward 60', () => {
  const candidates = [...vocabulary.slice(0,59),
    {...word(0), id:'duplicate-term', term:'TERM 0'},
    {...word(1), term:'different term'},
    word(200, [{kind:'assessment', earnedAt:stamp(0)}]),
    word(201, [{kind:'standard', earnedAt:stamp(30)}]),
  ];
  const within = assessmentSetupPlan(candidates,defaultSetup,today);
  assert.equal(within.eligible.length,59);
  assert.equal(within.canGenerate,false);
  const longer = assessmentSetupPlan(candidates,{...defaultSetup,period:90},today);
  assert.equal(longer.eligible.length,60);
  assert.equal(longer.canGenerate,true);
  const create = words => createSampledAssessment({id:'sample',language:'en',topic:'Education',
    topicCategory:'ielts',minutes:20,words});
  assert.throws(()=>create([...vocabulary.slice(0,59),vocabulary[0]]),/Invalid assessment vocabulary pool/);
  assert.throws(()=>create([...vocabulary.slice(0,59),{...vocabulary[0],id:'new-id',term:'TERM 0'}]),/Invalid assessment vocabulary pool/);
});

test('duplicate terms or IDs do not inflate the vocabulary pool', () => {
  const original=word(1);
  const result=assessmentSetupPlan([original,{...original,id:'different',term:'TERM 1'},{...original,term:'different'},word(2)],defaultSetup,today);
  assert.deepEqual(result.eligible.map(w=>w.id),['w1','w2']);
});

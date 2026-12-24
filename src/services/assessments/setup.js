import { GOLD_MEDAL_TYPES } from '../goldMastery.js';
import { dateKey, eligibleWords, normalized } from './model.js';
import { TOPICS } from './policy.js';
import { assessmentCreationBudget, ASSESSMENT_DURATIONS } from './sampling.js';

export const STUDY_PERIODS = Object.freeze([
  {days: 7, label: 'Last 7 days'},
  {days: 30, label: 'Last 30 days'},
  {days: 90, label: 'Last 90 days'},
]);
export const AUTO_TOPIC = 'auto';
const sourceMedals = [...GOLD_MEDAL_TYPES.map(medal => medal.kind), 'written', 'all-types', 'visual'];
export const defaultSetup = {period: 30, minutes: 30, category: 'ielts', topic: TOPICS.ielts[0], detail: ''};

// Inclusive local calendar dates, including daylight-saving changes.
export function studyPeriodRange(days, now = Date.now()) {
  if (!STUDY_PERIODS.some(period => period.days === days)) throw new Error('Invalid vocabulary period.');
  const end = new Date(now);
  const start = new Date(end);
  start.setDate(start.getDate() - (days - 1));
  return {from: dateKey(start), to: dateKey(end)};
}

export function assessmentSetupPlan(words, settings, now = Date.now()) {
  const range = studyPeriodRange(settings.period, now);
  const terms = new Set(), ids = new Set();
  const eligible = eligibleWords(words, {...range, medals: sourceMedals}).filter(word => {
    const term = normalized(word.term).toLowerCase();
    if (terms.has(term) || ids.has(word.id)) return false;
    terms.add(term);
    ids.add(word.id);
    return true;
  });
  const minutes = ASSESSMENT_DURATIONS.includes(settings.minutes) ? settings.minutes : defaultSetup.minutes;
  const budget = assessmentCreationBudget(minutes, eligible.length);
  const validTopic = settings.category === AUTO_TOPIC ||
    (Object.hasOwn(TOPICS, settings.category) && TOPICS[settings.category].includes(settings.topic));
  return {...budget, eligible, minutes, canGenerate: budget.count > 0 && validTopic};
}

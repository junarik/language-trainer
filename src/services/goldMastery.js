// A challenge belongs to a test revision, never to a second library entry.
export const LIBRARY_KEY = 'ai-test-library-v1';
export const stageOf = snapshot => ['gold','recall'].includes(snapshot?.stage) ? snapshot.stage : 'standard';
// Visual Clue is a dedicated illustration-only test; do not classify mixed photo/text queues as Visual Gold.
export const isVisualGoldQueue = queue => Array.isArray(queue) && queue.length > 0 && queue.every(w => w?.q?.type === 'photo' && w.q.autoMechanic === 'standard');
export const isWrittenGoldQueue = queue => queue.every(w => w.q.autoMechanic === 'typed');
// Coverage is measured from exercises actually completed, not selected settings.
export function medalKind(queue, goldQueue = [], recallCompleted = false) {
  const questions = [...(queue || []), ...goldQueue];
  const types = new Set(questions.map(w => w.q.type));
  const mechanics = new Set(questions.map(w => w.q.autoMechanic));
  if (recallCompleted) mechanics.add('typed');
  return ['gap','definition','photo'].every(type => types.has(type)) &&
    ['standard','tiles','typed'].every(mode => mechanics.has(mode)) ? 'all-types' : 'standard';
}
export const GOLD_MEDAL_TYPES = Object.freeze([
  Object.freeze({kind:'standard', label:'Gold', symbol:'★', mode:'Practice', description:'Complete a test using any combination of question and answer types that does not cover every supported type.'}),
]);
export const ASSESSMENT_MEDAL = Object.freeze({kind:'assessment', label:'Assessment Medal', symbol:'✓', mode:'AI Assessments', description:'Successfully demonstrate knowledge of a word in a timed assessment. Only words actually assessed and passed earn this medal.'});
export const VISUAL_GOLD_MEDAL = Object.freeze({kind:'visual', label:'Visual Gold', symbol:'▧', mode:'Visual Clue', description:'Complete a full Visual Clue test with 100% exact answers. Every word in the test earns this medal.'});
export const LESSON_MEDAL = Object.freeze({kind:'lesson', label:'Lesson Medal', symbol:'▤', mode:'AI Lessons', planned:true, description:'A future reward for vocabulary learned after completing a lesson.'});
export const ALL_TYPES_MEDAL = Object.freeze({kind:'all-types', label:'All-Round Gold', symbol:'✦', mode:'All question and answer types', description:'Complete a learning cycle covering missing words, definitions, illustrations, multiple choice, answer tiles and written recall.'});
// Written Gold is retired; historical awards remain valid.
export const CURRENT_MEDAL_TYPES = Object.freeze([...GOLD_MEDAL_TYPES, ALL_TYPES_MEDAL, ASSESSMENT_MEDAL, LESSON_MEDAL]);
// Historical awards remain valid and visible on existing dictionary words.
export const MEDAL_TYPES = Object.freeze([...CURRENT_MEDAL_TYPES, VISUAL_GOLD_MEDAL,
  Object.freeze({kind:'written', label:'Written Gold', symbol:'✎', mode:'Written Recall', description:'Complete Written Recall with 100% exact answers, then complete its Gold Challenge with 100% typed answers on new questions.'}),
  Object.freeze({kind:'platinum',label:'Platinum',symbol:'✧',mode:'AI Assessments',description:'Historical assessment medal. No longer awarded.'}),
  Object.freeze({kind:'diamond',label:'Diamond',symbol:'◆',mode:'AI Assessments',description:'Historical assessment medal. No longer awarded.'}),
]);
export const medalLabel = kind => MEDAL_TYPES.find(m => m.kind === kind)?.label;
// Keep only a non-playable identity for history and backup recovery. The
// historical attempts retain their own immutable snapshots.
export function retireGoldTest(test) {
  const {queue, gold, ...metadata} = test;
  return {...metadata, deleted:true, gold:{unlockedAt:gold.unlockedAt, awardedAt:gold.awardedAt}};
}
const termKey = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const promptKey = value => termKey(value).replace(/[\p{P}\p{S}]/gu, '').replace(/\s+/gu, ' ').trim();
export function freshGoldQueue(original, gold, cycle = false) {
  return Array.isArray(gold) && original.length === gold.length && original.every((w,i) => {
    const next = gold[i];
    return next && next.id === w.id && next.term === w.term && next.q && next.q.type !== w.q.type &&
      promptKey(next.q.prompt) !== promptKey(w.q.prompt) &&
      (cycle || isWrittenGoldQueue(original) ? next.q.autoMechanic === 'typed' : ['standard','tiles'].includes(next.q.autoMechanic)) &&
      (next.q.autoMechanic !== 'standard' || next.q.distractors.length === 3);
  });
}
// Each award has its own identity. Replaying a write must not create another
// medal, but a different successful test (or revision) can earn the same kind.
const awardKey = medal => JSON.stringify([medal.kind, medal.testId, medal.revision]);
export const hasMedalAward = (medals, award) => (medals || []).some(m => awardKey(m) === awardKey(award));
export function validMedals(medals) {
  return medals === undefined || (Array.isArray(medals) && medals.every(m => m &&
    MEDAL_TYPES.some(type => type.kind === m.kind) && date(m.earnedAt) && typeof m.testId === 'string' && !!m.testId &&
    Number.isSafeInteger(m.revision) && m.revision > 0) &&
    new Set(medals.map(awardKey)).size === medals.length);
}
// Show one tile per kind, ordered by the most recent award of that kind.
// Counts include every distinct award; old backups with one per kind still work.
export function summarizeMedals(medals) {
  const groups = new Map(), seen = new Set();
  for (const [index, medal] of (Array.isArray(medals) ? medals : []).entries()) {
    if (!medal || !MEDAL_TYPES.some(type => type.kind === medal.kind) || !date(medal.earnedAt)) continue;
    const key = awardKey(medal);
    if (seen.has(key)) continue;
    seen.add(key);
    const time = Date.parse(medal.earnedAt), group = groups.get(medal.kind);
    if (!group) groups.set(medal.kind, {kind:medal.kind, count:1, earnedAt:medal.earnedAt, earnedDates:[medal.earnedAt], time, index});
    else {
      group.count++;
      group.earnedDates.push(medal.earnedAt);
      if (time >= group.time) Object.assign(group, {earnedAt:medal.earnedAt, time, index});
    }
  }
  return [...groups.values()].sort((a,b) => b.time - a.time || b.index - a.index)
    .map(({time,index,...group}) => ({...group, earnedDates:group.earnedDates.sort((a,b) => Date.parse(b) - Date.parse(a))}));
}
const parts = ['verb','noun','adjective','adverb','pronoun','preposition','conjunction','determiner','numeral','interjection','phrase','other'];
// Only invoked by the atomic attempt transaction after validating Gold success.
// Keep old context intact; the test library owns the new questions.
export function awardWordMedals(words, test, earnedAt) {
  const kind = medalKind(test.queue, test.gold?.queue, !!test.cycle && !!test.gold);
  const next = words.slice(), byTerm = new Map(next.map((w,i) => [termKey(w.term), i]));
  const ids = new Set(next.map(w => w.id));
  let added = 0, awarded = 0, meaningChanged = false;
  for (const [i, source] of test.queue.entries()) {
    const key = termKey(source.term), index = byTerm.get(key);
    const medal = {kind, earnedAt, testId:test.id, revision:test.revision || 1};
    if (index !== undefined) {
      let existing = next[index];
      if (!existing.intendedMeaning && source.intendedMeaning) {
        existing = next[index] = {...existing, intendedMeaning: source.intendedMeaning};
        meaningChanged = true;
      }
      if (hasMedalAward(existing.medals, medal)) continue;
      next[index] = {...existing, medals:[...(existing.medals || []), medal]};
    } else {
      let id = `ai-word:${test.id}:${i}`;
      while (ids.has(id)) id += '-';
      ids.add(id); byTerm.set(key,next.length);
      next.push({id, term:source.term, tags:[...source.tags], partOfSpeech:parts.includes(source.partOfSpeech) ? source.partOfSpeech : '',
        createdAt:earnedAt, questions:[], medals:[medal], ...(source.intendedMeaning ? {intendedMeaning:source.intendedMeaning} : {}), ...(source.extraInfo ? {extraInfo:source.extraInfo} : {})});
      added++;
    }
    awarded++;
  }
  return {words:awarded || meaningChanged ? next : words, added, awarded, changed:awarded > 0 || meaningChanged};
}

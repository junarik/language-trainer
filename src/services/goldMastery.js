// A challenge belongs to a test revision, never to a second library entry.
export const LIBRARY_KEY = 'ai-test-library-v1';
export const stageOf = snapshot => snapshot?.stage === 'gold' ? 'gold' : 'standard';
export const medalKind = queue => queue.every(w => w.q.autoMechanic === 'typed') ? 'written' : 'standard';
export const GOLD_MEDAL_TYPES = Object.freeze([
  Object.freeze({kind:'standard', label:'Standard Gold', symbol:'★', mode:'Standard Practice', description:'Complete Standard Practice with 100% exact answers, then complete its Gold Challenge with 100% on new questions.'}),
  Object.freeze({kind:'written', label:'Written Gold', symbol:'✎', mode:'Written Recall', description:'Complete Written Recall with 100% exact answers, then complete its Gold Challenge with 100% typed answers on new questions.'}),
]);
export const ASSESSMENT_MEDAL = Object.freeze({kind:'assessment', label:'Assessment Medal', symbol:'✓', mode:'AI Assessments', description:'Successfully demonstrate knowledge of a word in a timed assessment. Only words actually assessed and passed earn this medal.'});
export const CURRENT_MEDAL_TYPES = Object.freeze([...GOLD_MEDAL_TYPES, ASSESSMENT_MEDAL]);
// Historical awards remain valid and visible on existing dictionary words.
export const MEDAL_TYPES = Object.freeze([...CURRENT_MEDAL_TYPES,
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
export function freshGoldQueue(original, gold) {
  return Array.isArray(gold) && original.length === gold.length && original.every((w,i) => {
    const next = gold[i];
    return next && next.id === w.id && next.term === w.term && next.q && next.q.type !== w.q.type &&
      promptKey(next.q.prompt) !== promptKey(w.q.prompt) &&
      (medalKind(original) === 'written' ? next.q.autoMechanic === 'typed' : ['standard','tiles'].includes(next.q.autoMechanic)) &&
      (next.q.autoMechanic !== 'standard' || next.q.distractors.length === 3);
  });
}
export function validMedals(medals) {
  return medals === undefined || (Array.isArray(medals) && medals.length <= MEDAL_TYPES.length &&
    new Set(medals.map(m => m?.kind)).size === medals.length && medals.every(m => m &&
      MEDAL_TYPES.some(type => type.kind === m.kind) && date(m.earnedAt) && typeof m.testId === 'string' && !!m.testId &&
      Number.isSafeInteger(m.revision) && m.revision > 0));
}
const parts = ['verb','noun','adjective','adverb','pronoun','preposition','conjunction','determiner','numeral','interjection','phrase','other'];
// Only invoked by the atomic attempt transaction after validating Gold success.
// Keep old context intact; the test library owns the new questions.
export function awardWordMedals(words, test, earnedAt) {
  const kind = medalKind(test.queue);
  const next = words.slice(), byTerm = new Map(next.map((w,i) => [termKey(w.term), i]));
  const ids = new Set(next.map(w => w.id));
  let added = 0, awarded = 0;
  for (const [i, source] of test.queue.entries()) {
    const key = termKey(source.term), index = byTerm.get(key);
    const medal = {kind, earnedAt, testId:test.id, revision:test.revision || 1};
    if (index !== undefined) {
      const existing = next[index];
      if (existing.medals?.some(m => m.kind === kind)) continue;
      next[index] = {...existing, medals:[...(existing.medals || []), medal]};
    } else {
      let id = `ai-word:${test.id}:${i}`;
      while (ids.has(id)) id += '-';
      ids.add(id); byTerm.set(key,next.length);
      next.push({id, term:source.term, tags:[...source.tags], partOfSpeech:parts.includes(source.partOfSpeech) ? source.partOfSpeech : '',
        createdAt:earnedAt, questions:[], medals:[medal], ...(source.extraInfo ? {extraInfo:source.extraInfo} : {})});
      added++;
    }
    awarded++;
  }
  return {words:awarded ? next : words, added, awarded, changed:awarded > 0};
}

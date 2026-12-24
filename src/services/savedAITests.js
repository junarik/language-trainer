import { validIllustrationPhoto, isVisualClueQueue } from './visualClue.js';
import { nextMorning, due, recallQueue } from './learningCycle.js';
import { validStoredAnswerTiles } from './answerTiles.js';
import { LIBRARY_KEY, stageOf, freshGoldQueue, awardWordMedals, medalKind, medalLabel, retireGoldTest, isVisualGoldQueue } from './goldMastery.js';

// A test is identified independently of its attempts. Keep a complete snapshot
// in history so replay and learning-data backups need no new IndexedDB store.
const string = value => typeof value === 'string';
const text = value => string(value) && !!value.trim();
const strings = value => Array.isArray(value) && value.every(string);
export function validTestQueue(queue) {
  return Array.isArray(queue) && queue.length > 0 && queue.length <= 100 && queue.every(w =>
    w && text(w.id) && text(w.term) && strings(w.tags) && (w.extraInfo === undefined || string(w.extraInfo)) &&
    (w.intendedMeaning === undefined || (text(w.intendedMeaning) && w.intendedMeaning.length <= 1000)) &&
    (w.partOfSpeech === undefined || string(w.partOfSpeech)) && w.q &&
    ['gap','definition','photo'].includes(w.q.type) && text(w.q.prompt) && strings(w.q.answers) && w.q.answers.length > 0 && w.q.answers.every(text) &&
    strings(w.q.distractors) && string(w.q.note) && ['standard','tiles','typed'].includes(w.q.autoMechanic) &&
    (w.q.correctAlternatives === undefined || strings(w.q.correctAlternatives)) &&
    validStoredAnswerTiles(w.q) && (w.q.type === 'photo' ? validIllustrationPhoto(w.q.photo) : !w.q.photo) && !w.q.components && !w.q.secondaryType);
}
export function validSavedTest(test, language) {
  return ['de','en'].includes(language) && test?.version === 1 && test.language === language && (test.stage === undefined || ['gold','recall'].includes(test.stage)) && text(test.id) && (test.revision === undefined || (Number.isSafeInteger(test.revision) && test.revision > 0)) && validTestQueue(test.queue);
}
export function sameTestQueue(a, b) {
  // Old checkpoints may lack a full-round flag. Compare the ordered original
  // items to the current round; a retry of only mistakes must not count.
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((w,i) =>
    w.id === b[i]?.id && w.term === b[i]?.term && JSON.stringify(w.q) === JSON.stringify(b[i]?.q));
}
export function replayable(record, language) {
  return record?.mode === 'ai-training' && validSavedTest(record.savedTest, language);
}
// A review is practice within a test attempt, not a new attempt. Older
// versions wrote these rounds as standalone history records; keep their data.
export function isMistakeReview(record) {
  return record?.mode === 'ai-training' && record.fullAttempt === false;
}
export const MISTAKE_PRACTICE_MODE = 'ai-mistake-practice';
export function isHistoryAttempt(record) {
  return record?.mode !== 'ai-c1' && record?.mode !== MISTAKE_PRACTICE_MODE && !isMistakeReview(record);
}
export function historyHasRound(history, id) {
  return history.some(r => r.id === id || r.reviewRounds?.some(round => round.id === id));
}
function sameSavedTest(a, b, language) {
  return replayable(a, language) && replayable(b, language) &&
    a.savedTest.id === b.savedTest.id && stageOf(a.savedTest) === stageOf(b.savedTest) && (a.savedTest.revision || 1) === (b.savedTest.revision || 1) && sameTestQueue(a.savedTest.queue, b.savedTest.queue);
}
export function reviewParentFor(review, history, language) {
  const candidates = history.filter(r => isHistoryAttempt(r) && sameSavedTest(r, review, language));
  if (review.reviewParentId) return candidates.find(r => r.id === review.reviewParentId);
  // Compatibility with old review checkpoints/records without a parent ID.
  // Only link to a preceding attempt of the exact same saved test.
  return candidates.filter(r => Date.parse(r.finishedAt) <= Date.parse(review.startedAt))
    .sort((a,b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt))[0];
}
export function reviewRoundsFor(record, history, language) {
  const rounds = [...(record.reviewRounds || [])];
  for (const old of history) {
    if (isMistakeReview(old) && reviewParentFor(old, history, language)?.id === record.id &&
        !rounds.some(r => r.id === old.id)) rounds.push(old);
  }
  return rounds.sort((a,b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt));
}
export function fullCompletion(record) {
  return record?.fullAttempt === true && record.total === record.savedTest?.queue.length && record.answered === record.total &&
    Array.isArray(record.answers) && record.answers.length === record.total &&
    record.answers.every((a,i) => a?.term === record.savedTest.queue[i].term);
}
export function perfectFullAttempt(record) {
  return fullCompletion(record) && record.correct === record.total &&
    record.answers.every((a,i) => a.ok === true && a.verdict === 'exact' && a.prompt === record.savedTest.queue[i].q.prompt);
}
// All progression is tied to the currently saved revision and its exact queue.
// A review, historical retake of an edited revision or unrelated test cannot unlock or award.
export function progressGold(library, record, language) {
  if (!replayable(record,language) || !perfectFullAttempt(record)) return null;
  const test = library?.find(t => !t.deleted && t.id === record.savedTest.id && t.language === language &&
    (t.revision || 1) === (record.savedTest.revision || 1));
  if (!test || isVisualClueQueue(test.queue)) return null;
  if (test.cycle) {
    const stage = stageOf(record.savedTest);
    if (stage === 'standard') {
      if (test.cycle.recallAt || !sameTestQueue(test.queue,record.savedTest.queue)) return null;
      return {test, cycle:{recallAt:nextMorning(record.finishedAt)}, unlocked:true};
    }
    if (stage === 'recall') {
      if (test.gold || !due(test.cycle.recallAt,record.startedAt) || !sameTestQueue(recallQueue(test.queue),record.savedTest.queue)) return null;
      return {test, gold:{unlockedAt:nextMorning(record.finishedAt)}, unlocked:true};
    }
    if (!due(test.gold?.unlockedAt,record.startedAt)) return null;
  }
  if (stageOf(record.savedTest) === 'standard') {
    if (test.gold || !sameTestQueue(test.queue,record.savedTest.queue)) return null;
    return {test, gold:{unlockedAt:record.finishedAt}, unlocked:true};
  }
  if (!test.gold?.queue || !freshGoldQueue(test.queue,test.gold.queue,!!test.cycle) || !sameTestQueue(test.gold.queue,record.savedTest.queue)) return null;
  if (test.gold.awardedAt) return null;
  return {test, gold:{...test.gold,awardedAt:record.finishedAt}, mastered:true};
}
// Calculate a single atomic write. The original attempt's score and answers
// never change during mistake review, and review rounds cannot grant mastery.
export function planSavedAttempt(history, words, record, language, library = []) {
  const base = {history, words, added:0, awarded:0, unlocked:false, mastered:false, changed:false, reviewSaved:false, recordToWrite:null, libraryToWrite:null};
  if (historyHasRound(history, record.id)) return {...base, reviewSaved:isMistakeReview(record)};
  if (record.mode === MISTAKE_PRACTICE_MODE) {
    // Practice records are durable but are never assessments or mastery attempts.
    return {...base, history:[...history,record], recordToWrite:record};
  }
  if (isMistakeReview(record)) {
    const parent = reviewParentFor(record, history, language);
    if (!parent) return base; // Old/orphaned checkpoint: never create a fake test.
    const {id, startedAt, finishedAt, durationMs, total, answered, correct, answers} = record;
    const round = {id, startedAt, finishedAt, durationMs, total, answered, correct, answers};
    const updated = {...parent, reviewRounds:[...(parent.reviewRounds || []), round]};
    return {...base, history:history.map(r => r.id === parent.id ? updated : r), recordToWrite:updated, reviewSaved:true};
  }
  const progress = progressGold(library,record,language);
  const libraryToWrite = progress ? library.map(t => {
    if (t.id !== progress.test.id) return t;
    const next = {...t,...(progress.gold ? {gold:progress.gold} : {}), ...(progress.cycle ? {cycle:progress.cycle} : {}),change:t.change+1,updatedAt:record.finishedAt};
    return progress.mastered ? retireGoldTest(next) : next;
  }) : null;
  // Visual Clue has no second Gold Challenge. Reward only an exact, full
  // attempt of the current saved illustration-only revision. Keep it playable.
  const visual = !progress && replayable(record,language) && stageOf(record.savedTest) === 'standard' && perfectFullAttempt(record)
    ? library.find(t => !t.deleted && t.id === record.savedTest.id && t.language === language &&
      (t.revision || 1) === (record.savedTest.revision || 1) && isVisualGoldQueue(t.queue) && sameTestQueue(t.queue,record.savedTest.queue))
    : null;
  const rewardTest = progress?.mastered ? progress.test : visual;
  const merged = rewardTest ? {...awardWordMedals(words,rewardTest,record.finishedAt),medalLabel:medalLabel(medalKind(rewardTest.queue, rewardTest.gold?.queue, !!rewardTest.cycle && !!rewardTest.gold))} : {};
  return {...base, history:[...history,record], ...merged, unlocked:!!progress?.unlocked, mastered:!!progress?.mastered, libraryToWrite, recordToWrite:record};
}
// One transaction reads current history/dictionary and commits both together.
// This also prevents lost dictionary updates when two tabs finish near each other.
export function commitSavedAttempt(db, record, language) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction(['testHistory','dictionary'], 'readwrite');
    const historyStore = tx.objectStore('testHistory'), dictionaryStore = tx.objectStore('dictionary');
    const h = historyStore.getAll(), d = dictionaryStore.get('current'), l = dictionaryStore.get(LIBRARY_KEY);
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error || new Error('Could not save AI attempt'));
    let reads = 0;
    const completeRead = () => {
      if (++reads !== 3) return;
      try {
        const history = h.result, state = d.result || {words:[]};
        if (!Array.isArray(state.words)) throw new Error('Invalid dictionary');
        const {recordToWrite, libraryToWrite, ...planned} = planSavedAttempt(history, state.words, record, language, l.result);
        if (libraryToWrite) dictionaryStore.put(libraryToWrite, LIBRARY_KEY);
        if (recordToWrite) historyStore.put(recordToWrite);
        if (planned.changed) dictionaryStore.put({...state, words:planned.words},'current');
        result = {...planned, ...((libraryToWrite || l.result) ? {library:libraryToWrite || l.result} : {})};
      } catch (error) { failure = error; tx.abort(); }
    };
    h.onsuccess = d.onsuccess = l.onsuccess = completeRead;
  });
}

// A test is identified independently of its attempts. Keep a complete snapshot
// in history so replay and learning-data backups need no new IndexedDB store.
const string = value => typeof value === 'string';
const text = value => string(value) && !!value.trim();
const strings = value => Array.isArray(value) && value.every(string);
const termKey = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
const parts = ['verb','noun','adjective','adverb','pronoun','preposition','conjunction','determiner','numeral','interjection','phrase','other'];
export function validTestQueue(queue) {
  return Array.isArray(queue) && queue.length > 0 && queue.length <= 100 && queue.every(w =>
    w && text(w.id) && text(w.term) && strings(w.tags) && (w.extraInfo === undefined || string(w.extraInfo)) &&
    (w.partOfSpeech === undefined || string(w.partOfSpeech)) && w.q &&
    ['gap','definition'].includes(w.q.type) && text(w.q.prompt) && strings(w.q.answers) && w.q.answers.length > 0 && w.q.answers.every(text) &&
    strings(w.q.distractors) && string(w.q.note) && ['standard','tiles','typed'].includes(w.q.autoMechanic) &&
    (w.q.correctAlternatives === undefined || strings(w.q.correctAlternatives)) &&
    !w.q.photo && !w.q.components && !w.q.secondaryType);
}
export function validSavedTest(test, language) {
  return ['de','en'].includes(language) && test?.version === 1 && test.language === language && text(test.id) && validTestQueue(test.queue);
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
export function isHistoryAttempt(record) {
  return record?.mode !== 'ai-c1' && !isMistakeReview(record);
}
export function historyHasRound(history, id) {
  return history.some(r => r.id === id || r.reviewRounds?.some(round => round.id === id));
}
function sameSavedTest(a, b, language) {
  return replayable(a, language) && replayable(b, language) &&
    a.savedTest.id === b.savedTest.id && sameTestQueue(a.savedTest.queue, b.savedTest.queue);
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
export function masteredOnAttempt(record, history, language) {
  return replayable(record, language) && fullCompletion(record) && record.correct === record.total &&
    record.answers.every(a => a.ok === true && a.verdict === 'exact') &&
    history.some(previous => previous.id !== record.id && replayable(previous, language) &&
      previous.savedTest.id === record.savedTest.id && sameTestQueue(previous.savedTest.queue, record.savedTest.queue) && fullCompletion(previous));
}
// Preserve existing words and context. Only an eligible full retake may add
// vocabulary; each saved test contributes its questions at most once per word.
export function mergeMasteredWords(words, record) {
  const next = words.slice(), byTerm = new Map(next.map((w,i) => [termKey(w.term), i]));
  const ids = new Set(next.map(w => w.id));
  let added = 0, changed = false;
  for (const [i, source] of record.savedTest.queue.entries()) {
    const key = termKey(source.term);
    const index = byTerm.get(key);
    const q = { type: source.q.type, prompt: source.q.prompt, answers: [...source.q.answers],
      distractors: [...source.q.distractors], note: source.q.note, enabled: true,
      ...(source.q.correctAlternatives ? { correctAlternatives: [...source.q.correctAlternatives] } : {}),
      ...(source.q.answerFormPreset ? { answerFormPreset: source.q.answerFormPreset } : {}),
      createdAt: record.finishedAt, sourceTestId: record.savedTest.id, sourceQuestionIndex: i };
    if (index !== undefined) {
      const existing = next[index];
      if (existing.questions.some(old => old.sourceTestId === q.sourceTestId && old.sourceQuestionIndex === i)) continue;
      next[index] = {...existing, questions: [...existing.questions, q]};
    } else {
      let id = `ai-word:${record.savedTest.id}:${i}`;
      while (ids.has(id)) id += '-';
      ids.add(id); byTerm.set(key,next.length);
      next.push({ id, term: source.term, tags: [...source.tags], partOfSpeech: parts.includes(source.partOfSpeech) ? source.partOfSpeech : '',
        createdAt: record.finishedAt, questions: [q], ...(source.extraInfo ? {extraInfo:source.extraInfo} : {}) });
      added++;
    }
    changed = true;
  }
  return {words:changed ? next : words, added, changed};
}
// Calculate a single atomic write. The original attempt's score and answers
// never change during mistake review, and review rounds cannot grant mastery.
export function planSavedAttempt(history, words, record, language) {
  const base = {history, words, added:0, mastered:false, changed:false, reviewSaved:false, recordToWrite:null};
  if (historyHasRound(history, record.id)) return {...base, reviewSaved:isMistakeReview(record)};
  if (isMistakeReview(record)) {
    const parent = reviewParentFor(record, history, language);
    if (!parent) return base; // Old/orphaned checkpoint: never create a fake test.
    const {id, startedAt, finishedAt, durationMs, total, answered, correct, answers} = record;
    const round = {id, startedAt, finishedAt, durationMs, total, answered, correct, answers};
    const updated = {...parent, reviewRounds:[...(parent.reviewRounds || []), round]};
    return {...base, history:history.map(r => r.id === parent.id ? updated : r), recordToWrite:updated, reviewSaved:true};
  }
  const mastered = masteredOnAttempt(record,history,language);
  const merged = mastered ? mergeMasteredWords(words, record) : {words,added:0,changed:false};
  return {...base, history:[...history,record], ...merged, mastered, recordToWrite:record};
}
// One transaction reads current history/dictionary and commits both together.
// This also prevents lost dictionary updates when two tabs finish near each other.
export function commitSavedAttempt(db, record, language) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction(['testHistory','dictionary'], 'readwrite');
    const historyStore = tx.objectStore('testHistory'), dictionaryStore = tx.objectStore('dictionary');
    const h = historyStore.getAll(), d = dictionaryStore.get('current');
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error || new Error('Could not save AI attempt'));
    let reads = 0;
    const completeRead = () => {
      if (++reads !== 2) return;
      try {
        const history = h.result, state = d.result || {words:[]};
        if (!Array.isArray(state.words)) throw new Error('Invalid dictionary');
        const {recordToWrite, ...planned} = planSavedAttempt(history, state.words, record, language);
        if (recordToWrite) historyStore.put(recordToWrite);
        if (planned.changed) dictionaryStore.put({...state, words:planned.words},'current');
        result = planned;
      } catch (error) { failure = error; tx.abort(); }
    };
    h.onsuccess = d.onsuccess = completeRead;
  });
}

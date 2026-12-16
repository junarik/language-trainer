import { replayable, validTestQueue, isHistoryAttempt, MISTAKE_PRACTICE_MODE } from './savedAITests.js';

// A word has one outstanding mistake per study language. Use the same
// normalization as the dictionary, and retain the actual failed exercise.
const key = term => term.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
const time = value => Date.parse(value);

export function pendingMistakes(history, language, checkpoint = null) {
  const rounds = [];
  const seen = new Set();
  function add(record, queue) {
    if (seen.has(record.id) || !Array.isArray(record.answers) || !Number.isFinite(time(record.finishedAt))) return;
    seen.add(record.id);
    rounds.push({ record, queue });
  }
  for (const record of history) {
    if (!replayable(record, language) || !isHistoryAttempt(record)) continue;
    add(record, record.savedTest.queue);
    for (const review of record.reviewRounds || []) add(review, record.savedTest.queue);
  }
  // Older unlinked review rounds still contain a usable exercise snapshot.
  for (const record of history) {
    if (replayable(record, language) && record.fullAttempt === false) add(record, record.savedTest.queue);
    if (record.mode === MISTAKE_PRACTICE_MODE && record.language === language && validTestQueue(record.reviewQueue)) add(record, record.reviewQueue);
  }
  rounds.sort((a,b) => time(a.record.finishedAt) - time(b.record.finishedAt) || time(a.record.startedAt) - time(b.record.startedAt));
  const pending = new Map();
  function apply(record, queue) {
    for (const answer of record.answers) {
      if (typeof answer?.term !== 'string') continue;
      const id = key(answer.term);
      if (answer.ok && answer.verdict !== 'alternative') { pending.delete(id); continue; }
      if (answer.verdict === 'alternative' || answer.ok !== false) continue;
      const word = queue.find(w => key(w.term) === id && w.q.prompt === answer.prompt)
        || queue.find(w => key(w.term) === id);
      if (!word) continue;
      // A repeated miss goes to the back, so batches cannot starve later words.
      pending.delete(id);
      pending.set(id, { key:id, word, lastMissedAt:record.finishedAt });
    }
  }
  for (const {record, queue} of rounds) apply(record, queue);
  if (checkpoint?.globalReview && checkpoint.language === language && !seen.has(checkpoint.id)) {
    apply({...checkpoint, finishedAt: new Date().toISOString()}, checkpoint.queue);
  }
  return [...pending.values()];
}

export function mistakeReviewQueue(history, language, limit = 100) {
  return pendingMistakes(history, language)
    .slice(0, Math.min(100, Math.max(1, limit))).map(item => item.word);
}

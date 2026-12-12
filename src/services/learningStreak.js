import { isHistoryAttempt } from './savedAITests.js';
import { STUDY_DATABASES } from './studyLanguage.js';

// Local calendar days, not rolling 24-hour windows (including DST changes).
export function localDay(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function dayBefore(date, count) {
  const day = new Date(date);
  day.setHours(12, 0, 0, 0);
  day.setDate(day.getDate() - count);
  return day;
}

// A full assessment counts even when every answer is wrong. Review rounds,
// abandoned tests and incomplete attempts are never qualifying activity.
export function qualifiesForStreak(record) {
  return !!record && isHistoryAttempt(record) && record.fullAttempt !== false &&
    Number.isInteger(record.total) && record.total > 0 && record.answered === record.total &&
    typeof record.finishedAt === 'string' && localDay(record.finishedAt) !== null;
}
export function summarizeStreak(histories, now = new Date()) {
  const today = localDay(now), counts = new Map();
  for (const history of histories) for (const record of history) {
    if (!qualifiesForStreak(record)) continue;
    const day = localDay(record.finishedAt);
    if (day > today) continue;
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const completedToday = counts.has(today);
  let length = 0;
  // Yesterday's streak remains alive until the end of today's local day.
  for (let i = completedToday ? 0 : 1; counts.has(localDay(dayBefore(now,i))); i++) length++;
  const days = Array.from({length:30}, (_,i) => {
    const date = dayBefore(now,29-i), key = localDay(date);
    return {date,key,tests:counts.get(key) || 0};
  });
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const minutesRemaining = Math.max(0, Math.ceil((midnight - now) / 60000));
  return {length, completedToday, today, days, minutesRemaining, activeDays:days.filter(d=>d.tests>0).length};
}

// Read both existing language databases. Opening a missing database is aborted
// so merely viewing the streak never creates or migrates a study workspace.
export function readExistingHistory(name, factory = globalThis.indexedDB) {
  return new Promise((resolve,reject) => {
    const request = factory.open(name);
    let missing = false, blocked = false;
    request.onupgradeneeded = event => {
      missing = event.oldVersion === 0;
      request.transaction.abort();
    };
    request.onblocked = () => { blocked = true; reject(new Error('History database is blocked')); };
    request.onerror = () => {
      if (missing && request.error?.name === 'AbortError') resolve([]);
      else reject(request.error || new Error('Could not open history database'));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) { db.close(); return; }
      try {
        const tx = db.transaction('testHistory','readonly');
        const records = tx.objectStore('testHistory').getAll();
        tx.oncomplete = () => { db.close(); resolve(records.result); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('Could not read history')); };
      } catch (error) { db.close(); reject(error); }
    };
  });
}
export async function readLearningStreak(factory = globalThis.indexedDB) {
  const histories = await Promise.all(Object.values(STUDY_DATABASES).map(name=>readExistingHistory(name,factory)));
  return summarizeStreak(histories);
}

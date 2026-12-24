// Calendar days, not elapsed 24-hour periods (including DST transitions).
export function nextMorning(value) {
  const date = new Date(value);
  date.setDate(date.getDate() + 1);
  date.setHours(6, 0, 0, 0);
  return date.toISOString();
}
export const due = (value, now = Date.now()) => !!value && Date.parse(value) <= +new Date(now);
export function recallQueue(queue) {
  return queue.map(word => {
    const {tiles, ...q} = word.q;
    return {...word, q:{...q, autoMechanic:'typed', distractors:[]}};
  });
}
export function cycleStage(test, now = Date.now()) {
  if (!test.cycle) return 'standard';
  if (test.gold) return due(test.gold.unlockedAt, now) ? 'gold' : 'waiting-gold';
  if (test.cycle.recallAt) return due(test.cycle.recallAt, now) ? 'recall' : 'waiting-recall';
  return 'standard';
}

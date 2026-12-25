import { validIllustrationPhoto } from './visualClue.js';
import { validStoredAnswerTiles } from './answerTiles.js';
import { validSavedTest, sameTestQueue, MISTAKE_PRACTICE_MODE } from './savedAITests.js';
import { studyStorageKey } from './studyLanguage.js';

// Store at most one unfinished round per test, and one global mistake review.
export const checkpointKey = language => studyStorageKey('language-trainer-ai-checkpoint-v1', language);
const target = draft => draft.globalReview ? 'review' : `test:${draft.testId || draft.id}`;
const text = value => typeof value === 'string';
const strings = value => Array.isArray(value) && value.every(text);
const validWord = word => word && text(word.term) && word.term.trim() && word.q &&
  ['gap', 'definition', 'photo'].includes(word.q.type) && (word.q.type === 'photo' ? validIllustrationPhoto(word.q.photo) : !word.q.photo) && text(word.q.prompt) &&
  strings(word.q.answers) && word.q.answers.length > 0 && strings(word.q.distractors) &&
  ['standard', 'tiles', 'typed'].includes(word.q.autoMechanic) && validStoredAnswerTiles(word.q);
const validAnswer = (answer, word) => answer && answer.term === word.term &&
  text(answer.answer) && text(answer.type) && text(answer.prompt) && strings(answer.accepted) &&
  typeof answer.ok === 'boolean' && ['exact', 'alternative', 'wrong'].includes(answer.verdict) &&
  answer.ok === (answer.verdict !== 'wrong');

export function validCheckpoint(value, language) {
  return value?.version === 1 && value.language === language && text(value.id) && !!value.id &&
    (value.testId === undefined || (text(value.testId) && !!value.testId)) &&
    (value.testStage === undefined || (['gold','recall'].includes(value.testStage) && !value.globalReview)) &&
    (value.testRevision === undefined || (Number.isSafeInteger(value.testRevision) && value.testRevision > 0)) &&
    (value.fullAttempt === undefined || typeof value.fullAttempt === 'boolean') &&
    (value.globalReview === undefined || (value.globalReview === true && value.fullAttempt === false && value.reviewParentId === undefined && sameTestQueue(value.queue, value.originalQueue))) &&
    (value.reviewParentId === undefined || (value.fullAttempt === false && text(value.reviewParentId) && !!value.reviewParentId)) &&
    text(value.startedAt) && Number.isFinite(Date.parse(value.startedAt)) &&
    Number.isSafeInteger(value.durationMs) && value.durationMs >= 0 &&
    Array.isArray(value.originalQueue) && value.originalQueue.length > 0 && value.originalQueue.length <= 100 && value.originalQueue.every(validWord) &&
    Array.isArray(value.queue) && value.queue.length > 0 && value.queue.length <= 100 && value.queue.every(validWord) &&
    Array.isArray(value.answers) && value.answers.length <= value.queue.length &&
    value.answers.every((answer, i) => validAnswer(answer, value.queue[i])) &&
    Number.isInteger(value.delaySeconds) && value.delaySeconds >= 0 && value.delaySeconds <= 30;
}

export function validCheckpointList(value, language) {
  return Array.isArray(value) && value.every(draft => validCheckpoint(draft, language)) &&
    new Set(value.map(draft => draft.id)).size === value.length && new Set(value.map(target)).size === value.length;
}

export function readCheckpoints(storage, language) {
  const raw = storage.getItem(checkpointKey(language));
  if (raw === null) return [];
  const value = JSON.parse(raw);
  const drafts = Array.isArray(value) ? value : [value];
  if (!validCheckpointList(drafts, language)) throw new Error('Invalid AI checkpoint');
  return drafts;
}

export function replaceCheckpoints(storage, language, drafts) {
  if (!validCheckpointList(drafts, language)) throw new Error('Invalid AI checkpoint');
  if (!drafts.length) storage.removeItem(checkpointKey(language));
  else storage.setItem(checkpointKey(language), JSON.stringify(drafts.length === 1 ? drafts[0] : drafts));
}

export function writeCheckpoint(storage, language, value) {
  if (!validCheckpoint(value, language)) throw new Error('Invalid AI checkpoint');
  const drafts = readCheckpoints(storage, language);
  const previous = drafts.find(draft => target(draft) === target(value));
  if (previous && previous.id !== value.id) throw new Error('Another AI attempt is already saved for this test');
  replaceCheckpoints(storage, language, [...drafts.filter(draft => draft.id !== value.id), value]);
}

export function removeCheckpoint(storage, language, id) {
  const drafts = readCheckpoints(storage, language);
  const remaining = drafts.filter(draft => draft.id !== id);
  if (remaining.length !== drafts.length) replaceCheckpoints(storage, language, remaining);
}

export function makeHistoryRecord(checkpoint, finishedAt = new Date().toISOString()) {
  const savedTest = {version:1, id:checkpoint.testId || checkpoint.id, language:checkpoint.language, ...(checkpoint.testRevision ? {revision:checkpoint.testRevision} : {}), queue:checkpoint.originalQueue, ...(checkpoint.testStage ? {stage:checkpoint.testStage} : {})};
  const fullAttempt = checkpoint.fullAttempt !== false && sameTestQueue(checkpoint.queue, checkpoint.originalQueue);
  return {
    ...(checkpoint.globalReview ? {language:checkpoint.language, reviewQueue:checkpoint.queue} : validSavedTest(savedTest, checkpoint.language) ? {savedTest, fullAttempt} : {}),
    ...(!fullAttempt && checkpoint.reviewParentId ? {reviewParentId:checkpoint.reviewParentId} : {}),
    id: checkpoint.id, mode: checkpoint.globalReview ? MISTAKE_PRACTICE_MODE : 'ai-training', startedAt: checkpoint.startedAt, finishedAt,
    durationMs: checkpoint.durationMs, total: checkpoint.queue.length,
    answered: checkpoint.answers.length, correct: checkpoint.answers.filter(a => a.ok).length,
    answers: checkpoint.answers,
  };
}

export function restoreProgress(checkpoint) {
  const answers = checkpoint.answers;
  return {
    index: answers.length,
    correct: answers.filter(answer => answer.ok).length,
    errors: answers.flatMap((answer, i) => answer.ok ? [] : [{ ...checkpoint.queue[i], answer: answer.answer }]),
  };
}

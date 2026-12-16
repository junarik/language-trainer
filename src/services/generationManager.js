import { studyStorageKey } from './studyLanguage.js';
import { generationJobStatus } from './chatgptConnection.js';

const key = language => studyStorageKey('language-trainer-pending-generation-v1', language);
export function readPendingGeneration(language, storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage.getItem(key(language)) || 'null');
    if (value?.request?.language === language && value.id === value.request.requestId && ['new','written','illustration'].includes(value.presetId)) return value;
  } catch {}
  return null;
}
export function persistPendingGeneration(job, storage = globalThis.localStorage) {
  storage.setItem(key(job.request.language), JSON.stringify(job));
}
export function clearPendingGeneration(job, storage = globalThis.localStorage) {
  if (readPendingGeneration(job.request.language, storage)?.id === job.id) storage.removeItem(key(job.request.language));
}
export function waitForPoll(signal, ms = 1000) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    function abort() { clearTimeout(timer); reject(signal.reason); }
    signal.addEventListener('abort', abort, {once:true});
  });
}
export async function followGeneration(id, signal, { status = generationJobStatus, wait = waitForPoll, onReconnect = () => {} } = {}) {
  let missing = 0;
  for (;;) {
    signal.throwIfAborted();
    let result;
    try { result = await status(id, signal); }
    catch (error) {
      signal.throwIfAborted();
      onReconnect();
      await wait(signal, 2000);
      continue;
    }
    signal.throwIfAborted();
    // A reloaded client can arrive just before the original submission.
    if (result.phase === 'missing' && missing++ < 2) { await wait(signal);continue; }
    if (result.phase !== 'loading') return result;
    missing = 0;
    await wait(signal);
  }
}

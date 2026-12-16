import { ConnectionError } from './protocol.js';

// The server owns the upstream request; disconnecting a polling client does not
// cancel it. Jobs are intentionally bounded and live for this server process.
export function createGenerationJobs(generate, { now = Date.now, retention = 24 * 60 * 60 * 1000, limit = 20 } = {}) {
  const jobs = new Map();
  function prune() {
    for (const [id, job] of jobs) if (job.finishedAt !== undefined && now() - job.finishedAt >= retention) jobs.delete(id);
  }
  function validate(id) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{16,128}$/.test(id)) throw new ConnectionError('invalid_request');
  }
  function snapshot(job) {
    return job ? { phase: job.phase, ...(job.phase === 'ready' ? { text: job.text } : {}), ...(job.phase === 'error' ? { error: job.error } : {}) } : { phase: 'missing' };
  }
  function room() {
    if (jobs.size >= limit) throw new ConnectionError('generation_jobs_full', 429);
  }
  return {
    start({ id, prompt, model, profileId, visualRequest }) {
      validate(id); prune();
      if (jobs.has(id)) return snapshot(jobs.get(id));
      room();
      const controller = new AbortController();
      const job = { phase: 'loading', controller };
      jobs.set(id, job);
      Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        return generate(prompt, model, profileId, controller.signal, visualRequest);
      }).then(text => {
        if (job.phase === 'loading') Object.assign(job, { phase: 'ready', text, finishedAt: now() });
      }, error => {
        if (job.phase === 'loading') Object.assign(job, { phase: 'error', error: error instanceof ConnectionError ? error.code : 'generation_failed', finishedAt: now() });
      });
      return snapshot(job);
    },
    status(id) { validate(id); prune(); return snapshot(jobs.get(id)); },
    cancel(id) {
      validate(id); prune();
      const job = jobs.get(id);
      if (!job) {
        room();
        // Cancellation may arrive before the submission on another connection.
        jobs.set(id, { phase: 'cancelled', finishedAt: now() });
      } else if (job.phase === 'loading' || job.phase === 'ready') {
        job.phase = 'cancelled'; job.finishedAt = now(); delete job.text; job.controller.abort();
      }
      return snapshot(jobs.get(id));
    },
    acknowledge(id) {
      validate(id); prune();
      const job = jobs.get(id);
      if (job && job.phase !== 'loading') jobs.delete(id);
      return { ok: true };
    }
  };
}

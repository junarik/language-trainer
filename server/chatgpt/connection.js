import { authorization, callbackGrant, verifyIdentity, tokenRecord, collectResponse, ISSUER, RESOURCE, PLAN_SCOPE, ConnectionError } from './protocol.js';
import { createStore } from './store.js';
import { wordImageInput } from './wordImage.js';
import { buildWordFollowupPrompt, selectWordFollowupModel } from '../../src/services/wordFollowup.js';

export function createConnection({ store = createStore(), fetcher = globalThis.fetch } = {}) {
  let dataPromise, pending = null, completing = false, lastError = null, chain = Promise.resolve();
  const data = () => dataPromise ??= store.load();
  // Serializes rotating refresh tokens, account changes and requests in one local runtime.
  const serial = fn => { const next = chain.then(fn); chain = next.catch(() => {}); return next; };
  const active = d => d.profiles.find(p => p.clientId === d.activeId);
  const sharing = p => Boolean(p?.accessToken && p.scopes?.includes(PLAN_SCOPE) && (p.refreshToken || p.expiresAt > Date.now()));
  async function upstream(url, options = {}, timeout = 30_000) {
    const timeoutSignal = AbortSignal.timeout(timeout);
    const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
    let response;
    try { response = await fetcher(url, { ...options, redirect: 'error', signal }); }
    catch { throw new ConnectionError('network_error', 502); }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new ConnectionError(response.status === 401 ? 'reauthorize' : response.status === 429 ? 'usage_limit' : response.status === 403 ? 'permission_denied' : 'upstream_error', response.status === 429 ? 429 : 502);
    }
    return response;
  }
  async function exchange(grant) {
    const response = await upstream(ISSUER + '/api/accounts/oauth/token', { method:'POST', body:new URLSearchParams(grant) });
    return response.json();
  }
  async function access(d) {
    const p = active(d);
    if (!sharing(p)) throw new ConnectionError('not_connected', 409);
    if (p.expiresAt <= Date.now() + 60_000 && p.refreshToken) {
      let record;
      try { record = tokenRecord(await exchange({ grant_type:'refresh_token', client_id:p.clientId, refresh_token:p.refreshToken, resource:RESOURCE }), p); }
      catch (error) { if (error.code === 'upstream_error') throw new ConnectionError('reauthorize', 409); throw error; }
      Object.assign(p, record); await store.save(d);
    }
    if (!sharing(p)) throw new ConnectionError('permission_denied', 403);
    return p;
  }
  async function models(p, signal) {
    const response = await upstream(RESOURCE + '/models', { headers:{ Authorization:`Bearer ${p.accessToken}` }, signal });
    const result = await response.json();
    if (!Array.isArray(result.models)) throw new ConnectionError('no_models', 502);
    const list = result.models.filter(m => m.visibility === 'list' && typeof m.slug === 'string' && typeof m.display_name === 'string').map(m => ({ slug:m.slug, name:m.display_name }));
    if (!list.length) throw new ConnectionError('no_models', 502);
    return list;
  }
  async function infer(input, model, profileId, signal, fastOnly = false) {
    signal?.throwIfAborted();
    const d=await data();
    signal?.throwIfAborted();
    if (!profileId || d.activeId!==profileId) throw new ConnectionError('account_changed',409);
    const p=await access(d);
    // Do not interrupt a rotating token exchange before it has been persisted.
    signal?.throwIfAborted();
    const list=await models(p, signal);
    signal?.throwIfAborted();
    const selected = fastOnly ? selectWordFollowupModel(list) : list.find(item => item.slug === model);
    if (!selected) throw new ConnectionError(fastOnly ? 'no_fast_word_model' : 'invalid_model');
    model = selected.slug;
    const response=await upstream(RESOURCE+'/responses',{method:'POST',headers:{Authorization:`Bearer ${p.accessToken}`,'Content-Type':'application/json'},body:JSON.stringify({model,input,store:false,stream:true}),signal},300_000);
    return { text: await collectResponse(response.body), model: selected.name };
  }
  return {
    async status() {
      const d = await data(); const p = active(d);
      if (pending && pending.expires < Date.now()) { pending = null; lastError = 'sign_in_expired'; }
      return { available:true, connected:sharing(p), pending:!!pending || completing, error:lastError, activeId:d.activeId,
        profiles:d.profiles.map((v,i)=>({ id:v.clientId, label:`${i+1} · ${v.email || 'ChatGPT'}`, connected:sharing(v) })) };
    },
    begin: (origin, profileId) => serial(async () => {
      const d = await data(); const profile = profileId ? d.profiles.find(p=>p.clientId===profileId) : null;
      if (profileId && !profile) throw new ConnectionError('unknown_account');
      if (pending && pending.expires > Date.now()) throw new ConnectionError('sign_in_pending',409);
      pending = authorization({ hostId:d.hostId, origin, profile }); lastError = null;
      return { url:pending.url };
    }),
    complete: params => serial(async () => {
      // Wrong-state callbacks cannot cancel someone else's valid pending attempt.
      if (!pending || params.get('state') !== pending.state) throw new ConnectionError('invalid_callback');
      const attempt = pending; pending = null; completing = true;
      try {
        const d = await data(); const {clientId, grant} = callbackGrant(params, attempt);
        // Retain the issued registration even if the one-time exchange fails.
        if (!d.profiles.some(p=>p.clientId===clientId)) {
          d.profiles.push({clientId, email:''}); await store.save(d);
        }
        const tokens = await exchange(grant);
        const jwks = await (await upstream(ISSUER + '/.well-known/jwks.json')).json();
        const identity = verifyIdentity(tokens.id_token, jwks.keys, clientId, attempt.nonce);
        const existing = d.profiles.find(p=>p.clientId===clientId);
        if (existing?.subject && existing.subject !== identity.sub) throw new ConnectionError('invalid_identity');
        if (typeof tokens.scope !== 'string' || !tokens.scope.split(/\s+/).includes(PLAN_SCOPE)) throw new ConnectionError('permission_denied',403);
        const record = tokenRecord(tokens);
        const profile = { clientId, subject:identity.sub, email:typeof identity.email==='string' ? identity.email : '', ...record };
        d.profiles = d.profiles.map(p=>p.clientId===clientId?profile:p); d.activeId = clientId;
        await store.save(d); lastError = null;
      } catch (error) { lastError = error instanceof ConnectionError ? error.code : 'sign_in_failed'; throw error; } finally { completing=false; }
    }),
    select: id => serial(async () => { const d=await data(); if (!d.profiles.some(p=>p.clientId===id)) throw new ConnectionError('unknown_account'); d.activeId=id; lastError=null; await store.save(d); }),
    cancel: () => serial(async () => { pending=null; lastError=null; }),
    disconnect: () => serial(async () => {
      const d=await data(); const p=active(d); pending=null; lastError=null;
      if (!p) return;
      if (p.refreshToken) {
        try {
          const config=await (await upstream(ISSUER+'/.well-known/openid-configuration')).json();
          const endpoint=new URL(config.revocation_endpoint);
          if (endpoint.origin !== ISSUER) throw Error();
          await upstream(endpoint.href,{method:'POST',body:new URLSearchParams({token:p.refreshToken,token_type_hint:'refresh_token',client_id:p.clientId})});
        } catch { lastError='revocation_unconfirmed'; }
      }
      for (const key of ['accessToken','refreshToken','idToken','expiresAt','scopes']) delete p[key];
      await store.save(d);
    }),
    listModels: () => serial(async () => models(await access(await data()))),
    generate: (prompt, model, profileId, signal) => serial(async () => {
      if (typeof prompt !== 'string' || !prompt.trim() || Buffer.byteLength(prompt) > 1024 * 1024) throw new ConnectionError('invalid_prompt');
      return (await infer([{role:'user',content:prompt}], model, profileId, signal)).text;
    }),
    askWord: (context, messages, profileId, signal) => serial(async () => {
      signal?.throwIfAborted();
      let prompt;
      try { prompt = buildWordFollowupPrompt(context, messages); }
      catch { throw new ConnectionError('invalid_word_question'); }
      return infer([{role:'user',content:prompt}], null, profileId, signal, true);
    }),
    extractWords: (image, language, model, profileId) => serial(async () => {
      const input = wordImageInput(image, language);
      try { return (await infer(input, model, profileId)).text; }
      catch (error) {
        if (error.code === 'upstream_error') throw new ConnectionError('word_image_rejected', 502);
        throw error;
      }
    })
  };
}

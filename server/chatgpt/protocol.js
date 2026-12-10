import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto';

export const ISSUER = 'https://auth.openai.com';
export const RESOURCE = 'https://api.openai.com/v1';
export const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
export const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;
export const CALLBACK = '/auth/callback';
export const randomToken = () => randomBytes(32).toString('base64url');
export class ConnectionError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
export function authorization({ hostId, origin, profile }) {
  const state = randomToken(), nonce = randomToken(), verifier = randomToken();
  const redirectUri = origin + CALLBACK;
  const url = new URL(ISSUER + '/api/accounts/authorize');
  const params = { client_id: profile?.clientId || 'dynamic_agent_client', ext_agent_host_id: hostId,
    response_type: 'code', redirect_uri: redirectUri, scope: SCOPES, resource: RESOURCE,
    state, nonce, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') };
  if (!profile) params.agent_name_hint = 'Language Trainer';
  // No ID token in URLs returned to the frontend. The browser will show the account selector.
  url.search = new URLSearchParams(params).toString();
  return { url: url.href, state, nonce, verifier, redirectUri, profile, expires: Date.now() + 10 * 60_000 };
}
export function callbackGrant(params, pending) {
  if (!pending || pending.expires < Date.now() || params.get('state') !== pending.state) throw new ConnectionError('invalid_callback');
  if (params.has('error')) throw new ConnectionError('consent_denied');
  const returned = params.get('client_id');
  const clientId = pending.profile?.clientId || returned;
  if (!clientId || clientId === 'dynamic_agent_client' || (returned && returned !== clientId) || !params.get('code')) throw new ConnectionError('invalid_callback');
  return { clientId, grant: { grant_type: 'authorization_code', client_id: clientId, code: params.get('code'),
    code_verifier: pending.verifier, redirect_uri: pending.redirectUri, resource: RESOURCE } };
}
export function verifyIdentity(token, keys, clientId, nonce, now = Date.now() / 1000) {
  try {
    if (typeof token !== 'string' || token.length > 65536) throw Error();
    const parts = token.split('.');
    if (parts.length !== 3) throw Error();
    const decode = p => JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    const header = decode(parts[0]), claims = decode(parts[1]);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid || header.crit) throw Error();
    const key = keys.find(k => k.kid === header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256'));
    if (!key) throw Error();
    const publicKey = createPublicKey({ key, format: 'jwk' });
    if (publicKey.asymmetricKeyDetails.modulusLength < 2048 || !verify('RSA-SHA256', Buffer.from(parts.slice(0, 2).join('.')), publicKey, Buffer.from(parts[2], 'base64url'))) throw Error();
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== ISSUER || !aud.includes(clientId) || ((aud.length > 1 || claims.azp) && claims.azp !== clientId) || claims.nonce !== nonce || typeof claims.sub !== 'string' || !claims.sub.trim() || !Number.isFinite(claims.exp) || claims.exp <= now - 5 || !Number.isFinite(claims.iat) || claims.iat > now + 5 || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now + 5))) throw Error();
    return claims;
  } catch { throw new ConnectionError('invalid_identity'); }
}
export function tokenRecord(tokens, previous = {}) {
  if (typeof tokens.access_token !== 'string' || !tokens.access_token || !Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0 || tokens.token_type?.toLowerCase() !== 'bearer') throw new ConnectionError('invalid_token');
  return { accessToken: tokens.access_token, refreshToken: tokens.refresh_token || previous.refreshToken || null,
    idToken: tokens.id_token || previous.idToken || null, expiresAt: Date.now() + tokens.expires_in * 1000,
    scopes: typeof tokens.scope === 'string' ? tokens.scope.split(/\s+/).filter(Boolean) : previous.scopes || [] };
}
// SSE frames can span network chunks. Only a completed response is usable.
export async function collectResponse(stream) {
  const decoder = new TextDecoder(); let buffer = '', output = '', completed = false;
  function frame(value) {
    const data = value.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
    if (!data || data === '[DONE]') return;
    const event = JSON.parse(data);
    if (event.type === 'response.output_text.delta') output += event.delta;
    if (['error','response.failed','response.incomplete','response.refusal.delta','response.refusal.done'].includes(event.type)) throw new ConnectionError('generation_failed', 502);
    if (event.type === 'response.completed') completed = true;
    if (output.length > 2 * 1024 * 1024) throw new ConnectionError('response_too_large', 502);
  }
  for await (const chunk of stream) {
    buffer += decoder.decode(chunk, { stream: true });
    let match;
    while ((match = /\r?\n\r?\n/.exec(buffer))) { frame(buffer.slice(0, match.index)); buffer = buffer.slice(match.index + match[0].length); }
    if (buffer.length > 4 * 1024 * 1024) throw new ConnectionError('response_too_large', 502);
  }
  buffer += decoder.decode(); if (buffer.trim()) frame(buffer);
  if (!completed || !output.trim()) throw new ConnectionError('generation_failed', 502);
  return output;
}

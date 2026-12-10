import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtemp, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { authorization, callbackGrant, verifyIdentity, collectResponse, ISSUER, RESOURCE, PLAN_SCOPE } from '../server/chatgpt/protocol.js';
import { createConnection } from '../server/chatgpt/connection.js';
import { createStore } from '../server/chatgpt/store.js';
import { isLocalRequest } from '../server/chatgpt/vitePlugin.js';

const origin='http://127.0.0.1:5173', hostId='urn:uuid:abc', clientId='oaiapp_test';
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'};
function jwt(nonce, overrides={}) {
  const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
  const body=encode({alg:'RS256',kid:'test'})+'.'+encode({iss:ISSUER,aud:clientId,sub:'user',email:'test@example.invalid',nonce,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,...overrides});
  return body+'.'+sign('RSA-SHA256',Buffer.from(body),privateKey).toString('base64url');
}
const params=(state,id=clientId)=>new URLSearchParams({state,client_id:id,code:'one-time-code'});
const stream=()=>new Response('data: {"type":"response.output_text.delta","delta":"{\\"ok\\":true}"}\n\ndata: {"type":"response.completed"}\n\n');
const json=value=>Response.json(value);

test('OAuth uses documented loopback callback, PKCE, host and plan scope',()=>{
 const p=authorization({hostId,origin});const u=new URL(p.url);
 assert.equal(u.origin,ISSUER);assert.equal(u.searchParams.get('redirect_uri'),origin+'/auth/callback');assert.equal(u.searchParams.get('client_id'),'dynamic_agent_client');assert.equal(u.searchParams.get('ext_agent_host_id'),hostId);
 assert.ok(u.searchParams.get('scope').includes(PLAN_SCOPE));assert.equal(u.searchParams.get('resource'),RESOURCE);
 assert.equal(u.searchParams.get('code_challenge'),createHash('sha256').update(p.verifier).digest('base64url'));
 assert.equal(callbackGrant(params(p.state),p).grant.client_id,clientId);
 assert.throws(()=>callbackGrant(params('wrong'),p),/invalid_callback/);
 const returning=authorization({hostId,origin,profile:{clientId}});
 assert.equal(new URL(returning.url).searchParams.get('client_id'),clientId);assert.throws(()=>callbackGrant(params(returning.state,'other'),returning),/invalid_callback/);
});
test('identity must have verified signature, issuer, audience, nonce and expiry',()=>{
 assert.equal(verifyIdentity(jwt('nonce'),[jwk],clientId,'nonce').sub,'user');
 for(const claim of [{iss:'https://example.invalid'},{aud:'other'},{nonce:'wrong'},{exp:1}]) assert.throws(()=>verifyIdentity(jwt('nonce',claim),[jwk],clientId,'nonce'),/invalid_identity/);
 assert.throws(()=>verifyIdentity(jwt('nonce')+'x',[jwk],clientId,'nonce'),/invalid_identity/);
});
test('SSE collects chunked unicode text and requires completed event',async()=>{
 const input=new TextEncoder().encode('data: {"type":"response.output_text.delta","delta":"über"}\r\n\r\ndata: {"type":"response.completed"}\n\n');
 async function* chunks(){for(const byte of input)yield Uint8Array.of(byte);}
 assert.equal(await collectResponse(chunks()),'über');
 await assert.rejects(collectResponse(new Response('data: {"type":"response.output_text.delta","delta":"partial"}\n\n').body),/generation_failed/);
 await assert.rejects(collectResponse(new Response('data: {"type":"response.failed"}\n\n').body),/generation_failed/);
});
test('loopback middleware rejects other origins, hosts and requests without the custom header',()=>{
 const req={headers:{host:'127.0.0.1:5173',origin,'x-language-trainer':'1','sec-fetch-site':'same-origin'}};
 assert.equal(isLocalRequest(req,5173),true);
 assert.equal(isLocalRequest({headers:{...req.headers,host:'localhost:5173',origin:'http://localhost:5173'}},5173),true);
 for(const changes of [{origin:'https://evil.invalid'},{host:'evil.invalid'},{'sec-fetch-site':'cross-site'},{'x-language-trainer':undefined}])assert.equal(isLocalRequest({headers:{...req.headers,...changes}},5173),false);
});
test('local credential store persists stable host ID with restricted Unix permissions',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'lt-chatgpt-'));
 try { const store=createStore(dir);const a=await store.load();const b=await store.load();assert.equal(a.hostId,b.hostId);assert.ok(a.hostId.startsWith('urn:uuid:'));if(process.platform!=='win32')assert.equal((await stat(join(dir,'connection.json'))).mode&0o777,0o600); }
 finally{await rm(dir,{recursive:true,force:true});}
});
test('mocked OAuth, model discovery, streaming generation, refresh and sign-out never expose credentials in status',async()=>{
 const data={hostId,activeId:null,profiles:[]};let nonce, refreshed=false, revoked=false, generated=false;
 const store={load:async()=>data,save:async()=>{}};
 const fetcher=async(url,options)=>{
  if(url.endsWith('/oauth/token')) {
   const body=options.body;
   if(body.get('grant_type')==='refresh_token'){refreshed=true;return json({access_token:'fresh',refresh_token:'new-refresh',token_type:'Bearer',expires_in:3600});}
   assert.equal(body.get('client_id'),clientId);return json({access_token:'first',refresh_token:'refresh',id_token:jwt(nonce),token_type:'Bearer',expires_in:1,scope:PLAN_SCOPE});
  }
  if(url.endsWith('/jwks.json'))return json({keys:[jwk]});
  if(url.endsWith('/models')){assert.equal(options.headers.Authorization,'Bearer fresh');return json({models:[{slug:'test-model',display_name:'Test',visibility:'list'},{slug:'hidden',visibility:'hidden'}]});}
  if(url.endsWith('/responses')){const body=JSON.parse(options.body);assert.equal(options.headers.Authorization,'Bearer fresh');assert.equal(body.model,'test-model');assert.equal(body.store,false);assert.equal(body.stream,true);assert.equal(body.input[0].content,'test prompt');generated=true;return stream();}
  if(url.endsWith('/openid-configuration'))return json({revocation_endpoint:ISSUER+'/revoke'});
  if(url.endsWith('/revoke')){assert.equal(options.body.get('token'),'new-refresh');revoked=true;return new Response(null,{status:200});}
  throw Error('unexpected upstream');
 };
 const c=createConnection({store,fetcher});assert.equal((await c.status()).connected,false);
 const start=await c.begin(origin);const u=new URL(start.url);nonce=u.searchParams.get('nonce');
 await assert.rejects(c.complete(params('wrong')),/invalid_callback/);assert.equal((await c.status()).pending,true);
 await c.complete(params(u.searchParams.get('state')));
 const status=await c.status();assert.equal(status.connected,true);assert.equal(status.activeId,clientId);assert.ok(!JSON.stringify(status).includes('refresh'));assert.ok(!JSON.stringify(status).includes('first'));
 assert.deepEqual(await c.listModels(),[{slug:'test-model',name:'Test'}]);assert.equal(refreshed,true);
 await assert.rejects(c.generate('test prompt','test-model','other'),/account_changed/);
 assert.equal(await c.generate('test prompt','test-model',clientId),'{"ok":true}');assert.ok(generated);
 await c.disconnect();assert.ok(revoked);assert.equal((await c.status()).connected,false);assert.equal(data.profiles[0].refreshToken,undefined);assert.equal(data.profiles[0].clientId,clientId);
});
test('identity login without plan permission does not connect',async()=>{
 const data={hostId,activeId:null,profiles:[]};let nonce;
 const c=createConnection({store:{load:async()=>data,save:async()=>{}},fetcher:async url=>url.endsWith('jwks.json')?json({keys:[jwk]}):json({access_token:'x',token_type:'Bearer',expires_in:3600,scope:'openid',id_token:jwt(nonce)})});
 const {url}=await c.begin(origin);const u=new URL(url);nonce=u.searchParams.get('nonce');await assert.rejects(c.complete(params(u.searchParams.get('state'))),/permission_denied/);assert.equal((await c.status()).connected,false);
});

test('cancelling generation aborts the upstream request without disconnecting the account', async()=>{
 const profile={clientId,accessToken:'token',expiresAt:Date.now()+3600000,scopes:[PLAN_SCOPE]};
 const data={hostId,activeId:clientId,profiles:[profile]};
 let started;const ready=new Promise(resolve=>{started=resolve;});let calls=0;
 const c=createConnection({store:{load:async()=>data,save:async()=>{}},fetcher:async(url,options)=>{
  if(url.endsWith('/models'))return json({models:[{slug:'test-model',display_name:'Test',visibility:'list'}]});
  if(url.endsWith('/responses')){
   calls++;
   if(calls===2)return stream();
   started();return new Promise((resolve,reject)=>{
    options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true});
   });
  }
  throw Error('unexpected upstream');
 }});
 const abort=new AbortController();const generation=c.generate('test prompt','test-model',clientId,abort.signal);
 const rejection=assert.rejects(generation,/network_error/);
 await ready;abort.abort();await rejection;
 assert.equal((await c.status()).connected,true);
 assert.equal(await c.generate('test prompt','test-model',clientId),'{"ok":true}');
 const cancelled=new AbortController();cancelled.abort();
 await assert.rejects(c.generate('test prompt','test-model',clientId,cancelled.signal),{name:'AbortError'});
 assert.equal(calls,2);
});

import { uiText } from '../i18n/index.js';
import { resolveRecommendedModel } from '../components/modelGuidance.js';
const EVENT='trainer:chatgpt-connection';
export const MODEL_KEY='language-trainer-chatgpt-model';
const messages={no_fast_word_model:'No supported fast model is available for word questions.',invalid_word_question:'The word question could not be sent.',generation_jobs_full:'Too many pending generations. Try again later.',word_image_rejected:'ChatGPT could not process the image. Try another image or a model that supports images.',invalid_word_image:'Choose a JPEG, PNG or WebP image.',word_image_too_large:'Image too large: maximum 5 MB.',account_changed:'The ChatGPT account changed. Start the test again.',sign_in_pending:'A ChatGPT sign-in is already in progress.',not_connected:'Connect ChatGPT in Settings first.', permission_denied:'ChatGPT plan usage permission is missing.', reauthorize:'Sign in to ChatGPT again.', usage_limit:'ChatGPT usage limit reached. Manage your usage in ChatGPT.', network_error:'Could not reach OpenAI. Check your connection.', generation_failed:'ChatGPT did not finish generating the test.', sign_in_expired:'Sign-in expired. Try again.', consent_denied:'ChatGPT authorization was declined.', revocation_unconfirmed:'Signed out locally. Remote revocation was not confirmed; disconnect in ChatGPT settings.', no_models:'No eligible ChatGPT models are available.', invalid_model:'Select an available ChatGPT model.', invalid_identity:'ChatGPT identity verification failed.'};
export const connectionMessage=code=>uiText(messages[code]||'ChatGPT connection failed. Try again.');
export function isLocalChatGPT() { return ['127.0.0.1','localhost'].includes(globalThis.location?.hostname) && globalThis.location?.port==='5173'; }
export async function chatgptCall(action, body, signal) {
  if(!isLocalChatGPT()) throw Error(uiText('Local ChatGPT connection is unavailable.'));
  const response=await fetch('/api/chatgpt/'+action,{method:body===undefined?'GET':'POST',headers:{'X-Language-Trainer':'1',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal});
  if(!response.headers.get('content-type')?.includes('application/json')) throw Error(uiText('Local ChatGPT connection is unavailable.'));
  const data=await response.json();if(!response.ok) throw Error(connectionMessage(data.error));return data;
}
export async function chatgptStatus(signal) { try {return await chatgptCall('status',undefined,signal);} catch{return {available:false,connected:false,profiles:[]};} }
export function announceConnection() { window.dispatchEvent(new Event(EVENT)); }
export function watchConnection(callback) { window.addEventListener(EVENT,callback);window.addEventListener('focus',callback);return ()=>{window.removeEventListener(EVENT,callback);window.removeEventListener('focus',callback);}; }
async function selectedModel(signal) {
  const models=await chatgptCall('models',undefined,signal);
  const selected=localStorage.getItem(MODEL_KEY);
  const model=resolveRecommendedModel(models,selected);
  if(!model) throw Error(connectionMessage('no_models'));
  return model.slug;
}
export async function generateWithChatGPT(prompt, profileId, signal) {
  const model=await selectedModel(signal);
  signal?.throwIfAborted();
  return (await chatgptCall('generate',{prompt,model,profileId},signal)).text;
}
export async function askWordWithChatGPT(context, messages, profileId, signal) {
  return chatgptCall('ask-word', {context, messages, profileId}, signal);
}
export async function extractWordsWithChatGPT(image, language, profileId) {
  return (await chatgptCall('extract-words',{image,language,model:await selectedModel(),profileId})).text;
}

// Resolve the selected model before submitting a detached server job.
export async function startGenerationJob(id, prompt, profileId, signal) {
  const model = await selectedModel(signal);
  signal?.throwIfAborted();
  return chatgptCall('generation-start', {id, prompt, model, profileId}, signal);
}
export async function startVisualGenerationJob(request, profileId, signal) {
  const model = await selectedModel(signal);
  signal?.throwIfAborted();
  return chatgptCall('visual-generation-start',{id:request.requestId,request,model,profileId},signal);
}
export const generationJobStatus = (id, signal) => chatgptCall('generation-status', {id}, signal);
export const cancelGenerationJob = id => chatgptCall('generation-cancel', {id});
export const acknowledgeGenerationJob = id => chatgptCall('generation-ack', {id});

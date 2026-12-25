// Portable browser state. Never export arbitrary localStorage keys or server
// connection credentials/job IDs. Keep this inventory beside the backup codec.
import { STUDY_LANGUAGE_KEY, studyStorageKey, readStudyLanguage } from './studyLanguage.js';
import { UI_LANGUAGE_KEY, UI_LANGUAGES } from '../i18n/index.js';
import { CURSOR_THEME_KEY, CURSOR_THEMES, WORKSPACE_APPEARANCE } from './appearance.js';
import { PRESET_STORAGE_KEY, TRAINING_PRESETS, readPresets } from './trainingPresets.js';
import { MODEL_KEY } from './chatgptConnection.js';
import { checkpointKey, readCheckpoints, replaceCheckpoints, validCheckpoint, validCheckpointList } from './aiSessionProgress.js';
import { updateAssessment } from './assessments/model.js';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const json = raw => raw === null ? null : JSON.parse(raw);
const oneOf = values => value => values.includes(value);
// Retain the former prompt reader's review marks in legacy settings backups.
export const PROMPT_REVIEW_KEY = 'language-trainer-prompt-reviews-v3';
const globalFields = {
  studyLanguage: [STUDY_LANGUAGE_KEY, false, oneOf(['de','en'])],
  interfaceLanguage: [UI_LANGUAGE_KEY, false, oneOf(Object.keys(UI_LANGUAGES))],
  cursor: [CURSOR_THEME_KEY, false, oneOf(CURSOR_THEMES.map(x=>x.id))],
  palette: [WORKSPACE_APPEARANCE.palette.key, false, oneOf(WORKSPACE_APPEARANCE.palette.options.map(x=>x.id))],
  texture: [WORKSPACE_APPEARANCE.texture.key, false, oneOf(WORKSPACE_APPEARANCE.texture.options.map(x=>x.id))],
  model: [MODEL_KEY, false, x=>typeof x==='string' && x.length>0 && x.length<=200],
  presets: [PRESET_STORAGE_KEY, true, x=>object(x) && Object.keys(x).every(id=>(TRAINING_PRESETS.some(p=>p.id===id) || id === 'written') && object(x[id]))],
  promptReviews: [PROMPT_REVIEW_KEY, true, x=>Array.isArray(x) && x.every(t=>typeof t==='string')],
};
// v2 was the previous review format; restore must not resurrect stale reviews.
const reviewKeys = [...new Set([PROMPT_REVIEW_KEY,'language-trainer-prompt-reviews-v1','language-trainer-prompt-reviews-v2','language-trainer-prompt-reviews-v3'])];
export function readGlobalPreferences(storage=globalThis.localStorage) {
  const result = Object.fromEntries(Object.entries(globalFields).map(([field,[key,encoded]])=>{
    const raw=storage.getItem(key); return [field, encoded?json(raw):raw];
  }));
  result.studyLanguage=readStudyLanguage(globalThis.location?.hash,storage);
  if(result.presets!==null) result.presets=readPresets(storage);
  // Legacy review keys are not interchangeable with the current text format.
  return validateGlobalPreferences(result);
}
export function validateGlobalPreferences(value) {
  assert(object(value) && Object.keys(value).length===Object.keys(globalFields).length,'Invalid global preferences.');
  for(const [field,[,,valid]] of Object.entries(globalFields)) assert(Object.hasOwn(value,field)&&(value[field]===null||valid(value[field])),`Invalid preference: ${field}.`);
  return value;
}
export function globalPreferenceKeys() { return [...new Set([...Object.values(globalFields).map(([key])=>key),...reviewKeys])]; }
export function writeGlobalPreferences(value, storage=globalThis.localStorage) {
  for(const key of reviewKeys) storage.removeItem(key);
  for(const [field,[key,encoded]] of Object.entries(globalFields)) {
    const v=value[field]; if(v===null) storage.removeItem(key); else storage.setItem(key,encoded?JSON.stringify(v):v);
  }
}
const draftPrefix = lang => `assessment-draft:${lang}:`;
const allKeys = storage => Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>typeof k==='string');
export function learningStateKeys(lang, storage=globalThis.localStorage) {
  return [checkpointKey(lang),...allKeys(storage).filter(k=>k.startsWith(draftPrefix(lang)))];
}
export function validateLearningState(state, lang, data) {
  assert(object(state) && Object.keys(state).length===2 && object(state.assessmentDrafts),'Invalid saved progress.');
  assert(Object.hasOwn(state,'checkpoints') ? validCheckpointList(state.checkpoints,lang) :
    state.checkpoint===null || validCheckpoint(state.checkpoint,lang),'Invalid training checkpoint.');
  for(const [id,draft] of Object.entries(state.assessmentDrafts)) {
    const a=data.assessmentLibrary?.assessments.find(item=>item.id===id);
    assert(a?.status==='ready' && a.timing?.startedAt && object(draft) && draft.revision===a.revision && draft.startedAt===a.timing.startedAt,'Invalid assessment draft.');
    updateAssessment(a,{kind:'draft',answers:draft.answers});
  }
  return state;
}
export function readLearningState(lang, data, storage=globalThis.localStorage) {
  const assessmentDrafts=Object.create(null);
  // Only current, recoverable drafts are used by the assessment page. Stale
  // caches from deleted/finished/revised assessments are not learning data.
  for(const a of data.assessmentLibrary?.assessments??[]) {
    if(a.status!=='ready'||!a.timing?.startedAt) continue;
    const draft=json(storage.getItem(draftPrefix(lang)+a.id));
    if(draft?.revision===a.revision&&draft.startedAt===a.timing.startedAt) assessmentDrafts[a.id]=draft;
  }
  const drafts = readCheckpoints(storage, lang);
  const training = drafts.length <= 1 ? {checkpoint:drafts[0] ?? null} : {checkpoints:drafts};
  return validateLearningState({...training,assessmentDrafts},lang,data);
}
export function writeLearningState(lang, state, storage=globalThis.localStorage) {
  for(const key of learningStateKeys(lang,storage)) storage.removeItem(key);
  replaceCheckpoints(storage, lang, state.checkpoints ?? (state.checkpoint ? [state.checkpoint] : []));
  for(const [id,draft] of Object.entries(state.assessmentDrafts)) storage.setItem(draftPrefix(lang)+id,JSON.stringify(draft));
}
export function assertNoPendingGeneration(storage=globalThis.localStorage) {
  for(const lang of ['de','en']) assert(storage.getItem(studyStorageKey('language-trainer-pending-generation-v1',lang))===null,'Finish or cancel pending AI generation before importing.');
}
export function captureRaw(keys,storage=globalThis.localStorage) { return new Map(keys.map(k=>[k,storage.getItem(k)])); }
export function restoreRaw(snapshot, keys, storage=globalThis.localStorage) {
  for(const k of new Set([...keys,...snapshot.keys()])) {
    const value=snapshot.get(k)??null; if(value===null) storage.removeItem(k); else storage.setItem(k,value);
  }
}

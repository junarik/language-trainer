import { validMedals } from './goldMastery.js';
import { validSvgIllustrationPhoto } from './svgIllustration.js';
import { ASSESSMENT_KEY, validAssessmentLibrary } from './assessments/model.js';
import { COURSE_LIBRARY_KEY, validCourseLibrary } from './lessons/curriculum.js';
import { LIBRARY_KEY, validLibrary } from './aiTestLibrary.js';
import { validSavedTest, validTestQueue, MISTAKE_PRACTICE_MODE } from './savedAITests.js';
import { STUDY_DATABASES as DATABASES, studyStorageKey as key } from "./studyLanguage.js";
import { uiText } from "../i18n/index.js";
import { isQuestionType, migrateStoredWords, combinationError } from './questionTypes.js';
import { readGlobalPreferences, validateGlobalPreferences, globalPreferenceKeys, writeGlobalPreferences, readLearningState, validateLearningState, learningStateKeys, writeLearningState, assertNoPendingGeneration, captureRaw, restoreRaw } from './backupLocalState.js';
// v2 adds portable browser state; existing v1 and legacy files remain readable.
export const BACKUP_VERSION = 2;
const FORMAT = 'language-trainer-data';
const STORES = ['dictionary', 'testHistory'];
const own = (o,k) => Object.hasOwn(o,k);
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = v => typeof v === 'string';
const text = v => str(v) && !!v.trim();
const strings = v => Array.isArray(v) && v.every(str);
const date = v => str(v) && Number.isFinite(Date.parse(v));
const optionalDate = v => v == null || date(v);
const integer = v => Number.isSafeInteger(v) && v >= 0;
const photo = v => validSvgIllustrationPhoto(v) || (str(v) && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v));
function fail(message) { throw new Error(message); }
function assert(condition, message) { if (!condition) fail(message); }
function languages(selection) {
  assert(['all','de','en'].includes(selection), uiText("Invalid language selection."));
  return selection === 'all' ? ['de','en'] : [selection];
}
function uniqueIds(items, label) {
  const ids = new Set();
  for (const item of items) {
    assert(obj(item) && text(item.id) && !ids.has(item.id), uiText("{0}: missing or duplicate ID.", label));
    ids.add(item.id);
  }
  return ids;
}
function validateAttemptResult(r, lang) {
  assert(date(r.startedAt) && date(r.finishedAt) && integer(r.durationMs) && integer(r.total) && integer(r.answered) && integer(r.correct) && r.correct <= r.answered && r.answered <= r.total && Array.isArray(r.answers) && r.answers.length === r.answered, uiText("{0}: corrupted test {1}.", lang, r.id));
  for (const a of r.answers) assert(obj(a) && text(a.term) && str(a.type) && str(a.prompt) && str(a.answer) && strings(a.accepted) && typeof a.ok === 'boolean' && (!a.photo || photo(a.photo)) && (a.photos === undefined || (Array.isArray(a.photos) && a.photos.length <= 6 && a.photos.every(photo))), uiText("{0}: corrupted answer in test {1}.", lang, r.id));
  assert(r.answers.filter(a=>a.ok).length === r.correct, uiText("{0}: correct answer count mismatch in test {1}.", lang, r.id));
}
function validateLanguage(d, lang) {
  assert(obj(d) && Array.isArray(d.words) && Array.isArray(d.testHistory), uiText("Missing data for {0}.", lang));
  assert(d.testLibrary === undefined || validLibrary(d.testLibrary,lang.toLowerCase()), uiText("Invalid saved test library."));
  assert(d.courseLibrary === undefined || validCourseLibrary(d.courseLibrary, lang.toLowerCase()), uiText("Invalid saved courses."));
  assert(d.assessmentLibrary === undefined || validAssessmentLibrary(d.assessmentLibrary, lang.toLowerCase()), uiText("Invalid saved assessments."));
  uniqueIds(d.words, uiText("{0}: words", lang));
  const terms = new Set();
  for (const w of d.words) {
    assert(text(w.term) && strings(w.tags) && Array.isArray(w.questions) && optionalDate(w.createdAt), uiText("{0}: invalid word {1}.", lang, w.id));
    assert(validMedals(w.medals), uiText("Invalid word medals."));
    assert(w.intendedMeaning === undefined || (text(w.intendedMeaning) && w.intendedMeaning.length <= 1000), uiText("Invalid intended meaning."));
    assert(w.extraInfo === undefined || str(w.extraInfo), uiText("{0}: invalid word forms for {1}.", lang, w.term));
    const term = w.term.trim().replace(/\s+/g,' ').toLowerCase();
    assert(!terms.has(term), uiText("{0}: duplicate word {1}.", lang, w.term));
    terms.add(term);
    for (const q of w.questions) {
      assert(obj(q) && text(q.type) && str(q.prompt) && strings(q.answers) && str(q.note) && (q.enabled === undefined || typeof q.enabled === 'boolean') && (q.distractors === undefined || strings(q.distractors)) && optionalDate(q.createdAt), uiText("{0}: invalid question for “{1}”.", lang, w.term));
      assert(q.correctAlternatives === undefined || strings(q.correctAlternatives), uiText("{0}: invalid correct alternatives for “{1}”.", lang, w.term));
      assert(q.type === 'photo' ? photo(q.photo) : !!q.prompt.trim(), uiText("{0}: missing text or photo for “{1}”.", lang, w.term));
      assert(!combinationError(q), uiText("{0}: invalid combination for “{1}”: {2}", lang, w.term, combinationError(q)));
      assert(!q.photo || photo(q.photo), uiText("{0}: invalid photo for “{1}”.", lang, w.term));
    }
  }
  const attemptIds = uniqueIds(d.testHistory, uiText("{0}: tests", lang));
  for (const r of d.testHistory) {
    // Historical AI records are not consumed by the ordinary statistics UI.
    if (r.mode === 'ai-c1') continue;
    validateAttemptResult(r, lang);
    if (r.mode === MISTAKE_PRACTICE_MODE) {
      assert(r.language === lang.toLowerCase() && r.savedTest === undefined && r.reviewRounds === undefined && validTestQueue(r.reviewQueue) && r.total === r.reviewQueue.length && r.answers.every((a,i) => a.term === r.reviewQueue[i].term && ['exact','alternative','wrong'].includes(a.verdict) && a.ok === (a.verdict !== 'wrong')), uiText("{0}: corrupted test {1}.", lang, r.id));
    }
    if (r.savedTest !== undefined) {
      assert(r.mode === 'ai-training' && validSavedTest(r.savedTest, lang.toLowerCase()) && typeof r.fullAttempt === 'boolean' &&
        (!r.fullAttempt || (r.total === r.savedTest.queue.length && r.answers.every((a,i) => a?.term === r.savedTest.queue[i].term))), uiText("{0}: invalid saved AI test {1}.", lang, r.id));
    }
    if (r.reviewRounds !== undefined) {
      assert(r.mode === 'ai-training' && r.fullAttempt === true && validSavedTest(r.savedTest, lang.toLowerCase()) && Array.isArray(r.reviewRounds), uiText("{0}: invalid mistake reviews for test {1}.", lang, r.id));
      for (const round of r.reviewRounds) {
        assert(obj(round) && text(round.id) && !attemptIds.has(round.id) && round.total > 0 && round.total <= r.total && round.reviewRounds === undefined, uiText("{0}: invalid mistake reviews for test {1}.", lang, r.id));
        attemptIds.add(round.id);
        validateAttemptResult(round, lang);
      }
    }
  }
  for (const w of d.words) {
    assert(Array.isArray(w.questions), uiText("{0}: missing questions for {1}.", lang, w.term));
    for (const q of w.questions) {
      assert(q && isQuestionType(q.type), uiText("{0}: unsupported type {1} for {2}.", lang, q?.type, w.term));
    }
  }
}
// Read either half of an older combined v2 backup through the corresponding panel.
function unwrapCombined(value, field) {
  if(value?.format !== 'language-trainer-full') return value;
  assert(value.version===2 && date(value.exportedAt) && obj(value.data) && obj(value.settings), 'Invalid old combined backup.');
  noSpecialKeys(value);
  return value[field];
}
export function validateBackup(data) {
  data=unwrapCombined(data,'data');
  const legacy = data?.format === 'language-trainer-backup' && [1,2,3].includes(data.version);
  assert(obj(data) && (legacy || (data.format === FORMAT && [1,2].includes(data.version))) && date(data.exportedAt) && obj(data.languages), uiText("A learning data file is required, not settings."));
  noSpecialKeys(data);
  const result = {};
  for (const lang of ['de','en']) {
    const d = data.languages[lang];
    validateLanguage(d,lang.toUpperCase());
    if (data.version === 2 && !legacy) {
      assert(d.testLibrary !== undefined && d.courseLibrary !== undefined && d.assessmentLibrary !== undefined, 'Incomplete learning backup.');
      validateLearningState(d.progress,lang,d);
    }
    // Legacy full backups may contain preferences. Never restore them here.
    result[lang] = {words:d.words,testHistory:d.testHistory,...(d.testLibrary === undefined ? {} : {testLibrary:d.testLibrary}), ...(d.courseLibrary === undefined ? {} : {courseLibrary:d.courseLibrary}), ...(d.assessmentLibrary === undefined ? {} : {assessmentLibrary:d.assessmentLibrary}), ...(!legacy && data.version===2 ? {progress:d.progress} : {})};
  }
  return {format:FORMAT,version:legacy?1:data.version,exportedAt:data.exportedAt,languages:result};
}
function openDatabase(name, createVersion = null) {
  return new Promise((resolve,reject) => {
    const request = createVersion === null ? indexedDB.open(name) : indexedDB.open(name,createVersion);
    let missing = false, blocked = false;
    request.onupgradeneeded = e => {
      if (createVersion === null || e.oldVersion !== 0 || blocked) {
        missing = createVersion === null && e.oldVersion === 0;
        request.transaction.abort(); return;
      }
      const db = request.result;
      db.createObjectStore('dictionary');
      db.createObjectStore('testHistory',{keyPath:'id'}).createIndex('finishedAt','finishedAt');
    };
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
    request.onerror = () => { if (missing && request.error?.name === 'AbortError') resolve(null); else reject(request.error || new Error(uiText("Could not open {0}.", name))); };
    request.onblocked = () => { blocked = true; reject(new Error(uiText("Close other trainer tabs ({0}).", name))); };
  });
}
function checkSchema(db) {
  const names = Array.from(db.objectStoreNames);
  assert([1, 3].includes(db.version) && STORES.every(n=>names.includes(n)) && names.every(n=>STORES.includes(n)), uiText("Unsupported structure of {0}.", db.name));
}
function readDatabase(db) {
  if (!db) return Promise.resolve({dictionary:undefined,testHistory:[]});
  checkSchema(db);
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORES,'readonly');
    const dictionary = tx.objectStore('dictionary').get('current');
    const library = tx.objectStore('dictionary').get(LIBRARY_KEY);
    const courses = tx.objectStore('dictionary').get(COURSE_LIBRARY_KEY);
    const assessments = tx.objectStore('dictionary').get(ASSESSMENT_KEY);
    const history = tx.objectStore('testHistory').getAll();
    tx.oncomplete = () => resolve({dictionary:dictionary.result,testHistory:history.result,testLibrary:library.result,courseLibrary:courses.result,assessmentLibrary:assessments.result});
    tx.onabort = () => reject(tx.error || new Error(uiText("Could not read {0}.", db.name)));
  });
}
function replaceDatabase(db, dictionary, records, library, courses, assessments) {
  checkSchema(db);
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORES,'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error(uiText("Write to {0} cancelled.", db.name)));
    try {
      const d = tx.objectStore('dictionary'), h = tx.objectStore('testHistory');
      if (dictionary === undefined) d.delete('current'); else d.put(dictionary,'current');
      if (library === undefined) d.delete(LIBRARY_KEY); else d.put(library,LIBRARY_KEY);
      if (courses === undefined) d.delete(COURSE_LIBRARY_KEY); else d.put(courses, COURSE_LIBRARY_KEY);
      if (assessments === undefined) d.delete(ASSESSMENT_KEY); else d.put(assessments, ASSESSMENT_KEY);
      h.clear();
      for (const record of records) h.add(record);
    } catch (error) { tx.abort(); reject(error); }
  });
}
function snapshotLanguage(lang, state) {
  if (state.dictionary !== undefined) assert(obj(state.dictionary) && Array.isArray(state.dictionary.words), uiText("Invalid dictionary {0}.", lang));
  const data = { words: migrateStoredWords(state.dictionary?.words ?? []).words, testHistory: state.testHistory, testLibrary: state.testLibrary ?? [], courseLibrary: state.courseLibrary ?? {version:1,courses:[]}, assessmentLibrary: state.assessmentLibrary ?? {version:1,assessments:[]} };
  return {...data,progress:readLearningState(lang,data)};
}
async function readLanguage(lang) {
  const db = await openDatabase(DATABASES[lang]);
  try { return snapshotLanguage(lang, await readDatabase(db)); }
  finally { db?.close(); }
}
function envelope(format, de, en) {
  return { format, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), languages: { de, en } };
}
export async function createBackup() {
  return validateBackup(envelope(FORMAT, await readLanguage('de'), await readLanguage('en')));
}
export function downloadBackup(backup, prefix = backup.format) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url;
  link.download = `${prefix}-${backup.exportedAt.replace(/[:.]/g, '-')}.json`;
  try { document.body.append(link); link.click(); }
  finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
}
export async function restoreBackup(data, selection, schemaVersion, beforeWrite = downloadBackup) {
  data = validateBackup(data);
  const selected = languages(selection);
  assertNoPendingGeneration();
  const localKeys = () => selected.flatMap(lang=>learningStateKeys(lang));
  const rawBefore=captureRaw(localKeys());
  let localTouched=false;
  assert([1, 3].includes(schemaVersion), uiText("Unknown app schema version."));
  const handles = new Map(), previous = new Map(), committed = [];
  try {
    const snapshot = {};
    for (const lang of ['de', 'en']) {
      const db = await openDatabase(DATABASES[lang]);
      handles.set(lang, db);
      const state = await readDatabase(db);
      snapshot[lang] = snapshotLanguage(lang, state);
      previous.set(lang, state);
    }
    const previousData=validateBackup(envelope(FORMAT,snapshot.de,snapshot.en));
    await beforeWrite(previousData,'language-trainer-data-before-import');
    for (const lang of selected) {
      if (!handles.get(lang)) handles.set(lang, await openDatabase(DATABASES[lang], schemaVersion));
      const d = data.languages[lang];
      await replaceDatabase(handles.get(lang), { words: d.words }, d.testHistory, d.testLibrary, d.courseLibrary ?? previous.get(lang).courseLibrary, d.assessmentLibrary ?? previous.get(lang).assessmentLibrary);
      committed.push(lang);
    }
    localTouched=true;
    // Old files did not contain drafts. Clear the replaced languages' caches
    // rather than resuming attempts against unrelated restored tests.
    for(const lang of selected) writeLearningState(lang,data.languages[lang].progress??{checkpoint:null,assessmentDrafts:{}});
  } catch (error) {
    const failures = [];
    if(localTouched) try { restoreRaw(rawBefore,localKeys()); } catch { failures.push('browser state'); }
    for (const lang of committed.reverse()) {
      const old = previous.get(lang);
      try { await replaceDatabase(handles.get(lang), old.dictionary, old.testHistory, old.testLibrary, old.courseLibrary, old.assessmentLibrary); }
      catch { failures.push(lang); }
    }
    if (failures.length) {
      const e = new Error(uiText("Could not roll back changes for {0}. Use the data-before-import backup.", failures.join(', ')));
      e.rollbackFailed = true; throw e;
    }
    throw error;
  } finally { for (const db of handles.values()) db?.close(); }
}

// A dictionary-only import never replaces history, saved tests, drafts or preferences.
const wordKey = term => term.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
export function mergeBackupWords(existing, incoming) {
  const ids=new Set(existing.map(w=>w.id));
  const terms=new Set(existing.map(w=>wordKey(w.term)));
  const words=[...existing];
  let added=0,skipped=0;
  for(const word of incoming) {
    const term=wordKey(word.term);
    if(terms.has(term)) { skipped++; continue; }
    let id=word.id;
    while(ids.has(id)) id+='-import';
    words.push(id===word.id?word:{...word,id});
    ids.add(id);terms.add(term);added++;
  }
  return {words,added,skipped};
}
function updateImportDictionary(db, update) {
  checkSchema(db);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['dictionary'], 'readwrite');
    const store = tx.objectStore('dictionary');
    const request = store.get('current');
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error || new Error(uiText("Write to {0} cancelled.",db.name)));
    request.onsuccess = () => {
      try {
        const current = request.result;
        assert(current === undefined || (obj(current) && Array.isArray(current.words)), uiText("Invalid dictionary {0}.", db.name));
        const change = update(current);
        result = change.result;
        if (change.dictionary === current) return;
        if (change.dictionary === undefined) store.delete('current');
        else store.put(change.dictionary, 'current');
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}
function appendDictionaryWords(db, incoming) {
  return updateImportDictionary(db, current => {
    const existing = current?.words ?? [];
    const {words, added, skipped} = mergeBackupWords(existing, incoming);
    return {
      dictionary: added ? {...current, words} : current,
      result: {added, skipped, imported:words.slice(existing.length), created:current === undefined}
    };
  });
}
function undoDictionaryAppend(db, {imported, created}) {
  const savedWords = new Map(imported.map(word => [word.id, JSON.stringify(word)]));
  return updateImportDictionary(db, current => {
    if (!current) return {dictionary:current};
    // Another tab may have edited an imported entry or added its own words.
    const words = current.words.filter(word => !savedWords.has(word.id) || savedWords.get(word.id) !== JSON.stringify(word));
    if (words.length === current.words.length) return {dictionary:current};
    if (created && words.length === 0 && Object.keys(current).length === 1) return {dictionary:undefined};
    return {dictionary:{...current, words}};
  });
}
export async function appendBackupWords(data,selection,schemaVersion,beforeWrite=downloadBackup) {
  data=validateBackup(data);
  const selected=languages(selection);
  assertNoPendingGeneration();
  assert([1,3].includes(schemaVersion),uiText("Unknown app schema version."));
  const handles=new Map(),committed=[];
  let added=0,skipped=0;
  try {
    const snapshot={};
    for(const lang of ['de','en']) {
      const db=await openDatabase(DATABASES[lang]);
      handles.set(lang,db);
      const state=await readDatabase(db);
      snapshot[lang]=snapshotLanguage(lang,state);
    }
    await beforeWrite(validateBackup(envelope(FORMAT,snapshot.de,snapshot.en)),'language-trainer-data-before-import');
    for(const lang of selected) {
      const incoming = data.languages[lang].words;
      if (!incoming.length) continue;
      if(!handles.get(lang))handles.set(lang,await openDatabase(DATABASES[lang],schemaVersion));
      const result = await appendDictionaryWords(handles.get(lang), incoming);
      added += result.added;
      skipped += result.skipped;
      if (result.added) committed.push({lang, result});
    }
    return {added,skipped};
  } catch(error) {
    const failures=[];
    for (const {lang, result} of committed.reverse()) {
      try { await undoDictionaryAppend(handles.get(lang), result); }
      catch { failures.push(lang); }
    }
    if(failures.length) {
      const e=new Error(uiText("Could not roll back changes for {0}. Use the data-before-import backup.",failures.join(', ')));
      e.rollbackFailed=true;throw e;
    }
    throw error;
  } finally { for(const db of handles.values())db?.close(); }
}

// Settings backups use readable JSON objects, not JSON strings inside JSON.
const SETTINGS_FORMAT = 'language-trainer-settings';
const SETTINGS_KEYS = Object.freeze({
  difficulty: 'language-trainer-difficulty-settings-v1',
  mechanics: 'language-trainer-mechanics-v1',
  audio: 'language-trainer-audio-settings-v1',
  workspace: 'language-trainer-workspace-v1'
});
function noSpecialKeys(value) {
  const stack = [value];
  while (stack.length) {
    const item = stack.pop();
    if (!item || typeof item !== 'object') continue;
    for (const k of Object.keys(item)) {
      assert(!['__proto__', 'constructor', 'prototype'].includes(k), uiText("Unsafe key in file."));
      if (item[k] && typeof item[k] === 'object') stack.push(item[k]);
    }
  }
}
function validateSettingGroup(group, value) {
  if (value === null) return;
  assert(obj(value), uiText("Invalid group {0}.", group));
  const bool = x => typeof x === 'boolean';
  const range = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
  const intRange = (x,a,b) => Number.isInteger(x) && range(x,a,b);
  const schemas = {
    difficulty: { auto: bool, adaptive: bool, typed: bool, typedRate: x=>x===25 || x===100, delay: bool, seconds: x=>intRange(x,1,30), types: x=>x===null || (obj(x) && Object.values(x).every(bool)), hiddenTypes: x=>strings(x) && new Set(x).size===x.length },
    mechanics: { choiceMin: x=>intRange(x,4,10), choiceMax: x=>intRange(x,4,10), tileMin: x=>intRange(x,1,3), tileMax: x=>intRange(x,1,3), tileExtras: x=>intRange(x,0,15) },
    audio: { answer: bool, celebration: bool, music: bool, effects: x=>range(x,0,100), volume: x=>range(x,0,100) },
    workspace: { creationDefaultsVersion: x=>x===2, count: x=>str(x) && (x==='' || (/^\d+$/.test(x) && range(Number(x),1,100))), creationPeriod: x=>['all','today','week','month'].includes(x), includeNewQuestions: bool, includeOldQuestions: bool, tags: strings, dictionaryTag: str, dictionarySearch: str, wordRankingSort: str, learnedSearch: str }
  };
  for (const [k,v] of Object.entries(value)) {
    assert(own(schemas[group], k) && schemas[group][k](v), uiText("Invalid setting {0}.{1}.", group, k));
  }
  if (group === 'mechanics') {
    assert((value.choiceMin ?? 5) <= (value.choiceMax ?? 8) && (value.tileMin ?? 2) <= (value.tileMax ?? 3), uiText("Minimum cannot exceed maximum."));
  }
}
function parseStored(raw, label) {
  if (raw === null) return null;
  assert(str(raw), uiText("Invalid value {0}.", label));
  try { return JSON.parse(raw); } catch { fail(uiText("Corrupted settings {0}.", label)); }
}
function readRawSettings(lang) {
  return Object.fromEntries(Object.entries(SETTINGS_KEYS).map(([group,base])=>[group,localStorage.getItem(key(base,lang))]));
}
function decodeSettings(raw) {
  return Object.fromEntries(Object.entries(raw).map(([group,value])=>[group,parseStored(value,group)]));
}
function writeRawSettings(lang, raw) {
  for (const [group,base] of Object.entries(SETTINGS_KEYS)) {
    if (!own(raw,group)) continue;
    if (raw[group] === null) localStorage.removeItem(key(base,lang));
    else localStorage.setItem(key(base,lang),raw[group]);
  }
}
export function createSettingsBackup() {
  return validateSettingsBackup({...envelope(SETTINGS_FORMAT,decodeSettings(readRawSettings('de')),decodeSettings(readRawSettings('en'))),global:readGlobalPreferences()});
}
export function validateSettingsBackup(data) {
  data=unwrapCombined(data,'settings');
  assert(obj(data) && obj(data.languages) && date(data.exportedAt), uiText("Invalid settings JSON."));
  const legacy = data.format === 'language-trainer-backup' && [1,2,3].includes(data.version);
  assert(legacy || (data.format === SETTINGS_FORMAT && [1,2].includes(data.version)), uiText("A settings file is required, not learning data."));
  noSpecialKeys(data);
  const result = {};
  for (const lang of ['de','en']) {
    const d = data.languages[lang];
    assert(obj(d), uiText("Missing settings for {0}.", lang.toUpperCase()));
    let groups = d;
    if (legacy) {
      assert(obj(d.settings), uiText("Old backup has no settings for {0}.", lang.toUpperCase()));
      groups = Object.fromEntries(Object.entries(SETTINGS_KEYS).filter(([,base])=>own(d.settings,base)).map(([group,base])=>[group,parseStored(d.settings[base],group)]));
    }
    noSpecialKeys(groups);
    assert(Object.keys(groups).length > 0, uiText("No settings groups for {0}.", lang.toUpperCase()));
    if(!legacy&&data.version===2) assert(Object.keys(SETTINGS_KEYS).every(group=>own(groups,group)), "Incomplete settings backup.");
    for (const [group,value] of Object.entries(groups)) {
      assert(own(SETTINGS_KEYS,group), uiText("Unknown group {0}.", group));
      validateSettingGroup(group,value);
    }
    result[lang] = groups;
  }
  const version=legacy?1:data.version;
  return {format: SETTINGS_FORMAT, version, exportedAt: data.exportedAt, languages: result,...(version===2?{global:validateGlobalPreferences(data.global)}:{})};
}
function settingsStorageKeys(selected) {
  return selected.flatMap(lang=>Object.values(SETTINGS_KEYS).map(base=>key(base,lang)));
}
function applySettings(data,selected,includeGlobal) {
  for(const lang of selected) {
    const raw=Object.fromEntries(Object.entries(data.languages[lang]).map(([group,value])=>[group,value===null?null:JSON.stringify(value)]));
    writeRawSettings(lang,raw);
  }
  if(includeGlobal&&data.global) writeGlobalPreferences(data.global);
}
export async function restoreSettingsBackup(data, selection, beforeWrite = downloadBackup) {
  data=validateSettingsBackup(data);
  assertNoPendingGeneration();
  const selected=languages(selection), includeGlobal=selection==='all'&&!!data.global;
  const keys=[...settingsStorageKeys(selected),...(includeGlobal?globalPreferenceKeys():[])];
  const previous=captureRaw(keys);
  await beforeWrite(createSettingsBackup(),'language-trainer-settings-before-import');
  try { applySettings(data,selected,includeGlobal); }
  catch(error) {
    try { restoreRaw(previous,keys); }
    catch { const e=new Error('Could not roll back preferences. Use the settings-before-import backup.'); e.rollbackFailed=true; throw e; }
    throw error;
  }
}

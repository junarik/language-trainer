// Full local backup, without Events. v1/v2 files are accepted for restoration.
export const BACKUP_VERSION = 3;
const FORMAT = 'language-trainer-backup';
const DATABASES = { de: 'LanguageTrainerDB', en: 'LanguageTrainerDB-EN' };
const STORES = ['dictionary', 'testHistory'];
const SETTINGS = ['language-trainer-workspace-v1', 'language-trainer-difficulty-settings-v1', 'language-trainer-audio-settings-v1', 'language-trainer-mechanics-v1'];
const own = (o,k) => Object.hasOwn(o,k);
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = v => typeof v === 'string';
const text = v => str(v) && !!v.trim();
const strings = v => Array.isArray(v) && v.every(str);
const date = v => str(v) && Number.isFinite(Date.parse(v));
const optionalDate = v => v == null || date(v);
const integer = v => Number.isSafeInteger(v) && v >= 0;
const photo = v => str(v) && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const key = (base, lang) => base + (lang === 'en' ? '-en' : '');
function fail(message) { throw new Error(message); }
function assert(condition, message) { if (!condition) fail(message); }
function languages(selection) {
  assert(['all','de','en'].includes(selection), 'Некоректний вибір мови.');
  return selection === 'all' ? ['de','en'] : [selection];
}
function readSettings(lang) {
  return Object.fromEntries(SETTINGS.map(k => [k, localStorage.getItem(key(k,lang))]));
}
function writeSettings(lang, data) {
  for (const k of SETTINGS) if (own(data,k)) {
    if (data[k] === null) localStorage.removeItem(key(k,lang));
    else localStorage.setItem(key(k,lang),data[k]);
  }
}
function validateSettings(settings, lang) {
  assert(obj(settings), `Некоректні налаштування ${lang}.`);
  for (const k of Object.keys(settings)) {
    assert(SETTINGS.includes(k), `Невідомий ключ налаштувань ${lang}.`);
    const v = settings[k];
    if (v !== null) {
      assert(str(v), `Некоректне значення налаштувань ${lang}.`);
      let p;
      try { p = JSON.parse(v); } catch { fail(`Пошкоджені налаштування ${lang}.`); }
      assert(obj(p), `Некоректні налаштування ${lang}.`);
      if (k.includes('difficulty') && own(p,'types')) assert(p.types === null || (obj(p.types) && Object.values(p.types).every(x=>typeof x==='boolean')), `Некоректні типи налаштувань ${lang}.`);
      if (k.includes('workspace') && own(p,'tags')) assert(strings(p.tags), `Некоректні теги налаштувань ${lang}.`);
    }
  }
}
function uniqueIds(items, label) {
  const ids = new Set();
  for (const item of items) {
    assert(obj(item) && text(item.id) && !ids.has(item.id), `${label}: відсутній або повторний ID.`);
    ids.add(item.id);
  }
  return ids;
}
function validateLanguage(d, lang, version) {
  assert(obj(d) && Array.isArray(d.words) && Array.isArray(d.types) && Array.isArray(d.testHistory), `Відсутні дані ${lang}.`);
  uniqueIds(d.words, `${lang}: слова`);
  const typeIds = uniqueIds(d.types, `${lang}: типи`);
  for (const t of d.types) assert(text(t.label) && str(t.instruction) && (t.difficulty === undefined || ['easy','hard'].includes(t.difficulty)), `${lang}: некоректний тип ${t.id}.`);
  const terms = new Set();
  for (const w of d.words) {
    assert(text(w.term) && strings(w.tags) && Array.isArray(w.questions) && optionalDate(w.createdAt), `${lang}: некоректне слово ${w.id}.`);
    const term = w.term.trim().replace(/\s+/g,' ').toLowerCase();
    assert(!terms.has(term), `${lang}: повторне слово ${w.term}.`);
    terms.add(term);
    for (const q of w.questions) {
      assert(obj(q) && text(q.type) && str(q.prompt) && strings(q.answers) && str(q.note) && (q.enabled === undefined || typeof q.enabled === 'boolean') && (q.distractors === undefined || strings(q.distractors)) && optionalDate(q.createdAt), `${lang}: некоректне запитання «${w.term}».`);
      assert(typeIds.has(q.type) || ['definition','gap','photo','similar_meaning','similar_spelling','grammar','multi_context','reconstruct','recall'].includes(q.type), `${lang}: невідомий тип ${q.type}.`);
      assert(q.type === 'photo' ? photo(q.photo) : !!q.prompt.trim(), `${lang}: відсутній текст або фото «${w.term}».`);
      assert(!q.photo || photo(q.photo), `${lang}: некоректне фото «${w.term}».`);
    }
  }
  uniqueIds(d.testHistory, `${lang}: тести`);
  for (const r of d.testHistory) {
    // Historical AI records are not consumed by the ordinary statistics UI.
    if (r.mode === 'ai-c1') continue;
    assert(date(r.startedAt) && date(r.finishedAt) && integer(r.durationMs) && integer(r.total) && integer(r.answered) && integer(r.correct) && r.correct <= r.answered && r.answered <= r.total && Array.isArray(r.answers) && r.answers.length === r.answered, `${lang}: пошкоджений тест ${r.id}.`);
    for (const a of r.answers) assert(obj(a) && text(a.term) && str(a.type) && str(a.prompt) && str(a.answer) && strings(a.accepted) && typeof a.ok === 'boolean' && (!a.photo || photo(a.photo)), `${lang}: пошкоджена відповідь у тесті ${r.id}.`);
    assert(r.answers.filter(a=>a.ok).length === r.correct, `${lang}: не збігається кількість правильних відповідей у тесті ${r.id}.`);
  }
  if (version === 3) validateSettings(d.settings,lang);
}
export function validateBackup(data) {
  assert(obj(data) && data.format === FORMAT && [1,2,3].includes(data.version) && date(data.exportedAt) && obj(data.languages), 'Потрібна повна резервна копія Language Trainer (JSON v1–v3).');
  // Avoid special property names being passed to legacy object consumers.
  const stack = [data];
  while (stack.length) {
    const item = stack.pop();
    if (!item || typeof item !== 'object') continue;
    for (const k of Object.keys(item)) {
      assert(!['__proto__','constructor','prototype'].includes(k), 'Небезпечний ключ у файлі.');
      if (item[k] && typeof item[k] === 'object') stack.push(item[k]);
    }
  }
  for (const lang of ['de','en']) validateLanguage(data.languages[lang], lang.toUpperCase(), data.version);
  return data;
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
      // Do not create Events in the post-removal schema. Older app versions
      // still require the store; leave it empty if the database is new.
      if (createVersion === 2) db.createObjectStore('events',{keyPath:'id'});
    };
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
    request.onerror = () => { if (missing && request.error?.name === 'AbortError') resolve(null); else reject(request.error || new Error(`Не вдалося відкрити ${name}.`)); };
    request.onblocked = () => { blocked = true; reject(new Error(`Закрий інші вкладки тренажера (${name}).`)); };
  });
}
function checkSchema(db) {
  const names = Array.from(db.objectStoreNames);
  assert([1,2,3].includes(db.version) && STORES.every(n=>names.includes(n)) && names.every(n=>STORES.includes(n) || (n==='events' && db.version<3)), `Непідтримувана структура ${db.name}.`);
}
function readDatabase(db) {
  if (!db) return Promise.resolve({dictionary:undefined,testHistory:[]});
  checkSchema(db);
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORES,'readonly');
    const dictionary = tx.objectStore('dictionary').get('current');
    const history = tx.objectStore('testHistory').getAll();
    tx.oncomplete = () => resolve({dictionary:dictionary.result,testHistory:history.result});
    tx.onabort = () => reject(tx.error || new Error(`Не вдалося прочитати ${db.name}.`));
  });
}
function replaceDatabase(db, dictionary, records) {
  checkSchema(db);
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORES,'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error(`Запис у ${db.name} скасовано.`));
    try {
      const d = tx.objectStore('dictionary'), h = tx.objectStore('testHistory');
      if (dictionary === undefined) d.delete('current'); else d.put(dictionary,'current');
      h.clear();
      for (const record of records) h.add(record);
    } catch (error) { tx.abort(); reject(error); }
  });
}
function snapshotLanguage(lang, db, state) {
  if (lang === 'de' && !state.dictionary && ['language-trainer-words-v1','language-trainer-words-v1-custom-types-v1'].some(k=>localStorage.getItem(k)!==null)) fail('Спочатку відкрий DE, щоб перенести старий словник.');
  if (state.dictionary !== undefined) assert(obj(state.dictionary) && Array.isArray(state.dictionary.words) && Array.isArray(state.dictionary.types), `Некоректний словник ${lang}.`);
  return {databaseVersion:db?.version ?? null,words:state.dictionary?.words ?? [],types:state.dictionary?.types ?? [],testHistory:state.testHistory,settings:readSettings(lang)};
}
async function readLanguage(lang) {
  const db = await openDatabase(DATABASES[lang]);
  try { return snapshotLanguage(lang,db,await readDatabase(db)); }
  finally { db?.close(); }
}
function makeBackup(de,en) {
  const hash = location.hash.toLowerCase();
  return {format:FORMAT,version:BACKUP_VERSION,exportedAt:new Date().toISOString(),activeLanguage:hash==='#en'||hash==='#de'?hash.slice(1):localStorage.getItem('language-trainer-active-language-v1')==='en'?'en':'de',languages:{de,en}};
}
export async function createBackup() {
  return makeBackup(await readLanguage('de'),await readLanguage('en'));
}
export function downloadBackup(backup, prefix='language-trainer-backup') {
  const blob = new Blob([JSON.stringify(backup)],{type:'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url;
  link.download = `${prefix}-${backup.exportedAt.replace(/[:.]/g,'-')}.json`;
  try { document.body.append(link); link.click(); }
  finally { link.remove(); setTimeout(()=>URL.revokeObjectURL(url),30000); }
}
export async function restoreBackup(data, selection, schemaVersion, beforeWrite=downloadBackup) {
  validateBackup(data);
  const selected = languages(selection);
  assert([2,3].includes(schemaVersion), 'Невідома версія схеми програми.');
  const handles = new Map(), previous = new Map(), committed = [], settingsTouched = [];
  try {
    // Preflight both databases before any writes; keep raw snapshots for rollback.
    const snapshot = {};
    for (const lang of ['de','en']) {
      const db = await openDatabase(DATABASES[lang]);
      handles.set(lang,db);
      const state = await readDatabase(db);
      snapshot[lang] = snapshotLanguage(lang,db,state);
      previous.set(lang,{...state,settings:snapshot[lang].settings});
      if (db && db.version > schemaVersion) fail('База новіша за програму. Онови програму.');
    }
    await beforeWrite(makeBackup(snapshot.de,snapshot.en),'language-trainer-before-import');
    for (const lang of selected) {
      if (!handles.get(lang)) handles.set(lang,await openDatabase(DATABASES[lang],schemaVersion));
      const d = data.languages[lang];
      await replaceDatabase(handles.get(lang),{words:d.words,types:d.types},d.testHistory);
      committed.push(lang);
    }
    if (data.version === 3) for (const lang of selected) {
      settingsTouched.push(lang); writeSettings(lang,data.languages[lang].settings);
    }
  } catch (error) {
    const failures = [];
    for (const lang of settingsTouched.reverse()) {
      try { writeSettings(lang,previous.get(lang).settings); } catch { failures.push(lang+' (налаштування)'); }
    }
    for (const lang of committed.reverse()) {
      const old = previous.get(lang);
      try { await replaceDatabase(handles.get(lang),old.dictionary,old.testHistory); } catch { failures.push(lang+' (база)'); }
    }
    if (failures.length) {
      const e = new Error(`Не вдалося повністю відкотити зміни: ${failures.join(', ')}. Використай резервну копію before-import.`);
      e.rollbackFailed = true; throw e;
    }
    throw error;
  } finally { for (const db of handles.values()) db?.close(); }
}

'use strict';
// Run from the project root. Only source files are edited by this installer.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const registry = `// The only source of truth for supported question types.
export function getQuestionTypes(isEn = false) {
  const types = Object.assign(Object.create(null), {
    definition: {
      label: 'Пояснення слова',
      instruction: 'Обери слово, яке підпадає під пояснення.',
      placeholder: isEn ? 'to successfully deal with a problem or difficulty' : 'einen Fehler oder ein Problem beseitigen',
      difficulty: 'hard'
    },
    photo: {
      label: 'Фото → слово або вираз',
      instruction: 'Обери слово або вираз, який відповідає зображенню.',
      placeholder: 'Необов’язкова підказка або контекст…',
      difficulty: 'easy'
    },
    gap: {
      label: 'Пропущене слово',
      instruction: 'Обери слово або вираз, який підходить до пропуску.',
      placeholder: isEn ? 'She managed to ___ her fear.' : 'Wir müssen den Fehler ___.',
      difficulty: 'easy'
    }
  });
  for (const type of Object.values(types)) Object.freeze(type);
  return Object.freeze(types);
}
const supported = getQuestionTypes();
export const isQuestionType = id => Object.hasOwn(supported, id);

// Compatibility only: preserve old questions without recreating their types.
// Unknown old questions are disabled for review, not deleted.
export function migrateStoredWords(words) {
  if (!Array.isArray(words)) throw new Error('Некоректний словник.');
  let changed = false;
  const next = words.map(w => {
    if (!w || !Array.isArray(w.questions)) throw new Error('Некоректні запитання у словнику.');
    let wordChanged = false;
    const questions = w.questions.map(q => {
      if (!q || typeof q !== 'object') throw new Error('Некоректне запитання.');
      if (isQuestionType(q.type)) return q;
      if (typeof q.prompt !== 'string' || !Array.isArray(q.answers)) throw new Error('Старе запитання потребує ручного відновлення: ' + w.term);
      const photo = typeof q.photo === 'string' && /^data:image\\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(q.photo);
      if (!photo && !q.prompt.trim()) throw new Error('Старе запитання не має тексту або фото: ' + w.term);
      const type = photo ? 'photo' : q.prompt.includes('___') ? 'gap' : 'definition';
      changed = wordChanged = true;
      return { ...q, type, enabled: false };
    });
    return wordChanged ? { ...w, questions } : w;
  });
  return { words: changed ? next : words, changed };
}
`;
function once(s, re, replacement, name) {
  const flags = re.flags.includes('g') ? re.flags : re.flags+'g';
  const n = [...s.matchAll(new RegExp(re.source, flags))].length;
  if (n !== 1) throw Error(`${name}: очікується 1 збіг, знайдено ${n}. Файли не змінено.`);
  return s.replace(re, replacement);
}
function patchEngine(s) {
  const r = (re, replacement, name) => s = once(s,re,replacement,name);
  r(/^\$\('typeInstruction'\)\.placeholder\s*=\s*IS_EN\s*\?[^\n]*\n\s*:[^\n]*\n/m,'','type instruction initialization');
  r(/const TYPES = Object\.assign\(Object\.create\(null\), \{[\s\S]*?^\}\)\s*\nconst TYPE_KEY[^\n]*\n[\s\S]*?(?=const questionMechanic)/m,
    `const TYPES = window.languageTrainerQuestionTypes.getQuestionTypes(IS_EN)\nconst difficultyOf = type => TYPES[type]?.difficulty || 'easy'\n`,'fixed registry');
  r(/const DEFAULT_TYPES = [\s\S]*?(?=const examples =)/,
    `function availableTypes () { return Object.entries(TYPES) }\nfunction defaultType () { return 'definition' }\n`,'remove type loading and persistence');
  r(/function migrateRemovedQuestion\s*\(q, term\)\s*\{[\s\S]*?(?=function cleanQuestion)/,
    `function migrateRemovedQuestion (q, term) {\n  if (!q) return q\n  return window.languageTrainerQuestionTypes.migrateStoredWords([{ term, questions: [q] }]).words[0].questions[0]\n}\n`,'old question migration');
  r(/store\.put\(\{\s*words:\s*next,\s*types:\s*serializeTypes\(\)\s*\},\s*'current'\)/,"store.put({ words: next }, 'current')",'dictionary write');
  r(/if \(state !== undefined\) \{\n[\s\S]*?(?=  testHistory = await dbOperation\('testHistory')/,
    `if (state !== undefined) {\n    const migrated = window.languageTrainerQuestionTypes.migrateStoredWords(state.words)\n    words = migrated.words\n    if (migrated.changed || Object.hasOwn(state, 'types')) await writeDictionary()\n    if (migrated.changed) {\n      $('storageWarning').textContent = 'Старі типи прибрано. Перенесені запитання вимкнено до перевірки у словнику.'\n      $('storageWarning').hidden = false\n    }\n  } else {\n    words = []\n    await writeDictionary()\n  }\n`,'dictionary read');
  r(/\/\/ The answer-choice mechanism is shared by every built-in and user-defined type\.[\s\S]*?(?=\/\/ Offline ranking)/,
    `// The answer-choice mechanism is shared by the supported question types.\nfunction dictionaryCandidates (word, type) {\n  if (explicitType(type)) {\n    const same = uniqueOptions((word.questions || []).filter(q => q.type === type).flatMap(q => q.answers || []))\n    if (same.length) return same\n  }\n  return uniqueOptions([word.term])\n}\n`,'remove custom answer candidates');
  r(/function choiceInstruction\s*\(type\)\s*\{[\s\S]*?(?=const iconPaths)/,
    `function choiceInstruction (type) { return TYPES[type].instruction }\n`,'fixed instructions');
  // Use only the three built-in icons; retain the generic fallback for future code-defined types.
  s = s.replace(/function typeIcon\s*\(type\)\s*\{[\s\S]*?(?=function explicitType)/, `function typeIcon (type) {\n  const el = element('span', '', 'type-icon icon')\n  el.setAttribute('aria-hidden', 'true')\n  el.append(icon(Object.hasOwn(iconPaths, type) ? type : 'definition'))\n  return el\n}\n`);
  s = s.replace(/^[ \t]*custom: [^\n]*\n/m, '');
  // Archive/restore icons were only used in the removed type manager.
  if (!/['"](?:archive|restore)['"]/.test(s)) s = s.replace(/^[ \t]*archive:\s*\n[ \t]*'[^\n]*\n[ \t]*restore: '[^\n]*\n/m, '');
  r(/function explicitType\s*\(type\)\s*\{[\s\S]*?(?=function fillTypes)/,
    `function explicitType (type) { return TYPES[type]?.explicitAnswer === true }\n`,'answer requirements from code');
  r(/Нічого не знайдено\. Створити новий тип можна кнопкою \+\./,'Нічого не знайдено.','picker empty label');
  r(/draftTags = \[\],\s*typeTarget = null,\s*typeEditing = null/,'draftTags = []','editor type state');
  r(/const typeBadge = makeButton\([\s\S]*?(?=  box\.append\(typeLine\))/,
    `const typeBadge = element('span', '', 'type-static-badge')\n  typeLine.append(typeBadge, makeTypePicker(select))\n`,'remove add and edit buttons');
  r(/\(Object\.hasOwn\(reverseTranslations, type\)\s*\?[^\n]*\n\s*:\s*'Решту добере словник, спочатку за спільними тегами\.'\)/,
    "'Решту добере словник, спочатку за спільними тегами.'",'distractor hint');
  r(/typeBadge\.title = 'Редагувати тип: ' \+ TYPES\[type\]\.label\s*\n\s*typeBadge\.setAttribute\('aria-label', typeBadge\.title\)/,
    'typeBadge.title = TYPES[type].label','static badge label');
  r(/function typeUsage\s*\(id\)\s*\{[\s\S]*?(?=\$\('wordForm'\)\.addEventListener\('submit')/,
    '', 'remove type manager and handlers');
  r(/if\s*\(\s*t\.deleted \|\|\s*\(t\.archived && !typeUsage\(key\)\) \|\|\s*difficultyOf\(key\) !== level\s*\)/,
    'if (difficultyOf(key) !== level)','fixed type filters');
  r(/types\]\.some\(type => TYPES\[type\] && !TYPES\[type\]\.deleted\)/,
    'types].some(type => Object.hasOwn(TYPES, type))','automatic mechanics availability');
  r(/\? \(TYPES\[q\.type\]\.user \|\| q\.type === 'custom'\s*\? TYPES\[q\.type\]\.instruction \+ ' · '\s*:\s*''\) \+\s*\{/,'? {','automatic instructions');
  r(/\/\/ Import only dictionary export v1\. Keep the existing words and type settings\./,'// Import dictionary v1. Only types defined in the program are accepted.','import comment');
  r(/function prepareDictionaryImport\s*\(data, currentWords, currentTypes, language\)/,'function prepareDictionaryImport (data, currentWords, language)','import signature');
  r(/!Array\.isArray\(data\.words\) \|\| !Array\.isArray\(data\.types\)/,'!Array.isArray(data.words)','import shape');
  r(/^\s*const newTypes = Object\.create\(null\)\n/m,'\n','import type collection');
  r(/      if \(!Object\.hasOwn\(currentTypes, q\.type\)[\s\S]*?(?=\n    \}\n    \/\/ Retain every exported field)/,
    "      if (!Object.hasOwn(TYPES, q.type)) fail(`Непідтримуваний тип «${q.type}» у слові «${term}».`)\n      if (explicitType(q.type) && !q.answers.length) fail(`Для типу «${q.type}» потрібна явна відповідь.`)", 'import type validation');
  r(/return \{ next, newTypes, skipped, added:/,'return { next, skipped, added:','import result');
  r(/^\s*const addedTypeIds = \[\]\n/m,'\n','import temporary types');
  r(/prepareDictionaryImport\(data, words, TYPES, LANGUAGE\)/,'prepareDictionaryImport(data, words, LANGUAGE)','import call');
  r(/`Нових типів: \$\{Object\.keys\(result\.newTypes\)\.length\}\. Наявні записи не замінюються\.`/,'`Наявні записи не замінюються.`','import confirmation');
  r(/      for \(const \[id, type\] of Object\.entries\(result\.newTypes\)\) \{[\s\S]*?^      \}\n/m,'','import type mutation');
  r(/refreshTypes\(\)/,'render()','refresh dictionary');
  r(/^\s*for \(const id of addedTypeIds\) delete TYPES\[id\]\n/m,'\n','import type rollback');
  if (/\b(?:loadTypes|serializeTypes|persistTypes|typeUsage|openTypeForm|refreshTypes|RETIRED_TYPES|typeTarget|typeEditing|newTypes|addedTypeIds|reverseTranslations|manageTypes|typeManager|typeDialog)\b|TYPES\[[^\]]+\]\s*=(?!=)|TYPES\[[^\]]+\]\??\.user/.test(s)) throw Error('Знайдено залишковий код керування типами в script.js. Файли не змінено.');
  new vm.Script(s); return s;
}
function patchBackup(s) {
  if (!/const FORMAT\s*=\s*'language-trainer-data'/.test(s) || !s.includes('validateSettingsBackup')) throw Error('Спочатку застосуй separate-data-settings.cjs. Очікується розділений експорт.');
  const r = (re,v,name)=>s=once(s,re,v,name);
  r(/Array\.isArray\(d\.words\)\s*&&\s*Array\.isArray\(d\.types\)/,'Array.isArray(d.words)','backup language shape');
  // Retain every existing word/history validation, removing only the saved type definitions.
  r(/^[ \t]*(?:const typeIds = )?uniqueIds\(d\.types,[^\n]*\);?\n/m,'','backup type ids');
  s=s.replace(/^[ \t]*for \(const t of d\.types\)[^\n]*\n/m,'');
  // Some releases also validate question ids against exported type declarations.
  s=s.replace(/^[ \t]*assert\(typeIds\.has\(q\.type\)[^\n]*\n/m,'');
  r(/function validateLanguage\(d, lang\) \{[\s\S]*?(?=\n\})/,m=>m+`\n  for (const w of d.words) {\n    assert(Array.isArray(w.questions), \`\${lang}: відсутні запитання слова \${w.term}.\`);\n    for (const q of w.questions) {\n      assert(q && isQuestionType(q.type), \`\${lang}: непідтримуваний тип \${q?.type} у слові \${w.term}.\`);\n    }\n  }`,'backup supported question types');
  r(/words:\s*d\.words,\s*types:\s*d\.types,\s*testHistory:/,'words:d.words,testHistory:','backup normalized data');
  r(/Array\.isArray\(state\.dictionary\.words\)\s*&&\s*Array\.isArray\(state\.dictionary\.types\)/,'Array.isArray(state.dictionary.words)','stored dictionary shape');
  r(/words:\s*state\.dictionary\?\.words\s*\?\?\s*\[\],\s*types:\s*state\.dictionary\?\.types\s*\?\?\s*\[\],/,'words: migrateStoredWords(state.dictionary?.words ?? []).words,','backup snapshot');
  r(/\{\s*words:\s*d\.words,\s*types:\s*d\.types\s*\}/,'{ words: d.words }','backup write');
  if (/\btypeIds\b|\bd\.types\b|dictionary\?*\.types\b/.test(s)) throw Error('Невідома залежність від типів у backup.js.');
  return "import { isQuestionType, migrateStoredWords } from './questionTypes.js';\n"+s;
}
function patchExport(s) {
  s=once(s,/!Array\.isArray\(state\?\.words\)\s*\|\|\s*!Array\.isArray\(state\?\.types\)/,'!Array.isArray(state?.words)','dictionary export shape');
  s=once(s,/^\s*words: state\.words,\s*\n\s*types: state\.types,?\s*\n/m,'\n      words: migrateStoredWords(state.words).words,\n','dictionary export payload');
  return "import { migrateStoredWords } from './questionTypes.js';\n"+s;
}
function patchCSS(s) {
  // Keep the dropdown's styles; remove only management-specific selectors.
  s=s.replace(/\.type-picker-toggle:hover,\s*\.type-manage-trigger:hover\s*\{/g,'.type-picker-toggle:hover {');
  s=s.replace(/\.type-icon,\s*\.type-manage-trigger\s*\{/g,'.type-icon {');
  const exclusive=/^(?:[ \t]*)(?:\.type-manage-trigger|#manageTypes|#typeManager|#typeDialog|\.manager-(?:head|tools|row|info)|#managerList|#managerStatus|#typeStatus)[^{}]*\{[^{}]*\}[ \t]*(?:\r?\n|$)/gm;
  // The stylesheet's declarations in these selectors are flat, including inside media queries.
  s=s.replace(exclusive,'');
  s=s.replace(/\/\* Question type management \*\//,'/* Question type picker */');
  s=s.replace(/@media\s*\([^{}]+\)\s*\{\s*\}/g,'');
  if (/\.type-manage-trigger|#manageTypes|#typeManager|#typeDialog|\.manager-(?:head|tools|row|info)|#managerList|#managerStatus|#typeStatus/.test(s)) throw Error('Знайдено невідому залежність у CSS.');
  return s+'\n/* Non-interactive type icon in the editor. */\n.type-static-badge { display: inline-flex; flex: none; align-items: center; }\n';
}
function plan(root) {
  const edits = new Map(), removals=[];
  const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
  const engine='public/legacy/script.js', backup='src/services/backup.js', ui='src/components/DataManagement.jsx';
  const newFile='src/services/questionTypes.js';
  if(fs.existsSync(path.join(root,newFile))) throw Error('questionTypes.js уже існує. Патч не перезаписує його.');
  edits.set(engine,patchEngine(read(engine)));
  edits.set(backup,patchBackup(read(backup)));
  edits.set('src/services/dictionaryExport.js',patchExport(read('src/services/dictionaryExport.js')));
  const loader='src/loadLegacy.js';
  edits.set(loader,once(read(loader),/export function loadLegacy\s*\(\)\s*\{/,
    'export function loadLegacy() {\n  window.languageTrainerQuestionTypes = Object.freeze({ getQuestionTypes, migrateStoredWords });','loader')
    .replace(/^/,"import { getQuestionTypes, migrateStoredWords } from './services/questionTypes.js';\n"));
  let app=read('src/App.jsx');
  for(const name of ['TypeDialog','TypeManager']) {
    app=once(app,new RegExp(`^\\s*import ${name} from [^\\n]+\\n`,'m'),'\n',name+' import');
    app=once(app,new RegExp(`^[ \\t]*<${name}\\s*\\/>[ \\t]*\\n`,'m'),'',name+' JSX');
    const f=`src/components/${name}.jsx`;
    if(!fs.existsSync(path.join(root,f))) throw Error('Не знайдено '+f);
    removals.push(f);
  }
  edits.set('src/App.jsx',app);
  edits.set('src/pages/Dictionary.jsx',once(read('src/pages/Dictionary.jsx'),/^[ \t]*<button\s+type=['"]button['"]\s+id=['"]manageTypes['"]>[^]*?<\/button>[ \t]*\n/m,'','manage types button'));
  edits.set(ui,read(ui).replace(/, власні типи/g,''));
  edits.set('src/styles.css',patchCSS(read('src/styles.css')));
  if (fs.existsSync(path.join(root,'README.md'))) {
    const old = read('README.md');
    const updated = old.replace(/^.*TypeManager\.jsx.*TypeDialog\.jsx.*$/m, '| `src/services/questionTypes.js` | Стандартні типи запитань, визначені в коді |');
    if (updated !== old) edits.set('README.md',updated);
  }
  edits.set(newFile,registry);
  return {edits,removals};
}
// Visibility is a preference, never a modification of the immutable type registry.
function patchVisibilityEngine(s) {
  if (s.includes('const hiddenQuestionTypes = new Set()')) throw Error('Приховування типів уже встановлено.');
  const r=(re,v,name)=>s=once(s,re,v,name);
  r(/function availableTypes\s*\(\)\s*\{ return Object\.entries\(TYPES\) \}\s*\nfunction defaultType\s*\(\)\s*\{ return 'definition' \}/,
`const hiddenQuestionTypes = new Set()
function normalizeHiddenTypes(ids) {
  const hidden = [...new Set(Array.isArray(ids) ? ids.filter(id => Object.hasOwn(TYPES, id)) : [])]
  // The editor always needs at least one selectable type.
  return hidden.length === Object.keys(TYPES).length ? hidden.slice(1) : hidden
}
function availableTypes(selected) {
  return Object.entries(TYPES).filter(([id]) => id === selected || !hiddenQuestionTypes.has(id))
}
function defaultType() { return availableTypes()[0][0] }`, 'visible type registry');
  r(/if \(difficultyOf\(key\) !== level\)/, 'if (hiddenQuestionTypes.has(key) || difficultyOf(key) !== level)', 'test filter visibility');
  r(/\.map\(x => x\.value\)\n  \)\n\}\nfunction difficultyOptionsAvailable/, '.map(x => x.value).filter(id => !hiddenQuestionTypes.has(id))\n  )\n}\nfunction difficultyOptionsAvailable', 'active test types');
  r(/savedTypeSelection = Object\.fromEntries\(\s*\[\.\.\.\$\('typeFilters'\)\.querySelectorAll\('input'\)\]\.map\(i => \[\s*i\.value,\s*i\.checked\s*\]\)\s*\)/,
`const current = new Map([...$('typeFilters').querySelectorAll('input')].map(i => [i.value, i.checked]))
  savedTypeSelection = Object.fromEntries(Object.keys(TYPES).map(id => [id, current.get(id) ?? savedTypeSelection?.[id] ?? true]))`, 'preserve selections of hidden types');
  r(/types: savedTypeSelection,/, 'types: savedTypeSelection,\n        hiddenTypes: [...hiddenQuestionTypes],', 'save visibility');
  r(/(function saveDifficultySettings\s*\(\)\s*\{[\s\S]*?)\} catch \{\}\n\}/, '$1  return true\n  } catch { return false }\n}', 'report save errors');
  r(/if \(settings\) \{\s*\n\s*if \(settings\.types/, 'if (settings) {\n      for (const id of normalizeHiddenTypes(settings.hiddenTypes)) hiddenQuestionTypes.add(id)\n      if (settings.types', 'restore visibility');
  r(/^restoreDifficultySettings\(\)[ \t]*$/m, `restoreDifficultySettings()
function syncQuestionTypeVisibility() {
  for (const input of $('questionTypeVisibility').querySelectorAll('input'))
    input.checked = !hiddenQuestionTypes.has(input.value)
}
function initQuestionTypeVisibility() {
  const root = $('questionTypeVisibility')
  for (const [id, type] of Object.entries(TYPES)) {
    const label = element('label', '', 'sound-toggle')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.value = id
    label.append(input, typeIcon(id), document.createTextNode(type.label))
    root.append(label)
    input.addEventListener('change', () => {
      const status = $('questionTypeVisibilityStatus')
      if (writeBusy || startedAt !== null || pendingResult || hasDraft()) {
        syncQuestionTypeVisibility()
        status.textContent = 'Заверши тест і збережи або скасуй чернетку слова.'
        return
      }
      if (!input.checked && availableTypes().length <= 1) {
        syncQuestionTypeVisibility()
        status.textContent = 'Залиш хоча б один видимий тип запитань.'
        return
      }
      const wasHidden = hiddenQuestionTypes.has(id)
      if (input.checked) hiddenQuestionTypes.delete(id)
      else hiddenQuestionTypes.add(id)
      if (!saveDifficultySettings()) {
        if (wasHidden) hiddenQuestionTypes.add(id)
        else hiddenQuestionTypes.delete(id)
        syncQuestionTypeVisibility()
        status.textContent = 'Не вдалося зберегти налаштування.'
        return
      }
      drawTypeFilters()
      resetForm() // hasDraft() was checked above; no user content is discarded.
      render()
      syncQuestionTypeVisibility()
      status.textContent = input.checked ? 'Тип знову доступний.' : 'Тип приховано. Збережені запитання та історія не змінені.'
    })
  }
  syncQuestionTypeVisibility()
}
initQuestionTypeVisibility()`, 'visibility controls');
  r(/(for \(const i of \$\('typeFilters'\)\.querySelectorAll\('input\[type=checkbox\]'\)\) i\.checked = true)/,
`hiddenQuestionTypes.clear()
    drawTypeFilters()
    syncQuestionTypeVisibility()
    for (const box of editors()) {
      const select = box.querySelector('.q-type')
      fillTypes(select, select.value)
    }
    $('questionTypeVisibilityStatus').textContent = ''
    $1`, 'reset visibility');
  s=s.replace(/saveDifficultySettings\(\)\n    updateAvailability\(\)\n    saveWorkspace\(\)/, 'saveDifficultySettings()\n    render()\n    saveWorkspace()');
  // Preserve old archived preferences if the previous registry migration has not yet run.
  r(/(if \(state !== undefined\) \{\s*\n\s*const migrated = window\.languageTrainerQuestionTypes\.migrateStoredWords\(state\.words\))/, `$1
    if (Array.isArray(state.types)) {
      let hasVisibility = false
      try {
        const prefs = JSON.parse(localStorage.getItem(DIFFICULTY_SETTINGS) || 'null')
        hasVisibility = !!prefs && Object.hasOwn(prefs, 'hiddenTypes')
      } catch {}
      if (!hasVisibility) {
        for (const id of normalizeHiddenTypes(state.types.filter(t => t?.archived || t?.deleted).map(t => t.id))) hiddenQuestionTypes.add(id)
        syncQuestionTypeVisibility()
        if (hiddenQuestionTypes.size) saveDifficultySettings()
      }
    }`, 'migrate old hidden preferences');
  r(/const active = w\.questions\.filter\(q => q\.enabled !== false\)\.length/, 'const active = w.questions.filter(q => q.enabled !== false && !hiddenQuestionTypes.has(q.type)).length', 'dictionary counts');
  r(/element\('span', TYPES\[q\.type\]\.label, 'badge'\)/, "element('span', TYPES[q.type].label + (hiddenQuestionTypes.has(q.type) ? ' · Приховано' : ''), 'badge')", 'hidden question label');
  new vm.Script(s);return s;
}
function patchVisibilitySettings(s) {
  return once(s, /(^[ \t]*<p id=['"]trainingSettingsStatus['"][^\n]*\n)/m, `        <div className='setting-block' style={{ marginTop: 12 }}>
          <h3 className='setting-title'>Типи запитань</h3>
          <p className='hint'>Зніми галочку, щоб приховати тип у редакторі нових запитань та тестуванні. Збережені запитання залишаються у словнику.</p>
          <div id='questionTypeVisibility' role='group' aria-label='Видимі типи запитань'></div>
          <p id='questionTypeVisibilityStatus' className='hint' role='status'></p>
        </div>
$1`, 'settings visibility section');
}
function patchVisibilityBackup(s) {
  return once(s, /difficulty: \{ auto: bool, adaptive: bool, delay: bool, seconds: x=>intRange\(x,1,30\), types: x=>x===null \|\| \(obj\(x\) && Object\.values\(x\)\.every\(bool\)\) \}/,
    'difficulty: { auto: bool, adaptive: bool, delay: bool, seconds: x=>intRange(x,1,30), types: x=>x===null || (obj(x) && Object.values(x).every(bool)), hiddenTypes: x=>strings(x) && new Set(x).size===x.length }', 'settings import/export visibility');
}
function addVisibility(root,p) {
  const read=f=>p.edits.get(f) ?? fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
  for(const [f,patch] of [['public/legacy/script.js',patchVisibilityEngine],['src/pages/Settings.jsx',patchVisibilitySettings],['src/services/backup.js',patchVisibilityBackup]])p.edits.set(f,patch(read(f)));
  return p;
}

function validate(plan) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lt-fixed-types-check-'));
  try { for(const [f,s] of plan.edits) if(f.endsWith('.js')) {const file=path.join(dir,path.basename(f)+'.mjs');fs.writeFileSync(file,s);execFileSync(process.execPath,['--check',file],{stdio:'pipe'});} }
  finally{fs.rmSync(dir,{recursive:true,force:true});}
}
async function selfTest(){
  const m=await import('data:text/javascript;base64,'+Buffer.from(registry).toString('base64'));
  assert.deepEqual(Object.keys(m.getQuestionTypes()),['definition','photo','gap']);
  assert.equal(m.isQuestionType('user-test'),false);assert.equal(m.isQuestionType('__proto__'),false);
  const q={type:'definition',prompt:'meaning',answers:[],enabled:true};
  const old={type:'user-test',prompt:'I ___ you',answers:['see'],note:'note',enabled:true,createdAt:'2026-12-06'};
  const data=[{term:'see',questions:[q,old]}];
  const result=m.migrateStoredWords(data);
  assert.equal(result.changed,true);assert.equal(result.words[0].questions[0],q);assert.deepEqual(result.words[0].questions[1],{...old,type:'gap',enabled:false});
  assert.equal(data[0].questions[1].type,'user-test');assert.equal(m.migrateStoredWords(result.words).changed,false);
  assert.throws(()=>m.migrateStoredWords([{term:'bad',questions:[{type:'user-x',prompt:'',answers:[]}]}]));
  console.log('OK: registry, preservation of existing questions, migration and invalid data checks.');
}
async function run(){
  await selfTest();if(process.argv.includes('--self-test'))return;
  const root=process.cwd();
  const fixed=fs.existsSync(path.join(root,'src/services/questionTypes.js'));
  const p=addVisibility(root,fixed ? {edits:new Map(),removals:[]} : plan(root));validate(p);
  if(process.argv.includes('--dry-run')){console.log('Змінити:',[...p.edits.keys()]);console.log('Видалити:',p.removals);return;}
  const saved=fs.mkdtempSync(path.join(os.tmpdir(),'language-trainer-fixed-types-'));
  const files=new Set([...p.edits.keys(),...p.removals]);const existing=new Set();
  for(const f of files){if(!fs.existsSync(path.join(root,f)))continue;existing.add(f);const dest=path.join(saved,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,f),dest);}
  try{for(const [f,s] of p.edits)fs.writeFileSync(path.join(root,f),s);for(const f of p.removals)fs.unlinkSync(path.join(root,f));}
  catch(e){for(const f of files){if(existing.has(f))fs.copyFileSync(path.join(saved,f),path.join(root,f));else fs.rmSync(path.join(root,f),{force:true});}throw e;}
  console.log('Готово. Резервна копія коду: '+saved);console.log('npm run build; npm run dev. Відкрий DE та EN.');
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={patchEngine,patchBackup,patchExport,patchCSS,registry,selfTest,patchVisibilityEngine,patchVisibilitySettings,patchVisibilityBackup};

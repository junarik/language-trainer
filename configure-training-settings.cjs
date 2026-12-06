'use strict';
// Run from the repository root. No browser data is modified by this installer.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const runtime = `
// User-configurable training mechanics (separate for each language).
const TRAINING_MECHANICS_KEY = languageKey('language-trainer-mechanics-v1')
const TRAINING_DEFAULTS = Object.freeze({ choiceMin: 5, choiceMax: 8, tileMin: 2, tileMax: 3, tileExtras: 3 })
const trainingMechanics = { ...TRAINING_DEFAULTS }
function clampTraining(value, min, max, fallback) {
  const n = value === '' || value == null ? NaN : Number(value)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
}
function normalizeTraining(p = {}) {
  const choiceMin = clampTraining(p.choiceMin, 4, 10, 5)
  const tileMin = clampTraining(p.tileMin, 1, 3, 2)
  return { choiceMin,
    choiceMax: Math.max(choiceMin, clampTraining(p.choiceMax, 4, 10, 8)),
    tileMin, tileMax: Math.max(tileMin, clampTraining(p.tileMax, 1, 3, 3)),
    tileExtras: clampTraining(p.tileExtras, 0, 15, 3) }
}
function randomTrainingCount(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1))
}
const trainingFields = { choiceMin: 'trainingChoiceMin', choiceMax: 'trainingChoiceMax',
  tileMin: 'trainingTileMin', tileMax: 'trainingTileMax', tileExtras: 'trainingTileExtras' }
function syncTrainingFields() {
  for (const [key, id] of Object.entries(trainingFields)) $(id).value = String(trainingMechanics[key])
  $('trainingChoiceMax').min = String(trainingMechanics.choiceMin)
  $('trainingTileMax').min = String(trainingMechanics.tileMin)
}
function saveTrainingMechanics() {
  try { localStorage.setItem(TRAINING_MECHANICS_KEY, JSON.stringify(trainingMechanics)) }
  catch { $('trainingSettingsStatus').textContent = 'Не вдалося зберегти налаштування у браузері.'; return false }
  return true
}
function initTrainingMechanics() {
  try {
    const saved = JSON.parse(localStorage.getItem(TRAINING_MECHANICS_KEY) || 'null')
    if (saved && typeof saved === 'object') Object.assign(trainingMechanics, normalizeTraining(saved))
  } catch {}
  syncTrainingFields()
  for (const id of Object.values(trainingFields)) $(id).addEventListener('change', () => {
    const draft = Object.fromEntries(Object.entries(trainingFields).map(([k, field]) => [k, $(field).value]))
    // If the user lowers a maximum below its minimum, lower the minimum too.
    if (id === 'trainingChoiceMax' && Number(draft.choiceMax) < Number(draft.choiceMin)) draft.choiceMin = draft.choiceMax
    if (id === 'trainingTileMax' && Number(draft.tileMax) < Number(draft.tileMin)) draft.tileMin = draft.tileMax
    Object.assign(trainingMechanics, normalizeTraining(draft))
    syncTrainingFields()
    if (saveTrainingMechanics()) $('trainingSettingsStatus').textContent = 'Збережено.'
  })
  $('resetTrainingSettings').addEventListener('click', () => {
    if (startedAt !== null) { $('trainingSettingsStatus').textContent = 'Спочатку заверши поточний тест.'; return }
    if (!confirm('Повернути налаштування механіки, тестування та звуку для поточної мови? Словник та історія залишаться.')) return
    Object.assign(trainingMechanics, TRAINING_DEFAULTS)
    syncTrainingFields()
    const saved = saveTrainingMechanics()
    $('testWordCount').value = '100'
    $('creationPeriod').value = 'today'
    $('includeNewQuestions').checked = false
    $('includeOldQuestions').checked = false
    for (const i of $('tagFilters').querySelectorAll('input[type=checkbox]')) i.checked = false
    for (const i of $('typeFilters').querySelectorAll('input[type=checkbox]')) i.checked = true
    difficultyPreferences.auto = true
    difficultyPreferences.adaptive = false
    $('autoHard').checked = true
    $('adaptiveDifficulty').checked = false
    $('recallDelay').checked = false
    $('delaySeconds').value = '5'
    $('delaySeconds').disabled = true
    saveDifficultySettings()
    updateAvailability()
    saveWorkspace()
    for (const id of ['answerSound', 'celebrationSound', 'adaptiveMusic']) $(id).checked = true
    $('effectVolume').value = '70'
    $('musicVolume').value = '25'
    musicPreview = false
    updateSoundControls()
    saveSoundSettings()
    syncMusic()
    if (saved) $('trainingSettingsStatus').textContent = 'Відновлено стандартні налаштування поточної мови.'
  })
}
initTrainingMechanics()
`;

const card = `
      <div className='card' id='trainingMechanicsSettings'>
        <div className='list-head'>
          <h2>Налаштування тестування</h2>
          <button type='button' id='resetTrainingSettings'>Скинути налаштування (Reset)</button>
        </div>
        <p className='hint'>Reset повертає стандартні параметри тестування, механіки й звуку для поточної мови. Словник, історія та Events не видаляються.</p>
        <div className='audio-settings-grid'>
          <div className='setting-block'>
            <h3 className='setting-title'>Вибір відповіді</h3>
            <label htmlFor='trainingChoiceMin'>Мінімум варіантів (4–10)</label>
            <input id='trainingChoiceMin' type='number' min='4' max='10' step='1' defaultValue='5' />
            <label htmlFor='trainingChoiceMax'>Максимум варіантів (4–10)</label>
            <input id='trainingChoiceMax' type='number' min='4' max='10' step='1' defaultValue='8' />
            <p className='hint'>Одна правильна відповідь, решта неправильні. Кількість випадкова в межах діапазону; якщо бракує слів, може бути менше. Власні неправильні варіанти мають пріоритет.</p>
          </div>
          <div className='setting-block'>
            <h3 className='setting-title'>Складання з частин</h3>
            <label htmlFor='trainingTileMin'>Мінімум літер у частині (1–3)</label>
            <input id='trainingTileMin' type='number' min='1' max='3' step='1' defaultValue='2' />
            <label htmlFor='trainingTileMax'>Максимум літер у частині (1–3)</label>
            <input id='trainingTileMax' type='number' min='1' max='3' step='1' defaultValue='3' />
            <label htmlFor='trainingTileExtras'>Кількість зайвих частин (0–15)</label>
            <input id='trainingTileExtras' type='number' min='0' max='15' step='1' defaultValue='3' />
            <p className='hint'>Усі необхідні частини зберігаються; зайві додаються окремо. Кінцева частина слова може бути коротшою.</p>
          </div>
        </div>
        <p id='trainingSettingsStatus' className='hint' role='status'></p>
      </div>
`;

function replaceOnce(s, pattern, replacement, name) {
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  const matches = [...s.matchAll(new RegExp(pattern.source, flags))];
  if (matches.length !== 1) throw new Error(`${name}: expected one match, found ${matches.length}. No changes written.`);
  return s.replace(pattern, replacement);
}
function patchScript(s) {
  const rep = (p, r, name) => { s = replaceOnce(s, p, r, name); };
  if (s.includes('const TRAINING_MECHANICS_KEY')) throw new Error('Already installed.');
  rep(/function choiceOptions\s*\(w, source = words\)\s*\{/, m => runtime + '\n' + m, 'training runtime');
  rep(/\.slice\(0,\s*7\)\)\s*\n\s*add\(value\)\s*\n\s*const target = Math\.max\(options\.length,\s*5\s*\+\s*Math\.floor\(Math\.random\(\)\s*\*\s*4\)\)/,
    `.slice(0, trainingMechanics.choiceMax - 1))\n    add(value)\n  const target = Math.max(options.length, randomTrainingCount(trainingMechanics.choiceMin, trainingMechanics.choiceMax))`, 'choice limit');
  rep(/if \(options\.length < 5 && tags\.size\)/, 'if (options.length < trainingMechanics.choiceMin && tags.size)', 'tag fallback');
  rep(/if \(options\.length < 5\) \{/, 'if (options.length < trainingMechanics.choiceMin) {', 'choice shortage');
  rep(/size = remaining <= 3 \? remaining : 2 \+ Math\.floor\(Math\.random\(\) \* 2\)/,
    'size = remaining <= trainingMechanics.tileMax ? remaining : randomTrainingCount(trainingMechanics.tileMin, trainingMechanics.tileMax)', 'part size');
  rep(/for \(const candidate of choiceOptions\(w\)\) \{/, 'for (const candidate of trainingMechanics.tileExtras ? choiceOptions(w) : []) {', 'zero extra tiles');
  let limits = 0;
  s = s.replace(/if \(extras\.length >= 3\) break/g, () => { limits++; return 'if (extras.length >= trainingMechanics.tileExtras) break'; });
  if (limits !== 2) throw new Error('Unexpected buildTiles limits. No changes written.');
  rep(/return shuffled\(\[\.\.\.correct, \.\.\.extras\]\)\.map\(\(text, id\) => \(\{ id, text \}\)\)/, m => `// If the original candidates are exhausted, add other unique dictionary fragments.\n  if (extras.length < trainingMechanics.tileExtras) {\n    for (const word of shuffled(words)) {\n      if (extras.length >= trainingMechanics.tileExtras) break\n      for (const candidate of dictionaryCandidates(word, w.q.baseType || w.q.type)) {\n        for (const part of shuffled(splitParts(candidate))) {\n          if (extras.length >= trainingMechanics.tileExtras) break\n          if (part.trim() && !seen.has(part)) { seen.add(part); extras.push(part) }\n        }\n      }\n    }\n  }\n  // Single characters provide a bounded fallback when the dictionary is tiny.\n  const alphabet = /\\p{Script=Cyrillic}/u.test(correct.join(''))\n    ? 'абвгдеєжзиіїйклмнопрстуфхцчшщьюя' : IS_EN ? 'abcdefghijklmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyzäöüß'\n  for (const part of shuffled(Array.from(alphabet))) {\n    if (extras.length >= trainingMechanics.tileExtras) break\n    if (!seen.has(part)) { seen.add(part); extras.push(part) }\n  }\n  ` + m, 'extra tile fallback');
  rep(/до 7 унікальних варіантів/, 'до 9 унікальних варіантів', 'editor help');
  rep(/if \(q\.distractors\.length > 7\)/, 'if (q.distractors.length > 9)', 'editor validation');
  rep(/максимум 7 неправильних варіантів/, 'максимум 9 неправильних варіантів', 'editor error');
  rep(/q\.distractors\.length > 7\)/, 'q.distractors.length > 9)', 'import validation');
  new vm.Script(s, { filename: 'public/legacy/script.js' });
  return s;
}
function patchSettings(s) {
  if (s.includes('id=\'trainingMechanicsSettings\'')) throw new Error('Settings already patched.');
  return replaceOnce(s, /<section\b[^>]*\bid\s*=\s*['"]settings['"][^>]*>/, m => m + card, 'Settings JSX');
}
function selfTest() {
  const fields = new Map();
  const context = vm.createContext({ languageKey: s=>s, localStorage:{ getItem:()=>null }, $: id=>{ if(!fields.has(id)) fields.set(id,{value:'',addEventListener(){}}); return fields.get(id); } });
  vm.runInContext(runtime, context);
  assert.equal(vm.runInContext('trainingMechanics.choiceMin', context), 5);
  assert.equal(vm.runInContext('normalizeTraining({choiceMin:10,choiceMax:4,tileExtras:99}).choiceMax',context),10);
  assert.equal(vm.runInContext('normalizeTraining({tileExtras:99}).tileExtras',context),15);
  assert.equal(vm.runInContext('normalizeTraining({tileExtras:0}).tileExtras',context),0);
  assert.equal(vm.runInContext('randomTrainingCount(10,10)',context),10);
  console.log('Settings bounds/defaults: OK');
}
if (require.main === module) {
  try {
    selfTest();
    if (process.argv.includes('--self-test')) process.exit(0);
    const files = ['public/legacy/script.js','src/pages/Settings.jsx'];
    const original = files.map(f => fs.readFileSync(f,'utf8'));
    const changed = [patchScript(original[0]),patchSettings(original[1])];
    const backup = fs.mkdtempSync(path.join(os.tmpdir(),'language-trainer-settings-'));
    for (let i=0;i<files.length;i++) { const dest=path.join(backup,files[i]); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,original[i]); }
    try { files.forEach((f,i)=>fs.writeFileSync(f,changed[i])); }
    catch (err) { files.forEach((f,i)=>fs.writeFileSync(f,original[i])); throw err; }
    console.log('Updated: '+files.join(', '));
    console.log('Backup: '+backup);
    console.log('Now run npm run build and npm run dev');
  } catch (err) { console.error(err.message); process.exitCode=1; }
}
module.exports = {patchScript,patchSettings,selfTest};

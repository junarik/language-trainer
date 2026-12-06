// Run from the language-trainer project root: node add-creation-date-filter.cjs
// --check: verify anchors without writing; --self-test: test date/filter logic.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const files = ['public/legacy/script.js', 'src/pages/Testing.jsx'];

// Stored dates are ISO timestamps; old records with no date remain unknown.
function creationDate (value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}
function creationPeriodStart (period, now = new Date()) {
  if (!['today', 'week', 'month'].includes(period)) return null
  const start = new Date(now.getTime())
  start.setHours(0, 0, 0, 0)
  if (period === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7)
  if (period === 'month') start.setDate(1)
  return start.getTime()
}
function createdWithin (value, start, end) {
  const date = creationDate(value)
  if (!date) return false
  const time = Date.parse(date)
  return time >= start && time <= end
}
function questionInCreationPeriod (w, q, start, end, includeNewQuestions) {
  return start === null || createdWithin(w.createdAt, start, end) ||
    (includeNewQuestions && createdWithin(q.createdAt, start, end))
}
function importedCreationDate (value, importedAt) {
  // Explicit null means unknown (e.g. an old record exported by the new app).
  return value === null ? null : creationDate(value) || importedAt
}
function savedQuestionCreationDate (isNew, original, savedAt) {
  return isNew ? savedAt : creationDate(original?.createdAt)
}
const helpers = [creationDate, creationPeriodStart, createdWithin, questionInCreationPeriod,
  importedCreationDate, savedQuestionCreationDate].map(f => f.toString()).join('\n');

function one(source, regex, replace, label) {
  const flags = regex.flags.replace(/g/g, '');
  const matches = [...source.matchAll(new RegExp(regex.source, flags + 'g'))];
  if (matches.length !== 1) throw new Error(`${label}: очікується 1 збіг, знайдено ${matches.length}. Файли не змінено.`);
  return source.replace(new RegExp(regex.source, flags), replace);
}
function transform(script, jsx) {
  if (script.includes('function creationPeriodStart') || jsx.includes('id="creationPeriod"'))
    throw new Error('Фільтр уже додано або частково встановлено. Файли не змінено.');
  let s = script;
  const edit = (pattern, replacement, label) => { s = one(s, pattern, replacement, label); };
  edit(/^function question\s*\(/m, match => helpers + '\n' + match, 'Допоміжні функції');
  edit(/(function question\s*\([\s\S]*?distractors = \[\])\s*\n\)/, '$1,\n  createdAt = null\n)', 'Конструктор запитання');
  edit(/distractors: uniqueOptions\(distractors\)(?=\s*\n\s*\})/, 'distractors: uniqueOptions(distractors),\n    createdAt: creationDate(createdAt)', 'Поле дати запитання');
  edit(/(q\.enabled,\s*\n\s*q\.distractors)(\s*\n\s*\)\s*\n\s*: null)/, '$1,\n        q.createdAt$2', 'Збереження дати під час міграції');
  edit(/(id: w\.id,\s*\n\s*term: w\.term,\s*\n\s*questions: qs,)/, '$1\n    createdAt: creationDate(w.createdAt),', 'Міграція дати слова');
  edit(/function addEditor\s*\(q = question\(defaultType\(\), ''\), activate = true\) \{/, `function addEditor (q = null, activate = true) {
  const isNewQuestion = q === null
  if (isNewQuestion) q = question(defaultType(), '')`, 'Відрізнення нового запитання від редагування');
  edit(/box\.sourceQuestion = q/, 'box.sourceQuestion = q\n  box.isNewQuestion = isNewQuestion', 'Позначка чернетки');
  edit(/(head\.append\(element\('strong', 'Запитання'\), box\.flagControl\)\s*\n\s*box\.append\(head\))/, `$1
  box.append(element('p', isNewQuestion ? 'Дата створення: після збереження' :
    'Створено: ' + (creationDate(q.createdAt) ? dateText(q.createdAt) : 'невідомо'), 'hint'))`, 'Дата в редакторі');
  edit(/(const term = \$\('term'\)\.value\.trim\(\),\s*\n\s*all = editors\(\))(?=\s*\n\s*const qs = all\.map)/, '$1,\n    savedAt = new Date().toISOString()', 'Дата збереження');
  edit(/(answerLines\(box\.querySelector\('\.q-distractors'\)\.value\))(?=\s*\n\s*\)\s*\n\s*\)\s*\n\s*function fail)/, '$1,\n      savedQuestionCreationDate(box.isNewQuestion, box.sourceQuestion, savedAt)', 'Дата нового запитання');
  edit(/words\.map\(w => \(w\.id === editing \? \{ id: w\.id, \.\.\.data \} : w\)\)/, 'words.map(w => (w.id === editing ? { ...w, ...data, createdAt: creationDate(w.createdAt) } : w))', 'Дата при редагуванні слова');
  edit(/(Date\.now\(\)\.toString\(36\) \+ Math\.random\(\)\.toString\(36\)\.slice\(2\),\s*\n\s*)\.\.\.data(?=\s*\n\s*\}\s*\n\s*\])/, '$1createdAt: savedAt,\n          ...data', 'Дата нового слова');
  // Show stored dates when the word/question is expanded, without adding form fields.
  edit(/(term\.append\(element\('strong', w\.term\)\))/, `$1
    term.append(element('div', 'Створено: ' +
      (creationDate(w.createdAt) ? dateText(w.createdAt) : 'невідомо'), 'hint'))`, 'Дата слова у словнику');
  edit(/(if \(q\.type === 'photo' && q\.photo\)\s*\n\s*content\.insertBefore\(photoPreview\(q\), content\.lastChild\))/, `$1
      content.append(element('div', 'Створено: ' +
        (creationDate(q.createdAt) ? dateText(q.createdAt) : 'невідомо'), 'hint'))`, 'Дата запитання у словнику');
  edit(/(function eligibleWords\s*\(source = words\) \{\s*\n\s*const types = activeTypes\(\))/, `$1
  const now = new Date()
  const start = creationPeriodStart($('creationPeriod').value, now)
  const includeNewQuestions = $('includeNewQuestions').checked`, 'Період тесту');
  edit(/q => q\.enabled !== false && types\.has\(q\.type\)(?=\s*\n\s*\)\s*\n\s*\}\)\)\s*\n\s*\.filter\(w => w\.questions\.length\))/, `q => q.enabled !== false && types.has(q.type) &&
          questionInCreationPeriod(w, q, start, now.getTime(), includeNewQuestions)`, 'Фільтрація пулу');
  edit(/(function updateAvailability\s*\(\) \{)/, `$1
  $('includeNewQuestions').disabled = $('creationPeriod').value === 'all'`, 'Стан галочки');
  edit(/(\$\('testWordCount'\)\.addEventListener\('input', updateAvailability\))/, `$1
for (const id of ['creationPeriod', 'includeNewQuestions'])
  $(id).addEventListener('change', updateAvailability)`, 'Оновлення кількості доступних слів');
  edit(/(count: \$\('testWordCount'\)\.value,)/, `$1
        creationPeriod: $('creationPeriod').value,
        includeNewQuestions: $('includeNewQuestions').checked,`, 'Збереження фільтра');
  edit(/(\$\('testWordCount'\)\.value = p\.count)/, `$1
    if (['all', 'today', 'week', 'month'].includes(p.creationPeriod))
      $('creationPeriod').value = p.creationPeriod
    $('includeNewQuestions').checked = p.includeNewQuestions === true`, 'Відновлення фільтра');
  edit(/(function prepareDictionaryImport\s*\(data, currentWords, currentTypes, language\) \{)/, '$1\n  const importedAt = new Date().toISOString()', 'Дата імпорту');
  edit(/next\.push\(\{ \.\.\.w, term \}\)/, `next.push({ ...w, term,
      createdAt: importedCreationDate(w.createdAt, importedAt),
      questions: w.questions.map(q => ({ ...q,
        createdAt: importedCreationDate(q.createdAt, importedAt)
      }))
    })`, 'Дата імпортованих слів і запитань');
  jsx = one(jsx, /^([ \t]*)<div className="setting-block">\s*\n[ \t]*<div className="setting-heading">\s*\n[ \t]*<h3>Теги слів<\/h3>/m, (match, indent) => `${indent}<div className="setting-block">
${indent}  <div className="setting-heading">
${indent}    <h3><label htmlFor="creationPeriod">Період додавання слів</label></h3>
${indent}  </div>
${indent}  <select id="creationPeriod" defaultValue="all" aria-describedby="creationPeriodHint">
${indent}    <option value="all">За весь час</option>
${indent}    <option value="today">Сьогодні</option>
${indent}    <option value="week">Цей тиждень</option>
${indent}    <option value="month">Цей місяць</option>
${indent}  </select>
${indent}  <div className="difficulty-options">
${indent}    <label className="sound-toggle">
${indent}      <input id="includeNewQuestions" type="checkbox" defaultChecked={false} />
${indent}      {" Включати нові запитання до раніше доданих слів"}
${indent}    </label>
${indent}    <p id="creationPeriodHint" className="hint">Для старих слів будуть доступні лише нові запитання за вибраний період. Слова без дати доступні за весь час. Тиждень починається в понеділок.</p>
${indent}  </div>
${indent}</div>
${match}`, 'Testing.jsx: блок періоду');
  new vm.Script(s, { filename: files[0] });
  return [s, jsx];
}

function selfTest() {
  const now = new Date(2026, 11, 6, 12, 0, 0); // Sunday, local time
  const today = creationPeriodStart('today', now);
  const week = creationPeriodStart('week', now);
  const month = creationPeriodStart('month', now);
  const iso = (d, h = 12) => new Date(2026, 11, d, h).toISOString();
  assert.equal(today, new Date(2026, 11, 6).getTime());
  assert.equal(week, new Date(2026, 10, 30).getTime());
  assert.equal(month, new Date(2026, 11, 1).getTime());
  assert.equal(creationPeriodStart('all', now), null);
  const old = { createdAt: iso(1) }, recent = { createdAt: iso(6, 8) }, unknown = {};
  const end = now.getTime();
  const eligible = (w, q, start, include) => questionInCreationPeriod(w, q, start, end, include);
  assert.equal(eligible(old, recent, today, false), false);
  assert.equal(eligible(old, recent, today, true), true);
  assert.equal(eligible(old, old, today, true), false);
  assert.equal(eligible(recent, recent, today, false), true);
  assert.equal(eligible(unknown, recent, today, true), true);
  assert.equal(eligible(unknown, unknown, today, true), false);
  assert.equal(eligible(unknown, unknown, null, false), true);
  assert.equal(eligible(old, old, week, false), true);
  assert.equal(eligible(old, old, month, false), true);
  assert.equal(createdWithin(iso(6, 15), today, end), false);
  assert.equal(savedQuestionCreationDate(false, old, iso(6)), old.createdAt);
  assert.equal(savedQuestionCreationDate(false, unknown, iso(6)), null);
  assert.equal(savedQuestionCreationDate(true, unknown, iso(6)), iso(6));
  assert.equal(importedCreationDate(undefined, iso(6)), iso(6));
  assert.equal(importedCreationDate(null, iso(6)), null);
  assert.equal(importedCreationDate(old.createdAt, iso(6)), old.createdAt);
  assert.equal(creationDate('invalid'), null);
  assert.equal(creationDate(null), null);
  console.log('OK: дати, межі періодів, старі й нові запитання, редагування та імпорт.');
}

function main() {
  selfTest();
  if (process.argv.includes('--self-test')) return;
  const original = files.map(f => fs.readFileSync(f, 'utf8'));
  const result = transform(...original.map(s => s.replace(/\r\n/g, '\n')));
  if (process.argv.includes('--check')) {
    console.log('OK: усі точки патча знайдені; синтаксис script.js перевірено. Файли не змінено.');
    return;
  }
  const backup = fs.mkdtempSync(path.join(process.cwd(), '.creation-date-backup-'));
  for (const [i, f] of files.entries()) {
    const dest = path.join(backup, f);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, original[i]);
  }
  try {
    for (const [i, f] of files.entries()) fs.writeFileSync(f, result[i]);
  } catch (error) {
    for (const [i, f] of files.entries()) fs.writeFileSync(f, original[i]);
    throw error;
  }
  console.log('Патч застосовано. Резервні копії: ' + backup);
  console.log('Перевір: npm run build, потім npm run dev. Не додавай папку резервної копії до Git.');
}
if (require.main === module) {
  try { main(); } catch (err) { console.error(err.message); process.exitCode = 1; }
}
module.exports = { transform, selfTest };

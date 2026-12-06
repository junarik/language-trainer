// Run after add-creation-date-filter.cjs, from the project root.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const files = ['public/legacy/script.js', 'src/pages/Testing.jsx'];
function one(s, re, replacement, label) {
  const matches = [...s.matchAll(new RegExp(re.source, re.flags.replace(/g/g, '') + 'g'))];
  if (matches.length !== 1) throw Error(`${label}: очікується 1 збіг, знайдено ${matches.length}. Файли не змінено.`);
  return s.replace(re, replacement);
}
function questionInCreationPeriod(w, q, start, end, includeNewQuestions, includeOldQuestions = false) {
  if (start === null || createdWithin(w.createdAt, start, end)) return true
  if (!includeNewQuestions) return false
  if (createdWithin(q.createdAt, start, end)) return true
  return includeOldQuestions && w.questions.some(item => createdWithin(item.createdAt, start, end))
}
function transform(s, jsx) {
  if (!s.includes('function creationPeriodStart') || !jsx.includes('id="creationPeriod"'))
    throw Error('Спочатку застосуй попередній патч add-creation-date-filter.cjs. Файли не змінено.');
  if (s.includes('includeOldQuestions') || jsx.includes('includeOldQuestions'))
    throw Error('Патч уже встановлено або частково застосовано. Файли не змінено.');
  const edit = (re, replacement, label) => { s = one(s, re, replacement, label); };
  edit(/^function questionInCreationPeriod\s*\([\s\S]*?^\}/m, questionInCreationPeriod.toString(), 'Функція фільтрації');
  edit(/(const includeNewQuestions = \$\('includeNewQuestions'\)\.checked)(?![\w.])/, "$1\n  const includeOldQuestions = $('includeOldQuestions').checked", 'Нова галочка в eligibleWords');
  edit(/questionInCreationPeriod\(\s*w,\s*q,\s*start,\s*now\.getTime\(\),\s*includeNewQuestions\s*\)/, 'questionInCreationPeriod(w, q, start, now.getTime(), includeNewQuestions, includeOldQuestions)', 'Виклик фільтра');
  edit(/(\$\('includeNewQuestions'\)\.disabled = \$\('creationPeriod'\)\.value === 'all')/, `$1
  $('includeOldQuestions').disabled = $('includeNewQuestions').disabled || !$('includeNewQuestions').checked`, 'Залежність галочок');
  edit(/\['creationPeriod',\s*'includeNewQuestions'\]/, "['creationPeriod', 'includeNewQuestions', 'includeOldQuestions']", 'Обробник зміни');
  edit(/(includeNewQuestions: \$\('includeNewQuestions'\)\.checked,)/, "$1\n        includeOldQuestions: $('includeOldQuestions').checked,", 'Збереження налаштування');
  edit(/(\$\('includeNewQuestions'\)\.checked = p\.includeNewQuestions === true)/, "$1\n    $('includeOldQuestions').checked = p.includeOldQuestions === true", 'Відновлення налаштування');
  jsx = one(jsx, /(<select\b[^>]*\bid="creationPeriod"[^>]*\bdefaultValue=")all("[^>]*>)/, '$1today$2', 'Період за замовчуванням');
  jsx = one(jsx, /^([ \t]*)<option value="all">За весь час<\/option>\s*\n([ \t]*<option value="today">Сьогодні<\/option>\s*\n[ \t]*<option value="week">Цей тиждень<\/option>\s*\n[ \t]*<option value="month">Цей місяць<\/option>)/m, (_, indent, options) => `${options}\n${indent}<option value="all">За весь час</option>`, 'Порядок періодів');
  jsx = one(jsx, /^([ \t]*)<p id="creationPeriodHint" className="hint">[\s\S]*?<\/p>/m, (_, i) => `${i}<label className="sound-toggle" style={{ paddingLeft: '1.25rem' }}>
${i}  <input id="includeOldQuestions" type="checkbox" defaultChecked={false} disabled />
${i}  {" Включати також старі запитання до цих слів"}
${i}</label>
${i}<p id="creationPeriodHint" className="hint">Якщо до старого слова додано нове запитання за вибраний період, друга галочка дозволяє включити також його старі запитання. Теги, типи та активність запитань враховуються. Слова без дати доступні за весь час або через нові запитання. Тиждень починається в понеділок.</p>`, 'Нова галочка');
  // React renders the initial disabled attribute; the existing legacy code updates it on changes.
  new vm.Script(s, { filename: files[0] });
  return [s, jsx];
}
function selfTest() {
  const start = Date.parse('2026-12-06T00:00:00Z'), end = Date.parse('2026-12-06T12:00:00Z');
  const context = vm.createContext({});
  const script = `function createdWithin(value,start,end) { const t=Date.parse(value); return t>=start && t<=end; }\n${questionInCreationPeriod.toString()}`;
  vm.runInContext(script, context);
  const qOld = {createdAt:'2026-12-01T10:00:00Z'}, qNew = {createdAt:'2026-12-06T10:00:00Z'}, qUnknown = {createdAt:null};
  const mixed = {createdAt:qOld.createdAt, questions:[qOld,qNew,qUnknown]};
  const old = {createdAt:qOld.createdAt, questions:[qOld]};
  const recent = {createdAt:qNew.createdAt, questions:[qNew]};
  const unknown = {createdAt:null, questions:[qUnknown,qNew]};
  const f = (w,q,first,second,from=start) => context.questionInCreationPeriod(w,q,from,end,first,second);
  assert.equal(f(mixed,qOld,false,false),false);
  assert.equal(f(mixed,qNew,false,true),false);
  assert.equal(f(mixed,qNew,true,false),true);
  assert.equal(f(mixed,qOld,true,false),false);
  assert.equal(f(mixed,qOld,true,true),true);
  assert.equal(f(mixed,qUnknown,true,true),true);
  assert.equal(f(old,qOld,true,true),false);
  assert.equal(f(recent,qNew,false,false),true);
  assert.equal(f(unknown,qUnknown,true,true),true);
  assert.equal(f(old,qOld,false,false,null),true);
  // Test transformation on a minimal fixture matching the previous patch's anchors.
  const fixture = `function creationPeriodStart () {}\nfunction questionInCreationPeriod (w, q, start, end, includeNewQuestions) {\n  return true\n}\nfunction eligibleWords() {\n const includeNewQuestions = $('includeNewQuestions').checked\n return questionInCreationPeriod(w, q, start, now.getTime(), includeNewQuestions)\n}\nfunction updateAvailability () {\n $('includeNewQuestions').disabled = $('creationPeriod').value === 'all'\n}\nfor (const id of ['creationPeriod', 'includeNewQuestions']) $(id).addEventListener('change', updateAvailability)\nfunction save(){return {includeNewQuestions: $('includeNewQuestions').checked,}}\nfunction restore(p){$('includeNewQuestions').checked = p.includeNewQuestions === true}`;
  const jsx = `  <select id="creationPeriod" defaultValue="all" aria-describedby="creationPeriodHint">\n    <option value="all">За весь час</option>\n    <option value="today">Сьогодні</option>\n    <option value="week">Цей тиждень</option>\n    <option value="month">Цей місяць</option>\n  </select>\n  <p id="creationPeriodHint" className="hint">test</p>`;
  const [s,j] = transform(fixture,jsx);
  assert.ok(j.includes('defaultValue="today"'));
  assert.ok(j.indexOf('value="today"') < j.indexOf('value="all"'));
  assert.ok(s.includes("$('includeOldQuestions').disabled = $('includeNewQuestions').disabled || !$('includeNewQuestions').checked"));
  assert.ok(s.includes("'includeNewQuestions', 'includeOldQuestions'"));
  assert.throws(()=>transform(s,j),/уже встановлено/);
  console.log('OK: фільтрація, залежність галочок, порядок періодів та перевірка точок патча.');
}
function main() {
  selfTest();
  if (process.argv.includes('--self-test')) return;
  const original = files.map(f => fs.readFileSync(f,'utf8'));
  const result = transform(...original.map(t=>t.replace(/\r\n/g,'\n')));
  if (process.argv.includes('--check')) { console.log('OK: точки патча знайдені. Файли не змінено.'); return; }
  const backup = fs.mkdtempSync(path.join(process.cwd(),'.old-questions-backup-'));
  files.forEach((f,i)=>{const dest=path.join(backup,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,original[i]);});
  try { files.forEach((f,i)=>fs.writeFileSync(f,result[i])); }
  catch(err) { files.forEach((f,i)=>fs.writeFileSync(f,original[i])); throw err; }
  console.log('Патч застосовано. Резервні копії: '+backup);
  console.log('Перевір npm run build та npm run dev. Не додавай резервну копію до Git.');
}
if(require.main===module) {try{main()}catch(err){console.error(err.message);process.exitCode=1;}}
module.exports={transform,selfTest};

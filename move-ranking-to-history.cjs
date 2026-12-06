// Run from the language-trainer project root: node move-ranking-to-history.cjs
// Optional dry run: node move-ranking-to-history.cjs --check
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');

const files = {
  progress: 'src/pages/Progress.jsx',
  history: 'src/pages/History.jsx',
  app: 'src/App.jsx',
  navigation: 'src/components/Navigation.jsx',
  script: 'public/legacy/script.js',
};

function one(source, regex, replacement, label) {
  const flags = regex.flags.replace(/g/g, '');
  const matches = [...source.matchAll(new RegExp(regex.source, flags + 'g'))];
  if (matches.length !== 1) throw new Error(`${label}: очікував 1 збіг, знайдено ${matches.length}.`);
  return source.replace(new RegExp(regex.source, flags), replacement);
}
function assert(condition, message) { if (!condition) throw new Error(message); }

function transform(input) {
  const out = { ...input };
  // Move the existing ranking markup verbatim, so its controls/DOM IDs survive.
  const card = input.progress.match(/(^[ \t]*<div className="card">\n[ \t]*<div className="list-head learned-list-head">[\s\S]*?^[ \t]*<\/section>)/m);
  assert(card && /Рейтинг слів/.test(card[0]) && /id="learnedRows"/.test(card[0]) && /value="attempts"/.test(card[0]), 'Не знайдено актуальну картку рейтингу в Progress.jsx.');
  assert(/id="learningChart"/.test(input.progress), 'Не знайдено старий графік.');
  assert(!/id="learnedRows"/.test(input.history), 'Рейтинг уже є в History.jsx.');
  const ranking = card[0].replace(/^[ \t]*<\/section>$/m, '').trimEnd();
  out.history = one(input.history, /^([ \t]*)<\/section>[ \t]*$/m, (_, indent) => `${ranking}\n${indent}</section>`, 'History.jsx: кінець вкладки');
  out.app = one(input.app, /^[ \t]*import Progress from ["']\.\/pages\/Progress\.jsx["'];?[ \t]*\n/m, '', 'App.jsx: імпорт Progress');
  out.app = one(out.app, /^[ \t]*<Progress\s*\/>[ \t]*\n/m, '', 'App.jsx: компонент Progress');
  out.navigation = one(input.navigation, /^[ \t]*\[["']learned["'],\s*["']Прогрес["']\],?[ \t]*\n/m, '', 'Navigation.jsx: вкладка Прогрес');
  out.progress = null; // Remove obsolete page, not merely hide it.

  let s = input.script;
  const edit = (pattern, replacement, label) => { s = one(s, pattern, replacement, label); };
  // Refresh ranking whenever the history panel is visible; opening it calls renderHistory().
  edit(/^([ \t]*)if \(!\$\('learned'\)\.hidden\) renderLearned\(\)[ \t]*\n(?=[ \t]*\}\n\})/m, '', 'refreshDailyDate: видалення старого виклику');
  edit(/(function renderHistory\s*\(\)\s*\{\s*renderDaily\(\)\n)[ \t]*if \(!\$\('learned'\)\.hidden\) renderLearned\(\)/, '$1  if (!$(\'history\').hidden) renderLearnedList()', 'renderHistory: оновлення рейтингу');
  edit(/(function showTab\s*\(name\)\s*\{[\s\S]*?\n)[ \t]*'learned',[ \t]*\n/, '$1', 'showTab: список вкладок');
  edit(/^[ \t]*if \(name === 'learned'\) renderLearned\(\)[ \t]*\n/m, '', 'showTab: старий рендер');
  edit(/(const TAB_NAMES\s*=\s*\[[\s\S]*?\n)[ \t]*'learned',[ \t]*\n/, '$1', 'TAB_NAMES: список вкладок');

  // Delete only the chart-specific code. Keep renderLearnedList and its event handlers.
  edit(/^let chartDays\s*=[\s\S]*?(?=^function learningData\s*\()/m, '', 'стан графіка');
  edit(/^function learningPeriod\s*\([\s\S]*?(?=^function renderLearnedList\s*\()/m, '', 'обчислення і рендер графіка');
  edit(/^function renderLearned\s*\([\s\S]*?(?=^\$\('learnedSearch'\)\.addEventListener)/m, '', 'старий рендер та обробники графіка');
  // Remove chart-only aggregates; all per-word fields and historical attempts stay unchanged.
  edit(/(function learningData\s*\(\)\s*\{\s*const map = new Map\(\),\n)[ \t]*daily = new Map\(\),\n[ \t]*firstDays = new Map\(\),\n/, '$1', 'learningData: зайві агрегати');
  edit(/^[ \t]*const day = localDay\(r\.finishedAt\)\n[ \t]*let d = daily\.get\(day\)\n[ \t]*if \(!d\) \{\n[ \t]*d = \{ attempts: 0 \}\n[ \t]*daily\.set\(day, d\)\n[ \t]*\}\n/m, '', 'learningData: статистика днів');
  edit(/^[ \t]*firstDays\.set\(day, \(firstDays\.get\(day\) \|\| 0\) \+ 1\)[ \t]*\n/m, '', 'learningData: перший день');
  edit(/^[ \t]*d\.attempts\+\+[ \t]*\n/m, '', 'learningData: лічильник графіка');
  edit(/return \{ items: \[\.\.\.map\.values\(\)\], daily, firstDays \}/, 'return { items: [...map.values()] }', 'learningData: результат');

  edit(/(learnedSearch: \$\('learnedSearch'\)\.value),\n[ \t]*chartDays,\n[ \t]*chartMode/, '$1', 'saveWorkspace: налаштування графіка');
  edit(/^[ \t]*if \(\[30, 90, 180, 365\]\.includes\(p\.chartDays\)\) chartDays = p\.chartDays\n[ \t]*if \(\['cumulative', 'daily'\]\.includes\(p\.chartMode\)\) chartMode = p\.chartMode\n/m, '', 'restoreWorkspace: налаштування графіка');
  edit(/,\.chart-controls,\.chart-mode/, '', 'saveWorkspaceOnChange: селектори графіка');
  edit(/,\[data-chart-days\],\[data-chart-mode\]/, '', 'click: селектори графіка');

  assert(!/\b(?:chartDays|chartMode|chartPoints|chartGeometry|learningPeriod|drawLearningChart|selectChartDay|chartPointer|renderLearned)\b|\$\('learned'\)|['"]learned['"]/.test(s), 'Знайдено невраховані посилання на стару вкладку або графік. Зміни скасовано.');
  for (const id of ['learnedCount', 'learnedSearch', 'learnedSort', 'learnedEmpty', 'learnedTableWrap', 'learnedRows']) {
    assert((out.history.match(new RegExp(`id="${id}"`, 'g')) || []).length === 1, `Неправильна кількість ID ${id}.`);
  }
  assert(!/id="learningChart"|id="learned"/.test(out.history), 'У History.jsx залишився графік або стара вкладка.');
  new vm.Script(s, { filename: files.script }); // syntax check before any write
  out.script = s;
  return out;
}

function run() {
  const args = process.argv.slice(2);
  assert(args.every(a => a === '--check'), 'Допустимий параметр: --check.');
  const originals = {}, normalized = {};
  for (const [k, p] of Object.entries(files)) {
    originals[k] = fs.readFileSync(p, 'utf8');
    normalized[k] = originals[k].replace(/\r\n/g, '\n');
  }
  const out = transform(normalized);
  if (args.includes('--check')) { console.log('Перевірка пройшла. Файли не змінено.'); return; }
  const backup = fs.mkdtempSync(path.join(os.tmpdir(), 'language-trainer-ranking-'));
  for (const [k, p] of Object.entries(files)) {
    const dest = path.join(backup, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, originals[k], 'utf8');
  }
  try {
    for (const [k, p] of Object.entries(files)) {
      if (out[k] === null) fs.unlinkSync(p);
      else fs.writeFileSync(p, originals[k].includes('\r\n') ? out[k].replace(/\n/g, '\r\n') : out[k], 'utf8');
    }
  } catch (error) {
    for (const [k, p] of Object.entries(files)) fs.writeFileSync(p, originals[k], 'utf8');
    throw error;
  }
  console.log('Готово: рейтинг у кінці Історії, вкладка Прогрес і графік видалені.');
  console.log('Резервна копія вихідних файлів: ' + backup);
  console.log('Наступні кроки: npm run build, npm run dev, git diff');
}
if (require.main === module) {
  try { run(); } catch (e) { console.error('Патч не застосовано: ' + e.message); process.exitCode = 1; }
}
module.exports = { transform };

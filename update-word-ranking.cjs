// Run from the language-trainer repository root: node update-word-ranking.cjs
// Updates only the active React progress page and legacy analytics controller.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');

const edits = {
  'public/legacy/script.js': [
    // Every recorded attempt counts, not only the first successful one.
    ['d = { correct: new Set(), attempts: 0 }', 'd = { attempts: 0 }'],
    ['first: null,\n          last: r.finishedAt,', 'first: r.finishedAt,\n          last: r.finishedAt,'],
    ['map.set(key, w)\n      }\n      w.last', 'map.set(key, w)\n        firstDays.set(day, (firstDays.get(day) || 0) + 1)\n      }\n      w.last'],
    [`      if (a.ok) {
        w.right++
        d.correct.add(key)
        if (!w.first) {
          w.first = r.finishedAt
          firstDays.set(day, (firstDays.get(day) || 0) + 1)
        }
      }`, '      if (a.ok) w.right++'],
    ['items: [...map.values()].filter(w => w.right > 0)', 'items: [...map.values()]'],
    // Count all attempts in the graph, including days before the selected period.
    ['for (const [d, n] of data.firstDays) if (d < first) sum += n', 'for (const [d, day] of data.daily) if (d < first) sum += day.attempts'],
    ['sum += newWords', 'sum += day?.attempts || 0'],
    ['daily: day?.correct.size || 0', 'daily: day?.attempts || 0'],
    ['Правильно відгадано сьогодні', 'Відповідей сьогодні'],
    ['Усього відгаданих слів', 'Усього відповідей'],
    ['правильно відгадані різні слова за день', 'кількість відповідей за день'],
    ['накопичена кількість відгаданих слів', 'накопичена кількість відповідей'],
    ['Усього: ${p.total} · Нових: ${p.newWords} · За день: ${p.daily}', 'Усього відповідей: ${p.total} · За день: ${p.daily}'],
    // Rank is stable across search and alternative sorting.
    ['    attempts: (a, b) => b.total - a.total\n  }\n  filtered.sort((a, b) => cmp[mode](a, b) || a.term.localeCompare(b.term))', `    attempts: (a, b) => b.total - a.total,
    correct: (a, b) => b.right - a.right,
    errors: (a, b) => (b.total - b.right) - (a.total - a.right)
  }
  const byAttempts = (a, b) => cmp.attempts(a, b) || a.term.localeCompare(b.term)
  const ranks = new Map([...data.items].sort(byAttempts).map((w, i) => [w, i + 1]))
  filtered.sort((a, b) => (cmp[mode] || cmp.attempts)(a, b) || a.term.localeCompare(b.term))`],
    ['Поки що немає вивчених слів. Пройди тест, щоб почати.', 'Поки що немає відповідей. Пройди тест, щоб почати.'],
    ["term.append(element('strong', w.term))\n    if (w.tags.length)", "term.append(element('strong', `${ranks.get(w)}. ${w.term}`))\n    if (w.tags.length)"],
    ["[`${w.right} / ${w.total}`, 'good'],", "[String(w.right), 'good'],\n      [String(w.total - w.right), 'bad'],"],
    // The old 'recent' default was saved in localStorage. Start the new ranking
    // with its new default, then remember the user's future selections.
    ["learnedSort: $('learnedSort').value,", "wordRankingSort: $('learnedSort').value,"],
    ["    for (const id of ['dictionaryTag', 'learnedSort'])\n      if ([...$(id).options].some(o => o.value === p[id])) $(id).value = p[id]", `    for (const id of ['dictionaryTag', 'learnedSort']) {
      const value = id === 'learnedSort' ? p.wordRankingSort : p[id]
      if ([...$(id).options].some(o => o.value === value)) $(id).value = value
    }`],
  ],
  'src/pages/Progress.jsx': [
    ['Історія засвоєння лексики за результатами тестів', 'Статистика відповідей у тестах'],
    ['Слів із правильною відповіддю', 'Слів із відповідями'],
    ['Вперше відгадано за рік', 'Вперше перевірено за рік'],
    ['Усього відгаданих слів', 'Усього відповідей'],
    ['Загальний прогрес', 'Усі відповіді'],
    ['Слова за день', 'Відповіді за день'],
    ['Графік навчання за рік', 'Графік відповідей'],
    ['Вивчені слова ', 'Рейтинг слів '],
    ['Пошук вивчених слів', 'Пошук слів у рейтингу'],
    ['Сортування вивчених слів', 'Сортування рейтингу слів'],
    [`<select id="learnedSort" aria-label="Сортування рейтингу слів">
              <option value="recent">Остання перевірка</option>
              <option value="first">Нещодавно вивчені</option>
              <option value="az">A → Z</option>
              <option value="accuracy">Найнижча точність</option>
              <option value="attempts">Найбільше спроб</option>`, `<select id="learnedSort" aria-label="Сортування рейтингу слів" defaultValue="attempts">
              <option value="attempts">Найбільше відповідей</option>
              <option value="correct">Найбільше правильних</option>
              <option value="errors">Найбільше помилок</option>
              <option value="recent">Остання перевірка</option>
              <option value="first">Перша перевірка (найновіші)</option>
              <option value="az">A → Z</option>
              <option value="accuracy">Найнижча точність</option>`],
    ['Слово потрапляє сюди після першої правильної відповіді. Це показник перевіреного пригадування, а не гарантія довготривалого запам’ятовування.', 'Рейтинг за кількістю спроб, включно з правильними, неправильними та пропущеними відповідями. Номер біля слова — його місце за кількістю спроб.'],
    ['Поки що немає вивчених слів.', 'Поки що немає відповідей.'],
    ['<th>Слово / теги</th>', '<th>Місце · Слово / теги</th>'],
    ['<th>Перша правильна</th>', '<th>Перша спроба</th>'],
    ['<th>Правильно</th>', '<th>Правильно</th>\n                <th>Помилки / пропуски</th>'],
  ],
};

function transform(text, replacements, file) {
  const crlf = text.includes('\r\n');
  let result = text.replace(/\r\n/g, '\n');
  for (const [from, to] of replacements) {
    const index = result.indexOf(from);
    if (index < 0 || result.indexOf(from, index + from.length) !== -1) {
      throw new Error(`${file}: expected exactly one match: ${from.slice(0, 100)}. No changes written.`);
    }
    result = result.slice(0, index) + to + result.slice(index + from.length);
  }
  return crlf ? result.replace(/\n/g, '\r\n') : result;
}

function verifyAnalytics(js) {
  // Verify syntax of the full controller, then isolate pure analytics for tests.
  new vm.Script(js);
  const start = js.indexOf('function learningData ()');
  const end = js.indexOf('function svgNode (', start);
  assert.ok(start >= 0 && end > start);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const old = new Date(today); old.setDate(today.getDate() - 40);
  const record = (date, answers, mode) => ({ finishedAt: date.toISOString(), answers, mode });
  const context = {
    words: [{ term: 'alpha', tags: ['Work'] }, { term: 'unused', tags: [] }],
    normalize: s => s.normalize('NFC').trim().replace(/\s+/g, ' '),
    localDay: value => { const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; },
    testHistory: [
      record(today, [{ term: 'alpha', ok: false }, { term: 'beta', ok: false }, { term: 'gamma', ok: false, answer: '' }]),
      record(yesterday, [{ term: 'alpha', ok: true }, { term: 'beta', ok: false }]),
      record(old, [{ term: 'alpha', ok: true }]),
      record(today, [{ term: 'excluded', ok: true }], 'ai-c1'),
    ],
  };
  vm.createContext(context);
  vm.runInContext(js.slice(start, end) + '\nthis.data = learningData(); this.period = learningPeriod(30, data);', context);
  const { data, period } = context;
  assert.deepEqual(Array.from(data.items, w => [w.term, w.total, w.right]), [['alpha', 3, 2], ['beta', 2, 0], ['gamma', 1, 0]]);
  assert.equal(data.items[1].first, yesterday.toISOString());
  assert.equal(period.baseline, 1);
  assert.equal(period.points.at(-1).daily, 3);
  assert.equal(period.points.at(-1).total, 6);
  assert.equal(period.points.reduce((n, p) => n + p.newWords, 0), 2);
  context.testHistory = [];
  vm.runInContext('this.data = learningData(); this.period = learningPeriod(30, data);', context);
  assert.equal(context.data.items.length, 0);
  assert.equal(context.period.points.at(-1).total, 0);
}

function main() {
  const changes = Object.entries(edits).map(([name, replacements]) => {
    const file = path.resolve(name);
    const original = fs.readFileSync(file, 'utf8');
    return { file, original, updated: transform(original, replacements, name) };
  });
  verifyAnalytics(changes[0].updated);
  // All expected fragments and analytics tests must pass before any write.
  const written = [];
  try {
    for (const change of changes) {
      written.push(change);
      fs.writeFileSync(change.file, change.updated, 'utf8');
    }
  } catch (error) {
    for (const change of written) fs.writeFileSync(change.file, change.original, 'utf8');
    throw error;
  }
  console.log('Рейтинг слів оновлено. Перевірки статистики пройдено.');
  console.log('Переглянь зміни: git diff. Запусти збірку: npm run build.');
}
if (require.main === module) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { edits, transform, verifyAnalytics };

'use strict';
// Run from the project root. Only source/UI files are changed.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const MARK = '/* Dictionary disclosure polish */';
const CSS = `
${MARK}
#dictionary .dictionary-head {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  align-items: center;
  justify-content: space-between;
}
#dictionary .dictionary-head h2 { flex: 0 0 auto; }
#dictionary .dictionary-tools { flex: 1 1 250px; justify-content: flex-end; }
#dictionary .word-search { max-width: 100%; }
#dictionary .dictionary-file-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}
#dictionary #importDictionary {
  background: var(--green-soft, #effbe3);
  color: var(--green-dark, #367d07);
  border-color: #c4dfa9;
  font-weight: 750;
}
#dictionary #importDictionary:not(:disabled):hover { background: #e2f5cf; border-color: #a9d38c; }
#dictionary #wordList > .word {
  grid-template-columns: minmax(0, .8fr) minmax(0, 1.4fr) auto;
  align-items: start;
  gap: 14px;
  padding: 14px 0;
}
#dictionary #wordList > .word > :first-child { min-width: 0; padding-top: 5px; }
#dictionary #wordList > .word > :first-child > strong { font-size: 15px; line-height: 1.4; }
#dictionary #wordList > .word > .actions { padding-top: 4px; flex-wrap: nowrap; }
#dictionary .word .dictionary-questions,
#dictionary .word .dictionary-questions[open] {
  min-width: 0;
  width: 100%;
  align-self: start;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #f8faf6;
  transition: background-color 200ms ease, border-color 200ms ease;
}
#dictionary .word .dictionary-questions[open] { background: #f1f6ee; border-color: #c9dbc1; }
#dictionary .dictionary-questions > summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 9px;
  padding: 9px 11px;
  min-height: 42px;
  list-style: none;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.35;
  user-select: none;
  cursor: pointer;
  transition: background-color 180ms ease;
}
#dictionary .dictionary-questions > summary::-webkit-details-marker { display: none; }
#dictionary .dictionary-questions > summary::marker { content: ''; }
#dictionary .dictionary-questions > summary:hover { background: #eaf3e4; }
#dictionary .dictionary-questions > summary::after {
  content: '';
  width: 8px;
  height: 8px;
  flex: none;
  margin-left: auto;
  margin-right: 3px;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: rotate(45deg);
  transition: transform 230ms ease;
}
#dictionary .dictionary-questions[open] > summary::after { transform: rotate(225deg); }
#dictionary .dictionary-questions .question-summary {
  margin: 0;
  color: #426e34;
  background: #e8f4df;
  border-radius: 20px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
#dictionary .dictionary-questions .question-summary.is-empty {
  background: #e9ece8;
  color: var(--muted);
}
#dictionary .dictionary-question-list {
  display: grid;
  gap: 8px;
  padding: 0 8px 8px;
  min-width: 0;
  counter-reset: dictionary-preview;
}
#dictionary .dictionary-questions .question-preview {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 10px 11px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface, #fff);
  white-space: normal;
  transition: background-color 180ms ease, border-color 180ms ease;
}
#dictionary .dictionary-questions .question-preview.is-disabled { background: #f6f7f5; }
#dictionary .dictionary-questions .preview-content { display: grid; gap: 5px; min-width: 0; }
#dictionary .dictionary-questions .preview-heading { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
#dictionary .dictionary-questions .preview-number {
  display: inline-grid;
  place-items: center;
  min-width: 23px;
  min-height: 23px;
  padding: 2px 4px;
  border-radius: 7px;
  background: #eef2ed;
  color: var(--muted);
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
#dictionary .dictionary-questions .preview-heading .badge { font-size: 11px; padding: 3px 7px; }
#dictionary .dictionary-questions .preview-prompt { font-size: 14px; line-height: 1.55; white-space: pre-wrap; }
#dictionary .dictionary-questions .preview-prompt:empty { display: none; }
#dictionary .dictionary-questions .preview-answer {
  display: block;
  border-radius: 7px;
  padding: 6px 8px;
  background: #f0f7e9;
  color: #386026;
  font-size: 12px;
  font-weight: 700;
  white-space: pre-wrap;
}
#dictionary .dictionary-questions .is-disabled .preview-answer { color: var(--muted); background: #ecefec; }
#dictionary .dictionary-questions .preview-note { font-size: 12px; color: var(--muted); white-space: pre-wrap; }
#dictionary .dictionary-questions .preview-content > .muted { font-size: 12px; white-space: pre-wrap; }
#dictionary .dictionary-questions .preview-content > .hint { margin: 1px 0 0; font-size: 11px; }
#dictionary .dictionary-questions .photo-small { max-width: min(100%, 220px); max-height: 150px; height: auto; margin: 2px 0; }
#dictionary .dictionary-questions .flag-btn { flex: none; }
/* Native details retain keyboard navigation and the open state used by render(). */
@supports (interpolate-size: allow-keywords) and selector(details::details-content) and (transition-behavior: allow-discrete) {
  #dictionary .dictionary-questions { interpolate-size: allow-keywords; }
  #dictionary .dictionary-questions::details-content {
    block-size: 0;
    overflow: clip;
    opacity: 0;
    transition: block-size 240ms cubic-bezier(.2,.7,.2,1), opacity 180ms ease, content-visibility 240ms allow-discrete;
  }
  #dictionary .dictionary-questions[open]::details-content { block-size: auto; opacity: 1; }
}
@supports not ((interpolate-size: allow-keywords) and selector(details::details-content) and (transition-behavior: allow-discrete)) {
  #dictionary .dictionary-questions[open] > .dictionary-question-list { animation: dictionary-appear 180ms ease-out both; }
  @keyframes dictionary-appear { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
}
@media (max-width: 760px) {
  #dictionary #wordList > .word { grid-template-columns: minmax(0,1fr) auto; gap: 8px 10px; }
  #dictionary #wordList > .word > .dictionary-questions { grid-column: 1 / -1; grid-row: 2; }
  #dictionary #wordList > .word > .actions { grid-column: 2; grid-row: 1; }
}
@media (max-width: 540px) {
  #dictionary .dictionary-tools { order: 3; flex-basis: 100%; justify-content: stretch; }
  #dictionary .dictionary-head h2 { flex-basis: 100%; }
  #dictionary .dictionary-file-actions { flex: 1 1 100%; }
}
@media (prefers-reduced-motion: reduce) {
  #dictionary .dictionary-questions,
  #dictionary .dictionary-questions > summary,
  #dictionary .dictionary-questions > summary::after,
  #dictionary .dictionary-questions::details-content,
  #dictionary .dictionary-questions .question-preview { transition: none; }
  #dictionary .dictionary-question-list { animation: none !important; }
}
`;
function once(s, re, replacement, label) {
  const matches = [...s.matchAll(new RegExp(re.source, re.flags.replace('g','')+'g'))];
  if (matches.length !== 1) throw Error(`${label}: знайдено ${matches.length} збігів замість одного. Файли не змінено.`);
  return s.replace(re, replacement);
}
function patchPage(s) {
  return once(s, /<div\s+style=\{\{\s*display:\s*['"]flex['"],\s*gap:\s*['"]7px['"],\s*alignItems:\s*['"]center['"],\s*justifySelf:\s*['"]end['"]\s*\}\}\s*>\s*<button\s+id=['"]importDictionary['"][\s\S]*?<\/button>/, old => old
    .replace(/<div[\s\S]*?>/, "<div className='dictionary-file-actions'>")
    .replace(/title=['"][^'"]*['"]/, "title='Додати нові слова з JSON-файлу, не замінюючи словник'")
    .replace(/>\s*↑\s*Імпорт\s*<\/button>/, '>\n              ↑ Додати з файлу\n            </button>'), 'Кнопка додавання слів');
}
function patchEngine(s) {
  // Preserve all existing test eligibility logic, including globally hidden types.
  s = once(s, /summary\.replaceChildren\(\s*document\.createTextNode\(`Запитань: \$\{w\.questions\.length\}`\),\s*element\('span', `· у тесті \$\{active\}`, 'question-summary'\)\s*\)/, `summary.replaceChildren(
    element('span', \`Запитань: \${w.questions.length}\`, 'dictionary-question-count'),
    element('span', \`У тесті: \${active} / \${w.questions.length}\`, 'question-summary' + (active ? '' : ' is-empty'))
  )`, 'Лічильник запитань');
  s = once(s, /const details = document\.createElement\('details'\)\s*\n\s*details\.dataset\.wordId = w\.id/, `const details = document.createElement('details')
    details.className = 'dictionary-questions'
    details.dataset.wordId = w.id`, 'Контейнер розкриття');
  s = once(s, /details\.append\(summary\)\s*\n\s*for \(const q of w\.questions\) \{/, `const questionList = element('div', '', 'dictionary-question-list')
    details.append(summary, questionList)
    for (const [questionIndex, q] of w.questions.entries()) {`, 'Список запитань');
  s = once(s, /const content = element\('div', '', 'preview-content'\)\s*\n\s*content\.append\(\s*(element\('span', [^\n]+?, 'badge'\)),\s*element\('div', q\.prompt\),\s*element\('div', 'Відповідь: ' \+ answersFor\(w, q\)\.join\(' \/ '\), 'muted'\)\s*\)/, (_, badge) => `const content = element('div', '', 'preview-content')
      const heading = element('div', '', 'preview-heading')
      heading.append(
        element('span', String(questionIndex + 1).padStart(2, '0'), 'preview-number'),
        ${badge}
      )
      content.append(
        heading,
        element('div', q.prompt, 'preview-prompt'),
        element('div', 'Відповідь: ' + answersFor(w, q).join(' / '), 'preview-answer')
      )`, 'Картка запитання');
  s = once(s, /preview\.append\(content, flag\)\s*\n\s*details\.append\(preview\)/, `if (q.note) content.append(element('div', 'Пояснення: ' + q.note, 'preview-note'))
      preview.append(content, flag)
      questionList.append(preview)`, 'Пояснення та картки');
  s = s.replace('alert(`Імпортовано: ${result.added}. Пропущено: ${result.skipped}.`)', 'alert(`Додано слів: ${result.added}. Пропущено: ${result.skipped}.`)')
    .replace("alert(`Імпорт не виконано. ${error?.message || 'Невідома помилка.'}`)", "alert(`Не вдалося додати слова з файлу. ${error?.message || 'Невідома помилка.'}`)");
  new vm.Script(s, {filename: 'public/legacy/script.js'});
  return s;
}
function patchAll(old) {
  if (old[2].includes(MARK)) {
    if (old[0].includes('dictionary-file-actions') && old[1].includes('dictionary-question-list')) return old;
    throw Error('Виявлено частково застосований патч. Файли не змінено.');
  }
  const page = patchPage(old[0]);
  if (!page.includes('↑ Додати з файлу')) throw Error('Не вдалося перейменувати кнопку. Файли не змінено.');
  return [page,patchEngine(old[1]),old[2].trimEnd()+'\n'+CSS+'\n'];
}
function main() {
  const files = ['src/pages/Dictionary.jsx','public/legacy/script.js','src/styles.css'];
  const old = files.map(f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'));
  const next = patchAll(old);
  if(next===old) { console.log('Патч уже застосовано.'); return; }
  if(process.argv.includes('--dry-run')) {console.log('Перевірка пройшла. Буде змінено: '+files.join(', ')); return;}
  const backup = fs.mkdtempSync(path.join(os.tmpdir(),'language-trainer-dictionary-ui-'));
  for(const f of files) {const dest=path.join(backup,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(f,dest);}
  try { files.forEach((f,i)=>fs.writeFileSync(f,next[i])); }
  catch(e) {files.forEach(f=>fs.copyFileSync(path.join(backup,f),f));throw e;}
  console.log('Готово. Резервні копії коду: '+backup);
  console.log('npm run build / npm run dev');
}
if(require.main===module) try {main();} catch(e) {console.error(e.message);process.exitCode=1;}
module.exports={patchAll,patchPage,patchEngine,CSS};

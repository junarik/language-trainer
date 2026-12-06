'use strict';
// Run after polish-dictionary-ui.cjs, from the project root.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const MARK = '/* Dictionary full-width accordion cards */';
const CSS = `
${MARK}
#dictionary #wordList {
  display: grid;
  gap: 9px;
  margin-top: 12px;
}
#dictionary #wordList > .word {
  --row-actions-width: 100px;
  display: block;
  position: relative;
  padding: 0;
  border: 0;
  min-width: 0;
  background: transparent;
}
#dictionary #wordList > .word > .dictionary-questions,
#dictionary #wordList > .word > .dictionary-questions[open] {
  padding: 0;
  margin: 0;
  width: 100%;
  background: var(--surface, #fff);
  border: 1px solid var(--line);
  border-radius: 15px;
  transition: border-color 200ms ease, box-shadow 200ms ease;
}
#dictionary #wordList > .word > .dictionary-questions[open] {
  border-color: #b7cfa9;
  box-shadow: 0 3px 12px #294b2210;
}
#dictionary #wordList > .word > .dictionary-questions > summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 16px;
  align-items: center;
  gap: 10px 20px;
  padding: 12px calc(var(--row-actions-width) + 12px) 12px 16px;
  min-height: 78px;
  border-radius: 14px;
  color: var(--ink);
  font-weight: 500;
  outline-offset: -3px;
}
#dictionary #wordList > .word > .dictionary-questions > summary:hover { background: #f7faf4; }
#dictionary #wordList > .word > .dictionary-questions[open] > summary { background: #f4f8f0; border-radius: 14px 14px 0 0; }
#dictionary .dictionary-questions > summary:focus:not(:focus-visible) { outline: none; }
#dictionary .dictionary-questions > summary:focus-visible { outline: 2px solid var(--accent, #17699e); }
#dictionary .dictionary-questions > summary::after { margin: 0; color: var(--muted); justify-self: center; }
#dictionary .dictionary-word-identity { display: grid; gap: 3px; min-width: 0; }
#dictionary .dictionary-word-identity > strong { color: var(--ink); font-size: 19px; line-height: 1.3; font-weight: 800; overflow-wrap: anywhere; }
#dictionary .dictionary-word-identity > .hint { margin: 0; font-size: 11px; font-weight: 400; }
#dictionary .dictionary-word-identity > .tag-list { margin: 2px 0 0; }
#dictionary .dictionary-word-stats { display: grid; gap: 3px; justify-items: end; }
#dictionary .dictionary-word-stats > .dictionary-question-count { color: var(--ink); font-size: 13px; font-weight: 700; }
#dictionary .dictionary-word-stats > .question-summary { color: var(--green-dark, #367d07); background: transparent; padding: 0; font-size: 12px; font-weight: 600; }
#dictionary .dictionary-word-stats > .question-summary.is-empty { color: var(--muted); background: transparent; }
#dictionary #wordList > .word > .actions {
  position: absolute;
  z-index: 1;
  top: 20px;
  right: 12px;
  padding: 0;
  display: flex;
  gap: 6px;
  justify-content: flex-end;
  flex-wrap: nowrap;
}
#dictionary #wordList > .word > .actions > button { width: 36px; height: 36px; min-width: 36px; padding: 0; border-radius: 10px; }
#dictionary .dictionary-question-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: 13px 15px 15px;
  border-top: 1px solid var(--line);
  background: #f8faf6;
  border-radius: 0 0 14px 14px;
}
#dictionary .dictionary-questions .question-preview,
#dictionary .dictionary-questions .question-preview:last-child {
  grid-template-columns: minmax(0, 1fr) auto;
  border: 1px solid var(--line);
  border-left: 3px solid #a9c994;
  border-radius: 10px;
  padding: 14px 15px;
  gap: 16px;
}
#dictionary .dictionary-questions .question-preview.is-disabled { border-left-color: #c9ceca; background: #f7f8f6; }
#dictionary .dictionary-questions .preview-content { gap: 9px; }
#dictionary .dictionary-questions .preview-heading { gap: 9px; }
#dictionary .dictionary-questions .preview-number { background: transparent; color: var(--muted); min-width: 22px; padding: 0; font-size: 13px; font-weight: 700; }
#dictionary .dictionary-questions .preview-heading .badge { background: transparent; color: var(--accent); padding: 0; font-size: 12px; }
#dictionary .dictionary-questions .preview-prompt { color: var(--ink); font-size: 16px; font-weight: 600; line-height: 1.55; }
#dictionary .dictionary-questions .preview-answer { justify-self: start; max-width: 100%; padding: 7px 10px; font-size: 13px; line-height: 1.45; }
#dictionary .dictionary-questions .preview-note { font-size: 13px; line-height: 1.5; }
#dictionary .dictionary-questions .preview-content > .hint { font-size: 11px; }
#dictionary .dictionary-questions .flag-btn { width: 36px; height: 36px; border-radius: 10px; }
@media (max-width: 560px) {
  #dictionary #wordList > .word > .dictionary-questions > summary {
    grid-template-columns: minmax(0, 1fr) 16px;
    padding: 12px 12px 12px 13px;
    gap: 9px;
  }
  #dictionary .dictionary-word-identity { grid-column: 1 / -1; padding-right: var(--row-actions-width); min-height: 40px; }
  #dictionary .dictionary-word-stats { grid-column: 1; grid-row: 2; display: flex; align-items: center; flex-wrap: wrap; gap: 5px 12px; }
  #dictionary .dictionary-questions > summary::after { grid-column: 2; grid-row: 2; }
  #dictionary #wordList > .word > .actions { top: 12px; right: 12px; }
  #dictionary .dictionary-question-list { padding: 9px; gap: 8px; }
  #dictionary .dictionary-questions .question-preview { padding: 11px 10px; gap: 9px; }
  #dictionary .dictionary-questions .preview-prompt { font-size: 15px; }
}
@media (prefers-reduced-motion: reduce) {
  #dictionary #wordList > .word > .dictionary-questions { transition: none; }
}
`;
function once(s, re, replacement, label) {
  const count = [...s.matchAll(new RegExp(re.source, re.flags.replace('g','')+'g'))].length;
  if(count!==1) throw Error(`${label}: знайдено ${count} збігів замість одного. Файли не змінено.`);
  return s.replace(re,replacement);
}
function transform(engine, css) {
  const installed = css.includes(MARK);
  if (installed && engine.includes('dictionary-word-stats')) return [engine,css];
  if (installed || engine.includes('dictionary-word-stats')) throw Error('Виявлено частково застосований патч.');
  if (!css.includes('/* Dictionary disclosure polish */') || !engine.includes('dictionary-question-list')) throw Error('Спочатку застосуй polish-dictionary-ui.cjs.');
  // Operate only on the dictionary render loop, preserving its save/toggle callbacks.
  const start = engine.search(/function render\s*\(\s*\)\s*\{/);
  if(start<0) throw Error('Не знайдено render().');
  const end = engine.indexOf("$('wordList').append(row)",start);
  if(end<0) throw Error('Не знайдено кінець циклу словника.');
  let body = engine.slice(start,end);
  body = once(body, /\bterm\s*=\s*element\('div'\)/, "term = element('span', '', 'dictionary-word-identity')", 'Заголовок слова');
  const detailStart = body.indexOf("const details = document.createElement('details')");
  if(detailStart<0) throw Error('Не знайдено details.');
  body = once(body.slice(0,detailStart), /element\('div',\s*'Створено: /, "element('span', 'Створено: ", 'Дата слова') + body.slice(detailStart);
  // Some fixture/older versions have no tags in this loop. In production the wrapper is a span.
  body = body.replace(/const tags = element\('div', '', 'tag-list'\)/, "const tags = element('span', '', 'tag-list')");
  body = once(body, /const summary = element\('summary'\)\s*\n\s*updateQuestionSummary\(summary, w\)/, `const summary = element('summary')
    const summaryStats = element('span', '', 'dictionary-word-stats')
    updateQuestionSummary(summaryStats, w)
    summary.append(term, summaryStats)`, 'Структура заголовка');
  body = once(body, /toggleQuestion\(w, q, flag, preview, summary\)/, 'toggleQuestion(w, q, flag, preview, summaryStats)', 'Оновлення лічильника');
  body = once(body, /row\.append\(term,\s*details,\s*actions\)/, 'row.append(details, actions)', 'Розміщення картки');
  const next=engine.slice(0,start)+body+engine.slice(end);
  new vm.Script(next,{filename:'public/legacy/script.js'});
  return [next,css.trimEnd()+'\n'+CSS+'\n'];
}
function main(){
  const files=['public/legacy/script.js','src/styles.css'];
  const old=files.map(f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'));
  const next=transform(...old);
  if(next.every((s,i)=>s===old[i])) {console.log('Патч уже застосовано.');return;}
  if(process.argv.includes('--dry-run')) {console.log('Перевірено: '+files.join(', '));return;}
  const backup=fs.mkdtempSync(path.join(os.tmpdir(),'lt-dictionary-cards-'));
  for(const f of files){const dest=path.join(backup,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(f,dest);}
  try {files.forEach((f,i)=>fs.writeFileSync(f,next[i]));}
  catch(e){files.forEach(f=>fs.copyFileSync(path.join(backup,f),f));throw e;}
  console.log('Готово. Копії коду: '+backup);
}
if(require.main===module)try{main();}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={transform,CSS};

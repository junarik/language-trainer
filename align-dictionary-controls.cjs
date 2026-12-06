'use strict';
// Run from the project root after fix-dictionary-layout.cjs.
// CSS only; keeps the native details/summary and all application logic intact.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const MARK = '/* Dictionary header alignment v4 */';
const CSS = `
${MARK}
#dictionary #wordList > .word.dictionary-compact-row {
  --dict-action-space: 96px;
}
#dictionary #wordList > .dictionary-compact-row > .dictionary-questions > summary {
  align-items: center;
  column-gap: 12px;
}
#dictionary .dictionary-compact-row .dictionary-word-stats {
  align-items: center;
  justify-content: flex-end;
  flex-wrap: nowrap;
  font-variant-numeric: tabular-nums;
  gap: 8px;
}
#dictionary .dictionary-compact-row .dictionary-question-count {
  min-inline-size: 88px;
  text-align: end;
  line-height: 1.4;
}
#dictionary .dictionary-compact-row .question-summary {
  min-inline-size: 94px;
  text-align: center;
  line-height: 1.4;
}
/* A symmetric chevron, centered on its grid cell in either state. */
#dictionary #wordList > .dictionary-compact-row > .dictionary-questions > summary::after {
  display: block;
  align-self: center;
  justify-self: center;
  width: 16px;
  height: 16px;
  margin: 0;
  border: 0;
  background-color: currentColor;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 6 L8 10 L12 6' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 100% 100% no-repeat;
  transform: rotate(0deg);
  transition: transform 230ms ease;
}
#dictionary #wordList > .dictionary-compact-row > .dictionary-questions[open] > summary::after {
  transform: rotate(180deg);
}
#dictionary #wordList > .dictionary-compact-row > .actions {
  top: 39px;
  right: 10px;
  transform: translateY(-50%);
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0;
}
#dictionary #wordList > .dictionary-compact-row > .actions > button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 34px;
  width: 34px;
  min-width: 34px;
  height: 34px;
  min-height: 34px;
  padding: 0;
  margin: 0;
  line-height: 1;
}
#dictionary #wordList > .dictionary-compact-row > .actions > button svg {
  display: block;
  flex-shrink: 0;
}
/* Fallback for older browsers: keep the current two-line mobile header. */
@media (max-width:660px) {
  #dictionary .dictionary-compact-row .dictionary-word-stats {
    justify-content: flex-start;
    flex-wrap: wrap;
    gap: 4px 8px;
  }
  #dictionary .dictionary-compact-row .dictionary-question-count,
  #dictionary .dictionary-compact-row .question-summary {
    min-inline-size: 0;
    text-align: start;
  }
  #dictionary #wordList > .dictionary-compact-row > .actions { top: 30px; }
}
/* Scope the anchor to each word, rather than centering on the open panel.
   This follows the actual stats position even when tags or long terms wrap. */
@supports (anchor-scope: --dictionary-header-stats) and (top: anchor(center)) {
  #dictionary #wordList > .word.dictionary-compact-row {
    anchor-scope: --dictionary-header-stats;
  }
  #dictionary .dictionary-compact-row .dictionary-word-stats {
    anchor-name: --dictionary-header-stats;
  }
  #dictionary #wordList > .dictionary-compact-row > .actions {
    position-anchor: --dictionary-header-stats;
    top: anchor(center);
  }
  @media (max-width:660px) {
    #dictionary #wordList > .dictionary-compact-row > .dictionary-questions > summary {
      grid-template-columns: minmax(0,1fr) 24px 74px;
      gap: 8px;
      padding: 10px;
    }
    #dictionary .dictionary-compact-row .dictionary-word-identity {
      grid-column: 1 / -1;
      padding-right: 0;
      min-height: 0;
    }
    #dictionary .dictionary-compact-row .dictionary-word-stats {
      grid-column: 1;
      grid-row: 2;
      min-height: 34px;
    }
    #dictionary #wordList > .dictionary-compact-row > .dictionary-questions > summary::after {
      grid-column: 2;
      grid-row: 2;
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  #dictionary #wordList > .dictionary-compact-row > .dictionary-questions > summary::after { transition: none; }
}
`;
function transform(source) {
  if (!source.includes('/* Dictionary compact rows v3 */')) throw Error('Спочатку застосуй fix-dictionary-layout.cjs. Файли не змінено.');
  if (source.includes(MARK)) return source;
  return source.trimEnd() + '\n' + CSS + '\n';
}
function main() {
  const file = 'src/styles.css';
  const original = fs.readFileSync(file, 'utf8');
  const updated = transform(original);
  if (original === updated) { console.log('Патч уже застосовано.'); return; }
  if (process.argv.includes('--dry-run')) { console.log('Перевірено: '+file); return; }
  const backup = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-dictionary-alignment-'));
  const dest = path.join(backup, file);
  fs.mkdirSync(path.dirname(dest), {recursive:true});
  fs.copyFileSync(file, dest);
  try { fs.writeFileSync(file, updated); }
  catch (error) { fs.copyFileSync(dest, file); throw error; }
  console.log('Готово. Резервна копія CSS: '+dest);
}
if (require.main === module) try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
module.exports = {transform, CSS};

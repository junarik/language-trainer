import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('fixed illustration instructions follow the saved interface locale in both datasets', () => {
  const run = `globalThis.localStorage = {getItem: key => key.includes('interface-language') ? process.argv[1] : process.argv[2]};
    const {displayExercisePrompt, uiLocale} = await import('./src/i18n/index.js');
    const {readStudyLanguage} = await import('./src/services/studyLanguage.js');
    console.log(JSON.stringify([uiLocale, readStudyLanguage(), displayExercisePrompt('Which word matches the illustration?'), displayExercisePrompt('Welches Wort passt zur Illustration?'), displayExercisePrompt('Das Haus ist groß.')]));`;
  for (const [locale, label] of Object.entries({en:'Which word matches the illustration?',de:'Welches Wort passt zur Illustration?',uk:'Яке слово відповідає ілюстрації?'})) {
    for (const study of ['de','en']) {
      const result = JSON.parse(execFileSync(process.execPath, ['--input-type=module','-e',run,locale,study], {cwd:new URL('../',import.meta.url),encoding:'utf8'}));
      assert.deepEqual(result,[locale,study,label,label,'Das Haus ist groß.']);
    }
  }
});
test('document opts out of browser translation of mixed-language content', () => {
  assert.match(readFileSync(new URL('../index.html',import.meta.url),'utf8'), /<html\b[^>]*translate="no"/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitManualWordRows, insertManualWordRow, removeManualWordRow, pasteManualWordRows } from '../src/services/manualWordRows.js';
import { parseManualTrainingWords } from '../src/services/manualTrainingWords.js';
import { translate } from '../src/i18n/index.js';

test('an empty draft renders one field; Enter on a filled field creates and focuses the next field', () => {
  assert.deepEqual(splitManualWordRows(''), ['']);
  assert.deepEqual(insertManualWordRow('in Betracht ziehen', 0), { draft: 'in Betracht ziehen\n', focus: 1 });
  assert.deepEqual(insertManualWordRow('in Betracht ziehen\n', 1), { draft: 'in Betracht ziehen\n', focus: 1 });
});
test('Enter inserts after the current field without losing later words and reuses an empty next field', () => {
  assert.deepEqual(insertManualWordRow('one\nthree', 0), { draft: 'one\n\nthree', focus: 1 });
  assert.deepEqual(insertManualWordRow('one\n\nthree', 0), { draft: 'one\n\nthree', focus: 1 });
});
test('removing a field preserves the other words and leaves at least one editable field', () => {
  assert.deepEqual(removeManualWordRow('one\ntwo\nthree', 1), { draft: 'one\nthree', focus: 1 });
  assert.deepEqual(removeManualWordRow('one\ntwo', 1), { draft: 'one', focus: 0 });
  assert.deepEqual(removeManualWordRow('one', 0), { draft: '', focus: 0 });
});
test('multiline paste creates separate fields and preserves multiword expressions and other rows', () => {
  const result = pasteManualWordRows('old\nexisting', 0, 'die Voraussetzung\r\nin Betracht ziehen\nberücksichtigen', 0, 3);
  assert.deepEqual(result, { draft: 'die Voraussetzung\nin Betracht ziehen\nberücksichtigen\nexisting', focus: 2 });
  assert.deepEqual(parseManualTrainingWords(result.draft).map(w => w.term), ['die Voraussetzung', 'in Betracht ziehen', 'berücksichtigen', 'existing']);
  assert.deepEqual(pasteManualWordRows('take account\nnext', 0, 'into\n', 5, 5), { draft: 'take into\naccount\nnext', focus: 1 });
});
test('the existing parser still controls duplicate and limit validation, not the editor', () => {
  const draft = pasteManualWordRows('', 0, '1. overcome\n2. overcome\n3. take into account', 0, 0).draft;
  assert.deepEqual(parseManualTrainingWords(draft).map(w => w.term), ['overcome', 'take into account']);
  const long = pasteManualWordRows('', 0, Array.from({length:101}, (_, i) => `word-${i}`).join('\n'), 0, 0);
  assert.equal(splitManualWordRows(long.draft).length, 101);
  assert.throws(() => parseManualTrainingWords(long.draft), /no more than 100/);
});
test('numbered fields and buttons have labels in every interface language', () => {
  assert.equal(translate('en', 'Word or expression {0}', 3), 'Word or expression 3');
  assert.equal(translate('de', 'Word or expression {0}', 3), 'Wort oder Ausdruck 3');
  assert.equal(translate('uk', 'Word or expression {0}', 3), 'Слово або вираз 3');
  for (const locale of ['de', 'uk']) assert.notEqual(translate(locale, 'Add word or expression'), 'Add word or expression');
});

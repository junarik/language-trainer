import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const css = read('src/cursors.css');

test('custom cursors are local, small and have explicit native fallbacks', () => {
  assert.match(read('src/main.jsx'), /import "\.\/cursors\.css";/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) and \(forced-colors: none\)/);
  assert.match(css, /--lt-cursor-pointer: var\(--lt-theme-hand\) 11 3, pointer/);
  assert.match(css, /cursor: var\(--lt-theme-arrow\) 5 3, auto/);
  for (const prefix of ['', 'midnight-', 'amber-', 'lavender-']) {
    for (const name of ['arrow', 'hand']) {
      assert.ok(css.includes(`url('./assets/cursors/${prefix}${name}.svg')`));
      const svg = read(`src/assets/cursors/${prefix}${name}.svg`);
      assert.match(svg, /width="28" height="28" viewBox="0 0 28 28"/);
      assert.doesNotMatch(svg, /<script|<image|<animate|href=/);
    }
  }
  assert.match(css, /:root\[data-cursor-theme='system'\]\s*\{\s*--lt-cursor-pointer: pointer;\s*cursor: auto;/);
  assert.doesNotMatch(css, /cursor:\s*none|!important/);
});

test('cursor styling preserves editing and disabled control states', () => {
  assert.match(css, /:where\(textarea[^{}]*\[contenteditable\]:not\(\[contenteditable='false'\]\)\)\s*\{\s*cursor: text;/);
  assert.match(css, /:where\(:disabled, \[aria-disabled='true'\]\)\s*\{\s*--lt-cursor-pointer: not-allowed;/);
  for (const path of ['src/styles.css', 'src/pages/AITraining.css', 'src/pages/my-tests.css', 'src/components/DataManagement.css', 'src/components/training/gold-challenge.css']) {
    assert.match(read(path), /cursor: var\(--lt-cursor-pointer, pointer\)/, path);
    assert.doesNotMatch(read(path), /cursor:\s*pointer\s*;/, path);
  }
  assert.match(read('src/styles.css'), /#chartHit\s*\{\s*cursor: crosshair/);
});

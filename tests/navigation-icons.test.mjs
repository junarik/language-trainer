import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('legacy navigation icons are scoped to the app rail, not prompt module buttons', () => {
  const css = read('src/styles.css');
  const selectors = [...css.matchAll(/^\s*([^{}\r\n]*nav button::before)\s*\{/gm)]
    .map(match => match[1].trim());
  assert.ok(selectors.length >= 2, 'desktop and mobile icon rules exist');
  assert.ok(selectors.every(selector => selector === '.app-rail nav button::before'));
  assert.match(css, /\.app-rail nav button::before\s*\{[^}]*mask:\s*var\(--tab-icon\)/);
  assert.match(read('src/App.jsx'), /<aside className="app-rail"[^>]*>\s*<Header \/>\s*<Navigation \/>/);
});

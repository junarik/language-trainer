import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const ui = name => read(`src/components/ui/${name}`);

// Architecture guardrails: the shared controls are native presentation wrappers,
// not another learning engine. Behavioral and visual checks belong in a browser.
test('shared controls expose a small native, presentation-only API', () => {
  const entry = ui('index.js');
  for (const name of ['Button', 'Card', 'SelectField']) {
    assert.match(entry, new RegExp(`export \\{ ${name} \\} from './${name}\\.jsx'`));
    const source = ui(`${name}.jsx`);
    assert.doesNotMatch(source, /(?:services\/|i18n\/|localStorage|indexedDB|fetch\(|data-palette)/);
  }
  const button = ui('Button.jsx');
  assert.match(button, /type = 'button'/);
  assert.match(button, /<button \{\.\.\.props\} ref=\{ref\} type=\{type\} className=\{classes\}>/);
  assert.match(ui('Card.jsx'), /as: Element = 'div'/);
  assert.match(ui('Card.jsx'), /<Element \{\.\.\.props\}/);
  const field = ui('SelectField.jsx');
  assert.match(field, /<label[\s\S]*<span>\{label\}<\/span>[\s\S]*<select \{\.\.\.props\} ref=\{ref\}[\s\S]*\{children\}[\s\S]*<\/select>[\s\S]*<\/label>/);
});

test('shared styles opt in through component classes', () => {
  const shared = ['button.css', 'card.css', 'select-field.css'].map(ui).join('\n');
  assert.match(shared, /\.lt-button:focus-visible/);
  assert.match(shared, /\.lt-button:disabled/);
  assert.match(shared, /\.lt-button--selection\[aria-pressed='true'\]/);
  assert.match(shared, /prefers-reduced-motion: reduce/);
  assert.match(shared, /var\(--lt-card-padding, 22px\)/);
  assert.doesNotMatch(shared, /^\s*(?:button|label|select|nav|\.card)\s*[:\[{,.]/m);
  assert.doesNotMatch(shared, /:root|\[data-palette=/);
});

test('code map points to existing files and shared UI conventions', () => {
  const map = read('docs/code-map.md');
  for (const [, path] of map.matchAll(/`((?:src|public)\/[\w./-]+)`/g)) {
    assert.ok(existsSync(new URL('../' + path, import.meta.url)), path);
  }
  assert.match(read('AGENTS.md'), /docs\/code-map\.md/);
});

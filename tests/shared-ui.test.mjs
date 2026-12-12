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

test('AI Prompts uses the shared controls, retaining native options and the read-only reader', () => {
  const page = read('src/pages/AIPrompts.jsx');
  const reader = read('src/components/prompts/PromptExplorer.jsx');
  assert.match(page, /import \{ Button, SelectField \} from '..\/components\/ui\/index\.js'/);
  assert.match(reader, /import \{ Button, Card, SelectField \} from '..\/ui\/index\.js'/);
  assert.doesNotMatch(page + reader, /<(button|select|label)\b/);
  assert.match(reader, /<Card as="section" className="prompt-explorer" aria-labelledby=/);
  assert.match(reader, /<optgroup key=\{item.id\}/);
  assert.match(reader, /variant="selection"[\s\S]*aria-pressed=/);
  assert.match(reader, /navigator\.clipboard\.writeText\(preview\.prompt\)/);
  assert.match(reader, /full \? <pre[^>]*>\{preview\.prompt\}<\/pre>/);
  assert.match(reader, /formatPromptSection\(\{ body: block\.text, json: true \}\)/);
  assert.match(reader, /role="status">\{copyStatus\}/);
  assert.match(page, /<PromptFamilyPicker selected=\{familyId\} onSelect=\{setFamilyId\}/);
});

test('shared and feature styles opt in explicitly, keeping existing global rules untouched', () => {
  const shared = ['button.css', 'card.css', 'select-field.css'].map(ui).join('\n');
  assert.match(shared, /\.lt-button:focus-visible/);
  assert.match(shared, /\.lt-button:disabled/);
  assert.match(shared, /\.lt-button--selection\[aria-pressed='true'\]/);
  assert.match(shared, /prefers-reduced-motion: reduce/);
  assert.match(shared, /var\(--lt-card-padding, 22px\)/);
  const reader = read('src/components/prompts/prompt-explorer.css');
  const page = read('src/pages/ai-prompts.css');
  for (const css of [shared, reader, page]) {
    assert.doesNotMatch(css, /^\s*(?:button|label|select|nav|\.card)\s*[:\[{,.]/m);
    assert.doesNotMatch(css, /:root|\[data-palette=/);
  }
  assert.match(reader, /\.prompt-explorer \.prompt-explorer-reader/);
  assert.match(page, /\.ai-prompts-page \.prompt-family-grid/);
});

test('code map points to existing files and shared UI conventions', () => {
  const map = read('docs/code-map.md');
  for (const [, path] of map.matchAll(/`((?:src|public)\/[\w./-]+)`/g)) {
    assert.ok(existsSync(new URL('../' + path, import.meta.url)), path);
  }
  assert.match(read('AGENTS.md'), /docs\/code-map\.md/);
});

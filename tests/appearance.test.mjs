import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CURSOR_THEMES, CURSOR_THEME_KEY, DEFAULT_CURSOR_THEME, readCursorTheme, normalizeCursorTheme, applyCursorTheme, saveCursorTheme } from '../src/services/appearance.js';
import { translate } from '../src/i18n/index.js';
import { STUDY_LANGUAGE_KEY } from '../src/services/studyLanguage.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
function memoryStorage() {
  const values = new Map([[STUDY_LANGUAGE_KEY, 'de']]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('all cursor themes persist independently of study language and reload correctly', () => {
  const storage = memoryStorage();
  const root = { dataset: {} };
  assert.equal(readCursorTheme(storage), DEFAULT_CURSOR_THEME);
  assert.equal(CURSOR_THEMES.length, 5);
  for (const { id } of CURSOR_THEMES) {
    assert.equal(saveCursorTheme(id, storage, root), id);
    assert.equal(root.dataset.cursorTheme, id);
    assert.equal(storage.getItem(CURSOR_THEME_KEY), id);
    assert.equal(readCursorTheme(storage), id);
    const reloaded = { dataset: {} };
    applyCursorTheme(readCursorTheme(storage), reloaded);
    assert.equal(reloaded.dataset.cursorTheme, id);
    assert.equal(storage.getItem(STUDY_LANGUAGE_KEY), 'de');
  }
});

test('invalid or blocked appearance preferences fall back without changing a previous selection on write failure', () => {
  const storage = memoryStorage(), root = { dataset: {} };
  storage.setItem(CURSOR_THEME_KEY, 'invalid');
  assert.equal(readCursorTheme(storage), DEFAULT_CURSOR_THEME);
  assert.equal(normalizeCursorTheme(null), DEFAULT_CURSOR_THEME);
  assert.equal(readCursorTheme({ getItem() { throw Error('blocked'); } }), DEFAULT_CURSOR_THEME);
  applyCursorTheme('system', root);
  assert.throws(() => saveCursorTheme('amber', { setItem() { throw Error('blocked'); } }, root));
  assert.throws(() => saveCursorTheme('invalid', storage, root), RangeError);
  assert.equal(root.dataset.cursorTheme, 'system');
});

test('appearance stays in Settings and shares assets between previews and active cursor', () => {
  const page = read('src/pages/Settings.jsx'), tabs = read('src/components/SettingsTabs.jsx');
  const ui = read('src/components/AppearanceSettings.jsx'), css = read('src/cursors.css');
  assert.match(page, /<SettingsTabs>[\s\S]*<DataManagement \/>[\s\S]*<\/SettingsTabs>/);
  assert.match(tabs, /hidden=\{selected !== 'general'\}>\{children\}/);
  assert.match(tabs, /<AppearanceSettings \/>/);
  assert.match(ui, /CURSOR_THEMES.map/);
  assert.match(ui, /saveCursorTheme\(id\)/);
  assert.match(read('src/main.jsx'), /applyCursorTheme\(readCursorTheme\(\)\);[\s\S]*createRoot\(/);
  for (const theme of CURSOR_THEMES) {
    assert.ok(css.includes(`[data-cursor-preview='${theme.id}']`));
    for (const locale of ['de', 'uk']) {
      assert.notEqual(translate(locale, theme.label), theme.label);
      assert.notEqual(translate(locale, theme.description), theme.description);
    }
  }
});

import { PALETTES, TEXTURES, WORKSPACE_APPEARANCE, normalizeWorkspaceAppearance, readWorkspaceAppearance, applyWorkspaceAppearance, saveWorkspaceAppearance } from '../src/services/appearance.js';

test('workspace palettes and textures persist independently of each other and cursors', () => {
  const storage = memoryStorage(), root = { dataset: {} };
  saveCursorTheme('amber', storage, root);
  for (const palette of PALETTES) {
    for (const texture of TEXTURES) {
      saveWorkspaceAppearance('palette', palette.id, storage, root);
      saveWorkspaceAppearance('texture', texture.id, storage, root);
      const reloaded = { dataset: {} };
      for (const kind of Object.keys(WORKSPACE_APPEARANCE)) applyWorkspaceAppearance(kind, readWorkspaceAppearance(kind, storage), reloaded);
      assert.deepEqual(reloaded.dataset, { palette: palette.id, texture: texture.id });
      assert.equal(readCursorTheme(storage), 'amber');
      assert.equal(storage.getItem(STUDY_LANGUAGE_KEY), 'de');
    }
  }
  saveWorkspaceAppearance('palette', 'teal', storage, root);
  assert.equal(readWorkspaceAppearance('texture', storage), TEXTURES.at(-1).id);
});

test('workspace appearance defaults and failed saves do not overwrite existing preferences', () => {
  const storage = memoryStorage(), root = { dataset: {} };
  for (const [kind, { defaultId, key, options }] of Object.entries(WORKSPACE_APPEARANCE)) {
    assert.equal(readWorkspaceAppearance(kind, storage), defaultId);
    storage.setItem(key, 'invalid');
    assert.equal(readWorkspaceAppearance(kind, storage), defaultId);
    assert.equal(readWorkspaceAppearance(kind, { getItem() { throw Error('blocked'); } }), defaultId);
    const selected = options[1].id;
    saveWorkspaceAppearance(kind, selected, storage, root);
    assert.throws(() => saveWorkspaceAppearance(kind, defaultId, { setItem() { throw Error('blocked'); } }, root));
    assert.throws(() => saveWorkspaceAppearance(kind, 'invalid', storage, root), RangeError);
    assert.equal(root.dataset[kind], selected);
    assert.equal(readWorkspaceAppearance(kind, storage), selected);
  }
  assert.throws(() => normalizeWorkspaceAppearance('unknown', 'teal'), RangeError);
});

test('workspace options share live CSS definitions, are localized, and initialize before rendering', () => {
  const css = ['src/design/core.css', 'src/design/extensions/palettes.css', 'src/design/extensions/textures.css', 'src/workspace-appearance.css'].map(read).join('\n');
  const ui = read('src/components/WorkspaceAppearanceSettings.jsx');
  assert.match(read('src/components/AppearanceSettings.jsx'), /<WorkspaceAppearanceSettings\s*\/>/);
  assert.match(ui, /saveWorkspaceAppearance\(kind, id\)/);
  assert.match(read('src/main.jsx'), /applyWorkspaceAppearance\(kind, readWorkspaceAppearance\(kind\)\);[\s\S]*createRoot\(/);
  for (const [kind, { options, defaultId }] of Object.entries(WORKSPACE_APPEARANCE)) {
    for (const option of options) {
      assert.ok(css.includes(`[data-${kind}-preview='${option.id}']`));
      if (option.id !== defaultId) assert.ok(css.includes(`:root[data-${kind}='${option.id}']`));
      for (const locale of ['de', 'uk']) assert.notEqual(translate(locale, option.label), option.label);
    }
  }
  const dashboard = read('src/dashboard.css');
  assert.match(dashboard, /\.gap-choice\.is-correct \{[^}]*var\(--lt-success\)/);
  assert.match(dashboard, /\.gap-choice\.is-wrong \{[^}]*var\(--red\)/);
  assert.match(css, /body:has\(#trainingSession[^\n]*\),/);
});

test('reference design and optional palette extensions have separate ownership', () => {
  const core = read('src/design/core.css');
  const palettes = read('src/design/extensions/palettes.css');
  const textures = read('src/design/extensions/textures.css');
  const main = read('src/main.jsx');
  assert.match(core, /:root, \[data-palette-preview='teal'\], \.lt-core-ui\s*\{/);
  assert.match(core, /\.lt-core-ui\s*\{[^}]*--lt-chip-active: var\(--green-soft\)/);
  assert.match(core, /\[data-texture-preview='plain'\], \.lt-core-ui\s*\{ --lt-pattern: none/);
  assert.doesNotMatch(core, /:root\[data-(palette|texture)=/);
  assert.doesNotMatch(palettes + textures, /--(?:lt-success[\w-]*|red(?:-soft)?|lt-alternative-[\w-]+)\s*:/);
  const defaultTokens = [...core.matchAll(/--([\w-]+)\s*:/g)].map(match => match[1]);
  for (const token of ['bg', 'ink', 'green', 'surface', 'red', 'lt-success']) {
    assert.ok(defaultTokens.includes(token));
    const oldStyles = read('src/styles.css') + read('src/dashboard.css');
    assert.doesNotMatch(oldStyles, new RegExp(`--${token}\\s*:`));
  }
  assert.match(main, /import "\.\/design\/core\.css";[\s\S]*import "\.\/design\/extensions\/palettes\.css";[\s\S]*import "\.\/design\/extensions\/textures\.css";[\s\S]*import "\.\/workspace-appearance\.css";/);
});

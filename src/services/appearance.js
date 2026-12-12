// Browser-local appearance preferences, independent of study data and locale.
export const CURSOR_THEME_KEY = 'language-trainer-cursor-theme-v1';
export const DEFAULT_CURSOR_THEME = 'teal';
export const CURSOR_THEMES = Object.freeze([
  Object.freeze({ id: 'system', label: 'System cursor', description: 'Use your operating system’s cursor.' }),
  Object.freeze({ id: 'teal', label: 'Signature teal', description: 'The original Language Trainer design.' }),
  Object.freeze({ id: 'midnight', label: 'Midnight', description: 'A crisp monochrome pointer.' }),
  Object.freeze({ id: 'amber', label: 'Golden amber', description: 'Warm gold with a dark outline.' }),
  Object.freeze({ id: 'lavender', label: 'Soft lavender', description: 'A light violet, slim pointer.' }),
]);

export function normalizeCursorTheme(value) {
  return CURSOR_THEMES.some(theme => theme.id === value) ? value : DEFAULT_CURSOR_THEME;
}

export function readCursorTheme(storage) {
  try { return normalizeCursorTheme((storage ?? globalThis.localStorage)?.getItem(CURSOR_THEME_KEY)); }
  catch { return DEFAULT_CURSOR_THEME; }
}

export function applyCursorTheme(theme, root = globalThis.document?.documentElement) {
  const normalized = normalizeCursorTheme(theme);
  if (root) root.dataset.cursorTheme = normalized;
  return normalized;
}

export function saveCursorTheme(theme, storage = globalThis.localStorage, root = globalThis.document?.documentElement) {
  if (normalizeCursorTheme(theme) !== theme) throw new RangeError('Unsupported cursor theme');
  // Persist first, so a failed write cannot leave the UI and storage disagreeing.
  storage.setItem(CURSOR_THEME_KEY, theme);
  return applyCursorTheme(theme, root);
}

// The palette and texture are independent of one another and of cursor style.
export const PALETTES = Object.freeze([
  Object.freeze({ id: 'teal', label: 'Signature teal' }),
  Object.freeze({ id: 'ocean', label: 'Ocean blue' }),
  Object.freeze({ id: 'lavender', label: 'Lavender dusk' }),
  Object.freeze({ id: 'forest', label: 'Forest green' }),
  Object.freeze({ id: 'sand', label: 'Warm sand' }),
  Object.freeze({ id: 'rose', label: 'Dusty rose' }),
]);
export const TEXTURES = Object.freeze([
  Object.freeze({ id: 'plain', label: 'Plain' }),
  Object.freeze({ id: 'dots', label: 'Dot grid' }),
  Object.freeze({ id: 'grid', label: 'Graph paper' }),
  Object.freeze({ id: 'linen', label: 'Fine linen' }),
  Object.freeze({ id: 'diagonal', label: 'Diagonal lines' }),
]);
export const WORKSPACE_APPEARANCE = Object.freeze({
  palette: Object.freeze({ key: 'language-trainer-palette-v1', options: PALETTES, defaultId: 'teal', dataset: 'palette' }),
  texture: Object.freeze({ key: 'language-trainer-texture-v1', options: TEXTURES, defaultId: 'plain', dataset: 'texture' }),
});
function preference(kind) {
  if (!Object.hasOwn(WORKSPACE_APPEARANCE, kind)) throw new RangeError('Unsupported appearance preference');
  return WORKSPACE_APPEARANCE[kind];
}
export function normalizeWorkspaceAppearance(kind, value) {
  const { options, defaultId } = preference(kind);
  return options.some(option => option.id === value) ? value : defaultId;
}
export function readWorkspaceAppearance(kind, storage) {
  const { key, defaultId } = preference(kind);
  try { return normalizeWorkspaceAppearance(kind, (storage ?? globalThis.localStorage)?.getItem(key)); }
  catch { return defaultId; }
}
export function applyWorkspaceAppearance(kind, value, root = globalThis.document?.documentElement) {
  const normalized = normalizeWorkspaceAppearance(kind, value);
  if (root) root.dataset[preference(kind).dataset] = normalized;
  return normalized;
}
export function saveWorkspaceAppearance(kind, value, storage = globalThis.localStorage, root = globalThis.document?.documentElement) {
  if (normalizeWorkspaceAppearance(kind, value) !== value) throw new RangeError('Unsupported appearance option');
  storage.setItem(preference(kind).key, value);
  return applyWorkspaceAppearance(kind, value, root);
}

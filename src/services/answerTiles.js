// AI supplies the ordered solution and decoys; the UI only shuffles them.
// Keep validation independent of the prompt, storage and session renderer.
export const EXTRA_TILE_COUNT = 3;

export function validAnswerTiles(tiles, answer) {
  if (!tiles || typeof tiles !== 'object' || Array.isArray(tiles) ||
      Object.keys(tiles).some(key => !['parts', 'extras'].includes(key)) ||
      typeof answer !== 'string' || !answer.trim()) return false;
  const expected = answer.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const wordMode = expected.includes(' ');
  const validPart = part => typeof part === 'string' && part.length > 0 &&
    part.length <= 300 && !/\s|(?:data:|blob:)/iu.test(part) &&
    (wordMode || Array.from(part.normalize('NFC')).length <= 3);
  const { parts, extras } = tiles;
  if (!Array.isArray(parts) || !parts.length || parts.length > 300 ||
      !parts.every(validPart) || !Array.isArray(extras) ||
      extras.length !== EXTRA_TILE_COUNT || !extras.every(validPart)) return false;
  if (!wordMode && Array.from(expected).length > 1 && parts.length < 2) return false;
  if (parts.map(part => part.normalize('NFC')).join(wordMode ? ' ' : '') !== expected) return false;
  const used = new Set(parts.map(part => part.normalize('NFC').toLowerCase()));
  for (const extra of extras) {
    const key = extra.normalize('NFC').toLowerCase();
    if (used.has(key)) return false;
    used.add(key);
  }
  return true;
}

// Saved tests created before AI tile generation have no tiles property.
export function validStoredAnswerTiles(question) {
  return question.tiles === undefined || (question.autoMechanic === 'tiles' &&
    validAnswerTiles(question.tiles, question.answers?.[0]));
}

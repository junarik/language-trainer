// AI supplies the ordered solution and decoys; the UI only shuffles them.
// Keep validation independent of the prompt, storage and session renderer.
// A separator is explicit for flexible AI tiles. Older stored tiles omit it
// and retain the original whole-word/letter-fragment joining convention.
export function validAnswerTiles(tiles, answer) {
  if (!tiles || typeof tiles !== 'object' || Array.isArray(tiles) ||
      Object.keys(tiles).some(key => !['parts', 'extras', 'separator'].includes(key)) ||
      typeof answer !== 'string' || !answer.trim()) return false;
  const expected = answer.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const separator = tiles.separator === undefined ? (expected.includes(' ') ? ' ' : '') : tiles.separator;
  if (separator !== '' && separator !== ' ') return false;
  const validPart = part => typeof part === 'string' && part.length > 0 &&
    part.length <= 300 && !/[^\S ]|\p{Cc}|(?:data:|blob:)/iu.test(part);
  const { parts, extras } = tiles;
  // Technical bounds only; no prescribed fragment length or decoy count.
  if (!Array.isArray(parts) || !parts.length || parts.length > 300 ||
      !parts.every(validPart) || !Array.isArray(extras) ||
      extras.length > 300 || !extras.every(validPart) || parts.length + extras.length < 2) return false;
  return parts.map(part => part.normalize('NFC')).join(separator) === expected;
}

// Saved tests created before AI tile generation have no tiles property.
export function validStoredAnswerTiles(question) {
  return question.tiles === undefined || (question.autoMechanic === 'tiles' &&
    validAnswerTiles(question.tiles, question.answers?.[0]));
}

// AI supplies solution pieces and decoys; the UI only shuffles them.
// Keep validation independent of the prompt, storage and session renderer.
// New tiles use user-inserted spaces. Explicit separators are supported only
// for legacy imports and stored exercises.
export function validAnswerTiles(tiles, answer, allowLegacy = false) {
  if (!tiles || typeof tiles !== 'object' || Array.isArray(tiles) ||
      Object.keys(tiles).some(key => !['parts', 'extras', ...(allowLegacy ? ['separator'] : [])].includes(key)) ||
      typeof answer !== 'string' || !answer.trim()) return false;
  const expected = answer.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const separator = tiles.separator;
  if (separator !== undefined && separator !== '' && separator !== ' ') return false;
  const validPart = part => typeof part === 'string' && part.length > 0 &&
    part.length <= 300 && (separator !== undefined || !/\s/u.test(part)) && !/[^\S ]|\p{Cc}|(?:data:|blob:)/iu.test(part);
  const { parts, extras } = tiles;
  // Technical bounds only; no prescribed fragment length or decoy count.
  if (!Array.isArray(parts) || !parts.length || parts.length > 300 ||
      !parts.every(validPart) || !Array.isArray(extras) ||
      extras.length > 300 || !extras.every(validPart) || parts.length + extras.length < 2) return false;
  const normalized = parts.map(part => part.normalize('NFC'));
  if (separator !== undefined) return normalized.join(separator) === expected;
  // Every correct tile must be usable exactly once, without crossing a space.
  if (normalized.reduce((sum, part) => sum + part.length, 0) !== expected.replace(/ /g, '').length) return false;
  const counts = new Map();
  for (const part of normalized) counts.set(part, (counts.get(part) || 0) + 1);
  const pieces = [...counts.keys()];
  const remaining = pieces.map(part => counts.get(part));
  const failed = new Set();
  // Bound ambiguous segmentation work for untrusted AI responses.
  let budget = 50000;
  function matches(offset) {
    if (expected[offset] === ' ') offset++;
    if (offset === expected.length) return remaining.every(count => count === 0);
    if (--budget < 0) return false;
    const key = offset + ':' + remaining.join(',');
    if (failed.has(key)) return false;
    for (let i = 0; i < pieces.length; i++) {
      if (!remaining[i] || !expected.startsWith(pieces[i], offset)) continue;
      remaining[i]--;
      const valid = matches(offset + pieces[i].length);
      remaining[i]++;
      if (valid) return true;
      if (budget < 0) return false;
    }
    failed.add(key);
    return false;
  }
  return matches(0);
}

// Saved tests created before AI tile generation have no tiles property.
export function validStoredAnswerTiles(question) {
  return question.tiles === undefined || (question.autoMechanic === 'tiles' &&
    validAnswerTiles(question.tiles, question.answers?.[0], true));
}

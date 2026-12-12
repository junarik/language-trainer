// Structural test data, not a production tile generator.
export function sampleAnswerTiles(answer) {
  const text = answer.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const parts = text.includes(' ') ? text.split(' ') : Array.from(text);
  const used = new Set(parts.map(part => part.toLowerCase()));
  const extras = ['zz', 'qx', 'vy', 'jx', 'kk', 'ww'].filter(part => !used.has(part)).slice(0, 3);
  return { parts, extras };
}

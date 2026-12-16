// The question and expected answer already have their own presentation. Remove
// only standalone repetitions, not explanations that happen to mention a word.
const comparable = text => String(text ?? '').normalize('NFC').trim()
  .replace(/\s+/gu, ' ').replace(/[.!?]+$/u, '').toLowerCase();

function repeatsSolvedGap(text, prompt, answer) {
  const pieces = prompt.split('___');
  if (pieces.length === 1 || !answer || !text.startsWith(pieces[0])) return false;
  if (pieces.length === 2) return text === pieces.join(answer);
  // Multi-gap answers contain the missing parts in sentence order. Match the
  // unchanged sentence fragments, rather than inserting the whole answer twice.
  let position = pieces[0].length;
  const missing = [];
  for (let i = 1; i < pieces.length; i++) {
    const part = pieces[i];
    const end = i === pieces.length - 1 ? text.length - part.length : text.indexOf(part, position);
    if (end < position || text.slice(end, end + part.length) !== part) return false;
    missing.push(text.slice(position, end).trim());
    position = end + part.length;
  }
  return position === text.length && missing.every(Boolean) && missing.join(' ') === answer;
}

export function cleanExerciseExplanation(note, prompt, expectedAnswer, term = expectedAnswer) {
  if (typeof note !== 'string' || !note.trim()) return '';
  const original = comparable(prompt), answer = comparable(expectedAnswer), target = comparable(term);
  const repeat = value => {
    const text = comparable(comparable(value)
      .replace(/^(?:word|answer|expected answer|question|completed sentence|correct sentence):\s*/u, '')
      .replace(/^["“„«](.*)["”»]$/u, '$1'));
    return !!text && (text === original || text === answer || text === target || repeatsSolvedGap(text, original, answer));
  };
  // Match complete lines/sentences, including a repeated sentence followed by
  // real feedback in the same paragraph. Do not rewrite the remaining text.
  const boundaries = [...note.matchAll(/(?<=[.!?])\s+|\r?\n+/gu)];
  const starts = [0, ...boundaries.map(match => match.index + match[0].length)];
  const ends = [...boundaries.map(match => match.index), note.length];
  const maxLength = Math.max(original.length + answer.length, target.length, answer.length) + 32;
  const kept = [];
  let removed = false;
  for (let i = 0; i < starts.length;) {
    let repeatedThrough = -1;
    for (let j = i; j < ends.length; j++) {
      const candidate = note.slice(starts[i], ends[j]);
      if (comparable(candidate).length > maxLength) break;
      if (repeat(candidate)) repeatedThrough = j;
    }
    if (repeatedThrough >= i) { removed = true; i = repeatedThrough + 1; continue; }
    kept.push({ index: i, start: starts[i], end: ends[i] });
    i++;
  }
  if (!removed) return note.trim();
  return kept.map((part, i) => {
    const previous = kept[i - 1];
    const between = previous ? note.slice(previous.end, part.start) : '';
    const separator = !previous || part.index === previous.index + 1 ? between : /\n/u.test(between) ? '\n' : ' ';
    return separator + note.slice(part.start, part.end);
  }).join('').trim();
}

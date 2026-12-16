// The editor keeps its draft as newline-separated text so the existing
// word parser and both generation paths continue to receive the same input.
export function splitManualWordRows(draft) {
  return draft.split(/\r\n|\n|\r/);
}

// A tab separates the optional meaning from the term inside the draft.
export function readManualWordRow(row) {
  const separator = row.indexOf('\t');
  return separator < 0 ? { term: row, meaning: '', expanded: false }
    : { term: row.slice(0, separator), meaning: row.slice(separator + 1), expanded: true };
}

export function writeManualWordRow(term, meaning = '', expanded = false) {
  return expanded || meaning ? `${term}\t${meaning.replace(/[\r\n\t]+/g, ' ')}` : term;
}

export function insertManualWordRow(draft, index) {
  const rows = splitManualWordRows(draft);
  // Avoid accumulating empty rows when Enter is pressed repeatedly.
  if (!readManualWordRow(rows[index]).term.trim()) return { draft, focus: Math.min(index + 1, rows.length - 1) };
  if (index + 1 < rows.length && !readManualWordRow(rows[index + 1]).term.trim() && !readManualWordRow(rows[index + 1]).meaning.trim()) return { draft, focus: index + 1 };
  rows.splice(index + 1, 0, '');
  return { draft: rows.join('\n'), focus: index + 1 };
}

export function removeManualWordRow(draft, index) {
  const rows = splitManualWordRows(draft);
  rows.splice(index, 1);
  if (!rows.length) rows.push('');
  return { draft: rows.join('\n'), focus: Math.min(index, rows.length - 1) };
}

export function pasteManualWordRows(draft, index, text, start, end) {
  const rows = splitManualWordRows(draft);
  const current = readManualWordRow(rows[index]);
  const pasted = splitManualWordRows(current.term.slice(0, start) + text.replace(/\t/g, ' ') + current.term.slice(end));
  if (pasted[0] === current.term) pasted[0] = writeManualWordRow(current.term, current.meaning, current.expanded);
  rows.splice(index, 1, ...pasted);
  return { draft: rows.join('\n'), focus: index + pasted.length - 1 };
}

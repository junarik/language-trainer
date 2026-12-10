// The editor keeps its draft as newline-separated text so the existing
// word parser and both generation paths continue to receive the same input.
export function splitManualWordRows(draft) {
  return draft.split(/\r\n|\n|\r/);
}

export function insertManualWordRow(draft, index) {
  const rows = splitManualWordRows(draft);
  // Avoid accumulating empty rows when Enter is pressed repeatedly.
  if (!rows[index].trim()) return { draft, focus: Math.min(index + 1, rows.length - 1) };
  if (index + 1 < rows.length && !rows[index + 1].trim()) return { draft, focus: index + 1 };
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
  const current = rows[index];
  const pasted = splitManualWordRows(current.slice(0, start) + text + current.slice(end));
  rows.splice(index, 1, ...pasted);
  return { draft: rows.join('\n'), focus: index + pasted.length - 1 };
}

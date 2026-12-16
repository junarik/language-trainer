import React, { useLayoutEffect, useRef } from 'react';
import { Button } from '../ui/index.js';
import { uiText } from '../../i18n/index.js';
import { splitManualWordRows, insertManualWordRow, removeManualWordRow, pasteManualWordRows, readManualWordRow, writeManualWordRow } from '../../services/manualWordRows.js';

export default function ManualWordRows({ draft, onDraft, busy, language, error }) {
  const rows = splitManualWordRows(draft);
  const inputs = useRef([]);
  const nextFocus = useRef(null);
  const examples = language === 'de' ? ['berücksichtigen', 'die Voraussetzung', 'in Betracht ziehen'] : ['overcome', 'resilience', 'take into account'];

  function focusRow(index) {
    inputs.current[index]?.focus();
  }
  useLayoutEffect(() => {
    if (nextFocus.current !== null) {
      focusRow(nextFocus.current);
      nextFocus.current = null;
    }
  }, [draft]);

  function applyEdit(edit) {
    if (edit.draft === draft) focusRow(edit.focus);
    else {
      nextFocus.current = edit.focus;
      onDraft(edit.draft);
    }
  }
  function updateRow(index, value) {
    const updated = [...rows];
    const row = readManualWordRow(rows[index]);
    updated[index] = writeManualWordRow(value.replace(/\t/g, ' '), row.meaning, row.expanded);
    onDraft(updated.join('\n'));
  }
  function updateMeaning(index, meaning, expanded) {
    const updated = [...rows];
    updated[index] = writeManualWordRow(readManualWordRow(rows[index]).term, meaning, expanded);
    onDraft(updated.join('\n'));
  }
  function onKeyDown(event, index) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    applyEdit(insertManualWordRow(draft, index));
  }
  function onPaste(event, index) {
    const text = event.clipboardData.getData('text/plain');
    if (!/[\r\n]/.test(text)) return;
    event.preventDefault();
    const { selectionStart, selectionEnd } = event.currentTarget;
    applyEdit(pasteManualWordRows(draft, index, text, selectionStart, selectionEnd));
  }

  return <>
    <div role="group" aria-labelledby="training-manual-words-label" className="training-manual-rows">
      {rows.map((value, index) => {
        const row = readManualWordRow(value);
        return <div className="training-manual-row" key={index}>
          <span className="training-row-number" aria-hidden="true">{index + 1}</span>
          <input type="text" ref={element => { inputs.current[index] = element; }}
            aria-label={uiText('Word or expression {0}', index + 1)}
            aria-describedby="training-word-source-hint training-word-source-status"
            aria-invalid={!!error} value={row.term} disabled={busy} spellCheck={false}
            autoComplete="off" placeholder={examples[index] || uiText('Enter a word or expression')}
            onChange={event => updateRow(index, event.target.value)}
            onKeyDown={event => onKeyDown(event, index)} onPaste={event => onPaste(event, index)} />
          <Button className="training-meaning-toggle" size="small" disabled={busy || (row.expanded && !!row.meaning)}
            aria-expanded={row.expanded} aria-label={uiText('Meaning or context for word {0}', index + 1)}
            onClick={() => updateMeaning(index, row.meaning, !row.expanded || !!row.meaning)}>
            {uiText(row.expanded ? (row.meaning ? 'Meaning / context' : '− Meaning / context') : '+ Meaning / context')}
          </Button>
          <button type="button" className="training-remove-row" disabled={busy || (rows.length === 1 && !row.term && !row.meaning)}
            aria-label={uiText('Remove word {0}', index + 1)} onClick={() => applyEdit(removeManualWordRow(draft, index))}>×</button>
          {row.expanded && <input className="training-meaning-input" type="text" maxLength={1000}
            onKeyDown={event => onKeyDown(event, index)}
            aria-label={uiText('Intended meaning for word {0}', index + 1)}
            placeholder={uiText('Optional: translation, definition or example sentence')}
            value={row.meaning} disabled={busy} onChange={event => updateMeaning(index, event.target.value, true)} />}
        </div>;
      })}
    </div>
    <button type="button" className="training-add-row" disabled={busy}
      onClick={() => applyEdit(insertManualWordRow(draft, rows.length - 1))}>+ {uiText('Add word or expression')}</button>
  </>;
}

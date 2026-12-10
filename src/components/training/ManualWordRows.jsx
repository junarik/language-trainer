import React, { useLayoutEffect, useRef } from 'react';
import { uiText } from '../../i18n/index.js';
import { splitManualWordRows, insertManualWordRow, removeManualWordRow, pasteManualWordRows } from '../../services/manualWordRows.js';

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
    updated[index] = value;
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
      {rows.map((value, index) => <div className="training-manual-row" key={index}>
        <span className="training-row-number" aria-hidden="true">{index + 1}</span>
        <input type="text" ref={element => { inputs.current[index] = element; }}
          aria-label={uiText('Word or expression {0}', index + 1)}
          aria-describedby="training-word-source-hint training-word-source-status"
          aria-invalid={!!error} value={value} disabled={busy} spellCheck={false}
          autoComplete="off" placeholder={examples[index] || uiText('Enter a word or expression')}
          onChange={event => updateRow(index, event.target.value)}
          onKeyDown={event => onKeyDown(event, index)} onPaste={event => onPaste(event, index)} />
        <button type="button" className="training-remove-row" disabled={busy || (rows.length === 1 && !value)}
          aria-label={uiText('Remove word {0}', index + 1)} onClick={() => applyEdit(removeManualWordRow(draft, index))}>×</button>
      </div>)}
    </div>
    <button type="button" className="training-add-row" disabled={busy}
      onClick={() => applyEdit(insertManualWordRow(draft, rows.length - 1))}>+ {uiText('Add word or expression')}</button>
  </>;
}

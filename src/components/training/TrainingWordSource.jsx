import React from 'react';
import { uiText } from '../../i18n/index.js';
import { AI_MAX_WORDS } from '../../services/aiTraining.js';

export default function TrainingWordSource({ mode, onMode, draft, onDraft, count, error, busy, language }) {
  const manual = mode === 'manual';
  return <section className="training-word-source" aria-labelledby="training-word-source-title">
    <h3 id="training-word-source-title">{uiText('Choose words')}</h3>
    <div className="training-source-switch" role="group" aria-label={uiText('Word source')}>
      <button type="button" aria-pressed={!manual} disabled={busy} onClick={() => onMode('dictionary')}>{uiText('From dictionary')}</button>
      <button type="button" aria-pressed={manual} disabled={busy} onClick={() => onMode('manual')}>{uiText('Enter new words')}</button>
    </div>
    {manual && <div className="training-source-input">
      <label htmlFor="training-manual-words">{uiText('Words and expressions')}</label>
      <textarea id="training-manual-words" rows={5} value={draft} disabled={busy} spellCheck={false} aria-invalid={!!error} aria-describedby="training-word-source-hint training-word-source-status" placeholder={language === 'de' ? 'berücksichtigen\ndie Voraussetzung\nin Betracht ziehen' : 'overcome\nresilience\ntake into account'} onChange={event => onDraft(event.target.value)} />
      <div id="training-word-source-status" className={error ? 'bad' : 'training-source-count'} aria-live="polite">{error || uiText('{0} / {1} unique words', count, AI_MAX_WORDS)}</div>
      <p className="hint" id="training-word-source-hint">{uiText('One word or expression per line. All entered words will be used, regardless of the dictionary filters or word count settings.')}</p>
      <p className="hint">{uiText('This list is for the current test only. It does not change your dictionary.')}</p>
    </div>}
  </section>;
}

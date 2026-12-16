import React from 'react';
import { uiText } from '../../i18n/index.js';
import { AI_MAX_WORDS, AI_PERIODS } from '../../services/aiTraining.js';
import { Button, SelectField } from '../ui/index.js';

// These controls select dictionary words for every training mode. Manual
// entry deliberately bypasses count, dates and parts-of-speech filters.
export default function TrainingPresetSettings({ count, validCount, period, onCount, onPeriod, onReset, busy }) {
  return <fieldset className="training-dictionary-settings" disabled={busy}>
    <legend>{uiText('Dictionary selection')}</legend>
    <p className="hint">{uiText('Applies to all AI Training modes.')}</p>
    <div className="training-dictionary-settings-grid">
      <label>
        {uiText('Number of words')}
        <input type="number" min="1" max={AI_MAX_WORDS} step="1" required
          value={count} aria-invalid={!validCount} aria-describedby={!validCount ? 'training-count-error' : undefined}
          onChange={event => onCount(event.target.value)} />
      </label>
      <SelectField label={uiText('Word creation period')} value={period} onChange={event => onPeriod(event.target.value)}>
        {Object.entries(AI_PERIODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <Button className="training-reset-selection" onClick={onReset}>{uiText('Reset to defaults')}</Button>
    </div>
    {!validCount && <p className="bad" id="training-count-error" role="alert">{uiText('Word count: 1 to {0}.', AI_MAX_WORDS)}</p>}
  </fieldset>;
}

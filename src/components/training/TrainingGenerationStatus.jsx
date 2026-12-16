import React from 'react';
import { uiText } from '../../i18n/index.js';

// A real request state, not a timed simulation of progress.
export default function TrainingGenerationStatus({ status, busy, onCancel, onManual }) {
  if (status.phase === 'loading') return <div className="training-generation-status">
    <div className="training-generation-track" aria-hidden="true"><span /></div>
    <div className="training-generation-actions">
      <span role="status">{status.message || uiText(status.saving ? 'Saving generated test…' : 'Generating your test with ChatGPT…')}</span>
      <button type="button" className="training-generation-cancel" disabled={status.saving} onClick={onCancel}>{uiText('Cancel')}</button>
    </div>
  </div>;
  return <div className="training-generation-status training-generation-error">
    <p role="alert">{status.message || uiText('Automatic generation did not finish.')}</p>
    {status.canUseManual && <button type="button" disabled={busy} onClick={onManual}>{uiText('Use manual generation')}</button>}
  </div>;
}

import React from 'react';
import { uiText } from '../../i18n/index.js';

// The legacy session controller owns visibility and the progress count.
export default function PausedTraining({ prefix }) {
  return <section id={`${prefix}PausedAI`} className="card paused-training" hidden aria-label={uiText('Unfinished test')}>
    <div><h2>{uiText('Continue learning')}</h2><p id={`${prefix}PausedProgress`} className="muted" /></div>
    <div className="actions">
      <button type="button" className="primary" onClick={() => window.languageTrainer?.resumeAI()}>{uiText('Resume test')} →</button>
      <button type="button" onClick={() => window.languageTrainer?.discardPausedAI()}>{uiText('Discard unfinished test')}</button>
    </div>
  </section>;
}

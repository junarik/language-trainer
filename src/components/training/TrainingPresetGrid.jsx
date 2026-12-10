import React from 'react';
import { uiText } from '../../i18n/index.js';
import { TRAINING_PRESETS, presetAvailability } from '../../services/trainingPresets.js';
import TrainingArtwork from './TrainingArtwork.jsx';
import TrainingGenerationStatus from './TrainingGenerationStatus.jsx';

export default function TrainingPresetGrid({ source, configs, busy, onGenerate, onSettings, connected, onConnect, manualCount = null, generation, onCancel, onManual, children }) {
  return <>
    <header className="training-hero">
      <div><div className="training-eyebrow"><span aria-hidden="true">✧</span><h2>{uiText('AI Training')}</h2>{source && <span className="badge">{source.language.toUpperCase()}</span>}</div>
        <p className="training-hero-lead">{uiText('Choose how you want to practice.')}</p>
        <p>{uiText(connected?'Using your ChatGPT plan.':'Connect ChatGPT for automatic generation, or generate a prompt manually.')}</p>{!connected&&<button type='button' className='training-settings-link' onClick={onConnect}>{uiText('Connect ChatGPT')} →</button>}
        <button type="button" className="training-settings-link" onClick={onSettings}>{uiText('Training preferences')} <span aria-hidden="true">↗</span></button>
      </div>
      <TrainingArtwork kind="hero" className="training-hero-art" />
    </header>
    {children}
    <div className="training-preset-grid">
      {TRAINING_PRESETS.map(p => {
        const config = configs[p.id];
        const available = source ? (manualCount ?? presetAvailability(p.id, config, source.words)) : 0;
        const count = manualCount === null ? Math.min(config.count, available) : available;
        const status = generation?.id === p.id ? generation : null;
        const loading = status?.phase === 'loading';
        const disabled = busy || !source || !p.available || !available;
        return <article className={`training-mode-card training-mode-${p.id}${loading ? ' is-generating' : ''}`} key={p.id}>
          <div className="training-mode-copy"><h3 id={`training-mode-${p.id}-title`}>{uiText(p.name)}</h3><p>{uiText(p.id === 'new' && manualCount !== null ? 'Practice the words you enter.' : p.description)}</p></div>
          <div className="training-mode-detail"><span>{!p.available ? uiText('Available when AI results are saved.') : !source ? uiText('Loading dictionary…') : available ? uiText('{0} words', count) : uiText(manualCount === null ? 'No matching words.' : 'Enter words to begin.')}</span>
            <TrainingArtwork kind={p.id} className="training-mode-art" />
          </div>
          {status && <TrainingGenerationStatus status={status} busy={busy} onCancel={onCancel} onManual={onManual} />}
          {!loading && <button type="button" aria-describedby={`training-mode-${p.id}-title`} disabled={disabled} onClick={() => onGenerate(p.id)}>{status?.phase === 'error' ? uiText('Try again') : p.available ? uiText(connected?'Start practice':'Generate prompt') : uiText('Coming later')} <span aria-hidden="true">→</span></button>}
        </article>;
      })}
    </div>
  </>;
}

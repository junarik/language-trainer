import React, { useState } from 'react';
import { uiText } from '../../i18n/index.js';
import { AI_TYPES, AI_MODES, AI_PERIODS, AI_MAX_WORDS, DEFAULT_AI_CHOICE_COUNT } from '../../services/aiTraining.js';
import { TRAINING_PRESETS, readPresets, savePreset, normalizePreset } from '../../services/trainingPresets.js';
import TrainingArtwork from './TrainingArtwork.jsx';
import TrainingPromptExplorer from './TrainingPromptExplorer.jsx';

function PresetForm({ preset, initial, onSave }) {
  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(false);
  const update = (key, value) => { setDraft(old => ({ ...old, [key]: value })); setStatus(''); setError(false); };
  const valid = Number.isInteger(draft.count) && draft.count >= 1 && draft.count <= AI_MAX_WORDS;
  function persist(value) {
    try { const saved = savePreset(preset.id, value); setDraft(saved); onSave(preset.id, saved); setStatus(uiText('Saved.')); setError(false); }
    catch { setStatus(uiText('Could not save settings in this browser.')); setError(true); }
  }
  const select = (key, label, options) => <label>{label}<select value={draft[key]} onChange={e => update(key, e.target.value)}>{Object.entries(options).map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></label>;
  return <form className="preset-form" onSubmit={e => { e.preventDefault(); if (valid) persist(draft); }}>
    <p className="hint settings-source-hint">{uiText('Word count and dates apply only when using the dictionary.')}</p>
    <div className="preset-form-grid">
      <label>{uiText('Number of words')}<input type="number" min="1" max={AI_MAX_WORDS} step="1" required value={Number.isNaN(draft.count) ? '' : draft.count} onChange={e => update('count', e.target.valueAsNumber)} /></label>
      {preset.id === 'new' ? <div><strong>{uiText('Exercise type')}</strong><p>{AI_TYPES.gap} + {AI_TYPES.definition}</p></div> : select('type', uiText('Exercise type'), AI_TYPES)}
      <div><strong>{uiText('Answer mode')}</strong><p>{preset.id === 'new' ? uiText('Multiple choice + answer tiles') : AI_MODES.typed}</p></div>
      {select('period', uiText('Word creation period'), AI_PERIODS)}
    </div>
    {preset.id === 'new' && <div className="settings-choice-note"><strong>{uiText('Multiple choice')}</strong><span>{uiText('{0} answer options: one correct answer and three incorrect options.', DEFAULT_AI_CHOICE_COUNT)}</span></div>}
    <div className="actions preset-form-actions"><button type="button" onClick={() => persist(normalizePreset(preset.id))}>{uiText('Reset to defaults')}</button><button type="submit" className="primary" disabled={!valid}>{uiText('Save')}</button><span className={error ? 'bad' : 'muted'} role="status">{status}</span></div>
  </form>;
}
export default function TrainingPresetSettings() {
  const [initial, setInitial] = useState(readPresets);
  const [selected, setSelected] = useState('new');
  const selectedPreset = TRAINING_PRESETS.find(p => p.id === selected);
  const onSave = (id, value) => setInitial(old => ({ ...old, [id]: value }));
  return <div className="training-preferences" id="trainingPreferences">
    <div className="settings-mode-grid" role="group" aria-label={uiText('Training mode')}>
      {TRAINING_PRESETS.map(p => <button key={p.id} type="button"
        className={`settings-mode-choice training-mode-${p.id}`}
        aria-pressed={selected === p.id} aria-controls={`settings-mode-${p.id}`}
        onClick={() => setSelected(p.id)}>
        <span className="settings-mode-copy">
          <strong>{uiText(p.name)}</strong>
          <span>{uiText(p.description)}</span>
          <span className="settings-mode-action">{uiText(selected === p.id ? 'Selected' : 'Configure')} <span aria-hidden="true">{selected === p.id ? '✓' : '→'}</span></span>
        </span>
        <TrainingArtwork kind={p.id} className="settings-mode-art" />
      </button>)}
    </div>
    {TRAINING_PRESETS.map(p => <div key={p.id} id={`settings-mode-${p.id}`} hidden={selected !== p.id} className="card settings-mode-panel">
      <h3>{uiText(p.name)}</h3>
      <p className="muted">{uiText('Customize each mode once. Preferences apply to both study languages.')}</p>
      <PresetForm preset={p} initial={initial[p.id]} onSave={onSave} />
    </div>)}
    <TrainingPromptExplorer mode={selected} modeName={selectedPreset.name} config={initial[selected]} />
  </div>;
}

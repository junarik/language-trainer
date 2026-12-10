import React, { useState } from 'react';
import { uiText, partOfSpeechOptions } from '../../i18n/index.js';
import { AI_TYPES, AI_MODES, AI_PERIODS, AI_MAX_WORDS } from '../../services/aiTraining.js';
import { TRAINING_PRESETS, readPresets, savePreset, normalizePreset } from '../../services/trainingPresets.js';

function PresetForm({ preset, initial }) {
  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(false);
  const id = `preset-${preset.id}`;
  const update = (key, value) => { setDraft(old => ({ ...old, [key]: value })); setStatus(''); };
  const standard = ['standard', 'mixed'].includes(draft.answerMode);
  const ownRange = draft.choiceMin !== null;
  const valid = Number.isInteger(draft.count) && draft.count >= 1 && draft.count <= AI_MAX_WORDS && (!standard || !ownRange || (Number.isInteger(draft.choiceMin) && Number.isInteger(draft.choiceMax) && draft.choiceMin >= 4 && draft.choiceMax <= 10 && draft.choiceMin <= draft.choiceMax));
  function persist(value) {
    try { setDraft(savePreset(preset.id, value)); setStatus(uiText('Saved.')); setError(false); }
    catch { setStatus(uiText('Could not save settings in this browser.')); setError(true); }
  }
  const select = (key, label, options) => <label>{label}<select value={draft[key]} onChange={e => update(key, e.target.value)}>{Object.entries(options).map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></label>;
  return <form className="preset-form" onSubmit={e => { e.preventDefault(); if (valid) persist(draft); }}>
    <div className="preset-form-grid">
      <label>{uiText('Number of words')}<input type="number" min="1" max={AI_MAX_WORDS} step="1" required value={Number.isNaN(draft.count) ? '' : draft.count} onChange={e => update('count', e.target.valueAsNumber)} /></label>
      {select('type', uiText('Exercise type'), AI_TYPES)}
      {select('answerMode', uiText('Answer mode'), { ...AI_MODES, mixed: uiText('Multiple choice + answer tiles') })}
      {select('period', uiText('Word creation period'), AI_PERIODS)}
    </div>
    <fieldset className="preset-parts"><legend>{uiText('Parts of speech')}</legend><p className="hint">{uiText('All parts of speech, including unspecified.')}</p>
      <div className="preset-chips"><button type="button" aria-pressed={!draft.parts.length} onClick={() => update('parts', [])}>{uiText('All')}</button>
        {partOfSpeechOptions().map(([part, label]) => <button key={part} type="button" aria-pressed={draft.parts.includes(part)} onClick={() => update('parts', draft.parts.includes(part) ? draft.parts.filter(p => p !== part) : [...draft.parts, part])}>{label}</button>)}</div>
    </fieldset>
    {standard && <fieldset className="preset-range"><legend>{uiText('Multiple choice')}</legend>
      <label className="sound-toggle"><input type="checkbox" checked={ownRange} onChange={e => {setDraft(old => ({...old, choiceMin:e.target.checked ? 5 : null, choiceMax:e.target.checked ? 8 : null}));setStatus('');}} /> {uiText('Use a custom answer option range')}</label>
      {ownRange && <div className="preset-form-grid"><label htmlFor={`${id}-min`}>{uiText('Minimum options (4–10)')}<input id={`${id}-min`} type="number" min="4" max="10" step="1" required value={Number.isNaN(draft.choiceMin) ? '' : draft.choiceMin} onChange={e => update('choiceMin', e.target.valueAsNumber)} /></label>
        <label htmlFor={`${id}-max`}>{uiText('Maximum options (4–10)')}<input id={`${id}-max`} type="number" min="4" max="10" step="1" required value={Number.isNaN(draft.choiceMax) ? '' : draft.choiceMax} onChange={e => update('choiceMax', e.target.valueAsNumber)} /></label></div>}
      {!ownRange && <p className="hint">{uiText('Uses the general multiple-choice settings.')}</p>}
    </fieldset>}
    <div className="actions preset-form-actions"><button type="button" onClick={() => persist(normalizePreset(preset.id))}>{uiText('Reset to defaults')}</button><button type="submit" className="primary" disabled={!valid}>{uiText('Save')}</button><span className={error ? 'bad' : 'muted'} role="status">{status}</span></div>
  </form>;
}
export default function TrainingPresetSettings() {
  const [initial] = useState(readPresets);
  return <div className="card training-preferences" id="trainingPreferences">
    <h2>{uiText('Training preferences')}</h2><p className="muted">{uiText('Customize each mode once. Preferences apply to both study languages.')}</p>
    {TRAINING_PRESETS.map(p => <details key={p.id} className="preset-settings-item"><summary>{uiText(p.name)}{!p.available && <span className="badge">{uiText('Coming later')}</span>}</summary>
      {p.available ? <PresetForm preset={p} initial={initial[p.id]} /> : <p className="hint">{uiText('Available when AI results are saved.')}</p>}
    </details>)}
  </div>;
}

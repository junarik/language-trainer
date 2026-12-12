import React, { useEffect, useState } from 'react';
import { uiText } from '../i18n/index.js';
import { WORKSPACE_APPEARANCE, readWorkspaceAppearance, applyWorkspaceAppearance, saveWorkspaceAppearance } from '../services/appearance.js';

// Each group uses the same persistence and preview controls. CSS owns the visual
// definitions, shared by the live workspace and the miniature previews.
function AppearanceGroup({ kind, title, description, Preview }) {
  const { key, options, defaultId } = WORKSPACE_APPEARANCE[kind];
  const [selected, setSelected] = useState(() => readWorkspaceAppearance(kind));
  const [error, setError] = useState(false);

  useEffect(() => {
    function sync(event) {
      if (event.storageArea !== window.localStorage || (event.key !== key && event.key !== null)) return;
      setSelected(applyWorkspaceAppearance(kind, readWorkspaceAppearance(kind)));
      setError(false);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [kind, key]);

  function select(id) {
    try {
      setSelected(saveWorkspaceAppearance(kind, id));
      setError(false);
    } catch { setError(true); }
  }

  return <section className='card appearance-settings workspace-appearance' data-appearance-kind={kind}>
    <div className='appearance-heading'>
      <div><h2>{uiText(title)}</h2><p className='muted'>{uiText(description)}</p></div>
      <svg className='appearance-art' viewBox='0 0 100 76' aria-hidden='true'>
        <rect x='9' y='7' width='78' height='60' rx='13' fill='var(--green-soft)' stroke='var(--lt-accent-border)' />
        {kind === 'palette' ? <>
          <rect x='19' y='17' width='58' height='40' rx='8' fill='white'/>
          <circle cx='32' cy='30' r='8' fill='var(--green)'/><circle cx='53' cy='30' r='8' fill='#c5a1dd'/>
          <circle cx='43' cy='46' r='8' fill='#e9bb6c'/><circle cx='65' cy='46' r='5' fill='#90b7de'/>
        </> : <>
          <rect x='19' y='17' width='58' height='40' rx='8' fill='white'/>
          {[25, 34, 43, 52].map(y => <path key={y} d={`M25 ${y}h46`} stroke='var(--green)' strokeOpacity='.45' strokeWidth='2' strokeDasharray='2 5' strokeLinecap='round'/>) }
        </>}
        <path d='M89 3v14m-7-7h14M8 61v10m-5-5h10' stroke='#cb9d48' strokeWidth='2.5' strokeLinecap='round'/>
      </svg>
    </div>
    <div className='appearance-grid' role='group' aria-label={uiText(title)}>
      {options.map(option => <button key={option.id} type='button' className='appearance-option'
        aria-pressed={selected === option.id} onClick={() => select(option.id)}>
        <Preview id={option.id}/>
        <span className='appearance-option-title'>{uiText(option.label)}</span>
        <span className='appearance-selection'>{selected === option.id ? '✓ ' + uiText('Selected') : uiText('Select')}</span>
      </button>)}
    </div>
    <div className='appearance-footer'>
      <button type='button' onClick={() => select(defaultId)}>{uiText('Reset to defaults')}</button>
    </div>
    {error && <p className='bad' role='alert'>{uiText('Could not save appearance settings.')}</p>}
  </section>;
}

function PalettePreview({ id }) {
  return <span className='appearance-palette-preview' data-palette-preview={id} aria-hidden='true'>
    <span className='palette-mini-rail'><i/><i/><i/><i/></span>
    <span className='palette-mini-content'><i/><span className='palette-mini-card'><i/><i/><b/></span></span>
    <span className='palette-swatches'><i/><i/><i/></span>
  </span>;
}
function TexturePreview({ id }) {
  return <span className='appearance-texture-preview' data-texture-preview={id} aria-hidden='true'/>;
}
export default function WorkspaceAppearanceSettings() {
  return <>
    <AppearanceGroup kind='palette' title='Color palette' description='Change the workspace colors. Learning feedback and medal colors stay the same.' Preview={PalettePreview}/>
    <AppearanceGroup kind='texture' title='Background texture' description='Choose a subtle background pattern. You can combine it with any palette.' Preview={TexturePreview}/>
  </>;
}

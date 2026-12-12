import React, { useEffect, useState } from 'react';
import { uiText } from '../i18n/index.js';
import { CURSOR_THEMES, CURSOR_THEME_KEY, DEFAULT_CURSOR_THEME, readCursorTheme, applyCursorTheme, saveCursorTheme } from '../services/appearance.js';
import './appearance-settings.css';
import WorkspaceAppearanceSettings from './WorkspaceAppearanceSettings.jsx';

export default function AppearanceSettings() {
  const [selected, setSelected] = useState(readCursorTheme);
  const [error, setError] = useState(false);

  useEffect(() => {
    function sync(event) {
      if (event.storageArea !== window.localStorage || (event.key !== CURSOR_THEME_KEY && event.key !== null)) return;
      setSelected(applyCursorTheme(readCursorTheme()));
      setError(false);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function select(id) {
    try {
      setSelected(saveCursorTheme(id));
      setError(false);
    } catch { setError(true); }
  }

  return <>
    <WorkspaceAppearanceSettings />
    <div className='card appearance-settings'>
      <div className='appearance-heading'>
        <div>
          <h2>{uiText('Cursor style')}</h2>
          <p className='muted'>{uiText('Choose a cursor for your workspace. Changes apply instantly and are saved in this browser.')}</p>
        </div>
        <svg className='appearance-art' viewBox='0 0 100 76' aria-hidden='true'>
          <rect x='6' y='7' width='79' height='59' rx='13' fill='#e3f3ef' stroke='#9ed3c9'/>
          <rect x='15' y='16' width='61' height='41' rx='8' fill='#fff'/>
          <path d='M34 22l30 23-14 3 6 13-9 4-6-14-7 9Z' fill='#11877b' stroke='#fff' strokeWidth='3' strokeLinejoin='round'/>
          <path d='M87 3v14m-7-7h14M8 61v10m-5-5h10' stroke='#cb9d48' strokeWidth='2.5' strokeLinecap='round'/>
        </svg>
      </div>
      <div className='appearance-grid' role='group' aria-label={uiText('Cursor style')}>
        {CURSOR_THEMES.map(theme => <button key={theme.id} type='button' className='appearance-option'
          data-cursor-preview={theme.id} aria-pressed={selected === theme.id} onClick={() => select(theme.id)}>
          <span className='appearance-preview' aria-hidden='true'>
            <span className='appearance-arrow' /><span className='appearance-hand' />
          </span>
          <span className='appearance-option-title'>{uiText(theme.label)}</span>
          <span className='appearance-description'>{uiText(theme.description)}</span>
          <span className='appearance-selection'>{selected === theme.id ? '✓ ' + uiText('Selected') : uiText('Choose cursor')}</span>
        </button>)}
      </div>
      <div className='appearance-footer'>
        <p className='muted'>{uiText('System cursor previews are illustrative. Text editing and accessibility cursors remain native.')}</p>
        <button type='button' onClick={() => select(DEFAULT_CURSOR_THEME)}>{uiText('Reset to defaults')}</button>
      </div>
      {error && <p className='bad' role='alert'>{uiText('Could not save appearance settings.')}</p>}
    </div>
  </>;
}

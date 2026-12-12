import React, { useRef, useState } from 'react';
import { uiText } from '../i18n/index.js';
import AppearanceSettings from './AppearanceSettings.jsx';

const tabs = [{ id: 'general', label: 'General' }, { id: 'appearance', label: 'Appearance' }];

export default function SettingsTabs({ children }) {
  const [selected, setSelected] = useState('general');
  const buttons = useRef({});
  function onKeyDown(event) {
    const index = tabs.findIndex(tab => tab.id === selected);
    const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const id = tabs[next].id;
    setSelected(id);
    buttons.current[id]?.focus();
  }
  return <>
    <div className='settings-subheading'><h1 className='workspace-page-title'>{uiText('Settings')}</h1></div>
    <div className='settings-subtabs' role='tablist' aria-label={uiText('Settings')} onKeyDown={onKeyDown}>
      {tabs.map(tab => <button key={tab.id} type='button' role='tab' id={`settings-subtab-${tab.id}`}
        ref={node => { buttons.current[tab.id] = node; }} aria-selected={selected === tab.id}
        aria-controls={`settings-panel-${tab.id}`} tabIndex={selected === tab.id ? 0 : -1}
        onClick={() => setSelected(tab.id)}>{uiText(tab.label)}</button>)}
    </div>
    {/* Keep existing legacy-managed controls mounted even while Appearance is open. */}
    <div id='settings-panel-general' role='tabpanel' aria-labelledby='settings-subtab-general' hidden={selected !== 'general'}>{children}</div>
    <div id='settings-panel-appearance' role='tabpanel' aria-labelledby='settings-subtab-appearance' hidden={selected !== 'appearance'}><AppearanceSettings /></div>
  </>;
}

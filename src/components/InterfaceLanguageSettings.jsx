import React from 'react';
import { UI_LANGUAGES, uiLocale, uiText, saveUILocale } from '../i18n/index.js';

export default function InterfaceLanguageSettings() {
  function changeLanguage(event) {
    const select = event.currentTarget;
    const next = select.value;
    if (next === uiLocale) return;
    // Legacy controllers own part of the DOM. Reload rather than re-rendering
    // their active session underneath them; retain the selected study dataset.
    if ((window.languageTrainer?.aiRunActive() || document.getElementById('aiPrompt')) &&
        !window.confirm(uiText('Changing the interface language reloads the page. Started tests can be resumed, but unimported prompts will be lost. Continue?'))) {
      select.value = uiLocale;
      return;
    }
    if (window.languageTrainer?.prepareAIForReload && !window.languageTrainer.prepareAIForReload()) {
      select.value = uiLocale;
      return;
    }
    try { saveUILocale(next); }
    catch {
      select.value = uiLocale;
      window.alert(uiText('Could not save interface language.'));
      return;
    }
    try { sessionStorage.setItem('language-trainer-switch-tab', 'settings'); } catch {}
    window.location.reload();
  }
  return <div className='card interface-language-settings'>
    <h2>{uiText('Interface language')}</h2>
    <p className='muted'>{uiText('Applies to all pages, independently of the study language.')}</p>
    <label htmlFor='interfaceLanguage'>{uiText('Interface language')}</label>
    <select id='interfaceLanguage' defaultValue={uiLocale} onChange={changeLanguage}>
      {Object.entries(UI_LANGUAGES).map(([id, name]) => <option key={id} value={id} lang={id}>{name}</option>)}
    </select>
  </div>;
}

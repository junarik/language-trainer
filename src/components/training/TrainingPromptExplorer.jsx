import React, { useEffect, useMemo, useRef, useState } from 'react';
import { uiText } from '../../i18n/index.js';
import { readStudyLanguage } from '../../services/studyLanguage.js';
import { TRAINING_PROMPT_KINDS, createTrainingPromptPreview, splitTrainingPrompt } from '../../services/trainingPromptPreview.js';
import './training-prompt-explorer.css';

// The instruction text is intentionally not translated: show exactly what AI
// receives. Only the explorer controls follow the interface locale.
const sectionLabels = {
  '01': 'Role', '02': 'Question type', '03': 'Language', '04': 'Word context',
  '05': 'Question requirements', '06': 'Answer requirements', '07': 'Answer mechanics',
  '08': 'Output format', '09': 'Input data', '10': 'Additional instructions', text: 'Prompt text'
};

function PromptArtwork() {
  return <svg className="prompt-explorer-art" viewBox="0 0 120 86" fill="none" aria-hidden="true">
    <ellipse cx="61" cy="78" rx="41" ry="4" fill="#d5eae6" />
    <rect x="22" y="10" width="78" height="62" rx="11" fill="#e2f2ef" stroke="#9acdc3" strokeWidth="1.5" />
    <rect x="30" y="17" width="62" height="46" rx="6" fill="white" />
    <path d="M45 31l-8 9 8 9m32-18 8 9-8 9M65 29l-9 22" stroke="#168f80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M105 7v12m-6-6h12M12 50v10m-5-5h10" stroke="#d7a643" strokeWidth="2.5" strokeLinecap="round" />
  </svg>;
}

export default function TrainingPromptExplorer({ mode, modeName, config }) {
  const [expanded, setExpanded] = useState(false);
  const [kind, setKind] = useState('training');
  const [language, setLanguage] = useState(readStudyLanguage);
  const [sectionId, setSectionId] = useState('01');
  const [copyStatus, setCopyStatus] = useState('');
  const content = useRef(null);
  const copySequence = useRef(0);
  const preview = useMemo(() => expanded ? createTrainingPromptPreview(kind, mode, language, config) : null, [expanded, kind, mode, language, config]);
  const sections = useMemo(() => preview ? splitTrainingPrompt(preview.prompt) : [], [preview]);
  const section = sections.find(item => item.id === sectionId) || sections[0];
  const full = sectionId === 'all';
  useEffect(() => {
    copySequence.current++;
    setCopyStatus('');
  }, [preview]);
  useEffect(() => { if (content.current) content.current.scrollTop = 0; }, [preview, sectionId]);
  function selectKind(id) { setKind(id); setSectionId(id === 'image' ? 'text' : '01'); }
  async function copyPrompt() {
    const sequence = ++copySequence.current;
    try {
      await navigator.clipboard.writeText(preview.prompt);
      if (sequence === copySequence.current) setCopyStatus(uiText('Copied!'));
    } catch {
      if (sequence !== copySequence.current) return;
      setSectionId('all');
      // The raw text remains selectable even if clipboard permission is denied.
      setCopyStatus(uiText('Clipboard unavailable. Select and copy the full prompt manually.'));
    }
  }
  return <section className="card prompt-explorer" aria-labelledby="training-prompt-title">
    <div className="prompt-explorer-header">
      <div><span className="prompt-explorer-kicker">{uiText('AI transparency')}</span><h3 id="training-prompt-title">{uiText('Prompt explorer')}</h3>
        <p>{uiText('Inspect the instructions and JSON structure used to generate your training exercises.')}</p>
        <button type="button" className="prompt-explorer-toggle" aria-expanded={expanded} aria-controls="training-prompt-panel" onClick={() => setExpanded(value => !value)}>{uiText(expanded ? 'Hide prompts' : 'View AI prompts')} <span aria-hidden="true">{expanded ? '−' : '→'}</span></button>
      </div>
      <PromptArtwork />
    </div>
    <div id="training-prompt-panel" hidden={!expanded} className="prompt-explorer-panel">
      {preview && <>
        <div className="prompt-explorer-controls">
          <label>{uiText('Prompt purpose')}<select value={kind} onChange={event => selectKind(event.target.value)}>{TRAINING_PROMPT_KINDS.map(item => <option key={item.id} value={item.id}>{uiText(item.label)}</option>)}</select></label>
          <label>{uiText('Study language')}<select value={language} onChange={event => setLanguage(event.target.value)}><option value="en">English (EN)</option><option value="de">Deutsch (DE)</option></select></label>
        </div>
        <div className="prompt-explorer-note"><strong>{uiText('Read-only preview')}</strong>{kind !== 'image' && <span className="prompt-explorer-mode">{uiText(modeName)}</span>}<p>{uiText(kind === 'image' ? 'This is the actual text instruction sent with an uploaded image. No image is included in this preview.' : 'Uses the selected mode and saved exercise settings, with example vocabulary instead of your personal words. Live input data varies by test.')}</p><p>{uiText('Opening this preview does not contact ChatGPT or change your settings.')}</p></div>
        <div className="prompt-explorer-reader">
          <div className="prompt-explorer-sections" role="group" aria-label={uiText('Prompt sections')}>
            {sections.map(item => <button type="button" key={item.id} aria-pressed={!full && section?.id === item.id} onClick={() => setSectionId(item.id)}>{item.id !== 'text' && <span className="prompt-section-index">{item.id}</span>}<span>{uiText(sectionLabels[item.id] || item.title)}</span></button>)}
            <button type="button" className="prompt-full-choice" aria-pressed={full} onClick={() => setSectionId('all')}>{uiText('Full prompt')}</button>
          </div>
          <div className="prompt-explorer-detail">
            <div className="prompt-explorer-detail-header"><strong>{full ? uiText('Full prompt') : section.id === 'text' ? uiText('Prompt text') : `${section.id}. ${section.title}`}</strong><button type="button" onClick={copyPrompt}>{uiText('Copy full prompt')}</button></div>
            <pre ref={content} tabIndex={0} className={`prompt-explorer-content${full || section.id === '09' || section.id === '08' || section.id === '10' ? ' prompt-code' : ''}`}>{full ? preview.prompt : section.body}</pre>
          </div>
        </div>
        <p className="prompt-explorer-status" role="status">{copyStatus}</p>
      </>}
    </div>
  </section>;
}

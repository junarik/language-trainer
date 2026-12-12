import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { uiText } from '../../i18n/index.js';
import { formatPromptSection } from '../../services/structuredPromptPreview.js';
import { Button, Card, SelectField } from '../ui/index.js';
import './prompt-explorer.css';

// The instruction text is intentionally not translated: show exactly what AI
// receives. Only the explorer controls follow the interface locale.
const sectionLabels = {
  '01': 'Role', '02': 'Question type', '03': 'Language', '04': 'Word context',
  '05': 'Question requirements', '06': 'Answer requirements', '07': 'Answer mechanics',
  '08': 'Output format', '09': 'Input data', '10': 'Additional instructions', text: 'Prompt text'
};

export default function PromptExplorer({ kinds, buildPreview, splitPrompt, language, onLanguageChange, children }) {
  const id = useId();
  const [kind, setKind] = useState(kinds[0].options?.[0].id || kinds[0].id);
  const [sectionId, setSectionId] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');
  const content = useRef(null);
  const copySequence = useRef(0);
  const preview = useMemo(() => buildPreview(kind, language), [kind, language, buildPreview]);
  const sections = useMemo(() => preview ? splitPrompt(preview.prompt) : [], [preview, splitPrompt]);
  const section = sections.find(item => item.id === sectionId) || sections[0];
  const full = sectionId === 'all' || !section;
  useEffect(() => {
    copySequence.current++;
    setCopyStatus('');
  }, [preview]);
  useEffect(() => { if (content.current) content.current.scrollTop = 0; }, [preview, sectionId]);
  function selectKind(id) { setKind(id); setSectionId(null); }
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
  const heading = full
    ? uiText('Full prompt')
    : section && (/^\d+$/.test(section.id)
      ? `${section.id}. ${section.title}`
      : uiText(sectionLabels[section.id] || section.title));
  const isCode = full || (section && (['08', '09', '10'].includes(section.id) || section.json));

  return (
    <Card as="section" className="prompt-explorer" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="prompt-reader-title">{uiText('Prompt explorer')}</h3>
      <div className="prompt-explorer-panel">
        {preview && <>
          <div className="prompt-explorer-controls">
            <SelectField label={uiText('Prompt purpose')} value={kind}
              onChange={event => selectKind(event.target.value)}>
              {kinds.map(item => item.options ? (
                <optgroup key={item.id} label={uiText(item.label)}>
                  {item.options.map(option => (
                    <option key={option.id} value={option.id}>
                      {item.labelTemplate
                        ? uiText(item.labelTemplate, uiText(option.label))
                        : uiText(option.label)}
                    </option>
                  ))}
                </optgroup>
              ) : (
                <option key={item.id} value={item.id}>{uiText(item.label)}</option>
              ))}
            </SelectField>
            <SelectField label={uiText('Study language')} value={language}
              onChange={event => onLanguageChange(event.target.value)}>
              <option value="en">English (EN)</option>
              <option value="de">Deutsch (DE)</option>
            </SelectField>
          </div>
          {children}

          <div className="prompt-explorer-note">
            <strong>{uiText('Read-only preview')}</strong>
            {preview.badge && <span className="prompt-explorer-mode">{uiText(preview.badge)}</span>}
            <p>{uiText(preview.note)}</p>
            <p>{uiText('Opening this preview does not contact ChatGPT or change your settings.')}</p>
          </div>

          <div className="prompt-explorer-reader">
            <div className="prompt-explorer-sections" role="group" aria-label={uiText('Prompt sections')}>
              {sections.map(item => (
                <Button key={item.id} variant="selection"
                  aria-pressed={!full && section?.id === item.id}
                  onClick={() => setSectionId(item.id)}>
                  {/^\d+$/.test(item.id) && <span className="prompt-section-index">{item.id}</span>}
                  <span>{uiText(sectionLabels[item.id] || item.title)}</span>
                </Button>
              ))}
              <Button variant="selection" className="prompt-full-choice"
                aria-pressed={full} onClick={() => setSectionId('all')}>
                {uiText('Full prompt')}
              </Button>
            </div>
            <div className="prompt-explorer-detail">
              <div className="prompt-explorer-detail-header">
                <strong>{heading || uiText('Full prompt')}</strong>
                <Button size="small" onClick={copyPrompt}>{uiText('Copy full prompt')}</Button>
              </div>
              <pre ref={content} tabIndex={0} className={`prompt-explorer-content${isCode ? ' prompt-code' : ''}`}>
                {full ? preview.prompt : formatPromptSection(section)}
              </pre>
            </div>
          </div>
          <p className="prompt-explorer-status" role="status">{copyStatus}</p>
        </>}
      </div>
    </Card>
  );
}

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { uiText } from '../../i18n/index.js';
import { formatPromptSection } from '../../services/structuredPromptPreview.js';
import { buildPromptReviewIndex, promptPurposes, reviewProgress } from '../../services/promptReview.js';
import { Button, Card, SelectField } from '../ui/index.js';
import PromptInstructionText from './PromptInstructionText.jsx';
import TrainingFullPrompt from './TrainingFullPrompt.jsx';
import './prompt-explorer.css';

// The instruction text is intentionally not translated: show exactly what AI
// receives. Only the explorer controls follow the interface locale.
const sectionLabels = {
  'ROLE & LANGUAGE': 'Role & language', 'QUESTION TYPE': 'Question type', 'WORD MEANING & USAGE': 'Word meaning & usage',
  'QUESTION REQUIREMENTS': 'Question requirements', 'ANSWER REQUIREMENTS': 'Answer requirements', 'ANSWER MECHANICS': 'Answer mechanics',
  'OUTPUT FORMAT': 'Output format', 'INPUT DATA': 'Input data',
  'GOLD CHALLENGE': 'Additional instructions', text: 'Prompt text'
};

export default function PromptExplorer({ kinds, buildPreview, splitPrompt, language, onLanguageChange, reviewed, onToggleReviewed, hideReviewed, onHideReviewedChange, initialSection, initialKind, fullPromptOnly, children }) {
  const id = useId();
  const [kind, setKind] = useState(initialKind || kinds[0].options?.[0].id || kinds[0].id);
  const [sectionId, setSectionId] = useState(initialSection ?? null);
  const [copyStatus, setCopyStatus] = useState('');
  const content = useRef(null);
  const copySequence = useRef(0);
  const purposes = useMemo(() => promptPurposes(kinds), [kinds]);
  const index = useMemo(() => buildPromptReviewIndex(kinds, buildPreview, splitPrompt, language), [kinds, buildPreview, splitPrompt, language]);
  const preview = index.previews.get(kind);
  const sections = preview.sections;
  const hasUnread = item => item.blocks.some(block => !block.sample && !reviewed.has(block.text));
  const section = sections.find(item => item.id === sectionId) || sections.find(item => hasUnread(item)) || sections[0];
  const progress = reviewProgress(sections, reviewed);
  function purposeLabel(purposeId) {
    const item = purposes.find(option => option.id === purposeId);
    return item.labelTemplate ? uiText(item.labelTemplate, uiText(item.label)) : uiText(item.label);
  }
  function optionLabel(purposeId) {
    const count = reviewProgress(index.previews.get(purposeId).sections, reviewed);
    return `${purposeLabel(purposeId)} · ${count.done === count.total ? uiText('Reviewed') : uiText('{0} unread', count.total - count.done)}`;
  }
  function sharedReferences(block) {
    return (index.references.get(block.text) || []).filter(ref => ref.purpose !== kind);
  }
  const full = sectionId === 'all' || !section;
  useEffect(() => {
    copySequence.current++;
    setCopyStatus('');
  }, [preview]);
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [preview, sectionId]);
  function selectKind(id, targetSection = null) {
    if (fullPromptOnly) {
      setKind(id);
      setSectionId('all');
      return;
    }
    const nextSections = index.previews.get(id).sections;
    const unread = nextSections.find(item => hasUnread(item));
    setKind(id);
    setSectionId(targetSection ?? unread?.id ?? nextSections[0]?.id);
  }
  function nextUnread() {
    const position = full ? -1 : sections.indexOf(section);
    const ordered = [...sections.slice(position + 1), ...sections.slice(0, position + 1)];
    const next = ordered.find(item => hasUnread(item));
    if (next) setSectionId(next.id);
  }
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
    : section && (section.number
      ? `${section.number}. ${section.title}`
      : uiText(sectionLabels[section.id] || section.title));

  return (
    <Card as="section" className="prompt-explorer" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="prompt-reader-title">{uiText('Prompt explorer')}</h3>
      <div className="prompt-explorer-panel">
        {preview && (fullPromptOnly ? <TrainingFullPrompt
          kinds={kinds} kind={kind} onSelect={selectKind}
          language={language} onLanguageChange={onLanguageChange}
          preview={preview} initialSection={sectionId} onCopy={copyPrompt}
          copyStatus={copyStatus}
        >{typeof children === 'function' ? children(kind) : children}</TrainingFullPrompt> : <>
          <div className="prompt-explorer-controls">
            <SelectField label={uiText('Prompt purpose')} value={kind}
              onChange={event => selectKind(event.target.value)}>
              {kinds.map(item => item.options ? (
                <optgroup key={item.id} label={uiText(item.label)}>
                  {item.options.map(option => (
                    <option key={option.id} value={option.id}>
                      {optionLabel(option.id)}
                    </option>
                  ))}
                </optgroup>
              ) : (
                <option key={item.id} value={item.id}>{optionLabel(item.id)}</option>
              ))}
            </SelectField>
            <SelectField label={uiText('Study language')} value={language}
              onChange={event => onLanguageChange(event.target.value)}>
              <option value="en">English (EN)</option>
              <option value="de">Deutsch (DE)</option>
            </SelectField>
          </div>
          {typeof children === 'function' ? children(kind) : children}

          <div className="prompt-explorer-note">
            <strong>{uiText('Read-only preview')}</strong>
            {preview.badge && <span className="prompt-explorer-mode">{uiText(preview.badge)}</span>}
            <p>{uiText(preview.note)}</p>
            <p>{uiText('Opening this preview does not contact ChatGPT or change your settings.')}</p>
          </div>

          <div className="prompt-review-toolbar lt-core-ui">
            {preview.uses?.length > 0 && <div className="prompt-review-dependency">
              <strong>{uiText('Uses the same prompt builder as:')}</strong>
              {preview.uses.map(source => <Button key={source} size="small" onClick={() => selectKind(source)}>{purposeLabel(source)}</Button>)}
              <p>{uiText('Request-specific sections can differ. Identical text is marked as shared below.')}</p>
            </div>}
            {preview.sources?.length > 0 && <p className="prompt-review-source">
              <strong>{uiText('Source:')}</strong> {preview.sources.map(source => <code key={source}>{source}</code>)}
            </p>}
            <div className="prompt-review-controls">
              <span>{uiText('Instructions reviewed:')} {progress.done}/{progress.total}</span>
              <div className="prompt-review-actions">
                <Button size="small" onClick={nextUnread} disabled={progress.done === progress.total}>{uiText('Next unread section')}</Button>
                <Button size="small" aria-pressed={hideReviewed} onClick={() => onHideReviewedChange(!hideReviewed)}>{uiText(hideReviewed ? 'Show reviewed text' : 'Collapse reviewed text')}</Button>
              </div>
            </div>
            <p>{uiText('Identical instructions share review marks across prompts. Changed text needs review unless that exact instruction is already reviewed elsewhere. Review marks are saved in this browser when available.')}</p>
          </div>

          <div className="prompt-explorer-reader">
            <div className="prompt-explorer-sections" role="group" aria-label={uiText('Prompt sections')}>
              {sections.map(item => {
                const count = reviewProgress([item], reviewed);
                return <Button key={item.id} variant="selection"
                  className={count.total > 0 && count.done === count.total ? 'prompt-section-reviewed' : ''}
                  aria-pressed={!full && section?.id === item.id}
                  onClick={() => setSectionId(item.id)}>
                  {item.number && <span className="prompt-section-index">{item.number}</span>}
                  <span className="prompt-section-name">{uiText(sectionLabels[item.id] || item.title)}
                    <small className="prompt-section-review-count">{count.total === 0 ? uiText('Sample JSON') : count.done === count.total
                      ? uiText('Reviewed')
                      : `${count.done}/${count.total} ${uiText('reviewed')}`}
                      {item.blocks.some(block => sharedReferences(block).length) && ` · ${uiText('Shared')}`}
                    </small>
                  </span>
                </Button>;
              })}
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
              {full ? <pre ref={content} tabIndex={0} className="prompt-explorer-content prompt-code">{preview.prompt}</pre> : (
                <div ref={content} className="prompt-review-blocks" tabIndex={0}>
                  {section.blocks.map(block => {
                    if (block.sample) {
                      const json = formatPromptSection({ body: block.text, json: true });
                      return <article className="prompt-review-block" key={block.id}>
                        <div className="prompt-review-block-header"><span className="prompt-review-badge">{uiText('Illustrative JSON — not review-tracked')}</span></div>
                        <pre className="prompt-explorer-content prompt-code">{json}</pre>
                      </article>;
                    }
                    const done = reviewed.has(block.text);
                    const refs = sharedReferences(block);
                    return <article className="prompt-review-block" key={block.id}>
                      <div className="prompt-review-block-header">
                        <span className="prompt-review-badge">{refs.length ? uiText('Shared instruction') : uiText('Specific to this preview')}</span>
                        <Button size="small" aria-pressed={done} onClick={() => { setSectionId(section.id); onToggleReviewed(block.text); }}>
                          {uiText(done ? 'Mark unread' : 'Mark reviewed')}
                        </Button>
                      </div>
                      {refs.length > 0 && <details className="prompt-review-references">
                        <summary>{uiText('Also appears in')} {new Set(refs.map(ref => ref.purpose)).size} {uiText('other purposes')}</summary>
                        {refs.map(ref => {
                          const refReviewed = done;
                          return <Button
                            key={`${ref.purpose}:${ref.section}`}
                            size="small"
                            className={refReviewed ? 'prompt-reference-reviewed' : ''}
                            title={uiText(refReviewed ? 'Reviewed' : 'Unread')}
                            onClick={() => selectKind(ref.purpose, ref.section)}
                          >{purposeLabel(ref.purpose)}</Button>;
                        })}
                      </details>}
                      {done && hideReviewed ? <p className="prompt-review-collapsed">{uiText('Reviewed — text collapsed')}</p> : (
                        <PromptInstructionText text={block.text} />
                      )}
                    </article>;
                  })}
                </div>
              )}
            </div>
          </div>
          <p className="prompt-explorer-status" role="status">{copyStatus}</p>
        </>)}
      </div>
    </Card>
  );
}

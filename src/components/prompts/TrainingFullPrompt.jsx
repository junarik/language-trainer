import React, { useEffect, useId, useRef } from 'react';
import { uiText } from '../../i18n/index.js';
import { findPromptInputDataHeading, findTrainingPromptOutputTarget } from '../../services/promptInputLinks.js';
import { Button, SelectField } from '../ui/index.js';
import { InputDataLinks } from './PromptInstructionText.jsx';
import TrainingArtwork from '../training/TrainingArtwork.jsx';
import { trainingPurposePicker } from '../../services/trainingPromptPreview.js';

function PurposeTiles({ kinds, kind, onSelect, readerId, children }) {
  const { primary, active, variants } = trainingPurposePicker(kinds, kind);
  return <div className="training-purpose-picker" role="group" aria-label={uiText('Prompt purpose')}>
    <div className="training-purpose-grid">
      {primary.map(option => <Button key={option.id} variant="selection" className="training-purpose-tile" data-purpose={option.id}
        aria-pressed={active === option.id} aria-controls={readerId} onClick={() => onSelect(option.id)}>
        <span className="training-purpose-copy"><strong>{uiText(option.label)}</strong>
          <span>{uiText(active === option.id ? 'Selected' : 'View prompt')} <span aria-hidden="true">{active === option.id ? '✓' : '→'}</span></span>
        </span>
        <TrainingArtwork kind={option.id === 'standard' ? 'new' : option.id} className="training-purpose-art" />
      </Button>)}
    </div>
    {variants.length > 0 && <div className="training-purpose-variants" role="group" aria-label={uiText('Prompt variants')}>
      <div className="training-purpose-variant-grid">
        {variants.map(option => <Button key={option.id} variant="selection" aria-pressed={kind === option.id}
          aria-controls={readerId} onClick={() => onSelect(option.id)}>{uiText(option.id.startsWith('gold:') ? 'Gold Challenge' : option.label)}</Button>)}
      </div>
      {children}
    </div>}
  </div>;
}


// The reader displays the original prompt, except for the preview-only label
// on the sample input heading. Anchors and that label never change the prompt.
function FullPromptText({ prompt, input, output, inputDataHeading, outputExample, openInputData, openOutputExample }) {
  const targets = [
    input && { ...input, id: 'training-prompt-input-data', ref: inputDataHeading,
      displayText: input.text.replace('INPUT DATA]', 'INPUT DATA — EXAMPLE]') },
    output && { ...output, id: 'training-prompt-output-example', ref: outputExample }
  ].filter(Boolean).sort((a, b) => a.index - b.index);
  const parts = [];
  let position = 0;
  const text = (start, end) => {
    if (start >= end) return;
    const value = prompt.slice(start, end);
    // Never link words within the actual input JSON (learner data).
    parts.push(input && start >= input.index && start < input.end ? value :
      <InputDataLinks key={start} text={value} onOpenInputData={input ? openInputData : undefined}
        onOpenOutputExample={output?.json ? openOutputExample : undefined} />);
  };
  for (const target of targets) {
    text(position, target.index);
    parts.push(<span key={target.id} id={target.id} ref={target.ref} tabIndex={-1}
      className="prompt-input-data-target">{target.displayText ?? target.text}</span>);
    position = target.index + target.text.length;
  }
  text(position, prompt.length);
  return parts;
}

export default function TrainingFullPrompt({ kinds, kind, onSelect, language, onLanguageChange, preview, initialSection, onCopy, copyStatus, children }) {
  const readerId = useId();
  const content = useRef(null);
  const inputDataHeading = useRef(null);
  const outputExample = useRef(null);
  const input = findPromptInputDataHeading(preview.prompt);
  const output = findTrainingPromptOutputTarget(preview.prompt);
  function jumpTo(target) {
    target.current?.focus({ preventScroll: true });
    target.current?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
    if (initialSection === 'input-data-link') jumpTo(inputDataHeading);
    if (initialSection === 'output-example-link') jumpTo(outputExample);
  }, [preview, initialSection]);

  return <div className="training-full-prompt">
    <div className="training-purpose-language">
      <strong>{uiText('Prompt purpose')}</strong>
      <SelectField label={uiText('Study language')} value={language} onChange={event => onLanguageChange(event.target.value)}>
        <option value="en">English (EN)</option>
        <option value="de">Deutsch (DE)</option>
      </SelectField>
    </div>
    <PurposeTiles kinds={kinds} kind={kind} onSelect={onSelect} readerId={readerId}>{children}</PurposeTiles>
    <p className="training-preview-note">{uiText(preview.note)} {uiText('Opening this preview does not contact ChatGPT or change your settings.')}</p>
    <div className="prompt-explorer-detail" id={readerId}>
      <div className="prompt-explorer-detail-header">
        <strong>{uiText('Full prompt')}</strong>
        <div className="training-full-prompt-actions">
          {output && <Button size="small" onClick={() => jumpTo(outputExample)}>
            {uiText(output.json ? 'Go to output JSON' : 'Go to output format')} <span aria-hidden="true">↓</span>
          </Button>}
          <Button size="small" onClick={onCopy}>{uiText('Copy full prompt')}</Button>
        </div>
      </div>
      <pre ref={content} tabIndex={0} className="prompt-explorer-content prompt-code"><FullPromptText prompt={preview.prompt}
        input={input} output={output} inputDataHeading={inputDataHeading} outputExample={outputExample}
        openInputData={() => jumpTo(inputDataHeading)} openOutputExample={() => jumpTo(outputExample)} /></pre>
    </div>
    <p className="prompt-explorer-status" role="status">{copyStatus}</p>
  </div>;
}

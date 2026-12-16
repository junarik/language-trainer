import React, { useRef } from 'react';
import ManualWordRows from './ManualWordRows.jsx';
import { uiText, partOfSpeechOptions } from '../../i18n/index.js';
import { AI_MAX_WORDS } from '../../services/aiTraining.js';
import { WORD_IMAGE_ACCEPT } from '../../services/wordImageImport.js';

export default function TrainingWordSource({ mode, onMode, dictionaryParts = [], onDictionaryParts, draft, onDraft, count, error, busy, language, connected, photoBusy, photoError, photoNotice, onImage, dictionarySettings }) {
  const imageInput = useRef(null);
  const manual = mode === 'manual';
  return <section className="training-word-source" aria-labelledby="training-word-source-title">
    <h3 id="training-word-source-title">{uiText('Choose words')}</h3>
    <div className="training-source-switch" role="group" aria-label={uiText('Word source')}>
      <button type="button" aria-pressed={manual} disabled={busy} onClick={() => onMode('manual')}>{uiText('Enter new words')}</button>
      <button type="button" aria-pressed={!manual} disabled={busy} onClick={() => onMode('dictionary')}>{uiText('From dictionary')}</button>
    </div>
    {!manual && dictionarySettings}
    {!manual && <fieldset className="training-dictionary-parts" disabled={busy}>
      <legend>{uiText('Parts of speech')}</legend>
      <p className="hint">{uiText('Choose which parts of speech to include in this test.')}</p>
      <div className="preset-chips">
        <button type="button" aria-pressed={!dictionaryParts.length} onClick={() => onDictionaryParts([])}>{uiText('All')}</button>
        {partOfSpeechOptions().map(([part, label]) => <button key={part} type="button" aria-pressed={dictionaryParts.includes(part)}
          onClick={() => onDictionaryParts(dictionaryParts.includes(part) ? dictionaryParts.filter(p => p !== part) : [...dictionaryParts, part])}>{label}</button>)}
      </div>
    </fieldset>}
    {manual && <div className="training-source-input">
      <div className="training-source-heading">
        <div id="training-manual-words-label" className="training-source-label">{uiText('Words and expressions')}</div>
        <input ref={imageInput} type="file" accept={WORD_IMAGE_ACCEPT} hidden disabled={busy || !connected || !language}
          onChange={event => {const file = event.target.files?.[0];event.target.value = '';if (file) onImage(file);}} />
        <button type="button" className="training-image-import" disabled={busy || !connected || !language}
          aria-describedby="training-image-hint" onClick={() => imageInput.current?.click()}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
          {uiText(photoBusy ? 'Reading image with ChatGPT…' : 'Import words from image')}
        </button>
      </div>
      <p className="hint training-image-hint" id="training-image-hint">{uiText(connected ? 'JPEG, PNG or WebP, up to 5 MB. Your image is sent to ChatGPT to extract words and their visible meanings or context.' : 'Connect ChatGPT in Settings to import words from images.')}</p>
      {photoBusy && <p className="training-image-status" role="status">{uiText('Reading image with ChatGPT…')}</p>}
      {photoError && <p className="bad training-image-status" role="alert">{photoError}</p>}
      {photoNotice && <p className="training-image-status" role="status">{photoNotice}</p>}
      <ManualWordRows draft={draft} onDraft={onDraft} busy={busy} language={language} error={error} />
      <div id="training-word-source-status" className={error ? 'bad' : 'training-source-count'} aria-live="polite">{error || uiText('{0} / {1} unique words', count, AI_MAX_WORDS)}</div>
      <p className="hint" id="training-word-source-hint">{uiText('Press Enter to add a new field. Paste a list to fill multiple fields at once.')}</p>
      <p className="hint">{uiText('Complete the Gold Challenge with 100% to add words and medals to your dictionary.')}</p>
    </div>}
  </section>;
}

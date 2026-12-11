import React, { useEffect, useRef, useState } from 'react';
import { uiText } from '../i18n/index.js';
import TrainingArtwork from '../components/training/TrainingArtwork.jsx';
import PausedTraining from '../components/training/PausedTraining.jsx';
import './review-mistakes.css';

export default function ReviewMistakes() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const starting = useRef(false);
  async function refresh() {
    const token = ++sequence.current;
    setError('');
    try {
      const result = await window.languageTrainer.readMistakeReview();
      if (token === sequence.current) setData(result);
    } catch (e) {
      if (token === sequence.current) setError(e.message);
    }
  }
  useEffect(() => {
    const tab = event => { if (event.detail === 'reviewMistakes' && !window.languageTrainer?.aiRunActive()) refresh(); else sequence.current++; };
    window.addEventListener('trainer:tab', tab);
    return () => { sequence.current++; window.removeEventListener('trainer:tab', tab); };
  }, []);
  async function start() {
    if (starting.current) return;
    starting.current = true;
    setBusy(true); setError('');
    try { if (!await window.languageTrainer.startMistakeReview()) await refresh(); }
    catch (e) { setError(e.message); }
    finally { starting.current = false; setBusy(false); }
  }
  const items = data?.items || [];
  return <section id="reviewMistakes" role="tabpanel" aria-labelledby="reviewMistakesTab" hidden className="mistake-page">
    <header className="mistake-hero">
      <div><h2 className="workspace-page-title">{uiText('Review Mistakes')}</h2><p>{uiText('Turn your mistakes into knowledge, one word at a time.')}</p></div>
      <TrainingArtwork kind="mistakes" className="mistake-art" />
    </header>
    <PausedTraining prefix="mistakeReview" />
    {error && <div role="alert" className="library-error">{error}<button type="button" onClick={refresh}>{uiText('Try again')}</button></div>}
    {!data && !error && <p role="status" className="muted">{uiText('Loading mistakes…')}</p>}
    {data && <>
      <div className={`mistake-summary${items.length ? '' : ' is-clear'}`}>
        <div><span className="mistake-caption">{uiText('Words to review')}</span><strong className="mistake-count">{items.length}</strong><p>{uiText(items.length ? 'A correct answer removes a word. A mistake brings it back for more practice.' : 'You have no outstanding mistakes. New mistakes will appear here automatically.')}</p></div>
        <button type="button" className="primary" disabled={busy || data.paused || data.active || !items.length} onClick={start}>{uiText(busy ? 'Starting review…' : 'Start review')} <span aria-hidden="true">→</span></button>
      </div>
      {items.length > 0 && <div className="card mistake-list"><h2>{uiText('Words to review')} ({items.length})</h2><p className="muted">{uiText('Practice as many rounds as you need. No new tests are created.')}</p>
        <ul>{items.map(({key, word}) => <li key={key}><span className="mistake-dot" aria-hidden="true"/><strong>{word.term}</strong><span className="mistake-label">{uiText('Needs practice')}</span></li>)}</ul>
      </div>}
    </>}
  </section>;
}

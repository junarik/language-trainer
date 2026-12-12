import React from 'react';
import { uiText } from '../i18n/index.js';
import { MEDAL_TYPES } from '../services/goldMastery.js';
import './achievements.css';

export default function Achievements() {
  return <section id="achievements" role="tabpanel" aria-labelledby="achievementsTab" hidden>
    <header className="achievements-hero">
      <div><h2 className="workspace-page-title">{uiText('Achievements')}</h2><p>{uiText('Discover the medals you can earn for your vocabulary.')}</p></div>
      <svg viewBox="0 0 128 100" className="achievements-art" aria-hidden="true">
        <ellipse cx="65" cy="90" rx="41" ry="6" fill="#dbe8ed"/>
        <path d="M38 43L24 86l19-9 10 11 15-42M61 43l12 45 12-11 20 9-16-43" fill="#527bb9"/>
        <circle cx="64" cy="36" r="29" fill="#e2b64f"/><circle cx="64" cy="36" r="23" fill="#fff1c4" stroke="#c69b42" strokeWidth="2"/>
        <path d="M64 17l6 12 13 2-10 9 2 13-11-6-12 6 2-13-9-9 13-2z" fill="#c79a39"/>
        <path d="M15 19v12m-6-6h12M111 48v12m-6-6h12" stroke="#159889" strokeWidth="2.5" strokeLinecap="round"/>
      </svg>
    </header>
    <div className="achievement-grid">
      {MEDAL_TYPES.map(type => <article key={type.kind} className={`achievement-card achievement-${type.kind}`}>
        <span className={`word-medal word-medal-${type.kind} achievement-medal`} aria-hidden="true"><span className="word-medal-face">{type.symbol}</span></span>
        <div><p className="achievement-mode">{uiText(type.mode)}</p><h3>{uiText(type.label)}</h3><p>{uiText(type.description)}</p></div>
      </article>)}
    </div>
    <div className="card achievement-info"><h3>{uiText('Your medals stay with your words')}</h3><p>{uiText('Each word can earn one medal of each type. Completing a Gold Challenge removes the test, not your medals or learning history.')}</p><button type="button" className="primary" onClick={()=>window.languageTrainer?.showTab('dictionary')}>{uiText('View my dictionary')} →</button></div>
  </section>;
}

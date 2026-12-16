import React from 'react';
import { uiText } from '../i18n/index.js';
import { CURRENT_MEDAL_TYPES } from '../services/goldMastery.js';
import './achievements.css';

export default function Achievements() {
  return <section id="achievements" role="tabpanel" aria-labelledby="achievementsTab" hidden>
    <header className="achievements-hero">
      <div><h2 className="workspace-page-title">{uiText('Achievements')}</h2><p>{uiText('Discover the medals you can earn for your vocabulary.')}</p></div>
      <svg viewBox="0 0 128 100" className="achievements-art" aria-hidden="true" focusable="false">
        {/* A trophy represents the whole collection, not an individual medal. */}
        <ellipse cx="64" cy="91" rx="41" ry="5" fill="#d5e5e3" />
        <path d="M25 42a39 39 0 0 1 78 0v15H25z" fill="#e2f2ef" />

        {/* Trophy handles and cup */}
        <path d="M38 27H23v9c0 12 7 19 20 20M90 27h15v9c0 12-7 19-20 20"
          fill="none" stroke="#c79736" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M37 18h54v22c0 17-11 29-27 29S37 57 37 40z"
          fill="#e5b84f" stroke="#c79736" strokeWidth="1.5" />
        <path d="M43 23h21v39C51 62 43 51 43 40z" fill="#ffdf82" />
        <path d="M45 19h38" stroke="#fff0bb" strokeWidth="3" strokeLinecap="round" />
        <path d="m55 41 6 6 12-14" fill="none" stroke="#fff9e6" strokeWidth="4"
          strokeLinecap="round" strokeLinejoin="round" />

        {/* Stem and teal presentation stand */}
        <path d="M59 68h10v9h10v5H49v-5h10z" fill="#d2a13c" />
        <rect x="39" y="81" width="50" height="9" rx="3" fill="#168c80" />
        <path d="M45 83h38" stroke="#71c4b8" strokeWidth="2" strokeLinecap="round" />

        {/* Small celebratory accents */}
        <path d="M15 13v12m-6-6h12M113 53v12m-6-6h12"
          stroke="#159889" strokeWidth="2.5" strokeLinecap="round" />
        <path d="m103 9 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#e5b84f" />
        <circle cx="18" cy="72" r="3" fill="#e5b84f" />
      </svg>
    </header>
    <div className="achievement-grid">
      {CURRENT_MEDAL_TYPES.map(type => <article key={type.kind} className={`achievement-card achievement-${type.kind}`}>
        <span className={`word-medal word-medal-${type.kind} achievement-medal`} aria-hidden="true"><span className="word-medal-face">{type.symbol}</span></span>
        <div><p className="achievement-mode">{uiText(type.mode)}{type.planned && <span className="achievement-planned">{uiText('Coming later')}</span>}</p><h3>{uiText(type.label)}</h3><p>{uiText(type.description)}</p></div>
      </article>)}
    </div>
    <div className="card achievement-info"><h3>{uiText('Your medals stay with your words')}</h3><p>{uiText('Words can earn the same medal type again in a new successful test. Completing a Gold Challenge removes the test, not your medals or learning history.')}</p><p>{uiText('Platinum and Diamond are retired. Previously earned medals remain in your dictionary.')}</p><button type="button" className="primary" onClick={()=>window.languageTrainer?.showTab('dictionary')}>{uiText('View my dictionary')} →</button></div>
  </section>;
}

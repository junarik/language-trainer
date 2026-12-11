import { uiText } from '../i18n/index.js';
import React from 'react';

export default function StreakSidebar() {
  return (
    <aside className="daily-sidebar" aria-label={uiText('Learning streak')}>
      <div className="card streak-card" id="streakCard" data-state="loading">
        <div className="streak-title"><h2>{uiText('Learning streak')}</h2><p id="streakDate" className="muted"></p></div>
        <div className="streak-emblem" aria-hidden="true">
          <svg viewBox="0 0 120 100" fill="none">
            <ellipse cx="60" cy="88" rx="25" ry="4" fill="#d9e8e5"/>
            <circle cx="60" cy="46" r="39" fill="#e5f4f0"/>
            <path className="streak-star" d="M60 10C63 33 73 43 96 46C73 49 63 59 60 82C57 59 47 49 24 46C47 43 57 33 60 10Z" fill="#16a394" stroke="#087e72" strokeWidth="1.5" strokeLinejoin="round"/>
            <path d="M60 22V46H36C49 43 56 35 60 22Z" fill="#a5e8d9"/>
            <path className="streak-spark" d="M96 8v16M88 16h16M21 66v12M15 72h12" stroke="#d5a74a" strokeWidth="3" strokeLinecap="round"/>
          </svg>
        </div>
        <div className="streak-count"><strong id="streakCount" aria-live="polite">—</strong><span>{uiText('Consecutive days')}</span></div>
        <p id="streakMessage" className="streak-message" role="status">{uiText('Loading activity…')}</p>
        <p className="streak-foot">{uiText('Finish one full test each day, in either study language. Any score counts.')}</p>
      </div>
    </aside>
  );
}

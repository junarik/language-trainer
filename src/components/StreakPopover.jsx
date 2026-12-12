import React, { useEffect, useRef, useState } from 'react';
import { uiText } from '../i18n/index.js';

function StreakStar() {
  return <svg className="streak-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path className="streak-star" d="M24 3C26 16 32 22 45 24C32 26 26 32 24 45C22 32 16 26 3 24C16 22 22 16 24 3Z" fill="#16a394" stroke="#087e72" strokeWidth="1.2" strokeLinejoin="round"/>
    <path d="M24 10v14H10c8-2 12-6 14-14Z" fill="#a5e8d9"/>
    <path className="streak-spark" d="M40 3v10M35 8h10" stroke="#d5a74a" strokeWidth="2" strokeLinecap="round"/>
  </svg>;
}

// React owns visibility and focus; the existing activity renderer owns the
// snapshot text and week cells. No additional storage or streak calculation.
export default function StreakPopover() {
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const root = useRef(null), trigger = useRef(null);
  const close = () => { setOpen(false); setHelp(false); };
  useEffect(() => {
    if (!open) return;
    function outside(event) { if (!root.current?.contains(event.target)) close(); }
    function escape(event) {
      if (event.key === 'Escape') { close(); trigger.current?.focus(); }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('trainer:tab', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('trainer:tab', close);
    };
  }, [open]);
  function viewCalendar() {
    close();
    window.languageTrainer?.showTab('history');
    const calendar = document.getElementById('activityCalendar');
    calendar?.focus({ preventScroll: true });
    calendar?.scrollIntoView({ block: 'start' });
  }
  return <div ref={root} id="streakCard" className="streak-control" data-state="loading">
    <button ref={trigger} type="button" className="streak-trigger" aria-expanded={open} aria-controls="streakPopover" onClick={() => open ? close() : setOpen(true)} title={uiText('Learning streak')}>
      <StreakStar/><span className="streak-sr-only">{uiText('Learning streak')}: </span><strong id="streakCount" aria-live="polite">—</strong>
    </button>
    <div id="streakPopover" className="streak-popover" role="region" aria-label={uiText('Learning streak')} hidden={!open}>
      <div className="streak-count"><StreakStar/><strong id="streakPanelCount">—</strong></div>
      <p className="streak-label">{uiText('Consecutive days')}</p>
      <p id="streakMessage" className="streak-message" role="status">{uiText('Loading activity…')}</p>
      <p id="streakCountdown" className="streak-countdown" hidden></p>
      <div id="streakWeek" className="streak-week" role="group" aria-label={uiText('This week')}></div>
      <div className="streak-popover-actions">
        <button type="button" aria-expanded={help} aria-controls="streakHelp" onClick={() => setHelp(!help)}>{uiText('How to earn a streak')}</button>
        <button type="button" className="primary" onClick={viewCalendar}>{uiText('View calendar')}</button>
      </div>
      <p id="streakHelp" className="streak-foot" hidden={!help}>{uiText('Finish one full test each day, in either study language. Any score counts.')}</p>
    </div>
  </div>;
}

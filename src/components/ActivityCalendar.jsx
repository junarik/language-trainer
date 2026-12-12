import React from 'react';
import { uiText } from '../i18n/index.js';

export default function ActivityCalendar() {
  return <div id="activityCalendar" className="card lt-month-card" tabIndex={-1}>
    <div className="list-head activity-heading"><div><h2>{uiText('Last 30 days')}</h2><p className="muted">{uiText('Completed tests across both study languages.')}</p></div><strong id="monthActivitySummary" className="activity-summary" aria-live="polite">—</strong></div>
    <div id="weekChart" className="lt-month-grid" role="group" aria-label={uiText('Activity in the last 30 days')}></div>
    <p id="monthActivityDetail" className="lt-month-detail" aria-live="polite">{uiText('Loading activity…')}</p>
    <div className="lt-month-legend"><span><i aria-hidden="true"/>{uiText('No completed test')}</span><span><i data-active="true" aria-hidden="true"/>{uiText('Test completed')}</span></div>
  </div>;
}

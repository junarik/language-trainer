import React from "react";

export default function DailySidebar() {
  return (
    <aside className="daily-sidebar" aria-label="Статистика навчання">
      <div className="card daily-card">
        <div className="daily-title">
          <div className="daily-emblem" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="15" cy="17" r="11"></circle>
              <circle cx="15" cy="17" r="6"></circle>
              <path d="m15 17 12-12m-5 0h5v5" strokeLinecap="round" strokeLinejoin="round"></path>
            </svg>
          </div>
          <div>
            <h2>Щоденна ціль</h2>
            <p id="dailyDate" className="daily-date"></p>
          </div>
        </div>
        <div className="goal-visual">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="goal-track" cx="60" cy="60" r="49"></circle>
            <circle id="goalRing" className="goal-fill" cx="60" cy="60" r="49" pathLength="100"></circle>
          </svg>
          <div className="goal-number">
            <strong id="dailyWords" aria-live="polite">0/10</strong>
            <small>слів сьогодні</small>
          </div>
        </div>
        <p id="dailyMessage" className="goal-message">Залишилось 10 слів</p>
        <div className="daily-metrics">
          <div className="daily-metric">
            <strong id="dailyTests">0</strong>
            <span>Тестів сьогодні</span>
          </div>
          <div className="daily-metric">
            <strong id="dailyAccuracy">—</strong>
            <span>Точність</span>
          </div>
        </div>
        <p className="goal-foot">Зараховуються різні слова, на які ти правильно відповів сьогодні у збережених тестах. Повтор одного слова не збільшує лічильник.</p>
      </div>
      <div className="card week-card">
        <h3 className="week-title">Останні 7 днів</h3>
        <div id="weekChart" className="week-chart" aria-label="Правильні унікальні слова за днями"></div>
        <p className="goal-foot">Правильно відгадані різні слова за день.</p>
      </div>
    </aside>
  );
}

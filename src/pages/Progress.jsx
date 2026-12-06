import React from "react";

export default function Progress() {
  return (
    <section id="learned" role="tabpanel" aria-labelledby="learnedTab" hidden>
      <div className="card learning-card">
        <div className="list-head">
          <div>
            <h2>Мій прогрес</h2>
            <p className="muted">Статистика відповідей у тестах</p>
          </div>
          <span className="badge">Статистика</span>
        </div>
        <div className="history-summary">
          <div className="history-stat">
            <strong id="learnedTotal">0</strong>
            <span>Слів із відповідями</span>
          </div>
          <div className="history-stat">
            <strong id="learnedNew">0</strong>
            <span>Вперше перевірено за рік</span>
          </div>
          <div className="history-stat">
            <strong id="learnedDays">0</strong>
            <span>Активних днів за рік</span>
          </div>
        </div>
        <div className="learning-chart-card">
          <div className="learning-chart-head">
            <div>
              <span className="muted" id="chartMetricLabel">Усього відповідей</span>
              <div className="chart-value">
                <strong id="chartValue">0</strong>
                <span id="chartChange">+0</span>
              </div>
            </div>
            <div className="chart-controls" aria-label="Період графіка">
              <button type="button" data-chart-days="30">1М</button>
              <button type="button" data-chart-days="90">3М</button>
              <button type="button" data-chart-days="180">6М</button>
              <button type="button" data-chart-days="365" aria-pressed="true">1Р</button>
            </div>
          </div>
          <div className="chart-mode" aria-label="Показник графіка">
            <button type="button" data-chart-mode="cumulative" aria-pressed="true">Усі відповіді</button>
            <button type="button" data-chart-mode="daily" aria-pressed="false">Відповіді за день</button>
          </div>
          <svg id="learningChart" viewBox="0 0 760 270" role="img" aria-label="Графік відповідей">
            <defs>
              <linearGradient id="learningFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#58cc02" stopOpacity=".25"></stop>
                <stop offset="100%" stopColor="#58cc02" stopOpacity=".015"></stop>
              </linearGradient>
            </defs>
            <g id="chartGrid"></g>
            <path id="chartArea" fill="url(#learningFill)"></path>
            <path id="chartLine" fill="none" stroke="#58a90b" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"></path>
            <g id="chartCursor">
              <line stroke="#879c83" strokeDasharray="4 4"></line>
              <circle r="5" fill="#58a90b" stroke="white" strokeWidth="2"></circle>
            </g>
            <rect id="chartHit" x="48" y="12" width="692" height="220" fill="transparent"></rect>
          </svg>
          <div className="chart-date-line">
            <span id="chartSelectedDate"></span>
            <span id="chartSelectedInfo"></span>
          </div>
          <label className="chart-slider-label" htmlFor="chartDay">Перегляд дня</label>
          <input id="chartDay" type="range" min="0" max="364" defaultValue="364" aria-label="Дата на графіку" />
          <p id="chartHint" className="hint">Графік використовує лише збережені результати. Рухай курсор або натисни на графік, щоб побачити показники за день.</p>
        </div>
      </div>
      <div className="card">
        <div className="list-head learned-list-head">
          <h2>
            {"Рейтинг слів "}
            <span id="learnedCount" className="muted"></span>
          </h2>
          <div className="learned-tools">
            <input id="learnedSearch" type="search" placeholder="Пошук слова або тегу…" aria-label="Пошук слів у рейтингу" />
            <select id="learnedSort" aria-label="Сортування рейтингу слів" defaultValue="attempts">
              <option value="attempts">Найбільше відповідей</option>
              <option value="correct">Найбільше правильних</option>
              <option value="errors">Найбільше помилок</option>
              <option value="recent">Остання перевірка</option>
              <option value="first">Перша перевірка (найновіші)</option>
              <option value="az">A → Z</option>
              <option value="accuracy">Найнижча точність</option>
            </select>
          </div>
        </div>
        <p className="muted">Рейтинг за кількістю спроб, включно з правильними, неправильними та пропущеними відповідями. Номер біля слова — його місце за кількістю спроб.</p>
        <p id="learnedEmpty" className="muted">Поки що немає відповідей.</p>
        <div id="learnedTableWrap" className="history-scroll" hidden>
          <table className="history-table learned-table">
            <thead>
              <tr>
                <th>Місце · Слово / теги</th>
                <th>Перша спроба</th>
                <th>Остання перевірка</th>
                <th>Спроби</th>
                <th>Правильно</th>
                <th>Помилки / пропуски</th>
                <th>Точність</th>
                <th>Деталі</th>
              </tr>
            </thead>
            <tbody id="learnedRows"></tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

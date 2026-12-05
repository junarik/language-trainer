import React from "react";

export default function History() {
  return (
    <section id="history" role="tabpanel" aria-labelledby="historyTab" hidden>
      <div className="card">
        <div className="list-head">
          <h2>Історія тестів</h2>
          <span className="badge">IndexedDB · локально</span>
        </div>
        <p className="muted">Результати зберігаються автоматично. Найновіші спроби — першими.</p>
        <div className="history-summary">
          <div className="history-stat">
            <strong id="historyCount">0</strong>
            <span>Спроб</span>
          </div>
          <div className="history-stat">
            <strong id="historyWords">0</strong>
            <span>Перевірено слів</span>
          </div>
          <div className="history-stat">
            <strong id="historyAccuracy">—</strong>
            <span>Загальна точність</span>
          </div>
        </div>
        <p id="historyEmpty" className="muted">Поки що немає збережених тестів. Пройди тест, щоб побачити результат.</p>
        <div id="historyTableWrap" className="history-scroll" hidden>
          <table className="history-table">
            <thead>
              <tr>
                <th>Дата й час початку</th>
                <th>Тривалість</th>
                <th>Слова</th>
                <th>Правильно</th>
                <th>Помилки</th>
                <th>Результат</th>
                <th>Деталі</th>
                <th className="history-actions" scope="col" aria-label="Дії"></th>
              </tr>
            </thead>
            <tbody id="historyRows"></tbody>
          </table>
        </div>
        <p className="hint">Тривалість — від початку до завершення тесту, включно з паузами. Слова — кількість перевірених / запланованих. Достроково завершені спроби з відповідями також зберігаються.</p>
      </div>
    </section>
  );
}

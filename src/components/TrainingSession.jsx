import React from "react";

// The legacy round engine owns these nodes. Mount exactly once, independently
// of either setup page. Both training modes reuse the same round and results.
export default function TrainingSession() {
  return (
    <section id="trainingSession" role="tabpanel" aria-labelledby="aiTrainingTab" hidden>
      <div className="card" id="testRound" hidden>
        <div id="roundMusicControls" className="audio-round-note muted" hidden>
          <span>Адаптивний режим · фонова музика</span>
          <button id="roundMusicToggle" type="button" aria-pressed="false">Вимкнути музику</button>
        </div>
        <p id="progress" className="muted"></p>
        <progress id="testProgress" value="0" max="1"></progress>
        <p id="questionType" className="badge"></p>
        <p id="instruction" className="muted"></p>
        <p id="prompt"></p>
        <img id="questionPhoto" className="photo-question" alt="Зображення для запитання" hidden />
        <div className="lt-answer-mode-row">
          <button id="toggleAnswerMode" type="button" className="lt-answer-mode" aria-pressed="false" hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h.01M10 10h.01M14 10h.01M17 10h.01M7 14h10"/></svg>
            <span id="answerModeLabel">Вписати самостійно</span>
          </button>
        </div>
        <form id="answerForm">
          <div id="delayPanel" hidden>
            <p id="delayMessage" role="status">Спробуй пригадати відповідь</p>
            <progress id="delayProgress" value="0" max="5"></progress>
            <button id="revealChoices" type="button">Показати зараз</button>
          </div>
          <label id="answerLabel" htmlFor="answer" hidden>Твоя відповідь</label>
          <input id="answer" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} hidden />
          <div id="tilePanel" hidden>
            <p className="hint">Натискай частини у правильному порядку. Натисни на вже вибрану частину, щоб повернути її. ␣ — пробіл.</p>
            <div id="tileBuilt" className="tile-built" aria-label="Складена відповідь"></div>
            <div id="tileBank" className="tile-bank" aria-label="Доступні частини"></div>
            <button id="clearTiles" type="button">Очистити</button>
          </div>
          <div id="gapChoices" className="gap-choices" role="group" aria-label="Варіанти відповіді" hidden></div>
          <p id="gapShortage" className="hint" role="status" hidden></p>
          <div className="actions">
            <button id="checkAnswer" className="primary" type="submit">Перевірити</button>
            <button id="skipAnswer" type="button">Не знаю</button>
            <button id="retryAlternative" type="button" className="lt-alt-retry" hidden>Спробувати ще</button>
            <button id="acceptAlternative" type="button" className="lt-alt-accept" hidden>Зарахувати й показати слово</button>
            <button id="nextAnswer" type="button" className="primary" hidden>Далі</button>
          </div>
        </form>
        <div id="feedback" role="status"></div>
        <div id="review" className="review" hidden></div>
        <button id="stopTest" type="button">Завершити тест</button>
      </div>
      <div className="card" id="testResult" hidden>
        <div id="perfectBanner" hidden>
          <div id="confettiLayer" aria-hidden="true"></div>
          <div className="perfect-trophy" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 5h12v10a6 6 0 0 1-12 0zM10 8H5v3a6 6 0 0 0 5 6m12-9h5v3a6 6 0 0 1-5 6M16 21v6m-6 0h12"></path>
              <path d="m16 8 1.3 2.5 2.7.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.7-.4z" fill="currentColor" stroke="none"></path>
            </svg>
          </div>
          <strong>100% — ідеально!</strong>
          <p>Усі відповіді правильні.</p>
        </div>
        <h2>Результат</h2>
        <p id="score"></p>
        <p id="resultMeta" className="muted"></p>
        <p id="resultSaveStatus" role="status" className="muted"></p>
        <button id="retrySaveResult" hidden>Повторити збереження</button>
        <div id="mistakes"></div>
        <div className="actions">
          <button id="restartTest" className="primary">Пройти ще раз</button>
          <button id="retryMistakes">Повторити помилки</button>
          <button id="backToSetup">Налаштування тесту</button>
          <button id="viewHistory">Історія тестів</button>
        </div>
      </div>
    </section>
  );
}

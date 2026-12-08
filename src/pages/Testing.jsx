import React from "react";

export default function Testing() {
  return (
    <section id="test" role="tabpanel" aria-labelledby="testTab" hidden>
      <div className="card" id="testSetup">
        <h2>Перевірка знань</h2>
        <p>Для кожного слова випадково обирається одне з увімкнених запитань. Обери рівень складності й типи завдань. Відповіді можуть бути у форматі вибору, складання з частин або письмового пригадування.</p>
        <div className="test-settings">
          <div className="setting-block">
            <div className="setting-heading">
              <h3>
                <label htmlFor="testWordCount">Кількість слів</label>
              </h3>
            </div>
            <div className="count-line">
              <input id="testWordCount" type="number" min="1" max="100" step="1" defaultValue="100" placeholder="100" aria-label="Кількість слів у тесті" />
              <div className="count-presets">
                <button type="button" data-count="5">5</button>
                <button type="button" data-count="10">10</button>
                <button type="button" data-count="20">20</button>
                <button type="button" data-count="30">30</button>
                <button type="button" data-count="100">100</button>
              </div>
            </div>
            <p className="hint">Введи кількість від 1 до 100 або вибери готову. Якщо доступно менше слів, тест використає всі доступні.</p>
          </div>
          <div className="setting-block">
            <div className="setting-heading">
              <h3><label htmlFor="creationPeriod">Період додавання слів</label></h3>
            </div>
            <select id="creationPeriod" defaultValue="week" aria-describedby="creationPeriodHint">
              <option value="today">Сьогодні</option>
              <option value="week">Цей тиждень</option>
              <option value="month">Цей місяць</option>
              <option value="all">За весь час</option>
            </select>
            <div className="difficulty-options">
              <label className="sound-toggle">
                <input id="includeNewQuestions" type="checkbox" defaultChecked />
                {" Включати нові запитання до раніше доданих слів"}
              </label>
              <label className="sound-toggle" style={{ paddingLeft: '1.25rem' }}>
                <input id="includeOldQuestions" type="checkbox" defaultChecked />
                {" Включати також старі запитання до цих слів"}
              </label>
              <p id="creationPeriodHint" className="hint">Якщо до старого слова додано нове запитання за вибраний період, друга галочка дозволяє включити також його старі запитання. Теги, типи та активність запитань враховуються. Слова без дати доступні за весь час або через нові запитання. Тиждень починається в понеділок.</p>
            </div>
          </div>
          <div className="setting-block">
            <div className="setting-heading">
              <h3>Теги слів</h3>
              <div className="setting-actions">
                <button id="clearTestTags" type="button">Очистити всі</button>
                <button id="allTestTags" type="button">Обрати всі</button>
              </div>
            </div>
            <div id="tagFilters"></div>
          </div>
          <div className="setting-block">
            <div className="setting-heading">
              <h3>Типи запитань</h3>
              <div className="setting-actions">
                <button id="allTestTypes" type="button">Усі</button>
                <button id="easyTestTypes" type="button">Легкі</button>
                <button id="hardTestTypes" type="button">Складні</button>
                <button id="noTestTypes" type="button">Жодного</button>
              </div>
            </div>
            <div id="typeFilters"></div>
            <p className="hint">Галочки можна змінювати окремо. Рівень кожного типу можна змінити в «Словник → Типи запитань». За потреби увімкни автоматичне ускладнення нижче.</p>
          </div>
          <div className="setting-block">
            <div className="setting-heading">
              <h3>Ускладнення та пригадування</h3>
            </div>
            <div className="difficulty-options">
              <label className="sound-toggle">
                <input id="autoHard" type="checkbox" aria-describedby="autoHardHint" defaultChecked />
                {" Автоматично ускладнювати механіку відповіді"}
              </label>
              <p id="autoHardHint" className="hint" aria-live="polite">Схожі за написанням слова або складання відповіді з частин для будь-якого вибраного типу.</p>
              <div className="lt-typed-settings">
                <label className="sound-toggle"><input id="typedEnabled" type="checkbox" /> Письмове пригадування</label>
                <label className="lt-typed-rate" htmlFor="typedRate">Частка письмових завдань
                  <select id="typedRate" defaultValue="25" disabled><option value="25">25%</option><option value="100">100%</option></select>
                </label>
                <p className="hint">25% — приблизно кожне четверте запитання, 100% — усі. Решта механік діє для неписьмових завдань. Режим можна змінювати під час тесту.</p>
              </div>
              <label className="sound-toggle">
                <input id="adaptiveDifficulty" type="checkbox" aria-describedby="adaptiveHint" />
                {" Адаптивна складність за історією відповідей"}
              </label>
              <p id="adaptiveHint" className="hint" aria-live="polite">Після двох останніх правильних відповідей — перевага складним типам; інакше — легким. Лише серед позначених типів.</p>
              <label className="sound-toggle">
                <input id="recallDelay" type="checkbox" />
                {" Спочатку пригадати слово без варіантів відповіді"}
              </label>
              <div className="delay-row">
                <label htmlFor="delaySeconds" className="delay-label">Затримка показу</label>
                <input id="delaySeconds" type="number" min="1" max="30" step="1" defaultValue="5" />
                <span className="muted">секунд</span>
              </div>
              <p className="hint">Поки триває відлік, видно тільки запитання. Варіанти або частини слова з’являться автоматично; їх також можна відкрити раніше. Для письмових завдань затримки немає.</p>
            </div>
          </div>
        </div>
        <p id="testAvailability" className="muted" aria-live="polite"></p>
        <button id="startTest" className="primary">Почати тест</button>
      </div>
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

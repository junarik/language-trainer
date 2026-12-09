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
              <label className="sound-toggle lt-test-mixed"><input id="typedMixed" type="checkbox" disabled /> Додати письмові завдання (25%)</label>
              <div className="lt-typed-settings">
                <label className="sound-toggle"><input id="typedEnabled" type="checkbox" /> Письмове пригадування (100%)</label>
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
    </section>
  );
}

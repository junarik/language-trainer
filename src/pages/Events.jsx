import React from "react";

export default function Events() {
  return (
    <section id="events" role="tabpanel" aria-labelledby="eventsTab" hidden>
      <div id="eventWorkspace">
        <div className="card event-hero">
          <div className="event-eyebrow">ТВОЯ ТЕМА · ТВІЙ ТЕМП</div>
          <div className="event-hero-heading">
            <div>
              <h2>Event creator</h2>
              <p>Перетвори життєву ситуацію на маленьку навчальну пригоду.</p>
            </div>
            <span className="event-emblem" aria-hidden="true">✦</span>
          </div>
          <div className="event-facts">
            <span>1 тематичний розділ</span>
            <span>До 12 юнітів</span>
            <span>4 види вправ</span>
          </div>
          <ol className="event-steps">
            <li>
              <b>1</b>
              {" Опиши тему"}
            </li>
            <li>
              <b>2</b>
              {" Отримай урок у ChatGPT"}
            </li>
            <li>
              <b>3</b>
              {" Імпортуй і навчайся"}
            </li>
          </ol>
        </div>
        <div className="event-view-switch" role="group" aria-label="Режим Events">
          <button id="eventShowLibrary" type="button" aria-pressed="false">Мої Events</button>
          <button id="eventShowCreator" type="button" aria-pressed="true">＋ Створити Event</button>
        </div>
        <div id="eventCreator">
          <div className="card">
            <div className="event-heading">
              <span className="event-step-number">1</span>
              <div>
                <h3>Яку ситуацію хочеш опанувати?</h3>
                <p className="muted">Підготуємо запит для ChatGPT. API та ключі не потрібні.</p>
              </div>
            </div>
            <form id="eventBriefForm">
              <label htmlFor="eventTopic">Тема розділу</label>
              <input id="eventTopic" required maxLength="160" placeholder="Наприклад, спілкування в школі" />
              <div className="event-form-grid">
                <div>
                  <label htmlFor="eventLevel">Рівень</label>
                  <select id="eventLevel" defaultValue="A2">
                    <option>A1</option>
                    <option>A2</option>
                    <option>B1</option>
                    <option>B2</option>
                    <option>C1</option>
                    <option>C2</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="eventUnitCount">Юнітів у розділі</label>
                  <input id="eventUnitCount" type="number" min="1" max="12" step="1" defaultValue="6" required />
                </div>
                <div>
                  <label htmlFor="eventExerciseCount">Вправ у юніті</label>
                  <select id="eventExerciseCount" defaultValue="6">
                    <option>4</option>
                    <option>6</option>
                    <option>8</option>
                    <option>10</option>
                  </select>
                </div>
              </div>
              <label htmlFor="eventContext">
                {"Для кого та навіщо? "}
                <span className="muted optional-label">· необов’язково</span>
              </label>
              <textarea id="eventContext" rows="3" maxLength="1500" placeholder="Я — мама школяра. Хочу поговорити з учителем, повідомити про відсутність і зрозуміти розклад."></textarea>
              <div className="actions event-actions">
                <button className="primary" type="submit">Підготувати промпт</button>
                <span id="eventLanguageHint" className="muted"></span>
              </div>
            </form>
            <div id="eventPromptPanel" className="event-prompt-panel" hidden>
              <label htmlFor="eventPrompt">Скопіюй запит і надішли його в ChatGPT</label>
              <textarea id="eventPrompt" rows="8" readOnly spellCheck={false}></textarea>
              <div className="actions">
                <button id="eventCopyPrompt" type="button" className="primary">Копіювати промпт</button>
                <a className="event-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Відкрити ChatGPT ↗</a>
              </div>
              <p className="hint">Промпт містить тему, рівень і формат відповіді. Сайт сам не надсилає дані в ChatGPT. Якщо відповідь обірвалася, попроси готовий JSON-файл або менше юнітів.</p>
            </div>
            <p id="eventPromptStatus" className="event-status" role="status"></p>
          </div>
          <div className="card">
            <div className="event-heading">
              <span className="event-step-number">2</span>
              <div>
                <h3>Додай відповідь ChatGPT</h3>
                <p className="muted">Встав JSON або відкрий файл. Спочатку покажемо попередній перегляд.</p>
              </div>
            </div>
            <label htmlFor="eventImportText">Готовий Event</label>
            <textarea id="eventImportText" rows="6" maxLength="1000000" spellCheck={false} placeholder="Встав сюди JSON із відповіді ChatGPT…"></textarea>
            <div className="actions event-actions">
              <button id="eventValidate" className="primary" type="button">Перевірити й переглянути</button>
              <label className="event-file-label" htmlFor="eventImportFile">
                Або JSON-файл
                <input id="eventImportFile" type="file" accept=".json,application/json" />
              </label>
              <button id="eventDemo" type="button">Спробувати приклад</button>
            </div>
            <p id="eventImportStatus" className="event-status" role="status"></p>
            <div id="eventPreview" className="event-preview" hidden>
              <div id="eventPreviewContent"></div>
              <p className="hint">Переглянь формулювання й відповіді: ChatGPT може помилятися. За потреби виправ JSON перед збереженням.</p>
              <button id="eventSave" type="button" className="primary">Зберегти Event</button>
            </div>
          </div>
        </div>
        <div id="eventLibrary" className="card event-library" hidden>
          <div className="list-head">
            <h2>
              {"Мої Events "}
              <span id="eventCount" className="muted"></span>
            </h2>
            <span className="badge" id="eventLibraryLanguage"></span>
          </div>
          <p className="muted">Проходь юніти послідовно. Збережені уроки працюють без інтернету.</p>
          <p id="eventLibraryStatus" className="event-status" role="status"></p>
          <p id="eventEmpty" className="event-empty">
            Тут почнеться твоя навчальна пригода.
            <br />
            Створи перший Event за темою, яка потрібна саме тобі.
          </p>
          <div id="eventList" className="event-list"></div>
          <p className="hint">Events і прогрес зберігаються у цьому браузері, окремо для DE та EN. Експортуй урок, щоб мати копію. Результати Events показуються тут; щоденна ціль стосується тестів словника.</p>
        </div>
      </div>
      <div id="eventPlayer" className="card event-player" hidden>
        <div className="event-player-top">
          <button id="eventExit" type="button">← До Events</button>
          <span id="eventPlayerMeta" className="muted"></span>
        </div>
        <p id="eventPlayerCourse" className="event-eyebrow"></p>
        <h2 id="eventPlayerTitle" tabIndex="-1"></h2>
        <div id="eventLessonIntro">
          <p id="eventUnitGoal" className="muted"></p>
          <h3>Слова та фрази юніту</h3>
          <dl id="eventVocabulary" className="event-vocabulary"></dl>
          <button id="eventBegin" className="primary" type="button">Почати урок</button>
        </div>
        <div id="eventExercisePanel" hidden>
          <label htmlFor="eventLessonProgress" id="eventExerciseProgress"></label>
          <progress id="eventLessonProgress" max="1" value="0"></progress>
          <span id="eventExerciseType" className="badge"></span>
          <h3 id="eventExercisePrompt" tabIndex="-1"></h3>
          <form id="eventAnswerForm">
            <div id="eventChoices" className="gap-choices" role="group" aria-label="Варіанти відповіді"></div>
            <div id="eventTextAnswer">
              <label htmlFor="eventAnswer">Твоя відповідь</label>
              <input id="eventAnswer" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength="1000" />
              <p className="hint">Регістр літер і крапка в кінці не впливають на результат.</p>
            </div>
            <div id="eventOrderAnswer" hidden>
              <p className="hint">Склади речення. Натисни на вибране слово, щоб повернути його.</p>
              <div id="eventBuilt" className="tile-built" aria-label="Складене речення"></div>
              <div id="eventBank" className="tile-bank" aria-label="Слова для речення"></div>
              <button id="eventClearTiles" type="button">Очистити речення</button>
            </div>
            <div className="actions event-actions">
              <button id="eventCheck" type="submit" className="primary">Перевірити</button>
              <button id="eventSkip" type="button">Не знаю</button>
              <button id="eventNext" type="button" className="primary" hidden>Далі</button>
            </div>
          </form>
          <div id="eventFeedback" className="event-feedback" role="status" hidden></div>
        </div>
        <div id="eventResult" hidden>
          <div className="event-result-mark" aria-hidden="true">✦</div>
          <h3>Юніт пройдено!</h3>
          <p id="eventScore"></p>
          <p id="eventProgressStatus" className="event-status" role="status"></p>
          <button id="eventRetrySave" type="button" hidden>Повторити збереження</button>
          <div id="eventMistakes"></div>
          <div className="actions event-actions">
            <button id="eventNextUnit" type="button" className="primary">Наступний юніт</button>
            <button id="eventRepeat" type="button">Повторити юніт</button>
            <button id="eventReturn" type="button">До розділу</button>
          </div>
        </div>
      </div>
    </section>
  );
}

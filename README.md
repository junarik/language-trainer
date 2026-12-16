# Language Trainer — міграція на React, етап 1

Це **проміжна версія**, а не завершене переписування. Джерело — архів `language-trainer-step-2.zip`. Уся статична розмітка перенесена в JSX-компоненти. Навігація використовує стан React, але старі контролери все ще керують вмістом сторінок через DOM, зберігають дані та виконують навчальні алгоритми. Не перемикай вкладки через демонтування компонентів: старі контролери очікують, що всі вкладки постійно присутні в DOM.

## Запуск у VS Code

Встанови Node.js 22 LTS (або сумісну новішу версію). Розпакуй архів, відкрий папку з `package.json` у VS Code і виконай в терміналі:

```sh
npm install
npm run dev
```

Відкрий адресу, яку покаже Vite (зазвичай http://localhost:5173/). Для збірки і локальної перевірки зібраної версії:

```sh
npm run build
npm run preview
```

Результат збірки лежить у `dist/`. Не відкривай вихідний `index.html` подвійним кліком: його тепер обробляє Vite. Не додавай `node_modules/` до Git. Після першого `npm install` збережи `package-lock.json` у репозиторії.

## Структура

| Файл | Відповідальність |
| --- | --- |
| `index.html` | Точка монтування React |
| `src/main.jsx` | Запуск React |
| `src/App.jsx` | Загальна композиція сторінок і початкова ініціалізація |
| `src/components/Navigation.jsx` | Навігація, стан активної вкладки |
| `src/components/Header.jsx` | Шапка і кнопки DE/EN (логіка перемикання ще стара) |
| `src/components/DailySidebar.jsx` | Розмітка щоденної статистики |
| `src/services/questionTypes.js` | Стандартні типи запитань, визначені в коді |
| `src/pages/Dictionary.jsx` | Розмітка словника: пошук, фільтри та перегляд контексту |
| `src/learning-context.css` | Стилі частин мови, збереженого контексту, AI-підказок і комбінованих завдань |
| `src/pages/AITraining.jsx` | Налаштування AI-тесту, промпт та імпорт JSON |
| `src/components/TrainingSession.jsx` | Інтерфейс проходження AI-тесту та результату |
| `src/services/aiTraining.js` | Вибірка слів, запит до AI, валідація та адаптація JSON до черги |
| `src/services/aiPrompts.js` | Текст AI-промптів |
| `src/pages/History.jsx` | Розмітка історії |
| `src/pages/Progress.jsx` | Розмітка графіків і списку вивчених слів |
| `src/pages/Settings.jsx` | Розмітка налаштувань |
| `src/styles.css` | Початковий CSS без змін |
| `src/loadLegacy.js` | Тимчасовий адаптер для завантаження старих контролерів |
| `public/legacy/script.js` | Словник, IndexedDB, тести, історія, статистика, мови |
| `public/legacy/audio.js` | Звукові ефекти, налаштування гучності |
| `public/legacy/main.js` | Ініціалізація даних і міст навігації |

## AI Training — єдиний режим навчання (етап 02)

- `AITraining.jsx` формує промпт та імпортує JSON; `TrainingSession.jsx` відображає імпортовану сесію. `public/legacy/script.js` запускає лише AI-чергу, повторення використовує ті самі завдання.
- Сторінку ручного тестування, фільтри, локальний підбір відповідей та адаптивний режим видалено. Збережена затримка показу варіантів поки підтримується з попередніх налаштувань; налаштування механік залишено до етапу 04.
- IndexedDB та історичні записи не змінено. Статистика обчислюється з наявних записів; AI-результати поки не зберігаються. Старі резервні копії залишаються сумісними.
- Старі параметри ручного тесту не використовуються; під час наступного збереження налаштувань записуються лише актуальні параметри. Звуки відповідей та ідеального результату залишено; музику адаптивного тесту видалено.
- Регресійні перевірки: `node --test tests/*.test.mjs`. Для перевірки збірки: `npm run build`.

## Словник як база знань (етап 03)

- Словник показує вже збережені слова. Ручне додавання та редагування метаданих видалено; створення слів у майбутніх AI-тестах ще не реалізовано. Слова без запитань залишаються доступними для AI Training.
- Запитання, їхні компоненти, фото, відповіді, альтернативи, підказки та пояснення в наявних записах залишаються контекстом для AI. У картці слова їх можна переглядати, але не редагувати чи перемикати активність.
- Пошук, фільтри й повні резервні копії у налаштуваннях залишаються доступними. Окремий імпорт та експорт словника видалено. Схема IndexedDB і формат резервних копій не змінюються; не потрібно очищати базу або виконувати нову міграцію. Видалення слова, як і раніше, є окремою явно підтвердженою дією; історія не видаляється.
- Нові AI-завдання залишаються у поточній сесії до реалізації збережених тестів. Зв’язки між запитаннями та тестами, редагування тестів і перехід зі словника до тесту — наступні етапи, не фіктивні посилання в поточній версії.
- Регресійні перевірки етапу: `node --test tests/*.test.mjs`. Після застосування перевірити пошук, фільтрацію, перегляд контексту, резервні копії, обидві мови й генерацію/проходження AI-тесту.

## Мінімалістичний інтерфейс (етап 03C)

- `App.jsx` розміщує навігацію ліворуч; усі чотири вкладки залишаються змонтованими. `dashboard.css` відповідає за розкладку, палітру та адаптивний інтерфейс. На вузьких екранах навігація переходить у верхню панель.
- `TrainingSession.jsx` відображає запитання та відповіді у двох колонках (на мобільних — вертикально), а відгук і дії — у нижній панелі. Під час активного тесту звичайна навігація й статистика приховані; кнопка «До словника» залишає тест відкритим, не завершуючи його.
- `SessionProgress.jsx` отримує лише стан запитань через подію `trainer:round-progress`. Індикатори не є кнопками: порядок проходження, перевірка, жовті альтернативи, повторення та підрахунок результатів залишаються під контролем існуючого рушія. Збережені тести, закладки та довільна навігація між запитаннями не додаються.
- Схеми даних і формат AI JSON не змінено. Виправлено застаріле звернення до поля `term` на старті після видалення редактора словника.
- Перевірки: `node --test tests/*.test.mjs`; перед публікацією також `npm run build` і `npm run dev`.

## Як продовжити міграцію

1. Виділити сховище IndexedDB і чисті алгоритми в ES-модулі з явними import/export.
2. Перенести мовний режим і спільний стан до React.
3. Переносити контролери вкладок окремо: спочатку Settings, потім Dictionary, AI Training, History. Кожну вкладку перевіряти окремо.
4. Прибрати DOM-обробники старої вкладки перед тим, як передати управління React. Не дозволяти двом системам одночасно змінювати ті самі елементи.
5. Після перенесення всіх контролерів прибрати `public/legacy/` і `loadLegacy.js`.

## Git і дані

Рекомендовано працювати в окремій гілці `react-migration`. Не замінюй робочу версію на GitHub Pages, поки не перевіриш збірку. Для публікації React/Vite на GitHub Pages потрібно розгортати вміст `dist/`, а не вихідний `index.html`. Vite налаштований на відносні шляхи до ресурсів (`base: "./"`). У цьому архіві немає автоматичного workflow розгортання.

IndexedDB: версія 1, сховища dictionary і testHistory. Перед оновленням зроби резервну копію; не видаляй наявні бази у браузері. Інший origin (наприклад localhost замість github.io) має незалежне сховище. Порожній словник при локальному тестуванні не означає втрату слів на старому сайті. Дані IndexedDB не знаходяться в Git. За можливості зроби резервну копію даних перед зміною опублікованої версії.

## Перевірки, виконані при підготовці

- Синтаксис 12 JSX-файлів перевірено через TypeScript transpileModule; синтаксис старих контролерів — через `node --check`.
- Усі початкові 228 HTML ID збережено (222 явні у JSX та 6 згенерованих навігацією).
- `audio.js` і CSS побайтово ідентичні етапу 2. У `script.js` змінено тільки навігаційні обробники; у `main.js` додано міст до React.
- Встановлення пакетів npm у середовищі підготовки недоступне (DNS EAI_AGAIN). Повноцінну Vite-збірку не виконано. Спроба браузерної перевірки також заблокована політикою середовища. Тому сумісність виконання і зовнішній вигляд ще не підтверджені.

Перед публікацією перевір: додавання/редагування/видалення слів, збереження після оновлення сторінки, DE/EN, тест і запис результату, статистику, звук і музику. Особливо перевір, що зміни у формах не скидаються при переходах між вкладками.


### Interface language vs. study language

- **Interface language:** Settings → Interface language (English by default,
  Deutsch, Українська). Stored globally in `language-trainer-interface-language-v1`.
- **Study language:** DE / EN in the sidebar selects the vocabulary, exercise
  language and existing learning-history database. Its identifier and storage
  mapping live in `src/services/studyLanguage.js`. Existing database names and
  per-study-language preference keys are unchanged.
- Every study language uses the same React pages, navigation and stylesheet.
  Settings has one desktop sidebar placement rule, independent of both languages.
- `src/i18n/index.js` exposes `uiText()` and a shared part-of-speech list;
  English messages are canonical keys, and `de.js` / `uk.js` contain translations.
  When adding visible interface text, call `uiText('English message')` and add
  both translations. Use `{0}`, `{1}` for dynamic values. Do not translate stable
  IDs, dictionary data, AI prompt templates or user-provided text.
- The legacy controller receives the shared localization and study-language
  modules through `loadLegacy.js`. Locale changes reload the page for now and
  preserve the selected study language; unfinished AI work requires confirmation.
  The existing study switch also reloads the shared app to open its own database.
  Existing saved content (including historical question hints) is not rewritten.
- Run `node --test tests/*.test.mjs` to verify translation coverage, placeholder
  parity, stable storage keys, and all six interface/study-language combinations.

### AI Training presets (03F)

- The AI Training page presents illustrated mode cards. Each available mode
  generates a prompt with the current dictionary and saved preferences. The
  existing JSON validation and session engine are shared by all modes.
- `src/services/trainingPresets.js` defines stable preset IDs, defaults,
  validation, persistence and request parameters. Training settings → Training
  preferences edits a mode independently, with a shared form. Preset preferences
  are global across study languages and stored in localStorage. The legacy
  settings-backup format does not yet include them; each mode has its own reset.
- `TrainingPresetGrid.jsx`, `TrainingArtwork.jsx` and `training-presets.css`
  provide one responsive, localized interface and inline SVG illustrations.
- Mixed Practice combines answer mechanics; the v2 AI exchange still uses one
  question type per request. New Vocabulary defaults to the current month.
  Review Mistakes is visibly unavailable until AI attempt persistence is added.
- General multiple-choice settings are inherited unless overridden per mode.
  The existing tile settings and other general settings remain for stage 04.

### Separate settings pages (03G)

- Training settings is a dedicated sidebar page for preset preferences and
  shared training mechanics. The shortcut from AI Training opens this page.
- Settings (at the bottom of the desktop sidebar) contains interface language,
  sound and data management. Both pages remain mounted for legacy controls.
- This is a navigation-only split: existing reset behavior and storage keys
  are unchanged. The shared training reset still also resets sound; preset
  resets remain independent. Further cleanup is deferred to stage 04.


## Connect ChatGPT (local development / personal use)

The local integration follows OpenAI's documented **Sign in with ChatGPT** flow for locally hosted and open-source clients, including the optional permission to use an eligible ChatGPT plan. It does not use a ChatGPT password, browser cookies, private endpoints or an API key. Hosted or paid apps require a separately approved integration; the GitHub Pages build retains manual generation.

1. Apply the patch after 03G. Use Node.js 22+ and install existing dependencies with `npm ci` if needed.
2. Stop any running Vite instance. Start `npm run dev:chatgpt` and use `http://localhost:5173` or `http://127.0.0.1:5173`. Use the same origin as your previous local app to keep its IndexedDB and localStorage. If moving from GitHub Pages or a different origin, export your existing backup first and restore it in the local app (restore replaces existing data).
3. Open Settings → ChatGPT connection → Continue with ChatGPT. Authorize ChatGPT plan usage in the official browser flow; eligible Plus/Pro access and limits apply. Return to the app when the authorization tab finishes.
4. Optionally select an available AI model in Settings. Click an AI Training preset to send its current text-only prompt, validate the returned JSON with the existing request-bound parser and start the test automatically. No copying or importing is needed. A manual fallback remains available if generation fails; there is no automatic paid API fallback.
5. Manage or disconnect the selected ChatGPT account from Settings. ChatGPT usage is managed at https://chatgpt.com/settings/usage. Sign-out attempts remote refresh-token revocation and clears local credentials. If revocation cannot be confirmed, also disconnect the app in ChatGPT settings.

The local Node runtime is explicitly opt-in and listens only on 127.0.0.1:5173. Do not expose it through a proxy, tunnel, or public server. It is designed for one trusted local OS user, not shared machines or production deployment. Credentials reside outside the project at `~/.language-trainer/chatgpt/connection.json` (owner-only permissions on Unix; Windows relies on the OS user profile ACL). They are not included in application backups or browser storage. Treat this directory as sensitive. The server verifies OAuth state, PKCE, signed identity, nonce and granted scope; sends inference to the documented public Responses API; and collects output only through a completed response. No access to existing ChatGPT conversations is requested.

References: https://developers.openai.com/siwc/token-sharing-open-source/sign-in and https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference. The local protocol tests use mocked OpenAI responses, not a live account.

### Practice with a pasted word list

In AI Training, select **Enter new words** and enter one word or expression in each numbered field (1–100 unique terms). Press Enter to add and focus the next field, use × to remove a field, or paste a multiline list to fill separate fields. Then select any available training mode. The full explicit list is used instead of the mode's dictionary filters and word count; question type, answer mechanics and answer-option preferences still apply. The connected ChatGPT and manual JSON flows share the same validator and test runner. The pasted list does not create dictionary entries immediately. Words are promoted only after a perfect Gold Challenge; the existing dictionary-based selection is unchanged.

### Import vocabulary from a photo

In **AI Training → Enter new words**, choose **Import words from image** (JPEG, PNG or WebP, up to 5 MB). The photo is sent to the connected ChatGPT account with the selected study language, using the currently selected model. Review the recognized words and their visible meanings or context (translations, definitions and examples) in the numbered fields before starting a test; nothing is added to the dictionary and no test starts automatically. Imports append new terms and fill empty meaning fields without replacing existing meanings or silently truncating the 100-word limit. Different meanings for the same word are reported for manual review. The word list scrolls within its own bounded area. Image import requires a local ChatGPT connection and a model that accepts image input; if a model rejects an image, try a vision-capable model in Settings. Image data is not persisted by Language Trainer.


### Pause and resume AI training (03L)

- **Save and exit** leaves the test and keeps the original generated questions, checked answers, verdicts and elapsed active time. The Resume test card appears in AI Training and History. It continues at the first unanswered question; unsubmitted input is not preserved. No new ChatGPT request is needed.
- The current attempt is checkpointed when it starts, after each graded answer, on explicit exit, and on pagehide. One unfinished attempt is supported per study language in localStorage. Resume or discard it before generating another in that language. Use the same browser profile and origin; concurrent tabs for the same attempt are not supported.
- **End test** saves the checked answers so far after confirmation. A completed test or full retake is recorded separately in the existing IndexedDB `testHistory` store, with a stable attempt ID and `mode: ai-training`. Test history, accuracy and word ranking use these records. A failed database write does not clear the attempt; retry finishing it. Old history and dictionary data are untouched.
- Finished attempts are included in the existing learning-data backup. Unfinished checkpoints are local-only and not included in backups. This is attempt persistence, not the future saved-test library or persistent Review Mistakes preset.
- `src/services/aiSessionProgress.js` validates checkpoints and creates history records; the legacy controller coordinates the UI and existing IndexedDB transaction. `PausedTraining.jsx` is shared by the AI Training and History pages.

### Replay saved AI tests and vocabulary mastery

- History records created from stage 03N onward store the original AI test snapshot, including unanswered questions. **Retake test** starts a fresh attempt of that same test without calling ChatGPT. Each attempt keeps a unique ID and shares the original test ID. Older result-only records remain visible but cannot be replayed.
- A full exact-perfect original assessment unlocks Gold Challenge for that revision. Gold uses a new question set for the same terms, generated once and saved inside the original library entry. A full exact-perfect Gold assessment awards one medal per word (Standard Gold or Written Gold), adding missing words to Dictionary. No second ordinary retake, early exit, pause or mistake-review round can award medals. Existing words and question context are preserved. New words store medals and source test references, not duplicate question data.
- History and dictionary writes are atomic in the existing IndexedDB stores. Learning-data backups include the saved test snapshots; the database version remains unchanged. Deleting a history attempt does not remove previously mastered words.

### Mistake reviews are part of the original attempt (03O)

- **Review mistakes** is a follow-up practice round, not a new test or full retake. A completed review is stored in the parent attempt's `reviewRounds` without changing the original score, answers, or test snapshot. History details show the review rounds separately. Their answers do not inflate test counts, accuracy, word ranking, daily goals, or mastery.
- Full retakes remain independent attempts of the same saved test. Ordinary retakes unlock Gold only; the Gold assessment is the medal requirement.
- Review checkpoints carry their parent attempt ID across save/exit and reload. Completing the same checkpoint twice cannot append duplicate reviews. If a parent no longer exists, the review may finish without creating a history entry.
- Older standalone AI mistake-review records (`fullAttempt: false`) are retained in storage and backups, excluded from test statistics, and displayed under the most recent preceding matching full-attempt record when one can be identified. No data migration or deletion is performed; orphaned legacy review records remain in backups.

### AI test library (03Q)

My Tests stores one editable test per stable test ID, independently of assessment attempts. The library uses the `ai-test-library-v1` key in the existing language-specific `dictionary` object store, so IndexedDB does not require a version upgrade. The app migrates replayable history snapshots and recoverable paused rounds at startup. New validated AI exercises are saved before the first round starts. Old result-only history is retained but cannot be replayed.

- `src/services/aiTestLibrary.js`: library migration, persistence, versioned mutations, per-test statistics, and validated question editing/regeneration.
- `src/pages/MyTests.jsx` and `src/pages/my-tests.css`: responsive list, filters, test details, question editor, attempts and statistics. The existing session engine still owns actual practice and review rounds.
- `src/services/savedAITests.js` and `aiSessionProgress.js`: the stable test ID and content revision travel through the session, checkpoint, and history. Changing a question starts a new revision and resets its Gold challenge; old results and earned word medals remain. Renaming, tags and archiving do not change the revision. Previous attempts and previously mastered dictionary knowledge are not rewritten.
- History remains assessment history. Mistake-review rounds remain children of their original attempt. Removing a history attempt does not remove its test from the library. Deleting a library test removes it from the visible library and disables retaking it; a deletion marker prevents the test being recreated from old attempts. Historic snapshots and mastered words are retained.
- Learning-data backups now optionally contain `languages.<lang>.testLibrary`; backups without this field remain valid. Paused attempts continue to use localStorage and are not included in the backup.
- One-question regeneration reuses the configured ChatGPT connection, prompt builder and strict AI response validator. It preserves the target, question type, answer mechanic and number of choices. The user confirms the new question before replacement; leaving the page cancels an outstanding regeneration request.

Run `node --test tests/*.test.mjs` for regression coverage, then `npm run build` and `npm run dev:chatgpt` for local browser testing.

### Persistent Review Mistakes (03S)

- AI Training and Training settings now offer four modes (Quick Practice, Mixed Practice, Written Recall and New Vocabulary). Global Review Mistakes lives in its dedicated sidebar page.
- The review queue is derived from saved AI assessment answers, their attached review rounds, and global review records. One normalized term is listed once per study language. An exact answer clears the term, an incorrect or skipped answer puts it back, and a yellow alternative does not clear an outstanding mistake. The most recent failed exercise snapshot is reused. Result-only history without exercise snapshots cannot provide new review questions.
- Start review runs up to 100 pending words using the existing training session, without a new AI request. Continue reviewing starts the next outstanding batch, until the queue is empty; there is no lifetime limit. Save and exit checkpoints the round; the review page reflects checked answers in a saved checkpoint. Discarding an unfinished round discards its uncommitted changes.
- Global review records (`mode: ai-mistake-practice`, `reviewQueue`) use the existing history store and backup format but are excluded from assessment history, library migration, daily goals, accuracy and mastery. Full retakes and the Gold Challenge use the shared assessment engine; global reviews cannot unlock or award Gold. Existing per-test mistake review rounds remain linked to their original attempt.

### Two training modes (03U)

- New Vocabulary mixes missing-word and definition questions with multiple choice and answer tiles. Written Recall is typed-only. Old Quick Practice and Mixed Practice preferences are no longer used; saved tests and history are unaffected.
- Both modes use the nine-section prompt in `src/services/aiPrompts.js`. Mixed question requests retain the v2 response envelope and assign `questionType` to each input word. The validator and queue adapter use that assignment, so stored exercises retain their concrete type.
- With four or more selected words, New Vocabulary covers all four question/mechanic combinations. Shorter lists use as many combinations as possible. Each word still receives one exercise.

### Gold Challenge and word medals (03X)

- A test card has a Gold button in its upper-right corner. Unlock it with 100% exact answers in the original assessment. The blue-and-gold card and reward use motion-safe CSS.
- Gold creates fresh questions for the same vocabulary and uses the existing JSON validator and connection. The challenge is stored once per revision, never as a duplicate test. Retakes and resumes do not call AI again. Standard Gold retains non-written mechanics with four choices for multiple choice; Written Gold uses typed recall.
- The original test, Gold assessment attempts and mistake reviews retain their independent histories. Old perfect original attempts unlock Gold on migration; old dictionary entries are not removed or awarded medals retroactively.
- Successful Gold completion saves the history, library achievement and dictionary medals atomically in the existing IndexedDB transaction. Data backups include all three; no schema upgrade. Deleting history or editing the test does not revoke word medals. A content edit resets Gold for the new revision.

### Learning streak (03Y)

- One completed full assessment in either study language earns one day in the shared streak, regardless of score. Reviews, paused and incomplete attempts do not count. A day is the local calendar day of completion.
- Completing several tests on the same day does not increase the streak again. Yesterday's streak remains until today ends; a missed day resets the streak.
- The 30-day calendar in History shows completed assessment counts. The streak and calendar are derived from both existing history databases without any new storage or migration. Deleting or restoring history recalculates them.
- History tables retain summary rows only. Attempt snapshots, answers and review rounds remain stored and accessible through the existing test library.

### Gold completion and achievements (03AB)

- A perfect Gold Challenge atomically awards word medals, saves the attempt and retires the parent test with both playable queues removed. Only a non-playable identity remains in the library so history and backup recovery cannot resurrect it. Previously earned Gold tests are retired on library load.
- History, streaks and existing word data are retained. The Dictionary displays only a word’s medals in its expanded row, and Achievements explains the supported medal types.

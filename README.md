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
| `src/components/TypeManager.jsx`, `TypeDialog.jsx` | Діалоги типів запитань |
| `src/pages/Dictionary.jsx` | Розмітка словника |
| `src/pages/Testing.jsx` | Розмітка тестування |
| `src/pages/History.jsx` | Розмітка історії |
| `src/pages/Progress.jsx` | Розмітка графіків і списку вивчених слів |
| `src/pages/Events.jsx` | Розмітка Events |
| `src/pages/Settings.jsx` | Розмітка налаштувань |
| `src/styles.css` | Початковий CSS без змін |
| `src/loadLegacy.js` | Тимчасовий адаптер для завантаження старих контролерів |
| `public/legacy/script.js` | Словник, IndexedDB, тести, історія, статистика, мови |
| `public/legacy/audio.js` | Звуки, музика, налаштування гучності |
| `public/legacy/events.js` | Промпт, імпорт JSON, вправи, карта, збереження Events |
| `public/legacy/main.js` | Ініціалізація даних і міст навігації |

## Як продовжити міграцію

1. Виділити сховище IndexedDB і чисті алгоритми в ES-модулі з явними import/export.
2. Перенести мовний режим і спільний стан до React.
3. Переносити контролери вкладок окремо: спочатку Settings, потім Dictionary, Testing, History, Progress, Events. Кожну вкладку перевіряти окремо.
4. Прибрати DOM-обробники старої вкладки перед тим, як передати управління React. Не дозволяти двом системам одночасно змінювати ті самі елементи.
5. Після перенесення всіх контролерів прибрати `public/legacy/` і `loadLegacy.js`.

## Git і дані

Рекомендовано працювати в окремій гілці `react-migration`. Не замінюй робочу версію на GitHub Pages, поки не перевіриш збірку. Для публікації React/Vite на GitHub Pages потрібно розгортати вміст `dist/`, а не вихідний `index.html`. Vite налаштований на відносні шляхи до ресурсів (`base: "./"`). У цьому архіві немає автоматичного workflow розгортання.

Назви баз IndexedDB, версія, схеми та ключі локального сховища не змінені. Інший origin (наприклад localhost замість github.io) має незалежне сховище. Порожній словник при локальному тестуванні не означає втрату слів на старому сайті. Дані IndexedDB не знаходяться в Git. За можливості зроби резервну копію даних перед зміною опублікованої версії.

## Перевірки, виконані при підготовці

- Синтаксис 12 JSX-файлів перевірено через TypeScript transpileModule; синтаксис старих контролерів — через `node --check`.
- Усі початкові 228 HTML ID збережено (222 явні у JSX та 6 згенерованих навігацією).
- `audio.js`, `events.js` і CSS побайтово ідентичні етапу 2. У `script.js` змінено тільки навігаційні обробники; у `main.js` додано міст до React.
- Встановлення пакетів npm у середовищі підготовки недоступне (DNS EAI_AGAIN). Повноцінну Vite-збірку не виконано. Спроба браузерної перевірки також заблокована політикою середовища. Тому сумісність виконання і зовнішній вигляд ще не підтверджені.

Перед публікацією перевір: додавання/редагування/видалення слів, збереження після оновлення сторінки, DE/EN, тест і запис результату, статистику, імпорт і проходження Event, звук і музику. Особливо перевір, що зміни у формах не скидаються при переходах між вкладками.

## Event creator (документація початкового застосунку)


Create a themed course with **one section and 1–12 connected units**, independently for German and English. The winding course map shows completed units, the next available lesson, locked levels, and a final trophy.

1. Open **Event creator → Створити Event**. Enter a topic, level, unit count, and optional learner context.
2. Select **Підготувати промпт**, copy the prompt, and send it to ChatGPT. No API key or backend is needed; nothing is sent automatically.
3. Paste ChatGPT's complete JSON response or choose its `.json` file, then select **Перевірити й переглянути**. Review the vocabulary, questions, answers, and explanations before saving.
4. Open **Мої Events** and select the first level. Each unit introduces vocabulary and includes multiple choice, translation, gap filling, and sentence building with word tiles.
5. Finish a unit to unlock the next. Results show mistakes and explanations; completed units can be repeated. Completion means all exercises were attempted, not necessarily answered correctly.

Events and their progress are stored in the browser's IndexedDB, separately for DE and EN. Export JSON to keep a copy of the course; exports do not include personal progress. Event results are separate from dictionary test history and daily goals. Unfinished attempts do not resume after closing the page. A failed result save can be retried before leaving the lesson.

The import format is generated by the prompt. It requires `version: 1`, the active `language` (`de` or `en`), `title`, `description`, `level`, and a single `section` with `title` and `units`. Each unit has `title`, `goal`, `vocabulary`, and `exercises`. Supported exercise types are `choice`, `translate`, `gap`, and `order`. Imports are limited to 1 MB, 12 units, 20 vocabulary entries and 20 exercises per unit. A small optional school example is available through **Спробувати приклад**; it is never added automatically.


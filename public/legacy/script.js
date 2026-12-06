'use strict'
const $ = id => document.getElementById(id)
// Keep the original German storage keys unchanged; English uses its own database and preferences.
const LANGUAGE_KEY = 'language-trainer-active-language-v1'
function initialLanguage () {
  const hash = location.hash.toLowerCase()
  if (hash === '#en' || hash === '#de') return hash.slice(1)
  try {
    return localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'de'
  } catch {
    return 'de'
  }
}
const LANGUAGE = initialLanguage(),
  IS_EN = LANGUAGE === 'en'
const languageKey = key => (IS_EN ? key + '-en' : key)
const KEY = 'language-trainer-words-v1'
$('languageDE').setAttribute('aria-pressed', String(!IS_EN))
$('languageEN').setAttribute('aria-pressed', String(IS_EN))
$('languageName').textContent = IS_EN ? 'Англійська' : 'Німецька'
$('term').placeholder = IS_EN
  ? 'Наприклад, to overcome'
  : 'Наприклад, sich bemühen'
$('term').lang = LANGUAGE
$('answer').lang = LANGUAGE
$('typeInstruction').placeholder = IS_EN
  ? 'Наприклад, напиши форму Past Simple'
  : 'Наприклад, напиши форму в Dativ'
document.title = 'Вивчення мов · ' + LANGUAGE.toUpperCase()
const starterWords = [
  {
    id: 'starter-01',
    term: 'beheben',
    meaning: 'einen Fehler oder ein Problem beseitigen'
  },
  {
    id: 'starter-02',
    term: 'sorgfältig',
    meaning: 'mit großer Aufmerksamkeit und Genauigkeit'
  },
  {
    id: 'starter-03',
    term: 'verschieben',
    meaning: 'einen Termin auf einen anderen Zeitpunkt verlegen'
  },
  {
    id: 'starter-04',
    term: 'auftreten',
    meaning: 'sich ereignen oder plötzlich bemerkbar werden (z. B. ein Problem)'
  },
  {
    id: 'starter-05',
    term: 'abschicken',
    meaning: 'einen Brief oder eine Nachricht an den Empfänger senden'
  },
  {
    id: 'starter-06',
    term: 'überweisen',
    meaning: 'Geld von einem Bankkonto auf ein anderes transferieren'
  },
  {
    id: 'starter-07',
    term: 'anschließend',
    meaning: 'direkt nach einem Ereignis oder einer Handlung'
  },
  {
    id: 'starter-08',
    term: 'einstimmig',
    meaning: 'so, dass alle Beteiligten derselben Entscheidung zustimmen'
  },
  {
    id: 'starter-09',
    term: 'die Genehmigung',
    meaning: 'die offizielle Erlaubnis, etwas zu tun'
  },
  {
    id: 'starter-10',
    term: 'die Besorgungen',
    meaning: 'Einkäufe und andere kleine Aufgaben, die man außer Haus erledigt'
  }
]
const TYPES = Object.assign(Object.create(null), {
  definition: {
    label: 'Пояснення слова',
    instruction: 'Обери слово, яке підпадає під пояснення.',
    placeholder: IS_EN
      ? 'to successfully deal with a problem or difficulty'
      : 'einen Fehler oder ein Problem beseitigen'
  },
  photo: {
    label: 'Фото → слово або вираз',
    instruction: 'Обери слово або вираз, який відповідає зображенню.',
    placeholder: 'Необов’язкова підказка або контекст…'
  },
  gap: {
    label: 'Пропущене слово',
    instruction: 'Обери слово або вираз, який підходить до пропуску.',
    placeholder: IS_EN
      ? 'She managed to ___ her fear.'
      : 'Wir müssen den Fehler ___.'
  },
})
const TYPE_KEY = KEY + '-custom-types-v1'
// Former standalone types are retired; IDs are used only for one-time data migration.
const RETIRED_TYPES = new Set([
  'similar_meaning',
  'similar_spelling',
  'grammar',
  'multi_context',
  'reconstruct',
  'recall'
])
const difficultyOf = type =>
  TYPES[type]?.difficulty ||
  (['definition', 'custom'].includes(type) || TYPES[type]?.user
    ? 'hard'
    : 'easy')
const difficultyLabel = type =>
  difficultyOf(type) === 'hard' ? 'Складний' : 'Легкий'
const questionMechanic = q => q.autoMechanic || 'standard'
const questionDifficulty = q => (q.generated ? 'hard' : difficultyOf(q.type))
const questionDifficultyLabel = q =>
  questionDifficulty(q) === 'hard' ? 'Складний' : 'Легкий'
const DEFAULT_TYPES = Object.fromEntries(
  Object.entries(TYPES).map(([id, t]) => [id, { ...t }])
)
function loadTypes (saved) {
  if (Array.isArray(saved))
    for (const t of saved) {
      if (!t || typeof t.label !== 'string' || !t.label.trim()) continue
      if (RETIRED_TYPES.has(t.id)) continue
      const builtin = Object.hasOwn(DEFAULT_TYPES, t.id)
      if (!builtin && !/^user-[a-z0-9-]+$/.test(t.id)) continue
      TYPES[t.id] = {
        ...(builtin
          ? DEFAULT_TYPES[t.id]
          : { placeholder: 'Введи запитання…', user: true }),
        label: t.label,
        instruction:
          typeof t.instruction === 'string'
            ? t.instruction
            : 'Дай відповідь на запитання.',
        archived: !!t.archived,
        deleted: !!t.deleted,
        ...(['easy', 'hard'].includes(t.difficulty)
          ? { difficulty: t.difficulty }
          : {})
      }
    }
}
function serializeTypes () {
  return Object.entries(TYPES).map(([id, t]) => ({
    id,
    label: t.label,
    instruction: t.instruction,
    archived: !!t.archived,
    deleted: !!t.deleted,
    difficulty: difficultyOf(id)
  }))
}
function persistTypes () {
  return save()
}
function availableTypes (selected) {
  return Object.entries(TYPES).filter(
    ([id, t]) => id === selected || (!t.archived && !t.deleted)
  )
}
function defaultType () {
  return availableTypes()[0]?.[0] || 'definition'
}

const examples = [
  [
    'to fix / remedy',
    'усувати / виправляти',
    'Wir müssen diesen Fehler ___.',
    'beheben',
    'Der Techniker hat den Fehler behoben.',
    'beheben – behob – behoben'
  ],
  [
    'careful / meticulous',
    'ретельний / уважний',
    'Bitte prüfe alle Angaben ___.',
    'sorgfältig',
    'Sie arbeitet sehr sorgfältig.',
    'Als Adverb ohne Endung: sorgfältig arbeiten.'
  ],
  [
    'to postpone',
    'переносити (на інший час)',
    'Wir haben den Termin auf Montag ___.',
    'verschoben',
    'Können wir den Termin verschieben?',
    'verschieben – verschob – verschoben'
  ],
  [
    'to occur / arise (a problem)',
    'виникати (про проблему)',
    'Bei der Installation ist ein Problem ___.',
    'aufgetreten',
    'Fehler können jederzeit auftreten.',
    'auftreten – trat auf – aufgetreten; Perfekt mit sein.'
  ],
  [
    'to send off / dispatch',
    'відправляти (лист, повідомлення)',
    'Ich habe die Bewerbung gestern ___.',
    'abgeschickt',
    'Ich schicke den Brief morgen ab.',
    'abschicken ist ein trennbares Verb.'
  ],
  [
    'to transfer money',
    'переказувати гроші',
    'Ich habe das Geld bereits ___.',
    'überwiesen',
    'Bitte überweisen Sie den Betrag bis Freitag.',
    'überweisen – überwies – überwiesen; nicht trennbar.'
  ],
  [
    'afterwards / subsequently',
    'після цього / потім',
    'Zuerst essen wir, ___ gehen wir spazieren.',
    'anschließend',
    'Wir besprechen das Problem und entscheiden anschließend.',
    'Anschließend verbindet zwei zeitlich aufeinanderfolgende Handlungen.'
  ],
  [
    'unanimously / unanimous',
    'одноголосно / одноголосний',
    'Alle waren dafür: Der Antrag wurde ___ angenommen.',
    'einstimmig',
    'Der Beschluss wurde einstimmig gefasst.',
    'Einstimmig bedeutet, dass alle zustimmen.'
  ],
  [
    'the approval / permission',
    'дозвіл / погодження',
    'Für den Umbau brauchen wir eine offizielle ___.',
    'Genehmigung',
    'Die Genehmigung wurde erteilt.',
    'die Genehmigung, Plural: die Genehmigungen'
  ],
  [
    'the errands',
    'поточні справи / доручення',
    'Ich muss heute noch ein paar ___ machen.',
    'Besorgungen',
    'Am Samstag erledige ich meine Besorgungen.',
    'die Besorgung, Plural: die Besorgungen'
  ]
]
function validPhoto (value) {
  return (
    typeof value === 'string' &&
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  )
}
function creationDate (value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}
function creationPeriodStart (period, now = new Date()) {
  if (!['today', 'week', 'month'].includes(period)) return null
  const start = new Date(now.getTime())
  start.setHours(0, 0, 0, 0)
  if (period === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7)
  if (period === 'month') start.setDate(1)
  return start.getTime()
}
function createdWithin (value, start, end) {
  const date = creationDate(value)
  if (!date) return false
  const time = Date.parse(date)
  return time >= start && time <= end
}
function questionInCreationPeriod(w, q, start, end, includeNewQuestions, includeOldQuestions = false) {
  if (start === null || createdWithin(w.createdAt, start, end)) return true
  if (!includeNewQuestions) return false
  if (createdWithin(q.createdAt, start, end)) return true
  return includeOldQuestions && w.questions.some(item => createdWithin(item.createdAt, start, end))
}
function importedCreationDate (value, importedAt) {
  // Explicit null means unknown (e.g. an old record exported by the new app).
  return value === null ? null : creationDate(value) || importedAt
}
function savedQuestionCreationDate (isNew, original, savedAt) {
  return isNew ? savedAt : creationDate(original?.createdAt)
}
function question (
  type,
  prompt,
  answers = [],
  note = '',
  photo = '',
  enabled = true,
  distractors = [],
  createdAt = null
) {
  return {
    type,
    prompt,
    answers,
    note,
    enabled: enabled !== false,
    ...(type === 'photo' && validPhoto(photo) ? { photo } : {}),
    distractors: uniqueOptions(distractors),
    createdAt: creationDate(createdAt)
  }
}
async function compressPhoto (file) {
  if (
    !file ||
    !/^image\/(jpeg|png|webp|gif|avif|bmp|x-ms-bmp)$/.test(file.type)
  )
    throw new Error('Вибери JPG, PNG, WebP, GIF, AVIF або BMP.')
  if (file.size > 20 * 1024 * 1024)
    throw new Error('Файл завеликий: максимум 20 МБ.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (!img.naturalWidth || !img.naturalHeight)
      throw new Error('Не вдалося прочитати зображення.')
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    let max = 1000,
      result = ''
    for (let i = 0; i < 5; i++) {
      const scale = Math.min(
        1,
        max / Math.max(img.naturalWidth, img.naturalHeight)
      )
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.84, 0.72, 0.6]) {
        result = canvas.toDataURL('image/jpeg', quality)
        if (validPhoto(result) && result.length <= 160000) return result
      }
      max = Math.round(max * 0.75)
    }
    if (validPhoto(result) && result.length <= 160000) return result
    throw new Error('Не вдалося стиснути зображення. Спробуй менший файл.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
function starterQuestions (i) {
  const [en, uk, gap, answer, example, grammar] = examples[i],
    w = starterWords[i],
    note = example + '\n' + grammar
  return [
    question('definition', w.meaning, [], note),
    question('en', en, [], note),
    question('uk', uk, [], note),
    question('gap', gap, [answer], note),
    question('to_en', w.term, en.split(' / '), note),
    question('to_uk', w.term, uk.split(' / '), note)
  ]
}
// Extra valid translations without glosses in parentheses.
const translationExtras = {
  3: { to_en: ['to occur', 'to arise', 'occur', 'arise'], to_uk: ['виникати'] },
  4: {
    to_en: ['to send', 'send', 'send off', 'dispatch'],
    to_uk: ['відправляти', 'надсилати']
  },
  5: { to_en: ['transfer money', 'to transfer'], to_uk: ['переказувати'] },
  2: {
    to_en: ['postpone', 'to reschedule', 'reschedule'],
    to_uk: ['переносити', 'відкладати']
  },
  0: { to_en: ['to remedy', 'fix', 'remedy', 'to resolve', 'resolve'] },
  1: { to_en: ['carefully', 'meticulously'], to_uk: ['ретельно', 'уважно'] },
  8: {
    to_en: [
      'approval',
      'permission',
      'the permission',
      'authorization',
      'authorisation'
    ]
  },
  9: { to_en: ['errands'] }
}
function seeded (i) {
  const qs = starterQuestions(i)
  for (const q of qs)
    if (translationExtras[i]?.[q.type])
      q.answers.push(...translationExtras[i][q.type])
  return qs
}
let words = [],
  editing = null,
  queue = [],
  index = 0,
  correct = 0,
  errors = [],
  checked = false
const ENRICH_KEY = KEY + '-questions-v2'
function migrateRemovedQuestion (q, term) {
  if (!RETIRED_TYPES.has(q?.type)) return q
  const isGap =
    ['grammar', 'multi_context'].includes(q.type) || q.prompt?.includes('___')
  const active = id => TYPES[id] && !TYPES[id].deleted && !TYPES[id].archived
  let type =
    isGap && q.prompt?.includes('___') && active('gap')
      ? 'gap'
      : !isGap && active('definition')
      ? 'definition'
      : active('custom')
      ? 'custom'
      : null
  if (!type) {
    type = 'user-legacy-questions'
    if (!active(type)) {
      let i = 1
      while (TYPES[type]) type = 'user-legacy-questions-' + i++
      TYPES[type] = {
        label: 'Перенесені запитання',
        instruction: 'Обери правильну відповідь.',
        placeholder: 'Введи запитання…',
        user: true,
        difficulty: 'hard'
      }
    }
  }
  return {
    ...q,
    type,
    answers:
      Array.isArray(q.answers) && q.answers.length
        ? q.answers
        : ['definition', 'gap'].includes(type)
        ? []
        : [term]
  }
}
function cleanQuestion (q) {
  return q &&
    Object.hasOwn(TYPES, q.type) &&
    typeof q.prompt === 'string' &&
    (q.type === 'photo' ? validPhoto(q.photo) : q.prompt.trim())
    ? question(
        q.type,
        q.prompt,
        Array.isArray(q.answers)
          ? q.answers.filter(a => typeof a === 'string' && a.trim())
          : [],
        typeof q.note === 'string' ? q.note : '',
        q.photo,
        q.enabled,
        q.distractors,
        q.createdAt
      )
    : null
}
function upgrade (w, enrich) {
  const i = starterWords.findIndex(s => s.id === w.id && s.term === w.term)
  const legacy =
    typeof w.meaning === 'string' && w.meaning.trim()
      ? [question('definition', w.meaning)]
      : []
  let qs = Array.isArray(w.questions)
    ? w.questions
        .map(q => cleanQuestion(migrateRemovedQuestion(q, w.term)))
        .filter(Boolean)
    : legacy
  if (enrich && i >= 0 && !Array.isArray(w.questions)) {
    const extra = seeded(i)
    qs = legacy.length
      ? [{ ...extra[0], prompt: legacy[0].prompt }, ...extra.slice(1)]
      : extra
  }
  return {
    id: w.id,
    term: w.term,
    questions: qs,
    createdAt: creationDate(w.createdAt),
    tags: Array.isArray(w.tags)
      ? [
          ...new Set(
            w.tags
              .filter(t => typeof t === 'string' && t.trim())
              .map(t => t.trim())
          )
        ]
      : []
  }
}
// IndexedDB is the source of truth. The legacy localStorage copy is left intact.
const DB_NAME = IS_EN ? 'LanguageTrainerDB-EN' : 'LanguageTrainerDB',
  DB_VERSION = 3
let db = null,
  testHistory = [],
  writeBusy = false,
  startedAt = null,
  startedTick = 0,
  roundAnswers = [],
  pendingResult = null
function openDatabase () {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
      if (d.objectStoreNames.contains('events'))
        d.deleteObjectStore('events')
      if (!d.objectStoreNames.contains('dictionary'))
        d.createObjectStore('dictionary')
      if (!d.objectStoreNames.contains('testHistory')) {
        const store = d.createObjectStore('testHistory', { keyPath: 'id' })
        store.createIndex('finishedAt', 'finishedAt')
      }
    }
    req.onsuccess = () => {
      const d = req.result
      d.onversionchange = () => {
        d.close()
        $('storageWarning').textContent =
          'Базу даних оновлено в іншій вкладці. Перезавантаж сторінку.'
        $('storageWarning').hidden = false
        document.querySelector('main').inert = true
      }
      resolve(d)
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () =>
      reject(new Error('Закрий інші вкладки цього сайту та онови сторінку.'))
  })
}
function dbOperation (store, mode, operation) {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(store, mode)
      const req = operation(tx.objectStore(store))
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () =>
        reject(tx.error || req.error || new Error('Транзакцію скасовано.'))
      tx.onerror = () => reject(tx.error || req.error)
    } catch (err) {
      reject(err)
    }
  })
}
function writeDictionary (next = words) {
  return dbOperation('dictionary', 'readwrite', store =>
    store.put({ words: next, types: serializeTypes() }, 'current')
  )
}
async function initializeStorage () {
  db = await openDatabase()
  const state = await dbOperation('dictionary', 'readonly', store =>
    store.get('current')
  )
  if (state !== undefined) {
    if (!Array.isArray(state.words) || !Array.isArray(state.types))
      throw new Error('Не вдалося прочитати словник.')
    loadTypes(state.types)
    words = state.words
    const needsMigration =
      state.types.some(t => RETIRED_TYPES.has(t?.id)) ||
      words.some(w => w.questions?.some(q => RETIRED_TYPES.has(q.type)))
    if (needsMigration) {
      words = words.map(w => ({
        ...w,
        questions: w.questions.map(q => migrateRemovedQuestion(q, w.term))
      }))
      await writeDictionary()
    }
  } else if (IS_EN) {
    // A new English workspace starts empty. Never import or seed German data here.
    await writeDictionary()
  } else {
    // Migrate only once, including a deliberately empty dictionary and custom types.
    let raw = null,
      savedTypes = null,
      enrich = true
    try {
      raw = localStorage.getItem(KEY)
      savedTypes = localStorage.getItem(TYPE_KEY)
      enrich = localStorage.getItem(ENRICH_KEY) !== '1'
    } catch (err) {
      throw new Error('Немає доступу до попереднього сховища. ' + err.message)
    }
    if (savedTypes !== null) {
      const parsed = JSON.parse(savedTypes)
      if (!Array.isArray(parsed))
        throw new Error('Некоректні попередні типи запитань.')
      loadTypes(parsed)
    }
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed))
        throw new Error('Некоректний попередній словник.')
      words = parsed
        .filter(
          w => w && typeof w.id === 'string' && typeof w.term === 'string'
        )
        .map(w => upgrade(w, enrich))
    }
    // Without a legacy dictionary, keep a new workspace empty.
    await writeDictionary()
  }
  testHistory = await dbOperation('testHistory', 'readonly', store =>
    store.getAll()
  )
  $('storageStatus').hidden = true
}
function storageFailure (err) {
  $('storageWarning').textContent =
    err?.name === 'QuotaExceededError'
      ? 'Сховище заповнене. Зміни не збережено.'
      : 'Не вдалося зберегти дані в IndexedDB. Зміни не збережено. ' +
        (err?.message || '')
  $('storageWarning').hidden = false
}
function setWriteBusy (value) {
  writeBusy = value
  for (const node of document.querySelectorAll('main,dialog'))
    node.inert = value
}
async function save (next = words) {
  if (writeBusy) return false
  setWriteBusy(true)
  try {
    await writeDictionary(next)
    $('storageWarning').hidden = true
    return true
  } catch (err) {
    storageFailure(err)
    return false
  } finally {
    setWriteBusy(false)
  }
}
function durationText (ms) {
  const secs = Math.floor(Math.max(0, ms) / 1000),
    h = Math.floor(secs / 3600),
    m = Math.floor(secs / 60) % 60,
    s = secs % 60
  return h
    ? `${h} год ${m} хв ${s} с`
    : `${m} хв ${String(s).padStart(2, '0')} с`
}
function dateText (date) {
  return new Date(date).toLocaleString('uk-UA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}
function accuracy (n, total) {
  return total ? Math.round((n / total) * 100) + '%' : '—'
}
function localDay (value) {
  const d = new Date(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(d.getDate()).padStart(2, '0')}`
}
function dayStats (day) {
  const sessions = testHistory.filter(
    r => r.mode !== 'ai-c1' && localDay(r.finishedAt) === day
  )
  const unique = new Set()
  let right = 0,
    total = 0
  for (const r of sessions) {
    right += r.correct
    total += r.answered
    for (const a of r.answers || []) {
      if (a.ok && typeof a.term === 'string') unique.add(normalize(a.term))
    }
  }
  return { words: unique.size, tests: sessions.length, right, total }
}
function renderDaily () {
  const now = new Date(),
    today = localDay(now),
    data = dayStats(today),
    goal = 10
  $('dailyDate').textContent = now.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long'
  })
  $('dailyWords').textContent = `${data.words}/${goal}`
  $('dailyTests').textContent = data.tests
  $('dailyAccuracy').textContent = accuracy(data.right, data.total)
  $('goalRing').style.strokeDashoffset = String(
    100 - Math.min(100, (data.words / goal) * 100)
  )
  $('dailyMessage').textContent =
    data.words >= goal
      ? data.words === goal
        ? 'Ціль виконано!'
        : `Ціль перевиконано: +${data.words - goal}`
      : `Залишилось: ${goal - data.words}`
  const days = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    days.push({ date: d, words: dayStats(localDay(d)).words })
  }
  const max = Math.max(goal, ...days.map(d => d.words))
  const chart = $('weekChart')
  chart.replaceChildren()
  for (const d of days) {
    const node = element(
      'div',
      '',
      'week-day' + (localDay(d.date) === today ? ' today' : '')
    )
    node.title = d.date.toLocaleDateString('uk-UA') + ': ' + d.words
    const bar = element('div', '', 'week-bar'),
      fill = element('i')
    fill.style.height = (d.words / max) * 100 + '%'
    bar.append(fill)
    node.append(
      element('b', String(d.words)),
      bar,
      element('span', d.date.toLocaleDateString('uk-UA', { weekday: 'short' }))
    )
    chart.append(node)
  }
}
let lastDailyDay = ''
function refreshDailyDate () {
  const day = localDay(new Date())
  if (day !== lastDailyDay && db) {
    lastDailyDay = day
    renderDaily()
  }
}
function renderHistory () {
  renderDaily()
  if (!$('history').hidden) renderLearnedList()
  const list = testHistory
    .filter(r => r.mode !== 'ai-c1')
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
  const total = list.reduce((n, r) => n + r.answered, 0),
    right = list.reduce((n, r) => n + r.correct, 0)
  $('historyCount').textContent = list.length
  $('historyWords').textContent = total
  $('historyAccuracy').textContent = accuracy(right, total)
  $('historyEmpty').hidden = !!list.length
  $('historyTableWrap').hidden = !list.length
  const rows = $('historyRows')
  rows.replaceChildren()
  for (const r of list) {
    const tr = element('tr')
    for (const [text, cls] of [
      [dateText(r.startedAt), ''],
      [durationText(r.durationMs), ''],
      [`${r.answered} / ${r.total}`, ''],
      [String(r.correct), 'good'],
      [String(r.answered - r.correct), 'bad'],
      [accuracy(r.correct, r.answered), 'history-percent']
    ])
      tr.append(element('td', text, cls))
    const cell = element('td'),
      details = element('details')
    details.append(
      element('summary', r.answered === r.total ? 'Переглянути' : 'Достроково')
    )
    details.append(element('p', 'Завершено: ' + dateText(r.finishedAt), 'hint'))
    for (const a of r.answers || []) {
      const item = element('div', '', 'history-answer')
      item.append(
        element('strong', a.term + ' · ' + a.type),
        element('p', a.prompt)
      )
      if (a.photo) item.append(photoPreview({ photo: a.photo }))
      item.append(
        element(
          'p',
          'Твоя відповідь: ' + (a.answer || '—'),
          a.ok ? 'good' : 'bad'
        ),
        element('p', 'Допустимі: ' + a.accepted.join(' / '))
      )
      if (a.note) item.append(element('p', a.note, 'muted'))
      details.append(item)
    }
    cell.append(details)
    tr.append(cell)
    const actions = element('td', '', 'history-actions')
    actions.append(
      iconButton(
        'trash',
        'Видалити тест від ' + dateText(r.startedAt),
        () => deleteHistoryRecord(r.id),
        'danger'
      )
    )
    tr.append(actions)
    rows.append(tr)
  }
}
async function deleteHistoryRecord (id) {
  if (writeBusy || !db) return
  const record = testHistory.find(r => r.id === id)
  if (!record) return
  if (
    !confirm(
      `Видалити тест від ${dateText(
        record.startedAt
      )}? Результат буде видалено з історії та статистики. Словник не зміниться.`
    )
  )
    return
  setWriteBusy(true)
  try {
    await dbOperation('testHistory', 'readwrite', store => store.delete(id))
    testHistory = testHistory.filter(r => r.id !== id)
    $('storageWarning').hidden = true
    if ($('resultSaveStatus').dataset.recordId === id)
      $('resultSaveStatus').textContent = 'Результат видалено з історії.'
    renderHistory()
  } catch (err) {
    storageFailure(err)
  } finally {
    setWriteBusy(false)
  }
}
async function savePendingResult () {
  if (!pendingResult || writeBusy) return
  const record = pendingResult
  setWriteBusy(true)
  $('resultSaveStatus').dataset.recordId = record.id
  $('resultSaveStatus').textContent = 'Зберігаємо результат…'
  $('retrySaveResult').hidden = true
  try {
    await dbOperation('testHistory', 'readwrite', store => store.put(record))
    if (!testHistory.some(r => r.id === record.id)) testHistory.push(record)
    pendingResult = null
    $('storageWarning').hidden = true
    $('resultSaveStatus').textContent = 'Результат збережено в історії.'
    renderHistory()
  } catch (err) {
    storageFailure(err)
    $('resultSaveStatus').textContent =
      'Результат не збережено. Повтори збереження.'
    $('retrySaveResult').hidden = false
  } finally {
    setWriteBusy(false)
  }
}
function makeButton (text, handler, className = '') {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = text
  b.className = className
  b.addEventListener('click', handler)
  return b
}
function element (tag, text = '', className = '') {
  const el = document.createElement(tag)
  el.textContent = text
  if (className) el.className = className
  return el
}
function answersFor (w, q) {
  return q.answers.length ? q.answers : [w.term]
}
function optionKey (s) {
  return normalize(s).toLowerCase()
}
function uniqueOptions (values) {
  const seen = new Set(),
    out = []
  for (const value of Array.isArray(values) ? values : []) {
    if (typeof value !== 'string') continue
    const text = normalize(value),
      key = optionKey(text)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(text)
  }
  return out
}
function answerLines (value) {
  return value
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean)
}
function duplicateTerm (term, exceptId = editing) {
  const key = optionKey(term)
  return (
    !!key && words.some(w => w.id !== exceptId && optionKey(w.term) === key)
  )
}
function updateDuplicate () {
  const term = $('term'),
    duplicate = duplicateTerm(term.value)
  $('saveButton').disabled = duplicate
  term.setAttribute('aria-invalid', String(duplicate))
  $('termDuplicate').hidden = !duplicate
  $('termDuplicate').textContent = duplicate
    ? 'Це слово або вираз уже існує у твоєму словнику.'
    : ''
  return duplicate
}
// The answer-choice mechanism is shared by every built-in and user-defined type.
const reverseTranslations = { to_en: 'en', to_de: 'de', to_uk: 'uk' }
function dictionaryCandidates (word, type) {
  const qs = word.questions || []
  if (Object.hasOwn(reverseTranslations, type)) {
    // Do not mix headwords from the learning language into a translation answer list.
    const translations = uniqueOptions(
      qs.filter(q => q.type === type).flatMap(q => q.answers || [])
    )
    if (translations.length) return translations
    return uniqueOptions(
      qs.filter(q => q.type === reverseTranslations[type]).map(q => q.prompt)
    )
  }
  if (explicitType(type)) {
    const same = uniqueOptions(
      qs.filter(q => q.type === type).flatMap(q => q.answers || [])
    )
    if (same.length) return same
  }
  return uniqueOptions([word.term])
}
// Offline ranking: same tags first, then spelling proximity when requested.
function spellingScore (a, b) {
  a = Array.from(optionKey(a).slice(0, 100))
  b = Array.from(optionKey(b).slice(0, 100))
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(
        row[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    prev = row
  }
  return 1 - prev[b.length] / Math.max(1, a.length, b.length)
}

// User-configurable training mechanics (separate for each language).
const TRAINING_MECHANICS_KEY = languageKey('language-trainer-mechanics-v1')
const TRAINING_DEFAULTS = Object.freeze({ choiceMin: 5, choiceMax: 8, tileMin: 2, tileMax: 3, tileExtras: 3 })
const trainingMechanics = { ...TRAINING_DEFAULTS }
function clampTraining(value, min, max, fallback) {
  const n = value === '' || value == null ? NaN : Number(value)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
}
function normalizeTraining(p = {}) {
  const choiceMin = clampTraining(p.choiceMin, 4, 10, 5)
  const tileMin = clampTraining(p.tileMin, 1, 3, 2)
  return { choiceMin,
    choiceMax: Math.max(choiceMin, clampTraining(p.choiceMax, 4, 10, 8)),
    tileMin, tileMax: Math.max(tileMin, clampTraining(p.tileMax, 1, 3, 3)),
    tileExtras: clampTraining(p.tileExtras, 0, 15, 3) }
}
function randomTrainingCount(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1))
}
const trainingFields = { choiceMin: 'trainingChoiceMin', choiceMax: 'trainingChoiceMax',
  tileMin: 'trainingTileMin', tileMax: 'trainingTileMax', tileExtras: 'trainingTileExtras' }
function syncTrainingFields() {
  for (const [key, id] of Object.entries(trainingFields)) $(id).value = String(trainingMechanics[key])
  $('trainingChoiceMax').min = String(trainingMechanics.choiceMin)
  $('trainingTileMax').min = String(trainingMechanics.tileMin)
}
function saveTrainingMechanics() {
  try { localStorage.setItem(TRAINING_MECHANICS_KEY, JSON.stringify(trainingMechanics)) }
  catch { $('trainingSettingsStatus').textContent = 'Не вдалося зберегти налаштування у браузері.'; return false }
  return true
}
function initTrainingMechanics() {
  try {
    const saved = JSON.parse(localStorage.getItem(TRAINING_MECHANICS_KEY) || 'null')
    if (saved && typeof saved === 'object') Object.assign(trainingMechanics, normalizeTraining(saved))
  } catch {}
  syncTrainingFields()
  for (const id of Object.values(trainingFields)) $(id).addEventListener('change', () => {
    const draft = Object.fromEntries(Object.entries(trainingFields).map(([k, field]) => [k, $(field).value]))
    // If the user lowers a maximum below its minimum, lower the minimum too.
    if (id === 'trainingChoiceMax' && Number(draft.choiceMax) < Number(draft.choiceMin)) draft.choiceMin = draft.choiceMax
    if (id === 'trainingTileMax' && Number(draft.tileMax) < Number(draft.tileMin)) draft.tileMin = draft.tileMax
    Object.assign(trainingMechanics, normalizeTraining(draft))
    syncTrainingFields()
    if (saveTrainingMechanics()) $('trainingSettingsStatus').textContent = 'Збережено.'
  })
  $('resetTrainingSettings').addEventListener('click', () => {
    if (startedAt !== null) { $('trainingSettingsStatus').textContent = 'Спочатку заверши поточний тест.'; return }
    if (!confirm('Повернути налаштування механіки, тестування та звуку для поточної мови? Словник та історія залишаться.')) return
    Object.assign(trainingMechanics, TRAINING_DEFAULTS)
    syncTrainingFields()
    const saved = saveTrainingMechanics()
    $('testWordCount').value = '100'
    $('creationPeriod').value = 'today'
    $('includeNewQuestions').checked = false
    $('includeOldQuestions').checked = false
    for (const i of $('tagFilters').querySelectorAll('input[type=checkbox]')) i.checked = false
    for (const i of $('typeFilters').querySelectorAll('input[type=checkbox]')) i.checked = true
    difficultyPreferences.auto = true
    difficultyPreferences.adaptive = false
    $('autoHard').checked = true
    $('adaptiveDifficulty').checked = false
    $('recallDelay').checked = false
    $('delaySeconds').value = '5'
    $('delaySeconds').disabled = true
    saveDifficultySettings()
    updateAvailability()
    saveWorkspace()
    for (const id of ['answerSound', 'celebrationSound', 'adaptiveMusic']) $(id).checked = true
    $('effectVolume').value = '70'
    $('musicVolume').value = '25'
    musicPreview = false
    updateSoundControls()
    saveSoundSettings()
    syncMusic()
    if (saved) $('trainingSettingsStatus').textContent = 'Відновлено стандартні налаштування поточної мови.'
  })
}
initTrainingMechanics()

function choiceOptions (w, source = words) {
  const accepted = answersFor(w, w.q),
    main = normalize(accepted[0]),
    mode = questionMechanic(w.q),
    baseType = w.q.baseType || w.q.type
  const excluded = new Set([w.term, ...accepted].map(optionKey)),
    seen = new Set(excluded),
    options = [main]
  const add = value => {
    const key = optionKey(value)
    if (!key || seen.has(key)) return false
    seen.add(key)
    options.push(normalize(value))
    return true
  }
  for (const value of uniqueOptions(w.q.distractors)
    .filter(v => !excluded.has(optionKey(v)))
    .slice(0, trainingMechanics.choiceMax - 1))
    add(value)
  const target = Math.max(options.length, randomTrainingCount(trainingMechanics.choiceMin, trainingMechanics.choiceMax))
  const tags = new Set((w.tags || []).map(optionKey))
  const ranked = shuffled(source.filter(x => x.id !== w.id))
    .map(word => {
      const candidates = dictionaryCandidates(word, baseType).filter(
        v => !excluded.has(optionKey(v))
      )
      if (mode === 'spelling')
        candidates.sort(
          (a, b) => spellingScore(main, b) - spellingScore(main, a)
        )
      const score = new Set(
        (word.tags || []).map(optionKey).filter(t => tags.has(t))
      ).size
      const similarity =
        mode === 'spelling'
          ? Math.max(0, ...candidates.map(v => spellingScore(main, v)))
          : 0
      return { word, score, similarity, candidates }
    })
    .sort((a, b) => b.score - a.score || b.similarity - a.similarity)
  const addWord = entry => {
    for (const value of entry.candidates) if (add(value)) break
  }
  for (const entry of ranked) {
    if (options.length >= target) break
    if (!tags.size || entry.score > 0) addWord(entry)
  }
  if (options.length < trainingMechanics.choiceMin && tags.size)
    for (const entry of ranked) {
      if (options.length >= target) break
      if (!entry.score) addWord(entry)
    }
  return shuffled(options)
}
function choiceInstruction (type) {
  const current = TYPES[type].instruction
  const defaults = {
    definition: [
      'Відгадай слово за його поясненням.',
      'Обери слово за його поясненням.'
    ],
    en: [
      'Переклади з англійської мовою навчання.',
      'Обери правильний переклад з англійської мовою навчання.'
    ],
    de: [
      'Переклади з німецької англійською.',
      'Обери правильний переклад з німецької англійською.'
    ],
    uk: [
      'Переклади з української мовою навчання.',
      'Обери правильний переклад з української мовою навчання.'
    ],
    photo: [
      'Напиши слово або вираз, який відповідає зображенню.',
      'Обери слово або вираз, який відповідає зображенню.'
    ],
    gap: [
      'Встав слово в потрібній граматичній формі.',
      'Обери слово або вираз, який підходить до пропуску.'
    ],
    to_en: ['Переклади англійською.', 'Обери правильний переклад англійською.'],
    to_de: ['Переклади німецькою.', 'Обери правильний переклад німецькою.'],
    to_uk: ['Переклади українською.', 'Обери правильний переклад українською.']
  }
  const pair = defaults[type]
  if (pair && (current === pair[0] || current === pair[1])) return pair[1]
  if (
    !current ||
    current === 'Дай відповідь на запитання.' ||
    current === 'Обери правильну відповідь.'
  )
    return 'Обери правильну відповідь.'
  return current + ' · Обери правильний варіант.'
}
const iconPaths = {
  flag: '<path d="M5 21V4"/><path class="flag-fill" d="M5 4c5-4 10 4 15 0v10c-5 4-10-4-15 0z"/>',
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  edit: '<path d="m14 5 5 5M4 20l5-1L20 8l-5-5L4 14z"/>',
  definition: '<path d="M4 5h16M4 10h16M4 15h11M4 20h8"/>',
  gap: '<path d="M3 7h6m6 0h6M3 13h18M3 19h12"/>',
  custom: '<path d="M12 18v.1M9 8a3 3 0 1 1 4 3c-1 .6-1 1-1 3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  settings:
    '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="9" cy="18" r="2" fill="white"/>',
  archive:
    '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
  restore: '<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>'
}
function icon (name) {
  const el = element('span', '', 'icon')
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML = '<svg viewBox="0 0 24 24">' + iconPaths[name] + '</svg>'
  return el
}
function iconButton (name, label, handler, cls = '') {
  const b = makeButton('', handler, 'icon-btn ' + cls)
  b.title = label
  b.setAttribute('aria-label', label)
  b.append(icon(name))
  return b
}
function setFlagButton (button, enabled) {
  button.setAttribute('aria-pressed', String(enabled))
  button.title = enabled
    ? 'У тесті · натисни, щоб вимкнути'
    : 'Поза тестом · натисни, щоб увімкнути'
  button.setAttribute('aria-label', button.title)
}
function flagButton (enabled, handler) {
  const b = iconButton('flag', '', handler, 'flag-btn')
  setFlagButton(b, enabled)
  return b
}
function typeIcon (type) {
  const el = element('span', '', 'type-icon icon')
  el.setAttribute('aria-hidden', 'true')
  const text = {
    en: 'EN→',
    de: 'DE→',
    uk: 'UA→',
    to_en: '→EN',
    to_de: '→DE',
    to_uk: '→UA'
  }[type]
  if (text) el.textContent = text
  else
    el.append(
      icon(['definition', 'gap', 'photo'].includes(type) ? type : 'custom')
    )
  return el
}
function explicitType (type) {
  return (
    ['to_en', 'to_de', 'to_uk', 'custom'].includes(type) || !!TYPES[type]?.user
  )
}
function fillTypes (select, selected) {
  select.replaceChildren()
  for (const [key, t] of availableTypes(selected)) {
    const o = element('option', t.label)
    o.value = key
    select.append(o)
  }
  select.value = Object.hasOwn(TYPES, selected) ? selected : defaultType()
}
let typePickerCounter = 0
function makeTypePicker (select) {
  const wrap = element('div', '', 'type-picker')
  select.hidden = true
  select.tabIndex = -1
  select.setAttribute('aria-hidden', 'true')
  const input = document.createElement('input')
  input.type = 'text'
  input.className = 'q-type-search'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.placeholder = 'Пошук типу запитання…'
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-label', 'Тип запитання — пошук')
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-expanded', 'false')
  const menu = element('div', '', 'type-picker-menu')
  menu.id = 'type-picker-menu-' + ++typePickerCounter
  menu.setAttribute('role', 'listbox')
  menu.hidden = true
  input.setAttribute('aria-controls', menu.id)
  const toggle = makeButton(
    '',
    () => {
      if (menu.hidden) {
        input.focus()
        if (menu.hidden) open()
      } else close()
    },
    'type-picker-toggle'
  )
  toggle.append(icon('chevron'))
  toggle.setAttribute('aria-label', 'Відкрити список типів запитань')
  toggle.setAttribute('aria-controls', menu.id)
  toggle.setAttribute('aria-expanded', 'false')
  let matches = [],
    active = -1
  const normalize = t => t.toLocaleLowerCase().trim().normalize('NFC')
  function highlight (i) {
    active = i
    ;[...menu.querySelectorAll('[role=option]')].forEach((el, j) =>
      el.setAttribute('aria-selected', String(j === active))
    )
    if (active >= 0) {
      const el = menu.children[active]
      input.setAttribute('aria-activedescendant', el.id)
      el.scrollIntoView({ block: 'nearest' })
    } else input.removeAttribute('aria-activedescendant')
  }
  function render (query = '') {
    const terms = normalize(query).split(/\s+/).filter(Boolean)
    matches = availableTypes(select.value).filter(([key, t]) =>
      terms.every(part => normalize(t.label + ' ' + key).includes(part))
    )
    menu.replaceChildren()
    active = -1
    input.removeAttribute('aria-activedescendant')
    matches.forEach(([key, t], i) => {
      const row = element('div', '', 'type-picker-option')
      row.id = menu.id + '-' + i
      row.setAttribute('role', 'option')
      row.setAttribute('aria-selected', 'false')
      row.append(typeIcon(key), element('span', t.label))
      row.addEventListener('pointerdown', e => e.preventDefault())
      row.addEventListener('click', () => choose(key))
      menu.append(row)
    })
    if (!matches.length)
      menu.append(
        element(
          'div',
          'Нічого не знайдено. Створити новий тип можна кнопкою +.',
          'type-picker-empty'
        )
      )
    if (terms.length && matches.length) highlight(0)
    else if (!terms.length) {
      const i = matches.findIndex(([key]) => key === select.value)
      if (i >= 0) highlight(i)
    }
  }
  function open () {
    menu.hidden = false
    input.setAttribute('aria-expanded', 'true')
    toggle.setAttribute('aria-expanded', 'true')
    render()
    input.select()
  }
  function close () {
    menu.hidden = true
    input.setAttribute('aria-expanded', 'false')
    toggle.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
    input.value = TYPES[select.value]?.label || ''
    active = -1
  }
  function choose (key) {
    select.value = key
    select.dispatchEvent(new Event('change'))
    close()
  }
  input.addEventListener('focus', open)
  input.addEventListener('click', () => {
    if (menu.hidden) open()
    else if (input.value === TYPES[select.value]?.label) input.select()
  })
  input.addEventListener('input', () => {
    menu.hidden = false
    input.setAttribute('aria-expanded', 'true')
    toggle.setAttribute('aria-expanded', 'true')
    render(input.value)
  })
  input.addEventListener('blur', e => {
    if (e.relatedTarget !== toggle) close()
  })
  toggle.addEventListener('blur', e => {
    if (e.relatedTarget !== input) close()
  })
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (menu.hidden) {
        open()
        return
      }
      if (matches.length)
        highlight(
          active < 0
            ? e.key === 'ArrowDown'
              ? 0
              : matches.length - 1
            : (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) %
                matches.length
        )
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (menu.hidden) open()
      else if (active >= 0) choose(matches[active][0])
    } else if (e.key === 'Escape' && !menu.hidden) {
      e.preventDefault()
      e.stopPropagation()
      close()
    }
  })
  toggle.addEventListener('pointerdown', e => e.preventDefault())
  select.addEventListener('change', close)
  wrap.append(select, input, toggle, menu)
  close()
  return wrap
}
let activeEditor = null,
  draftTags = [],
  typeTarget = null,
  typeEditing = null
function editors () {
  return [...$('questionEditors').children]
}
function selectEditor (box) {
  activeEditor = box
  for (const e of editors()) e.hidden = e !== box
  renumber()
}
function addEditor (q = null, activate = true) {
  const isNewQuestion = q === null
  if (isNewQuestion) q = question(defaultType(), '')
  const box = element('div', '', 'question-editor')
  box.sourceQuestion = q
  box.isNewQuestion = isNewQuestion
  box.questionEnabled = q.enabled !== false
  const head = element('div', '', 'question-head')
  box.flagControl = flagButton(box.questionEnabled, () => {
    box.questionEnabled = !box.questionEnabled
    setFlagButton(box.flagControl, box.questionEnabled)
    renumber()
  })
  head.append(element('strong', 'Запитання'), box.flagControl)
  box.append(head)
  box.append(element('p', isNewQuestion ? 'Дата створення: після збереження' :
    'Створено: ' + (creationDate(q.createdAt) ? dateText(q.createdAt) : 'невідомо'), 'hint'))
  const select = document.createElement('select')
  select.className = 'q-type'
  select.setAttribute('aria-label', 'Тип запитання')
  fillTypes(select, q.type)
  const typeLine = element('div', '', 'q-type-line')
  const typeBadge = makeButton(
    '',
    () => openTypeForm(select.value, null),
    'type-manage-trigger'
  )
  typeLine.append(
    typeBadge,
    makeTypePicker(select),
    iconButton('plus', 'Створити власний тип запитання', () =>
      openTypeForm(null, select)
    )
  )
  box.append(typeLine)
  const prompt = document.createElement('textarea')
  prompt.className = 'q-prompt'
  prompt.value = q.prompt
  prompt.required = true
  const answer = document.createElement('textarea')
  answer.className = 'q-answers'
  answer.value = q.answers.join('\n')
  const distractors = document.createElement('textarea')
  distractors.className = 'q-distractors'
  distractors.value = (q.distractors || []).join('\n')
  distractors.placeholder = IS_EN
    ? 'Наприклад, achieve\navoid'
    : 'Наприклад, Interesse\nEntspannung'
  let autoAnswer =
      !explicitType(q.type) &&
      (!q.answers.length ||
        normalize(q.answers[0]) === normalize($('term').value)),
    lastAutoTerm = $('term').value.trim()
  const autoStatus = element('p', '', 'q-auto-answer')
  box.syncAnswer = () => {
    if (!explicitType(select.value) && autoAnswer) {
      const lines = answerLines(answer.value)
      if (
        lastAutoTerm &&
        lines.length &&
        normalize(lines[0]) === normalize(lastAutoTerm)
      )
        lines.shift()
      lastAutoTerm = $('term').value.trim()
      answer.value = [lastAutoTerm, ...lines].filter(Boolean).join('\n')
    }
    autoStatus.textContent = explicitType(select.value)
      ? ''
      : autoAnswer
      ? 'Основна відповідь автоматично береться зі слова.'
      : 'Власна форма відповіді. Очисти поле, щоб повернути автоматичну.'
  }
  answer.addEventListener('input', () => {
    if (explicitType(select.value)) return
    const lines = answerLines(answer.value)
    autoAnswer =
      !lines.length || normalize(lines[0]) === normalize($('term').value)
    if (!lines.length)
      autoStatus.textContent =
        'Основна відповідь зі слова відновиться автоматично.'
    else
      autoStatus.textContent = autoAnswer
        ? 'Основна відповідь автоматично береться зі слова.'
        : 'Власна форма відповіді. Очисти поле, щоб повернути автоматичну.'
  })
  answer.addEventListener('blur', () => {
    if (
      !explicitType(select.value) &&
      autoAnswer &&
      !answerLines(answer.value).length
    )
      box.syncAnswer()
  })
  box.readAnswers = () => {
    const lines = answerLines(answer.value)
    return !explicitType(select.value) && autoAnswer && lines.length <= 1
      ? []
      : lines
  }
  const note = document.createElement('textarea')
  note.className = 'q-note'
  note.value = q.note
  note.placeholder = 'Приклад, граматика, нюанс…'
  const fields = element('div', '', 'q-fields')
  function field (label, control, full = false) {
    const l = element('label', label, full ? 'full' : '')
    l.append(control)
    fields.append(l)
    return l
  }
  const questionField = field('', prompt, true)
  const promptLabel = document.createTextNode('Текст запитання')
  questionField.prepend(promptLabel)
  const photoField = element('div', '', 'photo-field')
  photoField.append(element('label', 'Фото для запитання'))
  const upload = element('div', '', 'photo-upload'),
    thumb = document.createElement('img')
  thumb.className = 'photo-thumb'
  thumb.alt = 'Попередній перегляд'
  const meta = element('div', '', 'photo-meta'),
    photoActions = element('div', '', 'photo-actions'),
    file = document.createElement('input')
  file.type = 'file'
  file.accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp'
  file.hidden = true
  file.className = 'q-photo-file'
  const photoStatus = element('p', '', 'hint')
  box.photoData = validPhoto(q.photo) ? q.photo : ''
  box.photoBusy = false
  const pickPhoto = makeButton('', () => file.click())
  pickPhoto.append(icon('photo'), document.createTextNode(''))
  const removePhoto = iconButton(
    'trash',
    'Видалити фото',
    () => {
      box.photoData = ''
      file.value = ''
      showPhoto()
      renumber()
    },
    'danger'
  )
  photoActions.append(pickPhoto, removePhoto)
  meta.append(photoActions, photoStatus)
  upload.append(thumb, meta, file)
  photoField.append(upload)
  fields.prepend(photoField)
  function showPhoto (message = '') {
    const has = !!box.photoData
    thumb.hidden = !has
    if (has) thumb.src = box.photoData
    else thumb.removeAttribute('src')
    pickPhoto.lastChild.textContent = has ? 'Замінити фото' : 'Завантажити фото'
    removePhoto.hidden = !has
    pickPhoto.disabled = removePhoto.disabled = box.photoBusy
    photoStatus.textContent =
      message ||
      (has
        ? 'Фото готове · збережеться разом зі словом.'
        : 'JPG, PNG, WebP та інші · до 20 МБ.')
  }
  file.addEventListener('change', async () => {
    const selected = file.files[0]
    if (!selected) return
    box.photoBusy = true
    showPhoto('Обробка фото…')
    try {
      box.photoData = await compressPhoto(selected)
      box.photoBusy = false
      showPhoto()
      renumber()
    } catch (err) {
      box.photoBusy = false
      showPhoto(err.message || 'Не вдалося завантажити фото.')
    } finally {
      file.value = ''
    }
  })
  showPhoto()
  const hint = element('p', '', 'hint')
  questionField.append(hint)
  const answerField = field('Правильні відповіді', answer)
  answerField.append(
    element(
      'p',
      'Перша — основна, інші — допустимі форми. Кожна з нового рядка.',
      'hint'
    ),
    autoStatus
  )
  field('Пояснення після відповіді', note).append(
    element('p', 'Необов’язково.', 'hint')
  )
  const distractorField = field(
    'Неправильні варіанти для тесту',
    distractors,
    true
  )
  const distractorHint = element('p', '', 'hint')
  distractorField.append(distractorHint)
  box.append(fields)
  let previousType = q.type
  function update () {
    const type = select.value
    if (explicitType(type) && !explicitType(previousType) && autoAnswer) {
      const lines = answerLines(answer.value)
      if (lines.length && normalize(lines[0]) === normalize(lastAutoTerm))
        lines.shift()
      answer.value = lines.join('\n')
      autoAnswer = false
    } else if (!explicitType(type) && explicitType(previousType)) {
      autoAnswer =
        !answerLines(answer.value).length ||
        normalize(answerLines(answer.value)[0]) === normalize($('term').value)
      lastAutoTerm = $('term').value.trim()
    }
    previousType = type
    distractorField.hidden = false
    distractorHint.textContent =
      'Необов’язково · до 9 унікальних варіантів, кожен з нового рядка. ' +
      (Object.hasOwn(reverseTranslations, type)
        ? 'Решту добере зі збережених перекладів відповідною мовою.'
        : 'Решту добере словник, спочатку за спільними тегами.')
    box.syncAnswer()
    photoField.hidden = type !== 'photo'
    promptLabel.textContent =
      type === 'photo' ? 'Підказка до фото (необов’язково)' : 'Текст запитання'
    prompt.required = type !== 'photo'
    prompt.placeholder = TYPES[type].placeholder
    const explicit = explicitType(type)
    answer.required = explicit
    answer.placeholder = explicit
      ? 'Одна або кілька відповідей'
      : 'Порожньо = слово зі словника'
    hint.textContent =
      type === 'gap'
        ? 'Познач пропуск як ___. За потреби заміни основну відповідь на потрібну граматичну форму.'
        : explicit
        ? 'Вкажи всі допустимі варіанти.'
        : 'За замовчуванням відповідь — слово зі словника.'
    typeBadge.replaceChildren(typeIcon(type))
    typeBadge.title = 'Редагувати тип: ' + TYPES[type].label
    typeBadge.setAttribute('aria-label', typeBadge.title)
    renumber()
  }
  select.addEventListener('change', update)
  prompt.addEventListener('input', renumber)
  $('questionEditors').append(box)
  update()
  if (activate) selectEditor(box)
  else box.hidden = true
  return box
}
function renumber () {
  const all = editors()
  $('editorCount').textContent = `(${all.length})`
  $('noQuestion').hidden = !!all.length
  $('questionList').replaceChildren()
  all.forEach((box, i) => {
    box.querySelector('strong').textContent = `Запитання ${i + 1} / ${
      all.length
    }`
    const type = box.querySelector('.q-type').value
    const row = element(
      'div',
      '',
      'question-row' + (box === activeEditor ? ' active' : '')
    )
    const pick = makeButton('', () => selectEditor(box), 'question-pick')
    pick.setAttribute('aria-pressed', String(box === activeEditor))
    const labels = element('span', '', 'q-labels')
    labels.append(
      element(
        'span',
        TYPES[type].label + (box.questionEnabled ? '' : ' · вимкнено'),
        'q-short'
      ),
      element(
        'span',
        box.querySelector('.q-prompt').value ||
          (type === 'photo' && box.photoData
            ? 'Фото додано'
            : 'Нове запитання'),
        'q-snippet'
      )
    )
    pick.append(typeIcon(type), labels)
    const del = iconButton('trash', `Видалити запитання ${i + 1}`, () => {
      if (
        (box.querySelector('.q-prompt').value.trim() || box.photoData) &&
        !confirm('Видалити це запитання?')
      )
        return
      box.remove()
      const remaining = editors()
      selectEditor(
        activeEditor === box
          ? remaining[Math.min(i, remaining.length - 1)] || null
          : activeEditor
      )
    })
    row.append(pick, del)
    $('questionList').append(row)
  })
}
function allTags () {
  return [...new Set(words.flatMap(w => w.tags || []))].sort((a, b) =>
    a.localeCompare(b, 'uk')
  )
}
function drawDraftTags () {
  $('wordTags').replaceChildren()
  for (const tag of draftTags) {
    const el = element('span', tag, 'tag')
    const b = makeButton('×', () => {
      draftTags = draftTags.filter(t => t !== tag)
      drawDraftTags()
    })
    b.title = 'Видалити тег ' + tag
    b.setAttribute('aria-label', b.title)
    el.append(b)
    $('wordTags').append(el)
  }
  if (!$('tagSuggestions').hidden) renderTagPicker()
}
function addDraftTag (value = $('tagInput').value) {
  for (const tag of value
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)) {
    if (!draftTags.some(t => searchText(t) === searchText(tag)))
      draftTags.push(
        allTags().find(t => searchText(t) === searchText(tag)) || tag
      )
  }
  $('tagInput').value = ''
  drawDraftTags()
}
let tagOptions = [],
  tagActive = -1
function highlightTag (i) {
  tagActive = i
  const input = $('tagInput'),
    menu = $('tagSuggestions')
  ;[...menu.querySelectorAll('[role=option]')].forEach((el, j) =>
    el.setAttribute('aria-selected', String(j === i))
  )
  if (i >= 0 && menu.children[i]) {
    input.setAttribute('aria-activedescendant', menu.children[i].id)
    menu.children[i].scrollIntoView({ block: 'nearest' })
  } else input.removeAttribute('aria-activedescendant')
}
function renderTagPicker () {
  const menu = $('tagSuggestions'),
    raw = $('tagInput').value.trim(),
    query = searchText(raw)
  const tags = allTags(),
    selected = new Set(draftTags.map(searchText)),
    seen = new Set()
  tagOptions = []
  for (const tag of tags) {
    const key = searchText(tag)
    if (!selected.has(key) && !seen.has(key) && key.includes(query)) {
      tagOptions.push({ tag, create: false })
      seen.add(key)
    }
  }
  if (
    raw &&
    !raw.includes(',') &&
    !selected.has(query) &&
    !tags.some(t => searchText(t) === query)
  )
    tagOptions.push({ tag: raw, create: true })
  menu.replaceChildren()
  highlightTag(-1)
  tagOptions.forEach(({ tag, create }, i) => {
    const row = element(
      'div',
      '',
      'type-picker-option' + (create ? ' tag-option-create' : '')
    )
    row.id = 'tag-option-' + i
    row.setAttribute('role', 'option')
    row.setAttribute('aria-selected', 'false')
    if (create) row.append(icon('plus'))
    row.append(
      element(
        'span',
        create ? 'Створити тег «' + tag + '»' : tag,
        'tag-option-name'
      )
    )
    if (!create)
      row.append(
        element(
          'span',
          String(words.filter(w => (w.tags || []).includes(tag)).length),
          'tag-option-count'
        )
      )
    row.addEventListener('pointerdown', e => e.preventDefault())
    row.addEventListener('click', () => chooseTag(i))
    menu.append(row)
  })
  if (!tagOptions.length)
    menu.append(
      element(
        'div',
        raw
          ? 'Немає доступних збігів.'
          : 'Введи назву нового тегу або обери наявний після його створення.',
        'type-picker-empty'
      )
    )
}
function openTagPicker () {
  $('tagSuggestions').hidden = false
  $('tagInput').setAttribute('aria-expanded', 'true')
  $('tagPickerToggle').setAttribute('aria-expanded', 'true')
  renderTagPicker()
}
function closeTagPicker () {
  $('tagSuggestions').hidden = true
  $('tagInput').setAttribute('aria-expanded', 'false')
  $('tagPickerToggle').setAttribute('aria-expanded', 'false')
  highlightTag(-1)
}
function chooseTag (i) {
  const option = tagOptions[i]
  if (!option) return
  addDraftTag(option.tag)
  $('tagInput').focus()
  openTagPicker()
}
$('tagPickerToggle').addEventListener('pointerdown', e => e.preventDefault())
$('tagPickerToggle').addEventListener('click', () => {
  if (!$('tagSuggestions').hidden) {
    closeTagPicker()
    return
  }
  $('tagInput').focus()
  openTagPicker()
})
$('tagInput').addEventListener('focus', openTagPicker)
$('tagInput').addEventListener('click', () => {
  if ($('tagSuggestions').hidden) openTagPicker()
})
$('tagInput').addEventListener('input', openTagPicker)
$('tagPicker').addEventListener('focusout', e => {
  if (!$('tagPicker').contains(e.relatedTarget)) closeTagPicker()
})
document.addEventListener('pointerdown', e => {
  if (!$('tagPicker').contains(e.target) && !$('addTag').contains(e.target))
    closeTagPicker()
})
$('addTag').addEventListener('click', () => {
  addDraftTag()
  $('tagInput').focus()
  openTagPicker()
})
$('tagInput').addEventListener('keydown', e => {
  if (e.isComposing) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if ($('tagSuggestions').hidden) openTagPicker()
    if (tagOptions.length)
      highlightTag(
        tagActive < 0
          ? e.key === 'ArrowDown'
            ? 0
            : tagOptions.length - 1
          : (tagActive + (e.key === 'ArrowDown' ? 1 : -1) + tagOptions.length) %
              tagOptions.length
      )
  } else if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    if (e.key === 'Enter' && !$('tagSuggestions').hidden && tagActive >= 0)
      chooseTag(tagActive)
    else if (
      e.key === 'Enter' &&
      $('tagInput').value.trim() &&
      !$('tagSuggestions').hidden &&
      tagOptions.filter(o => !o.create).length === 1
    ) {
      chooseTag(tagOptions.findIndex(o => !o.create))
    } else {
      addDraftTag()
      openTagPicker()
    }
  } else if (e.key === 'Escape' && !$('tagSuggestions').hidden) {
    e.preventDefault()
    e.stopPropagation()
    closeTagPicker()
  }
})
function renderTagFilters () {
  const tags = allTags(),
    old = $('dictionaryTag').value,
    checked = new Set(
      [...$('tagFilters').querySelectorAll('input:checked')].map(x => x.value)
    )
  $('dictionaryTag').replaceChildren()
  for (const [value, label] of [['', 'Усі теги'], ...tags.map(t => [t, t])]) {
    const o = element('option', label)
    o.value = value
    $('dictionaryTag').append(o)
  }
  $('dictionaryTag').value = tags.includes(old) ? old : ''
  if (!$('tagSuggestions').hidden) renderTagPicker()
  $('tagFilters').replaceChildren()
  if (!tags.length)
    $('tagFilters').append(
      element('span', 'Поки немає тегів. Тест охоплює всі слова.', 'muted')
    )
  else
    for (const t of tags) {
      const l = element('label'),
        input = document.createElement('input')
      input.type = 'checkbox'
      input.value = t
      input.checked = checked.has(t)
      input.addEventListener('change', updateAvailability)
      l.append(
        input,
        document.createTextNode(
          t + ' (' + words.filter(w => (w.tags || []).includes(t)).length + ')'
        )
      )
      $('tagFilters').append(l)
    }
  if (tags.length)
    $('tagFilters').append(
      element(
        'span',
        'Без вибору — усі слова. З вибором — слова з будь-яким із позначених тегів.',
        'hint'
      )
    )
}
function photoPreview (q) {
  const img = document.createElement('img')
  img.className = 'photo-small'
  img.alt = 'Фото запитання'
  img.src = q.photo
  img.loading = 'lazy'
  return img
}
function updateQuestionSummary (summary, w) {
  const active = w.questions.filter(q => q.enabled !== false).length
  summary.replaceChildren(
    document.createTextNode(`Запитань: ${w.questions.length}`),
    element('span', `· у тесті ${active}`, 'question-summary')
  )
}
async function toggleQuestion (w, q, button, preview, summary) {
  if (writeBusy) return
  const enabled = q.enabled === false
  const next = words.map(word =>
    word.id === w.id
      ? {
          ...word,
          questions: word.questions.map(item =>
            item === q ? { ...item, enabled } : item
          )
        }
      : word
  )
  if (!(await save(next))) return
  q.enabled = enabled
  setFlagButton(button, enabled)
  preview.classList.toggle('is-disabled', !enabled)
  updateQuestionSummary(summary, w)
  if (editing === w.id) {
    const draft = editors().find(box => box.sourceQuestion === q)
    if (draft) {
      draft.questionEnabled = enabled
      setFlagButton(draft.flagControl, enabled)
      renumber()
    }
  }
  updateAvailability()
  button.focus({ preventScroll: true })
}
function render () {
  const openWords = new Set(
    [...$('wordList').querySelectorAll('details[open]')].map(
      d => d.dataset.wordId
    )
  )
  renderTagFilters()
  const filter = $('dictionaryTag').value,
    query = searchText($('dictionarySearch').value)
  const visible = words.filter(
    w =>
      (!filter || (w.tags || []).includes(filter)) &&
      (!query || searchText(w.term).includes(query))
  )
  $('clearDictionarySearch').hidden = !$('dictionarySearch').value
  $('count').textContent = `(${visible.length})`
  $('empty').hidden = visible.length > 0
  $('empty').textContent = query
    ? 'Не знайдено слів за цим запитом.'
    : filter
    ? 'Немає слів із цим тегом.'
    : 'Словник поки порожній.'
  $('wordList').replaceChildren()
  for (const w of visible) {
    const row = element('div', '', 'word'),
      term = element('div')
    term.append(element('strong', w.term))
    term.append(element('div', 'Створено: ' +
      (creationDate(w.createdAt) ? dateText(w.createdAt) : 'невідомо'), 'hint'))
    if (w.tags?.length) {
      const tags = element('div', '', 'tag-list')
      for (const t of w.tags) tags.append(element('span', t, 'tag'))
      term.append(tags)
    }
    const details = document.createElement('details')
    details.dataset.wordId = w.id
    details.open = openWords.has(w.id)
    const summary = element('summary')
    updateQuestionSummary(summary, w)
    details.append(summary)
    for (const q of w.questions) {
      const enabled = q.enabled !== false
      const preview = element(
        'div',
        '',
        'question-preview' + (enabled ? '' : ' is-disabled')
      )
      const content = element('div', '', 'preview-content')
      content.append(
        element('span', TYPES[q.type].label, 'badge'),
        element('div', q.prompt),
        element('div', 'Відповідь: ' + answersFor(w, q).join(' / '), 'muted')
      )
      if (q.type === 'photo' && q.photo)
        content.insertBefore(photoPreview(q), content.lastChild)
      content.append(element('div', 'Створено: ' +
        (creationDate(q.createdAt) ? dateText(q.createdAt) : 'невідомо'), 'hint'))
      if (q.distractors?.length)
        content.append(
          element(
            'div',
            'Власні неправильні варіанти: ' + q.distractors.join(' / '),
            'muted'
          )
        )
      const flag = flagButton(enabled, () =>
        toggleQuestion(w, q, flag, preview, summary)
      )
      preview.append(content, flag)
      details.append(preview)
    }
    const actions = element('div', '', 'actions')
    actions.append(
      iconButton('edit', 'Редагувати ' + w.term, () => editWord(w)),
      iconButton(
        'trash',
        'Видалити ' + w.term,
        async () => {
          if (!confirm(`Видалити «${w.term}»?`)) return
          const next = words.filter(x => x.id !== w.id)
          if (!(await save(next))) return
          words = next
          if (editing === w.id) resetForm()
          render()
        },
        'danger'
      )
    )
    row.append(term, details, actions)
    $('wordList').append(row)
  }
  updateAvailability()
  updateDuplicate()
}
function searchText (value) {
  return value.normalize('NFC').trim().toLowerCase()
}
function clearWordSearch () {
  $('dictionarySearch').value = ''
  render()
  $('dictionarySearch').focus()
}
$('dictionaryTag').addEventListener('change', render)
$('dictionarySearch').addEventListener('input', render)
$('dictionarySearch').addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.preventDefault()
    clearWordSearch()
  }
})
$('clearDictionarySearch').addEventListener('click', clearWordSearch)
function resetForm () {
  closeTagPicker()
  editing = null
  activeEditor = null
  draftTags = []
  $('wordForm').reset()
  drawDraftTags()
  $('questionEditors').replaceChildren()
  addEditor()
  $('formTitle').textContent = 'Додати слово'
  $('saveButton').textContent = 'Додати'
  $('cancelEdit').hidden = true
  $('formStatus').textContent = 'Зміни зберігаються кнопкою праворуч.'
  updateDuplicate()
}
function editWord (w) {
  closeTagPicker()
  editing = w.id
  activeEditor = null
  draftTags = [...(w.tags || [])]
  $('tagInput').value = ''
  drawDraftTags()
  $('term').value = w.term
  $('questionEditors').replaceChildren()
  w.questions.forEach(q => addEditor(q, false))
  if (!w.questions.length) addEditor()
  else selectEditor(editors()[0])
  $('formTitle').textContent = 'Редагувати слово'
  $('saveButton').textContent = 'Зберегти'
  $('cancelEdit').hidden = false
  $('formStatus').textContent = 'Зміни зберігаються кнопкою праворуч.'
  updateDuplicate()
  $('term').focus()
  $('formTitle').scrollIntoView({ block: 'start' })
}
$('addQuestion').addEventListener('click', () =>
  addEditor().querySelector('.q-type-search').focus()
)
$('cancelEdit').addEventListener('click', resetForm)
$('term').addEventListener('input', () => {
  for (const box of editors()) box.syncAnswer()
  updateDuplicate()
})
function typeUsage (id) {
  return words.reduce(
    (n, w) => n + w.questions.filter(q => q.type === id).length,
    0
  )
}
function refreshTypes (target = null, id = null) {
  for (const box of editors()) {
    const select = box.querySelector('.q-type')
    const selected = select === target ? id : select.value
    fillTypes(select, TYPES[selected]?.deleted ? defaultType() : selected)
    select.dispatchEvent(new Event('change'))
  }
  drawTypeFilters()
  render()
  if ($('typeManager').open) renderManager()
}
function openTypeForm (id = null, target = null) {
  typeEditing = id
  typeTarget = target
  $('typeForm').reset()
  $('typeStatus').textContent = ''
  $('typeDialogTitle').textContent = id
    ? 'Редагувати тип запитання'
    : 'Новий тип запитання'
  $('typeDialogHelp').textContent = id
    ? 'Назва, складність та інструкція застосуються до всіх запитань цього типу.'
    : 'Створи власний тег для завдань. Він з’явиться в переліку типів і фільтрах тесту.'
  $('typeSubmit').textContent = id ? 'Зберегти' : 'Створити'
  $('typeDifficulty').value = id ? difficultyOf(id) : 'hard'
  if (id) {
    $('typeName').value = TYPES[id].label
    $('typeInstruction').value = TYPES[id].instruction
  }
  $('typeDialog').showModal()
  $('typeName').focus()
}
function openManager () {
  $('managerSearch').value = ''
  $('managerStatus').textContent = ''
  renderManager()
  $('typeManager').showModal()
  $('managerSearch').focus()
}
function renderManager () {
  const query = $('managerSearch').value.trim().toLocaleLowerCase()
  const list = $('managerList')
  list.replaceChildren()
  const entries = Object.entries(TYPES).filter(
    ([, t]) => !t.deleted && t.label.toLocaleLowerCase().includes(query)
  )
  for (const [id, t] of entries) {
    const row = element(
      'div',
      '',
      'manager-row' + (t.archived ? ' archived' : '')
    )
    const info = element('div', '', 'manager-info')
    const count = typeUsage(id)
    info.append(
      element('strong', t.label),
      element(
        'small',
        `${count} збережених · ${difficultyLabel(id)}${
          t.archived ? ' · Приховано' : ''
        }${t.derived ? ' · Автозавдання' : ''}`
      )
    )
    const edit = iconButton('edit', 'Редагувати ' + t.label, () =>
      openTypeForm(id)
    )
    const archive = iconButton(
      t.archived ? 'restore' : 'archive',
      (t.archived ? 'Відновити ' : 'Приховати ') + t.label,
      () => toggleArchive(id)
    )
    const del = iconButton(
      'trash',
      'Видалити ' + t.label,
      () => deleteType(id),
      'danger'
    )
    row.append(typeIcon(id), info, edit, archive, del)
    list.append(row)
  }
  if (!entries.length)
    list.append(element('div', 'Типів не знайдено.', 'type-picker-empty'))
}
async function toggleArchive (id) {
  const t = TYPES[id]
  if (!t.archived && availableTypes().length <= 1) {
    $('managerStatus').textContent = 'Залиш хоча б один активний тип.'
    return
  }
  const previous = !!t.archived
  t.archived = !previous
  if (!(await persistTypes())) {
    t.archived = previous
    $('managerStatus').textContent = 'Не вдалося зберегти зміни.'
    return
  }
  refreshTypes()
  $('managerStatus').textContent = t.archived
    ? 'Тип приховано зі списку нових запитань. Наявні завдання збережено.'
    : 'Тип відновлено.'
}
async function deleteType (id) {
  const t = TYPES[id]
  if (!t.archived && availableTypes().length <= 1) {
    $('managerStatus').textContent = 'Залиш хоча б один активний тип.'
    return
  }
  const count = typeUsage(id),
    draft = editors().filter(box => box.querySelector('.q-type').value === id)
  if (
    !confirm(
      count || draft.length
        ? `Видалити тип «${t.label}»? Буде видалено ${count} збережених та ${draft.length} відкритих у редакторі запитань цього типу. Самі слова залишаться. Щоб зберегти запитання, натисни «Скасувати» та скористайся приховуванням.`
        : `Видалити тип «${t.label}»?`
    )
  )
    return
  const oldWords = words
  const next = words.map(w => ({
    ...w,
    questions: w.questions.filter(q => q.type !== id)
  }))
  const prev = { ...t }
  t.deleted = true
  t.archived = true
  if (!(await save(next))) {
    Object.assign(t, prev)
    $('managerStatus').textContent =
      'Не вдалося зберегти словник. Видалення скасовано.'
    return
  }
  words = count ? next : oldWords
  for (const box of draft) box.remove()
  if (!editors().length) addEditor()
  else if (!editors().includes(activeEditor)) selectEditor(editors()[0])
  refreshTypes()
  $('managerStatus').textContent = 'Тип видалено.'
}
$('manageTypes').replaceChildren(
  icon('settings'),
  document.createTextNode('Типи запитань')
)
$('manageTypes').addEventListener('click', openManager)
$('closeManager').addEventListener('click', () => $('typeManager').close())
$('managerSearch').addEventListener('input', renderManager)
$('managerAdd').addEventListener('click', () => openTypeForm())
$('closeType').addEventListener('click', () => $('typeDialog').close())
$('typeForm').addEventListener('submit', async e => {
  e.preventDefault()
  const label = $('typeName').value.trim()
  if (!label) return
  if (
    Object.entries(TYPES).some(
      ([id, t]) =>
        id !== typeEditing &&
        !t.deleted &&
        t.label.toLocaleLowerCase() === label.toLocaleLowerCase()
    )
  ) {
    $('typeStatus').textContent = 'Такий тип уже існує.'
    return
  }
  const id =
    typeEditing ||
    'user-' +
      (globalThis.crypto?.randomUUID?.() ||
        Date.now().toString(36) + Math.random().toString(36).slice(2))
  const previous = TYPES[id]
  TYPES[id] = {
    ...(previous || { placeholder: 'Введи запитання…', user: true }),
    label,
    instruction:
      $('typeInstruction').value.trim() || 'Дай відповідь на запитання.',
    difficulty: $('typeDifficulty').value
  }
  if (!(await persistTypes())) {
    if (previous) TYPES[id] = previous
    else delete TYPES[id]
    $('typeStatus').textContent = 'Не вдалося зберегти тип у браузері.'
    return
  }
  refreshTypes(typeTarget, id)
  $('typeDialog').close()
  if ($('typeManager').open) {
    $('managerStatus').textContent = typeEditing
      ? 'Тип оновлено.'
      : 'Тип створено.'
  }
})
$('wordForm').addEventListener('submit', async e => {
  e.preventDefault()
  addDraftTag()
  const term = $('term').value.trim(),
    all = editors(),
    savedAt = new Date().toISOString()
  const qs = all.map(box =>
    question(
      box.querySelector('.q-type').value,
      box.querySelector('.q-prompt').value.trim(),
      box.readAnswers(),
      box.querySelector('.q-note').value.trim(),
      box.photoData,
      box.questionEnabled,
      answerLines(box.querySelector('.q-distractors').value),
      savedQuestionCreationDate(box.isNewQuestion, box.sourceQuestion, savedAt)
    )
  )
  function fail (msg, box, selector) {
    $('formStatus').textContent = msg
    if (box) {
      selectEditor(box)
      box
        .querySelector(selector === '.q-type' ? '.q-type-search' : selector)
        .focus()
    } else $('term').focus()
  }
  if (!term) {
    fail('Вкажи слово.')
    return
  }
  if (updateDuplicate()) {
    $('term').focus()
    return
  }
  if (!qs.length) {
    fail('Додай хоча б одне запитання.')
    $('addQuestion').focus()
    return
  }
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i]
    if (all[i].photoBusy) {
      fail(`Запитання ${i + 1}: фото ще обробляється.`, all[i], '.q-type')
      return
    }
    if (q.type === 'photo' && !q.photo) {
      fail(`Запитання ${i + 1}: завантаж фото.`, all[i], '.q-type')
      return
    }
    if (q.type !== 'photo' && !q.prompt) {
      fail(`Запитання ${i + 1}: введи текст.`, all[i], '.q-prompt')
      return
    }
    if (explicitType(q.type) && !q.answers.length) {
      fail(
        `Запитання ${i + 1}: введи правильну відповідь.`,
        all[i],
        '.q-answers'
      )
      return
    }
    if (q.type === 'gap' && !q.prompt.includes('___')) {
      fail(`Запитання ${i + 1}: познач пропуск як ___.`, all[i], '.q-prompt')
      return
    }
    {
      const excluded = new Set(
        [term, ...answersFor({ term }, q)].map(optionKey)
      )
      q.distractors = q.distractors.filter(a => !excluded.has(optionKey(a)))
      if (q.distractors.length > 9) {
        fail(
          `Запитання ${i + 1}: максимум 9 неправильних варіантів.`,
          all[i],
          '.q-distractors'
        )
        return
      }
    }
  }
  const data = { term, questions: qs, tags: [...draftTags] }
  const next = editing
    ? words.map(w => (w.id === editing ? { ...w, ...data, createdAt: creationDate(w.createdAt) } : w))
    : [
        ...words,
        {
          id:
            globalThis.crypto?.randomUUID?.() ||
            Date.now().toString(36) + Math.random().toString(36).slice(2),
          createdAt: savedAt,
          ...data
        }
      ]
  if (!(await save(next))) {
    $('formStatus').textContent = 'Зміни не збережено; чернетку залишено.'
    return
  }
  words = next
  resetForm()
  render()
  $('formStatus').textContent = $('storageWarning').hidden
    ? 'Слово збережено.'
    : 'Слово додано лише до поточної сесії.'
  $('term').focus()
})
function showTab (name) {
  if (name !== 'settings') musicPreview = false
  for (const n of [
    'dictionary',
    'test',
    'history',
    'settings'
  ])
    $(n).hidden = n !== name
  window.dispatchEvent(new CustomEvent('trainer:tab', { detail: name }))
  if (name === 'history') renderHistory()
  else if (db) {
    renderDaily()
  }
  syncMusic()
}
$('viewHistory').addEventListener('click', () => showTab('history'))
$('retrySaveResult').addEventListener('click', savePendingResult)
function drawTypeFilters () {
  const previous = new Map(
    [...$('typeFilters').querySelectorAll('input')].map(x => [
      x.value,
      x.checked
    ])
  )
  const root = $('typeFilters')
  root.replaceChildren()
  for (const level of ['easy', 'hard']) {
    root.append(
      element(
        'p',
        level === 'easy' ? 'Легкі типи' : 'Складні типи',
        'difficulty-group'
      )
    )
    for (const [key, t] of Object.entries(TYPES)) {
      if (
        t.deleted ||
        (t.archived && !typeUsage(key)) ||
        difficultyOf(key) !== level
      )
        continue
      const l = element('label')
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.value = key
      input.checked = previous.get(key) ?? savedTypeSelection?.[key] ?? true
      input.addEventListener('change', () => {
        saveDifficultySettings()
        updateAvailability()
      })
      l.append(input, document.createTextNode(t.label))
      root.append(l)
    }
  }
}
function activeTypes () {
  return new Set(
    [...$('typeFilters').querySelectorAll('input:checked')].map(x => x.value)
  )
}
function difficultyOptionsAvailable (types = activeTypes()) {
  const levels = new Set([...types].map(difficultyOf))
  return {
    adaptive: levels.has('easy') && levels.has('hard'),
    auto: [...types].some(type => TYPES[type] && !TYPES[type].deleted)
  }
}
function syncDifficultyOptions () {
  const available = difficultyOptionsAvailable()
  const adaptive = $('adaptiveDifficulty'),
    auto = $('autoHard')
  adaptive.disabled = !available.adaptive
  adaptive.checked = available.adaptive && difficultyPreferences.adaptive
  auto.disabled = !available.auto
  auto.checked = available.auto && difficultyPreferences.auto
  $('adaptiveHint').textContent = available.adaptive
    ? 'Після двох останніх правильних відповідей — перевага складним типам; інакше — легким. Лише серед позначених типів.'
    : 'Недоступно: для адаптивної складності обери хоча б один легкий і один складний тип. Попередній вибір відновиться автоматично.'
  $('autoHardHint').textContent = available.auto
    ? 'Для будь-якого позначеного типу: 50% звичайний вибір, 25% схожі за написанням слова, 25% складання з частин. Кількість запитань не змінюється. Якщо бракує варіантів для схожих слів, використовується звичайний вибір.'
    : 'Недоступно: не обрано жодного типу запитань. Попередній вибір збережено.'
}
// Select a response mechanic only after selecting the original question.
function applyAutoMechanic (w, q) {
  if (!$('autoHard').checked || !difficultyOptionsAvailable().auto) return q
  const roll = Math.random()
  if (roll < 0.5) return q
  const mode = roll < 0.75 ? 'spelling' : 'tiles'
  if (
    mode === 'spelling' &&
    choiceOptions({ ...w, q: { ...q, autoMechanic: 'spelling' } }).length < 2
  )
    return q
  return { ...q, baseType: q.type, generated: true, autoMechanic: mode }
}
function eligibleWords (source = words) {
  const types = activeTypes()
  const now = new Date()
  const start = creationPeriodStart($('creationPeriod').value, now)
  const includeNewQuestions = $('includeNewQuestions').checked
  const includeOldQuestions = $('includeOldQuestions').checked
  const tags = [...$('tagFilters').querySelectorAll('input:checked')].map(
    x => x.value
  )
  return source
    .filter(w => !tags.length || tags.some(t => (w.tags || []).includes(t)))
    .map(w => ({
      ...w,
      questions: w.questions.filter(
        q => q.enabled !== false && types.has(q.type) &&
          questionInCreationPeriod(w, q, start, now.getTime(), includeNewQuestions, includeOldQuestions)
      )
    }))
    .filter(w => w.questions.length)
}
function requestedCount () {
  const field = $('testWordCount')
  if (field.validity.badInput) return 0
  if (!field.value) return 100
  const n = Number(field.value)
  return Number.isSafeInteger(n) && n >= 1 && n <= 100 ? n : 0
}
function syncCreationQuestionOptions() {
  const period = $('creationPeriod');
  const first = $('includeNewQuestions');
  const second = $('includeOldQuestions');
  first.disabled = period.value === 'all';
  second.disabled = first.disabled || !first.checked;
  if (second.disabled) second.checked = false;
}
function updateAvailability () {
  syncCreationQuestionOptions()
  updateDifficultyButtons()
  syncDifficultyOptions()
  const eligible = eligibleWords(),
    requested = requestedCount(),
    count = Math.min(eligible.length, requested)
  const total = eligible.reduce((n, w) => n + w.questions.length, 0)
  $('testAvailability').textContent = !requested
    ? 'Введи ціле число від 1 до 100 або залиш поле порожнім (100).'
    : eligible.length
    ? `Доступно слів: ${eligible.length} з ${
        words.length
      } · Запитань: ${total} · У тесті: ${count}${
        requested > eligible.length ? ' (усі доступні)' : ''
      }`
    : 'Немає слів з увімкненими запитаннями за вибраними фільтрами.'
  $('startTest').disabled = !count
  $('restartTest').disabled = !count
  for (const b of document.querySelectorAll('[data-count]'))
    b.setAttribute(
      'aria-pressed',
      String(requested > 0 && Number(b.dataset.count) === requested)
    )
}
$('testWordCount').addEventListener('input', updateAvailability)
for (const id of ['creationPeriod', 'includeNewQuestions', 'includeOldQuestions']) {
  $(id).addEventListener('input', syncCreationQuestionOptions)
  $(id).addEventListener('change', updateAvailability)
}
syncCreationQuestionOptions()
for (const b of document.querySelectorAll('[data-count]'))
  b.addEventListener('click', () => {
    $('testWordCount').value = b.dataset.count
    updateAvailability()
  })
for (const [id, value] of [
  ['clearTestTags', false],
  ['allTestTags', true]
])
  $(id).addEventListener('click', () => {
    for (const i of $('tagFilters').querySelectorAll('input[type=checkbox]'))
      i.checked = value
    updateAvailability()
  })
for (const [id, value] of [
  ['allTestTypes', true],
  ['noTestTypes', false]
])
  $(id).addEventListener('click', () => {
    for (const i of $('typeFilters').querySelectorAll('input'))
      i.checked = value
    saveDifficultySettings()
    updateAvailability()
  })
function updateDifficultyButtons () {
  const inputs = [...$('typeFilters').querySelectorAll('input')]
  for (const [id, level] of [
    ['allTestTypes', 'all'],
    ['easyTestTypes', 'easy'],
    ['hardTestTypes', 'hard'],
    ['noTestTypes', 'none']
  ])
    $(id).setAttribute(
      'aria-pressed',
      String(
        inputs.length > 0 &&
          inputs.every(
            i =>
              i.checked === (level === 'all' || level === difficultyOf(i.value))
          )
      )
    )
}
for (const [id, level] of [
  ['easyTestTypes', 'easy'],
  ['hardTestTypes', 'hard']
])
  $(id).addEventListener('click', () => {
    for (const i of $('typeFilters').querySelectorAll('input'))
      i.checked = difficultyOf(i.value) === level
    saveDifficultySettings()
    updateAvailability()
  })
const DIFFICULTY_SETTINGS = languageKey(
  'language-trainer-difficulty-settings-v1'
)
let savedTypeSelection = null
const difficultyPreferences = { auto: true, adaptive: false }
function delayValue () {
  return Math.max(
    1,
    Math.min(30, Math.round(Number($('delaySeconds').value) || 5))
  )
}
function saveDifficultySettings () {
  savedTypeSelection = Object.fromEntries(
    [...$('typeFilters').querySelectorAll('input')].map(i => [
      i.value,
      i.checked
    ])
  )
  try {
    localStorage.setItem(
      DIFFICULTY_SETTINGS,
      JSON.stringify({
        types: savedTypeSelection,
        auto: difficultyPreferences.auto,
        adaptive: difficultyPreferences.adaptive,
        delay: $('recallDelay').checked,
        seconds: delayValue()
      })
    )
  } catch {}
}
function restoreDifficultySettings () {
  try {
    const settings = JSON.parse(
      localStorage.getItem(DIFFICULTY_SETTINGS) || 'null'
    )
    if (settings) {
      if (settings.types && typeof settings.types === 'object')
        savedTypeSelection = settings.types
      difficultyPreferences.auto = settings.auto !== false
      difficultyPreferences.adaptive = !!settings.adaptive
      $('autoHard').checked = difficultyPreferences.auto
      $('adaptiveDifficulty').checked = difficultyPreferences.adaptive
      $('recallDelay').checked = !!settings.delay
      $('delaySeconds').value = Math.max(
        1,
        Math.min(30, Math.round(Number(settings.seconds) || 5))
      )
    }
  } catch {}
  $('delaySeconds').disabled = !$('recallDelay').checked
}
for (const id of [
  'autoHard',
  'adaptiveDifficulty',
  'recallDelay',
  'delaySeconds'
])
  $(id).addEventListener('change', () => {
    if (id === 'autoHard' && !$(id).disabled)
      difficultyPreferences.auto = $(id).checked
    if (id === 'adaptiveDifficulty' && !$(id).disabled)
      difficultyPreferences.adaptive = $(id).checked
    $('delaySeconds').value = delayValue()
    $('delaySeconds').disabled = !$('recallDelay').checked
    saveDifficultySettings()
    updateAvailability()
  })
restoreDifficultySettings()
function shuffled (arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function buildQueue (source = words) {
  const adaptive =
      $('adaptiveDifficulty').checked && difficultyOptionsAvailable().adaptive,
    latest = new Map()
  if (adaptive) {
    for (const r of [...testHistory]
      .filter(r => r.mode !== 'ai-c1')
      .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)))
      for (const a of [...(r.answers || [])].reverse()) {
        const key = optionKey(a.term),
          list = latest.get(key) || []
        if (list.length < 2) {
          list.push(a.ok)
          latest.set(key, list)
        }
      }
  }
  return shuffled(eligibleWords(source))
    .slice(0, requestedCount())
    .map(w => {
      let qs = w.questions
      if (adaptive) {
        const hits = latest.get(optionKey(w.term)) || [],
          level = hits.length === 2 && hits.every(Boolean) ? 'hard' : 'easy',
          preferred = qs.filter(q => questionDifficulty(q) === level)
        if (preferred.length) qs = preferred
      }
      return {
        id: w.id,
        term: w.term,
        tags: [...(w.tags || [])],
        q: applyAutoMechanic(w, qs[Math.floor(Math.random() * qs.length)])
      }
    })
}
function showPerfect (perfect) {
  const banner = $('perfectBanner'),
    layer = $('confettiLayer')
  banner.hidden = !perfect
  layer.replaceChildren()
  if (!perfect) return
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const colors = ['#58cc02', '#ffc800', '#1cb0f6', '#ff8c66', '#b98aff']
    for (let i = 0; i < 42; i++) {
      const piece = element('span', '', 'confetti-piece')
      piece.style.left = Math.random() * 100 + '%'
      piece.style.background = colors[i % colors.length]
      piece.style.setProperty('--fall', 1.2 + Math.random() * 0.9 + 's')
      piece.style.setProperty('--delay', Math.random() * 0.45 + 's')
      piece.style.setProperty('--drift', Math.random() * 100 - 50 + 'px')
      layer.append(piece)
    }
    setTimeout(() => layer.replaceChildren(), 2800)
  }
  playCelebration()
}
function start (source = words) {
  if (pendingResult) {
    if (
      !confirm(
        'Попередній результат не збережено. Почати новий тест і втратити цей результат?'
      )
    )
      return
    pendingResult = null
  }
  const next = buildQueue(source)
  if (!next.length) return
  roundAdaptive =
    $('adaptiveDifficulty').checked && difficultyOptionsAvailable().adaptive
  roundMusicMuted = false
  musicPreview = false
  primeCelebrationAudio()
  $('perfectBanner').hidden = true
  queue = next
  index = 0
  correct = 0
  errors = []
  roundAnswers = []
  startedAt = new Date().toISOString()
  startedTick = performance.now()
  $('testSetup').hidden = true
  $('testResult').hidden = true
  $('testRound').hidden = false
  showQuestion()
  syncMusic()
}
let delayTimer = null,
  delayReveal = null,
  roundMode = 'standard',
  tileParts = [],
  tileSelected = []
function cancelDelay () {
  if (delayTimer !== null) clearInterval(delayTimer)
  delayTimer = null
  delayReveal = null
  $('delayPanel').hidden = true
}
function revealNow () {
  if (delayReveal) delayReveal()
}
$('revealChoices').addEventListener('click', revealNow)
function beginDelay (reveal) {
  cancelDelay()
  if (!$('recallDelay').checked) {
    reveal()
    return
  }
  const total = delayValue(),
    deadline = performance.now() + total * 1000
  $('delayPanel').hidden = false
  $('delayProgress').max = total
  $('delayProgress').value = 0
  delayReveal = () => {
    cancelDelay()
    if (!checked && startedAt !== null) reveal()
  }
  const tick = () => {
    const left = Math.max(0, (deadline - performance.now()) / 1000)
    $('delayMessage').textContent =
      'Спробуй пригадати відповідь · ' + Math.ceil(left) + ' с'
    $('delayProgress').value = total - left
    if (left <= 0) revealNow()
  }
  tick()
  delayTimer = setInterval(tick, 100)
  $('revealChoices').focus()
}
function splitParts (text) {
  const chunks = []
  for (const token of normalize(text).match(/\s+|[^\s]+/gu) || []) {
    if (/^\s+$/.test(token)) {
      chunks.push(' ')
      continue
    }
    const chars = Array.from(token)
    let i = 0
    while (i < chars.length) {
      const remaining = chars.length - i,
        size = remaining <= trainingMechanics.tileMax ? remaining : randomTrainingCount(trainingMechanics.tileMin, trainingMechanics.tileMax)
      chunks.push(chars.slice(i, i + size).join(''))
      i += size
    }
  }
  if (chunks.length === 1 && Array.from(chunks[0]).length > 1)
    return Array.from(chunks[0])
  return chunks
}
function buildTiles (w) {
  const correct = splitParts(answersFor(w, w.q)[0]),
    extras = [],
    seen = new Set(correct)
  for (const candidate of trainingMechanics.tileExtras ? choiceOptions(w) : []) {
    if (answersFor(w, w.q).map(optionKey).includes(optionKey(candidate)))
      continue
    for (const part of shuffled(splitParts(candidate)))
      if (part.trim() && !seen.has(part)) {
        seen.add(part)
        extras.push(part)
        break
      }
    if (extras.length >= trainingMechanics.tileExtras) break
  }
  const fallback = /\p{Script=Cyrillic}/u.test(correct.join(''))
    ? ['ти', 'не', 'по', 'ся', 'ли', 'на']
    : w.q.type === 'to_de' || (!IS_EN && w.q.type !== 'to_en')
    ? ['en', 'er', 'be', 't', 's', 'ung']
    : ['ing', 'ed', 're', 'un', 's', 'ly']
  for (const ch of fallback) {
    if (extras.length >= trainingMechanics.tileExtras) break
    if (!seen.has(ch)) {
      seen.add(ch)
      extras.push(ch)
    }
  }
  // If the original candidates are exhausted, add other unique dictionary fragments.
  if (extras.length < trainingMechanics.tileExtras) {
    for (const word of shuffled(words)) {
      if (extras.length >= trainingMechanics.tileExtras) break
      for (const candidate of dictionaryCandidates(word, w.q.baseType || w.q.type)) {
        for (const part of shuffled(splitParts(candidate))) {
          if (extras.length >= trainingMechanics.tileExtras) break
          if (part.trim() && !seen.has(part)) { seen.add(part); extras.push(part) }
        }
      }
    }
  }
  // Single characters provide a bounded fallback when the dictionary is tiny.
  const alphabet = /\p{Script=Cyrillic}/u.test(correct.join(''))
    ? 'абвгдеєжзиіїйклмнопрстуфхцчшщьюя' : IS_EN ? 'abcdefghijklmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyzäöüß'
  for (const part of shuffled(Array.from(alphabet))) {
    if (extras.length >= trainingMechanics.tileExtras) break
    if (!seen.has(part)) { seen.add(part); extras.push(part) }
  }
  return shuffled([...correct, ...extras]).map((text, id) => ({ id, text }))
}
function tileLabel (text) {
  return text === ' ' ? '␣' : text
}
function renderTiles () {
  const built = $('tileBuilt'),
    bank = $('tileBank')
  built.replaceChildren()
  bank.replaceChildren()
  for (const id of tileSelected) {
    const part = tileParts.find(t => t.id === id)
    const b = makeButton(
      tileLabel(part.text),
      () => {
        if (checked) return
        tileSelected = tileSelected.filter(x => x !== id)
        renderTiles()
      },
      'tile-btn'
    )
    b.disabled = checked
    built.append(b)
  }
  if (!tileSelected.length)
    built.append(element('span', 'Склади відповідь тут…', 'muted'))
  for (const part of tileParts) {
    const b = makeButton(
      tileLabel(part.text),
      () => {
        if (checked || tileSelected.includes(part.id)) return
        tileSelected.push(part.id)
        renderTiles()
      },
      'tile-btn'
    )
    b.disabled = checked || tileSelected.includes(part.id)
    bank.append(b)
  }
  $('answer').value = tileSelected
    .map(id => tileParts.find(t => t.id === id).text)
    .join('')
  $('checkAnswer').disabled = checked || !$('answer').value.trim()
  $('clearTiles').disabled = checked
}
$('clearTiles').addEventListener('click', () => {
  if (!checked) {
    tileSelected = []
    renderTiles()
  }
})
function showQuestion () {
  cancelDelay()
  checked = false
  const w = queue[index],
    q = w.q
  roundMode = questionMechanic(q)
  $('progress').textContent = `Запитання ${index + 1} з ${queue.length}`
  $('testProgress').max = queue.length
  $('testProgress').value = index
  $('questionType').textContent =
    TYPES[q.type].label +
    ' · ' +
    questionDifficultyLabel(q) +
    (q.generated ? ' · Авто' : '')
  $('instruction').textContent = q.autoMechanic
    ? (TYPES[q.type].user || q.type === 'custom'
        ? TYPES[q.type].instruction + ' · '
        : '') +
      {
        spelling: 'Обери правильну відповідь серед схожих за написанням.',
        tiles: 'Склади правильну відповідь із частин.'
      }[q.autoMechanic]
    : choiceInstruction(q.type)
  $('prompt').textContent = q.prompt
  const photo = $('questionPhoto')
  photo.hidden = !q.photo
  if (photo.hidden) photo.removeAttribute('src')
  else photo.src = q.photo
  const input = $('answer'),
    choices = $('gapChoices')
  input.value = ''
  input.disabled = false
  input.hidden = true
  $('answerLabel').hidden = true
  choices.hidden = true
  choices.replaceChildren()
  $('tilePanel').hidden = true
  tileSelected = []
  tileParts = []
  $('gapShortage').hidden = true
  $('checkAnswer').hidden = false
  $('checkAnswer').disabled = true
  $('skipAnswer').hidden = false
  $('nextAnswer').hidden = true
  $('feedback').textContent = ''
  $('feedback').className = ''
  $('review').hidden = true
  $('review').replaceChildren()
  if (roundMode === 'tiles') {
    tileParts = buildTiles(w)
    beginDelay(() => {
      $('tilePanel').hidden = false
      renderTiles()
      $('tileBank').querySelector('button')?.focus()
    })
    return
  }
  const options = choiceOptions(w)
  beginDelay(() => {
    choices.hidden = false
    for (const [i, value] of options.entries()) {
      const button = makeButton(
        '',
        () => {
          if (checked) return
          input.value = value
          for (const b of choices.children)
            b.setAttribute('aria-pressed', String(b === button))
          $('checkAnswer').disabled = false
        },
        'gap-choice'
      )
      button.dataset.value = value
      button.setAttribute('aria-pressed', 'false')
      button.append(
        element('span', String(i + 1), 'choice-number'),
        element('span', value)
      )
      choices.append(button)
    }
    if (options.length < trainingMechanics.choiceMin) {
      $('gapShortage').textContent =
        'У словнику недостатньо відповідних унікальних відповідей.' +
        ' Доступно: ' +
        options.length +
        '.'
      $('gapShortage').hidden = false
    }
    choices.firstElementChild?.focus()
  })
}
function normalize (s) {
  return s.normalize('NFC').trim().replace(/\s+/g, ' ')
}
function check (skip = false) {
  if (checked) return
  const w = queue[index],
    q = w.q,
    answer = $('answer').value.trim(),
    accepted = answersFor(w, q)
  if (!skip && (!answer || $('checkAnswer').disabled)) return
  cancelDelay()
  checked = true
  if (roundMode === 'tiles' && !$('tilePanel').hidden) renderTiles()
  const ok = !skip && accepted.some(a => normalize(a) === normalize(answer))
  playAnswerSound(ok)
  if (ok) correct++
  else errors.push({ ...w, answer: skip ? '' : answer })
  roundAnswers.push({
    term: w.term,
    type: TYPES[q.type].label,
    prompt: q.prompt,
    answer: skip ? '' : answer,
    accepted: [...accepted],
    ok,
    note: q.note,
    difficulty: questionDifficulty(q),
    mechanic: roundMode,
    ...(q.photo ? { photo: q.photo } : {})
  })
  $('feedback').textContent =
    (ok
      ? 'Правильно!'
      : skip
      ? 'Без відповіді.'
      : 'Неправильно за записаними варіантами.') +
    '\n' +
    (accepted.length > 1 ? 'Допустимі відповіді: ' : 'Правильна відповідь: ') +
    accepted.join(' / ')
  $('feedback').className = ok ? 'good' : 'bad'
  $('review').append(element('strong', 'Слово: ' + w.term))
  if (q.prompt.includes('___') && (q.type === 'gap' || q.baseType === 'gap'))
    $('review').append(
      element(
        'p',
        q.prompt.replaceAll('___', () => accepted[0])
      )
    )
  if (q.note) {
    const n = element('p', q.note)
    n.style.whiteSpace = 'pre-wrap'
    $('review').append(n)
  }
  $('review').hidden = false
  $('testProgress').value = index + 1
  $('answer').disabled = true
  for (const button of $('gapChoices').children) {
    button.disabled = true
    if (accepted.some(a => normalize(a) === normalize(button.dataset.value)))
      button.classList.add('is-correct')
    else if (!skip && button.dataset.value === answer)
      button.classList.add('is-wrong')
  }
  $('checkAnswer').hidden = true
  $('skipAnswer').hidden = true
  $('nextAnswer').hidden = false
  $('nextAnswer').textContent =
    index === queue.length - 1 ? 'Показати результат' : 'Далі'
  $('nextAnswer').focus()
}
async function finish () {
  if (startedAt === null) return
  roundAdaptive = false
  syncMusic()
  cancelDelay()
  const answered = correct + errors.length
  const finishedAt = new Date().toISOString(),
    durationMs = Math.max(0, Math.round(performance.now() - startedTick))
  const record = {
    id:
      globalThis.crypto?.randomUUID?.() ||
      Date.now().toString(36) + Math.random().toString(36).slice(2),
    startedAt,
    finishedAt,
    durationMs,
    total: queue.length,
    answered,
    correct,
    answers: roundAnswers
  }
  startedAt = null
  delete $('resultSaveStatus').dataset.recordId
  $('resultMeta').textContent =
    dateText(record.startedAt) +
    ' · ' +
    durationText(durationMs) +
    ' · ' +
    accuracy(correct, answered)
  $('retrySaveResult').hidden = true
  $('resultSaveStatus').textContent = answered
    ? ''
    : 'Тест без відповідей не додається до історії.'
  let saving = null
  if (answered) {
    pendingResult = record
    saving = savePendingResult()
  }
  $('testRound').hidden = true
  $('testResult').hidden = false
  showPerfect(answered > 0 && answered === queue.length && correct === answered)
  $(
    'score'
  ).textContent = `Правильних відповідей: ${correct} з ${answered}. Пройдено: ${answered} з ${queue.length}.`
  $('mistakes').replaceChildren()
  $('retryMistakes').hidden = !errors.length
  updateAvailability()
  if (errors.length) {
    const title = element('h3', 'Слова для повторення'),
      ul = element('ul')
    for (const w of errors) {
      const li = element('li', '', 'error-item')
      li.append(
        element('strong', w.term + ' · ' + TYPES[w.q.type].label),
        element('p', w.q.prompt),
        element('p', 'Твоя відповідь: ' + (w.answer || '—'), 'bad'),
        element(
          'p',
          'Правильні відповіді: ' + answersFor(w, w.q).join(' / '),
          'good'
        )
      )
      if (w.q.type === 'photo' && w.q.photo)
        li.insertBefore(photoPreview(w.q), li.children[2])
      ul.append(li)
    }
    $('mistakes').append(title, ul)
  }
  if (saving) await saving
}
$('startTest').addEventListener('click', () => start())
$('restartTest').addEventListener('click', () => start())
$('retryMistakes').addEventListener('click', () => {
  const ids = new Set(errors.map(e => e.id))
  const source = words.filter(w => ids.has(w.id))
  if (eligibleWords(source).length) start(source)
  else alert('Немає доступних запитань для цих слів.')
})
$('backToSetup').addEventListener('click', () => {
  $('testResult').hidden = true
  $('testSetup').hidden = false
  updateAvailability()
})
$('answerForm').addEventListener('submit', e => {
  e.preventDefault()
  check()
})
$('skipAnswer').addEventListener('click', () => check(true))
$('nextAnswer').addEventListener('click', () => {
  if (!checked) return
  index++
  if (index === queue.length) finish()
  else showQuestion()
})
$('stopTest').addEventListener('click', finish)

// Analytics are derived from saved vocabulary attempts; no database migration is needed.
function learningData () {
  const map = new Map(),
    tagsByTerm = new Map()
  for (const w of words) {
    const k = normalize(w.term)
    const tags = tagsByTerm.get(k) || new Set()
    for (const t of w.tags || []) tags.add(t)
    tagsByTerm.set(k, tags)
  }
  const records = testHistory
    .filter(
      r => r.mode !== 'ai-c1' && Number.isFinite(Date.parse(r.finishedAt))
    )
    .sort((a, b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt))
  for (const r of records) {
    for (const a of r.answers || []) {
      if (typeof a.term !== 'string' || !a.term.trim()) continue
      const key = normalize(a.term)
      let w = map.get(key)
      if (!w) {
        w = {
          term: key,
          first: r.finishedAt,
          last: r.finishedAt,
          right: 0,
          total: 0,
          attempts: [],
          tags: [...(tagsByTerm.get(key) || [])]
        }
        map.set(key, w)
      }
      w.last = r.finishedAt
      w.total++
      w.attempts.push({ date: r.finishedAt, a })
      if (a.ok) w.right++
    }
  }
  return { items: [...map.values()] }
}
function renderLearnedList (data = learningData()) {
  const q = $('learnedSearch').value.trim().toLocaleLowerCase()
  const mode = $('learnedSort').value
  const filtered = data.items.filter(
    w => !q || [w.term, ...w.tags].some(t => t.toLocaleLowerCase().includes(q))
  )
  const cmp = {
    recent: (a, b) => Date.parse(b.last) - Date.parse(a.last),
    first: (a, b) => Date.parse(b.first) - Date.parse(a.first),
    az: (a, b) => a.term.localeCompare(b.term),
    accuracy: (a, b) => a.right / a.total - b.right / b.total,
    attempts: (a, b) => b.total - a.total,
    correct: (a, b) => b.right - a.right,
    errors: (a, b) => (b.total - b.right) - (a.total - a.right)
  }
  const byAttempts = (a, b) => cmp.attempts(a, b) || a.term.localeCompare(b.term)
  const ranks = new Map([...data.items].sort(byAttempts).map((w, i) => [w, i + 1]))
  filtered.sort((a, b) => (cmp[mode] || cmp.attempts)(a, b) || a.term.localeCompare(b.term))
  $('learnedCount').textContent = `(${filtered.length}${
    q ? ' / ' + data.items.length : ''
  })`
  $('learnedEmpty').textContent = q
    ? 'Нічого не знайдено.'
    : 'Поки що немає відповідей. Пройди тест, щоб почати.'
  $('learnedEmpty').hidden = !!filtered.length
  $('learnedTableWrap').hidden = !filtered.length
  const body = $('learnedRows')
  body.replaceChildren()
  for (const w of filtered) {
    const row = element('tr'),
      term = element('td')
    term.append(element('strong', `${ranks.get(w)}. ${w.term}`))
    if (w.tags.length) {
      const tags = element('div', '', 'learned-tags')
      for (const t of w.tags) tags.append(element('span', t, 'badge'))
      term.append(tags)
    }
    row.append(term)
    for (const [v, c] of [
      [dateText(w.first), ''],
      [dateText(w.last), ''],
      [String(w.total), ''],
      [String(w.right), 'good'],
      [String(w.total - w.right), 'bad'],
      [accuracy(w.right, w.total), 'history-percent']
    ])
      row.append(element('td', v, c))
    const cell = element('td', '', 'learned-detail'),
      details = element('details'),
      content = element('div')
    details.append(element('summary', 'Історія'), content)
    details.addEventListener('toggle', () => {
      if (!details.open || content.childElementCount) return
      for (const { date, a } of [...w.attempts].reverse()) {
        const item = element('div', '', 'history-answer')
        item.append(
          element(
            'strong',
            dateText(date) + ' · ' + (a.ok ? 'Правильно' : 'Помилка'),
            a.ok ? 'good' : 'bad'
          ),
          element('p', a.type || ''),
          element('p', a.prompt || '')
        )
        if (a.photo) item.append(photoPreview({ photo: a.photo }))
        item.append(
          element('p', 'Твоя відповідь: ' + (a.answer || '—')),
          element('p', 'Допустимі: ' + (a.accepted || []).join(' / '))
        )
        if (a.note) item.append(element('p', a.note, 'muted'))
        content.append(item)
      }
    })
    cell.append(details)
    row.append(cell)
    body.append(row)
  }
}
$('learnedSearch').addEventListener('input', () => renderLearnedList())
$('learnedSort').addEventListener('change', () => renderLearnedList())
// Short original offline sound cues, not audio assets from Duolingo.

const WORKSPACE_KEY = languageKey('language-trainer-workspace-v1')
const TAB_NAMES = [
  'dictionary',
  'test',
  'history',
  'settings'
]
function currentTab () {
  return TAB_NAMES.find(n => !$(n).hidden) || 'dictionary'
}
function saveWorkspace () {
  try {
    localStorage.setItem(
      WORKSPACE_KEY,
      JSON.stringify({
        count: $('testWordCount').value,
        creationPeriod: $('creationPeriod').value,
        includeNewQuestions: $('includeNewQuestions').checked,
        includeOldQuestions: $('creationPeriod').value !== 'all' && $('includeNewQuestions').checked && $('includeOldQuestions').checked,
        tags: [...$('tagFilters').querySelectorAll('input:checked')].map(
          i => i.value
        ),
        dictionaryTag: $('dictionaryTag').value,
        dictionarySearch: $('dictionarySearch').value,
        wordRankingSort: $('learnedSort').value,
        learnedSearch: $('learnedSearch').value
      })
    )
  } catch {}
}
function restoreWorkspace () {
  try {
    const p = JSON.parse(localStorage.getItem(WORKSPACE_KEY) || 'null')
    if (!p) return
    if (
      typeof p.count === 'string' &&
      (p.count === '' ||
        (/^\d+$/.test(p.count) &&
          Number(p.count) >= 1 &&
          Number(p.count) <= 100))
    )
      $('testWordCount').value = p.count
    if (['all', 'today', 'week', 'month'].includes(p.creationPeriod))
      $('creationPeriod').value = p.creationPeriod
    $('includeNewQuestions').checked = p.includeNewQuestions === true
    $('includeOldQuestions').checked = $('creationPeriod').value !== 'all' && $('includeNewQuestions').checked && p.includeOldQuestions === true
    const tags = new Set(Array.isArray(p.tags) ? p.tags : [])
    for (const i of $('tagFilters').querySelectorAll('input'))
      i.checked = tags.has(i.value)
    for (const id of ['dictionaryTag', 'learnedSort']) {
      const value = id === 'learnedSort' ? p.wordRankingSort : p[id]
      if ([...$(id).options].some(o => o.value === value)) $(id).value = value
    }
    for (const id of ['dictionarySearch', 'learnedSearch'])
      if (typeof p[id] === 'string') $(id).value = p[id]
  } catch {}
  render()
}
let switchingLanguage = false
function hasDraft () {
  return (
    editing !== null ||
    !!(
      $('term').value.trim() ||
      $('tagInput').value.trim() ||
      draftTags.length ||
      editors().some(
        b =>
          b.photoData ||
          b.photoBusy ||
          ['.q-prompt', '.q-answers', '.q-note', '.q-distractors'].some(sel =>
            b.querySelector(sel).value.trim()
          )
      )
    )
  )
}
async function switchLanguage (target) {
  if (target === LANGUAGE || writeBusy || switchingLanguage)
    return
  if (editors().some(b => b.photoBusy)) {
    alert('Фото ще обробляється. Спробуй після завершення.')
    return
  }
  if (
    hasDraft() &&
    !confirm(
      'У редакторі є незбережені зміни або відкрите слово. Перемкнути мову без збереження чернетки?'
    )
  )
    return
  if (
    startedAt !== null &&
    !confirm(
      'Завершити поточний тест, зберегти вже перевірені відповіді та перемкнути мову?'
    )
  )
    return
  switchingLanguage = true
  try {
    if (startedAt !== null) await finish()
    if (pendingResult) {
      alert(
        'Результат тесту ще не збережено. Спочатку повтори збереження результату.'
      )
      showTab('test')
      return
    }
    saveWorkspace()
    try {
      localStorage.setItem(LANGUAGE_KEY, target)
    } catch {}
    try {
      sessionStorage.setItem('language-trainer-switch-tab', currentTab())
    } catch {}
    // Reinitialize all runtime state on the same document URL, with no cross-language objects or timers.
    history.replaceState(null, '', '#' + target)
    location.reload()
  } catch (err) {
    alert('Не вдалося перемкнути мову: ' + err.message)
  } finally {
    switchingLanguage = false
  }
}
$('languageDE').addEventListener('click', () => switchLanguage('de'))
$('languageEN').addEventListener('click', () => switchLanguage('en'))
function saveWorkspaceOnChange (e) {
  if (
    e.target.closest(
      '#testSetup,#dictionarySearch,#dictionaryTag,#learnedSearch,#learnedSort'
    )
  )
    saveWorkspace()
}
document.addEventListener('change', saveWorkspaceOnChange)
document.addEventListener('input', saveWorkspaceOnChange)
document.addEventListener('click', e => {
  if (
    e.target.closest(
      '[data-count],#clearTestTags,#allTestTags,#clearDictionarySearch'
    )
  )
    saveWorkspace()
})

// Import only dictionary export v1. Keep the existing words and type settings.
function prepareDictionaryImport (data, currentWords, currentTypes, language) {
  const importedAt = new Date().toISOString()
  const fail = message => { throw new Error(message) }
  const text = value => typeof value === 'string' && value.trim().length > 0
  const strings = value => Array.isArray(value) && value.every(text)
  if (!data || data.format !== 'language-trainer-dictionary' || data.version !== 1 ||
      !Array.isArray(data.words) || !Array.isArray(data.types))
    fail('Потрібен JSON-файл експорту словника версії 1.')
  if (data.language !== language)
    fail('Мова файлу не відповідає активному словнику (DE / EN).')

  const next = [...currentWords]
  const terms = new Set(currentWords.map(w => optionKey(w.term)))
  const ids = new Set(currentWords.map(w => w.id))
  const newTypes = Object.create(null)
  let skipped = 0

  for (const w of data.words) {
    if (!w || !text(w.id) || !text(w.term)) fail('Некоректне слово або ID.')
    const term = w.term.trim()
    const key = optionKey(term)
    if (terms.has(key)) { skipped++; continue }
    if (ids.has(w.id)) fail(`ID слова «${term}» вже зайнятий іншим словом.`)
    if (!strings(w.tags) || !Array.isArray(w.questions))
      fail(`Некоректні теги або запитання слова «${term}».`)

    for (const q of w.questions) {
      if (!q || !text(q.type) || typeof q.prompt !== 'string' ||
          !strings(q.answers) || typeof q.note !== 'string' ||
          typeof q.enabled !== 'boolean' || !strings(q.distractors) ||
          q.distractors.length > 9)
        fail(`Некоректне запитання слова «${term}».`)
      if (q.type === 'photo' ? !validPhoto(q.photo) : !q.prompt.trim())
        fail(`Відсутній текст або фото запитання слова «${term}».`)
      if (q.type === 'gap' && !q.prompt.includes('___'))
        fail(`У запитанні слова «${term}» відсутній пропуск ___.`)

      if (!Object.hasOwn(currentTypes, q.type) && !Object.hasOwn(newTypes, q.type)) {
        const matches = data.types.filter(t => t?.id === q.type)
        const t = matches[0]
        if (!/^user-[a-z0-9-]+$/.test(q.type) || matches.length !== 1 ||
            !text(t?.label) || typeof t.instruction !== 'string' || t.deleted ||
            !['easy', 'hard'].includes(t.difficulty))
          fail(`Невідомий або непідтримуваний тип «${q.type}» у слові «${term}».`)
        newTypes[q.type] = {
          label: t.label, instruction: t.instruction,
          placeholder: 'Введи запитання…', user: true,
          archived: !!t.archived, deleted: false, difficulty: t.difficulty
        }
      }
      const type = Object.hasOwn(currentTypes, q.type) ? currentTypes[q.type] : newTypes[q.type]
      if (type.deleted) fail(`Тип «${q.type}» видалено в поточному словнику.`)
      if ((type.user || ['custom', 'to_en', 'to_de', 'to_uk'].includes(q.type)) && !q.answers.length)
        fail(`Для типу «${q.type}» потрібна явна відповідь у слові «${term}».`)
    }
    // Retain every exported field; do not rebuild or discard questions.
    next.push({ ...w, term,
      createdAt: importedCreationDate(w.createdAt, importedAt),
      questions: w.questions.map(q => ({ ...q,
        createdAt: importedCreationDate(q.createdAt, importedAt)
      }))
    })
    terms.add(key)
    ids.add(w.id)
  }
  return { next, newTypes, skipped, added: next.length - currentWords.length }
}

const dictionaryImportButton = $('importDictionary')
const dictionaryImportFile = $('dictionaryImportFile')
let dictionaryImportBusy = false
if (dictionaryImportButton && dictionaryImportFile) {
  dictionaryImportButton.addEventListener('click', () => {
    if (!dictionaryImportBusy) dictionaryImportFile.click()
  })
  dictionaryImportFile.addEventListener('change', async () => {
    const file = dictionaryImportFile.files[0]
    dictionaryImportFile.value = ''
    if (!file || dictionaryImportBusy) return
    dictionaryImportBusy = true
    dictionaryImportButton.disabled = true
    let committed = false
    const addedTypeIds = []
    try {
      const data = JSON.parse(await file.text())
      if (!db || !$('storageStatus').hidden || document.querySelector('main').inert ||
          writeBusy || switchingLanguage || startedAt !== null || pendingResult)
        throw new Error('Дочекайся завантаження словника та завершення поточного тесту.')
      if (hasDraft()) throw new Error('Спочатку збережи або скасуй редагування слова.')
      const result = prepareDictionaryImport(data, words, TYPES, LANGUAGE)
      if (!result.added) {
        alert(`Нових слів немає. Пропущено: ${result.skipped}.`)
        return
      }
      if (!confirm(`Додати слів: ${result.added}. Пропустити дублікати: ${result.skipped}. ` +
          `Нових типів: ${Object.keys(result.newTypes).length}. Наявні записи не замінюються.`)) return
      for (const [id, type] of Object.entries(result.newTypes)) {
        TYPES[id] = type
        addedTypeIds.push(id)
      }
      if (!(await save(result.next))) throw new Error('Не вдалося записати словник.')
      committed = true
      words = result.next
      refreshTypes()
      alert(`Імпортовано: ${result.added}. Пропущено: ${result.skipped}.`)
    } catch (error) {
      if (!committed) {
        for (const id of addedTypeIds) delete TYPES[id]
        alert(`Імпорт не виконано. ${error?.message || 'Невідома помилка.'}`)
      } else {
        alert('Дані збережено, але не вдалося оновити інтерфейс. Перезавантаж сторінку.')
      }
    } finally {
      dictionaryImportBusy = false
      dictionaryImportButton.disabled = false
    }
  })
}

// Full backup import bridge: prevent the legacy in-memory dictionary from
// overwriting restored data before the page reloads.
window.languageTrainerBeginBackupRestore = function () {
  if (!db || !$('storageStatus').hidden || document.querySelector('main').inert ||
      writeBusy || switchingLanguage || startedAt !== null || pendingResult)
    throw new Error('Спочатку заверши тест і збережи його результат.');
  if (typeof eventSaving !== 'undefined' && eventSaving)
    throw new Error('Спочатку дочекайся завершення запису.');
  if (hasDraft()) throw new Error('Спочатку збережи або скасуй чернетку слова.');
  setWriteBusy(true);
  // main.js saves the old DOM preferences on pagehide; suppress that write
  // during restoration so it cannot overwrite newly imported preferences.
  window.removeEventListener('pagehide', saveWorkspace);
  return { schemaVersion: DB_VERSION, release: () => {
    window.addEventListener('pagehide', saveWorkspace);
    setWriteBusy(false);
  } };
};

'use strict'
const { uiText, uiLocale } = window.languageTrainerI18n
const $ = id => document.getElementById(id)
const { STUDY_LANGUAGE_KEY: LANGUAGE_KEY, readStudyLanguage, studyStorageKey, STUDY_DATABASES } = window.languageTrainerStudy
const LANGUAGE = readStudyLanguage(location.hash),
  IS_EN = LANGUAGE === 'en'
const languageKey = key => studyStorageKey(key, LANGUAGE)
const KEY = 'language-trainer-words-v1'
$('languageDE').setAttribute('aria-pressed', String(!IS_EN))
$('languageEN').setAttribute('aria-pressed', String(IS_EN))
$('languageName').textContent = IS_EN ? uiText("English") : uiText("German")
$('answer').lang = LANGUAGE
document.title = uiText("Language Trainer ·") + " " + LANGUAGE.toUpperCase()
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
const TYPES = window.languageTrainerQuestionTypes.getQuestionTypes(IS_EN)
const { questionComponents, combinedPrompt, questionParts, questionPhotos } = window.languageTrainerQuestionTypes
const hasType = (q, type) => questionComponents(q).includes(type)
const questionLabel = q => questionComponents(q).map(type => TYPES[type].label).join(' + ')
const isHiddenQuestion = q => questionComponents(q).some(type => hiddenQuestionTypes.has(type))
const difficultyOf = type => TYPES[type]?.difficulty || 'easy'
const questionMechanic = q => q.autoMechanic || 'standard'
const questionDifficulty = q => (q.generated ? 'hard' : difficultyOf(q.type))
const questionDifficultyLabel = q =>
  questionDifficulty(q) === 'hard' ? uiText("Hard") : uiText("Easy")
const hiddenQuestionTypes = new Set()
function normalizeHiddenTypes(ids) {
  const hidden = [...new Set(Array.isArray(ids) ? ids.filter(id => Object.hasOwn(TYPES, id)) : [])]
  // Keep at least one visible question type for existing preferences.
  return hidden.length === Object.keys(TYPES).length ? hidden.slice(1) : hidden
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
// Grammatical instructions belong to a question, not to the dictionary term.
function answerFormPresets () {
  const common = [
    ['', 'No hint', ''],
    ['infinitive', 'Infinitive', 'in the infinitive'],
    ['custom', 'Custom hint…', ''],
    ['singular', 'Singular', 'in the singular'],
    ['plural', 'Plural', 'in the plural'],
    ['with-article', 'With an article', 'with an article'],
    ['without-article', 'Without an article', 'without an article'],
    ['comparative', 'Comparative', 'in the comparative'],
    ['superlative', 'Superlative', 'in the superlative']
  ]
  const specific = IS_EN ? [
    ['bare-noun', 'No article', 'without an article'],
    ['bare-plural', 'Plural without an article', 'in the plural, without an article'],
    ['bare-infinitive', 'Infinitive without to', 'in the infinitive without to'],
    ['to-infinitive', 'Infinitive with to', 'in the infinitive with to'],
    ['past-simple', 'Past Simple', 'in the Past Simple'],
    ['past-participle', 'Past participle', 'as a past participle'],
    ['ing-form', '-ing form', 'in the -ing form'],
    ['third-person', 'Third-person singular', 'in the third-person singular']
  ] : [
    ['present', 'Present tense', 'in the present tense'],
    ['preterite', 'Preterite', 'in the preterite'],
    ['perfect', 'Perfect tense', 'in the perfect tense'],
    ['participle', 'Past participle (Partizip II)', 'as a past participle (Partizip II)'],
    ['nominative', 'Nominative', 'in the nominative'],
    ['accusative', 'Accusative', 'in the accusative'],
    ['dative', 'Dative', 'in the dative'],
    ['genitive', 'Genitive', 'in the genitive']
  ]
  return [...common.slice(0, 3), ...specific, ...common.slice(3)]
}
function cleanAnswerForm (preset, hint) {
  if (!preset || !answerFormPresets().some(option => option[0] === preset)) return {}
  if (preset === 'custom' && (typeof hint !== 'string' || !hint.trim())) return {}
  return {
    answerFormPreset: preset,
    ...(preset === 'custom' && typeof hint === 'string' && hint.trim()
      ? { answerHint: hint.trim().slice(0, 180) } : {})
  }
}
function allowsOptionalTo (q) {
  return IS_EN && q?.answerFormPreset === 'infinitive' &&
    !hasType(q, 'gap') && ['definition', 'photo'].includes(q.type)
}
function answerFormText (q) {
  const { answerFormPreset: preset, answerHint } = cleanAnswerForm(q?.answerFormPreset, q?.answerHint)
  if (preset === 'custom') return answerHint || ''
  if (allowsOptionalTo(q)) return 'in the infinitive (with or without to)'
  return answerFormPresets().find(option => option[0] === preset)?.[2] || ''
}
function optionalToMatch (q, expected, given) {
  if (!allowsOptionalTo(q) || typeof expected !== 'string' || typeof given !== 'string') return false
  const full = normalize(expected), input = normalize(given), prefix = /^to /i
  const expectedHasTo = prefix.test(full), givenHasTo = prefix.test(input)
  if (expectedHasTo === givenHasTo) return false
  const bare = (expectedHasTo ? full : input).slice(3)
  return !!bare && !prefix.test(bare) && bare === (expectedHasTo ? input : full)
}
// Only the explicitly selected English noun preset changes written grading.
function requiresBareNoun (q) {
  return IS_EN && ['bare-noun', 'bare-plural'].includes(q?.answerFormPreset)
}
function bareNounResult (accepted, marked, answer) {
  const article = /^(?:a|an|the) /i
  const bare = value => normalize(value).replace(article, '')
  const input = normalize(answer)
  if (!input || article.test(input)) return 'wrong'
  if (typeof accepted[0] === 'string' && bare(accepted[0]) === input) return 'primary'
  const matching = accepted.slice(1).filter(value => typeof value === 'string' && bare(value) === input)
  if (matching.some(value => isCorrectAlternative(accepted, marked, value))) return 'marked'
  return matching.length ? 'alternative' : 'wrong'
}
function showAnswerFormHint (q) {
  let hint = $('ltAnswerFormHint')
  if (!hint) {
    hint = element('p', '', 'badge lt-answer-form-hint')
    hint.id = 'ltAnswerFormHint'
    $('answerForm').before(hint)
  }
  const text = answerFormText(q)
  hint.textContent = text ? uiText("Answer: {0}", q?.answerFormPreset === 'custom' ? text : uiText(text)) : ''
  hint.toggleAttribute('data-written-only', requiresBareNoun(q))
  hint.hidden = !text
}
function question (
  type,
  prompt,
  answers = [],
  note = '',
  photo = '',
  enabled = true,
  distractors = [],
  createdAt = null,
  extraInfo = '',
  correctAlternatives = [],
  formSpec = {}
) {
  const marked = markedAlternatives(answers, correctAlternatives)
  return {
    type,
    prompt,
    answers,
    ...cleanAnswerForm(formSpec?.answerFormPreset, formSpec?.answerHint),
    ...(marked.length ? { correctAlternatives: marked } : {}),
    note,
    ...(typeof extraInfo === 'string' && extraInfo.trim() ? { extraInfo: extraInfo.trim() } : {}),
    enabled: enabled !== false,
    ...(Array.isArray(formSpec.components) && formSpec.components.length ? { components: formSpec.components.map(part => ({ ...part })) } : {}),
    ...(formSpec.secondaryType ? { secondaryType: formSpec.secondaryType, secondaryPrompt: formSpec.secondaryPrompt || '' } : {}),
    ...((type === 'photo' || formSpec.secondaryType === 'photo') && validPhoto(photo) ? { photo } : {}),
    distractors: uniqueOptions(distractors),
    createdAt: creationDate(createdAt)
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
  queue = [],
  index = 0,
  correct = 0,
  errors = [],
  checked = false
const ENRICH_KEY = KEY + '-questions-v2'
function migrateRemovedQuestion (q, term) {
  if (!q) return q
  return window.languageTrainerQuestionTypes.migrateStoredWords([{ term, questions: [q] }]).words[0].questions[0]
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
        q.createdAt,
        q.extraInfo,
        q.correctAlternatives,
        q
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
  return migrateWordExtraInfo({
    id: w.id,
    term: w.term,
    questions: qs,
    ...(Array.isArray(w.medals) ? {medals:w.medals} : {}),
    ...(typeof w.extraInfo === 'string' ? { extraInfo: w.extraInfo } : {}),
    ...(typeof w.partOfSpeech === 'string' ? { partOfSpeech: cleanPartOfSpeech(w.partOfSpeech) } : {}),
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
  })
}
// Move old question notes to the word once, retaining the original blocks and
// all other fields. History is deliberately not rewritten.
function migrateWordExtraInfo (w) {
  if (!w.questions.some(q => typeof q.extraInfo === 'string')) return w
  const blocks = [w.extraInfo, ...w.questions.map(q => q.extraInfo)]
    .filter(value => typeof value === 'string' && value.trim())
    .map(value => value.trim().replace(/\r\n?/g, '\n'))
  return {
    ...w,
    extraInfo: [...new Set(blocks)].join('\n'),
    questions: w.questions.map(q => {
      if (typeof q.extraInfo !== 'string') return q
      const { extraInfo, ...rest } = q
      return rest
    })
  }
}
// IndexedDB is the source of truth. New workspaces start empty.
const DB_NAME = STUDY_DATABASES[LANGUAGE],
  DB_VERSION = 1
let db = null,
  testHistory = [],
  writeBusy = false,
  startedAt = null,
  startedTick = 0,
  roundAnswers = []
// The live round uses a local checkpoint; only finalized attempts enter history.
const aiProgress = window.languageTrainerAIProgress
const savedTests = window.languageTrainerSavedTests
const libraryService = window.languageTrainerTestLibrary
const mistakeService = window.languageTrainerMistakes
let testLibrary = []
let aiSession = null,
  pausedAI = null,
  attemptId = null,
  elapsedBeforeRound = 0,
  selectedTab = 'dictionary',
  roundDelaySeconds = 0,
  fullAttempt = true
function openDatabase () {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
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
          uiText("The database was updated in another tab. Reload the page.")
        $('storageWarning').hidden = false
        document.querySelector('main').inert = true
      }
      resolve(d)
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () =>
      reject(new Error(uiText("Close other tabs of this site and reload the page.")))
  })
}
function dbOperation (store, mode, operation) {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(store, mode)
      const req = operation(tx.objectStore(store))
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () =>
        reject(tx.error || req.error || new Error(uiText("Transaction cancelled.")))
      tx.onerror = () => reject(tx.error || req.error)
    } catch (err) {
      reject(err)
    }
  })
}
function writeDictionary (next = words) {
  return dbOperation('dictionary', 'readwrite', store =>
    store.put({ words: next }, 'current')
  )
}
async function initializeStorage () {
  db = await openDatabase()
  const state = await dbOperation('dictionary', 'readonly', store =>
    store.get('current')
  )
  if (state !== undefined) {
    const migrated = window.languageTrainerQuestionTypes.migrateStoredWords(state.words)
    if (Array.isArray(state.types)) {
      let hasVisibility = false
      try {
        const prefs = JSON.parse(localStorage.getItem(DIFFICULTY_SETTINGS) || 'null')
        hasVisibility = !!prefs && Object.hasOwn(prefs, 'hiddenTypes')
      } catch {}
      if (!hasVisibility) {
        for (const id of normalizeHiddenTypes(state.types.filter(t => t?.archived || t?.deleted).map(t => t.id))) hiddenQuestionTypes.add(id)
        if (hiddenQuestionTypes.size) saveDifficultySettings()
      }
    }
    words = migrated.words.map(migrateWordExtraInfo)
    const infoMoved = words.some((word, i) => word !== migrated.words[i])
    if (migrated.changed || infoMoved || Object.hasOwn(state, 'types')) await writeDictionary()
    if (migrated.changed) {
      $('storageWarning').textContent = uiText("Old question types were removed. Migrated questions are kept as inactive context.")
      $('storageWarning').hidden = false
    }
  } else {
    words = []
    await writeDictionary()
  }
  testHistory = await dbOperation('testHistory', 'readonly', store =>
    store.getAll()
  )
  loadPausedAI()
  await refreshTestLibrary()
  $('storageStatus').hidden = true
}
function storageFailure (err) {
  $('storageWarning').textContent =
    err?.name === 'QuotaExceededError'
      ? uiText("Storage is full. Changes were not saved.")
      : uiText("Could not save data in IndexedDB. Changes were not saved.") + " " +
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
    ? uiText("{0} h {1} min {2} s", h, m, s)
    : uiText("{0} min {1} s", m, String(s).padStart(2, '0'))
}
function dateText (date) {
  return new Date(date).toLocaleString(uiLocale, {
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
    r => savedTests.isHistoryAttempt(r) && localDay(r.finishedAt) === day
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
  $('dailyDate').textContent = now.toLocaleDateString(uiLocale, {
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
        ? uiText("Goal reached!")
        : uiText("Goal exceeded: +{0}", data.words - goal)
      : uiText("Remaining: {0}", goal - data.words)
  const days = []
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)
    const key = localDay(date)
    const words = dayStats(key).words
    const level = words === 0 ? 0 : words < goal * 0.4 ? 1
      : words < goal * 0.7 ? 2 : words < goal ? 3 : words === goal ? 4 : 5
    days.push({ date, key, words, level })
  }
  const chart = $('weekChart')
  if (!chart) return
  // React mounts the existing sidebar once; the legacy controller owns its DOM.
  // Enhance the existing chart in place, without depending on JSX formatting.
  const { detail, summary } = ensureMonthlyActivity(chart)
  const offset = (days[0].date.getDay() + 6) % 7
  const weeks = Math.ceil((offset + days.length) / 7)
  const focusedKey = chart.contains(document.activeElement)
    ? document.activeElement.dataset.day : null
  let selected = days.findIndex(d => d.key === (focusedKey || chart.dataset.selectedDay))
  if (selected < 0) selected = days.length - 1
  chart.replaceChildren()
  chart.style.setProperty('--lt-month-weeks', String(weeks))
  summary.textContent = uiText("{0} / 30 active days", days.filter(d => d.words > 0).length)
  const cells = []
  const describe = d => {
    const date = d.date.toLocaleDateString(uiLocale, { day: 'numeric', month: 'long' })
    const status = d.words > goal ? " " + uiText("· Goal +{0}!", d.words - goal)
      : d.words === goal ? " " + uiText("· Goal reached!") : ''
    return uiText("{0} · Words: {1}{2}", date, d.words, status)
  }
  function showDay (i) {
    const d = days[i]
    detail.textContent = describe(d)
    detail.dataset.level = String(d.level)
  }
  function selectDay (i) {
    selected = i
    chart.dataset.selectedDay = days[i].key
    cells.forEach((cell, j) => {
      cell.tabIndex = j === i ? 0 : -1
      cell.setAttribute('aria-pressed', String(j === i))
    })
    showDay(i)
  }
  for (const label of [uiText("Mon"), uiText("Tue"), uiText("Wed"), uiText("Thu"), uiText("Fri"), uiText("Sat"), uiText("Sun")]) {
    const node = element('span', label, 'lt-month-weekday')
    node.setAttribute('aria-hidden', 'true')
    chart.append(node)
  }
  for (let i = 0; i < weeks * 7; i++) {
    const d = days[i - offset]
    if (!d) {
      const blank = element('span', '', 'lt-month-blank')
      blank.setAttribute('aria-hidden', 'true')
      chart.append(blank)
      continue
    }
    const dayIndex = i - offset
    const cell = element('button', '', 'lt-month-cell')
    cell.type = 'button'
    cell.dataset.level = String(d.level)
    cell.dataset.day = d.key
    cell.setAttribute('aria-label', describe(d) + (d.key === today ? " " + uiText("· Today") : ''))
    if (d.key === today) cell.setAttribute('aria-current', 'date')
    cell.addEventListener('pointerenter', () => showDay(dayIndex))
    cell.addEventListener('pointerleave', () => showDay(selected))
    cell.addEventListener('focus', () => selectDay(dayIndex))
    cell.addEventListener('click', () => selectDay(dayIndex))
    cell.addEventListener('keydown', e => {
      const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key]
      if (step === undefined && e.key !== 'Home' && e.key !== 'End') return
      e.preventDefault()
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? days.length - 1 : dayIndex + step
      if (next >= 0 && next < cells.length) cells[next].focus()
    })
    cells.push(cell)
    chart.append(cell)
  }
  selectDay(selected)
  if (focusedKey) cells[selected].focus({ preventScroll: true })
}
// Initialize the calendar shell only once for this DOM node.
function ensureMonthlyActivity (chart) {
  const card = chart.closest('.week-card') || chart.parentElement
  card.classList.add('lt-month-card')
  chart.classList.add('lt-month-grid')
  chart.setAttribute('role', 'group')
  chart.setAttribute('aria-label', uiText("Activity in the last 30 days"))
  if (!$('ltMonthlyActivityStyles')) {
    const link = document.createElement('link')
    link.id = 'ltMonthlyActivityStyles'
    link.rel = 'stylesheet'
    link.href = new URL('legacy/monthly-activity.css?ui=dashboard-1', document.baseURI).href
    document.head.append(link)
  }
  let title = card.querySelector('.week-title') || card.querySelector('h3')
  if (!title) {
    title = element('h3', '', 'week-title')
    chart.before(title)
  }
  title.textContent = uiText("Last 30 days")
  let summary = card.querySelector('#monthActivitySummary')
  if (!summary) {
    summary = element('p', '', 'lt-month-summary')
    summary.id = 'monthActivitySummary'
    chart.before(summary)
  }
  let detail = card.querySelector('#monthActivityDetail')
  if (!detail) {
    detail = element('p', '', 'lt-month-detail')
    detail.id = 'monthActivityDetail'
    detail.setAttribute('aria-live', 'polite')
    chart.after(detail)
  }
  if (!card.querySelector('.lt-month-legend')) {
    const legend = element('div', '', 'lt-month-legend')
    legend.setAttribute('aria-label', uiText("From no activity to goal exceeded"))
    legend.append(element('span', '0'))
    for (let level = 0; level <= 5; level++) {
      const swatch = element('span', '', 'lt-month-swatch')
      swatch.dataset.level = String(level)
      swatch.setAttribute('aria-hidden', 'true')
      legend.append(swatch)
    }
    legend.append(element('span', uiText("Goal+")))
    detail.after(legend)
  }
  // Hide only the obsolete chart caption, never the daily-goal explanation.
  for (const caption of card.querySelectorAll('.goal-foot')) caption.hidden = true
  return { detail, summary }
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
    .filter(savedTests.isHistoryAttempt)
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
    const linkedTest = testLibrary.find(t => t.id === r.savedTest?.id)
    const testCell = element('td', '', 'history-test-name')
    if (savedTests.replayable(r, LANGUAGE)) {
      const title = linkedTest?.title || r.savedTest.queue.slice(0,3).map(w => w.term).join(', ')
      if (linkedTest && !linkedTest.deleted) testCell.append(makeButton(title, () => openLibraryTest(linkedTest.id), 'history-open-test'))
      else testCell.append(element('strong', title))
      testCell.append(element('p', uiText('Version {0}', r.savedTest.revision || 1) + (r.savedTest.stage === 'gold' ? ' · ' + uiText('Gold Challenge') : ''), 'hint'))
    } else testCell.textContent = '—'
    tr.append(testCell)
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
      element('summary', r.answered === r.total ? uiText("View") : uiText("Ended early"))
    )
    details.append(element('p', uiText("Finished:") + " " + dateText(r.finishedAt), 'hint'))
    for (const a of r.answers || []) {
      const item = element('div', '', 'history-answer')
      item.append(
        element('strong', a.term + ' · ' + a.type),
        element('p', a.prompt)
      )
      for (const photo of historyPhotos(a)) item.append(photoPreview({ photo }))
      item.append(
        element(
          'p',
          uiText("Your answer:") + " " + (a.answer || '—') + (a.correctAlternative ? " " + uiText("· Correct alternative") : a.verdict === 'alternative' ? " " + uiText("· Acceptable alternative") : ''),
          a.verdict === 'alternative' ? 'lt-alternative-text' : a.ok ? 'good' : 'bad'
        ),
        element('p', a.verdict ? uiText("Expected:") + " " + (a.accepted[0] || '—') : uiText("Acceptable:") + " " + a.accepted.join(' / '))
      )
      appendAttemptDetails(item, a)
      if (a.note) item.append(element('p', a.note, 'muted'))
      appendExtraInfo(item, a.extraInfo)
      details.append(item)
    }
    const reviews = savedTests.reviewRoundsFor(r, testHistory, LANGUAGE)
    if (reviews.length) {
      const reviewDetails = element('details')
      reviewDetails.append(element('summary', uiText("Mistake review rounds ({0})", reviews.length)))
      for (const round of reviews) {
        const detail = element('details', '', 'history-answer')
        detail.append(element('summary', dateText(round.finishedAt) + ' · ' + round.correct + ' / ' + round.total))
        for (const a of round.answers) {
          detail.append(element('p', a.term + ' · ' + uiText("Your answer:") + ' ' + (a.answer || '—'), a.verdict === 'alternative' ? 'lt-alternative-text' : a.ok ? 'good' : 'bad'))
          detail.append(element('p', uiText("Expected:") + ' ' + (a.accepted[0] || '—')))
        }
        reviewDetails.append(detail)
      }
      details.append(reviewDetails)
    }
    cell.append(details)
    tr.append(cell)
    const actions = element('td', '', 'history-actions')
    if (savedTests.replayable(r, LANGUAGE) && !testLibrary.find(t => t.id === r.savedTest.id)?.deleted) {
      const changed = linkedTest && (linkedTest.revision || 1) !== (r.savedTest.revision || 1)
      if (r.savedTest.stage !== 'gold' || (linkedTest?.gold?.queue && !changed)) {
        const replay = makeButton(uiText(r.savedTest.stage === 'gold' ? 'Retake Gold Challenge' : changed ? 'Retake current version' : 'Retake test'), () => retakeSavedTest(r.id), 'history-retake')
        actions.append(replay)
      }
    }
    actions.append(
      iconButton(
        'trash',
        uiText('Delete attempt') + ' · ' + dateText(r.startedAt),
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
  // A paused or active mistake review needs its original attempt to save.
  if (pausedAI?.reviewParentId === id || (startedAt !== null && aiSession?.reviewParentId === id)) {
    alert(uiText('Finish or discard the unfinished mistake review before deleting this attempt.'))
    return
  }
  if (
    !confirm(
      uiText("Delete attempt from {0}? Its result will be removed from history and statistics. The saved test and dictionary will remain.", dateText(record.startedAt))
    )
  )
    return
  setWriteBusy(true)
  try {
    await dbOperation('testHistory', 'readwrite', store => store.delete(id))
    testHistory = testHistory.filter(r => r.id !== id)
    $('storageWarning').hidden = true
    render()
    renderHistory()
  } catch (err) {
    storageFailure(err)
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
// Flags refer to the alternative's text, not its index in the saved list.
// Keep the existing case-sensitive normalization used for written answers.
function markedAlternatives (accepted, values) {
  const marked = new Set((Array.isArray(values) ? values : [])
    .filter(value => typeof value === 'string').map(normalize))
  const primary = typeof accepted[0] === 'string' ? normalize(accepted[0]) : ''
  return [...new Set(accepted.slice(1).filter(value => typeof value === 'string')
    .map(normalize).filter(value => value && value !== primary && marked.has(value)))]
}
function isCorrectAlternative (accepted, values, answer) {
  return markedAlternatives(accepted, values).includes(normalize(answer))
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
// Fixed tile defaults; old mechanics preferences remain readable in backups.
const trainingMechanics = Object.freeze({ tileMin: 2, tileMax: 3, tileExtras: 3 })
function randomTrainingCount(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1))
}

function choiceOptions (w) {
  return shuffled([answersFor(w, w.q)[0], ...w.q.distractors])
}
function choiceInstruction (type) { return TYPES[type].instruction }
const iconPaths = {
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  definition: '<path d="M4 5h16M4 10h16M4 15h11M4 20h8"/>',
  gap: '<path d="M3 7h6m6 0h6M3 13h18M3 19h12"/>',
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
function typeIcon (type) {
  const el = element('span', '', 'type-icon icon')
  el.setAttribute('aria-hidden', 'true')
  el.append(icon(Object.hasOwn(iconPaths, type) ? type : 'definition'))
  return el
}
function appendExtraInfo (parent, value) {
  if (typeof value !== 'string' || !value.trim()) return
  const card = element('div', '', 'lt-extra-info')
  card.append(element('strong', uiText("Word forms and additional information")))
  card.append(element('div', value, 'lt-extra-info-text'))
  parent.append(card)
}
function partOfSpeechOptions () {
  return window.languageTrainerI18n.partOfSpeechOptions()
}
function cleanPartOfSpeech (value) {
  return partOfSpeechOptions().some(option => option[0] === value) ? value : ''
}
function allTags () {
  return [...new Set(words.flatMap(w => w.tags || []))].sort((a, b) =>
    a.localeCompare(b, uiLocale)
  )
}
function renderDictionaryTags () {
  const tags = allTags(),
    old = $('dictionaryTag').value
  $('dictionaryTag').replaceChildren()
  for (const [value, label] of [['', uiText("All tags")], ...tags.map(t => [t, t])]) {
    const o = element('option', label)
    o.value = value
    $('dictionaryTag').append(o)
  }
  $('dictionaryTag').value = tags.includes(old) ? old : ''
}
function historyPhotos (a) { return Array.isArray(a.photos) ? a.photos : a.photo ? [a.photo] : [] }
function photoPreview (q) {
  const img = document.createElement('img')
  img.className = 'photo-small'
  img.alt = uiText("Question photo")
  img.src = q.photo
  img.loading = 'lazy'
  return img
}
// Read-only knowledge-base view. The persisted question stays attached to its
// dictionary word; mastered AI context also links to the saved test.
function renderStoredQuestion (w, q, questionIndex) {
  const preview = element('div', '', 'question-preview' + (q.enabled === false ? ' is-disabled' : ''))
  const content = element('div', '', 'preview-content')
  const heading = element('div', '', 'preview-heading')
  heading.append(
    element('span', String(questionIndex + 1).padStart(2, '0'), 'preview-number'),
    element('span', questionLabel(q), 'badge')
  )
  if (q.enabled === false) heading.append(element('span', uiText("Inactive"), 'hint'))
  if (isHiddenQuestion(q)) heading.append(element('span', uiText("Hidden type"), 'hint'))
  content.append(heading, element('div', combinedPrompt(q), 'preview-prompt'))
  for (const photo of questionPhotos(q)) content.append(photoPreview({ photo }))
  const accepted = answersFor(w, q)
  content.append(element('div', uiText("Expected answer:") + " " + accepted[0], 'preview-answer'))
  const formText = answerFormText(q)
  if (formText) content.append(element('div', uiText("Answer: {0}", q?.answerFormPreset === 'custom' ? formText : uiText(formText)), 'hint'))
  const marked = markedAlternatives(accepted, q.correctAlternatives)
  const soft = accepted.slice(1).filter(value => !marked.includes(normalize(value)))
  if (marked.length) content.append(element('div', uiText("Also correct:") + " " + marked.join(' / '), 'good'))
  if (soft.length) content.append(element('div', uiText("Acceptable alternatives:") + " " + soft.join(' / '), 'lt-alternative-text'))
  if (q.distractors?.length) content.append(element('div', uiText("Saved incorrect options:") + " " + q.distractors.join(' / '), 'muted'))
  if (q.note) content.append(element('div', uiText("Explanation:") + " " + q.note, 'preview-note'))
  content.append(element('div', uiText("Created:") + " " + (creationDate(q.createdAt) ? dateText(q.createdAt) : uiText("unknown")), 'hint'))
  if (q.sourceTestId) {
    const test = testLibrary.find(t => t.id === q.sourceTestId && !t.deleted)
    if (test) content.append(makeButton(uiText("Open test"), () => openLibraryTest(test.id), 'history-retake'))
  }
  preview.append(content)
  return preview
}
function render () {
  const openWords = new Set(
    [...$('wordList').querySelectorAll('details[open]')].map(
      d => d.dataset.wordId
    )
  )
  renderDictionaryTags()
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
    ? uiText("No words match this search.")
    : filter
    ? uiText("No words with this tag.")
    : uiText("The dictionary is empty.")
  $('wordList').replaceChildren()
  for (const w of visible) {
    const row = element('div', '', 'word'),
      term = element('span', '', 'dictionary-word-identity')
    term.append(element('strong', w.term))
    const pos = cleanPartOfSpeech(w.partOfSpeech)
    if (pos) term.append(element('span', partOfSpeechOptions().find(option => option[0] === pos)[1], 'lt-pos-badge'))
    term.append(element('span', uiText("Created:") + " " +
      (creationDate(w.createdAt) ? dateText(w.createdAt) : uiText("unknown")), 'hint'))
    if (w.tags?.length) {
      const tags = element('span', '', 'tag-list')
      for (const t of w.tags) tags.append(element('span', t, 'tag'))
      term.append(tags)
    }
    const details = document.createElement('details')
    details.className = 'dictionary-questions'
    details.dataset.wordId = w.id
    details.open = openWords.has(w.id)
    const summary = element('summary')
    const summaryStats = element('span', '', 'dictionary-word-stats')
    summaryStats.append(element('span', uiText("Questions: {0}", w.questions.length), 'dictionary-question-count'))
    if (Array.isArray(w.medals)) for (const medal of w.medals) {
      const label = uiText(medal.kind === 'written' ? 'Written Gold' : 'Standard Gold')
      const mark = element('span', '', 'word-medal word-medal-' + medal.kind)
      mark.setAttribute('role','img')
      mark.setAttribute('aria-label',label)
      mark.title = label + ' · ' + dateText(medal.earnedAt)
      mark.append(element('span', medal.kind === 'written' ? '✎' : '★', 'word-medal-face'))
      summaryStats.append(mark)
    }
    summary.append(term, summaryStats)
    const questionList = element('div', '', 'dictionary-question-list')
    details.append(summary, questionList)
    if (Array.isArray(w.medals)) for (const medal of w.medals) {
      const source = testLibrary.find(t => t.id === medal.testId && !t.deleted)
      const detail = element('div', '', 'word-medal-detail')
      detail.append(element('strong', uiText(medal.kind === 'written' ? 'Written Gold' : 'Standard Gold')), element('span', dateText(medal.earnedAt), 'hint'))
      if (source) detail.append(makeButton(uiText('Open test'), () => openLibraryTest(source.id, source.revision === medal.revision && source.gold ? 'gold' : 'standard'), 'history-retake'))
      questionList.append(detail)
    }
    appendExtraInfo(questionList, w.extraInfo)
    if (!w.questions.length) questionList.append(element('p', uiText("No saved questions for this word yet."), 'hint'))
    for (const [questionIndex, q] of w.questions.entries())
      questionList.append(renderStoredQuestion(w, q, questionIndex))
    const actions = element('div', '', 'actions')
    actions.append(
      iconButton(
        'trash',
        uiText("Delete") + " " + w.term,
        async () => {
          const warning = w.questions.length ? " " + uiText("The saved context ({0} questions) will be deleted with the word. Learning history will remain.", w.questions.length) : ''
          if (!confirm(uiText("Delete “{0}”?{1}", w.term, warning))) return
          const next = words.filter(x => x.id !== w.id)
          if (!(await save(next))) return
          words = next
          render()
        },
        'danger'
      )
    )
    row.classList.add('dictionary-compact-row')
    row.append(details, actions)
    $('wordList').append(row)
  }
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
function showTab (name) {
  // Old saved workspaces may point to a page that no longer exists.
  if (!TAB_NAMES.includes(name) || !$(name)) name = 'dictionary'
  // Finished results are already saved; leaving them must not block a new round.
  const sessionTab = aiSession?.globalReview ? 'reviewMistakes' : 'aiTraining'
  if (name !== sessionTab && aiSession && startedAt === null) clearAISession()
  selectedTab = name
  const session = $('trainingSession')
  const showSession = name === sessionTab && !!aiSession
  if (showSession) {
    session.setAttribute('aria-labelledby', sessionTab + 'Tab')
    $('sessionName').textContent = uiText(aiSession.globalReview ? 'Review Mistakes' : aiSession.stage === 'gold' ? 'Gold Challenge' : 'AI Training')
    $('sessionResultTitle').textContent = uiText(aiSession.globalReview ? 'Mistake review results' : aiSession.stage === 'gold' ? 'Gold Challenge results' : 'AI Training results')
  }
  for (const n of TAB_NAMES) {
    const panel = $(n)
    if (panel) panel.hidden = showSession || n !== name
  }
  session.hidden = !showSession
  renderPausedAI()
  window.dispatchEvent(new CustomEvent('trainer:tab', { detail: name }))
  if (name === 'history') renderHistory()
  else if (db) {
    renderDaily()
  }
}
const DIFFICULTY_SETTINGS = languageKey(
  'language-trainer-difficulty-settings-v1'
)
// Keep the old storage key and recall delay for existing users. Old manual-only
// preferences are no longer used; backup validation still accepts them.
const DEFAULT_ROUND_PREFERENCES = Object.freeze({ delay: false, seconds: 5 })
let savedRoundPreferences = { ...DEFAULT_ROUND_PREFERENCES }
function saveDifficultySettings () {
  try {
    localStorage.setItem(DIFFICULTY_SETTINGS, JSON.stringify({
      hiddenTypes: [...hiddenQuestionTypes], ...savedRoundPreferences
    }))
    return true
  } catch { return false }
}
function restoreDifficultySettings () {
  try {
    const settings = JSON.parse(localStorage.getItem(DIFFICULTY_SETTINGS) || 'null')
    if (!settings) return
    for (const id of normalizeHiddenTypes(settings.hiddenTypes)) hiddenQuestionTypes.add(id)
    savedRoundPreferences = {
      delay: !!settings.delay,
      seconds: Math.max(1, Math.min(30, Math.round(Number(settings.seconds) || 5)))
    }
  } catch {}
}
restoreDifficultySettings()
function shuffled (arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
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
function snapshotAIRound () {
  return {
    version: 1, language: LANGUAGE, id: attemptId, startedAt,
    durationMs: elapsedBeforeRound + Math.max(0, Math.round(performance.now() - startedTick)),
    testId: aiSession.testId, fullAttempt,
    ...(aiSession.globalReview ? {globalReview:true} : {}),
    ...(aiSession.revision ? {testRevision:aiSession.revision} : {}),
    ...(aiSession.stage === 'gold' ? {testStage:'gold'} : {}),
    ...(!fullAttempt && aiSession.reviewParentId ? {reviewParentId:aiSession.reviewParentId} : {}),
    originalQueue: aiSession.queue, queue, answers: roundAnswers, delaySeconds: roundDelaySeconds
  }
}
function checkpointAIRound () {
  if (!aiSession || startedAt === null) return false
  try {
    const draft = snapshotAIRound()
    aiProgress.writeCheckpoint(localStorage, LANGUAGE, draft)
    $('roundSaveStatus').textContent = ''
    return draft
  } catch {
    $('roundSaveStatus').textContent = uiText("Could not save your progress. Keep this page open or finish the test.")
    return false
  }
}
function removeRoundCheckpoint (id) {
  try { aiProgress.removeCheckpoint(localStorage, LANGUAGE, id) } catch {}
}
function loadPausedAI () {
  try {
    pausedAI = aiProgress.readCheckpoint(localStorage, LANGUAGE)
    // A committed history record wins if the browser closed before cleanup.
    if (pausedAI && savedTests.historyHasRound(testHistory, pausedAI.id)) {
      removeRoundCheckpoint(pausedAI.id)
      pausedAI = null
    }
  } catch {
    $('storageWarning').textContent = uiText("Could not read saved AI progress.")
    $('storageWarning').hidden = false
  }
  renderPausedAI()
}
function renderPausedAI () {
  for (const prefix of ['training', 'history', 'library', 'mistakeReview']) {
    const panel = $(prefix + 'PausedAI')
    if (!panel) continue
    panel.hidden = !pausedAI
    if (pausedAI) $(prefix + 'PausedProgress').textContent = uiText("{0} of {1} questions answered", pausedAI.answers.length, pausedAI.queue.length)
  }
}
function pauseAIRound () {
  if (!aiSession || startedAt === null || writeBusy) return false
  const draft = checkpointAIRound()
  if (!draft) {
    alert(uiText("Could not save your progress. Keep this page open or finish the test."))
    return false
  }
  pausedAI = draft
  clearAISession()
  showTab(draft.globalReview ? 'reviewMistakes' : 'aiTraining')
  return true
}
async function resumeAIRound () {
  if (!pausedAI || aiSession || writeBusy || switchingLanguage) return
  const draft = pausedAI
  pausedAI = null
  aiSession = { queue: draft.originalQueue, testId: draft.testId || draft.id, revision:draft.testRevision, stage:draft.testStage, ...(draft.globalReview ? {globalReview:true} : {}) }
  fullAttempt = draft.fullAttempt !== false && savedTests.sameTestQueue(draft.queue, draft.originalQueue)
  if (!fullAttempt && !draft.globalReview) {
    const parent = savedTests.reviewParentFor(aiProgress.makeHistoryRecord(draft), testHistory, LANGUAGE)
    aiSession.reviewParentId = draft.reviewParentId || parent?.id
  }
  queue = draft.queue
  roundAnswers = draft.answers
  const progress = aiProgress.restoreProgress(draft)
  index = progress.index
  correct = progress.correct
  errors = progress.errors
  attemptId = draft.id
  startedAt = draft.startedAt
  elapsedBeforeRound = draft.durationMs
  startedTick = performance.now()
  roundDelaySeconds = draft.delaySeconds
  alternativeAnswer = ''
  checked = false
  primeCelebrationAudio()
  $('perfectBanner').hidden = true
  $('testResult').hidden = true
  $('testRound').hidden = false
  showTab(draft.globalReview ? 'reviewMistakes' : 'aiTraining')
  if (index === queue.length) {
    // All questions were already answered before leaving. Save without re-grading.
    checked = true
    if (!await finish()) {
      pausedAI = draft
      clearAISession()
      showTab(draft.globalReview ? 'reviewMistakes' : 'aiTraining')
    }
  } else showQuestion()
}
function discardPausedAI () {
  if (!pausedAI || aiSession || writeBusy || !confirm(uiText("Discard this unfinished test? Its progress will be lost."))) return
  try { aiProgress.removeCheckpoint(localStorage, LANGUAGE, pausedAI.id) }
  catch { alert(uiText("Could not remove saved AI progress.")); return }
  pausedAI = null
  showTab(currentTab())
}
function assertCanStartAI (request) {
  if (startedAt !== null || writeBusy || switchingLanguage || aiSession)
    throw new Error(uiText("Finish the current AI session first."))
  if (pausedAI) throw new Error(uiText("Resume or discard your unfinished test first."))
  if (request?.language !== LANGUAGE) throw new Error(uiText("The study language changed. Create a new prompt."))
}
function startAI (request, raw, saved) {
  assertCanStartAI(request)
  const next = saved?.queue || window.languageTrainerAI.makeAIQueue(request, raw)
  if (!next.length) throw new Error(uiText("No imported exercises."))
  aiSession = { queue: next, ...(saved ? {testId:saved.id, revision:saved.revision} : {}) }
  beginAIRound(next)
}
function retakeSavedTest (recordId) {
  if (startedAt !== null || writeBusy || switchingLanguage || aiSession) { alert(uiText("Finish the current AI session first.")); return false }
  if (pausedAI) { alert(uiText("Resume or discard your unfinished test first.")); return false }
  const record = testHistory.find(r => r.id === recordId)
  if (!savedTests.replayable(record, LANGUAGE)) return false
  const test = testLibrary.find(t => t.id === record.savedTest.id) || record.savedTest
  if (test.deleted) return false
  if (record.savedTest.stage === 'gold') {
    // Gold attempts must never silently turn into ordinary retakes.
    if (test.archived || !test.gold?.queue || (test.revision || 1) !== (record.savedTest.revision || 1)) { openLibraryTest(test.id); return false }
    return beginSavedLibraryTest(libraryService.goldSnapshot(test))
  }
  return beginSavedLibraryTest(test)
}
function beginSavedLibraryTest (test) {
  if (startedAt !== null || writeBusy || switchingLanguage || aiSession) { alert(uiText("Finish the current AI session first.")); return false }
  if (pausedAI) { alert(uiText("Resume or discard your unfinished test first.")); return false }
  if (!savedTests.validSavedTest(test, LANGUAGE) || test.deleted) return false
  aiSession = { queue: test.queue, testId: test.id, revision:test.revision, stage:test.stage }
  beginAIRound(aiSession.queue)
  return true
}
function clearAISession () {
  if (!aiSession) return
  cancelDelay()
  aiSession = null
  attemptId = null
  elapsedBeforeRound = 0
  startedAt = null
  queue = []; errors = []; roundAnswers = []
  roundDelaySeconds = 0
  $('testRound').hidden = $('testResult').hidden = true
}
function beginAIRound (next, isFullAttempt = true) {
  fullAttempt = isFullAttempt
  if (fullAttempt) delete aiSession.reviewParentId
  roundDelaySeconds = savedRoundPreferences.delay ? savedRoundPreferences.seconds : 0
  $('restartTest').disabled = false
  $('restartTest').hidden = false
  $('restartTest').textContent = uiText(aiSession.globalReview ? 'Continue reviewing' : 'Retake test')
  $('backToSetup').textContent = uiText(aiSession.globalReview ? 'Back to Review Mistakes' : 'Test setup')
  primeCelebrationAudio()
  $('perfectBanner').hidden = true
  queue = next
  index = 0
  correct = 0
  errors = []
  roundAnswers = []
  startedAt = new Date().toISOString()
  attemptId = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)
  if (!aiSession.testId) aiSession.testId = attemptId
  elapsedBeforeRound = 0
  startedTick = performance.now()
  $('testResult').hidden = true
  $('testRound').hidden = false
  showTab(aiSession.globalReview ? 'reviewMistakes' : 'aiTraining')
  showQuestion()
  checkpointAIRound()
}
let delayTimer = null,
  delayReveal = null,
  roundMode = 'standard',
  tileParts = [],
  tileSelected = [],
  tileWordMode = false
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
  if (!roundDelaySeconds) {
    reveal()
    return
  }
  const total = roundDelaySeconds,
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
      uiText("Try to recall the answer ·") + " " + Math.ceil(left) + " " + uiText("s")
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
// Multi-word answers use whole-word tiles.
function usesAIWordTiles (w) {
  return /\s/u.test(normalize(answersFor(w, w.q)[0]))
}
function buildAIWordTiles (w) {
  const correct = normalize(answersFor(w, w.q)[0]).split(' '), extras = []
  const seen = new Set(correct.map(optionKey))
  // Whole-word decoys, never isolated spaces or letter fragments.
  const pool = IS_EN
    ? ['with', 'from', 'into', 'about', 'after', 'before', 'under', 'over', 'through', 'without', 'always', 'often', 'still', 'again', 'very', 'the', 'a', 'an', 'other', 'some', 'every', 'to', 'for', 'by', 'in', 'on', 'at', 'of', 'and', 'or']
    : ['mit', 'aus', 'über', 'nach', 'vor', 'unter', 'durch', 'ohne', 'gegen', 'zwischen', 'immer', 'oft', 'noch', 'wieder', 'sehr', 'der', 'die', 'das', 'den', 'dem', 'ein', 'eine', 'einen', 'einem', 'zu', 'bei', 'von', 'in', 'auf', 'für']
  // Correct duplicates are retained as separate tiles; only decoys are deduplicated.
  for (const candidate of shuffled(pool)) {
    if (extras.length >= trainingMechanics.tileExtras) break
    const key = optionKey(candidate)
    if (!seen.has(key)) { seen.add(key); extras.push(candidate) }
  }
  return shuffled([...correct, ...extras]).map((text, id) => ({ id, text }))
}
function buildTiles (w) {
  if (usesAIWordTiles(w)) return buildAIWordTiles(w)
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
    built.append(element('span', uiText("Build your answer here…"), 'muted'))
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
    .join(tileWordMode ? ' ' : '')
  $('checkAnswer').disabled = checked || !$('answer').value.trim()
  $('clearTiles').disabled = checked
}
$('clearTiles').addEventListener('click', () => {
  if (!checked) {
    tileSelected = []
    renderTiles()
  }
})
// Keep answer-mode changes and attempts local to each question.
let alternativePending = false, alternativeAnswer = '', typedAttempts = [], modeChanges = [], choicesSeen = false
let plannedMode = 'standard', roundOptions = null, savedTypedDraft = ''
function updateAnswerModeButton () {
  const typed = roundMode === 'typed', button = $('toggleAnswerMode')
  button.setAttribute('aria-pressed', String(typed))
  $('answerModeLabel').textContent = typed ? uiText("Show options") : uiText("Type answer")
  button.title = $('answerModeLabel').textContent
}
function changeRoundMode () {
  if (checked || alternativePending || startedAt === null) return
  const next = roundMode === 'typed' ? plannedMode : 'typed'
  if (roundMode === 'typed') savedTypedDraft = $('answer').value
  roundMode = next
  modeChanges.push(next)
  renderRoundMechanic(true)
}
$('toggleAnswerMode').addEventListener('click', changeRoundMode)
$('answer').addEventListener('input', () => {
  if (roundMode === 'typed' && !checked && !alternativePending)
    $('checkAnswer').disabled = !$('answer').value.trim()
})
$('retryAlternative').addEventListener('click', () => {
  if (!alternativePending || checked) return
  alternativePending = false
  $('retryAlternative').hidden = $('acceptAlternative').hidden = true
  $('toggleAnswerMode').disabled = false
  $('answer').disabled = false
  $('answer').value = ''
  savedTypedDraft = ''
  $('checkAnswer').hidden = $('skipAnswer').hidden = false
  $('checkAnswer').disabled = true
  $('feedback').textContent = ''
  $('feedback').className = ''
  $('answer').focus()
})
$('acceptAlternative').addEventListener('click', () => {
  if (alternativePending && !checked) check(false, true)
})
function appendAttemptDetails (parent, a) {
  if (typeof a.answerFormText === 'string' && a.answerFormText)
    parent.append(element('p', uiText("Answer form:") + " " + a.answerFormText, 'muted'))
  if (a.normalizedInfinitive) parent.append(element('p', uiText("Infinitive accepted with or without to."), 'good'))
  if (a.verdict && a.accepted?.length > 1) {
    const marked = markedAlternatives(a.accepted, a.correctAlternatives)
    const soft = a.accepted.slice(1).filter(value => !marked.includes(normalize(value)))
    if (marked.length) parent.append(element('p', uiText("Also correct:") + " " + marked.join(' / '), 'good'))
    if (soft.length) parent.append(element('p', uiText("Acceptable:") + " " + soft.join(' / '), 'muted'))
  }
  if (Array.isArray(a.attempts)) {
    const labels = { exact: uiText("exact"), alternative: uiText("alternative"), wrong: uiText("incorrect") }
    const modes = { typed: uiText("written"), tiles: uiText("tiles"), standard: uiText("choice"), spelling: uiText("similar words") }
    parent.append(element('p', uiText("Mode: {0} · Hints: {1}", modes[a.mechanic] || a.mechanic || '—', a.choicesSeen ? uiText("shown") : uiText("not shown")), 'muted'))
    if (a.modeChanges?.length) parent.append(element('p', uiText("Mode changes:") + " " + [a.plannedMechanic, ...a.modeChanges].map(m => modes[m] || '—').join(' → '), 'muted'))
    for (const [i, attempt] of a.attempts.entries())
      parent.append(element('p', `${i + 1}. ${attempt.answer || '—'} · ${attempt.correctAlternative ? uiText("correct alternative") : labels[attempt.verdict] || '—'} · ${modes[attempt.mechanic] || '—'}${attempt.choicesSeen ? " " + uiText("· with hints") : ''}`, attempt.correctAlternative ? 'good' : attempt.verdict === 'alternative' ? 'lt-alternative-text' : 'muted'))
  }
}
// Presentation-only snapshot: numbered steps never change the round order.
function publishRoundProgress () {
  window.dispatchEvent(new CustomEvent('trainer:round-progress', { detail: {
    current: index, total: queue.length, verdicts: roundAnswers.map(answer => answer.verdict)
  } }))
}
function showQuestion () {
  cancelDelay()
  checked = false
  alternativePending = false
  alternativeAnswer = ''
  typedAttempts = []
  modeChanges = []
  choicesSeen = false
  roundOptions = null
  savedTypedDraft = ''
  $('retryAlternative').hidden = $('acceptAlternative').hidden = true
  $('toggleAnswerMode').disabled = false
  const w = queue[index],
    q = w.q
  // A typed-only AI request has no generated options to reveal.
  $('toggleAnswerMode').hidden = q.autoMechanic === 'typed'
  roundMode = plannedMode = questionMechanic(q)
  $('progress').textContent = uiText("Question {0} of {1}", index + 1, queue.length)
  $('testProgress').max = queue.length
  $('testProgress').value = index
  publishRoundProgress()
  $('questionType').textContent =
    questionLabel(q) +
    ' · ' +
    questionDifficultyLabel(q) +
    ' · AI'
  const parts = questionParts(q)
  const combined = parts.length > 1
  $('prompt').textContent = combined ? '' : q.prompt
  showAnswerFormHint(q)
  const photo = $('questionPhoto')
  let gallery = $('ltQuestionGallery')
  if (!gallery) {
    gallery = element('div', '', 'lt-question-gallery')
    gallery.id = 'ltQuestionGallery'
    photo.after(gallery)
  }
  photo.onerror = null
  photo.hidden = true
  photo.removeAttribute('src')
  gallery.replaceChildren()
  const attachPhoto = (img, host, part) => {
    const error = element('p', uiText("Photo unavailable."), 'hint')
    error.hidden = true
    img.onerror = () => { if (queue[index]?.q === q) { img.hidden = true; error.hidden = false; gallery.hidden = false } }
    img.hidden = false
    host.append(error)
    img.src = part.photo
  }
  if (!combined && q.type === 'photo') attachPhoto(photo, gallery, parts[0])
  if (combined) for (const [i, part] of parts.entries()) {
    const frame = element('div', '', 'lt-question-clue')
    const heading = element('div', '', 'lt-question-clue-heading')
    heading.append(typeIcon(part.type), element('span', `${i + 1} · ${part.type === 'photo' ? uiText("Photo") : TYPES[part.type].label}`))
    frame.append(heading)
    if (part.type === 'photo') {
      const img = document.createElement('img')
      img.className = 'photo-question'
      img.alt = uiText("Question image")
      frame.append(img)
      attachPhoto(img, frame, part)
    }
    if (part.prompt.trim()) frame.append(element('p', part.prompt, 'lt-question-clue-text'))
    gallery.append(frame)
  }
  gallery.hidden = !combined
  renderRoundMechanic()
}
function renderRoundMechanic (manual = false) {
  cancelDelay()
  const w = queue[index], q = w.q
  $('instruction').textContent = roundMode === 'typed' ? uiText("Enter the word or expression without hints.") : roundMode === 'tiles' ? uiText("Assemble the correct answer from tiles.") : choiceInstruction(hasType(q, 'gap') ? 'gap' : q.type)
  updateAnswerModeButton()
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
  tileWordMode = false
  $('checkAnswer').hidden = false
  $('checkAnswer').disabled = true
  $('skipAnswer').hidden = false
  $('nextAnswer').hidden = true
  $('feedback').textContent = ''
  $('feedback').className = ''
  $('review').hidden = true
  $('review').replaceChildren()
  if (roundMode === 'typed') {
    input.hidden = false
    $('answerLabel').hidden = false
    input.value = savedTypedDraft
    $('checkAnswer').disabled = !input.value.trim()
    input.focus()
    return
  }
  const present = reveal => manual ? reveal() : beginDelay(reveal)
  if (roundMode === 'tiles') {
    tileWordMode = usesAIWordTiles(w)
    if (tileWordMode) $('instruction').textContent = uiText("Assemble the correct answer from whole words.")
    tileParts = buildTiles(w)
    present(() => {
      choicesSeen = true
      $('tilePanel').hidden = false
      renderTiles()
      $('tileBank').querySelector('button')?.focus()
    })
    return
  }
  const options = roundOptions || (roundOptions = choiceOptions({ ...w, q: { ...q, autoMechanic: roundMode } }))
  present(() => {
    choicesSeen = true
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
    choices.firstElementChild?.focus()
  })
}
function normalize (s) {
  return s.normalize('NFC').trim().replace(/\s+/g, ' ')
}
function answerVerdict (accepted, answer, typed, skip = false, marked = [], q = null) {
  if (skip || !answer) return 'wrong'
  if (typed && requiresBareNoun(q)) {
    const result = bareNounResult(accepted, marked, answer)
    return result === 'primary' || result === 'marked' ? 'exact' : result
  }
  if (normalize(accepted[0]) === normalize(answer)) return 'exact'
  if (typed && optionalToMatch(q, accepted[0], answer)) return 'exact'
  if (typed && accepted.slice(1).some(a => normalize(a) === normalize(answer)))
    return isCorrectAlternative(accepted, marked, answer) ? 'exact' : 'alternative'
  return 'wrong'
}
function check (skip = false, acceptAlternative = false) {
  if (checked || (alternativePending && !acceptAlternative)) return
  const w = queue[index], q = w.q, accepted = answersFor(w, q)
  const marked = markedAlternatives(accepted, q.correctAlternatives)
  let answer = $('answer').value.trim()
  if (!skip && !acceptAlternative && (!answer || $('checkAnswer').disabled)) return
  let verdict = answerVerdict(accepted, answer, roundMode === 'typed', skip, marked, q)
  const isMarkedCorrect = () => verdict === 'exact' && roundMode === 'typed' &&
    (requiresBareNoun(q) ? bareNounResult(accepted, marked, answer) === 'marked' : isCorrectAlternative(accepted, marked, answer))
  if (!acceptAlternative) typedAttempts.push({ answer: skip ? '' : answer, verdict, ...(isMarkedCorrect() ? { correctAlternative: true } : {}), mechanic: roundMode, choicesSeen })
  if (verdict === 'alternative' && !acceptAlternative) {
    alternativeAnswer = answer
    alternativePending = true
    cancelDelay()
    $('feedback').textContent = uiText("This is an acceptable answer, but the exercise targets a different word. Try again or accept this answer.")
    $('feedback').className = 'lt-alternative-feedback'
    $('answer').disabled = true
    $('checkAnswer').hidden = $('skipAnswer').hidden = true
    $('toggleAnswerMode').disabled = true
    $('retryAlternative').hidden = $('acceptAlternative').hidden = false
    $('retryAlternative').focus()
    return
  }
  // Retain a valid alternative even if a subsequent attempt fails or the test is stopped.
  if (alternativeAnswer && (acceptAlternative || verdict === 'wrong')) {
    answer = alternativeAnswer
    if (roundMode === 'typed') $('answer').value = answer
    verdict = 'alternative'
    skip = false
  }
  alternativePending = false
  $('retryAlternative').hidden = $('acceptAlternative').hidden = true
  $('toggleAnswerMode').hidden = true
  cancelDelay()
  checked = true
  if (roundMode === 'tiles' && !$('tilePanel').hidden) renderTiles()
  const ok = verdict !== 'wrong'
  if (verdict !== 'alternative') playAnswerSound(ok)
  if (ok) correct++
  else errors.push({ ...w, answer: skip ? '' : answer })
  roundAnswers.push({
    term: w.term,
    type: questionLabel(q),
    prompt: combinedPrompt(q),
    answer: skip ? '' : answer,
    ...(answerFormText(q) ? { answerFormText: answerFormText(q) } : {}),
    ...(verdict === 'exact' && roundMode === 'typed' && optionalToMatch(q, accepted[0], answer) ? { normalizedInfinitive: true } : {}),
    accepted: [...accepted],
    ...(marked.length ? { correctAlternatives: [...marked] } : {}),
    ...(isMarkedCorrect() ? { correctAlternative: true } : {}),
    ok,
    verdict,
    attempts: typedAttempts.map(a => ({ ...a })),
    plannedMechanic: plannedMode,
    modeChanges: [...modeChanges],
    choicesSeen,
    note: q.note,
    ...(typeof w.extraInfo === 'string' && w.extraInfo.trim() ? { extraInfo: w.extraInfo } : {}),
    difficulty: questionDifficulty(q),
    mechanic: verdict === 'alternative' ? 'typed' : roundMode,
    ...(questionPhotos(q).length ? { photos: questionPhotos(q) } : {})
  })
  $('feedback').textContent =
    (isMarkedCorrect() ? uiText("Correct! Alternative accepted.") : verdict === 'alternative' ? uiText("Acceptable answer recorded.") : ok ? uiText("Correct!") : skip ? uiText("No answer.") : uiText("Incorrect according to the saved answers.")) +
    '\n' + uiText("Expected answer:") + " " + accepted[0]
  $('feedback').className = verdict === 'alternative' ? 'lt-alternative-feedback' : ok ? 'good' : 'bad'
  $('review').append(element('strong', uiText("Word:") + " " + w.term))
  for (const part of questionParts(q)) {
    if (part.type === 'gap') $('review').append(element('p', part.prompt.replaceAll('___', () => accepted[0])))
  }
  if (q.note) {
    const n = element('p', q.note)
    n.style.whiteSpace = 'pre-wrap'
    $('review').append(n)
  }
  appendExtraInfo($('review'), w.extraInfo)
  $('review').hidden = false
  $('testProgress').value = index + 1
  publishRoundProgress()
  $('answer').disabled = true
  for (const button of $('gapChoices').children) {
    button.disabled = true
    if (normalize(accepted[0]) === normalize(button.dataset.value))
      button.classList.add('is-correct')
    else if (!skip && button.dataset.value === answer)
      button.classList.add('is-wrong')
  }
  $('checkAnswer').hidden = true
  $('skipAnswer').hidden = true
  $('nextAnswer').hidden = false
  $('nextAnswer').textContent =
    index === queue.length - 1 ? uiText("Show results") : uiText("Continue")
  checkpointAIRound()
  $('nextAnswer').focus()
}
async function finish () {
  if (startedAt === null || writeBusy) return false
  if (!checked && alternativeAnswer) check(false, true)
  const record = aiProgress.makeHistoryRecord(snapshotAIRound())
  const { answered, durationMs } = record
  let saved
  setWriteBusy(true)
  try {
    saved = await savedTests.commitSavedAttempt(db, record, LANGUAGE)
    testHistory = saved.history
    if (saved.library) testLibrary = saved.library
    words = saved.words
    if (fullAttempt) aiSession.reviewParentId = record.id
  } catch (err) {
    storageFailure(err)
    alert(uiText("Could not save the test. Try finishing again."))
    return false
  } finally { setWriteBusy(false) }
  cancelDelay()
  startedAt = null
  removeRoundCheckpoint(record.id)
  $('storageWarning').hidden = true
  if (saved.changed) render()
  renderHistory()
  $('resultMeta').textContent =
    dateText(record.startedAt) +
    ' · ' +
    durationText(durationMs) +
    ' · ' +
    accuracy(correct, answered)
  const globalReview = !!aiSession.globalReview
  const remaining = globalReview ? mistakeService.pendingMistakes(testHistory, LANGUAGE).length : 0
  $('restartTest').hidden = globalReview && !remaining
  $('restartTest').textContent = uiText(globalReview ? 'Continue reviewing' : 'Retake test')
  $('backToSetup').textContent = uiText(globalReview ? 'Back to Review Mistakes' : aiSession.stage === 'gold' ? 'My Tests' : 'Test setup')
  $('resultSaveStatus').textContent = globalReview
    ? remaining ? uiText('{0} words still need practice.', remaining) : uiText('All mistakes cleared!')
    : !fullAttempt
    ? saved.reviewSaved ? uiText("Mistake review saved with the original attempt. No new test was created.") : uiText("Mistake review complete. No new test was created.")
    : saved.mastered ? uiText("{0} earned! {1} new words and {2} new medals in your dictionary.", uiText(saved.medalLabel), saved.added, saved.awarded)
    : saved.unlocked ? uiText("Gold Challenge unlocked! Try new questions for the same words.")
    : uiText("Saved to test history.")
  const goldAction = $('resultGoldAction')
  const goldTest = testLibrary.find(t => t.id === aiSession.testId && !t.deleted && t.revision === (aiSession.revision || 1))
  goldAction.hidden = !(fullAttempt && goldTest?.gold && !globalReview && aiSession.stage !== 'gold')
  $('goldReward').hidden = !saved.mastered
  if (saved.mastered) {
    $('goldRewardTitle').textContent = uiText(saved.medalLabel)
    $('rewardMedal').className = 'reward-medal word-medal word-medal-' + (saved.medalLabel === 'Written Gold' ? 'written' : 'standard')
    $('rewardMedalFace').textContent = saved.medalLabel === 'Written Gold' ? '✎' : '★'
    $('goldRewardCount').textContent = uiText('{0} new words · {1} new medals', saved.added, saved.awarded)
  }
  $('testRound').hidden = true
  $('testResult').hidden = false
  const alternativeCount = roundAnswers.filter(a => a.verdict === 'alternative').length
  const markedCount = roundAnswers.filter(a => a.correctAlternative).length
  showPerfect(!saved.mastered && answered > 0 && answered === queue.length && correct === answered && !alternativeCount)
  if (saved.mastered) playCelebration()
  $('score').textContent = uiText("Exact: {0} · Correct alternatives: {1} · Acceptable: {2} · Mistakes: {3}. Completed: {4} of {5}.", correct - alternativeCount - markedCount, markedCount, alternativeCount, errors.length, answered, queue.length)
  $('mistakes').replaceChildren()
  $('retryMistakes').hidden = globalReview || !errors.length
  if (errors.length) {
    const title = element('h3', uiText("Words to review")),
      ul = element('ul')
    for (const w of errors) {
      const li = element('li', '', 'error-item')
      li.append(
        element('strong', w.term + ' · ' + questionLabel(w.q)),
        element('p', combinedPrompt(w.q)),
        element('p', uiText("Your answer:") + " " + (w.answer || '—'), 'bad'),
        element(
          'p',
          uiText("Expected answer:") + " " + answersFor(w, w.q)[0],
          'good'
        )
      )
      for (const photo of questionPhotos(w.q))
        li.insertBefore(photoPreview({ photo }), li.children[2])
      ul.append(li)
    }
    $('mistakes').append(title, ul)
  }
  return true
}
$('restartTest').addEventListener('click', () => {
  if (!aiSession || startedAt !== null || writeBusy) return
  if (aiSession.globalReview) {
    clearAISession()
    showTab('reviewMistakes')
    return startMistakeReview().catch(error => alert(error.message))
  }
  beginAIRound(aiSession.queue)
})
$('retryMistakes').addEventListener('click', () => {
  if (!aiSession || aiSession.globalReview) return
  const next = errors.map(({answer, ...word}) => word)
  if (next.length && startedAt === null && !writeBusy) beginAIRound(next, false)
})
$('resultGoldAction').addEventListener('click', () => {
  const id = aiSession?.testId
  if (!id || startedAt !== null || writeBusy) return
  clearAISession()
  openLibraryTest(id, 'gold')
})
$('rewardDictionary').addEventListener('click', () => {
  if (startedAt !== null || writeBusy) return
  clearAISession()
  showTab('dictionary')
})
$('backToSetup').addEventListener('click', () => {
  const destination = aiSession?.globalReview ? 'reviewMistakes' : aiSession?.stage === 'gold' ? 'myTests' : 'aiTraining'
  const id = aiSession?.testId
  clearAISession()
  if (destination === 'myTests' && id) openLibraryTest(id, 'gold')
  else showTab(destination)
})
$('answerForm').addEventListener('submit', e => {
  e.preventDefault()
  check()
})
$('skipAnswer').addEventListener('click', () => check(true))
$('nextAnswer').addEventListener('click', () => {
  if (!checked) return
  if (index + 1 >= queue.length) finish()
  else { index++; showQuestion() }
})
$('stopTest').addEventListener('click', () => {
  if (confirm(uiText("End this test and save the answers so far?"))) finish()
})
$('pauseTest').addEventListener('click', pauseAIRound)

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
      r => savedTests.isHistoryAttempt(r) && Number.isFinite(Date.parse(r.finishedAt))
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
    ? uiText("No results.")
    : uiText("No saved answers yet.")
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
    details.append(element('summary', uiText("History")), content)
    details.addEventListener('toggle', () => {
      if (!details.open || content.childElementCount) return
      for (const { date, a } of [...w.attempts].reverse()) {
        const item = element('div', '', 'history-answer')
        item.append(
          element(
            'strong',
            dateText(date) + ' · ' + (a.correctAlternative ? uiText("Correct alternative") : a.verdict === 'alternative' ? uiText("Acceptable alternative") : a.ok ? uiText("Correct") : uiText("Mistake")),
            a.verdict === 'alternative' ? 'lt-alternative-text' : a.ok ? 'good' : 'bad'
          ),
          element('p', a.type || ''),
          element('p', a.prompt || '')
        )
        for (const photo of historyPhotos(a)) item.append(photoPreview({ photo }))
        item.append(
          element('p', uiText("Your answer:") + " " + (a.answer || '—')),
          element('p', a.verdict ? uiText("Expected:") + " " + ((a.accepted || [])[0] || '—') : uiText("Acceptable:") + " " + (a.accepted || []).join(' / '))
        )
        appendAttemptDetails(item, a)
        if (a.note) item.append(element('p', a.note, 'muted'))
        appendExtraInfo(item, a.extraInfo)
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
const TAB_NAMES = window.languageTrainerPageIds
function currentTab () {
  return selectedTab
}
function saveWorkspace () {
  try {
    localStorage.setItem(
      WORKSPACE_KEY,
      JSON.stringify({
        dictionaryTag: $('dictionaryTag').value,
        dictionarySearch: $('dictionarySearch').value,
        wordRankingSort: $('learnedSort').value,
        learnedSearch: $('learnedSearch').value
      })
    )
  } catch {}
}
function readSavedWorkspace () {
  try {
    const value = JSON.parse(localStorage.getItem(WORKSPACE_KEY) || 'null')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch { return {} }
}
function restoreWorkspace () {
  try {
    const p = readSavedWorkspace()
    if (!Object.keys(p).length) return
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
async function switchLanguage (target) {
  if (target === LANGUAGE || writeBusy || switchingLanguage)
    return
  if (
    startedAt !== null &&
    !confirm(
      uiText("Save your progress and switch study language?")
    )
  )
    return
  switchingLanguage = true
  try {
    if (startedAt !== null && !pauseAIRound()) return
    saveWorkspace()
    try {
      localStorage.setItem(LANGUAGE_KEY, target)
    } catch {}
    try {
      sessionStorage.setItem('language-trainer-switch-tab', currentTab())
    } catch {}
    // Keep the legacy runtime isolated, but use a browser-native visual handoff.
    if (window.ltNavigateLanguage) window.ltNavigateLanguage(target)
    else {
      history.replaceState(null, '', '#' + target)
      location.reload()
    }
  } catch (err) {
    window.ltCancelLanguageSwitch?.()
    alert(uiText("Could not switch study language:") + " " + err.message)
  } finally {
    switchingLanguage = false
  }
}
$('languageDE').addEventListener('click', () => switchLanguage('de'))
$('languageEN').addEventListener('click', () => switchLanguage('en'))
function saveWorkspaceOnChange (e) {
  if (
    e.target.closest(
      '#dictionarySearch,#dictionaryTag,#learnedSearch,#learnedSort'
    )
  )
    saveWorkspace()
}
document.addEventListener('change', saveWorkspaceOnChange)
document.addEventListener('input', saveWorkspaceOnChange)
document.addEventListener('click', e => {
  if (
    e.target.closest(
      '#clearDictionarySearch'
    )
  )
    saveWorkspace()
})

// Library persistence is separate from attempts; always read the latest values.
async function refreshTestLibrary (transform) {
  const result = await libraryService.mutateLibrary(db, LANGUAGE, pausedAI, transform)
  testLibrary = result.library
  testHistory = result.history
  return result
}
async function startLibraryAI (request, raw) {
  assertCanStartAI(request)
  const queue = window.languageTrainerAI.makeAIQueue(request, raw)
  const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)
  const test = libraryService.newLibraryTest({version:1,id,language:LANGUAGE,queue})
  setWriteBusy(true)
  try { await refreshTestLibrary(list => [...list,test]) }
  catch (error) { storageFailure(error); throw error }
  finally { setWriteBusy(false) }
  startAI(request, raw, test)
}
function openLibraryTest (id, stage = 'standard') {
  showTab('myTests')
  window.dispatchEvent(new CustomEvent('trainer:open-test', {detail:stage === 'gold' ? {id,stage} : id}))
}
async function readTestLibrary () {
  if (!db) throw new Error(uiText("Dictionary is not loaded yet."))
  await refreshTestLibrary()
  return {language:LANGUAGE,paused:pausedAI,active:!!aiSession,items:testLibrary.filter(t=>!t.deleted).map(t=>libraryService.summarizeTest(t,testHistory,pausedAI))}
}
async function changeLibraryTest (id, change, action) {
  if (writeBusy || switchingLanguage || aiSession) throw new Error(uiText("Finish the current AI session first."))
  setWriteBusy(true)
  try { await refreshTestLibrary(list => libraryService.updateLibrary(list,id,change,action,pausedAI)) }
  catch (error) { throw error }
  finally { setWriteBusy(false) }
  render()
  return {language:LANGUAGE,paused:pausedAI,active:!!aiSession,items:testLibrary.filter(t=>!t.deleted).map(t=>libraryService.summarizeTest(t,testHistory,pausedAI))}
}
async function practiceLibraryTest (id, stage = 'standard') {
  if (writeBusy || switchingLanguage || aiSession) throw new Error(uiText("Finish the current AI session first."))
  await refreshTestLibrary()
  const test=testLibrary.find(t=>t.id===id && !t.deleted)
  if (!test) throw new Error(uiText("This test changed. Reopen it and try again."))
  if (stage === 'gold') {
    const gold = libraryService.goldSnapshot(test)
    if (!gold || test.archived) throw new Error(uiText('Gold Challenge is not available. Reopen this test.'))
    return beginSavedLibraryTest(gold)
  }
  return beginSavedLibraryTest(test)
}
async function reviewLibraryMistakes (id, stage = 'standard') {
  if (writeBusy || switchingLanguage || aiSession || pausedAI) throw new Error(uiText("Resume or discard your unfinished test first."))
  await refreshTestLibrary()
  if (writeBusy || switchingLanguage || aiSession || pausedAI) throw new Error(uiText("Resume or discard your unfinished test first."))
  const test = testLibrary.find(t=>t.id===id && !t.deleted)
  const parent = test && libraryService.latestReviewableAttempt(test,testHistory,stage)
  if (!parent) throw new Error(uiText("No mistakes to review for this version."))
  const next = libraryService.remainingAttemptMistakes(parent, testHistory, LANGUAGE)
  aiSession = {queue:parent.savedTest.queue,testId:test.id,revision:test.revision,stage:parent.savedTest.stage,reviewParentId:parent.id}
  beginAIRound(next,false)
  return true
}
async function readMistakeReview () {
  if (!db) throw new Error(uiText('Dictionary is not loaded yet.'))
  await refreshTestLibrary()
  return {items:mistakeService.pendingMistakes(testHistory, LANGUAGE, pausedAI), paused:!!pausedAI, active:!!aiSession}
}
async function startMistakeReview () {
  assertCanStartAI({language:LANGUAGE})
  await refreshTestLibrary()
  assertCanStartAI({language:LANGUAGE})
  const next = mistakeService.mistakeReviewQueue(testHistory, LANGUAGE)
  if (!next.length) return false
  aiSession = {queue:next, globalReview:true}
  beginAIRound(next, false)
  return true
}
// Full backup import bridge: prevent the legacy in-memory dictionary from
// overwriting restored data before the page reloads.
window.languageTrainerBeginBackupRestore = function () {
  if (!db || !$('storageStatus').hidden || document.querySelector('main').inert ||
      writeBusy || switchingLanguage || startedAt !== null)
    throw new Error(uiText("Finish the current AI test first."));
  setWriteBusy(true);
  // main.js saves the old DOM preferences on pagehide; suppress that write
  // during restoration so it cannot overwrite newly imported preferences.
  window.removeEventListener('pagehide', saveWorkspace);
  return { schemaVersion: DB_VERSION, release: () => {
    window.addEventListener('pagehide', saveWorkspace);
    setWriteBusy(false);
  } };
};

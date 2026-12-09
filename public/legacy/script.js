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
const TYPES = window.languageTrainerQuestionTypes.getQuestionTypes(IS_EN)
const { questionComponents, promptForType, combinedPrompt, combinationError, changeQuestionTypes, additionalComponents, questionParts, questionPhotos, MAX_ADDITIONAL_COMPONENTS } = window.languageTrainerQuestionTypes
const hasType = (q, type) => questionComponents(q).includes(type)
const questionLabel = q => questionComponents(q).map(type => TYPES[type].label).join(' + ')
const isHiddenQuestion = q => questionComponents(q).some(type => hiddenQuestionTypes.has(type))
const difficultyOf = type => TYPES[type]?.difficulty || 'easy'
const questionMechanic = q => q.autoMechanic || 'standard'
const questionDifficulty = q => (q.generated ? 'hard' : difficultyOf(q.type))
const questionDifficultyLabel = q =>
  questionDifficulty(q) === 'hard' ? 'Складний' : 'Легкий'
const hiddenQuestionTypes = new Set()
function normalizeHiddenTypes(ids) {
  const hidden = [...new Set(Array.isArray(ids) ? ids.filter(id => Object.hasOwn(TYPES, id)) : [])]
  // The editor always needs at least one selectable type.
  return hidden.length === Object.keys(TYPES).length ? hidden.slice(1) : hidden
}
function availableTypes(selected) {
  return Object.entries(TYPES).filter(([id]) => id === selected || !hiddenQuestionTypes.has(id))
}
function defaultType() { return availableTypes()[0][0] }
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
function createAnswerFormEditor (q, typeControl, readCombination) {
  const panel = element('div', '', 'q-answer-form-settings')
  panel.lang = 'en'
  const saved = cleanAnswerForm(q.answerFormPreset, q.answerHint)
  const forms = IS_EN
    ? [['infinitive', 'Infinitive'], ['past-simple', 'Past Simple'], ['past-participle', 'Past Participle'], ['ing-form', '-ing form']]
    : [['infinitive', 'Infinitive'], ['preterite', 'Preterite'], ['participle', 'Past Participle']]
  function available () {
    const pos = $('wordPartOfSpeech')?.value
    const types = questionComponents({ type: typeControl.value, ...readCombination() })
    const type = types.includes('gap') ? 'gap' : types.includes('photo') ? 'photo' : typeControl.value
    if (pos === 'verb') {
      if (type === 'definition') return ['infinitive']
      if (type === 'gap' || type === 'photo') return forms.map(([key]) => key)
    }
    if (pos === 'noun') return IS_EN ? ['bare-noun', 'plural'] : ['plural']
    return []
  }
  // Preserve older grammatical hints outside the new quick-choice context.
  const quick = new Set(['infinitive', 'bare-noun', ...available()])
  if (available().includes('bare-noun')) quick.add('bare-plural')
  let selected = quick.has(saved.answerFormPreset) ? saved.answerFormPreset : ''
  let legacyPreset = !selected && saved.answerFormPreset !== 'custom'
    ? saved.answerFormPreset : ''
  const custom = document.createElement('input')
  custom.type = 'text'
  custom.className = 'q-answer-form-hint'
  custom.setAttribute('aria-label', 'Custom answer hint (optional)')
  custom.maxLength = 180
  custom.placeholder = 'Custom hint (optional)'
  custom.value = legacyPreset ? answerFormText(q) : saved.answerHint || ''
  const slot = element('div', '', 'q-infinitive-slot q-verb-form-slot')
  slot.setAttribute('role', 'group')
  slot.setAttribute('aria-label', 'Answer form')
  const selectedKeys = () => selected === 'bare-plural' ? ['bare-noun', 'plural'] : selected ? [selected] : []
  const choices = [...forms, ...(IS_EN ? [['bare-noun', 'No article']] : []), ['plural', 'Plural']].map(([key, label]) => {
    const chip = element('button', label, 'q-grammar-chip')
    chip.type = 'button'
    chip.setAttribute('aria-label', label)
    chip.addEventListener('click', () => {
      if (!available().includes(key) && selected !== key) return
      if (key === 'bare-noun' || key === 'plural') {
        const keys = new Set(selectedKeys().filter(value => value === 'bare-noun' || value === 'plural'))
        if (keys.has(key)) keys.delete(key)
        else keys.add(key)
        selected = keys.size === 2 ? 'bare-plural' : [...keys][0] || ''
      } else selected = selected === key ? '' : key
      legacyPreset = ''
      if (selected) custom.value = ''
      sync()
    })
    slot.append(chip)
    return [key, chip]
  })
  function read () {
    if (selected && (selectedKeys().every(key => available().includes(key)) ||
      ($('wordPartOfSpeech')?.value === 'verb' && forms.some(([key]) => key === selected)))) return cleanAnswerForm(selected)
    const text = custom.value.trim()
    if (!text) return {}
    if (legacyPreset) return cleanAnswerForm(legacyPreset)
    return cleanAnswerForm('custom', text)
  }
  function sync () {
    const presets = available()
    if (legacyPreset) custom.value = answerFormText({ answerFormPreset: legacyPreset, type: typeControl.value, ...readCombination() })
    // Keep an already-selected verb form visible and removable if its component was removed.
    if ($('wordPartOfSpeech')?.value === 'verb' && forms.some(([key]) => key === selected) && !presets.includes(selected)) presets.push(selected)
    const visible = presets.length > 0
    panel.toggleAttribute('data-infinitive-available', visible)
    panel.toggleAttribute('data-bare-noun-available', presets.includes('bare-noun'))
    panel.toggleAttribute('data-three-forms', presets.length === 3)
    panel.toggleAttribute('data-four-forms', presets.length === 4)
    panel.toggleAttribute('data-two-forms', presets.length === 2)
    slot.setAttribute('aria-hidden', String(!visible))
    for (const [key, chip] of choices) {
      const enabled = presets.includes(key)
      chip.hidden = !enabled
      chip.disabled = !enabled
      chip.setAttribute('aria-pressed', String(enabled && selectedKeys().includes(key)))
      chip.title = answerFormText({ answerFormPreset: key, type: typeControl.value, ...readCombination() })
    }
  }
  custom.addEventListener('input', () => {
    legacyPreset = ''
    if (custom.value.trim()) selected = ''
    sync()
  })
  typeControl.addEventListener('change', sync)
  // Word-level changes refresh every mounted question, including inactive ones.
  panel.syncInfinitive = sync
  panel.append(slot, custom)
  sync()
  return { panel, read }
}
function showAnswerFormHint (q) {
  let hint = $('ltAnswerFormHint')
  if (!hint) {
    hint = element('p', '', 'badge lt-answer-form-hint')
    hint.id = 'ltAnswerFormHint'
    $('answerForm').before(hint)
  }
  const text = answerFormText(q)
  hint.textContent = text ? `Answer: ${text}` : ''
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
const DB_NAME = IS_EN ? 'LanguageTrainerDB-EN' : 'LanguageTrainerDB',
  DB_VERSION = 1
let db = null,
  testHistory = [],
  writeBusy = false,
  startedAt = null,
  startedTick = 0,
  roundAnswers = [],
  pendingResult = null
// Shared round state belongs to neither setup page. Only one owner at a time.
let aiSession = null,
  roundOwner = null,
  selectedTab = 'dictionary',
  roundDelaySeconds = 0
// Transitional boundary: the manual setup can be removed without removing the
// shared round DOM or preventing dictionary / AI initialization.
function hasManualTesting () { return !!$('testSetup') }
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
        syncQuestionTypeVisibility()
        if (hiddenQuestionTypes.size) saveDifficultySettings()
      }
    }
    words = migrated.words.map(migrateWordExtraInfo)
    const infoMoved = words.some((word, i) => word !== migrated.words[i])
    if (migrated.changed || infoMoved || Object.hasOwn(state, 'types')) await writeDictionary()
    if (migrated.changed) {
      $('storageWarning').textContent = 'Старі типи прибрано. Перенесені запитання вимкнено до перевірки у словнику.'
      $('storageWarning').hidden = false
    }
  } else {
    words = []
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
  summary.textContent = `${days.filter(d => d.words > 0).length} / 30 активних днів`
  const cells = []
  const describe = d => {
    const date = d.date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })
    const status = d.words > goal ? ` · Ціль +${d.words - goal}!`
      : d.words === goal ? ' · Ціль виконано!' : ''
    return `${date} · Слів: ${d.words}${status}`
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
  for (const label of ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']) {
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
    cell.setAttribute('aria-label', describe(d) + (d.key === today ? ' · Сьогодні' : ''))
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
  chart.setAttribute('aria-label', 'Активність за останні 30 днів')
  if (!$('ltMonthlyActivityStyles')) {
    const link = document.createElement('link')
    link.id = 'ltMonthlyActivityStyles'
    link.rel = 'stylesheet'
    link.href = new URL('legacy/monthly-activity.css', document.baseURI).href
    document.head.append(link)
  }
  let title = card.querySelector('.week-title') || card.querySelector('h3')
  if (!title) {
    title = element('h3', '', 'week-title')
    chart.before(title)
  }
  title.textContent = 'Останні 30 днів'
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
    legend.setAttribute('aria-label', 'Від відсутності активності до перевиконаної цілі')
    legend.append(element('span', '0'))
    for (let level = 0; level <= 5; level++) {
      const swatch = element('span', '', 'lt-month-swatch')
      swatch.dataset.level = String(level)
      swatch.setAttribute('aria-hidden', 'true')
      legend.append(swatch)
    }
    legend.append(element('span', 'Ціль+'))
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
      for (const photo of historyPhotos(a)) item.append(photoPreview({ photo }))
      item.append(
        element(
          'p',
          'Твоя відповідь: ' + (a.answer || '—') + (a.correctAlternative ? ' · Правильна альтернатива' : a.verdict === 'alternative' ? ' · Допустима альтернатива' : ''),
          a.verdict === 'alternative' ? 'lt-alternative-text' : a.ok ? 'good' : 'bad'
        ),
        element('p', a.verdict ? 'Очікувана: ' + (a.accepted[0] || '—') : 'Допустимі: ' + a.accepted.join(' / '))
      )
      appendAttemptDetails(item, a)
      if (a.note) item.append(element('p', a.note, 'muted'))
      appendExtraInfo(item, a.extraInfo)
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
// The answer-choice mechanism is shared by the supported question types.
function dictionaryCandidates (word, type) {
  if (explicitType(type)) {
    const same = uniqueOptions((word.questions || []).filter(q => hasType(q, type)).flatMap(q => q.answers || []))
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
    if (hasManualTesting()) {
      $('testWordCount').value = '100'
      $('creationPeriod').value = 'week'
      $('includeNewQuestions').checked = true
      $('includeOldQuestions').checked = true
      for (const i of $('tagFilters').querySelectorAll('input[type=checkbox]')) i.checked = false
    }
    hiddenQuestionTypes.clear()
    drawTypeFilters()
    syncQuestionTypeVisibility()
    for (const box of editors()) {
      const select = box.querySelector('.q-type')
      fillTypes(select, select.value)
      box.refreshCombinationTypes?.()
    }
    $('questionTypeVisibilityStatus').textContent = ''
    savedTypeSelection = null
    difficultyPreferences.auto = true
    difficultyPreferences.adaptive = false
    savedRoundPreferences = { ...DEFAULT_ROUND_PREFERENCES }
    if (hasManualTesting()) {
      for (const i of $('typeFilters').querySelectorAll('input[type=checkbox]')) i.checked = true
      $('typedEnabled').checked = false
      $('typedMixed').checked = false
      $('autoHard').checked = true
      $('adaptiveDifficulty').checked = false
      $('recallDelay').checked = false
      $('delaySeconds').value = '5'
      $('delaySeconds').disabled = true
    }
    saveDifficultySettings()
    render()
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
  if (w.q.aiQuestion) return shuffled([answersFor(w, w.q)[0], ...w.q.distractors])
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
function choiceInstruction (type) { return TYPES[type].instruction }
const iconPaths = {
  flag: '<path d="M5 21V4"/><path class="flag-fill" d="M5 4c5-4 10 4 15 0v10c-5 4-10-4-15 0z"/>',
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  edit: '<path d="m14 5 5 5M4 20l5-1L20 8l-5-5L4 14z"/>',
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
  el.append(icon(Object.hasOwn(iconPaths, type) ? type : 'definition'))
  return el
}
function explicitType (type) { return TYPES[type]?.explicitAnswer === true }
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
function makeTypePicker (select, { actionLabel = '', ariaLabel = 'Тип запитання — пошук' } = {}) {
  const isAction = Boolean(actionLabel)
  const wrap = element('div', '', 'type-picker' + (isAction ? ' type-picker-action' : ''))
  select.hidden = true
  select.tabIndex = -1
  select.setAttribute('aria-hidden', 'true')
  const input = document.createElement(isAction ? 'button' : 'input')
  if (isAction) {
    input.type = 'button'
    input.className = 'q-type-add-trigger'
    input.append(element('span', actionLabel), icon('chevron'))
  } else {
    input.type = 'text'
    input.className = 'q-type-search'
    input.autocomplete = 'off'
    input.spellcheck = false
    input.placeholder = 'Пошук типу запитання…'
    input.setAttribute('aria-autocomplete', 'list')
  }
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-label', ariaLabel)
  input.setAttribute('aria-haspopup', 'listbox')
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
    // Only real, currently available question types belong in the menu.
    // The add action has no placeholder option and never has a selected type.
    matches = availableTypes(isAction ? undefined : select.value).filter(([key, t]) =>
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
          'Нічого не знайдено.',
          'type-picker-empty'
        )
      )
    if (terms.length && matches.length) highlight(0)
    else if (!terms.length) {
      const i = matches.findIndex(([key]) => key === select.value)
      if (i >= 0) highlight(i)
      else if (isAction && matches.length) highlight(0)
    }
  }
  function open () {
    if (select.disabled || input.disabled) return
    menu.hidden = false
    input.setAttribute('aria-expanded', 'true')
    toggle.setAttribute('aria-expanded', 'true')
    render()
    if (!isAction) input.select()
  }
  function close () {
    menu.hidden = true
    input.setAttribute('aria-expanded', 'false')
    toggle.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
    if (!isAction) input.value = TYPES[select.value]?.label || ''
    active = -1
  }
  function choose (key) {
    if (select.disabled || !Object.hasOwn(TYPES, key) ||
        !availableTypes(isAction ? undefined : select.value).some(([id]) => id === key)) {
      close()
      return
    }
    if (!isAction && select.value === key) { close(); return }
    select.value = key
    select.dispatchEvent(new Event('change'))
    close()
  }
  if (isAction) {
    // A real button, not an editable input or an extra list option.
    input.addEventListener('click', () => {
      if (menu.hidden) { input.focus(); open() }
      else close()
    })
  } else {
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
  }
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
    } else if (e.key === 'Enter' || (isAction && e.key === ' ')) {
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
  wrap.append(select, input)
  if (!isAction) wrap.append(toggle)
  wrap.append(menu)
  wrap.refreshTypePicker = () => {
    input.disabled = select.disabled
    toggle.disabled = select.disabled
    close()
  }
  wrap.refreshTypePicker()
  return wrap
}
let activeEditor = null,
  draftTags = []
function editors () {
  return [...$('questionEditors').children]
}
function selectEditor (box) {
  activeEditor = box
  for (const e of editors()) e.hidden = e !== box
  renumber()
  if (box) for (const input of box.querySelectorAll('.q-numbered-input')) {
    input.style.height = 'auto'
    if (input.scrollHeight) input.style.height = `${input.scrollHeight + 2}px`
  }
}
const MAX_CUSTOM_OPTIONS = 10
function appendExtraInfo (parent, value) {
  if (typeof value !== 'string' || !value.trim()) return
  const card = element('div', '', 'lt-extra-info')
  card.append(element('strong', 'Форми слова та додаткова інформація'))
  card.append(element('div', value, 'lt-extra-info-text'))
  parent.append(card)
}
// Reserve one correct slot; a single empty distractor is only a placeholder.
// Additional blank rows count toward the shared budget.
function questionOptionSlots (value, distractor = false) {
  const rows = value.replace(/\r\n?/g, '\n').split('\n')
  return distractor && rows.length === 1 && !rows[0].trim() ? 0 : rows.length
}
// UI adapter: keep the original newline-delimited value for storage and validation.
function numberedQuestionField (source, title) {
  const root = element('div', '', 'q-numbered')
  root.setAttribute('role', 'group')
  root.dataset.kind = source.className.replace('q-', '')
  const list = element('div', '', 'q-numbered-list')
  const isDistractor = source.classList.contains('q-distractors')
  const peer = source.numberedPeer
  const peerSlots = () => peer ? questionOptionSlots(peer.value, !isDistractor) : 0
  const maxRows = () => source.classList.contains('q-answers') ? 1 : peer ? Math.max(isDistractor ? 0 : 1, MAX_CUSTOM_OPTIONS - peerSlots()) : Infinity
  const footer = element('div', '', 'q-numbered-footer')
  const add = makeButton(peer ? (isDistractor ? '+ Додати варіант' : '+ Додати відповідь') : '+ Додати рядок', () => {
    const values = readRows()
    if (values.length >= maxRows()) return
    values.push('')
    replaceRows(values, values.length - 1, 0)
    commit()
  }, 'q-numbered-add')
  let rendering = false
  const controls = () => [...list.querySelectorAll('.q-numbered-input')]
  const readRows = () => controls().map(input => input.value)
  const flagRows = source.classList.contains('q-alternatives')
  const readFlags = () => [...list.querySelectorAll('.q-alt-correct')].map(input => input.checked)
  const splitLines = value => value.replace(/\r\n?/g, '\n').split('\n')

  function updateLimit (message = '') {
    if (!peer) return
    const inputs = controls()
    const count = questionOptionSlots(readRows().join('\n'), isDistractor)
    const total = count + peerSlots()
    const limit = maxRows()
    add.disabled = inputs.length >= limit
    // At zero remaining slots keep only a disabled empty placeholder visible.
    if (isDistractor && inputs.length === 1)
      inputs[0].disabled = limit === 0 && !inputs[0].value.trim()
    source.numberedBudget?.(total, message)
  }
  function updateLabels () {
    const label = title.textContent
    root.setAttribute('aria-label', label)
    const placeholders = splitLines(source.placeholder)
    const inputs = controls()
    inputs.forEach((input, i) => {
      input.setAttribute('aria-label', `${label}: рядок ${i + 1}`)
      input.placeholder = placeholders[i] || (i ? 'Введи текст…' : placeholders[0])
    })
    updateLimit()
  }
  function fit (input) {
    input.style.height = 'auto'
    if (input.scrollHeight) input.style.height = `${input.scrollHeight + 2}px`
  }
  function commit () {
    source.value = readRows().join('\n')
    if (flagRows) source.numberedFlags = readFlags()
    source.dispatchEvent(new Event('input'))
    updateLimit()
    peer?.numberedUpdateLimit?.()
  }
  function replaceRows (values, focusIndex = -1, caret = null, flags = source.numberedFlags || []) {
    rendering = true
    list.replaceChildren()
    values.forEach((value, i) => {
      const row = element('div', '', 'q-numbered-row')
      const number = element('span', String(i + 1), 'q-numbered-index')
      number.setAttribute('aria-hidden', 'true')
      const input = document.createElement('textarea')
      input.className = 'q-numbered-input'
      input.rows = 1
      input.value = value
      let acceptedValue = value
      let acceptedStart = value.length, acceptedEnd = value.length
      const exceedsLimit = parts =>
        (parts.length > 1 && controls().length - 1 + parts.length > maxRows()) ||
        (isDistractor && maxRows() === 0 && controls().length === 1 && !acceptedValue.trim() && parts.some(part => part.trim()))
      const limitMessage = 'Не можна додати більше рядків.'
      const remove = makeButton('×', () => {
        const next = readRows()
        const nextFlags = readFlags()
        next.splice(i, 1)
        nextFlags.splice(i, 1)
        if (!next.length) next.push('')
        replaceRows(next, Math.min(i, next.length - 1), null, nextFlags)
        commit()
      }, 'q-numbered-remove')
      remove.setAttribute('aria-label', `Видалити рядок ${i + 1}`)
      remove.title = `Видалити рядок ${i + 1}`
      input.addEventListener('beforeinput', e => {
        if (input.value === acceptedValue) {
          acceptedStart = input.selectionStart
          acceptedEnd = input.selectionEnd
        }
        if (!e.isComposing && (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') &&
            controls().length >= maxRows() && e.cancelable) {
          e.preventDefault()
          updateLimit(limitMessage)
        }
      })
      input.addEventListener('paste', e => {
        if (!peer || !e.clipboardData) return
        const pasted = e.clipboardData.getData('text/plain')
        const candidate = input.value.slice(0, input.selectionStart) + pasted + input.value.slice(input.selectionEnd)
        if (exceedsLimit(splitLines(candidate))) {
          e.preventDefault()
          updateLimit('Вставлення скасовано: забагато рядків.')
        }
      })
      function onInput () {
        if (!list.contains(input)) return
        const parts = splitLines(input.value)
        // Fallback for non-cancelable input, drag/drop, IME and other input methods.
        if (exceedsLimit(parts)) {
          input.value = acceptedValue
          input.setSelectionRange(acceptedStart, acceptedEnd)
          fit(input)
          updateLimit(limitMessage)
          return
        }
        if (parts.length > 1) {
          const beforeCaret = splitLines(input.value.slice(0, input.selectionStart))
          const next = readRows()
          const nextFlags = readFlags()
          next.splice(i, 1, ...parts)
          // New rows pasted/created with Enter are unchecked. Keep the
          // original row's mark attached to its first part.
          nextFlags.splice(i, 1, !!nextFlags[i], ...parts.slice(1).map(() => false))
          replaceRows(next, i + beforeCaret.length - 1, beforeCaret.at(-1).length, nextFlags)
        } else {
          acceptedValue = input.value
          acceptedStart = input.selectionStart
          acceptedEnd = input.selectionEnd
          fit(input)
          updateLimit()
        }
        commit()
      }
      input.addEventListener('input', e => {
        if (!e.isComposing) onInput()
      })
      input.addEventListener('compositionend', onInput)
      input.addEventListener('focus', () => fit(input))
      row.append(number, input)
      if (flagRows) {
        const label = element('label', '', 'q-alt-mark')
        const checkbox = document.createElement('input')
        checkbox.type = 'checkbox'
        checkbox.className = 'q-alt-correct'
        checkbox.checked = flags[i] === true
        checkbox.setAttribute('aria-label', `Рядок ${i + 1}: також правильна відповідь`)
        label.title = 'Зараховувати як повністю правильну відповідь у письмовому режимі'
        label.append(checkbox)
        checkbox.addEventListener('change', commit)
        row.append(label)
      }
      row.append(remove)
      list.append(row)
      fit(input)
    })
    updateLabels()
    const target = controls()[focusIndex]
    if (target) {
      target.focus()
      const pos = caret === null ? target.value.length : Math.min(caret, target.value.length)
      target.setSelectionRange(pos, pos)
    }
    rendering = false
  }
  source.numberedRefresh = () => {
    const inputs = controls()
    if (!inputs.length || readRows().join('\n') !== source.value) {
      const active = inputs.indexOf(document.activeElement)
      const values = splitLines(source.value)
      replaceRows(values, active < 0 ? -1 : Math.min(active, values.length - 1),
        active < 0 ? null : inputs[active].selectionStart)
    } else updateLabels()
    peer?.numberedUpdateLimit?.()
  }
  source.numberedUpdateLimit = updateLimit
  source.numberedFocus = () => controls()[0]?.focus()
  // The legacy auto-answer handler should run only when leaving the whole group.
  root.addEventListener('focusout', e => {
    if (!rendering && !root.contains(e.relatedTarget))
      source.dispatchEvent(new Event('blur'))
  })
  if (peer) {
    footer.append(add)
    root.append(list, footer)
  } else root.append(list, add)
  source.hidden = true
  source.tabIndex = -1
  source.numberedRefresh()
  return root
}
// One shared visual budget; the original row limits and save validation remain authoritative.
function compactAnswerPanel (answer, distractors, answerField, distractorField) {
  const panel = element('section', '', 'q-answer-panel full')
  panel.setAttribute('aria-label', 'Варіанти відповідей')
  const head = element('div', '', 'q-answer-head')
  const title = element('strong', 'Варіанти відповідей')
  const status = element('span', '', 'q-answer-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-atomic', 'true')
  const count = element('span', '', 'q-answer-count')
  const detail = element('span', '', 'q-answer-detail')
  status.append(count, detail)
  head.append(title, status)
  const bar = document.createElement('progress')
  bar.className = 'q-answer-progress'
  bar.max = MAX_CUSTOM_OPTIONS
  bar.setAttribute('aria-label', 'Використано місць для відповідей')
  const grid = element('div', '', 'q-answer-grid')
  grid.append(answerField, distractorField)
  panel.append(head, bar, grid)
  function update (total, message = '') {
    panel.dataset.state = total > MAX_CUSTOM_OPTIONS || message ? 'warning' : total === MAX_CUSTOM_OPTIONS ? 'full' : 'available'
    const text = `${total} / ${MAX_CUSTOM_OPTIONS}`
    const hint = total > MAX_CUSTOM_OPTIONS
      ? `Видали зайві рядки (${total - MAX_CUSTOM_OPTIONS}).`
      : message || (total === MAX_CUSTOM_OPTIONS ? 'Ліміт досягнуто' : '')
    if (count.textContent !== text) count.textContent = text
    if (detail.textContent !== hint) detail.textContent = hint
    bar.value = Math.min(total, MAX_CUSTOM_OPTIONS)
    bar.setAttribute('aria-valuetext', `${text}${hint ? ' · ' + hint : ''}`)
  }
  answer.numberedBudget = distractors.numberedBudget = update
  update(questionOptionSlots(answer.value) + questionOptionSlots(distractors.value, true))
  return panel
}
// Keep the original controls mounted: closing a section never changes its draft.
function compactOptionalField (source, field) {
  const details = element('details', '', 'q-optional full')
  details.dataset.kind = source.className.replace('q-', '')
  const title = field.querySelector('.q-numbered-title')
  const summary = element('summary', '', 'q-optional-head')
  const label = element('span', title.textContent, 'q-optional-label')
  const count = element('span', '', 'q-optional-count')
  const chevron = element('span', '', 'q-optional-chevron')
  chevron.setAttribute('aria-hidden', 'true')
  summary.append(label, count, chevron)
  details.append(summary, field)
  function updateCount () {
    const n = source.value.split(/\r\n?|\n/).filter(line => line.trim()).length
    const last = n % 10, lastTwo = n % 100
    const noun = lastTwo >= 11 && lastTwo <= 14 ? 'записів'
      : last === 1 ? 'запис' : last >= 2 && last <= 4 ? 'записи' : 'записів'
    count.textContent = n ? `${n} ${noun}` : 'Необов’язково'
    details.dataset.filled = String(n > 0)
  }
  source.addEventListener('input', updateCount)
  const refresh = source.numberedRefresh
  source.numberedRefresh = () => { refresh(); updateCount() }
  const focus = source.numberedFocus
  source.numberedFocus = () => { details.open = true; focus() }
  details.addEventListener('toggle', () => {
    if (details.open) for (const input of field.querySelectorAll('.q-numbered-input')) {
      input.style.height = 'auto'
      if (input.scrollHeight) input.style.height = `${input.scrollHeight + 2}px`
    }
  })
  updateCount()
  return details
}
// Part of speech is word metadata, separate from topical tags and answer form.
function partOfSpeechOptions () {
  return IS_EN ? [
    ['', 'Not specified'], ['verb', 'Verb'], ['noun', 'Noun'],
    ['adjective', 'Adjective'], ['adverb', 'Adverb'], ['pronoun', 'Pronoun'],
    ['preposition', 'Preposition'], ['conjunction', 'Conjunction'],
    ['determiner', 'Determiner'], ['numeral', 'Numeral'],
    ['interjection', 'Interjection'], ['phrase', 'Phrase / expression'], ['other', 'Other']
  ] : [
    ['', 'Nicht angegeben'], ['verb', 'Verb'], ['noun', 'Nomen'],
    ['adjective', 'Adjektiv'], ['adverb', 'Adverb'], ['pronoun', 'Pronomen'],
    ['preposition', 'Präposition'], ['conjunction', 'Konjunktion'],
    ['determiner', 'Determinativ'], ['numeral', 'Numerale'],
    ['interjection', 'Interjektion'], ['phrase', 'Wendung / Ausdruck'], ['other', 'Sonstiges']
  ]
}
function cleanPartOfSpeech (value) {
  return partOfSpeechOptions().some(option => option[0] === value) ? value : ''
}
function mountPartOfSpeech (value = '') {
  $('wordPartOfSpeechRow')?.remove()
  const row = element('div', '', 'q-word-pos')
  row.id = 'wordPartOfSpeechRow'
  row.lang = IS_EN ? 'en' : 'de'
  const label = element('span', IS_EN ? 'Part of speech' : 'Wortart', 'q-pos-label')
  label.id = 'wordPartOfSpeechLabel'
  const input = document.createElement('input')
  input.type = 'hidden'
  input.id = 'wordPartOfSpeech'
  input.value = cleanPartOfSpeech(value)
  const chips = element('div', '', 'q-grammar-chips')
  chips.setAttribute('role', 'group')
  chips.setAttribute('aria-labelledby', label.id)
  const choices = partOfSpeechOptions().filter(([key]) => key).map(([key, caption]) => {
    const choice = element('button', caption, 'q-grammar-chip')
    choice.type = 'button'
    choice.setAttribute('aria-label', choice.textContent)
    choice.addEventListener('click', () => {
      input.value = input.value === key ? '' : key
      sync()
    })
    chips.append(choice)
    return [key, choice]
  })
  function sync () {
    for (const [key, choice] of choices) choice.setAttribute('aria-pressed', String(input.value === key))
    $('wordForm').querySelectorAll('.q-answer-form-settings').forEach(panel => panel.syncInfinitive?.())
  }
  row.append(label, input, chips)
  $('wordForm').querySelector('.editor-top').after(row)
  sync()
}
// One editor for the whole word, outside the question navigation/editor.
function mountWordExtraInfo (value = '', partOfSpeech = '') {
  $('wordExtraInfo')?.closest('.q-word-info')?.remove()
  const source = document.createElement('textarea')
  source.id = 'wordExtraInfo'
  source.className = 'q-extra-info'
  source.value = typeof value === 'string' ? value : ''
  source.placeholder = IS_EN ? 'Наприклад, Past: went' : 'Наприклад, Plural: die Fenster'
  const field = element('div', '', 'q-numbered-field')
  const title = element('span', 'Форми слова та додаткова інформація', 'q-numbered-title')
  field.append(title, source, numberedQuestionField(source, title))
  field.append(element('p', 'Спільна інформація для всіх запитань цього слова.', 'hint'))
  const details = compactOptionalField(source, field)
  details.classList.add('q-word-info')
  $('wordForm').querySelector('.editor-top').after(details)
  mountPartOfSpeech(partOfSpeech)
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
  const typeBadge = element('span', '', 'type-static-badge')
  const additions = []
  const addControl = document.createElement('select')
  addControl.className = 'q-add-component'
  addControl.setAttribute('aria-label', 'Додати компонент комбінації')
  const comboCount = element('span', '', 'q-combination-count')
  const addWrap = element('div', '', 'q-combination-add-wrap')
  const addPicker = makeTypePicker(addControl, {
    actionLabel: '+ Комбінація', ariaLabel: 'Додати компонент комбінації'
  })
  addWrap.append(addPicker, comboCount)
  typeLine.append(typeBadge, makeTypePicker(select), addWrap)
  box.append(typeLine)
  const prompt = document.createElement('textarea')
  prompt.className = 'q-prompt'
  prompt.value = q.prompt
  const primaryPhoto = { data: q.type === 'photo' && validPhoto(q.photo) ? q.photo : '', busy: false }
  Object.defineProperties(box, {
    photoData: { get: () => select.value === 'photo' ? primaryPhoto.data : '' },
    photoBusy: { get: () => primaryPhoto.busy || additions.some(part => part.state.busy) }
  })
  box.readCombination = () => ({ components: additions.map(part => ({
    type: part.select.value, prompt: part.prompt.value.trim(),
    ...(part.select.value === 'photo' && part.state.data ? { photo: part.state.data } : {})
  })) })
  const answer = document.createElement('textarea')
  answer.className = 'q-answers'
  answer.value = q.answers[0] || ''
  const alternatives = document.createElement('textarea')
  alternatives.className = 'q-alternatives'
  alternatives.value = q.answers.slice(1).join('\n')
  const marked = markedAlternatives(q.answers, q.correctAlternatives)
  alternatives.numberedFlags = q.answers.slice(1).map(value => marked.includes(normalize(value)))
  alternatives.placeholder = IS_EN ? 'Наприклад, get over' : 'Наприклад, ein Fenster'
  const distractors = document.createElement('textarea')
  distractors.className = 'q-distractors'
  distractors.value = (q.distractors || []).join('\n')
  answer.numberedPeer = distractors
  distractors.numberedPeer = answer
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
    answer.numberedRefresh?.()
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
    const primary = answerLines(answer.value)[0] || (!explicitType(select.value) ? $('term').value.trim() : '')
    if (!primary) return []
    const other = [...new Set(answerLines(alternatives.value).map(normalize))]
      .filter(value => value !== normalize(primary))
    if (!explicitType(select.value) && autoAnswer && !other.length) return []
    return [primary, ...other]
  }
  box.readCorrectAlternatives = () => markedAlternatives(box.readAnswers(),
    alternatives.value.split(/\r\n?|\n/).filter((value, i) => alternatives.numberedFlags[i]))
  const note = document.createElement('textarea')
  note.className = 'q-note'
  note.value = q.note
  note.placeholder = 'Приклад, граматика, нюанс…'
  const fields = element('div', '', 'q-fields')
  function field (label, control, full = false) {
    const l = element('div', '', 'q-numbered-field' + (full ? ' full' : ''))
    const title = element('span', label, 'q-numbered-title')
    l.append(title, control, numberedQuestionField(control, title))
    fields.append(l)
    return l
  }
  const questionField = field('Текст запитання', prompt, true)
  const promptLabel = questionField.querySelector('.q-numbered-title')
  function makePhotoField (state) {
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
  const pickPhoto = makeButton('', () => file.click(), 'q-pick-photo')
  pickPhoto.append(icon('photo'), document.createTextNode(''))
  const removePhoto = iconButton(
    'trash',
    'Видалити фото',
    () => {
      state.data = ''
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
  function showPhoto (message = '') {
    const has = !!state.data
    thumb.hidden = !has
    if (has) thumb.src = state.data
    else thumb.removeAttribute('src')
    pickPhoto.lastChild.textContent = has ? 'Замінити фото' : 'Завантажити фото'
    removePhoto.hidden = !has
    pickPhoto.disabled = removePhoto.disabled = state.busy
    photoStatus.textContent =
      message ||
      (has
        ? 'Фото готове · збережеться разом зі словом.'
        : 'JPG, PNG, WebP та інші · до 20 МБ.')
  }
  file.addEventListener('change', async () => {
    const selected = file.files[0]
    if (!selected || state.busy) return
    state.busy = true
    showPhoto('Обробка фото…')
    try {
      const data = await compressPhoto(selected)
      if (!photoField.isConnected) return
      state.data = data
      state.busy = false
      showPhoto()
      renumber()
    } catch (err) {
      if (!photoField.isConnected) return
      state.busy = false
      showPhoto(err.message || 'Не вдалося завантажити фото.')
    } finally {
      file.value = ''
    }
  })
  showPhoto()
    photoField.refreshPhoto = showPhoto
    return photoField
  }
  const photoField = makePhotoField(primaryPhoto)
  fields.prepend(photoField)
  const componentList = element('div', '', 'q-combination-list full')
  fields.append(componentList)
  const shared = element('div', '', 'q-combination-shared full')
  const hint = element('p', '', 'hint')
  shared.append(hint)
  fields.append(shared)
  function syncAddControl () {
    addControl.replaceChildren()
    for (const [id, info] of availableTypes()) {
      const option = element('option', info.label)
      option.value = id
      addControl.append(option)
    }
    addControl.selectedIndex = -1
    addControl.disabled = additions.length >= MAX_ADDITIONAL_COMPONENTS
    addPicker.refreshTypePicker()
    comboCount.textContent = `${additions.length}/${MAX_ADDITIONAL_COMPONENTS}`
    additions.forEach((part, i) => {
      part.number.textContent = String(i + 1)
      part.select.setAttribute('aria-label', `Додатковий тип ${i + 1}`)
      part.pickerUI.querySelector('.q-type-search').setAttribute('aria-label', `Додатковий тип ${i + 1} — пошук`)
    })
    componentList.hidden = !additions.length
  }
  function addComponent (data) {
    if (additions.length >= MAX_ADDITIONAL_COMPONENTS) return
    const card = element('div', '', 'q-combination-card')
    const header = element('div', '', 'q-combination-head')
    const number = element('span', '', 'q-combination-number')
    const picker = document.createElement('select')
    picker.className = 'q-component-type'
    fillTypes(picker, data.type)
    const pickerUI = makeTypePicker(picker)
    const badge = element('span', '', 'type-static-badge')
    const input = document.createElement('textarea')
    input.className = 'q-component-prompt'
    input.value = data.prompt || ''
    const title = element('span', '', 'q-numbered-title')
    const state = { data: validPhoto(data.photo) ? data.photo : '', busy: false }
    const image = makePhotoField(state)
    const part = { select: picker, pickerUI, prompt: input, state, number, card, previous: picker.value }
    const remove = iconButton('trash', 'Видалити компонент', () => {
      if (state.busy) { alert('Фото ще обробляється.'); return }
      if ((input.value.trim() || state.data) && !confirm('Видалити цей компонент разом із його вмістом?')) return
      additions.splice(additions.indexOf(part), 1)
      card.remove()
      syncAddControl()
      syncContext()
    }, 'danger')
    header.append(number, badge, pickerUI, remove)
    const body = element('div', '', 'q-numbered-field')
    body.append(title, input, numberedQuestionField(input, title))
    card.append(header, image, body)
    componentList.append(card)
    additions.push(part)
    function refresh () {
      const type = picker.value
      title.textContent = type === 'photo' ? 'Підказка до фото (необов’язково)' : type === 'gap' ? 'Текст із пропуском' : 'Пояснення слова'
      input.placeholder = TYPES[type].placeholder
      input.numberedRefresh()
      image.hidden = type !== 'photo'
      badge.replaceChildren(typeIcon(type))
    }
    picker.addEventListener('change', () => {
      if (state.busy || ((input.value.trim() || state.data) && !confirm('Змінити тип компонента? Поточний вміст буде очищено.'))) {
        picker.value = part.previous
        pickerUI.refreshTypePicker()
        return
      }
      input.value = ''
      state.data = ''
      // Refresh only this component's image control, not the shared answer editor.
      image.refreshPhoto()
      part.previous = picker.value
      refresh()
      syncContext()
    })
    input.addEventListener('input', renumber)
    refresh()
    syncAddControl()
    return part
  }
  for (const data of additionalComponents(q)) addComponent(data)
  syncAddControl()
  const formEditor = createAnswerFormEditor(q, select, box.readCombination)
  shared.append(formEditor.panel)
  box.readAnswerSpec = formEditor.read
  const answerField = field('Очікувана відповідь', answer)
  answerField.append(
    element(
      'p',
      'Одне слово або вираз, який потрібно пригадати.',
      'hint'
    ),
    autoStatus
  )
  const distractorField = field('Неправильні варіанти', distractors)
  const distractorHint = element('p', '', 'hint')
  distractorField.append(distractorHint)
  fields.append(compactAnswerPanel(answer, distractors, answerField, distractorField))
  const alternativeField = field('Допустимі альтернативи', alternatives, true)
  alternativeField.append(element('p', '✓ З галочкою — правильна відповідь. Без галочки — допустима (жовта). Лише для письмового режиму.', 'hint'))
  fields.append(compactOptionalField(alternatives, alternativeField))
  const noteField = field('Пояснення після відповіді', note, true)
  fields.append(compactOptionalField(note, noteField))
  box.append(fields)
  let previousType = q.type
  function syncContext () {
    const type = select.value
    const allTypes = [type, ...additions.map(part => part.select.value)]
    photoField.hidden = type !== 'photo'
    promptLabel.textContent = type === 'photo' ? 'Підказка до фото (необов’язково)' : 'Текст запитання'
    prompt.placeholder = TYPES[type].placeholder
    prompt.numberedRefresh()
    hint.textContent = allTypes.includes('gap')
      ? 'Познач пропуск як ___. За потреби заміни основну відповідь на потрібну граматичну форму.'
      : 'За замовчуванням відповідь — слово зі словника.'
    formEditor.panel.syncInfinitive()
    typeBadge.replaceChildren(typeIcon(type))
    typeBadge.title = questionLabel({ type, ...box.readCombination() })
    renumber()
  }
  function update () {
    const type = select.value
    if (primaryPhoto.busy && type !== previousType) {
      select.value = previousType
      select.dispatchEvent(new Event('change'))
      return
    }
    if (explicitType(type) && !explicitType(previousType) && autoAnswer) {
      const lines = answerLines(answer.value)
      if (lines.length && normalize(lines[0]) === normalize(lastAutoTerm)) lines.shift()
      answer.value = lines.join('\n')
      autoAnswer = false
    } else if (!explicitType(type) && explicitType(previousType)) {
      autoAnswer = !answerLines(answer.value).length || normalize(answerLines(answer.value)[0]) === normalize($('term').value)
      lastAutoTerm = $('term').value.trim()
    }
    previousType = type
    distractorField.hidden = false
    distractorHint.textContent = 'Решту добере словник, спочатку за спільними тегами.'
    answer.required = explicitType(type)
    answer.placeholder = explicitType(type) ? 'Введи відповідь' : 'Порожньо = слово зі словника'
    box.syncAnswer()
    syncContext()
  }
  select.addEventListener('change', update)
  addControl.addEventListener('change', () => {
    const type = addControl.value
    if (!type || addControl.disabled || !availableTypes().some(([id]) => id === type)) return
    const part = addComponent({ type, prompt: '' })
    syncContext()
    part?.card.querySelector('.q-numbered-input')?.focus()
  })
  prompt.addEventListener('input', renumber)
  box.refreshCombinationTypes = () => {
    for (const part of additions) {
      fillTypes(part.select, part.select.value)
      part.pickerUI.refreshTypePicker()
    }
    syncAddControl()
  }
  box.hasInactiveContent = () => select.value !== 'photo' && !!primaryPhoto.data
  box.hasComponentContent = () => additions.some(part => part.prompt.value.trim() || part.state.data || part.state.busy)
  box.componentEditor = i => additions[i]?.card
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
    const combination = box.readCombination()
    const additional = combination.components
    const row = element(
      'div',
      '',
      'question-row' + (box === activeEditor ? ' active' : '')
    )
    const pick = makeButton('', () => selectEditor(box), 'question-pick')
    pick.setAttribute('aria-pressed', String(box === activeEditor))
    const labels = element('span', '', 'q-labels')
    pick.title = questionLabel({ type, ...combination })
    pick.setAttribute('aria-label', pick.title + (box.questionEnabled ? '' : ' · вимкнено'))
    if (additional.length) row.classList.add('q-combined-row')
    labels.append(
      element(
        'span',
        TYPES[type].label + (box.questionEnabled ? '' : ' · вимкнено'),
        'q-short'
      ),
      element(
        'span',
        box.querySelector('.q-prompt').value || additional.find(part => part.prompt)?.prompt ||
          (box.photoData || additional.some(part => part.photo)
            ? 'Фото додано'
            : 'Нове запитання'),
        'q-snippet'
      )
    )
    if (additional.length) {
      const label = element('span', `+ ${additional.length} · ` + additional.map(part => part.type === 'photo' ? 'Фото' : TYPES[part.type].label).join(' + '), 'q-secondary-label')
      labels.insertBefore(label, labels.lastChild)
    }
    pick.append(typeIcon(type), labels)
    const del = iconButton('trash', `Видалити запитання ${i + 1}`, () => {
      if (
        (box.querySelector('.q-prompt').value.trim() || box.readCombination().components.length || box.photoData || box.photoBusy || box.hasInactiveContent()) &&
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
      [...($('tagFilters')?.querySelectorAll('input:checked') || [])].map(x => x.value)
    )
  $('dictionaryTag').replaceChildren()
  for (const [value, label] of [['', 'Усі теги'], ...tags.map(t => [t, t])]) {
    const o = element('option', label)
    o.value = value
    $('dictionaryTag').append(o)
  }
  $('dictionaryTag').value = tags.includes(old) ? old : ''
  if (!$('tagSuggestions').hidden) renderTagPicker()
  if (!hasManualTesting()) return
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
function historyPhotos (a) { return Array.isArray(a.photos) ? a.photos : a.photo ? [a.photo] : [] }
function photoPreview (q) {
  const img = document.createElement('img')
  img.className = 'photo-small'
  img.alt = 'Фото запитання'
  img.src = q.photo
  img.loading = 'lazy'
  return img
}
function updateQuestionSummary (summary, w) {
  const active = w.questions.filter(q => q.enabled !== false && !isHiddenQuestion(q)).length
  summary.replaceChildren(
    element('span', `Запитань: ${w.questions.length}`, 'dictionary-question-count'),
    element('span', `У тесті: ${active} / ${w.questions.length}`, 'question-summary' + (active ? '' : ' is-empty'))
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
      term = element('span', '', 'dictionary-word-identity')
    term.append(element('strong', w.term))
    const pos = cleanPartOfSpeech(w.partOfSpeech)
    if (pos) term.append(element('span', partOfSpeechOptions().find(option => option[0] === pos)[1], 'lt-pos-badge'))
    term.append(element('span', 'Створено: ' +
      (creationDate(w.createdAt) ? dateText(w.createdAt) : 'невідомо'), 'hint'))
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
    updateQuestionSummary(summaryStats, w)
    summary.append(term, summaryStats)
    const questionList = element('div', '', 'dictionary-question-list')
    details.append(summary, questionList)
    appendExtraInfo(questionList, w.extraInfo)
    for (const [questionIndex, q] of w.questions.entries()) {
      const enabled = q.enabled !== false
      const preview = element(
        'div',
        '',
        'question-preview' + (enabled ? '' : ' is-disabled')
      )
      const content = element('div', '', 'preview-content')
      const heading = element('div', '', 'preview-heading')
      heading.append(
        element('span', String(questionIndex + 1).padStart(2, '0'), 'preview-number'),
        element('span', questionLabel(q) + (isHiddenQuestion(q) ? ' · Приховано' : ''), 'badge')
      )
      content.append(
        heading,
        element('div', combinedPrompt(q), 'preview-prompt'),
        element('div', 'Очікувана відповідь: ' + answersFor(w, q)[0], 'preview-answer')
      )
      for (const photo of questionPhotos(q))
        content.insertBefore(photoPreview({ photo }), content.lastChild)
      const formText = answerFormText(q)
      if (formText) content.append(element('div', `Answer: ${formText}`, 'hint'))
      const accepted = answersFor(w, q)
      const marked = markedAlternatives(accepted, q.correctAlternatives)
      const soft = accepted.slice(1).filter(value => !marked.includes(normalize(value)))
      if (marked.length) content.append(element('div', 'Також правильні: ' + marked.join(' / '), 'good'))
      if (soft.length) content.append(element('div', 'Допустимі альтернативи: ' + soft.join(' / '), 'lt-alternative-text'))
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
        toggleQuestion(w, q, flag, preview, summaryStats)
      )
      if (q.note) content.append(element('div', 'Пояснення: ' + q.note, 'preview-note'))
      preview.append(content, flag)
      questionList.append(preview)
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
    row.classList.add('dictionary-compact-row')
    row.append(details, actions)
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
  mountWordExtraInfo()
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
  mountWordExtraInfo(w.extraInfo, w.partOfSpeech)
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
$('wordForm').addEventListener('submit', async e => {
  e.preventDefault()
  if (writeBusy) return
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
      savedQuestionCreationDate(box.isNewQuestion, box.sourceQuestion, savedAt),
      '',
      box.readCorrectAlternatives(),
      { ...box.readAnswerSpec(), ...box.readCombination() }
    )
  )
  function fail (msg, box, selector) {
    $('formStatus').textContent = msg
    if (box) {
      selectEditor(box)
      const target = typeof selector === 'string' ? box.querySelector(selector === '.q-type' ? '.q-type-search' : selector) : selector
      if (!target) return
      if (target.numberedFocus) target.numberedFocus()
      else target.focus()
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
    if (q.answerFormPreset === 'custom' && !q.answerHint) {
      fail(`Запитання ${i + 1}: введи власну підказку.`, all[i], '.q-answer-form-hint')
      return
    }
    if (IS_EN && ['bare-infinitive', 'to-infinitive'].includes(q.answerFormPreset)) {
      const expected = normalize(q.answers[0] || (explicitType(q.type) ? '' : term))
      if (expected && /^to /i.test(expected) !== (q.answerFormPreset === 'to-infinitive')) {
        fail(`Запитання ${i + 1}: узгодь очікувану відповідь із вибраною формою інфінітива.`, all[i], '.q-answers')
        return
      }
    }
    if (all[i].photoBusy) {
      fail(`Запитання ${i + 1}: фото ще обробляється.`, all[i], '.q-type')
      return
    }
    if (q.type === 'photo' && !q.photo) {
      fail(`Запитання ${i + 1}: завантаж фото.`, all[i], '.q-pick-photo')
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
    const error = combinationError(q)
    if (error) {
      const match = /^Компонент (\d+):/.exec(error)
      const component = match ? all[i].componentEditor(Number(match[1]) - 2) : null
      const target = component?.querySelector(error.includes('додай фото') ? '.q-pick-photo' : '.q-component-prompt')
      fail(`Запитання ${i + 1}: ${error}`, all[i], target || '.q-type')
      return
    }
    {
      const excluded = new Set(
        [term, ...answersFor({ term }, q)].map(optionKey)
      )
      q.distractors = q.distractors.filter(a => !excluded.has(optionKey(a)))
      const rawAnswers = all[i].querySelector('.q-answers').value
      const rawDistractors = all[i].querySelector('.q-distractors').value
      const correctSlots = questionOptionSlots(rawAnswers)
      const wrongSlots = questionOptionSlots(rawDistractors, true)
      if (correctSlots !== 1 || wrongSlots > MAX_CUSTOM_OPTIONS - 1 || q.distractors.length > MAX_CUSTOM_OPTIONS - 1) {
        fail(
          `Запитання ${i + 1}: одна очікувана відповідь і максимум ${MAX_CUSTOM_OPTIONS - 1} неправильних варіантів.`,
          all[i],
          correctSlots !== 1 ? '.q-answers' : '.q-distractors'
        )
        return
      }
    }
  }
  if (all.some(box => box.hasInactiveContent()) && !confirm('Неактивні компоненти містять текст або фото. Зберегти слово без цих компонентів?')) return
  const data = { term, questions: qs, tags: [...draftTags], extraInfo: $('wordExtraInfo').value.trim(),
    partOfSpeech: cleanPartOfSpeech($('wordPartOfSpeech')?.value) }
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
  // Old saved workspaces may point to a page that no longer exists.
  if (!TAB_NAMES.includes(name) || !$(name)) name = 'dictionary'
  if (name === 'test' && aiSession) {
    if (startedAt !== null && !confirm('Завершити AI-тест без збереження та перейти до звичайного тестування?')) return
    clearAISession()
  }
  selectedTab = name
  if (name !== 'settings') musicPreview = false
  const session = $('trainingSession')
  const showSession = roundOwner === name
  for (const n of TAB_NAMES) {
    const panel = $(n)
    if (panel) panel.hidden = showSession || n !== name
  }
  session.hidden = !showSession
  if (roundOwner) {
    session.dataset.owner = roundOwner
    session.setAttribute('aria-labelledby', roundOwner + 'Tab')
  } else {
    delete session.dataset.owner
    session.setAttribute('aria-labelledby', 'aiTrainingTab')
  }
  if (name === 'test' && !showSession) updateAvailability()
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
  if (!hasManualTesting()) return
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
      if (hiddenQuestionTypes.has(key) || difficultyOf(key) !== level)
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
    [...$('typeFilters').querySelectorAll('input:checked')].map(x => x.value).filter(id => !hiddenQuestionTypes.has(id))
  )
}
function difficultyOptionsAvailable (types = activeTypes()) {
  const levels = new Set([...types].map(difficultyOf))
  return {
    adaptive: levels.has('easy') && levels.has('hard'),
    auto: [...types].some(type => Object.hasOwn(TYPES, type))
  }
}
function syncDifficultyOptions () {
  const available = difficultyOptionsAvailable()
  const adaptive = $('adaptiveDifficulty'),
    auto = $('autoHard')
  adaptive.disabled = !available.adaptive
  adaptive.checked = available.adaptive && difficultyPreferences.adaptive
  const typed = $('typedEnabled').checked
  auto.disabled = !available.auto || typed
  auto.checked = !auto.disabled && difficultyPreferences.auto
  $('typedMixed').disabled = !auto.checked
  $('adaptiveHint').textContent = available.adaptive
    ? ''
    : 'Обери легкі й складні типи.'
  $('autoHardHint').textContent = typed
    ? 'Недоступно у режимі 100%.'
    : available.auto ? '' : 'Обери тип запитань.'
}
// Select a response mechanic only after selecting the original question.
function applyAutoMechanic (w, q) {
  if ($('typedEnabled').checked)
    return { ...q, baseType: q.type, generated: true, autoMechanic: 'typed' }
  if (!$('autoHard').checked || !difficultyOptionsAvailable().auto) return q
  const roll = Math.random()
  // In mixed mode, writing replaces half of the standard-choice share.
  const mixed = $('typedMixed').checked
  if (mixed && roll < 0.25)
    return { ...q, baseType: q.type, generated: true, autoMechanic: 'typed' }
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
        q => q.enabled !== false && questionComponents(q).every(type => types.has(type)) &&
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
  if (!hasManualTesting()) return
  const period = $('creationPeriod');
  const first = $('includeNewQuestions');
  const second = $('includeOldQuestions');
  first.disabled = period.value === 'all';
  second.disabled = first.disabled || !first.checked;
  if (second.disabled) second.checked = false;
}
function updateAvailability () {
  if (!hasManualTesting()) return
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
  if (roundOwner !== 'aiTraining') $('restartTest').disabled = !count
  for (const b of $('testSetup').querySelectorAll('[data-count]'))
    b.setAttribute(
      'aria-pressed',
      String(requested > 0 && Number(b.dataset.count) === requested)
    )
}
function initManualSetupControls () {
  if (!hasManualTesting()) return
  $('testWordCount').addEventListener('input', updateAvailability)
  for (const id of ['creationPeriod', 'includeNewQuestions', 'includeOldQuestions']) {
    $(id).addEventListener('input', syncCreationQuestionOptions)
    $(id).addEventListener('change', updateAvailability)
  }
  syncCreationQuestionOptions()
  for (const b of $('testSetup').querySelectorAll('[data-count]'))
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
}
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
initManualSetupControls()
const DIFFICULTY_SETTINGS = languageKey(
  'language-trainer-difficulty-settings-v1'
)
let savedTypeSelection = null
// Retain legacy preferences independently of the manual setup DOM. Recall
// delay is still shared by both modes for backward compatibility.
const DEFAULT_ROUND_PREFERENCES = Object.freeze({ typed: false, typedRate: 25, delay: false, seconds: 5 })
let savedRoundPreferences = { ...DEFAULT_ROUND_PREFERENCES }
const difficultyPreferences = { auto: true, adaptive: false }
function delayValue () {
  return Math.max(
    1,
    Math.min(30, Math.round(Number($('delaySeconds').value) || 5))
  )
}
function saveDifficultySettings () {
  const current = new Map([...($('typeFilters')?.querySelectorAll('input') || [])].map(i => [i.value, i.checked]))
  savedTypeSelection = Object.fromEntries(Object.keys(TYPES).map(id => [id, current.get(id) ?? savedTypeSelection?.[id] ?? true]))
  if (hasManualTesting()) savedRoundPreferences = {
    typed: $('typedEnabled').checked || (difficultyPreferences.auto && $('typedMixed').checked),
    typedRate: $('typedEnabled').checked ? 100 : 25,
    delay: $('recallDelay').checked,
    seconds: delayValue()
  }
  try {
    localStorage.setItem(
      DIFFICULTY_SETTINGS,
      JSON.stringify({
        types: savedTypeSelection,
        hiddenTypes: [...hiddenQuestionTypes],
        auto: difficultyPreferences.auto,
        adaptive: difficultyPreferences.adaptive,
        // Preserve the existing backup/settings schema.
        ...savedRoundPreferences
      })
    )
    return true
  } catch { return false }
}
function restoreDifficultySettings () {
  try {
    const settings = JSON.parse(
      localStorage.getItem(DIFFICULTY_SETTINGS) || 'null'
    )
    if (settings) {
      for (const id of normalizeHiddenTypes(settings.hiddenTypes)) hiddenQuestionTypes.add(id)
      if (settings.types && typeof settings.types === 'object')
        savedTypeSelection = settings.types
      difficultyPreferences.auto = settings.auto !== false
      difficultyPreferences.adaptive = !!settings.adaptive
      savedRoundPreferences = {
        typed: settings.typed === true,
        typedRate: settings.typedRate === 100 ? 100 : 25,
        delay: !!settings.delay,
        seconds: Math.max(1, Math.min(30, Math.round(Number(settings.seconds) || 5)))
      }
      if (!hasManualTesting()) return
      $('typedEnabled').checked = settings.typed === true && settings.typedRate === 100
      $('typedMixed').checked = settings.typed === true && settings.typedRate !== 100
      // Old standalone 25% mode now belongs to automatic difficulty.
      if ($('typedMixed').checked) difficultyPreferences.auto = true
      $('autoHard').checked = difficultyPreferences.auto
      $('adaptiveDifficulty').checked = difficultyPreferences.adaptive
      $('recallDelay').checked = !!settings.delay
      $('delaySeconds').value = Math.max(
        1,
        Math.min(30, Math.round(Number(settings.seconds) || 5))
      )
    }
  } catch {}
  if (!hasManualTesting()) return
  $('delaySeconds').disabled = !$('recallDelay').checked
  $('typedMixed').disabled = $('typedEnabled').checked || !difficultyPreferences.auto
}
for (const id of [
  'autoHard',
  'adaptiveDifficulty',
  'recallDelay',
  'delaySeconds',
  'typedEnabled',
  'typedMixed'
])
  $(id)?.addEventListener('change', () => {
    if (id === 'autoHard' && !$(id).disabled)
      difficultyPreferences.auto = $(id).checked
    if (id === 'adaptiveDifficulty' && !$(id).disabled)
      difficultyPreferences.adaptive = $(id).checked
    $('delaySeconds').value = delayValue()
    $('delaySeconds').disabled = !$('recallDelay').checked
    if ((id === 'typedEnabled' && $('typedEnabled').checked) ||
        (id === 'autoHard' && !difficultyPreferences.auto))
      $('typedMixed').checked = false
    saveDifficultySettings()
    updateAvailability()
  })
restoreDifficultySettings()
function syncQuestionTypeVisibility() {
  for (const input of $('questionTypeVisibility').querySelectorAll('input'))
    input.checked = !hiddenQuestionTypes.has(input.value)
}
function initQuestionTypeVisibility() {
  const root = $('questionTypeVisibility')
  for (const [id, type] of Object.entries(TYPES)) {
    const label = element('label', '', 'sound-toggle')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.value = id
    label.append(input, typeIcon(id), document.createTextNode(type.label))
    root.append(label)
    input.addEventListener('change', () => {
      const status = $('questionTypeVisibilityStatus')
      if (writeBusy || startedAt !== null || pendingResult || hasDraft()) {
        syncQuestionTypeVisibility()
        status.textContent = 'Заверши тест і збережи або скасуй чернетку слова.'
        return
      }
      if (!input.checked && availableTypes().length <= 1) {
        syncQuestionTypeVisibility()
        status.textContent = 'Залиш хоча б один видимий тип запитань.'
        return
      }
      const wasHidden = hiddenQuestionTypes.has(id)
      if (input.checked) hiddenQuestionTypes.delete(id)
      else hiddenQuestionTypes.add(id)
      if (!saveDifficultySettings()) {
        if (wasHidden) hiddenQuestionTypes.add(id)
        else hiddenQuestionTypes.delete(id)
        syncQuestionTypeVisibility()
        status.textContent = 'Не вдалося зберегти налаштування.'
        return
      }
      drawTypeFilters()
      resetForm() // hasDraft() was checked above; no user content is discarded.
      render()
      syncQuestionTypeVisibility()
      status.textContent = input.checked ? 'Тип знову доступний.' : 'Тип приховано. Збережені запитання та історія не змінені.'
    })
  }
  syncQuestionTypeVisibility()
}
initQuestionTypeVisibility()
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
        // Keep five recent decisive outcomes per word. Alternatives are neutral
        // unless a later attempt on that question was explicitly wrong.
        if (list.length >= 5 || list.includes(false)) continue
        const failed = a.ok !== true || a.verdict === 'wrong' ||
          (Array.isArray(a.attempts) && a.attempts.some(attempt => attempt.verdict === 'wrong'))
        if (!failed && a.verdict === 'alternative') continue
        list.push(!failed)
        latest.set(key, list)
      }
  }
  return shuffled(eligibleWords(source))
    .slice(0, requestedCount())
    .map(w => {
      let qs = w.questions
      if (adaptive) {
        const hits = latest.get(optionKey(w.term)) || [],
          streak = hits.includes(false) ? hits.indexOf(false) : hits.length,
          hardChance = (30 + 10 * Math.min(5, streak)) / 100,
          hard = qs.filter(q => questionDifficulty(q) === 'hard'),
          easy = qs.filter(q => questionDifficulty(q) !== 'hard')
        // Roll only when both levels exist for this word after filtering.
        // Auto mechanics are independent and applied after this choice.
        if (hard.length && easy.length)
          qs = Math.random() < hardChance ? hard : easy
      }
      return {
        id: w.id,
        term: w.term,
        tags: [...(w.tags || [])],
        extraInfo: w.extraInfo || '',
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
  if (!hasManualTesting()) return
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
  beginRound(next, {
    owner: 'test',
    adaptive: $('adaptiveDifficulty').checked && difficultyOptionsAvailable().adaptive,
    delaySeconds: $('recallDelay').checked ? delayValue() : 0
  })
}
// Read shared persisted preferences, not controls on the manual setup page.
function beginAIRound (next) {
  beginRound(next, {
    owner: 'aiTraining',
    delaySeconds: savedRoundPreferences.delay ? savedRoundPreferences.seconds : 0
  })
}
function startAI (request, raw) {
  if (startedAt !== null || pendingResult || writeBusy || switchingLanguage || aiSession)
    throw new Error('Спочатку заверши поточний тест або збереження результатів.')
  if (request?.language !== LANGUAGE) throw new Error('Мова словника змінилася. Створи новий промпт.')
  const next = window.languageTrainerAI.makeAIQueue(request, raw)
  if (!next.length) throw new Error('Немає імпортованих завдань.')
  aiSession = { queue: next }
  beginAIRound(next)
}
function clearAISession () {
  if (!aiSession) return
  cancelDelay()
  aiSession = null
  startedAt = null
  roundAdaptive = false
  queue = []; errors = []; roundAnswers = []
  roundOwner = null
  roundDelaySeconds = 0
  $('testRound').hidden = $('testResult').hidden = true
  $('viewHistory').hidden = false
}
function beginRound (next, { owner, adaptive = false, delaySeconds = 0 }) {
  roundOwner = owner
  roundDelaySeconds = delaySeconds
  roundAdaptive = adaptive
  $('viewHistory').hidden = owner === 'aiTraining'
  $('restartTest').disabled = false
  $('testResult').querySelector('h2').textContent = owner === 'aiTraining' ? 'Результат AI Training' : 'Результат'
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
  $('testResult').hidden = true
  $('testRound').hidden = false
  showTab(owner)
  showQuestion()
  syncMusic()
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
// Only AI phrase exercises use whole-word tiles; ordinary tests retain their settings.
function usesAIWordTiles (w) {
  return !!w.q.aiQuestion && /\s/u.test(normalize(answersFor(w, w.q)[0]))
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
  // If the original candidates are exhausted, add other unique dictionary fragments.
  if (!w.q.aiQuestion && extras.length < trainingMechanics.tileExtras) {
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
// Keep manual mode and attempts local to each question.
let alternativePending = false, alternativeAnswer = '', typedAttempts = [], modeChanges = [], choicesSeen = false
let plannedMode = 'standard', roundOptions = null, savedTypedDraft = ''
function updateAnswerModeButton () {
  const typed = roundMode === 'typed', button = $('toggleAnswerMode')
  button.setAttribute('aria-pressed', String(typed))
  $('answerModeLabel').textContent = typed ? 'Показати варіанти' : 'Вписати самостійно'
  button.title = $('answerModeLabel').textContent
}
function changeRoundMode () {
  if (checked || alternativePending || startedAt === null) return
  const next = roundMode === 'typed' ? (plannedMode === 'tiles' ? 'tiles' : plannedMode === 'spelling' ? 'spelling' : 'standard') : 'typed'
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
    parent.append(element('p', 'Форма відповіді: ' + a.answerFormText, 'muted'))
  if (a.normalizedInfinitive) parent.append(element('p', 'Зараховано інфінітив з/без to.', 'good'))
  if (a.verdict && a.accepted?.length > 1) {
    const marked = markedAlternatives(a.accepted, a.correctAlternatives)
    const soft = a.accepted.slice(1).filter(value => !marked.includes(normalize(value)))
    if (marked.length) parent.append(element('p', 'Також правильні: ' + marked.join(' / '), 'good'))
    if (soft.length) parent.append(element('p', 'Допустимі: ' + soft.join(' / '), 'muted'))
  }
  if (Array.isArray(a.attempts)) {
    const labels = { exact: 'точно', alternative: 'альтернатива', wrong: 'неправильно' }
    const modes = { typed: 'письмово', tiles: 'частини', standard: 'вибір', spelling: 'схожі слова' }
    parent.append(element('p', `Режим: ${modes[a.mechanic] || a.mechanic || '—'} · Підказки: ${a.choicesSeen ? 'показано' : 'не показано'}`, 'muted'))
    if (a.modeChanges?.length) parent.append(element('p', 'Зміни режиму: ' + [a.plannedMechanic, ...a.modeChanges].map(m => modes[m] || '—').join(' → '), 'muted'))
    for (const [i, attempt] of a.attempts.entries())
      parent.append(element('p', `${i + 1}. ${attempt.answer || '—'} · ${attempt.correctAlternative ? 'правильна альтернатива' : labels[attempt.verdict] || '—'} · ${modes[attempt.mechanic] || '—'}${attempt.choicesSeen ? ' · з підказками' : ''}`, attempt.correctAlternative ? 'good' : attempt.verdict === 'alternative' ? 'lt-alternative-text' : 'muted'))
  }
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
  $('toggleAnswerMode').hidden = !!q.aiQuestion && q.autoMechanic === 'typed'
  roundMode = plannedMode = questionMechanic(q)
  $('progress').textContent = `Запитання ${index + 1} з ${queue.length}`
  $('testProgress').max = queue.length
  $('testProgress').value = index
  $('questionType').textContent =
    questionLabel(q) +
    ' · ' +
    questionDifficultyLabel(q) +
    (q.aiQuestion ? ' · AI' : q.generated ? ' · Авто' : '')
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
    const error = element('p', 'Фото недоступне.', 'hint')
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
    heading.append(typeIcon(part.type), element('span', `${i + 1} · ${part.type === 'photo' ? 'Фото' : TYPES[part.type].label}`))
    frame.append(heading)
    if (part.type === 'photo') {
      const img = document.createElement('img')
      img.className = 'photo-question'
      img.alt = 'Зображення для запитання'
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
  $('instruction').textContent = roundMode === 'typed' ? 'Впиши слово або вираз без підказок.' : roundMode === 'tiles' ? 'Склади правильну відповідь із частин.' : roundMode === 'spelling' ? 'Обери правильну відповідь серед схожих за написанням.' : choiceInstruction(hasType(q, 'gap') ? 'gap' : q.type)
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
  $('gapShortage').hidden = true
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
    if (tileWordMode) $('instruction').textContent = 'Склади правильну відповідь із цілих слів.'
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
    if (!q.aiQuestion && options.length < trainingMechanics.choiceMin) {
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
    $('feedback').textContent = 'Це допустима відповідь! Але тут потрібно пригадати інше слово. Спробуй ще або зарахуй цей варіант.'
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
    (isMarkedCorrect() ? 'Правильно! Альтернативну відповідь зараховано.' : verdict === 'alternative' ? 'Допустиму відповідь зараховано.' : ok ? 'Правильно!' : skip ? 'Без відповіді.' : 'Неправильно за записаними варіантами.') +
    '\nОчікувана відповідь: ' + accepted[0]
  $('feedback').className = verdict === 'alternative' ? 'lt-alternative-feedback' : ok ? 'good' : 'bad'
  $('review').append(element('strong', 'Слово: ' + w.term))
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
    index === queue.length - 1 ? 'Показати результат' : 'Далі'
  $('nextAnswer').focus()
}
async function finish () {
  if (startedAt === null) return
  if (!checked && alternativeAnswer) check(false, true)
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
  $('resultSaveStatus').textContent = aiSession
    ? 'AI Training · результат цієї сесії не змінює статистику словника.'
    : answered ? '' : 'Тест без відповідей не додається до історії.'
  let saving = null
  if (answered && !aiSession) {
    pendingResult = record
    saving = savePendingResult()
  }
  $('testRound').hidden = true
  $('testResult').hidden = false
  const alternativeCount = roundAnswers.filter(a => a.verdict === 'alternative').length
  const markedCount = roundAnswers.filter(a => a.correctAlternative).length
  showPerfect(answered > 0 && answered === queue.length && correct === answered && !alternativeCount)
  $('score').textContent = `Точних: ${correct - alternativeCount - markedCount} · Правильних альтернатив: ${markedCount} · Допустимих: ${alternativeCount} · Помилок: ${errors.length}. Пройдено: ${answered} з ${queue.length}.`
  $('mistakes').replaceChildren()
  $('retryMistakes').hidden = !errors.length
  if (roundOwner === 'test') updateAvailability()
  if (errors.length) {
    const title = element('h3', 'Слова для повторення'),
      ul = element('ul')
    for (const w of errors) {
      const li = element('li', '', 'error-item')
      li.append(
        element('strong', w.term + ' · ' + questionLabel(w.q)),
        element('p', combinedPrompt(w.q)),
        element('p', 'Твоя відповідь: ' + (w.answer || '—'), 'bad'),
        element(
          'p',
          'Очікувана відповідь: ' + answersFor(w, w.q)[0],
          'good'
        )
      )
      for (const photo of questionPhotos(w.q))
        li.insertBefore(photoPreview({ photo }), li.children[2])
      ul.append(li)
    }
    $('mistakes').append(title, ul)
  }
  if (saving) await saving
}
$('startTest')?.addEventListener('click', () => start())
$('restartTest').addEventListener('click', () => aiSession ? beginAIRound(aiSession.queue) : start())
$('retryMistakes').addEventListener('click', () => {
  if (aiSession) {
    const next = errors.map(({answer, ...word}) => word)
    if (next.length) beginAIRound(next)
    return
  }
  const ids = new Set(errors.map(e => e.id))
  const source = words.filter(w => ids.has(w.id))
  if (eligibleWords(source).length) start(source)
  else alert('Немає доступних запитань для цих слів.')
})
$('backToSetup').addEventListener('click', () => {
  if (aiSession) {clearAISession(); showTab('aiTraining'); return}
  roundOwner = null
  $('testResult').hidden = true
  showTab('test')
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
            dateText(date) + ' · ' + (a.correctAlternative ? 'Правильна альтернатива' : a.verdict === 'alternative' ? 'Допустима альтернатива' : a.ok ? 'Правильно' : 'Помилка'),
            a.verdict === 'alternative' ? 'lt-alternative-text' : a.ok ? 'good' : 'bad'
          ),
          element('p', a.type || ''),
          element('p', a.prompt || '')
        )
        for (const photo of historyPhotos(a)) item.append(photoPreview({ photo }))
        item.append(
          element('p', 'Твоя відповідь: ' + (a.answer || '—')),
          element('p', a.verdict ? 'Очікувана: ' + ((a.accepted || [])[0] || '—') : 'Допустимі: ' + (a.accepted || []).join(' / '))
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
const TAB_NAMES = [
  'dictionary',
  'test',
  'aiTraining',
  'history',
  'settings'
]
function currentTab () {
  return selectedTab
}
function saveWorkspace () {
  try {
    const manual = hasManualTesting() ? {
      count: $('testWordCount').value,
      creationDefaultsVersion: 2,
      creationPeriod: $('creationPeriod').value,
      includeNewQuestions: $('includeNewQuestions').checked,
      includeOldQuestions: $('creationPeriod').value !== 'all' && $('includeNewQuestions').checked && $('includeOldQuestions').checked,
      tags: [...$('tagFilters').querySelectorAll('input:checked')].map(
        i => i.value
      )
    } : readSavedWorkspace()
    localStorage.setItem(
      WORKSPACE_KEY,
      JSON.stringify({
        ...manual,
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
    if (hasManualTesting()) {
      // Migrate the previous default combination once; keep other saved choices.
      if (p.creationDefaultsVersion !== 2 && p.creationPeriod === 'today' &&
          p.includeNewQuestions === false && p.includeOldQuestions !== true) {
        p.creationPeriod = 'week'
        p.includeNewQuestions = true
        p.includeOldQuestions = true
      }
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
      $('includeNewQuestions').checked = p.includeNewQuestions !== false
      $('includeOldQuestions').checked = $('creationPeriod').value !== 'all' && $('includeNewQuestions').checked && p.includeOldQuestions !== false
      const tags = new Set(Array.isArray(p.tags) ? p.tags : [])
      for (const i of $('tagFilters').querySelectorAll('input'))
        i.checked = tags.has(i.value)
    }
    for (const id of ['dictionaryTag', 'learnedSort']) {
      const value = id === 'learnedSort' ? p.wordRankingSort : p[id]
      if ([...$(id).options].some(o => o.value === value)) $(id).value = value
    }
    for (const id of ['dictionarySearch', 'learnedSearch'])
      if (typeof p[id] === 'string') $(id).value = p[id]
    if (hasManualTesting() && p.creationDefaultsVersion !== 2) saveWorkspace()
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
      $('wordExtraInfo')?.value.trim() ||
      $('wordPartOfSpeech')?.value ||
      draftTags.length ||
      editors().some(
        b =>
          b.photoData ||
          b.photoBusy ||
          b.readCombination().components.length ||
          b.hasInactiveContent() ||
          b.readAnswerSpec?.().answerFormPreset ||
          ['.q-prompt', '.q-answers', '.q-note', '.q-distractors', '.q-alternatives'].some(sel =>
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
      aiSession ? 'Завершити AI-тест без збереження та перемкнути мову?' : 'Завершити поточний тест, зберегти вже перевірені відповіді та перемкнути мову?'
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
    // Keep the legacy runtime isolated, but use a browser-native visual handoff.
    if (window.ltNavigateLanguage) window.ltNavigateLanguage(target)
    else {
      history.replaceState(null, '', '#' + target)
      location.reload()
    }
  } catch (err) {
    window.ltCancelLanguageSwitch?.()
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

// Import dictionary v1. Only types defined in the program are accepted.
function prepareDictionaryImport (data, currentWords, language) {
  const importedAt = new Date().toISOString()
  const fail = message => { throw new Error(message) }
  const text = value => typeof value === 'string' && value.trim().length > 0
  const strings = value => Array.isArray(value) && value.every(text)
  if (!data || data.format !== 'language-trainer-dictionary' || data.version !== 1 ||
      !Array.isArray(data.words))
    fail('Потрібен JSON-файл експорту словника версії 1.')
  if (data.language !== language)
    fail('Мова файлу не відповідає активному словнику (DE / EN).')

  const next = [...currentWords]
  const terms = new Set(currentWords.map(w => optionKey(w.term)))
  const ids = new Set(currentWords.map(w => w.id))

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
      if (combinationError(q)) fail(`Некоректна комбінація у слові «${term}»: ${combinationError(q)}`)
      if (hasType(q, 'gap') && !promptForType(q, 'gap').includes('___'))
        fail(`У запитанні слова «${term}» відсутній пропуск ___.`)

      if (!Object.hasOwn(TYPES, q.type)) fail(`Непідтримуваний тип «${q.type}» у слові «${term}».`)
      if (explicitType(q.type) && !q.answers.length) fail(`Для типу «${q.type}» потрібна явна відповідь.`)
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
  return { next, skipped, added: next.length - currentWords.length }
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

    try {
      const data = JSON.parse(await file.text())
      if (!db || !$('storageStatus').hidden || document.querySelector('main').inert ||
          writeBusy || switchingLanguage || startedAt !== null || pendingResult)
        throw new Error('Дочекайся завантаження словника та завершення поточного тесту.')
      if (hasDraft()) throw new Error('Спочатку збережи або скасуй редагування слова.')
      const result = prepareDictionaryImport(data, words, LANGUAGE)
      // Validate and migrate new records before any write to IndexedDB.
      for (let i = words.length; i < result.next.length; i++) {
        const word = result.next[i]
        if (word.extraInfo !== undefined && typeof word.extraInfo !== 'string')
          throw new Error(`Некоректні форми слова «${word.term}».`)
        for (const q of word.questions) {
          if (q.correctAlternatives !== undefined && (!Array.isArray(q.correctAlternatives) ||
              !q.correctAlternatives.every(value => typeof value === 'string' && value.trim())))
            throw new Error(`Некоректні правильні альтернативи слова «${word.term}».`)
          if (q.extraInfo !== undefined && typeof q.extraInfo !== 'string')
            throw new Error(`Некоректна додаткова інформація слова «${word.term}».`)
        }
        result.next[i] = migrateWordExtraInfo(word)
      }
      if (!result.added) {
        alert(`Нових слів немає. Пропущено: ${result.skipped}.`)
        return
      }
      if (!confirm(`Додати слів: ${result.added}. Пропустити дублікати: ${result.skipped}. ` +
          `Наявні записи не замінюються.`)) return
      if (!(await save(result.next))) throw new Error('Не вдалося записати словник.')
      committed = true
      words = result.next
      render()
      alert(`Додано слів: ${result.added}. Пропущено: ${result.skipped}.`)
    } catch (error) {
      if (!committed) {

        alert(`Не вдалося додати слова з файлу. ${error?.message || 'Невідома помилка.'}`)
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
  if (typeof dictionaryImportBusy !== 'undefined' && dictionaryImportBusy)
    throw new Error('Спочатку заверши імпорт словника.');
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

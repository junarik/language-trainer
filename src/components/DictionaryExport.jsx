import React, { useRef, useState } from 'react'
import {
  createDictionaryExport,
  downloadDictionary
} from '../services/dictionaryExport.js'

export default function DictionaryExport () {
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)

  async function handleExport () {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      const language = ['de', 'en'].find(
        lang =>
          document
            .getElementById(`language${lang.toUpperCase()}`)
            ?.getAttribute('aria-pressed') === 'true'
      )
      if (!language) throw new Error('Спочатку обери мову.')
      const data = await createDictionaryExport(language)
      downloadDictionary(data)
    } catch (error) {
      window.alert(
        `Експорт не виконано. ${error?.message || 'Невідома помилка.'}`
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <button
      type='button'
      onClick={handleExport}
      disabled={busy}
      style={{ whiteSpace: 'nowrap', fontSize: 13, padding: '6px 9px' }}
      title='Експортувати всі збережені слова активної мови, незалежно від фільтрів'
      aria-label='Експортувати всі слова активної мови'
    >
      {busy ? 'Експорт…' : '↓ Експорт'}
    </button>
  )
}

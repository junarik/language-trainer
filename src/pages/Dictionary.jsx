import React from 'react'
import DictionaryExport from '../components/DictionaryExport.jsx'
export default function Dictionary () {
  return (
    <section id='dictionary' role='tabpanel' aria-labelledby='dictionaryTab'>
      <div className='card'>
        <h2 id='formTitle'>Додати слово</h2>
        <form id='wordForm' noValidate>
          <div className='editor-top'>
            <div>
              <label htmlFor='term'>Слово або вираз</label>
              <input
                id='term'
                placeholder='Наприклад, sich bemühen'
                required
                aria-describedby='termDuplicate'
              />
              <p id='termDuplicate' className='bad' role='alert' hidden></p>
            </div>
            <div>
              <label htmlFor='tagInput'>
                {'Теги слова '}
                <span className='muted optional-label'>· необов’язково</span>
              </label>
              <div className='tag-entry'>
                <div className='type-picker tag-picker' id='tagPicker'>
                  <input
                    id='tagInput'
                    type='text'
                    placeholder='Пошук або новий тег…'
                    autoComplete='off'
                    spellCheck={false}
                    role='combobox'
                    aria-autocomplete='list'
                    aria-expanded='false'
                    aria-controls='tagSuggestions'
                  />
                  <button
                    type='button'
                    className='type-picker-toggle'
                    id='tagPickerToggle'
                    aria-label='Відкрити список тегів'
                    aria-controls='tagSuggestions'
                    aria-expanded='false'
                  >
                    <span className='icon' aria-hidden='true'>
                      <svg viewBox='0 0 24 24'>
                        <path d='m6 9 6 6 6-6'></path>
                      </svg>
                    </span>
                  </button>
                  <div
                    id='tagSuggestions'
                    className='type-picker-menu'
                    role='listbox'
                    aria-label='Доступні теги'
                    hidden
                  ></div>
                </div>
                <button
                  type='button'
                  className='icon-btn'
                  id='addTag'
                  title='Додати тег'
                  aria-label='Додати тег'
                >
                  +
                </button>
              </div>
              <div id='wordTags' className='tag-list'></div>
            </div>
          </div>
          <div className='section-head'>
            <h3>
              {'Запитання '}
              <span className='muted' id='editorCount'></span>
            </h3>
            <div className='section-tools'>
              <span className='muted'>
                Одне випадкове завдання на слово за раунд
              </span>
              <button type='button' id='manageTypes'>
                Типи запитань
              </button>
            </div>
          </div>
          <div className='editor-layout'>
            <aside className='question-nav' aria-label='Перелік запитань'>
              <div id='questionList' className='question-list'></div>
              <button type='button' id='addQuestion'>
                + Додати запитання
              </button>
            </aside>
            <div>
              <div id='questionEditors'></div>
              <p id='noQuestion' className='muted' hidden>
                Додай запитання, щоб почати.
              </p>
            </div>
          </div>
          <div className='editor-footer'>
            <span id='formStatus' className='muted' role='status'>
              Зміни зберігаються кнопкою праворуч.
            </span>
            <div className='actions'>
              <button type='button' id='cancelEdit' hidden>
                Скасувати
              </button>
              <button className='primary' id='saveButton' type='submit'>
                Додати
              </button>
            </div>
          </div>
        </form>
      </div>
      <div className='card'>
        <div className='list-head dictionary-head'>
          <h2>
            {'Мої слова '}
            <span id='count' className='muted'></span>
          </h2>
          <div className='dictionary-tools'>
            <div className='word-search'>
              <span className='icon search-symbol' aria-hidden='true'>
                <svg viewBox='0 0 24 24'>
                  <circle cx='10.5' cy='10.5' r='6.5'></circle>
                  <path d='m16 16 4 4'></path>
                </svg>
              </span>
              <input
                id='dictionarySearch'
                type='text'
                placeholder='Пошук слова…'
                aria-label='Пошук слова або виразу'
                autoComplete='off'
                spellCheck={false}
              />
              <button
                id='clearDictionarySearch'
                className='icon-btn search-clear'
                type='button'
                title='Очистити пошук'
                aria-label='Очистити пошук'
                hidden
              >
                <span className='icon' aria-hidden='true'>
                  <svg viewBox='0 0 24 24'>
                    <path d='m6 6 12 12M18 6 6 18'></path>
                  </svg>
                </span>
              </button>
            </div>
            <select
              id='dictionaryTag'
              aria-label='Фільтр словника за тегом'
            ></select>
          </div>
          <div
            style={{
              display: 'flex',
              gap: '7px',
              alignItems: 'center',
              justifySelf: 'end'
            }}
          >
            <button
              id='importDictionary'
              type='button'
              style={{ whiteSpace: 'nowrap', fontSize: 13, padding: '6px 9px' }}
              title='Імпортувати слова з JSON-файлу'
            >
              ↑ Імпорт
            </button>
            <input id='dictionaryImportFile' type='file' accept='.json,application/json' hidden />
            <DictionaryExport />
          </div>
        </div>
        <p id='empty' className='muted' role='status'>
          Словник поки порожній.
        </p>
        <div id='wordList'></div>
      </div>
    </section>
  )
}

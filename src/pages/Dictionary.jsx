import React from 'react'
export default function Dictionary () {
  return (
    <section id='dictionary' role='tabpanel' aria-labelledby='dictionaryTab'>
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
        </div>
        <p id='empty' className='muted' role='status'>
          Словник поки порожній.
        </p>
        <div id='wordList'></div>
      </div>
    </section>
  )
}

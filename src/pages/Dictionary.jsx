import { uiText } from "../i18n/index.js";
import React from 'react'
import './dictionary.css'
export default function Dictionary () {
  return (
    <section id='dictionary' role='tabpanel' aria-labelledby='dictionaryTab'>
      <div className='card'>
        <div className='list-head dictionary-head'>
          <h2 id='dictionaryHeading' tabIndex={-1}>
            {uiText("My words") + " "}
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
                placeholder={uiText("Search words…")}
                aria-label={uiText("Search for a word or expression")}
                autoComplete='off'
                spellCheck={false}
              />
              <button
                id='clearDictionarySearch'
                className='icon-btn search-clear'
                type='button'
                title={uiText("Clear search")}
                aria-label={uiText("Clear search")}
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
              aria-label={uiText("Dictionary tag filter")}
            ></select>
          </div>
        </div>
        <p id='empty' className='muted' role='status'>
          {uiText("The dictionary is empty.")}
        </p>
        <div id='wordList'></div>
        <div id='dictionaryPagination' className='dictionary-pagination' role='navigation' aria-label={uiText("Dictionary pagination")} hidden>
          <div className='dictionary-pagination-meta'>
            <span id='dictionaryPageRange' role='status'></span>
            <label htmlFor='dictionaryPageSize'>
              {uiText("Words per page")}
              <select id='dictionaryPageSize' defaultValue='25'>
                <option value='25'>25</option>
                <option value='50'>50</option>
                <option value='100'>100</option>
              </select>
            </label>
          </div>
          <div id='dictionaryPageButtons' className='dictionary-page-buttons'></div>
        </div>
      </div>
    </section>
  )
}

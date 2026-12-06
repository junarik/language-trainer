import React from 'react'
import DataManagement from '../components/DataManagement.jsx'

export default function Settings () {
  return (
    <section id='settings' role='tabpanel' aria-labelledby='settingsTab' hidden>
      <div className='card' id='trainingMechanicsSettings'>
        <div className='list-head'>
          <h2>Налаштування тестування</h2>
          <button type='button' id='resetTrainingSettings'>Скинути налаштування (Reset)</button>
        </div>
        <p className='hint'>Reset повертає стандартні параметри тестування, механіки й звуку для поточної мови. Словник, історія та Events не видаляються.</p>
        <div className='audio-settings-grid'>
          <div className='setting-block'>
            <h3 className='setting-title'>Вибір відповіді</h3>
            <label htmlFor='trainingChoiceMin'>Мінімум варіантів (4–10)</label>
            <input id='trainingChoiceMin' type='number' min='4' max='10' step='1' defaultValue='5' />
            <label htmlFor='trainingChoiceMax'>Максимум варіантів (4–10)</label>
            <input id='trainingChoiceMax' type='number' min='4' max='10' step='1' defaultValue='8' />
            <p className='hint'>Одна правильна відповідь, решта неправильні. Кількість випадкова в межах діапазону; якщо бракує слів, може бути менше. Власні неправильні варіанти мають пріоритет.</p>
          </div>
          <div className='setting-block'>
            <h3 className='setting-title'>Складання з частин</h3>
            <label htmlFor='trainingTileMin'>Мінімум літер у частині (1–3)</label>
            <input id='trainingTileMin' type='number' min='1' max='3' step='1' defaultValue='2' />
            <label htmlFor='trainingTileMax'>Максимум літер у частині (1–3)</label>
            <input id='trainingTileMax' type='number' min='1' max='3' step='1' defaultValue='3' />
            <label htmlFor='trainingTileExtras'>Кількість зайвих частин (0–15)</label>
            <input id='trainingTileExtras' type='number' min='0' max='15' step='1' defaultValue='3' />
            <p className='hint'>Усі необхідні частини зберігаються; зайві додаються окремо. Кінцева частина слова може бути коротшою.</p>
          </div>
        </div>
        <div className='setting-block' style={{ marginTop: 12 }}>
          <h3 className='setting-title'>Типи запитань</h3>
          <p className='hint'>Зніми галочку, щоб приховати тип у редакторі нових запитань та тестуванні. Збережені запитання залишаються у словнику.</p>
          <div id='questionTypeVisibility' role='group' aria-label='Видимі типи запитань'></div>
          <p id='questionTypeVisibilityStatus' className='hint' role='status'></p>
        </div>
        <p id='trainingSettingsStatus' className='hint' role='status'></p>
      </div>

      <div className='card'>
        <div className='list-head'>
          <h2>Налаштування</h2>
          <span className='badge'>Локально</span>
        </div>
        <p className='muted'>
          Налаштуй звук для навчання. Вибір зберігається у цьому браузері.
        </p>
        <div className='audio-settings-grid'>
          <div className='setting-block'>
            <h3 className='setting-title'>Звукові ефекти</h3>
            <label className='sound-toggle'>
              <input id='answerSound' type='checkbox' defaultChecked />
              {' Звуки правильних і неправильних відповідей'}
            </label>
            <label className='sound-toggle'>
              <input id='celebrationSound' type='checkbox' defaultChecked />
              {' Мелодія за ідеальний результат'}
            </label>
            <div className='audio-volume'>
              <label htmlFor='effectVolume'>Гучність ефектів</label>
              <output id='effectVolumeValue' htmlFor='effectVolume'>
                70%
              </output>
              <input
                id='effectVolume'
                type='range'
                min='0'
                max='100'
                defaultValue='70'
              />
            </div>
            <div className='actions audio-preview'>
              <button id='previewCorrect' type='button'>
                Правильна відповідь
              </button>
              <button id='previewWrong' type='button'>
                Неправильна відповідь
              </button>
              <button id='previewCelebration' type='button'>
                Ідеальний результат
              </button>
            </div>
          </div>
          <div className='setting-block'>
            <h3 className='setting-title'>Фонова музика</h3>
            <label className='sound-toggle'>
              <input id='adaptiveMusic' type='checkbox' defaultChecked />
              {' Музика під час адаптивного тесту'}
            </label>
            <p className='hint'>
              Спокійна інструментальна мелодія без слів. Грає по колу лише в
              адаптивному тесті; при виході з тесту або завершенні вимикається.
              Працює без інтернету.
            </p>
            <div className='audio-volume'>
              <label htmlFor='musicVolume'>Гучність музики</label>
              <output id='musicVolumeValue' htmlFor='musicVolume'>
                25%
              </output>
              <input
                id='musicVolume'
                type='range'
                min='0'
                max='100'
                defaultValue='25'
              />
            </div>
            <div className='actions audio-preview'>
              <button id='previewMusic' type='button' aria-pressed='false'>
                Прослухати мелодію
              </button>
            </div>
            <p id='musicStatus' className='hint' role='status'></p>
          </div>
        </div>
      </div>
      <DataManagement />
    </section>
  )
}

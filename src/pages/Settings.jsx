import { uiText } from "../i18n/index.js";
import React from 'react'
import InterfaceLanguageSettings from '../components/InterfaceLanguageSettings.jsx'
import DataManagement from '../components/DataManagement.jsx'
import TrainingPresetSettings from '../components/training/TrainingPresetSettings.jsx'

export default function Settings () {
  return (
    <section id='settings' role='tabpanel' aria-labelledby='settingsTab' hidden>
      <InterfaceLanguageSettings />
      <TrainingPresetSettings />
      <div className='card' id='trainingMechanicsSettings'>
        <div className='list-head'>
          <h2>{uiText("Training settings")}</h2>
          <button type='button' id='resetTrainingSettings'>{uiText("Reset settings")}</button>
        </div>
        <p className='hint'>{uiText("Reset restores default training and sound settings for the selected study language. Dictionary and history are kept.")}</p>
        <div className='audio-settings-grid'>
          <div className='setting-block'>
            <h3 className='setting-title'>{uiText("Multiple choice")}</h3>
            <label htmlFor='trainingChoiceMin'>{uiText("Minimum options (4–10)")}</label>
            <input id='trainingChoiceMin' type='number' min='4' max='10' step='1' defaultValue='5' />
            <label htmlFor='trainingChoiceMax'>{uiText("Maximum options (4–10)")}</label>
            <input id='trainingChoiceMax' type='number' min='4' max='10' step='1' defaultValue='8' />
            <p className='hint'>{uiText("One expected answer and incorrect options. The number is selected within the range.")}</p>
          </div>
          <div className='setting-block'>
            <h3 className='setting-title'>{uiText("Answer tiles")}</h3>
            <label htmlFor='trainingTileMin'>{uiText("Minimum letters per tile (1–3)")}</label>
            <input id='trainingTileMin' type='number' min='1' max='3' step='1' defaultValue='2' />
            <label htmlFor='trainingTileMax'>{uiText("Maximum letters per tile (1–3)")}</label>
            <input id='trainingTileMax' type='number' min='1' max='3' step='1' defaultValue='3' />
            <label htmlFor='trainingTileExtras'>{uiText("Extra tiles (0–15)")}</label>
            <input id='trainingTileExtras' type='number' min='0' max='15' step='1' defaultValue='3' />
            <p className='hint'>{uiText("All required tiles are kept; extras are added separately. The last fragment may be shorter.")}</p>
          </div>
        </div>
        <div className='setting-block' style={{ marginTop: 12 }}>
          <h3 className='setting-title'>{uiText("Question types")}</h3>
          <p className='hint'>{uiText("Uncheck a type to hide it. Saved questions remain in the dictionary.")}</p>
          <div id='questionTypeVisibility' role='group' aria-label={uiText("Visible question types")}></div>
          <p id='questionTypeVisibilityStatus' className='hint' role='status'></p>
        </div>
        <p id='trainingSettingsStatus' className='hint' role='status'></p>
      </div>

      <div className='card'>
        <div className='list-head'>
          <h2>{uiText("Settings")}</h2>
          <span className='badge'>{uiText("Local")}</span>
        </div>
        <p className='muted'>
          {uiText("Adjust training sounds. Your choice is saved in this browser.")}
        </p>
        <div className='audio-settings-grid'>
          <div className='setting-block'>
            <h3 className='setting-title'>{uiText("Sound effects")}</h3>
            <label className='sound-toggle'>
              <input id='answerSound' type='checkbox' defaultChecked />
              {" " + uiText("Sounds for correct and incorrect answers")}
            </label>
            <label className='sound-toggle'>
              <input id='celebrationSound' type='checkbox' defaultChecked />
              {" " + uiText("Perfect score melody")}
            </label>
            <div className='audio-volume'>
              <label htmlFor='effectVolume'>{uiText("Effects volume")}</label>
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
                {uiText("Correct answer")}
              </button>
              <button id='previewWrong' type='button'>
                {uiText("Incorrect answer")}
              </button>
              <button id='previewCelebration' type='button'>
                {uiText("Perfect score")}
              </button>
            </div>
          </div>
        </div>
      </div>
      <DataManagement />
    </section>
  )
}

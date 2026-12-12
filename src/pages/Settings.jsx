import { uiText } from "../i18n/index.js";
import React from 'react'
import InterfaceLanguageSettings from '../components/InterfaceLanguageSettings.jsx'
import ChatGPTConnectionSettings from '../components/ChatGPTConnectionSettings.jsx'
import DataManagement from '../components/DataManagement.jsx'
import SettingsTabs from '../components/SettingsTabs.jsx'

export default function Settings () {
  return (
    <section id='settings' role='tabpanel' aria-labelledby='settingsTab' hidden>
      <SettingsTabs>
        <InterfaceLanguageSettings />
        <ChatGPTConnectionSettings />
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
      </SettingsTabs>
    </section>
  )
}

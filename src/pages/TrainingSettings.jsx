import { uiText } from "../i18n/index.js";
import React from 'react';
import TrainingPresetSettings from '../components/training/TrainingPresetSettings.jsx';

// Keep the mechanics controls mounted: the legacy runtime initializes them once.
export default function TrainingSettings() {
  return (
    <section id='trainingSettings' role='tabpanel' aria-labelledby='trainingSettingsTab' hidden>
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

    </section>
  );
}

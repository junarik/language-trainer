import { uiText } from "../i18n/index.js";
import React from 'react';
import TrainingPresetSettings from '../components/training/TrainingPresetSettings.jsx';
import './training-settings.css';

export default function TrainingSettings() {
  return (
    <section id='trainingSettings' role='tabpanel' aria-labelledby='trainingSettingsTab' hidden>
      <header className='settings-page-hero'>
        <div><h2 className='workspace-page-title'>{uiText("Training settings")}</h2><p>{uiText("Choose a practice mode to personalize your next tests.")}</p></div>
        <svg className='settings-hero-art' viewBox='0 0 150 100' fill='none' aria-hidden='true'>
          <ellipse cx='76' cy='90' rx='54' ry='5' fill='#d2e8e4'/>
          <rect x='19' y='12' width='112' height='70' rx='14' fill='#e0f3ef' stroke='#9acdc3' strokeWidth='2'/>
          <rect x='32' y='24' width='86' height='46' rx='8' fill='white'/>
          {[34,47,60].map((y,i)=><g key={y}><path d={`M43 ${y}h64`} stroke='#b8dcd5' strokeWidth='3' strokeLinecap='round'/><circle cx={[59,91,70][i]} cy={y} r='6' fill={['#e9b64d','#5ca5e1','#168f80'][i]} stroke='white' strokeWidth='2'/></g>)}
          <path d='M137 10v12m-6-6h12M9 55v10m-5-5h10' stroke='#168f80' strokeWidth='2.5' strokeLinecap='round'/>
        </svg>
      </header>
      <TrainingPresetSettings />
    </section>
  );
}

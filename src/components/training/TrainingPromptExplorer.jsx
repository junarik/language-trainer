import React, { useCallback } from 'react';
import PromptExplorer from '../prompts/PromptExplorer.jsx';
import { TRAINING_PROMPT_KINDS, createTrainingPromptPreview, splitTrainingPrompt } from '../../services/trainingPromptPreview.js';

export default function TrainingPromptExplorer({ mode, modeName, config }) {
  const buildPreview = useCallback((kind, language) => ({
    ...createTrainingPromptPreview(kind, mode, language, config),
    badge: kind === 'image' ? '' : modeName,
    note: kind === 'image'
      ? 'This is the actual text instruction sent with an uploaded image. No image is included in this preview.'
      : 'Uses the selected mode and saved exercise settings, with example vocabulary instead of your personal words. Live input data varies by test.'
  }), [mode, modeName, config]);
  return <PromptExplorer kinds={TRAINING_PROMPT_KINDS} buildPreview={buildPreview} splitPrompt={splitTrainingPrompt}
    description="Inspect the instructions and JSON structure used to generate your training exercises." />;
}

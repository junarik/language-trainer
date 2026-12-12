import React, { useCallback } from 'react';
import { uiLocale } from '../../i18n/index.js';
import { LESSON_PROMPT_KINDS, createLessonPromptPreview } from '../../services/lessons/promptPreview.js';
import { splitStructuredPrompt } from '../../services/structuredPromptPreview.js';
import PromptExplorer from './PromptExplorer.jsx';

export default function LessonPromptExplorer({ level, unitCount, language }) {
  const buildPreview = useCallback((kind, studyLanguage) => createLessonPromptPreview(kind, studyLanguage, { level, unitCount, explanationLanguage: uiLocale }), [level, unitCount]);
  return <PromptExplorer initialLanguage={language} kinds={LESSON_PROMPT_KINDS} buildPreview={buildPreview} splitPrompt={splitStructuredPrompt}
    description="Inspect the prompts for each stage of course creation, from planning to final assessment." />;
}

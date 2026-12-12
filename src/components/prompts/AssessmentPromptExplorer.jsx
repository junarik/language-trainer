import React, { useCallback } from 'react';
import { uiLocale } from '../../i18n/index.js';
import { ASSESSMENT_PROMPT_KINDS, createAssessmentPromptPreview } from '../../services/assessments/promptPreview.js';
import { splitStructuredPrompt } from '../../services/structuredPromptPreview.js';
import PromptExplorer from './PromptExplorer.jsx';

export default function AssessmentPromptExplorer({ level, category, topic, language }) {
  const buildPreview = useCallback((kind, studyLanguage) => createAssessmentPromptPreview(kind, studyLanguage, { level, category, topic, locale: uiLocale }), [level, category, topic]);
  return <PromptExplorer initialLanguage={language} kinds={ASSESSMENT_PROMPT_KINDS} buildPreview={buildPreview} splitPrompt={splitStructuredPrompt}
    description="Inspect exercise generation and AI grading instructions for assessments." />;
}

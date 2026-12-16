import React, { useCallback, useEffect, useState } from 'react';
import { uiLocale, uiText } from '../i18n/index.js';
import { readStudyLanguage } from '../services/studyLanguage.js';
import { readPresets } from '../services/trainingPresets.js';
import { savePromptReviews } from '../services/promptReview.js';
import { readCurrentPromptReviews } from '../services/currentPromptReviews.js';
import { TRAINING_PROMPT_KINDS, createTrainingPurposePreview, splitTrainingReviewPrompt } from '../services/trainingPromptPreview.js';
import { LESSON_PROMPT_KINDS, createLessonPromptPreview } from '../services/lessons/promptPreview.js';
import { ASSESSMENT_PROMPT_KINDS, createAssessmentPromptPreview } from '../services/assessments/promptPreview.js';
import { LEVELS, MAX_UNITS } from '../services/lessons/curriculum.js';
import { ASSESSMENT_DURATIONS } from '../services/assessments/sampling.js';
import { TOPICS, TOPIC_LABELS } from '../services/assessments/policy.js';
import { splitStructuredPrompt } from '../services/structuredPromptPreview.js';
import PromptExplorer from '../components/prompts/PromptExplorer.jsx';
import TrainingPromptArchitecture from '../components/prompts/TrainingPromptArchitecture.jsx';
import { Button, SelectField } from '../components/ui/index.js';
import './ai-prompts.css';

const families = [
  {
    id: 'training',
    label: 'AI Training',
    detail: 'Practice, Gold Challenge and image extraction',
    icon: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
    kinds: TRAINING_PROMPT_KINDS,
    split: splitTrainingReviewPrompt
  },
  {
    id: 'lessons',
    label: 'AI Lessons',
    detail: 'Course planning and lesson creation',
    icon: 'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v15',
    kinds: LESSON_PROMPT_KINDS,
    split: splitStructuredPrompt
  },
  {
    id: 'assessments',
    label: 'AI Assessments',
    detail: 'Exercise generation and AI grading',
    icon: 'M5 3h14v18H5zM8 8l2 2 5-5M8 15h8M8 18h5',
    kinds: ASSESSMENT_PROMPT_KINDS,
    split: splitStructuredPrompt
  }
];

// Adapt the page's simple value/label pairs to the shared native select.
function PreviewSelect({ label, value, onChange, options }) {
  return (
    <SelectField label={uiText(label)} value={value} onChange={event => onChange(event.target.value)}>
      {options.map(([id, title]) => (
        <option key={id} value={id}>{uiText(title)}</option>
      ))}
    </SelectField>
  );
}

function PromptArtwork() {
  return <svg className="prompt-explorer-art" viewBox="0 0 120 86" fill="none" aria-hidden="true">
    <ellipse cx="61" cy="78" rx="41" ry="4" fill="#d5eae6" />
    <rect x="22" y="10" width="78" height="62" rx="11" fill="#e2f2ef" stroke="#9acdc3" strokeWidth="1.5" />
    <rect x="30" y="17" width="62" height="46" rx="6" fill="white" />
    <path d="M45 31l-8 9 8 9m32-18 8 9-8 9M65 29l-9 22" stroke="#168f80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M105 7v12m-6-6h12M12 50v10m-5-5h10" stroke="#d7a643" strokeWidth="2.5" strokeLinecap="round" />
  </svg>;
}

function PromptFamilyPicker({ selected, onSelect }) {
  return (
    <div className="prompt-family-grid" role="group" aria-label={uiText('Prompt category')}>
      {families.map(item => (
        <Button
          key={item.id}
          className={`prompt-family prompt-family-${item.id}`}
          aria-pressed={selected === item.id}
          onClick={() => onSelect(item.id)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={item.icon} />
          </svg>
          <strong>{uiText(item.label)}</strong>
          <span>{uiText(item.detail)}</span>
        </Button>
      ))}
    </div>
  );
}

const levels = LEVELS.map(level => [level, level]);

export default function AIPrompts() {
  const [active, setActive] = useState(false);
  const [familyId, setFamilyId] = useState('training');
  const [trainingView, setTrainingView] = useState('architecture');
  const [trainingPreviewTarget, setTrainingPreviewTarget] = useState(null);
  const [trainingPreviewSection, setTrainingPreviewSection] = useState('all');
  const [architectureModule, setArchitectureModule] = useState('base:ROLE & LANGUAGE');
  const [language, setLanguage] = useState(readStudyLanguage);
  const [presets, setPresets] = useState(readPresets);
  const [reviewed, setReviewed] = useState(readCurrentPromptReviews);
  const [hideReviewed, setHideReviewed] = useState(true);
  const [writtenType, setWrittenType] = useState('saved');
  const [lessonLevel, setLessonLevel] = useState('A2');
  const [unitCount, setUnitCount] = useState(3);
  const [assessmentMinutes, setAssessmentMinutes] = useState(30);
  const [category, setCategory] = useState('ielts');
  const [topic, setTopic] = useState(TOPICS.ielts[0]);
  const family = families.find(item => item.id === familyId);
  useEffect(() => { savePromptReviews(reviewed); }, [reviewed]);

  function openTrainingInputData(purpose) {
    if (!purpose) return;
    setTrainingPreviewTarget(purpose);
    setTrainingPreviewSection('input-data-link');
    setTrainingView('preview');
  }

  function openTrainingOutputExample(purpose) {
    if (!purpose) return;
    setTrainingPreviewTarget(purpose);
    setTrainingPreviewSection('output-example-link');
    setTrainingView('preview');
  }

  function toggleReviewed(text) {
    setReviewed(previous => {
      const next = new Set(previous);
      if (next.has(text)) next.delete(text);
      else next.add(text);
      return next;
    });
  }

  // Keep the legacy panel mounted, but build previews only while visiting it.
  // Read saved settings again on entry; preview controls never save preferences.
  useEffect(() => {
    function onTab(event) {
      const visible = event.detail === 'aiPrompts';
      if (visible) setPresets(readPresets());
      setActive(visible);
    }
    window.addEventListener('trainer:tab', onTab);
    if (!document.getElementById('aiPrompts')?.hidden) onTab({ detail: 'aiPrompts' });
    return () => window.removeEventListener('trainer:tab', onTab);
  }, []);

  const buildPreview = useCallback((kind, studyLanguage) => {
    if (familyId === 'lessons') {
      return createLessonPromptPreview(kind, studyLanguage, {
        level: lessonLevel, unitCount, explanationLanguage: uiLocale
      });
    }
    if (familyId === 'assessments') {
      return createAssessmentPromptPreview(kind, studyLanguage, {
        minutes: assessmentMinutes, category, topic, locale: uiLocale
      });
    }
    return createTrainingPurposePreview(kind, studyLanguage, writtenType === 'saved' ? presets : {
      ...presets, written: { ...presets.written, type: writtenType }
    });
  }, [familyId, lessonLevel, unitCount, assessmentMinutes, category, topic, presets, writtenType]);

  return (
    <section id="aiPrompts" role="tabpanel" aria-labelledby="aiPromptsTab" hidden className="ai-prompts-page">
      <header className="ai-prompts-hero">
        <div>
          <span className="prompt-explorer-kicker">{uiText('AI transparency')}</span>
          <h2 className="workspace-page-title">{uiText('AI Prompts')}</h2>
          <p>{uiText('Explore the instructions behind training, lessons and assessments in one place.')}</p>
        </div>
        <PromptArtwork />
      </header>

      <PromptFamilyPicker selected={familyId} onSelect={setFamilyId} />

      {active && familyId === 'training' && <div className="architecture-view-switch" role="group" aria-label="Training prompt view">
        <Button variant="selection" aria-pressed={trainingView === 'architecture'} onClick={() => setTrainingView('architecture')}>Prompt Blocks</Button>
        <Button variant="selection" aria-pressed={trainingView === 'preview'} onClick={() => { setTrainingPreviewTarget(null); setTrainingPreviewSection('all'); setTrainingView('preview'); }}>Prompts to AI</Button>
      </div>}
      {active && familyId === 'training' && trainingView === 'architecture' && <TrainingPromptArchitecture
        language={language} onLanguageChange={setLanguage} presets={writtenType === 'saved' ? presets : { ...presets, written: { ...presets.written, type: writtenType } }}
        selected={architectureModule} onSelect={setArchitectureModule} onOpenInputData={openTrainingInputData} onOpenOutputExample={openTrainingOutputExample}
        reviewed={reviewed} onToggleReviewed={toggleReviewed} hideReviewed={hideReviewed} onHideReviewedChange={setHideReviewed}
      />}
      {active && (familyId !== 'training' || trainingView === 'preview') && <PromptExplorer key={familyId}
        initialKind={familyId === 'training' ? trainingPreviewTarget : null}
        initialSection={familyId === 'training' ? trainingPreviewSection : null}
        fullPromptOnly={familyId === 'training'}
        kinds={family.kinds}
        splitPrompt={family.split}
        buildPreview={buildPreview}
        language={language}
        onLanguageChange={setLanguage}
        reviewed={reviewed}
        onToggleReviewed={toggleReviewed}
        hideReviewed={hideReviewed}
        onHideReviewedChange={setHideReviewed}
      >
        {kind => (familyId !== 'training' || kind === 'written' || kind.endsWith(':written')) && <div className="prompt-explorer-controls prompt-preview-context">
          {familyId === 'training' && <div className="training-written-variants" role="group" aria-label={uiText('Written Recall question type (preview)')}>
            <strong>{uiText('Written Recall question type (preview)')}</strong>
            <div className="training-purpose-variant-grid">
              {[['saved', 'Use saved setting'], ['gap', 'Missing word'], ['definition', 'Word explanation'], ['mixed', 'Mixed question types']].map(([value, label]) =>
                <Button key={value} variant="selection" aria-pressed={writtenType === value} onClick={() => setWrittenType(value)}>{uiText(label)}</Button>)}
            </div>
          </div>}
          {familyId === 'lessons' && <>
            <PreviewSelect label="Language level" value={lessonLevel} onChange={setLessonLevel} options={levels} />
            <PreviewSelect label="Number of units" value={unitCount} onChange={value => setUnitCount(Number(value))}
              options={Array.from({ length: MAX_UNITS }, (_, i) => [i + 1, String(i + 1)])} />
          </>}
          {familyId === 'assessments' && <>
            <PreviewSelect label="Time limit" value={assessmentMinutes} onChange={value => setAssessmentMinutes(Number(value))} options={ASSESSMENT_DURATIONS.map(value => [value, `${value} min`])} />
            <PreviewSelect label="Assessment topic" value={category}
              onChange={value => { setCategory(value); setTopic(TOPICS[value][0]); }}
              options={Object.entries(TOPIC_LABELS)} />
            <PreviewSelect label="Topic" value={topic} onChange={setTopic}
              options={TOPICS[category].map(value => [value, value])} />
          </>}
        </div>}
      </PromptExplorer>}
    </section>
  );
}

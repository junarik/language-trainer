import React from 'react';
import {uiText} from '../../i18n/index.js';
import {Button, SelectField} from '../ui/index.js';
import {TOPICS, TOPIC_LABELS} from '../../services/assessments/policy.js';
import {AUTO_TOPIC, STUDY_PERIODS} from '../../services/assessments/setup.js';
import {ASSESSMENT_DURATIONS} from '../../services/assessments/sampling.js';

function DurationSelection({minutes, onSelect, busy}) {
  return (
    <fieldset>
      <legend>{uiText('How much time do you have?')}</legend>
      <div className="assessment-option-grid assessment-duration-grid">
        {ASSESSMENT_DURATIONS.map(value => (
          <Button key={value} variant="selection" aria-pressed={minutes === value}
            disabled={busy} onClick={() => onSelect(value)}>
            <strong>{value}</strong><small>{uiText('minutes')}</small>
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function PeriodSelection({period, onSelect, busy}) {
  return (
    <fieldset>
      <legend>{uiText('When did you learn the words?')}</legend>
      <div className="assessment-option-grid assessment-period-grid">
        {STUDY_PERIODS.map(option => (
          <Button key={option.days} variant="selection" aria-pressed={period === option.days}
            disabled={busy} onClick={() => onSelect(option.days)}>
            <strong>{uiText(option.label)}</strong>
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function TopicSelection({settings, onChange, busy}) {
  const automatic = settings.category === AUTO_TOPIC;
  const options = [[AUTO_TOPIC, 'AI chooses'], ...Object.entries(TOPIC_LABELS)];
  const icons = {auto: '✦', ielts: '▤', gaming: '◇', casual: '☕'};

  function selectCategory(category) {
    onChange({...settings, category, topic: category === AUTO_TOPIC ? '' : TOPICS[category][0]});
  }

  return (
    <fieldset className="assessment-topic-selection">
      <legend>{uiText('Assessment topic')}</legend>
      <div className="assessment-option-grid assessment-topic-grid">
        {options.map(([category, label]) => (
          <Button key={category} variant="selection" aria-pressed={settings.category === category}
            disabled={busy} onClick={() => selectCategory(category)}>
            <span aria-hidden="true">{icons[category]}</span>
            <strong>{uiText(label)}</strong>
            {category === AUTO_TOPIC && <small>{uiText('Based on your words')}</small>}
          </Button>
        ))}
      </div>
      {automatic ? (
        <p className="assessment-auto-topic-note">
          {uiText('AI will choose a natural topic for your sampled vocabulary before preparing the assessment.')}
        </p>
      ) : (
        <SelectField label={uiText('Topic')} value={settings.topic} disabled={busy}
          onChange={event => onChange({...settings, topic: event.target.value})}>
          {TOPICS[settings.category].map(topic => <option key={topic} value={topic}>{uiText(topic)}</option>)}
        </SelectField>
      )}
    </fieldset>
  );
}

function PlanSummary({plan}) {
  return (
    <div className="assessment-plan-summary" role="status">
      <strong>{plan.canGenerate
        ? uiText('{0} minutes · {1} sampled words', plan.minutes, plan.count)
        : uiText('{0} more words needed', Math.max(0, plan.minimumCount - plan.eligible.length))}</strong>
      <span>{uiText('{0} eligible words', plan.eligible.length)}</span>
      <span>{plan.canGenerate
        ? uiText('A random sample of your learned vocabulary will be tested. Only successfully assessed words earn a medal.')
        : uiText('Choose a longer period or learn more words. Every assessment requires at least {0} eligible words.', plan.minimumCount)}</span>
    </div>
  );
}

export default function AssessmentSetup({settings, onChange, plan, busy, onSubmit}) {
  const change = (key, value) => onChange({...settings, [key]: value});
  return (
    <form className="card assessment-form assessment-quick-setup lt-core-ui" onSubmit={onSubmit}>
      <h3>{uiText('Create an assessment')}</h3>
      <PeriodSelection period={settings.period} busy={busy} onSelect={period => change('period', period)} />
      <DurationSelection minutes={settings.minutes} busy={busy} onSelect={minutes => change('minutes', minutes)} />
      <TopicSelection settings={settings} onChange={onChange} busy={busy} />
      <details className="assessment-optional-setup">
        <summary>{uiText('Add custom context (optional)')}</summary>
        <label>{uiText('Additional topic details (optional)')}
          <input value={settings.detail} maxLength={500} disabled={busy}
            placeholder={uiText('For example: The Witcher 3')} onChange={event => change('detail', event.target.value)} />
        </label>
      </details>
      <PlanSummary plan={plan} />
      <Button type="submit" variant="primary" disabled={busy || !plan.canGenerate}>
        {uiText('Generate assessment')} →
      </Button>
    </form>
  );
}

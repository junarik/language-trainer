import React from 'react';
import { uiText } from '../i18n/index.js';
import { modelGuidance, modelRatings, recommendedOtherModels } from './modelGuidance.js';
import './model-guidance.css';

const ratingLabels = ['Resource efficiency', 'Speed', 'Answer quality'];

function ModelRatings({ model }) {
  const ratings = modelRatings(model);
  if (!ratings) return <p>{uiText('Ratings not available.')}</p>;
  return (
    <div className="lt-model-ratings">
      {ratingLabels.map((label, index) => (
        <div className="lt-model-rating" key={label}>
          <span>{uiText(label)}</span>
          <span className="lt-model-stars" aria-hidden="true">
            <span>{'★'.repeat(ratings[index])}</span>{'☆'.repeat(5 - ratings[index])}
          </span>
          <span className="lt-model-score">{ratings[index]}/5</span>
        </div>
      ))}
    </div>
  );
}

export default function ModelGuidance({ model, models }) {
  if (!model) return null;
  const [label, description, suggestedUse] = modelGuidance(model);
  const otherModels = recommendedOtherModels(models, model);
  return (
    <aside className="lt-model-guidance lt-core-ui" aria-label={uiText('AI model guidance')}>
      <div aria-live="polite">
        <strong>{model.name} · {uiText(label)}</strong>
        <p>{uiText(description)} {uiText(suggestedUse)}</p>
        <ModelRatings model={model} />
      </div>
      {otherModels.length > 0 && <details>
        <summary>{uiText('Compare recommended alternatives')}</summary>
        <dl>
          {otherModels.map(item => {
            const [tag, summary, use] = modelGuidance(item);
            return <React.Fragment key={item.slug}>
              <dt>{item.name} · {uiText(tag)}</dt>
              <dd>{uiText(summary)} {uiText(use)}<ModelRatings model={item} /></dd>
            </React.Fragment>;
          })}
        </dl>
      </details>}
      <p className="lt-model-guidance-note">{uiText('Stars are rough editorial estimates, not measured benchmarks. More stars mean better estimated efficiency, speed or answer quality. Efficiency is a resource-use proxy, not a raw token count. Actual results and plan usage depend on the task and settings.')}
        {' '}<a href="https://developers.openai.com/api/docs/models/all" target="_blank" rel="noopener noreferrer">{uiText('Model documentation')}</a>
        {' · '}<a href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">{uiText('Manage usage')}</a>
      </p>
    </aside>
  );
}

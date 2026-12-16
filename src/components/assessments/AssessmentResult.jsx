import React from 'react';
import { uiText } from '../../i18n/index.js';
import { MEDAL_TYPES } from '../../services/goldMastery.js';
import { assessmentScore } from '../../services/assessments/model.js';
import { medalForSubmission } from '../../services/assessments/policy.js';
import { passedAssessmentWords } from '../../services/assessments/rewards.js';
import { isSampled } from '../../services/assessments/sampling.js';

export default function AssessmentResult({ assessment }) {
  const score = assessmentScore(assessment);
  const medal = MEDAL_TYPES.find(type => type.kind === medalForSubmission(assessment));
  const passed = passedAssessmentWords(assessment).length;
  const sampled = isSampled(assessment);
  return (
    <div className="assessment-score">
      <strong>{score.points}/{score.max}</strong>
      <span>{uiText('Total points')}</span>
      {medal && (
        <div className={`assessment-reward-preview ${medal.kind}`}>
          {passed > 0 && (
            <span className={`word-medal word-medal-${medal.kind}`} aria-hidden="true">
              <span className="word-medal-face">{medal.symbol}</span>
            </span>
          )}
          <div>
            <strong>{uiText(medal.label)}</strong>
            <p>{uiText('{0} of {1} selected words passed', passed, assessment.words.length)}</p>
            <small>{passed > 0
              ? uiText('Passed words earn this medal, even if they already have a medal of this type.')
              : uiText('No words qualified for this medal.')}</small>
          </div>
        </div>
      )}
      {sampled && assessment.poolCount > assessment.words.length && (
        <small>{uiText('{0} other words were not sampled. No result or medal was assigned to them.', assessment.poolCount - assessment.words.length)}</small>
      )}
      {assessment.timing?.reason === 'timeout' && <small>{uiText('Time expired. Only completed answers were assessed for medals.')}</small>}
      {assessment.timing?.reason === 'early' && <small>{uiText('Submitted unfinished. Only completed answers were assessed for medals.')}</small>}
    </div>
  );
}

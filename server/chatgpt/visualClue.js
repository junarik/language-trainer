import { allowedTrainingAnswers, trainingChoiceCount } from '../../src/services/aiPrompts.js';
import { ConnectionError } from './protocol.js';
import { AI_MAX_WORDS, buildAIPrompt, parseAIExercises } from '../../src/services/aiTraining.js';

// A large test is generated in modest text batches to reduce the chance of a
// truncated model response. This is not a user-facing word count restriction.
export const VISUAL_BATCH_SIZE = 6;
export function validateVisualRequest(request, id) {
  if (!request || request.requestId !== id || request.type !== 'illustration' || request.answerMode !== 'standard' ||
      !['en','de'].includes(request.language) || request.format !== 'language-trainer-ai-request' || request.version !== 2 ||
      !Array.isArray(request.allowedQuestionTypes) || request.allowedQuestionTypes.length !== 1 || request.allowedQuestionTypes[0] !== 'illustration' ||
      !Array.isArray(request.words) || !request.words.length || request.words.length > AI_MAX_WORDS ||
      new Set(request.words.map(w => w?.id)).size !== request.words.length ||
      request.words.some(w => !w || typeof w.id !== 'string' || !w.id || typeof w.term !== 'string' || !w.term.trim() || w.term.length > 300 ||
        (w.mechanic !== undefined && w.mechanic !== 'standard') || (w.questionType !== undefined && w.questionType !== 'illustration'))) throw new ConnectionError('invalid_request');
  try {
    const modes = allowedTrainingAnswers(request);
    if (modes.length !== 1 || modes[0] !== 'standard' || request.words.some(w => trainingChoiceCount(request, w) !== 4)) throw new Error('Invalid visual answer settings');
  } catch { throw new ConnectionError('invalid_request'); }
  return request;
}
export async function generateVisualClue(request, model, profileId, signal, { generateText }) {
  validateVisualRequest(request, request.requestId);
  const questions = [];
  for (let i = 0; i < request.words.length; i += VISUAL_BATCH_SIZE) {
    signal.throwIfAborted();
    const batch = { ...request, words: request.words.slice(i, i + VISUAL_BATCH_SIZE) };
    const raw = await generateText(buildAIPrompt(batch), model, profileId, signal);
    signal.throwIfAborted();
    questions.push(...parseAIExercises(raw, batch, { requireSvg: true }));
  }
  const complete = JSON.stringify({format:'language-trainer-ai-exercises',version:2,requestId:request.requestId,language:request.language,type:request.type,answerMode:request.answerMode,questions});
  parseAIExercises(complete, request);
  return complete;
}

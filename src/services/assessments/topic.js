import {parseResponse} from './model.js';
import {TOPICS} from './policy.js';
import {topicPrompt} from './prompts.js';

function validTopic(data) {
  return data !== null && typeof data === 'object' && !Array.isArray(data) &&
    Object.keys(data).length === 2 && Object.hasOwn(data, 'category') &&
    Object.hasOwn(data, 'topic') && typeof data.category === 'string' &&
    Object.hasOwn(TOPICS, data.category) &&
    typeof data.topic === 'string' && data.topic.trim().length > 0 &&
    data.topic.length <= 120 && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(data.topic);
}

// Resolve the topic before persistence or section generation. The original
// sample and its section allocations are preserved, even if AI suggests a
// theme that was not in the manual preset list.
export async function resolveAssessmentTopic(assessment, detail, requestId, generate, signal) {
  signal?.throwIfAborted();
  const raw = await generate(topicPrompt(assessment, detail, requestId), signal);
  signal?.throwIfAborted();
  const {category, topic} = parseResponse(raw, requestId, 0, validTopic);
  return {...assessment, topic: topic.trim(), topicCategory: category};
}

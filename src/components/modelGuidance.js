// General model positioning: https://developers.openai.com/api/docs/models/all
// Suggested uses are Language Trainer recommendations, not benchmark results.
const guidance = Object.freeze({
  'gpt-6.3-astra': ['Advanced reasoning', 'For demanding tasks.', 'Try for complex language exercises and quality reviews.'],
  'gpt-6.2-sol': ['Recommended starting point', 'Balances capability and efficiency.', 'Try for Standard Practice, Written Recall and everyday lessons.'],
  'gpt-6.2-astra': ['Advanced reasoning', 'For complex professional tasks.', 'Try for difficult exercises and reviewing linguistic quality.'],
  'gpt-6.1-terra': ['Visual reasoning', 'Designed for efficient visual and text tasks.', 'Try for importing vocabulary and context from photos.'],
  'gpt-6.1-sol': ['Balanced alternative', 'Designed for complex work with lower cost than Astra.', 'Try for everyday training and lessons.'],
  'gpt-6-astra': ['Advanced reasoning', 'Designed for demanding professional tasks.', 'Try for challenging exercises and quality checks.'],
  'gpt-6-sol': ['General-purpose alternative', 'Supports complex workflows.', 'Try for regular vocabulary exercises.'],
  'gpt-6-luna': ['Efficiency-focused', 'Designed for focused, high-volume tasks.', 'Try for straightforward vocabulary exercises.'],
  'gpt-5.6-luna': ['Efficiency-focused', 'Designed for cost-sensitive tasks.', 'Try for simple vocabulary operations.'],
});

function modelKey(model) {
  // Match exact normalized IDs or names; never guess capabilities of new models.
  const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, '-');
  for (const value of [model?.slug, model?.name]) {
    const key = normalize(value);
    if (Object.hasOwn(guidance, key)) return key;
  }
  return null;
}

export function modelGuidance(model) {
  const key = modelKey(model);
  if (key) return guidance[key];
  return ['Not yet described', 'No model-specific guidance is available.', 'Compare results on your own vocabulary before choosing.'];
}

// Editorial estimates based on general model positioning, not measured results.
// Efficiency is a resource-use proxy, not a prediction of raw token counts.
const ratings = Object.freeze({
  'gpt-6.3-astra': [1, 2, 5],
  'gpt-6.2-sol': [3, 4, 4],
  'gpt-6.2-astra': [1, 2, 5],
  'gpt-6.1-terra': [4, 5, 3],
  'gpt-6.1-sol': [3, 4, 4],
  'gpt-6-astra': [1, 2, 5],
  'gpt-6-sol': [3, 4, 4],
  'gpt-6-luna': [5, 5, 3],
  'gpt-5.6-luna': [5, 5, 2],
});

export function modelRatings(model) {
  const key = modelKey(model);
  return key ? [...ratings[key]] : null;
}

// One representative per use case, in preferred order; older models are fallbacks.
const recommendationGroups = [
  ['gpt-6.2-sol', 'gpt-6.1-sol', 'gpt-6-sol'],
  ['gpt-6.3-astra', 'gpt-6.2-astra', 'gpt-6-astra'],
  ['gpt-6.1-terra'],
  ['gpt-6-luna', 'gpt-5.6-luna'],
];

export function recommendedModels(models) {
  const representatives = recommendationGroups.flatMap(group => {
    for (const key of group) {
      const candidate = models.find(item => modelKey(item) === key);
      if (candidate) return [candidate];
    }
    return [];
  });
  // Keep the connection usable if only new, not-yet-described models are offered.
  return representatives.length ? representatives : models.slice(0, 4);
}

export function resolveRecommendedModel(models, selectedSlug) {
  const options = recommendedModels(models);
  return options.find(item => item.slug === selectedSlug) || options[0];
}

export function recommendedOtherModels(models, selected) {
  const selectedKey = modelKey(selected);
  return recommendedModels(models).filter(item => item.slug !== selected?.slug &&
    !recommendationGroups.some(group => group.includes(selectedKey) && group.includes(modelKey(item))));
}

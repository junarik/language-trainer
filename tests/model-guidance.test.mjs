import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelGuidance, modelRatings, recommendedOtherModels, recommendedModels, resolveRecommendedModel } from '../src/components/modelGuidance.js';

test('all nine displayed models have specific guidance', () => {
  for (const name of ['GPT-6.3-Astra','GPT-6.2-Sol','GPT-6.2-Astra','GPT-6.1 Terra','GPT-6.1-Sol','GPT-6-Astra','GPT-6-Sol','GPT-6-Luna','GPT-5.6-Luna']) {
    assert.notEqual(modelGuidance({name})[0], 'Not yet described');
  }
  assert.equal(modelGuidance({slug:'gpt-6.2-sol'})[0], 'Recommended starting point');
});
test('unknown models are not assigned invented guidance', () => {
  for (const model of [undefined, {slug:'gpt-99-astra'}, {slug:'constructor'}]) {
    assert.equal(modelGuidance(model)[0], 'Not yet described');
  }
});


test('model star estimates are bounded and unknown models are unrated', () => {
  for (const name of ['GPT-6.3-Astra','GPT-6.2-Sol','GPT-6.2-Astra','GPT-6.1 Terra','GPT-6.1-Sol','GPT-6-Astra','GPT-6-Sol','GPT-6-Luna','GPT-5.6-Luna']) {
    const scores = modelRatings({name});
    assert.equal(scores.length, 3);
    assert.ok(scores.every(score => Number.isInteger(score) && score >= 1 && score <= 5));
  }
  assert.equal(modelRatings({slug:'unknown'}), null);
  assert.equal(modelRatings(undefined), null);
  const scores = modelRatings({slug:'gpt-6.2-sol'});
  scores[0] = 0;
  assert.equal(modelRatings({slug:'gpt-6.2-sol'})[0], 3);
});


test('comparison shows one available representative per use case without duplicating selection', () => {
  const models = ['gpt-6-astra', 'gpt-6.2-astra', 'gpt-6.3-astra', 'gpt-6.1-sol',
    'gpt-6.2-sol', 'gpt-6-sol', 'gpt-6.1-terra', 'gpt-5.6-luna', 'gpt-6-luna', 'unknown']
    .map(slug => ({slug}));
  const ids = selected => recommendedOtherModels(models, {slug:selected}).map(item => item.slug);
  assert.deepEqual(ids('gpt-6.3-astra'), ['gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna']);
  assert.deepEqual(ids('gpt-6.1-sol'), ['gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna']);
  assert.deepEqual(ids('unknown'), ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna']);
  assert.deepEqual(recommendedOtherModels([{slug:'gpt-6-astra'}, {slug:'gpt-5.6-luna'}], {slug:'unknown'}).map(item => item.slug), ['gpt-6-astra', 'gpt-5.6-luna']);
  assert.deepEqual(recommendedOtherModels([{slug:'unknown'}], {slug:'unknown'}), []);
});


test('dropdown and request selection use the same available shortlist', () => {
  const models = ['gpt-6-astra', 'gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-sol',
    'gpt-6.1-terra', 'gpt-6-luna', 'gpt-5.6-luna', 'unknown'].map(slug => ({slug}));
  assert.deepEqual(recommendedModels(models).map(m => m.slug),
    ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna']);
  assert.equal(resolveRecommendedModel(models, 'gpt-6.3-astra').slug, 'gpt-6.3-astra');
  assert.equal(resolveRecommendedModel(models, 'gpt-6.1-sol').slug, 'gpt-6.2-sol');
  assert.equal(resolveRecommendedModel([{slug:'gpt-6-astra'}], 'missing').slug, 'gpt-6-astra');
  assert.equal(resolveRecommendedModel([{slug:'new-model'}], null).slug, 'new-model');
  assert.equal(resolveRecommendedModel([], null), undefined);
  assert.equal(recommendedModels(Array.from({length:6}, (_, i) => ({slug:`unknown-${i}`}))).length, 4);
});

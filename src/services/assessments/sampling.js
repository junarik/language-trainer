// Time budgets control the amount of assessed vocabulary, not the reward.
// First and last sections choose one of the existing exercise mechanics.
export const SAMPLED_FORMAT = 'sampled-v1';
export const isSampled = assessment => assessment?.format === SAMPLED_FORMAT;
export const ASSESSMENT_DURATIONS = Object.freeze([20, 30, 45]);
export const MINIMUM_ELIGIBLE_WORDS = 60;

// [section kind, minimum targets, maximum targets]. The two open-ended
// grouped tasks assess several terms in one answer, not one essay per word.
const BUDGETS = {
  20: [['early', 2, 3], ['gaps', 2, 5], ['transformation', 1, 2], ['final', 1, 2]],
  30: [['early', 2, 4], ['gaps', 2, 6], ['collocations', 1, 3], ['transformation', 1, 2], ['sentence', 1, 3], ['final', 1, 2]],
  45: [['early', 2, 5], ['gaps', 2, 7], ['collocations', 1, 4], ['transformation', 1, 3], ['sentence', 1, 3], ['discrimination', 1, 2], ['situation', 1, 3], ['final', 1, 3]],
};

// Structural sample limits also validate assessments saved before the pool gate.
export function sampleBudget(minutes, available) {
  const budget = BUDGETS[minutes];
  if (!ASSESSMENT_DURATIONS.includes(minutes) || !Number.isSafeInteger(available) || available < 0) {
    throw new Error('Invalid assessment duration or vocabulary size.');
  }
  const minimumCount = budget.reduce((sum, [, min]) => sum + min, 0);
  const maximumCount = budget.reduce((sum, [, , max]) => sum + max, 0);
  const count = available < minimumCount ? 0 : Math.min(available, maximumCount);
  return {count, minimumCount, maximumCount};
}

// Creation requires a broader vocabulary pool than the timed sample itself.
// Do not use this gate to validate or resume existing assessments.
export function assessmentCreationBudget(minutes, available) {
  const budget = sampleBudget(minutes, available);
  return {
    ...budget,
    minimumCount: MINIMUM_ELIGIBLE_WORDS,
    count: available < MINIMUM_ELIGIBLE_WORDS ? 0 : budget.count,
  };
}

export function sampleAllocation(minutes, count) {
  const {count: allowed} = sampleBudget(minutes, count);
  if (!count || allowed !== count) throw new Error('Invalid assessment sample size.');
  const budget = BUDGETS[minutes];
  const sections = budget.map(([kind, min]) => ({kind, count: min}));
  let remaining = count - sections.reduce((sum, section) => sum + section.count, 0);
  while (remaining > 0) {
    for (const [i, section] of sections.entries()) {
      if (remaining && section.count < budget[i][2]) {
        section.count++;
        remaining--;
      }
    }
  }
  return sections;
}

export function sampledSections(words, minutes, early, final) {
  let offset = 0;
  return sampleAllocation(minutes, words.length).map(({kind, count}) => {
    const wordIds = words.slice(offset, offset + count).map(word => word.id);
    offset += count;
    return {kind: kind === 'early' ? early : kind === 'final' ? final : kind,
      wordIds, material: null, answers: {}, grades: null};
  });
}

import { isSampled } from './sampling.js';
// Legacy timed-assessment contracts: retained for saved records and backups.
export const WORD_COUNTS = Object.freeze([60, 120, 180]);
export const DURATIONS = Object.freeze([20, 30, 45, 60]);
export const LEVELS = Object.freeze(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

// Historical medal-first configurations. Not used by new assessment setup.
const REWARD_OPTIONS = Object.freeze({
    platinum: Object.freeze({ levels: Object.freeze(LEVELS.slice(2, 4)), counts: WORD_COUNTS, durations: DURATIONS }),
    diamond: Object.freeze({
        levels: Object.freeze(LEVELS.slice(4)),
        counts: Object.freeze(WORD_COUNTS.filter(n => n >= 120)),
        durations: Object.freeze(DURATIONS.filter(n => n >= 45)),
    }),
});
// Version of the last medal-first contract.
export const REWARD_POLICY_VERSION = 2;
const LEGACY_REWARD_LEVELS = Object.freeze({
    platinum: LEVELS,
    diamond: Object.freeze(LEVELS.slice(3)),
});
export const TARGET_MEDALS = Object.freeze(Object.keys(REWARD_OPTIONS));
export function rewardOptions(targetMedal) {
    if (!TARGET_MEDALS.includes(targetMedal)) throw new Error('Invalid assessment reward.');
    return REWARD_OPTIONS[targetMedal];
}
export function validRewardSelection({ targetMedal, level, count, minutes }, policyVersion = REWARD_POLICY_VERSION) {
    if (!TARGET_MEDALS.includes(targetMedal)) return false;
    const options = rewardOptions(targetMedal);
    if (policyVersion !== 1 && policyVersion !== REWARD_POLICY_VERSION) return false;
    const levels = policyVersion === 1 ? LEGACY_REWARD_LEVELS[targetMedal] : options.levels;
    return levels.includes(level) && options.counts.includes(count) && options.durations.includes(minutes);
}
export const TOPICS = Object.freeze({
    ielts: ['Education', 'Technology', 'Environment', 'Health and society', 'Work and economy', 'Culture and media'],
    gaming: ['Fantasy and RPGs', 'Strategy and survival', 'Game design', 'Quests and exploration', 'Multiplayer and teamwork'],
    casual: ['Everyday life', 'Travel and transport', 'Restaurants and food', 'Shopping and services', 'Friends and relationships', 'Hobbies and leisure'],
});
export const TOPIC_LABELS = Object.freeze({ ielts: 'IELTS-style topics', gaming: 'Video game topics', casual: 'Casual topics' });
// Older timed assessments did not store a chosen medal. Preserve their original
// reward contract, including results already awarded under the previous policy.
export function assessmentTarget(a) {
    if (!a.timing) return null;
    if (isSampled(a)) return 'assessment';
    return a.targetMedal ?? (a.words.length >= 120 && a.timing.minutes >= 45 ? 'diamond' : 'platinum');
}
export const deadline = a => a.timing?.startedAt ? Date.parse(a.timing.startedAt) + a.timing.minutes * 60_000 : null;
export const secondsLeft = (a, now = Date.now()) => deadline(a) === null ? null : Math.max(0, Math.ceil((deadline(a) - now) / 1000));
// All newly graded timed work earns the unified medal. The old rule is
// consulted only to display a historical graded result, never for a new award.
export function medalForSubmission(a) {
    if (!a.timing?.submittedAt) return null;
    if (isSampled(a) || a.awardKind === 'assessment' || a.status !== 'graded') return 'assessment';
    return a.timing.reason === 'complete' ? assessmentTarget(a) : 'platinum';
}
export function validTiming(t, status) {
    if (!t || Object.keys(t).length !== 4 || !['minutes','startedAt','submittedAt','reason'].every(k => Object.hasOwn(t,k)) || !DURATIONS.includes(t.minutes)) return false;
    const validDate = x => typeof x === 'string' && Number.isFinite(Date.parse(x));
    if (t.startedAt !== null && !validDate(t.startedAt)) return false;
    if (status === 'preparing') return t.startedAt === null && t.submittedAt === null && t.reason === null;
    if (status === 'ready') return t.submittedAt === null && t.reason === null;
    if (!validDate(t.startedAt) || !validDate(t.submittedAt) || Date.parse(t.submittedAt) < Date.parse(t.startedAt)) return false;
    const expired = Date.parse(t.submittedAt) >= Date.parse(t.startedAt) + t.minutes * 60_000;
    return expired ? t.reason === 'timeout' : ['complete','early'].includes(t.reason);
}
// Limit the amount of material per AI request and keep one final mini-essay.
export function timedSections(words, kinds, random) {
    const shuffled = [...words];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const remaining = words.length - 6;
    const counts = [.25,.36,.19,.08,.06].map(p => Math.floor(p * remaining));
    counts.push(remaining - counts.reduce((a,b) => a+b,0),3,3);
    let offset = 0;
    return kinds.flatMap((kind,i) => {
        const bucket = shuffled.slice(offset,offset += counts[i]);
        const size = i < 3 ? 10 : i < 6 ? 6 : 3;
        const sections = [];
        const batches = Math.ceil(bucket.length / size);
        for (let j = 0; j < batches; j++) sections.push({kind,wordIds:bucket.slice(Math.floor(j*bucket.length/batches),Math.floor((j+1)*bucket.length/batches)).map(w=>w.id),material:null,answers:{},grades:null});
        return sections;
    });
}

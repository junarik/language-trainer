// Stable settings for new timed assessments. Legacy assessments remain readable.
export const WORD_COUNTS = Object.freeze([60, 120, 180]);
export const DURATIONS = Object.freeze([20, 30, 45, 60]);
export const TOPICS = Object.freeze({
    ielts: ['Education', 'Technology', 'Environment', 'Health and society', 'Work and economy', 'Culture and media'],
    gaming: ['Fantasy and RPGs', 'Strategy and survival', 'Game design', 'Quests and exploration', 'Multiplayer and teamwork'],
    casual: ['Everyday life', 'Travel and transport', 'Restaurants and food', 'Shopping and services', 'Friends and relationships', 'Hobbies and leisure'],
});
export const TOPIC_LABELS = Object.freeze({ ielts: 'IELTS-style topics', gaming: 'Video game topics', casual: 'Casual topics' });
export const medalCeiling = (count, minutes) => count >= 120 && minutes >= 45 ? 'diamond' : 'platinum';
export const deadline = a => a.timing?.startedAt ? Date.parse(a.timing.startedAt) + a.timing.minutes * 60_000 : null;
export const secondsLeft = (a, now = Date.now()) => deadline(a) === null ? null : Math.max(0, Math.ceil((deadline(a) - now) / 1000));
export const medalForSubmission = a => !a.timing?.submittedAt ? null : a.timing.reason === 'complete' ? medalCeiling(a.words.length, a.timing.minutes) : 'platinum';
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

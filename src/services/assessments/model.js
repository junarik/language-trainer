import { WORD_COUNTS, LEVELS, TOPICS, deadline, validTiming, timedSections, validRewardSelection, REWARD_POLICY_VERSION } from './policy.js';
import { SAMPLED_FORMAT, ASSESSMENT_DURATIONS, isSampled, sampleBudget, sampleAllocation, sampledSections, assessmentCreationBudget, MINIMUM_ELIGIBLE_WORDS } from './sampling.js';
// Assessment material, progress and grading are independent of AI Training.
export const ASSESSMENT_KEY = 'ai-assessments-v1';
export const TYPES = Object.freeze({ matching: 'Word-to-Context Matching', ordering: 'Sentence Ordering', correction: 'Error Correction', gaps: 'Contextual Gap Filling', collocations: 'Collocations', transformation: 'Sentence Transformation', sentence: 'Sentence Writing', discrimination: 'Semantic Discrimination', situation: 'Situational Response', reading: 'Reading Comprehension', writing: 'Guided Writing' });
export const EARLY = ['matching', 'ordering', 'correction'];
export const FINAL = ['reading', 'writing'];
export const OPEN = ['transformation', 'sentence', 'discrimination', 'situation', 'reading', 'writing'];
export { LEVELS };
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const keys = (x, fields) => object(x) && Object.keys(x).length === fields.length && fields.every(k => Object.hasOwn(x, k));
const text = (x, max = 2000) => typeof x === 'string' && !!x.trim() && x.length <= max;
const array = (x, min, max, check) => Array.isArray(x) && x.length >= min && x.length <= max && x.every(check);
const date = x => typeof x === 'string' && Number.isFinite(Date.parse(x));
export const normalized = x => x.normalize('NFC').trim().replace(/\s+/gu, ' ');
const termKey = x => normalized(x).toLowerCase();
const unique = x => new Set(x).size === x.length;
export const wordCount = x => (x.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;
export function dateKey(value) {
    const d = new Date(value);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function eligibleWords(words, { from = '', to = '', medals }) {
    return words.filter(w => text(w.term, 300) && text(w.id, 200) && w.medals?.some(m => medals.includes(m.kind) && date(m.earnedAt) && (!from || dateKey(m.earnedAt) >= from) && (!to || dateKey(m.earnedAt) <= to)));
}
export function shuffled(values, random = Math.random) {
    const out = [...values];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
// A new assessment stores only the random sample; the source pool size is
// retained for honest reporting, never as evidence of tested knowledge.
export function createSampledAssessment({id, language, topic, topicCategory, words, minutes, random = Math.random, now = new Date().toISOString()}) {
    if (!Array.isArray(words) || !words.every(w => text(w?.id, 200) && text(w?.term, 300)) ||
        !unique(words.map(w => w.id)) || !unique(words.map(w => termKey(w.term)))) {
        throw new Error('Invalid assessment vocabulary pool.');
    }
    const {count} = assessmentCreationBudget(minutes, words.length);
    if (!count) throw new Error(`At least ${MINIMUM_ELIGIBLE_WORDS} learned words are required for a new assessment.`);
    const selected = shuffled(words, random).slice(0, count).map(({id, term}) => ({id, term}));
    const early = EARLY[Math.floor(random() * EARLY.length)];
    const final = FINAL[Math.floor(random() * FINAL.length)];
    const assessment = {
        format: SAMPLED_FORMAT, id, revision: 1, language, topic: topic.trim(), topicCategory,
        createdAt: now, poolCount: words.length, words: selected,
        sections: sampledSections(selected, minutes, early, final), status: 'preparing',
        timing: {minutes, startedAt: null, submittedAt: null, reason: null},
    };
    if (!validAssessment(assessment, language)) throw new Error('Invalid assessment settings.');
    return assessment;
}

export function createAssessment({ id, language, topic, level, words, minutes, topicCategory, targetMedal, random = Math.random, now = new Date().toISOString() }) {
    const timed = minutes !== undefined || topicCategory !== undefined || targetMedal !== undefined;
    if (!Array.isArray(words) || (timed ? !validRewardSelection({targetMedal, level, count: words.length, minutes}) || !Object.hasOwn(TOPICS, topicCategory) : words.length < 6 || words.length > 30) || typeof topic !== 'string')
        throw new Error('Invalid assessment settings.');
    const selected = words.map(w => ({ id: w.id, term: w.term }));
    const kinds = [EARLY[Math.floor(random() * EARLY.length)], 'gaps', 'collocations', 'transformation', 'sentence', 'discrimination', 'situation', FINAL[Math.floor(random() * FINAL.length)]];
    if (timed) {
        const assessment = {id, revision:1, language, topic:topic.trim(), topicCategory, targetMedal, rewardPolicyVersion: REWARD_POLICY_VERSION, level, createdAt:now, words:selected, sections:timedSections(selected,kinds,random), status:'preparing', timing:{minutes,startedAt:null,submittedAt:null,reason:null}};
        if (!validAssessment(assessment,language)) throw new Error('Invalid assessment settings.');
        return assessment;
    }
    // Every selected word is assigned to a scored task, not just mentioned in a passage.
    const buckets = kinds.map(() => []), order = shuffled(selected, random);
    const priority = [1, 1, 0, 0, 2, 3, 4, 5, 6, 7, 7, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3];
    order.forEach((w, i) => buckets[priority[i]].push(w.id));
    // Small assessments reuse words in distinct contexts to make all sections possible.
    buckets.forEach((bucket, i) => { const min = i === 1 || i === 7 || (i === 0 && kinds[0] === 'matching') ? 2 : 1; for (const w of order) {
        if (bucket.length >= min)
            break;
        if (!bucket.includes(w.id))
            bucket.push(w.id);
    } });
    const assessment = { id, revision: 1, language, topic: topic.trim(), level, createdAt: now, words: selected, sections: kinds.map((kind, i) => ({ kind, wordIds: buckets[i], material: null, answers: {}, grades: null })), status: 'preparing' };
    if (!validAssessment(assessment, language))
        throw new Error('Invalid assessment settings.');
    return assessment;
}
export function minimumWords(kind, level) {
    // New assessments have no CEFR requirement. These are task-size safeguards,
    // not proficiency thresholds. Preserve the word limits of old records.
    if (level === undefined) return ({reading:40, writing:40, sentence:8, discrimination:15, situation:20})[kind] ?? 1;
    const advanced = LEVELS.indexOf(level) >= 2;
    if (kind === 'reading' || kind === 'writing')
        return advanced ? 60 : 25;
    if (kind === 'sentence')
        return advanced ? 12 : 7;
    if (kind === 'discrimination')
        return advanced ? 15 : 8;
    if (kind === 'situation')
        return advanced ? 20 : 10;
    return 1;
}
const validWordIds = (ids, allowed) => array(ids, 1, allowed.length, id => allowed.includes(id)) && unique(ids);
const expectedKeys = ['prompt', 'wordIds', 'accepted', 'tokens', 'rubric'];
export function validMaterial(material, section) {
    if (!keys(material, ['passage', 'items', 'bank']) || typeof material.passage !== 'string' || material.passage.length > 6000 || !array(material.bank, 0, 30, x => text(x, 300)) || !unique(material.bank.map(termKey)))
        return false;
    const { kind, wordIds } = section, grouped = ['reading', 'writing', 'situation'].includes(kind), open = OPEN.includes(kind);
    if (!array(material.items, grouped ? 1 : wordIds.length, grouped ? 1 : wordIds.length, item => {
        if (!keys(item, expectedKeys) || !text(item.prompt, 2000) || !validWordIds(item.wordIds, wordIds) || (!grouped && item.wordIds.length !== 1) || !array(item.accepted, open ? 0 : 1, open ? 0 : 8, x => text(x, 500)) || !unique(item.accepted.map(normalized)) || !array(item.tokens, kind === 'ordering' ? 3 : 0, kind === 'ordering' ? 18 : 0, x => text(x, 150) && !/\s/u.test(x)) || typeof item.rubric !== 'string' || item.rubric.length > 1500 || (open && !text(item.rubric, 1500)))
            return false;
        if (kind === 'ordering' && item.accepted.some(answer => !sameTokenOrder(answer, item.tokens)))
            return false;
        if (['correction', 'transformation'].includes(kind) && !/\*\*[^*]+\*\*/.test(item.prompt))
            return false;
        return true;
    }))
        return false;
    const covered = material.items.flatMap(x => x.wordIds);
    if (covered.length !== wordIds.length || !unique(covered) || !wordIds.every(id => covered.includes(id)))
        return false;
    if (kind === 'gaps') {
        const markers = [...material.passage.matchAll(/\[\[(\d+)\]\]/g)].map(m => m[1]);
        if (!text(material.passage, 6000) || markers.length !== material.items.length || markers.some((m, i) => m !== String(i + 1)))
            return false;
    }
    else if (kind === 'reading') {
        if (!text(material.passage, 6000))
            return false;
    }
    else if (material.passage !== '')
        return false;
    if (['gaps', 'matching', 'collocations'].includes(kind)) {
        if (material.bank.length < material.items.length || !material.items.every(item => material.bank.some(b => normalized(b) === normalized(item.accepted[0]))))
            return false;
        if (material.items.some((item, i) => material.items.some((other, j) => i !== j && item.accepted.some(a => other.accepted.some(b => normalized(a) === normalized(b))))))
            return false;
        if (!unique(material.items.map(i => termKey(i.accepted[0]))))
            return false;
    }
    else if (material.bank.length)
        return false;
    return true;
}
// Every accepted arrangement must use all supplied tokens exactly once.
function sameTokenOrder(answer, tokens) {
    const parts = normalized(answer).split(' '), flat = tokens.map(normalized);
    return parts.slice().sort().join('\u0000') === flat.slice().sort().join('\u0000');
}
export function validGrades(grades, section, timed = false) {
    const perWord = timed && OPEN.includes(section.kind);
    return array(grades, section.material.items.length, section.material.items.length, g => keys(g, perWord ? ['points','feedback','passedWordIds'] : ['points','feedback']) && Number.isInteger(g.points) && g.points >= 0 && g.points <= 2 && text(g.feedback,2000)) && (!perWord || grades.every((g,i) => {
        const ids = section.material.items[i].wordIds;
        return array(g.passedWordIds,0,ids.length,id=>ids.includes(id)) && unique(g.passedWordIds) && (g.points === 2 ? g.passedWordIds.length === ids.length : g.points === 0 ? !g.passedWordIds.length : g.passedWordIds.length < ids.length);
    }));
}
export function missedGrade(section, timed) {
    return {points:0,feedback:'Answer incomplete or missing.',...(timed && OPEN.includes(section.kind) ? {passedWordIds:[]} : {})};
}
export function gradeTimedSection(a,index,grades) {
    const s = a.sections[index];
    if (!validGrades(grades,s,!!a.timing)) throw new Error('Invalid assessment AI response.');
    if (a.timing && !OPEN.includes(s.kind)) return closedGrades(s).map((g,i)=>answerReady(s,i,a.level)?g:missedGrade(s,true));
    return a.timing ? grades.map((g,i)=>answerReady(s,i,a.level)?g:missedGrade(s,true)) : grades;
}

export function validAssessment(a, language) {
    const timed = Object.hasOwn(a || {}, 'timing');
    const sampled = isSampled(a);
    const fields = ['id','revision','language','topic','createdAt','words','sections','status'];
    if (sampled) fields.push('format','poolCount');
    else fields.push('level');
    if (timed) fields.push('timing','topicCategory');
    // Old timed records keep their original result unless graded after 04G.
    if (timed && !sampled && Object.hasOwn(a,'awardKind')) {
        fields.push('awardKind');
        if (a.status !== 'graded' || a.awardKind !== 'assessment') return false;
    }
    // Optional only for records saved before explicit medal selection was introduced.
    if (timed && !sampled && Object.hasOwn(a, 'targetMedal')) fields.push('targetMedal');
    const versioned = timed && !sampled && Object.hasOwn(a, 'rewardPolicyVersion');
    if (versioned) {
        fields.push('rewardPolicyVersion');
        if (a.rewardPolicyVersion !== REWARD_POLICY_VERSION || !Object.hasOwn(a, 'targetMedal')) return false;
    }
    if (!keys(a, fields) || (timed && (!validTiming(a.timing,a.status) || !Object.hasOwn(TOPICS,a.topicCategory))) || !text(a.id, 200) || !Number.isSafeInteger(a.revision) || a.revision < 1 || a.language !== language || !['de', 'en'].includes(language) || !text(a.topic, 600) || (!sampled && !LEVELS.includes(a.level)) || !date(a.createdAt) || !array(a.words, sampled ? 6 : timed ? 60 : 6, timed && !sampled ? 180 : 30, w => keys(w, ['id', 'term']) && text(w.id, 200) && text(w.term, 300)) || !unique(a.words.map(w => w.id)) || !unique(a.words.map(w => termKey(w.term))) || !['preparing', 'ready', 'submitted', 'graded'].includes(a.status))
        return false;
    if (sampled && (!timed || !ASSESSMENT_DURATIONS.includes(a.timing.minutes) || !Number.isSafeInteger(a.poolCount) || a.poolCount < a.words.length || sampleBudget(a.timing.minutes, a.poolCount).count !== a.words.length)) return false;
    if (timed && !sampled && !WORD_COUNTS.includes(a.words.length)) return false;
    if (timed && Object.hasOwn(a, 'targetMedal') && !validRewardSelection({
        targetMedal: a.targetMedal, level: a.level, count: a.words.length, minutes: a.timing.minutes,
    }, versioned ? a.rewardPolicyVersion : 1)) return false;
    const ids = a.words.map(w => w.id);
    if (!array(a.sections, sampled ? 4 : 8, timed ? 40 : 8, (s) => keys(s, ['kind', 'wordIds', 'material', 'answers', 'grades']) && Object.hasOwn(TYPES, s.kind) && validWordIds(s.wordIds, ids) && object(s.answers) && (s.material === null ? Object.keys(s.answers).length === 0 && s.grades === null : validMaterial(s.material, s) && Object.entries(s.answers).every(([i, v]) => /^(0|[1-9]\d*)$/.test(i) && Number(i) < s.material.items.length && typeof v === 'string' && v.length <= 12000) && (s.grades === null || validGrades(s.grades, s, timed)))))
        return false;
    const kinds = a.sections.map(s => s.kind);
    const groups = kinds.filter((k,i)=>i===0||k!==kinds[i-1]);
    if (sampled) {
        const allocation = sampleAllocation(a.timing.minutes, a.words.length);
        if (a.sections.length !== allocation.length || !a.sections.every((section,i) => {
            const {kind,count} = allocation[i];
            return section.wordIds.length === count && (kind === 'early' ? EARLY.includes(section.kind) : kind === 'final' ? FINAL.includes(section.kind) : kind === section.kind);
        }) || !ids.every(id => a.sections.some(s => s.wordIds.includes(id)))) return false;
    } else if (!EARLY.includes(groups[0]) || groups.slice(1,7).join() !== 'gaps,collocations,transformation,sentence,discrimination,situation' || !FINAL.includes(groups[7]) || groups.length !== 8 || !ids.every(id=>a.sections.some(s=>s.wordIds.includes(id)))) return false;
    if (timed && (!unique(a.sections.flatMap(s=>s.wordIds)) || a.sections.some(s=>s.wordIds.length > (['situation','reading','writing'].includes(s.kind) ? 3 : OPEN.includes(s.kind) ? 6 : 10)) || kinds.filter(k=>FINAL.includes(k)).length!==1)) return false;
    if (timed && a.sections.some(s=>s.grades?.some((g,i)=>!answerReady(s,i,a.level) ? g.points!==0 : !OPEN.includes(s.kind) && g.points!==closedGrades(s)[i].points))) return false;
    if (a.status === 'preparing')
        return a.sections.some(s => !s.material) && a.sections.every((s, i) => s.grades === null && !Object.keys(s.answers).length && (!s.material || a.sections.slice(0, i).every(p => p.material)));
    if (a.sections.some(s => !s.material))
        return false;
    if (a.status === 'ready')
        return a.sections.every(s => s.grades === null && (!timed || a.timing.startedAt !== null || !Object.keys(s.answers).length));
    const allAnswered = a.sections.every(s => s.material.items.every((_, i) => answerReady(s, i, a.level)));
    if ((!timed && !allAnswered) || (timed && (a.timing.reason === 'complete' && !allAnswered || a.timing.reason === 'early' && allAnswered)))
        return false;
    return a.status === 'graded' ? a.sections.every(s => s.grades !== null) : a.sections.some(s => s.grades === null);
}
export function answerReady(section, i, level) {
    const answer = section.answers[i] || '';
    if (section.kind === 'ordering')
        return sameTokenOrder(answer, section.material.items[i].tokens);
    return !!answer.trim() && (!OPEN.includes(section.kind) || wordCount(answer) >= minimumWords(section.kind, level));
}
export function nextMaterial(a) { return a.sections.findIndex(s => !s.material); }
export function nextGrade(a) { return a.sections.findIndex(s => !s.grades); }
export function parseResponse(raw, requestId, index, check) {
    if (typeof raw !== 'string' || raw.length > 200000)
        throw new Error('Invalid assessment AI response.');
    let value;
    try {
        value = JSON.parse(raw.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1'));
    }
    catch {
        throw new Error('Invalid assessment AI response.');
    }
    if (!keys(value, ['requestId', 'index', 'data']) || value.requestId !== requestId || value.index !== index || !check(value.data))
        throw new Error('Invalid assessment AI response.');
    return value.data;
}
export function closedGrades(section) {
    if (OPEN.includes(section.kind))
        throw new Error('Open responses require AI grading.');
    return section.material.items.map((item, i) => { const correct = item.accepted.some(v => normalized(v) === normalized(section.answers[i] || '')); return { points: correct ? 2 : 0, feedback: item.accepted.join(' / ') }; });
}
export function updateAssessment(a, action) {
    const next = structuredClone(a);
    const { index } = action;
    if (action.kind === 'material' && a.status === 'preparing' && index === nextMaterial(a) && validMaterial(action.data, a.sections[index])) {
        next.sections[index].material = action.data;
        if (nextMaterial(next) < 0)
            next.status = 'ready';
    }
    else if (action.kind === 'start' && a.timing && a.status === 'ready' && !a.timing.startedAt)
        next.timing.startedAt = new Date(action.now ?? Date.now()).toISOString();
    else if (action.kind === 'answers' && a.status === 'ready' && (!a.timing || a.timing.startedAt) && object(action.answers) && next.sections[index])
        next.sections[index].answers = action.answers;
    else if (action.kind === 'draft' && a.status === 'ready' && (!a.timing || a.timing.startedAt) && object(action.answers)) {
        if (Object.keys(action.answers).some(i=>!/^(0|[1-9]\d*)$/.test(i)||!next.sections[i])) throw new Error('Invalid assessment progress.');
        for (const [i,answers] of Object.entries(action.answers)) next.sections[i].answers = answers;
    }
    else if (action.kind === 'submit' && a.status === 'ready' && (a.timing?.startedAt || !a.timing && a.sections.every(s=>s.material.items.every((_,i)=>answerReady(s,i,a.level))))) {
        if (a.timing) {
            const now = action.now ?? Date.now();
            next.timing.submittedAt = new Date(now).toISOString();
            next.timing.reason = now >= deadline(a) ? 'timeout' : a.sections.every(s=>s.material.items.every((_,i)=>answerReady(s,i,a.level))) ? 'complete' : 'early';
        }
        next.status = 'submitted';
    }
    else if (action.kind === 'grade' && a.status === 'submitted' && index === nextGrade(a) && validGrades(action.data, a.sections[index], !!a.timing)) {
        next.sections[index].grades = gradeTimedSection(a,index,action.data);
        if (nextGrade(next) < 0) {
            next.status = 'graded';
            if (next.timing && !isSampled(next)) next.awardKind = 'assessment';
        }
    }
    else
        throw new Error('Unexpected assessment step.');
    next.revision++;
    if (!validAssessment(next, a.language))
        throw new Error('Invalid assessment progress.');
    return next;
}
export function validAssessmentLibrary(library, language) { return keys(library, ['version', 'assessments']) && library.version === 1 && array(library.assessments, 0, 1000, a => validAssessment(a, language)) && unique(library.assessments.map(a => a.id)); }
export function assessmentScore(a) { const grades = a.sections.flatMap(s => s.grades || []); return { points: grades.reduce((sum, g) => sum + g.points, 0), max: a.sections.reduce((sum, s) => sum + (s.material?.items.length || 0) * 2, 0) }; }

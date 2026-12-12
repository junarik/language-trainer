import { awardAssessmentMedals } from './rewards.js';
import { ASSESSMENT_KEY, validAssessment, validAssessmentLibrary } from './model.js';
import { isSampled } from './sampling.js';
import { REWARD_POLICY_VERSION } from './policy.js';
import { STUDY_DATABASES } from '../studyLanguage.js';
const empty = () => ({ version: 1, assessments: [] });
async function access(language, mode, action) {
    if (!Object.hasOwn(STUDY_DATABASES, language))
        throw new Error('Invalid assessment language.');
    const db = await new Promise((resolve, reject) => { const req = indexedDB.open(STUDY_DATABASES[language]); req.onupgradeneeded = () => req.transaction.abort(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction('dictionary', mode), store = tx.objectStore('dictionary');
            let result, failure;
            const saved = store.get(ASSESSMENT_KEY), dictionary = store.get('current');
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(failure || tx.error || new Error('Could not save assessment.'));
            dictionary.onsuccess = () => { try {
                const library = saved.result ?? empty();
                if (!validAssessmentLibrary(library, language))
                    throw new Error('Invalid saved assessments.');
                result = action(library, dictionary.result?.words || [], store, dictionary.result);
            }
            catch (e) {
                failure = e;
                tx.abort();
            } };
        });
    }
    finally {
        db.close();
    }
}
export const readAssessments = language => access(language, 'readonly', (library, words) => ({ assessments: library.assessments, words }));
export function mergeAssessment(library, a, expected) {
    if (!validAssessmentLibrary(library, a.language) || !validAssessment(a, a.language))
        throw new Error('Invalid saved assessment.');
    const previous = library.assessments.find(x => x.id === a.id);
    if (!previous && a.timing && !isSampled(a) && a.rewardPolicyVersion !== REWARD_POLICY_VERSION)
        throw new Error('New timed assessments must use the current reward policy.');
    if (a.revision !== expected + 1 || (previous?.revision ?? 0) !== expected || (previous && (
        previous.format !== a.format || previous.poolCount !== a.poolCount ||
        (isSampled(a) && (previous.timing.minutes !== a.timing.minutes ||
            JSON.stringify(previous.words) !== JSON.stringify(a.words) ||
            JSON.stringify(previous.sections.map(({kind,wordIds})=>({kind,wordIds}))) !== JSON.stringify(a.sections.map(({kind,wordIds})=>({kind,wordIds}))))) ||
        previous.targetMedal !== a.targetMedal || previous.rewardPolicyVersion !== a.rewardPolicyVersion || previous.level !== a.level
    )))
        throw new Error('Assessment changed in another tab. Reopen it and try again.');
    return { version: 1, assessments: [a, ...library.assessments.filter(x => x.id !== a.id)] };
}
export function planAssessmentSave(library,words,a,expected,earnedAt=new Date().toISOString()) {
    const next = mergeAssessment(library,a,expected);
    const previous = library.assessments.find(x=>x.id===a.id);
    const finalizing = a.timing && a.status==='graded' && previous?.status==='submitted';
    if (finalizing && !isSampled(a) && a.awardKind !== 'assessment') {
        throw new Error('New assessment results must use the current medal.');
    }
    const reward = finalizing ? awardAssessmentMedals(words,a,earnedAt) : {words,awarded:0};
    return {library:next,...reward};
}
export const saveAssessment = (a, expected) => access(a.language, 'readwrite', (library, words, store, state) => {
    const next = planAssessmentSave(library,words,a,expected);
    if (next.awarded) store.put({...state,words:next.words},'current');
    store.put(next.library,ASSESSMENT_KEY);
    return next.library.assessments;
});
export const removeAssessment = (a) => access(a.language, 'readwrite', (library, words, store) => { if (library.assessments.find(x => x.id === a.id)?.revision !== a.revision)
    throw new Error('Assessment changed in another tab. Reopen it and try again.'); const next = { version: 1, assessments: library.assessments.filter(x => x.id !== a.id) }; store.put(next, ASSESSMENT_KEY); return next.assessments; });

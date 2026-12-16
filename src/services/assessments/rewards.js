import { validAssessment, OPEN, answerReady } from './model.js';
import { medalForSubmission } from './policy.js';
import { hasMedalAward } from '../goldMastery.js';

// A word must be explicitly tested and passed, not merely mentioned in a text.
export function passedAssessmentWords(a) {
    if (!a?.timing || a.status !== 'graded' || !validAssessment(a,a.language)) return [];
    const passed = new Set();
    for (const section of a.sections) section.material.items.forEach((item,i)=>{
        if (!answerReady(section,i,a.level)) return;
        const grade = section.grades[i];
        const ids = OPEN.includes(section.kind) ? grade.passedWordIds : grade.points === 2 ? item.wordIds : [];
        ids.forEach(id=>passed.add(id));
    });
    return a.words.filter(w=>passed.has(w.id));
}
export function awardAssessmentMedals(words, assessment, earnedAt) {
    const kind = medalForSubmission(assessment);
    const passed = new Map(passedAssessmentWords(assessment).map(w=>[w.id,w.term]));
    const medal = {kind,earnedAt,testId:assessment.id,revision:assessment.revision};
    let awarded = 0;
    const next = words.map(w=>{
        if (!kind || passed.get(w.id) !== w.term || hasMedalAward(w.medals, medal)) return w;
        awarded++;
        return {...w,medals:[...(w.medals||[]),medal]};
    });
    return {words:awarded?next:words,awarded};
}
